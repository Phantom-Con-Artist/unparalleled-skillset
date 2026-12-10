#!/usr/bin/env node
// The intent model has one committed copy: .agents/skills/unparalleled/engine/intent/model (training writes
// there, and the Node runtime ships it with the core skill). The Python package reads the same files as package
// data, so this copies them into packages/color-intelligence/color_engine/resources/intent (gitignored) before
// pip install. --check exits 1 if an existing Python copy is stale.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, '.agents/skills/unparalleled/engine/intent/model');
const dest = path.join(root, 'packages/color-intelligence/color_engine/resources/intent');
const files = fs.readdirSync(src).filter(f => fs.statSync(path.join(src, f)).isFile()).sort();
const same = f => fs.existsSync(path.join(dest, f)) && fs.readFileSync(path.join(dest, f)).equals(fs.readFileSync(path.join(src, f)));
if (process.argv.includes('--check')) {
  if (!fs.existsSync(dest)) { console.log('No Python copy of the intent model yet (made by npm run intent:sync or color:setup).'); process.exit(0); }
  const bad = files.filter(f => !same(f));
  if (bad.length) { console.error(`Python copy of the intent model is stale: ${bad.join(', ')}. Run npm run intent:sync.`); process.exit(1); }
  console.log(`Intent model in sync (${files.length} files).`);
} else {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dest, f));
  console.log(`Intent model copied to ${path.relative(root, dest)} (${files.length} files).`);
}
