"""Train the Unparalleled design-intent model.

Pipeline (each step writes evidence into training/runs/<run>/):
  1. Student table: a static model2vec embedding (potion, distilled from BAAI/bge-base-en-v1.5), reduced by
     PCA and int8-quantized. This exact table is what ships and what every head is trained on.
  2. Teacher: a full sentence transformer (BAAI/bge-base-en-v1.5) embeds the same texts.
  3. Labels:
       PAT (CyberAgentAILab/text2palette, MIT): caption → palette; five color axes are MEASURED from each palette.
       Lexicon (training/intent/lexicon.tsv): PROJECT-AUTHORED anchors for all eleven axes, augmented with templates.
  4. Teacher heads (ridge) fit on teacher embeddings; they label a large unlabeled phrase pool (distillation).
  5. Student heads fit on real labels + distilled labels.
  6. Palette head: student embedding → five sorted OKLab colors (PAT).
  7. Term prototypes (vocabulary), anchor vectors, axis support, Google Fonts expressive-tag index.
  8. Evaluation through the shipped runtime (color_engine.intent): PAT test Spearman per color axis against a
     TF-IDF baseline using the same ridge; held-out lexicon anchors (grouped CV); held-out directional cases;
     modifier orderings; palette matching distance against the shipped pat-ridge-1 generator.

Run:  .venv-train/bin/python training/intent/train.py [--dim 128] [--quick]
"""
import argparse
import ast
import csv
import hashlib
import io
import json
import math
import re
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment
from scipy.stats import spearmanr
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from color_engine.intent import AXES, COLOR_AXES, IntentModel  # noqa: E402

HERE = Path(__file__).resolve().parent
# The one committed copy of the model lives in the core skill (the Node runtime ships it to projects);
# npm run intent:sync copies it into the Python package before pip install.
OUT = ROOT.parents[1] / '.agents/skills/unparalleled/engine/intent/model'
CACHE = ROOT / 'training/cache'
STUDENT = 'minishlab/potion-base-8M'
TEACHER = 'BAAI/bge-base-en-v1.5'
FONTS_TAGS = 'https://raw.githubusercontent.com/google/fonts/main/tags/all/families.csv'
FONTS_META = 'https://fonts.google.com/metadata/fonts'
SEED = 20261115

TEMPLATES = ['{p}', 'a {p} website', '{p} brand identity', 'make it feel {p}', '{p} aesthetic', 'something {p} for our product',
             '{p} vibe', '{p} landing page', 'our app should look {p}', '{p} design system']

# Authored descriptors for zero-shot retrieval against Google Fonts' human-rated expressive tags.
TAG_DESCRIPTORS = {
    'Active': 'active energetic sporty dynamic motion', 'Artistic': 'artistic expressive creative painterly crafted',
    'Awkward': 'awkward quirky odd unconventional off-beat', 'Business': 'business professional corporate serious trustworthy',
    'Calm': 'calm quiet serene peaceful restrained', 'Childlike': 'childlike kids playful toy cute',
    'Competent': 'competent reliable capable precise technical', 'Cute': 'cute sweet adorable friendly soft',
    'Excited': 'excited loud celebratory party energetic', 'Fancy': 'fancy ornate decorative luxurious elegant',
    'Futuristic': 'futuristic sci-fi technology space cyber digital', 'Happy': 'happy cheerful joyful friendly bright',
    'Innovative': 'innovative modern experimental startup new', 'Loud': 'loud bold heavy impactful shouting',
    'Playful': 'playful fun whimsical bouncy casual', 'Rugged': 'rugged tough outdoor industrial gritty',
    'Sincere': 'sincere honest warm human humble', 'Sophisticated': 'sophisticated refined elegant luxury premium',
    'Stiff': 'stiff formal rigid institutional official', 'Vintage': 'vintage retro heritage classic old fashioned',
}


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


# ---------------------------------------------------------------- color measurement
M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])


def rgb_to_oklab(rgb):
    rgb = np.asarray(rgb, float) / 255
    lin = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    return np.cbrt(lin @ M1.T) @ M2.T


def measured_axes(rgb5):
    lab = rgb_to_oklab(rgb5)
    L, a, b = lab[:, 0], lab[:, 1], lab[:, 2]
    C = np.hypot(a, b)
    h = np.arctan2(b, a)
    wsum = C.sum()
    warm = float((C * np.cos(h - math.radians(60))).sum() / wsum) if wsum > 0.02 else 0.0
    spread = float(1 - abs((C * np.exp(1j * h)).sum()) / wsum) if wsum > 0.02 else 0.0
    return np.array([np.clip((L.mean() - 0.25) / 0.65, 0, 1), np.clip(C.mean() / 0.2, 0, 1), np.clip((warm + 1) / 2, 0, 1),
                     np.clip((L.max() - L.min()) / 0.8, 0, 1), np.clip(spread / 0.8, 0, 1)])


def sort_lab(lab):
    return lab[np.lexsort((lab[:, 2], lab[:, 1], lab[:, 0]))]


def matching_distance(lab_a, lab_b):
    cost = np.linalg.norm(lab_a[:, None] - lab_b[None, :], axis=2)
    i, j = linear_sum_assignment(cost)
    return float(cost[i, j].mean() * 100)


# ---------------------------------------------------------------- data
def load_pat():
    """Official splits with exact-palette and caption leakage removed (same rule as research/token_conditioning)."""
    seen_names, seen_pal, out = set(), set(), {}
    for split in ('train', 'val', 'test'):
        frame = pd.read_csv(ROOT / f'data/pat/palette_and_text_{split}.csv')
        rows, local = [], set()
        for _, r in frame.iterrows():
            tokens, pal = ast.literal_eval(r.text_input), ast.literal_eval(r.palette)
            name = ' '.join(re.findall(r'[a-z0-9]+', ' '.join(tokens).lower()))
            sig = tuple(sorted(tuple(c) for c in pal))
            if sig in local or sig in seen_pal or (split != 'train' and name in seen_names) or not name:
                continue
            local.add(sig)
            rows.append({'text': name, 'rgb': np.array(pal, float)})
        out[split] = rows
        seen_pal |= local
        seen_names |= {r['text'] for r in rows}
    return out


def load_lexicon():
    rows = []
    for line in (HERE / 'lexicon.tsv').read_text().splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        phrase, *vals = line.split('\t')
        assert len(vals) == 11, line
        y = np.array([np.nan if v == '-' else int(v) / 9 for v in vals])
        rows.append({'phrase': phrase, 'y': y})
    return rows


def fetch(url, name):
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        log('fetch', url)
        req = urllib.request.Request(url, headers={'User-Agent': 'unparalleled-training'})
        path.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    return path


def build_fonts():
    tags = {}
    with fetch(FONTS_TAGS, 'gf_families.csv').open() as fh:
        for row in csv.reader(fh):
            if len(row) < 4 or not row[2].startswith('/Expressive/'):
                continue
            tags.setdefault(row[0], {})[row[2].split('/')[-1]] = float(row[3])
    meta = json.loads(fetch(FONTS_META, 'gf_metadata.json').read_text().lstrip(")]}'\n"))
    names = list(TAG_DESCRIPTORS)
    fonts = []
    for f in meta['familyMetadataList']:
        fam = f['family']
        if fam not in tags or len(tags[fam]) < 3 or 'latin' not in f.get('subsets', []):
            continue
        axes = {a['tag']: [a['min'], a['max']] for a in f.get('axes', [])}
        weights = sorted({int(k[:3]) for k in f.get('fonts', {}) if k[:3].isdigit()})
        fonts.append({'family': fam, 'category': f.get('category'), 'stroke': f.get('stroke'), 'classifications': f.get('classifications', []),
                      'popularity': f.get('popularity'), 'axes': axes, 'weights': weights,
                      'tags': [round(tags[fam].get(n, 0.0)) for n in names]})
    fonts.sort(key=lambda x: x['popularity'] or 1e9)
    return {'tag_names': names, 'source': {'tags': FONTS_TAGS, 'metadata': FONTS_META,
            'note': 'Expressive tag scores are Google Fonts human-rated tags (google/fonts repository, tags/all/families.csv). Redistribution terms of the tags file are not stated in that directory; this index ships derived scores with attribution.'},
            'fonts': fonts}


# ---------------------------------------------------------------- student table
def export_student(dim):
    from model2vec import StaticModel
    log('load student', STUDENT)
    m = StaticModel.from_pretrained(STUDENT)
    E = np.asarray(m.embedding, dtype=np.float64)
    vocab_map = m.tokenizer.get_vocab()
    vocab = [None] * len(vocab_map)
    for tok, i in vocab_map.items():
        if i < len(vocab): vocab[i] = tok
    assert all(v is not None for v in vocab)
    # Uncentered PCA so a mean of token rows stays a mean in the reduced space.
    if dim < E.shape[1]:
        _, s, vt = np.linalg.svd(E, full_matrices=False)
        P = vt[:dim].T
        energy = float((s[:dim] ** 2).sum() / (s ** 2).sum())
        E = E @ P
    else:
        energy = 1.0
    scale = np.maximum(np.abs(E).max(axis=1), 1e-12) / 127
    q = np.clip(np.round(E / scale[:, None]), -127, 127).astype(np.int8)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'vocab.txt').write_text('\n'.join(vocab), encoding='utf-8')
    (OUT / 'embeddings.i8').write_bytes(q.tobytes())
    (OUT / 'embeddings.scale.f32').write_bytes(scale.astype('<f4').tobytes())
    skip = [vocab_map[t] for t in ('[CLS]', '[SEP]', '[PAD]', '[MASK]') if t in vocab_map]
    return m, {'vocab_size': len(vocab), 'dim': int(E.shape[1]), 'pca_energy': round(energy, 4), 'skip_token_ids': skip}


def tokenizer_parity(model2vec_model, runtime, texts):
    agree = 0
    for t in texts:
        ref = [i for i in model2vec_model.tokenizer.encode(t, add_special_tokens=False).ids]
        agree += ref == runtime.tokenizer.ids(t)
    return agree / len(texts)


# ---------------------------------------------------------------- heads
def fit_ridge(X, y, w, alpha):
    r = Ridge(alpha=alpha, random_state=SEED)
    r.fit(X, y, sample_weight=w)
    return r


def masked_fit(X, Y, W, alpha):
    """One ridge per axis on rows where that axis has a label."""
    coefs, inter = [], []
    for j in range(Y.shape[1]):
        m = ~np.isnan(Y[:, j])
        r = fit_ridge(X[m], Y[m, j], W[m], alpha[j] if np.ndim(alpha) else alpha)
        coefs.append(r.coef_); inter.append(r.intercept_)
    return np.stack(coefs, axis=1), np.array(inter)


def tfidf_features(texts):
    """Baseline representation: the shipped pat-ridge-1 TF-IDF → SVD space."""
    man = json.loads((ROOT / 'color_engine/resources/linear_manifest.json').read_text())
    arr = np.load(ROOT / 'color_engine/resources/linear_model.npz')
    vocab, stops = man['vocabulary'], set(man['stop_words'])
    out = []
    for t in texts:
        q = np.zeros(len(vocab))
        for w in re.findall(r'(?u)\b\w\w+\b', t.lower()):
            if w in vocab and w not in stops: q[vocab[w]] += arr['idf'][vocab[w]]
        n = np.linalg.norm(q)
        out.append(q / n if n else q)
    Q = np.stack(out)
    return Q, Q @ arr['components'].T, arr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dim', type=int, default=128)
    ap.add_argument('--alpha', type=float, default=1.0)
    ap.add_argument('--quick', action='store_true', help='smaller distillation pool for a fast smoke run')
    args = ap.parse_args()
    run = ROOT / 'training/runs' / time.strftime('%Y%m%dT%H%M%S')
    run.mkdir(parents=True)
    rng = np.random.default_rng(SEED)

    m2v, table_meta = export_student(args.dim)
    vocab_terms = json.loads((ROOT / 'color_engine/resources/semantic_vocabulary.json').read_text())['terms']
    (OUT / 'terms.json').write_text(json.dumps([{'term': t['term'], 'aliases': t['aliases'], 'limitation': t['limitation']} for t in vocab_terms]))
    manifest = {'version': 'intent-1', 'axes': AXES, 'color_axes': COLOR_AXES, **table_meta,
                'student': STUDENT, 'teacher': TEACHER, 'heads': {}, 'term_threshold': 0.55}
    (OUT / 'manifest.json').write_text(json.dumps(manifest))
    rt = IntentModel(OUT)

    pat = load_pat()
    lex = load_lexicon()
    log('PAT rows', {k: len(v) for k, v in pat.items()}, 'lexicon anchors', len(lex))
    parity = tokenizer_parity(m2v, rt, [r['text'] for r in pat['test'][:500]] + [r['phrase'] for r in lex] + ["Ultra-professional, café-grade UX!", "neo-tokyo 2077"])
    log('tokenizer parity', parity)

    # Labeled sets.
    lex_texts, lex_y, lex_group = [], [], []
    for gi, r in enumerate(lex):
        for t in TEMPLATES:
            lex_texts.append(t.format(p=r['phrase'])); lex_y.append(r['y']); lex_group.append(gi)
    lex_y = np.array(lex_y)
    pat_texts = {s: [r['text'] for r in pat[s]] for s in pat}
    pat_y = {s: np.array([np.r_[measured_axes(r['rgb']), [np.nan] * 6] for r in pat[s]]) for s in pat}

    # Teacher.
    from sentence_transformers import SentenceTransformer
    log('load teacher', TEACHER)
    teacher = SentenceTransformer(TEACHER, device='cpu')
    tenc = lambda xs: teacher.encode(list(xs), batch_size=128, normalize_embeddings=True, show_progress_bar=False)
    senc = lambda xs: rt.embed_many(list(xs))

    # Unlabeled distillation pool.
    pool = set(lex_texts) | set(pat_texts['train'])
    for t in vocab_terms:
        pool |= {t['term'], t['descriptor'], *t['aliases']}
    pool |= {d for d in TAG_DESCRIPTORS.values()}
    phrases = [r['phrase'] for r in lex]
    n_pairs = 1500 if args.quick else 6000
    for _ in range(n_pairs):
        a, b = rng.choice(len(phrases), 2, replace=False)
        pool.add(rng.choice(['{a} {b}', '{a} and {b}', '{a} but {b}', '{b} with a {a} edge', '{a} meets {b}']).format(a=phrases[a], b=phrases[b]))
    pool = sorted(pool)
    log('distillation pool', len(pool))

    log('teacher embeddings')
    T_lex, T_pat_tr, T_pat_va, T_pat_te, T_pool = tenc(lex_texts), tenc(pat_texts['train']), tenc(pat_texts['val']), tenc(pat_texts['test']), tenc(pool)
    log('student embeddings')
    S_lex, S_pat_tr, S_pat_va, S_pat_te, S_pool = senc(lex_texts), senc(pat_texts['train']), senc(pat_texts['val']), senc(pat_texts['test']), senc(pool)
    _, F_pat_tr, base_arr = tfidf_features(pat_texts['train'])
    _, F_pat_te, _ = tfidf_features(pat_texts['test'])
    _, F_lex, _ = tfidf_features(lex_texts)

    # Alpha per representation selected on PAT validation (color axes) — lexicon axes reuse it.
    def pick_alpha(Xtr, Xva):
        best = None
        for a in [0.1, 0.3, 1, 3, 10, 30]:
            W, b = masked_fit(Xtr, pat_y['train'][:, :5], np.ones(len(Xtr)), a)
            pred = Xva @ W + b
            rho = np.nanmean([spearmanr(pred[:, j], pat_y['val'][:, j]).statistic for j in range(5)])
            if best is None or rho > best[1]: best = (a, rho)
        return best
    a_t, a_s = pick_alpha(T_pat_tr, T_pat_va), pick_alpha(S_pat_tr, S_pat_va)
    log('alpha teacher', a_t, 'student', a_s)

    def stack(X_lex, X_pat):
        X = np.vstack([X_lex, X_pat])
        Y = np.vstack([lex_y, pat_y['train']])
        # Each lexicon anchor (10 templated rows) carries about as much weight as 25 PAT rows.
        W = np.r_[np.full(len(X_lex), 2.5), np.ones(len(X_pat))]
        return X, Y, W

    X, Y, Wt = stack(T_lex, T_pat_tr)
    tW, tb = masked_fit(X, Y, Wt, a_t[0])
    distilled = np.clip(T_pool @ tW + tb, 0, 1)

    X, Y, Wt = stack(S_lex, S_pat_tr)
    sW_plain, sb_plain = masked_fit(X, Y, Wt, a_s[0])
    Xd = np.vstack([X, S_pool]); Yd = np.vstack([Y, distilled]); Wd = np.r_[Wt, np.full(len(S_pool), 0.6)]
    sW, sb = masked_fit(Xd, Yd, Wd, a_s[0])

    # ---------------- evaluation: PAT test, color axes
    def rho(pred, y):
        return {AXES[j]: round(float(spearmanr(pred[:, j], y[:, j]).statistic), 4) for j in range(5)}
    Xf, Yf, Wf = stack(F_lex, F_pat_tr)
    fW, fb = masked_fit(Xf, Yf, Wf, 1.0)
    eval_pat = {'n_test': len(pat_texts['test']),
                'tfidf_baseline': rho(F_pat_te @ fW + fb, pat_y['test']),
                'teacher': rho(T_pat_te @ tW + tb, pat_y['test']),
                'student_without_distillation': rho(S_pat_te @ sW_plain + sb_plain, pat_y['test']),
                'student_distilled': rho(S_pat_te @ sW + sb, pat_y['test']),
                'tfidf_coverage': float(np.mean(np.abs(F_pat_te).sum(1) > 0))}
    for k in ('tfidf_baseline', 'teacher', 'student_without_distillation', 'student_distilled'):
        eval_pat[k]['mean'] = round(float(np.mean(list(eval_pat[k].values()))), 4)
    log('PAT spearman', json.dumps({k: v['mean'] for k, v in eval_pat.items() if isinstance(v, dict)}))

    # ---------------- evaluation: held-out lexicon anchors (grouped CV over anchors)
    groups = np.array(lex_group)
    raw_idx = np.array([i for i, t in enumerate(lex_texts) if t == lex[groups[i]]['phrase']])
    gkf = GroupKFold(n_splits=5)
    errs = {'tfidf_baseline': [], 'teacher': [], 'student_distilled': []}
    for tr, te in gkf.split(lex_texts, groups=groups):
        te_raw = np.intersect1d(te, raw_idx)
        for name, XL, XP in (('tfidf_baseline', F_lex, F_pat_tr), ('teacher', T_lex, T_pat_tr), ('student_distilled', S_lex, S_pat_tr)):
            X = np.vstack([XL[tr], XP]); Y = np.vstack([lex_y[tr], pat_y['train']]); W = np.r_[np.full(len(tr), 2.5), np.ones(len(XP))]
            if name == 'student_distilled':
                # Distill only from a teacher that never saw the held-out anchors.
                tWf, tbf = masked_fit(np.vstack([T_lex[tr], T_pat_tr]), Y, W, a_t[0])
                keep = np.array([not any(lex[g]['phrase'] in p for g in set(groups[te])) for p in pool])
                X = np.vstack([X, S_pool[keep]]); Y = np.vstack([Y, np.clip(T_pool[keep] @ tWf + tbf, 0, 1)]); W = np.r_[W, np.full(keep.sum(), 0.6)]
            Wf_, bf_ = masked_fit(X, Y, W, a_s[0] if name != 'tfidf_baseline' else 1.0)
            pred = np.clip(XL[te_raw] @ Wf_ + bf_, 0, 1)
            errs[name].append(np.abs(pred - lex_y[te_raw]))
    eval_lex = {}
    for name, chunks in errs.items():
        E = np.vstack(chunks)
        eval_lex[name] = {AXES[j]: round(float(np.nanmean(E[:, j])), 4) for j in range(11)}
        eval_lex[name]['mean'] = round(float(np.nanmean(E)), 4)
    eval_lex['neutral_baseline_mae'] = round(float(np.nanmean(np.abs(lex_y[raw_idx] - 0.5))), 4)
    log('held-out anchor MAE', json.dumps({k: (v['mean'] if isinstance(v, dict) else v) for k, v in eval_lex.items()}))

    # ---------------- palette head
    lab_tr = np.stack([sort_lab(rgb_to_oklab(r['rgb'])).ravel() for r in pat['train']])
    pal = fit_ridge(S_pat_tr, lab_tr, np.ones(len(lab_tr)), a_s[0])
    pred = (S_pat_te @ pal.coef_.T + pal.intercept_).reshape(-1, 5, 3)
    ref = [sort_lab(rgb_to_oklab(r['rgb'])) for r in pat['test']]
    base_q, _, _ = tfidf_features(pat_texts['test'])
    base_pred = (base_q @ base_arr['generator_weights'] + base_arr['generator_bias']).reshape(-1, 5, 3)
    mean_pal = lab_tr.mean(0).reshape(5, 3)
    eval_palette = {'metric': 'mean one-to-one OKLab matching distance ×100 (lower is better)',
                    'intent_student': round(float(np.mean([matching_distance(p, r) for p, r in zip(pred, ref)])), 3),
                    'pat_ridge_1_shipped': round(float(np.mean([matching_distance(p, r) for p, r in zip(base_pred, ref)])), 3),
                    'mean_palette': round(float(np.mean([matching_distance(mean_pal, r) for r in ref])), 3)}
    log('palette', eval_palette)

    # ---------------- prototypes, anchors, fonts
    term_vecs = np.stack([rt.embed_many([t['term'], *t['aliases'], t['term'] + ' ' + t['descriptor']]).mean(0) for t in vocab_terms])
    term_vecs /= np.maximum(np.linalg.norm(term_vecs, axis=1, keepdims=True), 1e-12)
    anchor_vecs = rt.embed_many([r['phrase'] for r in lex])
    support = np.array([(~np.isnan(r['y'])).astype(float) for r in lex])
    fonts = build_fonts()
    tag_vecs = rt.embed_many([TAG_DESCRIPTORS[n] for n in fonts['tag_names']])
    (OUT / 'fonts.json').write_text(json.dumps(fonts, separators=(',', ':')))

    heads = {'axes_w': sW, 'axes_b': sb, 'palette_w': pal.coef_.T, 'palette_b': pal.intercept_,
             'term_vectors': term_vecs, 'anchor_vectors': anchor_vecs, 'axis_support': support, 'tag_vectors': tag_vecs}
    blob, offset = [], 0
    for name, arr in heads.items():
        arr = np.asarray(arr, dtype='<f4')
        manifest['heads'][name] = {'offset': offset, 'shape': list(arr.shape)}
        blob.append(arr.ravel()); offset += arr.size
    (OUT / 'heads.bin').write_bytes(np.concatenate(blob).astype('<f4').tobytes())
    manifest['anchors'] = [r['phrase'] for r in lex]
    (OUT / 'manifest.json').write_text(json.dumps(manifest))

    # ---------------- end-to-end runtime evaluation (quantized table, shipped heads, clause logic)
    rt = IntentModel(OUT)
    cases = json.loads((HERE / 'eval_directions.json').read_text())
    passed, total, rows = 0, 0, []
    for c in cases['cases']:
        res = rt.interpret(c['text'])
        for axis, (op, thr) in c['expect'].items():
            v = res['axes'][axis]['value']
            ok = v > thr if op == 'gt' else v < thr
            passed += ok; total += 1
            rows.append({'text': c['text'], 'axis': axis, 'expect': f'{op} {thr}', 'value': v, 'pass': bool(ok)})
    order_ok = []
    for o in cases['modifier_orderings']:
        vals = [rt.interpret(t)['axes'][o['axis']]['value'] for t in o['ascending']]
        order_ok.append({'axis': o['axis'], 'phrases': o['ascending'], 'values': vals, 'pass': all(a < b for a, b in zip(vals, vals[1:]))})
    eval_dir = {'pass_rate': round(passed / total, 4), 'passed': passed, 'total': total,
                'modifier_orderings_passed': sum(o['pass'] for o in order_ok), 'modifier_orderings_total': len(order_ok),
                'cases': rows, 'orderings': order_ok}
    log('directional', passed, '/', total, 'orderings', eval_dir['modifier_orderings_passed'], '/', len(order_ok))

    # Fixtures the Node runtime must reproduce.
    fixtures = []
    for text in ['ultra professional cyberpunk', 'calm cyberpunk, avoid maximalism', 'a slightly playful bakery with warm light',
                 'neon, not too dark', 'Ultra-professional fintech dashboard — dense, technical', 'zen garden', 'café 2077 neo-tokyo']:
        res = rt.interpret(text)
        fixtures.append({'text': text, 'tokens': rt.tokenizer.ids(text), 'embedding_head': [round(float(x), 6) for x in rt.embed(text)[:8]],
                         'axes': {k: v['value'] for k, v in res['axes'].items()}, 'terms': res['terms']['tokens'], 'excluded': res['terms']['excluded']})
    (OUT / 'fixtures.json').write_text(json.dumps(fixtures, indent=1))

    report = {'run': run.name, 'student': STUDENT, 'teacher': TEACHER, 'dim': table_meta['dim'], 'pca_energy': table_meta['pca_energy'],
              'tokenizer_parity': parity, 'alpha': {'teacher': a_t, 'student': a_s}, 'distillation_pool': len(pool),
              'pat_color_axes_spearman': eval_pat, 'heldout_anchor_mae': eval_lex, 'palette': eval_palette, 'directional': eval_dir,
              'sizes_bytes': {p.name: p.stat().st_size for p in OUT.iterdir()},
              'label_provenance': {'pat': 'measured from palettes (CyberAgentAILab/text2palette, MIT)', 'lexicon': 'project-authored hypotheses (not human ratings)',
                                   'fonts': 'Google Fonts expressive tags (human-rated by Google Fonts)'}}
    manifest['evaluation'] = {'pat_spearman_mean': {k: v['mean'] for k, v in eval_pat.items() if isinstance(v, dict)},
                              'heldout_anchor_mae': {k: (v['mean'] if isinstance(v, dict) else v) for k, v in eval_lex.items()},
                              'palette': eval_palette, 'directional_pass_rate': eval_dir['pass_rate'],
                              'modifier_orderings': f"{eval_dir['modifier_orderings_passed']}/{eval_dir['modifier_orderings_total']}", 'run': run.name}
    (OUT / 'manifest.json').write_text(json.dumps(manifest))
    (run / 'report.json').write_text(json.dumps(report, indent=2))
    digest = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.iterdir())}
    (run / 'artifacts.sha256.json').write_text(json.dumps(digest, indent=2))
    log('done', run)


if __name__ == '__main__':
    main()
