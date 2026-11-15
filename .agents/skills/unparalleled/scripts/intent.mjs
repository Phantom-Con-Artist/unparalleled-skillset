#!/usr/bin/env node
// Read a design brief into axes, vocabulary terms, the typical palette to beat, cliché warnings, font candidates and starting parameters.
// Usage: node scripts/intent.mjs "<brief>" [--kind website|ui] [--theme light|dark] [--json] [--out intent.json]
import fs from 'node:fs';
import { interpretBrief } from '../engine/intent/index.mjs';

export function formatIntent(r) {
  const bar = v => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(v * 8))];
  const lines = [`Intent read (${r.model})`, ''];
  for (const [axis, a] of Object.entries(r.axes)) {
    const drivers = a.drivers.length ? `  ← ${a.drivers.map(d => `"${d.clause}" ${d.push > 0 ? '+' : ''}${d.push}`).join(', ')}` : '';
    lines.push(`  ${axis.padEnd(15)} ${bar(a.value)} ${a.value.toFixed(2)}  ${a.reads_as}${drivers}`);
  }
  const terms = Object.entries(r.vocabulary_terms).map(([k, v]) => `${k} ${v}`).join(', ') || 'none matched';
  lines.push('', `  vocabulary terms: ${terms}${r.excluded_terms.length ? `  (excluded: ${r.excluded_terms.join(', ')})` : ''}`);
  lines.push(`  typical palette:  ${r.typical_palette.colors.join(' ')}  (the average reading: beat it, don't use it)`);
  for (const w of r.cliche_warnings) lines.push(`  cliché warning:   ${w.label} → ${w.cliche_palette.join(' + ')}; look at ${w.look_elsewhere}`);
  const p = r.parameters;
  lines.push(`  surface/theme:    ${p.surface}, ${p.theme}, contrast ${p.contrast_level}`);
  lines.push(`  type scale:       ${p.typography.ratio} (${p.typography.ratio_name}) on ${p.typography.base_px}px; display ${p.typography.display_size}; body lh ${p.typography.body_line_height}`);
  lines.push(`  rhythm:           ${p.spacing.base_px}px base; sections ${p.spacing.section_gap_px}px; first-view ink ${p.negative_space.first_view_ink_coverage.map(v => Math.round(v * 100) + '%').join('–')}`);
  lines.push(`  motion:           ${p.motion.profile}, ${p.motion.base_duration_ms}ms, ${p.motion.easing}${p.motion.smooth_scroll ? ', Lenis inertia scroll' : ''}`);
  if (r.fonts) lines.push(`  fonts:            display ${r.fonts.display.slice(0, 3).map(f => f.family).join(' / ')} · body ${r.fonts.body.slice(0, 3).map(f => f.family).join(' / ')}${r.fonts.mono.length ? ' · mono ' + r.fonts.mono.map(f => f.family).join(' / ') : ''}`);
  lines.push('', '  Starting parameters, not decisions. Walk references/design-reasoning.md and record what you keep or change.');
  return lines.join('\n');
}

if (process.argv[1]?.endsWith('intent.mjs')) {
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf(n); return i === -1 ? undefined : args[i + 1]; };
  const values = new Set([opt('--kind'), opt('--theme'), opt('--out')]);
  const brief = args.filter(a => !a.startsWith('--') && !values.has(a)).join(' ') || (!process.stdin.isTTY ? fs.readFileSync(0, 'utf8') : '');
  if (!brief.trim() || args.includes('--help')) {
    console.log('Usage: node scripts/intent.mjs "<brief>" [--kind website|ui] [--theme light|dark] [--json] [--out intent.json]');
    process.exit(brief.trim() ? 0 : 1);
  }
  const result = interpretBrief(brief.trim(), { kind: opt('--kind'), theme: opt('--theme') });
  if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify(result, null, 2) + '\n');
  console.log(args.includes('--json') ? JSON.stringify(result, null, 2) : formatIntent(result));
}
