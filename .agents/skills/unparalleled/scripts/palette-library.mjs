#!/usr/bin/env node
// Palette library: Sanzo Wada's 348 colour combinations and common colour names, measured.
// How to use it in a design: references/palette-library.md. Sources and licences: engine/palettes/SOURCES.md.
import { adapt, browse, combination, combosFor, describe, names, near, normalizeHex, oklch } from '../engine/palettes/index.mjs';

const HELP = `Usage: node scripts/palette-library.mjs <command> [options]

  for <hex>          Combinations that contain a colour close to this pigment: the partners Wada chose for it.
                     --size 2|3|4  --within 0.12 (OKLab distance)  --limit 12
  near <hex>         The closest Wada colours and the combinations each appears in.  --limit 5
  show <number>      One combination (1–348) with its measurements.
  name <hex>         A plain-language description and the closest common names.
  adapt <number|hex,hex,...>
                     Map a combination onto screen roles (ground, text, accent, support) with measured pairs.
                     --theme light|dark  --css (print only the CSS custom properties)
  browse             Combinations filtered by measurement, in a seeded order.
                     --size n  --theme light|dark  --vividness muted|moderate|vivid
                     --temperature warm|cool|mixed|neutral  --exclude 12,214  --seed n  --limit 12

  --json             Machine-readable output for any command.

Everything printed is measurement. Which combination serves a product is a design decision with a because.`;

const argv = process.argv.slice(2);
const command = argv[0];
const flags = {};
const positional = [];
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const key = a.slice(2);
    if (['json', 'css'].includes(key)) flags[key] = true;
    else { const v = argv[++i]; if (v === undefined) fail(`${a} needs a value`); flags[key] = v; }
  } else positional.push(a);
}
if (!command || command === '--help' || command === 'help') { console.log(HELP); process.exit(command ? 0 : 2); }

function fail(message) { console.error(message); process.exit(2); }
const num = (key, fallback) => (flags[key] === undefined ? fallback : Number.isFinite(Number(flags[key])) ? Number(flags[key]) : fail(`--${key} must be a number`));
const out = (data, text) => console.log(flags.json ? JSON.stringify(data, null, 2) : text(data));
const swatch = c => `${c.hex}  ${c.name}`;
const line = c => `  No. ${String(c.id).padEnd(3)} ${c.colors.map(x => `${x.hex} ${x.name}`).join(' · ')}\n        ${summary(c.measures)}`;
const summary = m => `${m.character}, ${m.vividness}, ${m.temperature}; ${m.relation}; lightness ${m.lightness.min}–${m.lightness.max}; best text pair ${m.bestTextPair ? m.bestTextPair.ratio + ':1' : 'n/a'}`;
const hexArg = () => { const h = positional[0]; if (!h) fail(`${command} needs a hex colour, for example #b5651d`); try { return normalizeHex(h); } catch (e) { fail(e.message); } };

try {
  if (command === 'for') {
    const hex = hexArg();
    out(combosFor(hex, { size: num('size'), within: num('within', 0.12), limit: num('limit', 12) }), r => r.matches.length
      ? `Pigment ${r.pigment} (${describe(r.pigment)}). Closest Wada colours:\n${r.matches.map(m => `  ${m.hex} ${m.name} (ΔE ${m.deltaE})`).join('\n')}\n\nCombinations with them${num('size') ? ` (${num('size')} colours)` : ''}:\n${r.combinations.map(line).join('\n')}${r.more ? `\n  …and ${r.more} more (raise --limit)` : ''}`
      : `No Wada colour is within ${num('within', 0.12)} of ${r.pigment} (${describe(r.pigment)}). The dictionary has no partner list for this pigment; raise --within, or build the palette from the product.`);
  } else if (command === 'near') {
    const hex = hexArg();
    out(near(hex, { limit: num('limit', 5) }), list => list.map(c => `${swatch(c)}  ΔE ${c.deltaE}  chapter ${c.chapter}  combinations ${c.combinations.join(', ')}`).join('\n'));
  } else if (command === 'show') {
    if (!positional[0]) fail('show needs a combination number (1–348)');
    out(combination(positional[0]), c => `Wada combination ${c.id}\n${c.colors.map(x => `  ${swatch(x)}  (CMYK ${x.cmyk.join('/')}; ${describe(x.hex)})`).join('\n')}\n  ${summary(c.measures)}`);
  } else if (command === 'name') {
    const hex = hexArg();
    const { L, C, h } = oklch(hex);
    out({ hex, description: describe(hex), oklch: { L, C, h }, closest: names(hex, 4) }, r => `${r.hex}: ${r.description} (oklch ${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${h.toFixed(1)})\nClosest names: ${r.closest.map(n => `${n.name} [${n.source}, ΔE ${n.deltaE}]`).join('; ')}`);
  } else if (command === 'adapt') {
    const arg = positional[0];
    if (!arg) fail('adapt needs a combination number or a comma-separated list of hex colours');
    const colors = /^\d+$/.test(arg) ? combination(Number(arg)).colors : arg.split(',').map(h => ({ hex: normalizeHex(h) }));
    const result = adapt(colors, { theme: flags.theme ?? 'light' });
    if (flags.css && !flags.json) console.log(result.css);
    else out({ source: /^\d+$/.test(arg) ? `Wada combination ${arg}` : 'given colours', ...result }, r => [
      `${r.source}, ${r.theme} theme`,
      ...r.roles.map(x => `  ${x.role.padEnd(10)} ${x.hex}  ${x.name}  (${x.source})`),
      'Measured pairs:',
      ...r.pairs.map(p => `  ${p.passes ? 'ok  ' : 'FAIL'} ${p.ratio}:1 (needs ${p.needs}) ${p.pair}`),
      ...(r.notes.length ? ['Notes:', ...r.notes.map(n => `  - ${n}`)] : []),
      r.area, '', r.css,
    ].join('\n'));
  } else if (command === 'browse') {
    const result = browse({
      size: num('size'), theme: flags.theme, vividness: flags.vividness, temperature: flags.temperature,
      exclude: flags.exclude ? String(flags.exclude).split(',').filter(Boolean) : [], seed: num('seed'), limit: num('limit', 12),
    });
    out(result, r => `${r.total} combinations match (seed ${r.seed}; pass --seed ${r.seed} to repeat this order):\n${r.combinations.map(line).join('\n')}`);
  } else fail(`Unknown command: ${command}\n\n${HELP}`);
} catch (error) { fail(error.message); }
