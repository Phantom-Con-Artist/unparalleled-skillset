// Core skill engines: Rust/WASM audit, intent model parity with the Python runtime, ledger, brand kit, CLI.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit, buildInput } from '../.agents/skills/unparalleled/engine/audit/index.mjs';
import { IntentModel, interpretBrief, designParameters } from '../.agents/skills/unparalleled/engine/intent/index.mjs';
import { checkLedger } from '../.agents/skills/unparalleled/scripts/ledger-check.mjs';
import { buildKit } from '../.agents/skills/unparalleled/scripts/brandkit.mjs';

const root = path.resolve(import.meta.dirname, '..');
const core = path.join(root, '.agents/skills/unparalleled');
const tmp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'unp-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

test('audit: deterministic report from the WASM build', () => {
  const input = { css: [{ path: 'a.css', text: 'p{color:#999;background-color:#fff;font-size:14px;line-height:1.2;transition:all .3s}' }],
    html: [{ path: 'i.html', text: '<html><body><h1>Unleash the ultimate platform</h1><button></button></body></html>' }] };
  const a = audit(input), b = audit(input);
  assert.deepEqual(a, b);
  const rules = a.findings.map(f => f.rule);
  for (const r of ['text-contrast', 'reduced-motion', 'transition-all', 'control-name', 'html-lang', 'buzzwords', 'page-title']) assert.ok(rules.includes(r), r);
  assert.equal(a.verdict, 'FAIL');
});

test('audit: the committed .wasm matches its recorded SHA-256 and carries no build-machine paths', async () => {
  const wasm = fs.readFileSync(path.join(core, 'engine/audit/unparalleled_audit.wasm'));
  const recorded = fs.readFileSync(path.join(core, 'engine/audit/unparalleled_audit.wasm.sha256'), 'utf8').split(/\s+/)[0];
  const { createHash } = await import('node:crypto');
  assert.equal(createHash('sha256').update(wasm).digest('hex'), recorded, 'run npm run audit:build and commit both files');
  assert.ok(!/\/home\/|\/Users\/|[A-Z]:\\Users/.test(wasm.toString('latin1')), 'absolute paths leaked into the .wasm; build with npm run audit:build');
});

test('audit: buildInput reads globs and the CLI exits by verdict', t => {
  const dir = tmp(t);
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src/site.css'), ':root{--ink:#1d1b18;--paper:#f7f4ee}\nbody{color:var(--ink);background-color:var(--paper);font-size:1rem;line-height:1.6}\n@media (prefers-reduced-motion: reduce){*{transition:none}}');
  fs.writeFileSync(path.join(dir, 'src/index.html'), '<html lang="en"><head><title>Hollow Clay — pottery classes in Leith</title><meta name="description" content="x"></head><body><main><h1>Make your first pot</h1><p>Small wheel classes for complete beginners in Leith, with your piece fired and glazed.</p><a href="/book">Book a taster class</a></main></body></html>');
  const input = buildInput({ css: ['src/**/*.css'], html: ['src'] }, dir);
  assert.deepEqual(input.css.map(f => f.path), ['src/site.css']);
  assert.deepEqual(input.html.map(f => f.path), ['src/index.html']);
  const run = spawnSync(process.execPath, [path.join(core, 'scripts/audit.mjs'), 'src', '--json'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.notEqual(JSON.parse(run.stdout).verdict, 'FAIL');
});

const model = new IntentModel();
const fixtures = JSON.parse(fs.readFileSync(path.join(core, 'engine/intent/model/fixtures.json'), 'utf8'));

test('intent: Node tokenizer, embedding and axes match the Python runtime fixtures', () => {
  for (const f of fixtures) {
    assert.deepEqual(model.tokenizer.ids(f.text), f.tokens, f.text);
    model.embed(f.text).slice(0, 8).forEach((v, i) => assert.ok(Math.abs(v - f.embedding_head[i]) < 1e-5, `${f.text} dim ${i}`));
    const res = model.interpret(f.text);
    for (const [axis, value] of Object.entries(f.axes)) assert.ok(Math.abs(res.axes[axis].value - value) <= 0.0015, `${f.text} ${axis}: ${res.axes[axis].value} vs ${value}`);
    assert.deepEqual(Object.keys(res.terms.tokens).sort(), Object.keys(f.terms).sort(), f.text);
    assert.deepEqual(res.terms.excluded, f.excluded, f.text);
  }
});

test('intent: modifiers and negation move axes the right way', () => {
  const v = (t, a) => model.interpret(t).axes[a].value;
  // "professional" already saturates formality; "ultra" must push the whole read further from neutral.
  const reach = t => Object.values(model.interpret(t).axes).reduce((a, x) => a + Math.abs(x.value - 0.5), 0);
  assert.ok(v('ultra professional', 'formality') >= v('professional', 'formality'));
  assert.ok(reach('ultra professional') > reach('professional'));
  assert.ok(v('slightly playful', 'energy') < v('extremely playful', 'energy'));
  assert.ok(v('not dark', 'lightness') > v('dark', 'lightness'));
  const r = interpretBrief('calm cyberpunk, avoid maximalism');
  assert.ok(r.excluded_terms.includes('maximalism'));
  assert.ok(r.axes.lightness.value < 0.45);
  assert.equal(r.typical_palette.colors.length, 5);
  assert.deepEqual(interpretBrief('warm coffee subscription').cliche_warnings.map(w => w.category), ['house', 'coffee']);
  assert.deepEqual(interpretBrief('a quiet library app').cliche_warnings.map(w => w.category), ['house'], 'the house palette applies to every brief');
  assert.ok(r.fonts.body.length > 0 && r.fonts.display.length > 0);
});

test('intent: design parameters follow their stated rules', () => {
  const axes = Object.fromEntries(['lightness', 'chroma', 'temperature', 'contrast', 'hue_spread', 'energy', 'formality', 'density', 'expressiveness', 'technicality', 'era'].map(k => [k, { value: 0.5 }]));
  const dense = designParameters({ ...axes, density: { value: 0.9 }, expressiveness: { value: 0.1 } }, 'admin dashboard');
  const airy = designParameters({ ...axes, density: { value: 0.1 }, expressiveness: { value: 0.9 } }, 'portfolio website');
  assert.equal(dense.surface, 'ui');
  assert.ok(dense.typography.ratio < airy.typography.ratio);
  assert.equal(dense.spacing.base_px, 4);
  assert.ok(airy.spacing.section_gap_px > dense.spacing.section_gap_px);
  assert.equal(designParameters(axes, 'NHS patient booking').contrast_level, 'AAA');
});

test('ledger: complete ledger passes, adjectives fail', () => {
  const template = fs.readFileSync(path.join(core, 'templates/design-reasoning.template.md'), 'utf8');
  assert.equal(checkLedger(template).pass, false, 'placeholders are unfinished');
  const filled = template.replace(/<[^>\n]*>/g, 'body 16px at 1.333 ratio, per product.md fact 2');
  assert.equal(checkLedger(filled).pass, true, JSON.stringify(checkLedger(filled).problems));
  const bad = filled.replace(/^Decision: .*$/m, 'Decision: clean').replace('## 6. Rhythm', '## 6. Spacing');
  const r = checkLedger(bad);
  assert.equal(r.pass, false);
  assert.ok(r.problems.some(p => /adjective/.test(p)));
  assert.ok(r.problems.some(p => /rhythm/.test(p)));
});

test('brandkit: kit and tokens carry audit expectations', () => {
  const { kit, css } = buildKit({ brief: 'warm ceramics studio, slightly playful', name: 'Hollow Clay', overrides: ['typography.ratio=1.333'] });
  assert.equal(kit.typography.ratio, 1.333);
  assert.equal(kit.audit_expect.type_ratio, 1.333);
  assert.deepEqual(kit.audit_expect.colors, [], 'the typical palette is never turned into colour roles');
  assert.match(kit.color.source, /product fact/);
  assert.match(css, /--step-0: 1rem;/);
  assert.match(css, /prefers-reduced-motion/);
});

test('cli: engine commands run through the package binary', () => {
  const run = spawnSync(process.execPath, [path.join(root, 'bin/cli.js'), 'intent', 'neon arcade', '--json'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).tool, 'unparalleled-intent');
});

test('core skill: every command file exists and the router lists it', () => {
  const skill = fs.readFileSync(path.join(core, 'SKILL.md'), 'utf8');
  for (const c of ['upgrade', 'polish', 'audit', 'intent', 'brandkit', 'palette', 'copy', 'motion', 'brief', 'review']) {
    assert.ok(fs.existsSync(path.join(core, 'commands', `${c}.md`)), c);
    assert.ok(skill.includes(`commands/${c}.md`), c);
  }
});
