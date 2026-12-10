// Palette library: Wada combinations and colour names, measured. Data integrity, colour maths and the
// guarantees agents rely on (every pair measured, derived colours labelled, no silent passes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { adapt, browse, combination, combosFor, contrast, deltaE, describe, fromOklch, names, near, oklch, wada } from '../.agents/skills/unparalleled/engine/palettes/index.mjs';

const script = path.resolve(import.meta.dirname, '../.agents/skills/unparalleled/scripts/palette-library.mjs');
const cli = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('palette library: the Wada data is complete and every combination has 2–4 known colours', () => {
  const data = wada();
  assert.equal(data.colors.length, 159);
  assert.equal(data.combinations.length, 348);
  for (const members of data.combinations) {
    assert.ok(members.length >= 2 && members.length <= 4);
    for (const i of members) assert.ok(data.colors[i], `colour ${i}`);
  }
  assert.match(data.license, /MIT/);
});

test('palette library: OKLCH and contrast match reference values; OKLCH round-trips', () => {
  const red = oklch('#ff0000');
  assert.ok(Math.abs(red.L - 0.628) < 0.001 && Math.abs(red.C - 0.2577) < 0.001 && Math.abs(red.h - 29.23) < 0.05);
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#ffffff'), 4.47, 'floored, never rounded up to 4.5');
  for (const hex of ['#3366cc', '#e8dcc8', '#ae5224', '#120f1e']) assert.equal(fromOklch(oklch(hex)), hex);
  const outside = fromOklch({ L: 0.7, C: 0.4, h: 150 });
  assert.match(outside, /^#[0-9a-f]{6}$/, 'out-of-gamut chroma is reduced, not clipped per channel');
});

test('palette library: plain-language names read the way people say them', () => {
  const expected = { '#ff0000': 'vivid red', '#ffff00': 'vivid yellow', '#808080': 'gray', '#ffffff': 'white', '#000000': 'black', '#f9c1ce': 'pale pink', '#ae5224': 'deep reddish brown', '#000080': 'very deep blue' };
  for (const [hex, words] of Object.entries(expected)) assert.equal(describe(hex), words, hex);
  assert.equal(names('#ae5224', 1)[0].name, 'Burnt Sienna');
});

test('palette library: a pigment finds its closest dictionary colours and the partners Wada paired with them', () => {
  const first = wada().colors[0];
  assert.equal(near(first.hex, { limit: 1 })[0].deltaE, 0);
  const result = combosFor('#b5651d', { size: 3 });
  assert.ok(result.matches.length > 0 && result.matches.every(m => m.deltaE <= 0.12));
  assert.ok(result.combinations.length > 0);
  for (const c of result.combinations) {
    assert.equal(c.colors.length, 3);
    assert.ok(c.colors.some(x => x.hex === c.match.hex), 'the matched colour is in the combination');
    assert.equal(c.partners.length, 2);
  }
  assert.equal(combosFor('#00ff00', { within: 0.001 }).combinations.length, 0, 'no partners invented when nothing is close');
});

test('palette library: adapting measures every pair, labels derived colours and never hides a failure', () => {
  for (let id = 1; id <= 348; id += 7) {
    for (const theme of ['light', 'dark']) {
      const r = adapt(combination(id).colors, { theme });
      const text = r.pairs.find(p => p.pair === 'text on ground');
      assert.ok(text.ratio >= 4.5, `combination ${id} ${theme}: body text reads (${text.ratio})`);
      for (const p of r.pairs) assert.equal(p.passes, p.ratio >= p.needs);
      const failing = r.pairs.filter(p => !p.passes);
      if (failing.length) assert.ok(r.notes.some(n => n.includes('below their requirement')), `combination ${id} reports its failures`);
      for (const role of r.roles) assert.ok(role.source, `${role.role} says where it came from`);
      assert.match(r.css, /--color-ground: #[0-9a-f]{6};/);
    }
  }
  const derived = adapt(['#c16b27', '#4f4086'], { theme: 'light' });
  assert.match(derived.roles.find(r => r.role === 'ground').source, /^derived/, 'a mid-tone pair gets a derived ground');
});

test('palette library: browse rotates by seed, repeats with the same seed and honours exclusions', () => {
  const a = browse({ size: 2, seed: 7, limit: 5 }), b = browse({ size: 2, seed: 7, limit: 5 }), c = browse({ size: 2, seed: 8, limit: 5 });
  assert.deepEqual(a.combinations.map(x => x.id), b.combinations.map(x => x.id));
  assert.notDeepEqual(a.combinations.map(x => x.id), c.combinations.map(x => x.id));
  const excluded = a.combinations.map(x => x.id);
  assert.ok(browse({ size: 2, seed: 7, exclude: excluded, limit: 50 }).combinations.every(x => !excluded.includes(x.id)));
  assert.equal(typeof browse({ size: 2 }).seed, 'number', 'an unseeded run reports the seed it used');
});

test('palette library: the CLI explains itself, prints JSON and fails clearly on bad input', () => {
  const help = cli('--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /adapt <number\|hex,hex,...>/);
  const json = JSON.parse(cli('adapt', '214', '--json').stdout);
  assert.equal(json.source, 'Wada combination 214');
  assert.ok(json.roles.length >= 4);
  assert.match(cli('adapt', '214', '--css').stdout, /^:root \{/);
  assert.equal(cli('show', '999').status, 2);
  assert.equal(cli('near', 'not-a-colour').status, 2);
  assert.ok(deltaE('#ae5224', '#ae5224') === 0);
});
