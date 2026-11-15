// Design-intent model runtime for Node (no dependencies). Mirrors color_engine/intent.py exactly; the
// parity test (tests/intent.test.mjs) replays the fixtures written by training/intent/train.py.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const AXES = ['lightness', 'chroma', 'temperature', 'contrast', 'hue_spread', 'energy', 'formality', 'density', 'expressiveness', 'technicality', 'era'];

const INTENSIFIERS = { ultra: 1.8, hyper: 1.8, extremely: 1.8, super: 1.6, very: 1.5, highly: 1.5, really: 1.4, deeply: 1.5, insanely: 1.9, maximally: 1.9, incredibly: 1.7, totally: 1.5, intensely: 1.7, seriously: 1.4, truly: 1.3, strongly: 1.5, full: 1.3, pure: 1.3, max: 1.7 };
const DIMINISHERS = { slightly: 0.5, somewhat: 0.6, subtly: 0.5, subtle: 0.55, mildly: 0.5, lightly: 0.55, gently: 0.6, kinda: 0.6, fairly: 0.75, moderately: 0.7, partly: 0.6, semi: 0.6 };
const PHRASE_DIMINISHERS = { 'a bit': 0.5, 'a little': 0.5, 'a touch of': 0.45, 'a hint of': 0.4, 'hint of': 0.4, 'touch of': 0.45, 'sort of': 0.6, 'kind of': 0.6, 'bit of': 0.5 };
const NEGATORS = new Set(['not', 'no', 'never', 'avoid', 'without', 'non', 'anti', 'nothing', 'less', 'dont', "don't", 'stop', 'ban', 'banned', 'zero']);
const SPLIT = /[,;.!?\n]+|\s+(?:and|but|yet|while|with|plus|though|although|however)\s+|\s+&\s+|\s*\+\s*|\s+\/\s+/;
const FILLER = new Set(['a', 'an', 'the', 'it', 'make', 'feel', 'feels', 'look', 'looks', 'like', 'website', 'site', 'page', 'app', 'design', 'ui', 'interface', 'please', 'want', 'need', 'i', 'we', 'our', 'my', 'for', 'something', 'build', 'create', 'that', 'is', 'be', 'should', 'very', 'too', 'so', 'of', 'to', 'in', 'on', 'vibe', 'vibes', 'aesthetic', 'style', 'theme', 'landing', 'brand', 'product']);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

class WordPiece {
  constructor(vocab) { this.vocab = new Map(vocab.map((t, i) => [t, i])); this.unk = this.vocab.get('[UNK]'); }
  basic(text) {
    text = text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');
    const out = []; let cur = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (/\s/u.test(ch) || cp === 0 || cp === 0xfffd || /[\p{Cc}\p{Cf}]/u.test(ch)) { if (cur) { out.push(cur); cur = ''; } }
      else if ((cp >= 33 && cp <= 47) || (cp >= 58 && cp <= 64) || (cp >= 91 && cp <= 96) || (cp >= 123 && cp <= 126) || /\p{P}/u.test(ch) || (cp >= 0x4e00 && cp <= 0x9fff)) { if (cur) { out.push(cur); cur = ''; } out.push(ch); }
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }
  ids(text) {
    const result = [];
    for (const word of this.basic(text)) {
      const chars = [...word];
      if (chars.length > 100) { if (this.unk !== undefined) result.push(this.unk); continue; }
      let start = 0; let pieces = [];
      while (start < chars.length) {
        let end = chars.length; let found;
        while (start < end) {
          const piece = (start ? '##' : '') + chars.slice(start, end).join('');
          if (this.vocab.has(piece)) { found = this.vocab.get(piece); break; }
          end--;
        }
        if (found === undefined) { pieces = this.unk === undefined ? [] : [this.unk]; break; }
        pieces.push(found); start = end;
      }
      result.push(...pieces);
    }
    return result;
  }
}

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const r3 = v => Math.round(v * 1000) / 1000;

export class IntentModel {
  constructor(dir = path.join(here, 'model')) {
    this.dir = dir;
    this.manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const { vocab_size: size, dim } = this.manifest;
    this.dim = dim;
    this.tokenizer = new WordPiece(fs.readFileSync(path.join(dir, 'vocab.txt'), 'utf8').split('\n').slice(0, size));
    const q = new Int8Array(fs.readFileSync(path.join(dir, 'embeddings.i8')).buffer.slice(0));
    const sb = fs.readFileSync(path.join(dir, 'embeddings.scale.f32'));
    const scales = new Float32Array(sb.buffer, sb.byteOffset, size);
    this.table = new Float32Array(size * dim);
    for (let i = 0; i < size; i++) for (let j = 0; j < dim; j++) this.table[i * dim + j] = Math.fround(q[i * dim + j] * scales[i]);
    this.skip = new Set(this.manifest.skip_token_ids ?? []);
    const hb = fs.readFileSync(path.join(dir, 'heads.bin'));
    const raw = new Float32Array(hb.buffer.slice(hb.byteOffset, hb.byteOffset + hb.byteLength));
    this.heads = {};
    for (const [name, spec] of Object.entries(this.manifest.heads)) {
      const n = spec.shape.reduce((a, b) => a * b, 1);
      const flat = Array.from(raw.subarray(spec.offset, spec.offset + n));
      this.heads[name] = spec.shape.length === 1 ? flat : Array.from({ length: spec.shape[0] }, (_, i) => flat.slice(i * spec.shape[1], (i + 1) * spec.shape[1]));
    }
    this.terms = JSON.parse(fs.readFileSync(path.join(dir, 'terms.json'), 'utf8'));
    const fontsFile = path.join(dir, 'fonts.json');
    this.fonts = fs.existsSync(fontsFile) ? JSON.parse(fs.readFileSync(fontsFile, 'utf8')) : null;
  }

  embed(text) {
    const ids = this.tokenizer.ids(text).filter(i => !this.skip.has(i));
    const v = new Array(this.dim).fill(0);
    if (!ids.length) return v;
    for (const id of ids) for (let j = 0; j < this.dim; j++) v[j] += this.table[id * this.dim + j];
    for (let j = 0; j < this.dim; j++) v[j] /= ids.length;
    const n = Math.sqrt(dot(v, v));
    return n > 0 ? v.map(x => x / n) : v;
  }

  linear(vec, wName, bName) {
    const W = this.heads[wName], b = this.heads[bName];
    return b.map((bias, k) => { let s = bias; for (let j = 0; j < vec.length; j++) s += vec[j] * W[j][k]; return s; });
  }
  rawAxes(vec) { return this.linear(vec, 'axes_w', 'axes_b').map(v => clamp(v)); }

  static clauses(brief) {
    const text = brief.toLowerCase().replaceAll('’', "'").split(/\s+/).filter(Boolean).join(' ');
    const parts = text.split(SPLIT).map(p => p?.trim()).filter(Boolean);
    const out = [];
    for (const part of parts) {
      const words = part.match(/[a-z0-9']+|-/g) ?? [];
      let scale = 1, negated = false;
      let joined = words.join(' ');
      for (const [phrase, k] of Object.entries(PHRASE_DIMINISHERS)) {
        const re = new RegExp(`(?<!\\w)${esc(phrase)}(?!\\w)`);
        if (re.test(joined)) { scale *= k; joined = joined.replace(new RegExp(`(?<!\\w)${esc(phrase)}(?!\\w)`, 'g'), ' '); }
      }
      const kept = [];
      for (const w of joined.split(/\s+/).filter(Boolean)) {
        if (w in INTENSIFIERS) { scale *= INTENSIFIERS[w]; continue; }
        if (w in DIMINISHERS) { scale *= DIMINISHERS[w]; continue; }
        if (NEGATORS.has(w) || w.endsWith("n't")) { negated = true; continue; }
        if (w === 'too' && negated) continue;
        kept.push(w);
      }
      const content = kept.join(' ').replaceAll(' - ', ' ').replaceAll('-', ' ').trim();
      const core = content.split(/\s+/).filter(w => w && !FILLER.has(w)).join(' ');
      if (core) out.push({ text: part, core, scale: Math.round(Math.min(scale, 2.2) * 1000) / 1000, negated });
    }
    return out;
  }

  salience(vec) {
    if (!vec.some(Boolean)) return 0;
    return Math.max(...this.heads.anchor_vectors.map(a => dot(a, vec)));
  }

  interpret(brief, limitTerms = 6) {
    if (typeof brief !== 'string' || !brief.trim()) throw new Error('Provide a non-empty brief.');
    brief = brief.slice(0, 4000);
    let clauses = IntentModel.clauses(brief);
    if (!clauses.length) clauses = [{ text: brief, core: brief.toLowerCase(), scale: 1, negated: false }];
    const D = [], Wt = [], details = [];
    const anchors = this.heads.anchor_vectors, support = this.heads.axis_support;
    for (const c of clauses) {
      const vec = this.embed(c.core);
      if (!vec.some(Boolean)) continue;
      const raw = this.rawAxes(vec);
      const sims = anchors.map(a => dot(a, vec));
      const sal = Math.max(...sims);
      const w = clamp((sal - 0.25) / 0.45, 0.05, 1);
      let delta = raw.map(v => (v - 0.5) * c.scale * (c.negated ? -0.7 : 1));
      const top = sims.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 5);
      const pos = top.map(([s]) => Math.max(s, 0));
      const den = Math.max(pos.reduce((a, b) => a + b, 0), 1e-9);
      delta = delta.map((d, k) => d * (0.35 + 0.65 * top.reduce((acc, [, i], t) => acc + support[i][k] * pos[t], 0) / den));
      D.push(delta); Wt.push(w); details.push({ ...c, salience: r3(sal), weight: r3(w), vector: vec });
    }
    if (!D.length) throw new Error('The brief has no words the intent model can read.');
    const wsum = Wt.reduce((a, b) => a + b, 0);
    const values = AXES.map((_, k) => {
      let comb = D.reduce((acc, d, i) => acc + d[k] * Wt[i], 0) / wsum;
      const sum = D.reduce((a, d) => a + d[k], 0), abs = D.reduce((a, d) => a + Math.abs(d[k]), 0);
      comb *= 1 + 0.25 * (D.length > 1 ? 1 : 0) * (Math.abs(sum) / Math.max(abs, 1e-9));
      return clamp(0.5 + comb);
    });
    const axes = {};
    AXES.forEach((name, k) => {
      const movers = D.map((d, i) => [Math.abs(d[k]) * Wt[i], details[i].text, d[k]]).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
      axes[name] = { value: r3(values[k]), drivers: movers.slice(0, 3).filter(m => m[0] > 0.01).map(([, t, p]) => ({ clause: t, push: r3(p) })) };
    });
    const terms = this.matchTerms(details, limitTerms);
    const positive = details.filter(d => !d.negated).map(d => d.core).join(' ');
    return { axes, clauses: details.map(({ vector, ...rest }) => rest), terms, vector: this.embed(positive || brief) };
  }

  matchTerms(details, limit = 6) {
    const protos = this.heads.term_vectors;
    const threshold = this.manifest.term_threshold ?? 0.55;
    const tokens = {}, excluded = [], matches = [];
    for (const d of details) {
      const sims = protos.map(p => dot(p, d.vector));
      const order = sims.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3);
      const best = order[0][0];
      for (const [rank, [s, i]] of order.entries()) {
        if (s < threshold || (rank && s < best - 0.06)) break;
        const term = this.terms[i].term;
        if (d.negated) excluded.push(term);
        else tokens[term] = r3((tokens[term] ?? 0) + r3(Math.min(3, d.scale) * (s - threshold + 0.1) / (1.1 - threshold)));
        matches.push({ clause: d.text, term, similarity: r3(s), negated: d.negated });
      }
    }
    for (const t of excluded) delete tokens[t];
    const ranked = Object.entries(tokens).sort((a, b) => b[1] - a[1]).slice(0, limit);
    return { tokens: Object.fromEntries(ranked.map(([k, v]) => [k, Math.max(v, 0.1)])), excluded: [...new Set(excluded)].sort(), matches };
  }

  palette(vec) {
    const lab = this.linear(vec, 'palette_w', 'palette_b');
    return [0, 1, 2, 3, 4].map(i => oklabToHex(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]));
  }

  fontCandidates(vec, axes, { limit = 4 } = {}) {
    if (!this.fonts) return null;
    const tags = this.heads.tag_vectors.map(t => dot(t, vec));
    const mean = tags.reduce((a, b) => a + b, 0) / tags.length;
    const profile = tags.map(t => t - mean);
    const fonts = this.fonts.fonts;
    const tagMeans = profile.map((_, k) => fonts.reduce((a, f) => a + f.tags[k], 0) / fonts.length);
    const v = name => axes[name].value;
    const score = (f, role) => {
      let s = 0; for (let k = 0; k < profile.length; k++) s += profile[k] * (f.tags[k] - tagMeans[k]) / 100;
      const cat = f.category;
      // Classification priors from the axes; each is a stated rule, not a learned weight.
      if (role === 'body') {
        if (!['Sans Serif', 'Serif'].includes(cat)) return -Infinity;
        if (!(f.weights.includes(400) && (f.weights.includes(700) || f.axes.wght))) return -Infinity;
        if ((f.popularity ?? 9999) > 400) s -= 0.15;
        if (cat === 'Serif') s += 0.12 * (0.5 - v('technicality')) + 0.08 * (0.5 - v('era'));
        if (cat === 'Sans Serif') s += 0.12 * (v('technicality') - 0.5);
      } else if (role === 'display') {
        if (cat === 'Handwriting' && v('formality') > 0.55) return -Infinity;
        if (cat === 'Display') s += 0.25 * (v('expressiveness') - 0.55);
        if (cat === 'Monospace') s += 0.2 * (v('technicality') - 0.75);
        if (cat === 'Serif') s += 0.1 * (0.5 - v('technicality'));
        if ((f.popularity ?? 9999) > 900) s -= 0.1;
      } else if (role === 'mono') {
        if (cat !== 'Monospace') return -Infinity;
      }
      if (f.axes.wght) s += 0.03;
      return s;
    };
    const rank = role => fonts.map(f => ({ f, s: score(f, role) })).filter(x => Number.isFinite(x.s)).sort((a, b) => b.s - a.s || a.f.family.localeCompare(b.f.family)).slice(0, limit)
      .map(({ f, s }) => ({ family: f.family, category: f.category, variable_axes: Object.keys(f.axes), weights: f.weights, affinity: r3(s), popularity_rank: f.popularity }));
    const topTags = this.fonts.tag_names.map((n, k) => [n, profile[k]]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, p]) => ({ tag: n, lean: r3(p) }));
    return { expressive_profile: topTags, display: rank('display'), body: rank('body'), mono: v('technicality') > 0.6 ? rank('mono').slice(0, 2) : [],
      method: 'zero-shot: brief embedding vs. authored tag descriptors, matched to Google Fonts human-rated expressive tags; category priors from axes',
      source: this.fonts.source };
  }
}

function oklabToHex(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const [l, m, s] = [l_ ** 3, m_ ** 3, s_ ** 3];
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const g = x => clamp(x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055);
  return '#' + lin.map(x => Math.round(g(x) * 255).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- design reasoning
const RATIOS = [[1.125, 'major second'], [1.2, 'minor third'], [1.25, 'major third'], [1.333, 'perfect fourth'], [1.414, 'augmented fourth'], [1.5, 'perfect fifth'], [1.618, 'golden ratio']];
const A11Y_WORDS = /\b(accessib\w*|a11y|wcag|aaa|high contrast|low vision|elderly|older (adults|people)|seniors|government|public service|council|nhs|healthcare|hospital|patients?|education|school|students?|benefits)\b/i;
const KIND_UI = /\b(dashboard|admin|console|table|crm|inbox|editor|settings|workspace|app screen|tool|terminal|portal)\b/i;

/**
 * Deterministic starting parameters from intent axes. Every value lists the rule that produced it; the
 * agent must keep it or record a reason to change it (design reasoning ledger, step by step).
 */
export function designParameters(axes, brief = '', kind) {
  const v = n => axes[n].value;
  const surface = kind ?? (KIND_UI.test(brief) ? 'ui' : 'website');
  const E = v('energy'), F = v('formality'), D = v('density'), X = v('expressiveness'), L = v('lightness'), C = v('chroma'), K = v('contrast'), H = v('technicality');
  const theme = L < 0.42 ? 'dark' : L > 0.58 ? 'light' : 'either';
  const level = A11Y_WORDS.test(brief) || K > 0.85 ? 'AAA' : 'AA';
  const scaleDrive = clamp(0.65 * X + 0.35 * (1 - D) - (surface === 'ui' ? 0.25 : 0));
  const target = 1.125 + 0.5 * scaleDrive;
  const [ratio, ratioName] = RATIOS.reduce((best, r) => Math.abs(r[0] - target) < Math.abs(best[0] - target) ? r : best);
  const base = surface === 'ui' && D > 0.68 ? 14 : 16;
  const steps = [-2, -1, 0, 1, 2, 3, 4, 5].map(k => ({ step: k, px: Math.round(base * ratio ** k * 100) / 100 }));
  const display = steps.at(-1).px;
  const spaceBase = D > 0.62 ? 4 : 8;
  const sectionMultiplier = Math.round(4 + 10 * (1 - D));
  const motionProfile = E < 0.25 ? 'still' : E < 0.5 ? 'composed' : E < 0.75 ? 'lively' : 'kinetic';
  const duration = Math.round(900 - 520 * E);
  const easing = X > 0.6 ? 'expo.out / cubic-bezier(0.16, 1, 0.3, 1)' : F > 0.65 ? 'power2.out / cubic-bezier(0.33, 1, 0.68, 1)' : 'power3.out / cubic-bezier(0.22, 1, 0.36, 1)';
  const smooth = surface === 'website' && E >= 0.3 && X >= 0.4;
  return {
    surface, theme, contrast_level: level,
    color: {
      canvas_lightness_oklch: r3(theme === 'dark' ? 0.13 + 0.08 * L : 0.93 + 0.05 * L),
      accent_chroma_oklch: r3(0.04 + 0.22 * C), neutral_tint_chroma_oklch: r3(0.004 + 0.018 * C),
      chromatic_roles: C < 0.3 ? '1 accent' : C < 0.65 ? '1–2 accents' : '2–3 accents with one dominant',
      contrast_intent: K > 0.7 ? 'stark: large lightness gaps between canvas, text and accent' : K < 0.35 ? 'soft: close values; keep text pairs at the WCAG floor or above' : 'moderate',
      rules: ['canvas lightness: dark 0.13–0.21 or light 0.93–0.98 OKLCH by lightness axis', 'accent chroma: 0.04 + 0.22 × chroma axis', 'every text pair measured; no pair below ' + (level === 'AAA' ? '7:1' : '4.5:1')],
    },
    typography: {
      ratio, ratio_name: ratioName, base_px: base, scale_px: steps,
      display_size: `clamp(${Math.round(display * 0.55)}px, ${(display / 14.4).toFixed(2)}vw + 1rem, ${Math.round(display)}px)`,
      body_line_height: r3(1.45 + 0.2 * (1 - D)), display_line_height: r3(clamp(1.12 - 0.22 * X, 0.9, 1.15)),
      display_tracking_em: r3(-0.005 - 0.035 * X), measure_ch: D > 0.6 ? '55–70' : '60–75',
      rules: ['ratio = nearest standard step to 1.125 + 0.5 × (0.65·expressiveness + 0.35·(1−density)) (−0.25 drive for app surfaces)', 'body 16px on public pages; 14px only for dense app chrome', 'display sizes fluid with clamp()'],
    },
    spacing: {
      base_px: spaceBase, scale_px: [1, 2, 3, 4, 6, 8, 12, 16].map(k => k * spaceBase), section_gap_px: sectionMultiplier * spaceBase * 2,
      rules: ['base 4px when density > 0.62, else 8px', 'section gap = (4 + 10·(1−density)) × 2 × base', 'component gaps ≤ section gap / 4 so groups read as groups'],
    },
    negative_space: {
      first_view_ink_coverage: [r3(0.1 + 0.25 * D), r3(0.28 + 0.32 * D)], focal_points_first_view: D > 0.7 ? '≤ 3' : '1',
      rules: ['ink coverage band from density; measured by the audit on the first-view screenshot', 'one focal point per view on public pages'],
    },
    motion: {
      profile: motionProfile, base_duration_ms: duration, easing,
      reveal_distance_px: Math.round(8 + 40 * E * X), stagger_s: r3(0.04 + 0.08 * (1 - E)),
      smooth_scroll: smooth ? { library: 'lenis', duration_s: r3(1.0 + 0.3 * (1 - E)), easing: 't => Math.min(1, 1.001 - Math.pow(2, -10 * t))', drive: 'gsap.ticker + lagSmoothing(0) + ScrollTrigger.update', reduced_motion: 'disable entirely' } : null,
      scroll_driven: X > 0.45 && surface === 'website' ? ['line-mask text reveals', 'clip-path media reveals', 'scrubbed statement fill', 'subtle hero parallax (≤10% yPercent)'] : ['state transitions only'],
      page_transitions: X > 0.6 && E > 0.45 && surface === 'website' ? 'barba/taxi or View Transitions API, with focus moved to the new <h1> and title announced' : 'none',
      rules: ['duration = 900 − 520·energy ms', 'animate transform and opacity only', 'every motion has a prefers-reduced-motion path (no smooth scroll, no parallax, instant reveals)'],
    },
    geometry_note: 'Corner radius and shape come from product, materials and brand (design.md), not from the vibe; the intent model does not decide them.',
  };
}

const CLICHES = JSON.parse(fs.readFileSync(path.join(here, '..', 'cliches.json'), 'utf8'));

/** Product categories named in the brief, each with the palette an average model would reach for. */
export function clicheWarnings(brief) {
  const t = ` ${brief.toLowerCase()} `;
  // `always` entries (the model house palette) apply to every brief; the rest match category keywords as whole words.
  return CLICHES.categories.filter(c => c.always || c.keywords.some(k => new RegExp(`(?<![\\p{L}\\p{N}])${k.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(t))).map(c => ({
    category: c.id, label: c.label, cliche_palette: Object.keys(c.classes), look_elsewhere: c.look_elsewhere,
    rule: c.always
      ? 'Whatever the category, models default to paper + ink + one rust or ochre accent. Choose a different palette structure (creative-direction.md, palette structures), not just a different accent.'
      : 'The category is not the palette: source the dominant hue from a product fact, or record why the cliché is deliberate.',
  }));
}

let shared;
export function loadModel(dir) { if (!dir && shared) return shared; const m = new IntentModel(dir); if (!dir) shared = m; return m; }

/** Full interpretation an agent consumes: axes with drivers, vocabulary terms, typical palette (diagnostic), cliché warnings, fonts and parameters. */
export function interpretBrief(brief, { kind, theme, dir } = {}) {
  const model = loadModel(dir);
  const res = model.interpret(brief);
  const params = designParameters(res.axes, brief, kind);
  const chosenTheme = theme ?? (params.theme === 'either' ? 'light' : params.theme);
  const axes = Object.fromEntries(Object.entries(res.axes).map(([k, a]) => [k, { ...a, reads_as: describe(k, a.value) }]));
  return {
    tool: 'unparalleled-intent', model: model.manifest.version, brief,
    clauses: res.clauses, axes,
    vocabulary_terms: res.terms.tokens, excluded_terms: res.terms.excluded, term_matches: res.terms.matches,
    typical_palette: { colors: model.palette(res.vector), meaning: 'What these words usually mean in the training data: the average reading, i.e. the default to beat. Diagnostic only; never use it as the palette.' },
    cliche_warnings: clicheWarnings(brief),
    fonts: model.fontCandidates(res.vector, res.axes),
    parameters: params,
    color_engine_request: { tokens: Object.keys(res.terms.tokens).length ? res.terms.tokens : undefined, brief: Object.keys(res.terms.tokens).length ? undefined : brief, theme: chosenTheme, level: params.contrast_level, apca: true, font_size_px: params.typography.base_px },
    evaluation: model.manifest.evaluation,
    limits: [
      'Color axes are learned from measured PAT palettes; the other axes from project-authored anchors and teacher distillation. Neither is a human rating of this brief.',
      'Values are starting parameters for design reasoning, not decisions: product facts, an existing brand and the user\'s explicit choices override them.',
      'Font candidates are retrieval against Google Fonts expressive tags; check licensing, language support and pairing in a rendered specimen.',
    ],
  };
}

const WORDS = {
  lightness: ['dark canvas', 'dim', 'mid', 'light', 'very light canvas'], chroma: ['near-neutral', 'muted', 'moderate color', 'saturated', 'vivid'],
  temperature: ['cool', 'cool-leaning', 'neutral temperature', 'warm-leaning', 'warm'], contrast: ['very soft', 'soft', 'moderate', 'strong', 'stark'],
  hue_spread: ['monochrome', 'narrow hues', 'some hue range', 'multi-hue', 'polychrome'], energy: ['still', 'calm', 'composed', 'lively', 'kinetic'],
  formality: ['casual', 'relaxed', 'balanced', 'formal', 'very formal'], density: ['very airy', 'airy', 'balanced density', 'compact', 'dense'],
  expressiveness: ['austere', 'restrained', 'measured', 'expressive', 'ornamental'], technicality: ['handmade/organic', 'human', 'neutral', 'technical', 'machine/digital'],
  era: ['heritage', 'classic', 'contemporary', 'forward', 'futuristic'],
};
const describe = (axis, v) => WORDS[axis][Math.min(4, Math.floor(v * 5))];
