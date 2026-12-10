#!/usr/bin/env node
// Looks for an existing design system before any direction work, so the skills work inside it instead of
// against it. Deterministic and read-only: file names, dependencies and file contents, no network.
//
//   node scripts/detect-design-system.mjs [project root] [--json]
//
// Verdict: established | partial | none. "established" means the skill runs system-bound (see
// references/existing-design-system.md): tokens, type scale, spacing and components are constraints, and
// changes to the system are proposals for its owners. Exits 0 whatever it finds; it reports, it never decides.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Usage: node scripts/detect-design-system.mjs [project root] [--json]');
  process.exit(0);
}
const root = path.resolve(args.find(a => !a.startsWith('--')) ?? '.');
const json = args.includes('--json');

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', '.svelte-kit', '.astro', '.output', 'coverage', '.venv', 'venv', 'target', '.turbo', '.cache', 'vendor', 'public', 'static']);
const MAX_FILES = 20000, MAX_BYTES = 512 * 1024;
const files = [];
(function walk(dir, depth) {
  if (depth > 8 || files.length >= MAX_FILES) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith('.') && !['.storybook', '.github'].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(full, depth + 1); }
    else if (e.isFile()) files.push(full);
  }
})(root, 0);
// Vendored and generated stylesheets matter when they are what the page is styled with.
for (const dir of ['vendor', 'public', 'static']) {
  const base = path.join(root, dir);
  if (fs.existsSync(base)) (function walk(d, depth) {
    if (depth > 4) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory() && !SKIP.has(e.name)) walk(full, depth + 1);
      else if (e.isFile() && /\.(css|scss)$/.test(e.name)) files.push(full);
    }
  })(base, 0);
}

const rel = f => path.relative(root, f).split(path.sep).join('/');
const read = f => { try { return fs.statSync(f).size <= MAX_BYTES ? fs.readFileSync(f, 'utf8') : ''; } catch { return ''; } };
const signals = [];
const locked = new Set();
const add = (weight, kind, file, detail) => signals.push({ weight, kind, path: file ? rel(file) : null, detail });

// 1. Dependencies: component libraries with their own theme, and in-house design-system packages.
const LIBRARIES = {
  '@mui/material': 'MUI', '@chakra-ui/react': 'Chakra UI', antd: 'Ant Design', '@mantine/core': 'Mantine',
  '@radix-ui/themes': 'Radix Themes', '@shopify/polaris': 'Polaris', '@carbon/react': 'Carbon', 'carbon-components-react': 'Carbon',
  '@primer/react': 'Primer', '@fluentui/react-components': 'Fluent UI', '@fluentui/react': 'Fluent UI', '@adobe/react-spectrum': 'React Spectrum',
  '@atlaskit/tokens': 'Atlassian', '@salesforce-ux/design-system': 'Lightning', '@elastic/eui': 'EUI', '@blueprintjs/core': 'Blueprint',
  'semantic-ui-react': 'Semantic UI', bootstrap: 'Bootstrap', 'react-bootstrap': 'Bootstrap', vuetify: 'Vuetify', 'element-plus': 'Element Plus',
  'quasar': 'Quasar', '@angular/material': 'Angular Material', primereact: 'PrimeReact', primevue: 'PrimeVue', '@nextui-org/react': 'NextUI',
  '@heroui/react': 'HeroUI', daisyui: 'daisyUI', '@park-ui/panda-preset': 'Park UI', '@govuk-frontend/govuk-frontend': 'GOV.UK', 'govuk-frontend': 'GOV.UK',
  '@uswds/uswds': 'USWDS', '@gitlab/ui': 'GitLab UI', '@twilio-paste/core': 'Paste', '@workday/canvas-kit-react': 'Canvas Kit'
};
const TOKEN_TOOLS = ['style-dictionary', '@tokens-studio/sd-transforms', '@vanilla-extract/css', '@pandacss/dev', '@stitches/react', 'theme-ui'];
for (const f of files.filter(f => path.basename(f) === 'package.json')) {
  let pkg; try { pkg = JSON.parse(read(f)); } catch { continue; }
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  for (const [name, label] of Object.entries(LIBRARIES)) if (deps[name]) add(3, 'component-library', f, `${label} (${name})`);
  for (const name of TOKEN_TOOLS) if (deps[name]) add(2, 'token-tooling', f, name);
  for (const name of Object.keys(deps)) if (/(^|[/-])(design-system|design-tokens|tokens|ds)$/.test(name) || /^@[^/]+\/(ui|design-system|tokens|theme)$/.test(name)) add(3, 'in-house-system', f, `depends on ${name}`);
  if (pkg.name && /(design-system|design-tokens|(^|\/)tokens$|(^|\/)theme$)/.test(pkg.name) && path.dirname(f) !== root) add(3, 'in-house-system', f, `workspace package ${pkg.name}`);
}

// 2. Token files and theme definitions.
for (const f of files) {
  const name = path.basename(f), r = rel(f);
  if (/(^|[./-])tokens?\.(json|ya?ml|js|ts|mjs|cjs)$/.test(name) || /\.tokens\.json$/.test(name) || /(^|\/)(design-)?tokens\//.test(r) && /\.(json|ya?ml)$/.test(name)) {
    const text = read(f);
    if (/"\$value"|"value"\s*:|\$type|color|spacing|font/i.test(text)) add(3, 'token-file', f, /"\$value"/.test(text) ? 'design tokens (DTCG format)' : 'design tokens');
  }
  if (/^(style-dictionary|sd)\.config\.(js|mjs|cjs|json|ts)$/.test(name)) add(3, 'token-tooling', f, 'Style Dictionary build');
  if (/^tailwind\.config\.(js|ts|cjs|mjs)$/.test(name)) {
    const text = read(f);
    const custom = ['colors', 'fontFamily', 'fontSize', 'spacing', 'borderRadius', 'boxShadow'].filter(k => new RegExp(`\\b${k}\\s*:`).test(text));
    if (/\btheme\s*:\s*\{(?![\s\S]{0,40}extend)/.test(text) && custom.length) add(3, 'tailwind-theme', f, `replaces the Tailwind theme (${custom.join(', ')})`);
    else if (custom.length >= 2) add(2, 'tailwind-theme', f, `extends the Tailwind theme (${custom.join(', ')})`);
    else if (/presets\s*:/.test(text)) add(2, 'tailwind-theme', f, 'uses a shared Tailwind preset');
  }
  if (name === 'components.json' && /"style"|"tailwind"/.test(read(f))) add(2, 'component-kit', f, 'shadcn/ui components.json');
  if (/^panda\.config\.(ts|js|mjs)$/.test(name)) add(2, 'token-tooling', f, 'Panda CSS config');
  if (/\.(ts|tsx|js|jsx|mjs)$/.test(name) && /theme/i.test(r)) {
    const text = read(f);
    const m = text.match(/\b(createTheme|extendTheme|createGlobalTheme|createThemeContract|createStitches|defineTokens|createSystem|defineConfig\(\{\s*theme)\b/);
    if (m) add(2, 'theme-object', f, `${m[1]}()`);
  }
  if (/^(DESIGN|design-system|DESIGN_SYSTEM|STYLEGUIDE|style-guide|brand)\.md$/i.test(name)) {
    const dir = path.dirname(f);
    // An earlier Unparalleled run leaves design.md beside product.md or design-contract.json; local fixes already inherit it.
    if (['design-contract.json', 'product.md', 'design-reasoning.md'].some(n => fs.existsSync(path.join(dir, n)))) add(1, 'unparalleled-record', f, 'design.md from an earlier Unparalleled run (local fixes inherit it; an overhaul replaces it only with approval)');
    else add(2, 'design-docs', f, 'design-system documentation');
  }
  if (/(^|\/)docs\/(design-system|design|brand)\//.test(r) && /\.mdx?$/.test(name)) add(1, 'design-docs', f, 'design documentation folder');
  if (/^\.storybook\/main\./.test(r)) add(1, 'storybook', f, 'Storybook component catalogue');
}

// 3. Stylesheets: custom-property systems, Tailwind v4 @theme, generated or vendored files.
// A token is a custom property holding a design value: colour, length, font, duration, easing, shadow or a var().
const PROP = /--([\w-]+)\s*:\s*([^;}]+)/g;
const DESIGN_VALUE = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch|color-mix|color|var|clamp|calc|min|max|cubic-bezier)\(|-?\d*\.?\d+(px|rem|em|vw|vh|ms|s|%|ch|pt)\b|\b(serif|sans-serif|monospace|system-ui)\b|^\s*\d+(\.\d+)?\s*$/i;
let propTotal = 0; const propFiles = [];
for (const f of files.filter(f => /\.(css|scss|sass|less|pcss)$/.test(f))) {
  const text = read(f), r = rel(f);
  const head = text.slice(0, 600);
  if (/@generated|do not edit|auto-?generated|generated by|this file is generated/i.test(head)) { locked.add(r); add(2, 'generated-styles', f, 'generated stylesheet (header says not to edit)'); }
  if (/(^|\/)(vendor|public|static)\//.test(r)) locked.add(r);
  if (/@theme\s*(inline\s*)?\{/.test(text)) add(2, 'tailwind-theme', f, 'Tailwind v4 @theme tokens');
  const rootBlocks = text.replace(/\/\*[\s\S]*?\*\//g, '').match(/(:root|\[data-theme[^\]]*\]|\.theme-[\w-]+|:host)\s*\{[^}]*\}/g) ?? [];
  const stripped = rootBlocks.map(b => b.replace(/\/\*[\s\S]*?\*\//g, ''));
  const tokenish = [...new Set(stripped.flatMap(b => [...b.matchAll(PROP)].filter(m => DESIGN_VALUE.test(m[2])).map(m => m[1])))];
  if (tokenish.length) { propTotal += tokenish.length; propFiles.push([r, tokenish.length]); }
}
if (propTotal >= 20) add(2, 'css-custom-properties', null, `${propTotal} token-like custom properties in :root/theme blocks (${propFiles.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => `${p}: ${n}`).join(', ')})`);
else if (propTotal >= 8) add(1, 'css-custom-properties', null, `${propTotal} token-like custom properties (${propFiles.slice(0, 3).map(([p]) => p).join(', ')})`);

// 4. Ownership: style or token paths owned by someone in CODEOWNERS are not ours to rewrite.
for (const f of files.filter(f => /(^|\/)(\.github\/|docs\/)?CODEOWNERS$/.test(rel(f)))) {
  for (const line of read(f).split('\n')) {
    const [pattern, ...owners] = line.trim().split(/\s+/);
    if (!pattern || pattern.startsWith('#') || !owners.length) continue;
    if (/(token|theme|design|style|css|scss|ui\/|components)/i.test(pattern)) { locked.add(`${pattern} (owned by ${owners.join(' ')})`); add(2, 'owned-styles', f, `${pattern} owned by ${owners.join(' ')}`); }
  }
}

// Collapse repeats (one library listed in many workspace package.json files counts once).
const seen = new Set();
const unique = signals.filter(s => { const k = `${s.kind}|${s.detail}`; if (seen.has(k)) return false; seen.add(k); return true; });
const strong = unique.filter(s => s.weight >= 3).length;
const medium = unique.filter(s => s.weight === 2).length;
const verdict = strong >= 1 || medium >= 2 ? 'established' : medium || unique.length ? 'partial' : 'none';
const MODE = {
  established: 'system-bound: keep its tokens, type scale, spacing and components; record their values instead of choosing new ones; list any change to the system as a proposal for its owners.',
  partial: 'ask the user: is this a system to keep or a starting point? Until they answer, keep what exists and add nothing that competes with it.',
  none: 'free: no existing system found; the normal direction flow applies.'
};
const report = { root, verdict, mode: MODE[verdict], signals: unique.sort((a, b) => b.weight - a.weight), locked: [...locked].sort(), scanned_files: files.length, truncated: files.length >= MAX_FILES };

if (json) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Existing design system: ${verdict.toUpperCase()}\nMode: ${report.mode}\n`);
  if (report.signals.length) { console.log('Evidence:'); for (const s of report.signals) console.log(`  [${'●'.repeat(s.weight)}${'○'.repeat(3 - s.weight)}] ${s.kind}: ${s.detail}${s.path ? ` (${s.path})` : ''}`); }
  if (report.locked.length) { console.log('\nDo not edit (generated, vendored or owned by others):'); for (const l of report.locked) console.log(`  ${l}`); }
  if (report.truncated) console.log(`\nStopped after ${MAX_FILES} files; pass a narrower root for a full scan.`);
  console.log('\nA user\'s explicit instruction overrides this reading in either direction. Record it in design.md.');
}
