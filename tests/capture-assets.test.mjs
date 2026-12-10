// capture.mjs and missing assets: a drawn SVG scene is flagged and never counted as a visual, while an information
// graphic built from real numbers still counts. The checks must not reward drawing stand-ins for photographs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { capture, locatePlaywright } from '../.agents/skills/unparalleled-website/scripts/capture.mjs';

const fixture = path.resolve(import.meta.dirname, 'fixtures/assets/drawn.html');
const browser = { skip: !locatePlaywright() && 'Playwright is not installed (node scripts/capture.mjs --install).' };

test('capture: a drawn SVG scene is flagged and does not count as a visual; a labelled chart does', browser, async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'unp-assets-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const { report } = await capture({ url: fixture, out, round: 1, viewports: ['desktop'], reducedMotion: false, kind: 'website' });
  const findings = report.viewports.desktop.findings;
  const drawn = findings.find(f => f.kind === 'drawn-illustration');
  assert.ok(drawn, 'the drawn scene is reported');
  assert.match(drawn.detail, /1 large SVG drawing/);
  assert.ok(drawn.samples.some(e => e.startsWith('svg#scene')), 'the scene, not the chart');
  assert.ok(!drawn.samples.some(e => e.startsWith('svg#chart')));
  const poor = findings.find(f => f.kind === 'asset-poor');
  assert.match(poor.detail, /^1 large visual/, 'only the chart counts as a visual');
  assert.match(poor.detail, /Never fill the gap with drawn SVG illustration/);
});

test('capture: icons drawn at picture size and a framed panel beside the headline are reported', browser, async t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'unp-icons-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const board = path.resolve(import.meta.dirname, 'fixtures/assets/icon-board.html');
  const { report } = await capture({ url: board, out, round: 1, viewports: ['desktop'], reducedMotion: false, kind: 'website' });
  const kinds = report.viewports.desktop.findings.map(f => f.kind);
  assert.ok(kinds.includes('icon-pictures'), kinds.join(', '));
  assert.match(report.viewports.desktop.findings.find(f => f.kind === 'icon-pictures').detail, /^6 SVG icons/);
  assert.ok(kinds.includes('split-hero'), 'headline left, framed panel right');
});
