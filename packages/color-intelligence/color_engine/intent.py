"""Design-intent model: free-form brief → typed design axes, vocabulary terms, palette and type candidates.

Runtime is NumPy only. The embedding table is a static (model2vec-style) distillation of a sentence
transformer; the heads are linear models trained in training/intent/train.py. The Node runtime in
.agents/skills/unparalleled/engine/intent/ implements the same arithmetic and is checked against the
fixtures this module produces.

Interpretation is explicit and inspectable: the brief is split into clauses, each clause carries
modifiers (intensity, negation), and every axis value lists the clauses that moved it.
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from importlib.resources import files
from pathlib import Path

import numpy as np

AXES = ['lightness', 'chroma', 'temperature', 'contrast', 'hue_spread',
        'energy', 'formality', 'density', 'expressiveness', 'technicality', 'era']
COLOR_AXES = AXES[:5]

INTENSIFIERS = {'ultra': 1.8, 'hyper': 1.8, 'extremely': 1.8, 'super': 1.6, 'very': 1.5, 'highly': 1.5,
                'really': 1.4, 'deeply': 1.5, 'insanely': 1.9, 'maximally': 1.9, 'incredibly': 1.7, 'totally': 1.5,
                'intensely': 1.7, 'seriously': 1.4, 'truly': 1.3, 'strongly': 1.5, 'full': 1.3, 'pure': 1.3, 'max': 1.7}
DIMINISHERS = {'slightly': 0.5, 'somewhat': 0.6, 'subtly': 0.5, 'subtle': 0.55, 'mildly': 0.5, 'lightly': 0.55,
               'gently': 0.6, 'kinda': 0.6, 'fairly': 0.75, 'moderately': 0.7, 'partly': 0.6, 'semi': 0.6}
PHRASE_DIMINISHERS = {'a bit': 0.5, 'a little': 0.5, 'a touch of': 0.45, 'a hint of': 0.4, 'hint of': 0.4,
                      'touch of': 0.45, 'sort of': 0.6, 'kind of': 0.6, 'bit of': 0.5}
NEGATORS = {'not', 'no', 'never', 'avoid', 'without', 'non', 'anti', 'nothing', 'less', 'dont', "don't", 'stop', 'ban', 'banned', 'zero'}
SPLIT = re.compile(r"[,;.!?\n]+|\s+(?:and|but|yet|while|with|plus|though|although|however)\s+|\s+&\s+|\s*\+\s*|\s+/\s+")
FILLER = {'a', 'an', 'the', 'it', 'make', 'feel', 'feels', 'look', 'looks', 'like', 'website', 'site', 'page', 'app',
          'design', 'ui', 'interface', 'please', 'want', 'need', 'i', 'we', 'our', 'my', 'for', 'something', 'build',
          'create', 'that', 'is', 'be', 'should', 'very', 'too', 'so', 'of', 'to', 'in', 'on', 'vibe', 'vibes',
          'aesthetic', 'style', 'theme', 'landing', 'brand', 'product'}


def _strip_accents(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text) if unicodedata.category(c) != 'Mn')


def _is_punct(ch):
    cp = ord(ch)
    if (33 <= cp <= 47) or (58 <= cp <= 64) or (91 <= cp <= 96) or (123 <= cp <= 126):
        return True
    return unicodedata.category(ch).startswith('P')


class WordPiece:
    """BERT-uncased basic tokenization + greedy longest-match WordPiece, without external libraries."""

    def __init__(self, vocab, unk='[UNK]', prefix='##', max_chars=100):
        self.vocab = {tok: i for i, tok in enumerate(vocab)}
        self.unk, self.prefix, self.max_chars = unk, prefix, max_chars

    def basic(self, text):
        text = _strip_accents(text.lower())
        out, cur = [], []
        for ch in text:
            if ch.isspace() or ord(ch) in (0, 0xFFFD) or unicodedata.category(ch) in ('Cc', 'Cf'):
                if cur: out.append(''.join(cur)); cur = []
            elif _is_punct(ch) or (0x4E00 <= ord(ch) <= 0x9FFF):
                if cur: out.append(''.join(cur)); cur = []
                out.append(ch)
            else:
                cur.append(ch)
        if cur: out.append(''.join(cur))
        return out

    def ids(self, text):
        result = []
        for word in self.basic(text):
            if len(word) > self.max_chars:
                result.append(self.vocab.get(self.unk)); continue
            start, pieces = 0, []
            while start < len(word):
                end, found = len(word), None
                while start < end:
                    piece = (self.prefix if start else '') + word[start:end]
                    if piece in self.vocab:
                        found = self.vocab[piece]; break
                    end -= 1
                if found is None:
                    pieces = [self.vocab.get(self.unk)]; break
                pieces.append(found); start = end
            result.extend(pieces)
        return [i for i in result if i is not None]


def default_model_dir():
    packaged = Path(str(files('color_engine').joinpath('resources/intent')))
    if (packaged / 'manifest.json').exists():
        return packaged
    # Running from a source checkout before `npm run intent:sync`: read the committed copy in the core skill.
    checkout = Path(__file__).resolve().parents[3] / '.agents/skills/unparalleled/engine/intent/model'
    return checkout if (checkout / 'manifest.json').exists() else packaged


class IntentModel:
    def __init__(self, directory=None):
        d = Path(directory) if directory else default_model_dir()
        self.dir = d
        self.manifest = json.loads((d / 'manifest.json').read_text())
        vocab = (d / 'vocab.txt').read_text(encoding='utf-8').split('\n')
        self.tokenizer = WordPiece(vocab[:self.manifest['vocab_size']])
        dim, size = self.manifest['dim'], self.manifest['vocab_size']
        q = np.frombuffer((d / 'embeddings.i8').read_bytes(), dtype=np.int8).reshape(size, dim)
        scales = np.frombuffer((d / 'embeddings.scale.f32').read_bytes(), dtype='<f4')
        self.table = q.astype(np.float32) * scales[:, None]
        self.skip = set(self.manifest.get('skip_token_ids', []))
        self.heads = {}
        heads_path = d / 'heads.bin'
        if heads_path.exists():
            raw = np.frombuffer(heads_path.read_bytes(), dtype='<f4')
            for name, spec in self.manifest['heads'].items():
                n = int(np.prod(spec['shape']))
                self.heads[name] = raw[spec['offset']:spec['offset'] + n].reshape(spec['shape']).astype(np.float64)
        self.terms = json.loads((d / 'terms.json').read_text()) if (d / 'terms.json').exists() else []
        self.fonts = json.loads((d / 'fonts.json').read_text()) if (d / 'fonts.json').exists() else None

    # ---- representation
    def embed(self, text):
        ids = [i for i in self.tokenizer.ids(text) if i not in self.skip]
        if not ids:
            return np.zeros(self.table.shape[1])
        v = self.table[ids].astype(np.float64).mean(axis=0)
        n = np.linalg.norm(v)
        return v / n if n > 0 else v

    def embed_many(self, texts):
        return np.stack([self.embed(t) for t in texts])

    # ---- heads
    def raw_axes(self, vec):
        W, b = self.heads['axes_w'], self.heads['axes_b']
        return np.clip(vec @ W + b, 0.0, 1.0)

    def raw_palette(self, vec):
        lab = (vec @ self.heads['palette_w'] + self.heads['palette_b']).reshape(5, 3)
        from .spaces import oklab_to_oklch, oklch_to_srgb_hex
        return [oklch_to_srgb_hex(*oklab_to_oklch(*c)) for c in lab]

    # ---- clause parsing
    @staticmethod
    def clauses(brief):
        text = ' '.join(brief.lower().replace('’', "'").split())
        parts = [p.strip() for p in SPLIT.split(text) if p and p.strip()]
        out = []
        for part in parts:
            words = re.findall(r"[a-z0-9']+|-", part)
            scale, negated = 1.0, False
            joined = ' '.join(words)
            for phrase, k in PHRASE_DIMINISHERS.items():
                if re.search(r'(?<!\w)' + re.escape(phrase) + r'(?!\w)', joined):
                    scale *= k; joined = re.sub(r'(?<!\w)' + re.escape(phrase) + r'(?!\w)', ' ', joined)
            kept = []
            tokens = joined.split()
            for i, w in enumerate(tokens):
                if w in INTENSIFIERS: scale *= INTENSIFIERS[w]; continue
                if w in DIMINISHERS: scale *= DIMINISHERS[w]; continue
                if w in NEGATORS or w.endswith("n't"): negated = True; continue
                if w == 'too' and negated: continue
                kept.append(w)
            # "ultra-professional" style hyphen compounds arrive as one token joined by '-'.
            content = ' '.join(kept).replace(' - ', ' ').replace('-', ' ').strip()
            core = ' '.join(w for w in content.split() if w not in FILLER)
            if core:
                out.append({'text': part, 'core': core, 'scale': round(min(scale, 2.2), 3), 'negated': negated})
        return out

    def salience(self, vec):
        anchors = self.heads.get('anchor_vectors')
        if anchors is None or not np.any(vec):
            return 0.0
        return float(np.max(anchors @ vec))

    def interpret(self, brief, limit_terms=6):
        if not isinstance(brief, str) or not brief.strip():
            raise ValueError('Provide a non-empty brief.')
        brief = brief[:4000]
        neutral = np.full(len(AXES), 0.5)
        clauses = self.clauses(brief)
        if not clauses:
            clauses = [{'text': brief, 'core': brief.lower(), 'scale': 1.0, 'negated': False}]
        deltas, weights, details = [], [], []
        support = self.heads.get('axis_support')
        for c in clauses:
            vec = self.embed(c['core'])
            if not np.any(vec):
                continue
            raw = self.raw_axes(vec)
            sal = self.salience(vec)
            w = float(np.clip((sal - 0.25) / 0.45, 0.05, 1.0))
            delta = (raw - neutral) * c['scale'] * (-0.7 if c['negated'] else 1.0)
            # Axes the clause has no evidence for (nearest anchors left them blank) stay near neutral.
            if support is not None:
                anchors = self.heads['anchor_vectors']
                sims = anchors @ vec
                top = np.argsort(-sims)[:5]
                mask = (support[top] * np.maximum(sims[top], 0)[:, None]).sum(0) / max(np.maximum(sims[top], 0).sum(), 1e-9)
                delta = delta * (0.35 + 0.65 * mask)
            deltas.append(delta); weights.append(w)
            details.append({**c, 'salience': round(sal, 3), 'weight': round(w, 3), 'vector': vec})
        if not deltas:
            raise ValueError('The brief has no words the intent model can read.')
        D, Wt = np.stack(deltas), np.asarray(weights)
        # Weighted mean of deviations, then a mild boost so several agreeing clauses add up.
        combined = (D * Wt[:, None]).sum(0) / Wt.sum()
        agreement = np.abs(D.sum(0)) / np.maximum(np.abs(D).sum(0), 1e-9)
        combined *= 1 + 0.25 * (len(deltas) > 1) * agreement
        values = np.clip(neutral + combined, 0, 1)
        axes = {}
        for i, name in enumerate(AXES):
            movers = sorted(((abs(d[i]) * w, det['text'], float(d[i])) for d, w, det in zip(D, Wt, details)), reverse=True)
            axes[name] = {'value': round(float(values[i]), 3),
                          'drivers': [{'clause': t, 'push': round(p, 3)} for m, t, p in movers[:3] if m > 0.01]}
        terms = self.match_terms(details, limit_terms)
        return {'axes': axes, 'clauses': [{k: v for k, v in d.items() if k != 'vector'} for d in details],
                'terms': terms, 'vector': self.embed(' '.join(d['core'] for d in details if not d['negated']) or brief)}

    def match_terms(self, details, limit=6):
        protos = self.heads.get('term_vectors')
        if protos is None or not self.terms:
            return {'tokens': {}, 'excluded': [], 'matches': []}
        tokens, excluded, matches = {}, [], []
        threshold = self.manifest.get('term_threshold', 0.55)
        for d in details:
            sims = protos @ d['vector']
            order = np.argsort(-sims, kind='stable')[:3]
            best = float(sims[order[0]])
            for rank, i in enumerate(order):
                s = float(sims[i])
                if s < threshold or (rank and s < best - 0.06):
                    break
                term = self.terms[i]['term']
                if d['negated']:
                    excluded.append(term)
                else:
                    weight = round(min(3.0, d['scale']) * (s - threshold + 0.1) / (1.1 - threshold), 3)
                    tokens[term] = round(tokens.get(term, 0) + weight, 3)
                matches.append({'clause': d['text'], 'term': term, 'similarity': round(s, 3), 'negated': d['negated']})
        for t in excluded:
            tokens.pop(t, None)
        ranked = dict(sorted(tokens.items(), key=lambda kv: -kv[1])[:limit])
        return {'tokens': {k: max(v, 0.1) for k, v in ranked.items()}, 'excluded': sorted(set(excluded)), 'matches': matches}


_MODEL = None


def get_model():
    global _MODEL
    if _MODEL is None:
        _MODEL = IntentModel()
    return _MODEL
