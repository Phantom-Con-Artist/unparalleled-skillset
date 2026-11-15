#!/usr/bin/env node
// Brand kit from a brief: intent read → color roles (Color Intelligence Layer when installed) → type scale →
// spacing rhythm → negative space → motion → audit expectations. Writes brandkit.json and tokens.css.
// Usage: node scripts/brandkit.mjs "<brief>" [--name "Product"] [--kind website|ui] [--theme light|dark]
//          [--ledger design-reasoning.md] [--set typography.ratio=1.333] [--colors generate.json]
//          [--fonts "Display Family,Body Family"] [--out-dir brand]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { interpretBrief } from '../engine/intent/index.mjs';
import { checkLedger } from './ledger-check.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function colorCli() {
  const candidates = [process.env.COLOR_INTELLIGENCE_BIN, path.resolve(here, '../../../../packages/color-intelligence/.venv/bin/color-intelligence'), 'color-intelligence'].filter(Boolean);
  for (const c of candidates) {
    const r = spawnSync(c, ['doctor'], { encoding: 'utf8' });
    if (r.status === 0) return c;
  }
  return null;
}

function setPath(obj, key, value) {
  const parts = key.split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) o = o[p] ??= {};
  const num = Number(value);
  o[parts.at(-1)] = value === 'true' ? true : value === 'false' ? false : Number.isFinite(num) && value.trim() !== '' ? num : value;
}

const kebab = s => s.replace(/_/g, '-');

export function buildKit({ brief, name, kind, theme, overrides = [], colors, fonts, ledger }) {
  const intent = interpretBrief(brief, { kind, theme });
  const p = structuredClone(intent.parameters);
  for (const o of overrides) { const [k, ...v] = o.split('='); setPath(p, k, v.join('=')); }
  if (overrides.some(o => o.startsWith('typography.ratio') || o.startsWith('typography.base_px'))) {
    p.typography.scale_px = [-2, -1, 0, 1, 2, 3, 4, 5].map(k => ({ step: k, px: Math.round(p.typography.base_px * p.typography.ratio ** k * 100) / 100 }));
  }
  if (overrides.some(o => o.startsWith('spacing.base_px'))) p.spacing.scale_px = [1, 2, 3, 4, 6, 8, 12, 16].map(k => k * p.spacing.base_px);

  // Color: certified roles passed with --colors; otherwise none (the kit never invents colours from vibe words).
  let colorSource = null, roles = null, certificate = null;
  if (colors) {
    const data = JSON.parse(fs.readFileSync(colors, 'utf8'));
    roles = data.roles; certificate = data.certificate; colorSource = `Color Intelligence Layer (${colors})`;
  }
  if (!roles) {
    // The intent model's typical palette is the default to beat, never a palette. Without chosen colours the kit
    // carries no colour roles and says so.
    roles = {};
    colorSource = 'none chosen: pick colours from a product fact (creative-direction.md: job, needs, palette structure), certify them with the Color Intelligence Layer, then pass --colors';
  }
  const families = fonts ? fonts.split(',').map(s => s.trim()) : [intent.fonts?.display?.[0]?.family, intent.fonts?.body?.[0]?.family];
  const t = p.typography, s = p.spacing, m = p.motion;
  const steps = Object.fromEntries(t.scale_px.map(x => [x.step < 0 ? `-${-x.step}` : `${x.step}`, x.px]));
  const kit = {
    schema: 'unparalleled-brandkit/1', name: name ?? null, brief,
    ledger: ledger ? { path: ledger, ...checkLedger(fs.readFileSync(ledger, 'utf8')) } : { path: null, pass: false, problems: ['No design-reasoning.md supplied; parameters are the engine defaults.'] },
    intent: Object.fromEntries(Object.entries(intent.axes).map(([k, a]) => [k, { value: a.value, reads_as: a.reads_as }])),
    color: { source: colorSource, cliche_warnings: intent.cliche_warnings, theme: theme ?? p.theme, roles, certificate_status: certificate?.status ?? 'uncertified', level: p.contrast_level, guidance: p.color },
    typography: { families: { display: families[0] ?? null, body: families[1] ?? families[0] ?? null, mono: intent.fonts?.mono?.[0]?.family ?? null }, ratio: t.ratio, base_px: t.base_px, steps_px: steps,
      display_size: t.display_size, line_height: { body: t.body_line_height, display: t.display_line_height }, display_tracking_em: t.display_tracking_em, measure_ch: t.measure_ch },
    spacing: { base_px: s.base_px, scale_px: s.scale_px, section_gap_px: s.section_gap_px },
    negative_space: p.negative_space,
    motion: { profile: m.profile, duration_ms: m.base_duration_ms, easing: m.easing, stagger_s: m.stagger_s, reveal_distance_px: m.reveal_distance_px, smooth_scroll: m.smooth_scroll, page_transitions: m.page_transitions, reduced_motion: 'required: native scroll, no parallax/scrub/pin, instant reveals' },
    audit_expect: { type_ratio: t.ratio, type_base_px: t.base_px, spacing_base_px: s.base_px, colors: Object.values(roles), ink_coverage: p.negative_space.first_view_ink_coverage, level: p.contrast_level },
    provenance: { intent_model: intent.model, overrides, generated_by: 'unparalleled brandkit' },
  };
  const css = [':root {',
    ...Object.entries(roles).map(([k, v]) => `  --color-${kebab(k)}: ${v};`),
    ...Object.entries(steps).map(([k, v]) => `  --step-${k}: ${(v / 16).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}rem;`),
    `  --step-display: ${t.display_size};`,
    `  --leading-body: ${t.body_line_height};`, `  --leading-display: ${t.display_line_height};`, `  --tracking-display: ${t.display_tracking_em}em;`,
    ...s.scale_px.map((v, i) => `  --space-${i + 1}: ${v / 16}rem;`), `  --space-section: ${s.section_gap_px / 16}rem;`,
    `  --duration: ${m.base_duration_ms}ms;`, `  --ease: ${m.easing.split(' / ')[1] ?? 'cubic-bezier(0.22, 1, 0.36, 1)'};`,
    ...(kit.typography.families.display ? [`  --font-display: "${kit.typography.families.display}", serif;`] : []),
    ...(kit.typography.families.body ? [`  --font-body: "${kit.typography.families.body}", sans-serif;`] : []),
    '}',
    '@media (prefers-reduced-motion: reduce) { :root { --duration: 0ms; } html { scroll-behavior: auto; } }', ''].join('\n');
  return { kit, css, intent };
}

if (process.argv[1]?.endsWith('brandkit.mjs')) {
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf(n); return i === -1 ? undefined : args[i + 1]; };
  const valueFlags = ['--name', '--kind', '--theme', '--ledger', '--set', '--colors', '--fonts', '--out-dir'];
  const sets = args.flatMap((a, i) => a === '--set' ? [args[i + 1]] : []);
  const consumed = new Set(args.flatMap((a, i) => valueFlags.includes(a) ? [i, i + 1] : []));
  const brief = args.filter((a, i) => !consumed.has(i) && !a.startsWith('--')).join(' ');
  if (!brief) { console.log('Usage: node scripts/brandkit.mjs "<brief>" [--name N] [--kind website|ui] [--theme light|dark] [--ledger design-reasoning.md] [--set key=value] [--colors generate.json] [--fonts "Display,Body"] [--out-dir brand]'); process.exit(1); }
  const { kit, css } = buildKit({ brief, name: opt('--name'), kind: opt('--kind'), theme: opt('--theme'), overrides: sets, colors: opt('--colors'), fonts: opt('--fonts'), ledger: opt('--ledger') });
  const dir = opt('--out-dir') ?? '.';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'brandkit.json'), JSON.stringify(kit, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'tokens.css'), css);
  console.log(`Brand kit written: ${path.join(dir, 'brandkit.json')} and ${path.join(dir, 'tokens.css')}`);
  console.log(`  color: ${kit.color.source}; certificate ${kit.color.certificate_status}`);
  console.log(`  type: ${kit.typography.families.display ?? '?'} / ${kit.typography.families.body ?? '?'}, ratio ${kit.typography.ratio} on ${kit.typography.base_px}px`);
  console.log(`  rhythm: ${kit.spacing.base_px}px base, sections ${kit.spacing.section_gap_px}px; motion ${kit.motion.profile} ${kit.motion.duration_ms}ms`);
  if (!kit.ledger.pass) console.log(`  ledger: ${kit.ledger.problems[0]}`);
  console.log(`Verify the build against it: node scripts/audit.mjs --css <files> --html <pages> --expect ${path.join(dir, 'brandkit.json')}`);
}
