#!/usr/bin/env node
// Builds the Rust audit for WebAssembly and installs it into the core skill. Needs rustup; the toolchain is
// pinned in packages/audit/rust-toolchain.toml. The built .wasm is committed, so users of the package never
// need Rust.
//
//   node scripts/build-audit.mjs           test, build, install the .wasm and write its SHA-256
//   node scripts/build-audit.mjs --check   build and compare with the committed .wasm and checksum; exit 1 on mismatch
//
// The build is reproducible: absolute paths (this checkout, the cargo registry, the Rust sysroot) are remapped
// to fixed names, so the bytes do not depend on who built them or where.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const check = process.argv.includes('--check');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const crate = path.join(root, 'packages/audit');
const engine = path.join(root, '.agents/skills/unparalleled/engine');
const dest = path.join(engine, 'audit/unparalleled_audit.wasm');
const sumFile = `${dest}.sha256`;

const capture = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: crate, encoding: 'utf8' });
  if (r.status !== 0) { process.stderr.write(r.stderr ?? ''); process.exit(r.status ?? 1); }
  return r.stdout.trim();
};
const sysroot = capture('rustc', ['--print', 'sysroot']);
const cargoHome = process.env.CARGO_HOME ?? path.join(os.homedir(), '.cargo');
const remap = [[sysroot, '/rust'], [cargoHome, '/cargo'], [root, '/unparalleled']];
// CARGO_ENCODED_RUSTFLAGS separates flags with 0x1f, so paths with spaces survive.
const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: remap.map(([from, to]) => `--remap-path-prefix=${from}=${to}`).join('\x1f') };
delete env.RUSTFLAGS;

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: crate, stdio: 'inherit', env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (!check) run('cargo', ['test', '--quiet', '--locked']);
run('cargo', ['build', '--release', '--locked', '--target', 'wasm32-unknown-unknown', '--quiet']);

const out = path.join(crate, 'target/wasm32-unknown-unknown/release/unparalleled_audit.wasm');
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const built = sha256(out);
const line = `${built}  unparalleled_audit.wasm\n`;

if (check) {
  const committed = sha256(dest);
  const recorded = fs.existsSync(sumFile) ? fs.readFileSync(sumFile, 'utf8').split(/\s+/)[0] : '(missing)';
  console.log(`built     ${built}\ncommitted ${committed}\nrecorded  ${recorded}`);
  if (built !== committed || built !== recorded) {
    console.error('Mismatch: the committed audit .wasm does not match a build of packages/audit. Run npm run audit:build and commit the result.');
    process.exit(1);
  }
  console.log('The committed audit .wasm matches the source.');
} else {
  fs.copyFileSync(out, dest);
  fs.writeFileSync(sumFile, line);
  fs.copyFileSync(path.join(crate, 'cliches.json'), path.join(engine, 'cliches.json'));
  console.log(`Audit WASM installed: ${path.relative(root, dest)} (${(fs.statSync(dest).size / 1024).toFixed(0)} KB)\nSHA-256 ${built}`);
}
