#!/usr/bin/env node
// Shared skill files live once in .agents/shared/ and are copied into each discipline skill, because an
// installed skill must be self-contained. Edit the shared copy, then run: npm run skills:sync
// --check exits 1 when a skill's copy drifted from the shared source (run by validate-all and tests).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shared = path.join(root, '.agents/shared');
export const TARGETS = ['unparalleled-ui', 'unparalleled-website'];

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

export function drift() {
  const out = [];
  for (const file of walk(shared)) {
    const rel = path.relative(shared, file);
    for (const skill of TARGETS) {
      const copy = path.join(root, '.agents/skills', skill, rel);
      if (!fs.existsSync(copy) || !fs.readFileSync(copy).equals(fs.readFileSync(file))) out.push(`${skill}/${rel.split(path.sep).join('/')}`);
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('sync-skills.mjs')) {
  if (process.argv.includes('--check')) {
    const d = drift();
    if (d.length) { console.error(`Shared skill files out of sync (edit .agents/shared, then npm run skills:sync):\n  ${d.join('\n  ')}`); process.exit(1); }
    console.log(`Shared skill files in sync across ${TARGETS.join(', ')}.`);
  } else {
    let n = 0;
    for (const file of walk(shared)) for (const skill of TARGETS) {
      const copy = path.join(root, '.agents/skills', skill, path.relative(shared, file));
      if (fs.existsSync(copy) && fs.readFileSync(copy).equals(fs.readFileSync(file))) continue;
      fs.mkdirSync(path.dirname(copy), { recursive: true }); fs.copyFileSync(file, copy); n++;
    }
    console.log(`Synced ${n} file${n === 1 ? '' : 's'} from .agents/shared.`);
  }
}
