// Node host for the Rust audit compiled to WebAssembly. Same input, same report on every machine.
// Source: packages/audit (Rust). Rebuild: npm run audit:build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let instance;

function load() {
  if (instance) return instance;
  const bytes = fs.readFileSync(path.join(here, 'unparalleled_audit.wasm'));
  instance = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
  return instance;
}

/** Run the audit on an input object (see packages/audit/README.md for the schema). */
export function audit(input) {
  const wasm = load();
  const data = Buffer.from(JSON.stringify(input), 'utf8');
  const ptr = wasm.alloc(data.length);
  new Uint8Array(wasm.memory.buffer, ptr, data.length).set(data);
  const out = wasm.run(ptr, data.length);
  const view = new DataView(wasm.memory.buffer);
  const len = view.getUint32(out, true);
  const text = Buffer.from(new Uint8Array(wasm.memory.buffer, out + 4, len)).toString('utf8');
  wasm.dealloc(out, len + 4);
  wasm.dealloc(ptr, data.length);
  return JSON.parse(text);
}

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.astro', 'coverage', '.venv', 'target']);

function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { re += '(?:.*/)?'; i += glob[i + 2] === '/' ? 2 : 1; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '{') { const end = glob.indexOf('}', i); re += `(?:${glob.slice(i + 1, end).split(',').map(s => s.replace(/[.+^$()|[\]\\]/g, '\\$&')).join('|')})`; i = end; }
    else re += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** Expand a file, directory or glob pattern relative to cwd. Directories expand to files with the given extensions. */
export function expand(pattern, exts, cwd = process.cwd()) {
  const abs = path.resolve(cwd, pattern);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return [abs];
  const dir = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : null;
  const base = dir ?? path.resolve(cwd, pattern.split(/[*?{]/)[0].replace(/[^/]*$/, '') || '.');
  const matcher = dir ? null : globToRegExp(path.relative(base, abs).split(path.sep).join('/'));
  const out = [];
  const walk = current => {
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (SKIP.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const rel = path.relative(base, full).split(path.sep).join('/');
        if (matcher ? matcher.test(rel) : exts.some(e => entry.name.endsWith(e))) out.push(full);
      }
    }
  };
  walk(base);
  return out;
}

const read = (files, cwd) => files.map(file => ({ path: path.relative(cwd, file).split(path.sep).join('/'), text: fs.readFileSync(file, 'utf8') }));

/**
 * Build audit input from paths. `capture` may be a capture.mjs round directory or report.json; its
 * first-viewport screenshots are attached for negative-space measurement.
 */
export function buildInput({ css = [], html = [], scripts = [], pairs, capture, expect, screenshots = [] } = {}, cwd = process.cwd()) {
  const uniq = list => [...new Set(list)];
  const input = {
    css: read(uniq(css.flatMap(p => expand(p, ['.css'], cwd))), cwd),
    html: read(uniq(html.flatMap(p => expand(p, ['.html', '.htm'], cwd))), cwd),
    scripts: read(uniq(scripts.flatMap(p => expand(p, ['.js', '.mjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.astro'], cwd))), cwd),
    pairs: [], screenshots: {}, expect: {},
  };
  if (pairs) {
    const data = JSON.parse(fs.readFileSync(path.resolve(cwd, pairs), 'utf8'));
    input.pairs = Array.isArray(data) ? data : data.pairs ?? data.usages ?? [];
  }
  if (expect) {
    const kit = JSON.parse(fs.readFileSync(path.resolve(cwd, expect), 'utf8'));
    input.expect = kit.audit_expect ?? kit;
  }
  for (const item of screenshots) {
    const [label, file] = item.includes('=') ? item.split(/=(.*)/s) : [path.basename(item, '.png'), item];
    input.screenshots[label] = fs.readFileSync(path.resolve(cwd, file)).toString('base64');
  }
  if (capture) {
    let report = path.resolve(cwd, capture);
    if (fs.statSync(report).isDirectory()) report = path.join(report, 'report.json');
    const data = JSON.parse(fs.readFileSync(report, 'utf8'));
    input.capture = data;
    // Screenshot paths in the report are relative to the directory capture.mjs ran from.
    const roots = [path.dirname(report), path.resolve(path.dirname(report), '../../..'), cwd];
    for (const [name, vp] of Object.entries(data.viewports ?? {})) {
      const shot = vp.screenshots?.first;
      if (!shot) continue;
      const found = roots.map(r => path.resolve(r, shot)).concat(path.join(path.dirname(report), path.basename(shot))).find(f => fs.existsSync(f));
      if (found) input.screenshots[`${name}-first`] = fs.readFileSync(found).toString('base64');
    }
  }
  return input;
}

/** Plain-language summary for the terminal; the JSON report stays the source of truth. */
export function format(report) {
  if (report.error) return `Audit could not run: ${report.error}`;
  const lines = [`Unparalleled audit ${report.version}: ${report.verdict}  (blocker ${report.counts.blocker}, major ${report.counts.major}, minor ${report.counts.minor}, info ${report.counts.info})`];
  const scores = Object.entries(report.scores).map(([k, v]) => `${k} ${v}`).join(' · ');
  if (scores) lines.push(`Scores: ${scores}`);
  for (const f of report.findings.filter(f => f.severity !== 'info')) {
    const where = f.evidence?.file ? ` [${f.evidence.file}${f.evidence.line ? `:${f.evidence.line}` : ''}]` : '';
    lines.push(`  ${f.severity.toUpperCase().padEnd(7)} ${f.dimension}/${f.rule}: ${f.message}${where}`);
  }
  const info = report.findings.filter(f => f.severity === 'info').length;
  if (info) lines.push(`  ${info} info notes in --json output.`);
  return lines.join('\n');
}
