#!/usr/bin/env node
// The intent model is trained into packages/color-intelligence/color_engine/resources/intent (Python package
// data) and mirrored into the core skill for the Node runtime. --check exits 1 if the copies differ.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'packages/color-intelligence/color_engine/resources/intent');
const dest = path.join(root, '.agents/skills/unparalleled/engine/intent/model');
const files = fs.readdirSync(src).filter(f => fs.statSync(path.join(src, f)).isFile()).sort();
if (process.argv.includes('--check')) {
  const bad = files.filter(f => !fs.existsSync(path.join(dest, f)) || !fs.readFileSync(path.join(dest, f)).equals(fs.readFileSync(path.join(src, f))));
  if (bad.length) { console.error(`Intent model copies differ: ${bad.join(', ')}. Run npm run intent:sync.`); process.exit(1); }
  console.log(`Intent model in sync (${files.length} files).`);
} else {
  fs.mkdirSync(dest, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dest, f));
  console.log(`Intent model synced to ${path.relative(root, dest)} (${files.length} files).`);
}
