#!/usr/bin/env node
// Builds the Rust audit for WebAssembly and installs it into the core skill. Needs cargo and the
// wasm32-unknown-unknown target (rustup target add wasm32-unknown-unknown). The built .wasm is committed,
// so users of the package never need Rust.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const crate = path.join(root, 'packages/audit');
const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: crate, stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1); };
run('cargo', ['test', '--quiet']);
run('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', '--quiet']);
const out = path.join(crate, 'target/wasm32-unknown-unknown/release/unparalleled_audit.wasm');
const dest = path.join(root, '.agents/skills/unparalleled/engine/audit/unparalleled_audit.wasm');
fs.copyFileSync(out, dest);
fs.copyFileSync(path.join(crate, 'cliches.json'), path.join(root, '.agents/skills/unparalleled/engine/cliches.json'));
console.log(`Audit WASM installed: ${path.relative(root, dest)} (${(fs.statSync(dest).size / 1024).toFixed(0)} KB)`);
