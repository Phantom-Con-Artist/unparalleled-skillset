// Palette library: Sanzo Wada's 348 combinations and common colour names, with measured relationships.
// Data and licences: SOURCES.md. How to use it in a design: references/palette-library.md.
// Everything here is measurement. Nothing in this file says which combination is good for a product.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let wadaData, xkcdData;
export const wada = () => (wadaData ??= JSON.parse(fs.readFileSync(path.join(here, 'wada.json'), 'utf8')));
const xkcd = () => (xkcdData ??= JSON.parse(fs.readFileSync(path.join(here, 'xkcd.json'), 'utf8')));

// ---- colour maths (sRGB, OKLab/OKLCH after Björn Ottosson, WCAG 2.2 relative luminance)

export function parseHex(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`Not a hex colour: ${hex}`);
  const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}
export const normalizeHex = hex => toHex(parseHex(hex));
const toHex = rgb => '#' + rgb.map(c => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('');
const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.sign(c) * Math.abs(c) ** (1 / 2.4) - 0.055);

export function oklab(hex) {
  const [r, g, b] = parseHex(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

export function oklch(hex) {
  const [L, a, b] = oklab(hex);
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { L, C: Math.hypot(a, b), h: h < 0 ? h + 360 : h };
}

function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

/** OKLCH to hex. Chroma is reduced (hue and lightness kept) until the colour fits sRGB. */
export function fromOklch({ L, C, h }) {
  const rad = (h * Math.PI) / 180;
  const at = c => oklabToLinear([L, c * Math.cos(rad), c * Math.sin(rad)]);
  const fits = rgb => rgb.every(v => v >= -1e-6 && v <= 1 + 1e-6);
  let rgb = at(C);
  if (!fits(rgb)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (fits(at(mid))) lo = mid; else hi = mid; }
    rgb = at(lo);
  }
  return toHex(rgb.map(toGamma));
}

/** Distance in OKLab. Below about 0.02 most people see no difference; the audit treats 0.03 as "the same colour". */
export function deltaE(x, y) {
  const [p, q] = [oklab(x), oklab(y)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export function luminance(hex) {
  const [r, g, b] = parseHex(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio, floored to two decimals so 4.499 never reads as 4.5. */
export function contrast(x, y) {
  const [hi, lo] = [luminance(x), luminance(y)].sort((a, b) => b - a);
  return Math.floor(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

// ---- plain-language names (this project's approximate scheme, modelled on ISCC–NBS modifiers)

const HUES = [
  [0, 'purplish red'], [20, 'red'], [40, 'reddish orange'], [52, 'orange'], [70, 'yellowish orange'], [90, 'yellow'],
  [118, 'yellowish green'], [135, 'green'], [160, 'bluish green'], [180, 'blue-green'], [215, 'greenish blue'],
  [245, 'blue'], [280, 'violet'], [305, 'purple'], [335, 'reddish purple'], [355, 'purplish red'],
];
const hueWord = h => HUES.reduce((name, [start, word]) => (h >= start ? word : name), 'purplish red');

/** Describe a colour in plain words, such as "deep reddish orange" or "pale grayish blue". */
export function describe(hex) {
  const { L, C, h } = oklch(hex);
  if (C < 0.02) {
    const base = L >= 0.97 ? 'white' : L >= 0.82 ? 'light gray' : L >= 0.55 ? 'gray' : L >= 0.35 ? 'dark gray' : L >= 0.2 ? 'near-black' : 'black';
    if (C >= 0.008 && L >= 0.2 && L < 0.97) {
      if (h >= 20 && h < 120) return `warm ${base}`;
      if (h >= 180 && h < 300) return `cool ${base}`;
    }
    return base;
  }
  let hue = hueWord(h);
  const warmEarth = h >= 40 && h < 90;
  if (warmEarth && L < 0.6 && C < 0.15) hue = h < 52 ? 'reddish brown' : h < 70 ? 'brown' : 'yellowish brown';
  else if (h >= 90 && h < 135 && L < 0.62 && C < 0.14) hue = h < 118 ? 'olive' : 'olive green';
  else if ((h >= 335 || h < 52) && L >= 0.7) hue = h >= 335 && h < 355 ? 'purplish pink' : h >= 40 ? 'yellowish pink' : 'pink';
  else if (h >= 52 && h < 118 && L >= 0.86 && C < 0.08) hue = h < 70 ? 'beige' : 'cream';
  const tone = L >= 0.9 ? 'very light' : L >= 0.78 ? 'light' : L >= 0.55 ? '' : L >= 0.4 ? 'dark' : 'very dark';
  const vividness = C < 0.05 ? 'grayish' : C < 0.1 ? 'muted' : C < 0.17 ? '' : 'vivid';
  let words;
  if ((tone === 'dark' || tone === 'very dark') && C >= 0.1) words = [tone === 'dark' ? 'deep' : 'very deep'];
  else if ((tone === 'light' || tone === 'very light') && C < 0.1) words = [tone === 'light' ? 'pale' : 'very pale', vividness === 'grayish' ? 'grayish' : ''];
  else if (vividness === 'vivid') words = ['vivid'];
  else words = [tone, vividness];
  return [...words.filter(Boolean), hue].join(' ');
}

/** The closest common names (xkcd survey, CC0) and Wada names to a colour. */
export function names(hex, limit = 3) {
  const all = [
    ...xkcd().names.map(([name, value]) => ({ name, hex: value, source: 'xkcd' })),
    ...wada().colors.map(c => ({ name: c.name, hex: c.hex, source: 'wada' })),
  ];
  return all
    .map(entry => ({ ...entry, deltaE: round(deltaE(hex, entry.hex)) }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, limit);
}

// ---- the Wada dictionary

const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const colorEntry = i => { const c = wada().colors[i]; return { index: i, name: c.name, hex: c.hex, cmyk: c.cmyk, chapter: c.chapter }; };
const combinationsOf = i => wada().combinations.flatMap((members, k) => (members.includes(i) ? [k + 1] : []));

/** One combination by its number in the dictionary (1–348), with measurements. */
export function combination(number) {
  const id = Number(number);
  const members = Number.isInteger(id) ? wada().combinations[id - 1] : undefined;
  if (!members) throw new Error(`Wada combinations are numbered 1–${wada().combinations.length}; got ${id}.`);
  const colors = members.map(colorEntry);
  return { id, colors, measures: measure(colors.map(c => c.hex)) };
}

/** The Wada colours closest to a colour, with the combinations each appears in. */
export function near(hex, { limit = 5 } = {}) {
  return wada().colors
    .map((c, i) => ({ ...colorEntry(i), deltaE: round(deltaE(hex, c.hex)), combinations: combinationsOf(i) }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, limit);
}

/**
 * Combinations that contain a colour close to a given pigment: the partners Wada chose for it.
 * `within` is the largest OKLab distance accepted; the closest `matches` dictionary colours are used.
 */
export function combosFor(hex, { size, within = 0.12, matches = 3, limit = 12 } = {}) {
  const close = near(hex, { limit: matches }).filter(c => c.deltaE <= within);
  const seen = new Set();
  const out = [];
  for (const match of close) {
    for (const id of match.combinations) {
      if (seen.has(id)) continue;
      seen.add(id);
      const combo = combination(id);
      if (size && combo.colors.length !== size) continue;
      out.push({ ...combo, match: { name: match.name, hex: match.hex, deltaE: match.deltaE }, partners: combo.colors.filter(c => c.index !== match.index) });
    }
  }
  return { pigment: normalizeHex(hex), matches: close, combinations: out.slice(0, limit), more: Math.max(0, out.length - limit) };
}

/** Combinations filtered by measured properties, in a seeded order so repeated builds do not converge on the same few. */
export function browse({ size, theme, vividness, temperature, exclude = [], limit = 12, seed } = {}) {
  const used = new Set(exclude.map(Number));
  const order = Number.isInteger(seed) ? seed : Date.now() % 2 ** 31;
  const rng = mulberry32(order);
  const all = wada().combinations.map((_, k) => combination(k + 1)).filter(c => !used.has(c.id)
    && (!size || c.colors.length === size)
    && (!theme || c.measures.character === theme || (theme === 'light' && c.measures.lightness.max >= 0.86) || (theme === 'dark' && c.measures.lightness.min <= 0.3))
    && (!vividness || c.measures.vividness === vividness)
    && (!temperature || c.measures.temperature === temperature));
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return { seed: order, total: all.length, combinations: all.slice(0, limit) };
}

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- measured relationships

const isWarm = h => h < 110 || h >= 330;
const isCool = h => h >= 150 && h < 300;

function hueSpread(hues) {
  if (hues.length < 2) return 0;
  const sorted = [...hues].sort((a, b) => a - b);
  let gap = 360 - sorted[sorted.length - 1] + sorted[0];
  for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, sorted[i] - sorted[i - 1]);
  return 360 - gap;
}

/** Measured description of a set of colours: lightness range, chroma, hue relationship, temperature, best text pair. */
export function measure(hexes) {
  const lch = hexes.map(hex => ({ hex, ...oklch(hex) }));
  const Ls = lch.map(c => c.L), Cs = lch.map(c => c.C);
  const chromatic = lch.filter(c => c.C >= 0.04);
  const spread = hueSpread(chromatic.map(c => c.h));
  const opposite = chromatic.some((a, i) => chromatic.some((b, j) => j > i && Math.abs(((a.h - b.h + 540) % 360) - 180) <= 30));
  const relation = chromatic.length === 0 ? 'neutrals only'
    : chromatic.length === 1 ? 'one hue with neutrals'
    : spread <= 40 ? 'analogous (hues within 40°)'
    : opposite ? 'complementary (a pair about 180° apart)'
    : spread <= 120 ? 'related hues (within 120°)' : 'contrasting hues';
  const warm = chromatic.filter(c => isWarm(c.h)).length, cool = chromatic.filter(c => isCool(c.h)).length;
  let best = null;
  for (let i = 0; i < hexes.length; i++) for (let j = i + 1; j < hexes.length; j++) {
    const ratio = contrast(hexes[i], hexes[j]);
    if (!best || ratio > best.ratio) best = { a: hexes[i], b: hexes[j], ratio };
  }
  const meanL = Ls.reduce((s, v) => s + v, 0) / Ls.length;
  return {
    lightness: { min: round(Math.min(...Ls)), max: round(Math.max(...Ls)), range: round(Math.max(...Ls) - Math.min(...Ls)) },
    chroma: { min: round(Math.min(...Cs)), max: round(Math.max(...Cs)) },
    character: meanL >= 0.7 ? 'light' : meanL <= 0.45 ? 'dark' : 'mid',
    vividness: Math.max(...Cs) < 0.1 ? 'muted' : Math.max(...Cs) >= 0.17 ? 'vivid' : 'moderate',
    temperature: chromatic.length === 0 ? 'neutral' : warm && !cool ? 'warm' : cool && !warm ? 'cool' : 'mixed',
    relation,
    hueSpread: Math.round(spread),
    bestTextPair: best,
    textReady: Boolean(best && best.ratio >= 4.5),
  };
}

// ---- adapting a combination to screen roles

/**
 * Map 2–4 colours onto roles for a light or dark theme: ground, text, support fills, accent, on-accent text.
 * Colours the combination lacks (a ground light or dark enough, a text colour with 4.5:1) are derived from its own
 * hues and marked "derived". Every pair the roles create is measured. This is a starting point to judge in captures.
 */
export function adapt(input, { theme = 'light' } = {}) {
  if (!['light', 'dark'].includes(theme)) throw new Error('theme must be light or dark');
  const colors = input.map(c => (typeof c === 'string' ? { hex: normalizeHex(c) } : { ...c, hex: normalizeHex(c.hex) }))
    .map(c => ({ ...c, name: c.name ?? describe(c.hex), ...oklch(c.hex) }));
  if (colors.length < 2) throw new Error('adapt needs at least two colours');
  const light = theme === 'light';
  const notes = [];
  const byL = [...colors].sort((a, b) => a.L - b.L);
  const edge = light ? byL[byL.length - 1] : byL[0];
  const role = (name, c, source) => ({ role: name, hex: c.hex, name: c.name, oklch: fmt(c.hex), source });

  let ground, groundMember = null;
  if (light ? edge.L >= 0.86 : edge.L <= 0.3) { ground = role('ground', edge, 'from the combination'); groundMember = edge; }
  else {
    const hex = fromOklch({ L: light ? 0.965 : 0.18, C: Math.min(edge.C, light ? 0.025 : 0.03), h: edge.h });
    ground = role('ground', { hex, name: describe(hex) }, `derived: ${edge.name} at ${light ? 'high' : 'low'} lightness`);
    notes.push(`No colour in the combination is ${light ? 'light' : 'dark'} enough to be a reading ground, so the ground is ${edge.name}'s hue at ${light ? 'high' : 'low'} lightness.`);
  }

  let rest = colors.filter(c => c !== groundMember);
  const candidates = rest.map(c => ({ c, ratio: contrast(c.hex, ground.hex) })).sort((a, b) => b.ratio - a.ratio);
  let text, textMember = null;
  if (candidates[0] && candidates[0].ratio >= 4.5 && candidates[0].c.C < 0.15) { text = role('text', candidates[0].c, 'from the combination'); textMember = candidates[0].c; }
  else {
    const anchor = light ? byL[0] : byL[byL.length - 1];
    let L = light ? 0.24 : 0.93, hex;
    for (let i = 0; i < 20; i++) {
      hex = fromOklch({ L, C: Math.min(anchor.C, 0.035), h: anchor.h });
      if (contrast(hex, ground.hex) >= 7 || L <= 0.06 || L >= 0.99) break;
      L = clamp(L + (light ? -0.02 : 0.01));
    }
    text = role('text', { hex, name: describe(hex) }, `derived: ${anchor.name}'s hue at ${light ? 'low' : 'high'} lightness`);
    notes.push(`No colour in the combination reads as body text on the ground (4.5:1), so the text colour is derived from ${anchor.name}'s hue.`);
  }
  rest = rest.filter(c => c !== textMember);

  const byChroma = [...rest].sort((a, b) => b.C - a.C);
  const roles = [ground, text];
  const pairs = [pair('text on ground', text.hex, ground.hex, 'text', 4.5)];
  let accent = null;
  if (byChroma.length) {
    const a = byChroma[0];
    accent = role('accent', a, 'from the combination: the most saturated remaining colour');
    roles.push(accent);
    // Text on the accent: the palette's own text or ground first, then near-white or near-black tinted to the accent's hue.
    const tints = [fromOklch({ L: 0.985, C: Math.min(a.C, 0.012), h: a.h }), fromOklch({ L: 0.16, C: Math.min(a.C, 0.02), h: a.h })];
    // Pure white or black only when no tinted option reaches 4.5:1 (an accent of middle lightness).
    const options = [text.hex, ground.hex, ...tints, '#ffffff', '#000000'].map(hex => ({ hex, ratio: contrast(hex, a.hex) }));
    const onAccent = options.find(o => o.ratio >= 4.5) ?? [...options].sort((x, y) => y.ratio - x.ratio)[0];
    const pure = onAccent.hex === '#ffffff' || onAccent.hex === '#000000';
    roles.push({ role: 'on-accent', hex: onAccent.hex, name: onAccent.hex === text.hex ? text.name : onAccent.hex === ground.hex ? ground.name : describe(onAccent.hex), oklch: fmt(onAccent.hex), source: onAccent.hex === text.hex ? 'the text colour' : onAccent.hex === ground.hex ? 'the ground colour' : pure ? 'pure white or black: the only option at 4.5:1' : 'derived: a tinted near-white or near-black on the accent' });
    if (pure && onAccent.ratio >= 4.5) notes.push(`The accent sits at middle lightness, so only pure ${onAccent.hex === '#ffffff' ? 'white' : 'black'} reads on it at 4.5:1. Keep text on the accent short, or darken the accent for text-bearing controls.`);
    if (onAccent.ratio < 4.5) notes.push('No text colour reaches 4.5:1 on the accent. Use the accent for fills and marks, not for buttons with labels.');
    pairs.push(pair('accent against ground (buttons, focus, marks)', a.hex, ground.hex, 'non-text', 3));
    pairs.push(pair('on-accent text on accent', onAccent.hex, a.hex, 'text', 4.5));
    if (contrast(a.hex, ground.hex) < 3) {
      let L = a.L, hex = a.hex;
      for (let i = 0; i < 40 && contrast(hex, ground.hex) < 3; i++) { L = clamp(L + (light ? -0.015 : 0.015)); hex = fromOklch({ L, C: a.C, h: a.h }); }
      if (contrast(hex, ground.hex) >= 3) {
        roles.push({ role: 'accent-ui', hex, name: describe(hex), oklch: fmt(hex), source: `derived: the accent's hue at ${light ? 'lower' : 'higher'} lightness for controls and focus rings` });
        pairs.push(pair('accent-ui against ground', hex, ground.hex, 'non-text', 3));
        notes.push(`The accent is below 3:1 on the ground. Keep it for large fills and use accent-ui (${hex}) for controls, focus rings and thin marks.`);
      } else notes.push('The accent cannot reach 3:1 on this ground at its hue; give controls another colour.');
    }
    byChroma.slice(1).forEach((c, i) => {
      const support = role(`support-${i + 1}`, c, 'from the combination: a large fill (bands, panels, illustration)');
      roles.push(support);
      const onSupport = [text.hex, ground.hex].map(hex => ({ hex, ratio: contrast(hex, c.hex) })).sort((x, y) => y.ratio - x.ratio)[0];
      pairs.push(pair(`text on support-${i + 1} (${onSupport.hex === text.hex ? 'text colour' : 'ground colour'})`, onSupport.hex, c.hex, 'text', 4.5));
    });
  } else notes.push('Two colours only: one became the ground and one the text, so there is no accent. Add one from the product, or use another combination.');

  const failing = pairs.filter(p => !p.passes);
  if (failing.length) notes.push(`${failing.length} pair(s) below their requirement: ${failing.map(p => p.pair).join('; ')}. Do not use those pairings for text or controls.`);
  return {
    theme,
    roles,
    pairs,
    notes,
    area: 'Starting split to judge in captures: ground 60–70%, support fills 20–30%, accent 5–10%. One dominant colour with a sharp accent reads stronger than evenly spread colours.',
    css: `:root {\n${roles.map(r => `  --color-${r.role}: ${r.hex}; /* ${r.name}; ${r.oklch} */`).join('\n')}\n}`,
  };
}

function pair(name, fg, bg, kind, needs) {
  const ratio = contrast(fg, bg);
  return { pair: name, foreground: fg, background: bg, kind, ratio, needs, passes: ratio >= needs };
}

const clamp = L => Math.min(0.99, Math.max(0.05, L));
const fmt = hex => { const { L, C, h } = oklch(hex); return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${h.toFixed(1)})`; };
