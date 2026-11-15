#!/usr/bin/env node
// Deterministic design audit (Rust → WebAssembly). Agents call this for review evidence.
// Usage: node scripts/audit.mjs --css 'src/**/*.css' [--html index.html] [--scripts 'src/**/*.js']
//        [--capture evidence/captures/round-1] [--screenshot label=file.png] [--pairs pairs.json]
//        [--expect brandkit.json] [--json] [--out report.json] [--strict]
// Exit: 0 PASS/ATTENTION (ATTENTION fails with --strict), 2 FAIL, 3 bad input.
import fs from 'node:fs';
import path from 'node:path';
import { audit, buildInput, format } from '../engine/audit/index.mjs';

export function parse(argv) {
  const opts = { css: [], html: [], scripts: [], screenshots: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const take = () => { const v = argv[++i]; if (v === undefined) throw new Error(`${a} needs a value`); return v; };
    if (a === '--css') opts.css.push(take());
    else if (a === '--html') opts.html.push(take());
    else if (a === '--scripts' || a === '--js') opts.scripts.push(take());
    else if (a === '--screenshot') opts.screenshots.push(take());
    else if (a === '--capture') opts.capture = take();
    else if (a === '--pairs') opts.pairs = take();
    else if (a === '--expect' || a === '--brandkit') opts.expect = take();
    else if (a === '--out') opts.out = take();
    else if (a === '--json') opts.json = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (!a.startsWith('-')) {
      // A bare directory audits everything in it.
      opts.css.push(a); opts.html.push(a); opts.scripts.push(a);
    } else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

export function main(argv = process.argv.slice(2), log = console.log) {
  let opts;
  try { opts = parse(argv); } catch (e) { log(e.message); return 3; }
  if (opts.help || (!opts.css.length && !opts.html.length && !opts.scripts.length && !opts.capture && !opts.pairs && !opts.screenshots.length)) {
    log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 6).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
    return opts.help ? 0 : 3;
  }
  const report = audit(buildInput(opts));
  if (opts.out) { fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true }); fs.writeFileSync(opts.out, JSON.stringify(report, null, 2) + '\n'); }
  log(opts.json ? JSON.stringify(report, null, 2) : format(report));
  if (report.error) return 3;
  if (report.verdict === 'FAIL') return 2;
  return opts.strict && report.verdict !== 'PASS' ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('audit.mjs')) process.exitCode = main();
