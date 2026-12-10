// inspect-motion.mjs against a fixture whose motion is known exactly: stack detection, CSS and Web Animations,
// transitions and element.animate() calls as they start, GSAP when exposed, scroll classification and a frame strip.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { locatePlaywright } from '../.agents/skills/unparalleled-website/scripts/capture.mjs';
import { inspectMotion, parseArgs, summarizeScroll } from '../.agents/skills/unparalleled-website/scripts/inspect-motion.mjs';

const fixture = path.resolve(import.meta.dirname, 'fixtures/motion/index.html');
const browser = { skip: !locatePlaywright() && 'Playwright is not installed (node scripts/capture.mjs --install).' };

test('inspect-motion: arguments are validated before a browser starts', () => {
  assert.throws(() => parseArgs(['--url', 'x']), /--out/);
  assert.throws(() => parseArgs(['--url', 'x', '--out', 'y', '--action', 'wiggle']), /--action/);
  assert.throws(() => parseArgs(['--url', 'x', '--out', 'y', '--viewport', 'tv']), /viewport/);
  assert.equal(parseArgs(['--url', 'x', '--out', 'y']).steps, 24);
});

test('inspect-motion: scroll samples become scrubbed, triggered and pinned, and endless loops are left out', () => {
  const probe = { selectors: ['#a', '#b', '#c', '#d'], parent: [-1, -1, -1, -1] };
  const row = (i, transform, opacity, top, moving = false, position = 'static') => [i, transform, opacity, 'none', 'none', position, top, moving];
  const samples = [0, 1, 2, 3, 4].map(step => ({
    y: step * 300,
    changes: [
      row(0, `matrix(1, 0, 0, 1, 0, ${step * 20})`, '1', 100 - step * 300),
      row(1, 'none', step >= 2 ? '1' : '0', 900 - step * 300, step === 2),
      row(2, 'none', '1', 0, false, 'sticky'),
      row(3, `matrix(1, 0, 0, 1, ${step * 5}, 0)`, '1', 50 - step * 300, true),
    ],
  }));
  const out = summarizeScroll(samples, probe, new Set(['#d|transform']));
  assert.deepEqual(out.scrubbed.map(e => e.selector), ['#a']);
  assert.equal(out.scrubbed[0].to, 'translate(0px, 80px)');
  assert.deepEqual(out.triggered.map(e => [e.selector, e.property, e.from, e.to, e.timed]), [['#b', 'opacity', '0', '1', true]]);
  assert.deepEqual(out.pinned.map(e => e.selector), ['#c']);
});

test('inspect-motion: reports the fixture\'s motion exactly', browser, async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'unp-motion-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const { report, summary } = await inspectMotion({ url: fixture, out, viewport: 'desktop', steps: 16, reducedMotion: true, frames: '#card', action: 'hover', duration: 400, fps: 20 });

  assert.equal(report.stack.gsap.version, '3.13.0');
  assert.ok(report.stack.gsap.plugins.includes('ScrollTrigger'));
  assert.equal(report.stack.smoothScroll, 'Lenis');
  assert.equal(report.stack.three, '170');
  assert.ok(report.stack.css.scrollDrivenRules >= 1);

  const spin = report.animations.find(a => a.target === '#spin');
  assert.equal(spin.duration, 2000);
  assert.equal(spin.iterations, 'infinite');
  assert.deepEqual(spin.keyframeEasings, ['cubic-bezier(0.2, 0.8, 0.2, 1)']);
  assert.equal(report.animations.find(a => a.target === '#view').timeline, 'ViewTimeline');

  assert.ok(report.events.waapi.some(w => w.target === '#card' && w.duration === 400 && w.easing === 'ease-in'));
  assert.ok(report.events.transitions.some(e => e.target === '#reveal' && e.property === 'opacity' && e.duration === '0.6s'));

  assert.equal(report.gsap.activeTweens[0].ease, 'expo.out');
  assert.deepEqual(report.gsap.activeTweens[0].properties, ['y', 'opacity']);
  assert.equal(report.gsap.scrollTriggers[0].scrub, 1);

  assert.ok(report.scroll.scrubbed.some(e => e.selector === '#para' && e.property === 'transform'));
  assert.ok(!report.scroll.scrubbed.some(e => e.selector === '#spin'), 'an endless loop is not mistaken for scroll motion');
  assert.ok(report.scroll.triggered.some(e => e.selector === '#reveal' && e.property === 'opacity'));
  assert.ok(report.scroll.pinned.some(e => e.selector === '#sticky'));
  assert.equal(report.reducedMotion.honoured, true);

  assert.equal(report.frames.frames, 8);
  const frames = fs.readdirSync(report.frames.dir).sort();
  assert.notDeepEqual(fs.readFileSync(path.join(report.frames.dir, frames[0])), fs.readFileSync(path.join(report.frames.dir, frames[frames.length - 1])), 'the hover changes the card');
  assert.ok(fs.statSync(report.frames.sheet).size > 1000);
  assert.ok(fs.existsSync(path.join(out, 'motion.json')) && fs.existsSync(path.join(out, 'motion.md')));
  assert.match(summary, /Never copy the code, assets, copy or identity/);
});
