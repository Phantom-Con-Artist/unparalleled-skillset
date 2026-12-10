#!/usr/bin/env node
// Capture a rendered page at review viewports and audit it for generic-template tells.
// Usage: node scripts/capture.mjs --url <url|file> --out <dir> [--round <n>] [--viewports a,b] [--reduced-motion] [--kind website|ui] [--install]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  laptop: { width: 1366, height: 768 },
  tablet: { width: 834, height: 1112 },
  phone: { width: 390, height: 844 },
  narrow: { width: 320, height: 640 },
};
const cacheDir = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'unparalleled', 'playwright');

export function parseArgs(argv) {
  // Website craft checks (scale, boxes, assets) do not apply to application screens. The kind defaults to the skill this copy ships in.
  const options = { round: 1, viewports: Object.keys(VIEWPORTS), reducedMotion: false, install: false, kind: /unparalleled-ui/.test(fileURLToPath(import.meta.url)) ? 'ui' : 'website' };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith('--')) throw new Error(`${flag} needs a value`);
      return next;
    };
    if (flag === '--url') options.url = value();
    else if (flag === '--out') options.out = value();
    else if (flag === '--round') options.round = Number(value());
    else if (flag === '--viewports') options.viewports = value().split(',').map(name => name.trim()).filter(Boolean);
    else if (flag === '--reduced-motion') options.reducedMotion = true;
    else if (flag === '--kind') { options.kind = value(); if (!['website', 'ui'].includes(options.kind)) throw new Error('--kind must be website or ui.'); }
    else if (flag === '--install') options.install = true;
    else throw new Error(`Unknown option: ${flag}`);
  }
  if (!options.install || options.url || options.out) {
    if (!options.url || !options.out) throw new Error('Both --url and --out are required.');
    if (!Number.isInteger(options.round) || options.round < 1) throw new Error('--round must be a positive integer.');
    const unknown = options.viewports.filter(name => !VIEWPORTS[name]);
    if (unknown.length || !options.viewports.length) throw new Error(`Unknown viewport: ${unknown.join(', ') || '(none)'}. Use ${Object.keys(VIEWPORTS).join(', ')}.`);
  }
  return options;
}

export function resolveTarget(url) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
  const file = path.resolve(url);
  if (!fs.existsSync(file)) throw new Error(`No such file: ${file}`);
  return pathToFileURL(file).href;
}

export function locatePlaywright() {
  const bases = [path.join(process.cwd(), 'package.json'), path.join(cacheDir, 'package.json')];
  for (const base of bases) {
    for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
      try { return createRequire(base).resolve(name); } catch { /* try the next location */ }
    }
  }
  return null;
}

export function install() {
  fs.mkdirSync(cacheDir, { recursive: true });
  if (!fs.existsSync(path.join(cacheDir, 'package.json'))) fs.writeFileSync(path.join(cacheDir, 'package.json'), '{"private":true}\n');
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  console.log(`Installing Playwright into ${cacheDir} (the project's package.json is not touched).`);
  const added = spawnSync(npm, ['install', '--no-audit', '--no-fund', '--prefix', cacheDir, 'playwright@1'], { stdio: 'inherit' });
  if (added.status !== 0) throw new Error('npm could not install Playwright. Check network permission, then retry.');
  const cli = path.join(path.dirname(createRequire(path.join(cacheDir, 'package.json')).resolve('playwright/package.json')), 'cli.js');
  const browser = spawnSync(process.execPath, [cli, 'install', 'chromium'], { stdio: 'inherit' });
  if (browser.status !== 0) throw new Error('Chromium download failed. On Linux, missing system libraries may need: npx playwright install-deps chromium');
}

// Runs inside the page. Heuristics only: each finding is a prompt to justify or remove, not a verdict.
export function auditPage({ kind: pageKind = 'website' } = {}) {
  // An information graphic: at least two text labels, an embedded raster image, or a declared chart, map or diagram.
  const infoGraphic = svg => svg.querySelectorAll('text').length >= 2 || svg.querySelector('image') !== null
    || /\b(chart|graph|map|diagram|plot|timeline|schematic|logo)\b/i.test(`${svg.getAttribute('aria-label') ?? ''} ${svg.getAttribute('class') ?? ''} ${svg.querySelector('title')?.textContent ?? ''}`);
  const visible = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const label = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40)}"`;
  const rgb = value => {
    const m = value.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return a < 0.1 ? null : [r, g, b];
  };
  const oklch = ([r, g, b]) => {
    const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const [R, G, B] = [lin(r), lin(g), lin(b)];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L, C: Math.hypot(A, Bb), H: (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360 };
  };
  const all = [...document.body.querySelectorAll('*')].filter(visible);
  const findings = [];
  const add = (kind, detail, samples = []) => findings.push({ kind, detail, samples: samples.slice(0, 6) });

  const pills = all.filter(el => {
    const r = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return r.height >= 14 && r.width > r.height * 1.4 && radius >= r.height / 2 - 1;
  });
  if (pills.length) add('pill-shape', `${pills.length} element(s) with fully rounded ends. Neutral geometry observation; assess product/task/brand fit, focus and hit areas. No pill ban or square-box default.`, pills.map(label));

  const isPanel = el => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const framed = parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none' || (rgb(s.backgroundColor) && el.parentElement && s.backgroundColor !== getComputedStyle(el.parentElement).backgroundColor);
    return framed && parseFloat(s.borderTopLeftRadius) >= 4 && r.width >= 120 && r.height >= 80;
  };
  const cardRows = new Set();
  const kanban = new Set();
  for (const parent of new Set(all.map(el => el.parentElement).filter(Boolean))) {
    const kids = [...parent.children].filter(el => visible(el) && isPanel(el));
    if (kids.length >= 3) {
      const widths = kids.map(el => el.getBoundingClientRect().width);
      if (Math.max(...widths) / Math.min(...widths) < 1.6) cardRows.add(parent);
    }
    const panelsIn = col => [...col.children].flatMap(child => [child, ...child.children]).filter(el => visible(el) && isPanel(el)).length;
    const stacked = [...parent.children].filter(col => visible(col) && panelsIn(col) >= 2);
    const tops = stacked.map(col => Math.round(col.getBoundingClientRect().top));
    if (stacked.length >= 3 && new Set(tops).size === 1) kanban.add(parent);
  }
  if (cardRows.size) add('card-grid', `${cardRows.size} group(s) of 3+ similar framed, rounded boxes (feature cards, tiles, bento cells).`, [...cardRows].map(label));
  if (kanban.size) add('kanban-columns', `${kanban.size} row(s) of side-by-side columns each stacking framed cards.`, [...kanban].map(label));

  const families = new Map();
  for (const el of [document.body, ...document.querySelectorAll('h1,h2,h3,p,a,button,label,li')].filter(visible).slice(0, 400)) {
    const first = getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
    families.set(first, (families.get(first) || 0) + 1);
  }
  const generic = [...families.keys()].filter(f => /^(inter|inter var|geist|roboto|arial|helvetica|helvetica neue|system-ui|-apple-system|blinkmacsystemfont|segoe ui|sans-serif|open sans|poppins|montserrat|lato)$/i.test(f));
  if (generic.length) add('generic-type', `Primary family is a default or overused face: ${generic.join(', ')}.`);
  if (families.size > 3) add('type-sprawl', `${families.size} different primary families in use.`, [...families.keys()]);

  const eyebrows = all.filter(el => {
    const s = getComputedStyle(el);
    return s.textTransform === 'uppercase' && parseFloat(s.fontSize) <= 14 && parseFloat(s.letterSpacing) >= 0.6 && [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim().length > 2);
  });
  if (eyebrows.length >= 3) add('eyebrow-labels', `${eyebrows.length} tiny tracked uppercase labels above sections or panels.`, eyebrows.map(label));

  const dots = all.filter(el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const c = rgb(s.backgroundColor);
    return r.width <= 10 && r.width >= 4 && Math.abs(r.width - r.height) < 1 && parseFloat(s.borderTopLeftRadius) >= r.width / 2 - 0.5 && c && oklch(c).C > 0.1;
  });
  if (dots.length) add('status-dots', `${dots.length} small saturated dot(s) used as "live" ornaments.`, dots.map(el => label(el.parentElement || el)));

  const page = rgb(getComputedStyle(document.body).backgroundColor) || rgb(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255];
  const pageColor = oklch(page);
  const accents = new Map();
  for (const el of all) {
    const s = getComputedStyle(el);
    for (const value of [s.backgroundColor, s.color, s.borderTopColor]) {
      const c = rgb(value);
      if (!c) continue;
      const o = oklch(c);
      if (o.C < 0.09) continue;
      const family = o.H >= 255 && o.H < 315 ? 'indigo/violet' : o.H >= 160 && o.H < 235 ? 'cyan/teal' : o.H >= 135 && o.H < 160 ? 'emerald' : null;
      if (family) accents.set(family, (accents.get(family) || 0) + 1);
    }
    const bg = s.backgroundImage;
    if (bg.includes('gradient')) {
      const stops = [...bg.matchAll(/rgba?\([^)]+\)/g)].map(m => rgb(m[0])).filter(Boolean).map(oklch);
      if (stops.some(o => o.C > 0.08 && o.H >= 255 && o.H < 330) && stops.some(o => o.C > 0.08 && (o.H >= 200 && o.H < 330))) accents.set('purple/blue gradient', (accents.get('purple/blue gradient') || 0) + 1);
    }
  }
  if (accents.size) add('saas-palette', `Stock SaaS hue families present: ${[...accents].map(([k, n]) => `${k} x${n}`).join(', ')}.`);
  if (pageColor.L < 0.28 && pageColor.C < 0.04 && pageColor.H > 220 && pageColor.H < 290 && accents.size) add('dark-slate-neon', 'Blue-grey near-black canvas carrying saturated indigo, cyan, or emerald accents.');

  // Content and layout signals require human context; these are never automatic verdicts.
  const copyNodes = all.filter(el => el.matches('h1,h2,h3,h4,p,figcaption,button,a') && !el.closest('pre,code,[contenteditable="true"]'));
  const buzzwords = copyNodes.filter(el => /\b(revolutionary|game[ -]changing|cutting[ -]edge|next[ -]gen|seamless|supercharge|unlock your potential|best[ -]in[ -]class|all[ -]in[ -]one|where .{1,40} meets .{1,40})\b/i.test(el.innerText));
  if (buzzwords.length) add('generic-copy', `${buzzwords.length} copy element(s) contain stock promise language; verify literal meaning or rewrite with product facts.`, buzzwords.map(label));
  const placeholders = copyNodes.filter(el => /\b(lorem ipsum|dolor sit amet|your (company|product) (name|here)|insert (headline|testimonial)|placeholder (text|content))\b/i.test(el.innerText));
  if (placeholders.length) add('placeholder-copy', `${placeholders.length} unresolved placeholder copy element(s).`, placeholders.map(label));

  const rhythms = new Map();
  for (const el of [...document.querySelectorAll('main > section, main > article > section')].filter(visible)) {
    const s = getComputedStyle(el);
    const top = parseFloat(s.paddingTop), bottom = parseFloat(s.paddingBottom);
    if (top < 64 || bottom < 64 || !el.querySelector('h1,h2,h3')) continue;
    const key = `${Math.round(top / 8)}:${Math.round(bottom / 8)}`;
    if (!rhythms.has(key)) rhythms.set(key, []);
    rhythms.get(key).push(el);
  }
  const uniformSections = [...rhythms.values()].filter(group => group.length >= 3).flat();
  if (uniformSections.length) add('uniform-section-spacing', `${uniformSections.length} sections share the same large padding. Even section spacing is normal on award-level sites (128px is common); check instead that the content inside varies (blueprints, density, a change of pace).`, uniformSections.map(label));
  const gradients = all.filter(el => {
    const r = el.getBoundingClientRect();
    return r.width >= 160 && r.height >= 40 && getComputedStyle(el).backgroundImage.includes('gradient(');
  });
  if (gradients.length >= 3) add('gradient-overuse', `${gradients.length} substantial gradient surfaces; verify product/material/data purpose and contrast.`, gradients.map(label));

  const moving = document.getAnimations().filter(animation => {
    const el = animation.effect?.target;
    return el instanceof Element && visible(el) && !el.closest('button,input,select,textarea,[role="progressbar"]');
  });
  const motionGroups = new Map();
  for (const animation of moving) {
    const frames = animation.effect.getKeyframes();
    if (!frames.some(frame => frame.transform && frame.transform !== 'none' || frame.opacity !== undefined)) continue;
    const signature = JSON.stringify({ frames, duration: animation.effect.getTiming().duration });
    if (!motionGroups.has(signature)) motionGroups.set(signature, []);
    motionGroups.get(signature).push(animation.effect.target);
  }
  const repeated = [...motionGroups.values()].filter(group => group.length >= 3).flat();
  if (repeated.length) add('repeated-motion', `${repeated.length} elements share identical transform/opacity animation; inspect whether this is an unmotivated universal reveal or loop.`, repeated.map(label));
  const looping = moving.filter(animation => animation.playState === 'running' && animation.effect.getTiming().iterations === Infinity);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && looping.length) add('reduced-motion-loop', `${looping.length} continuous animation(s) still running with reduced motion; verify necessity or provide a static equivalent.`, looping.map(animation => label(animation.effect.target)));

  // Negative space and visual noise. Raw measurements for the design.md budgets; thresholds only flag candidates.
  const vw = window.innerWidth, vh = window.innerHeight;
  const textEls = all.filter(el => [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim().length > 1));
  const distinct = (els, read) => new Set(els.map(read).filter(value => value !== null && value !== '')).size;
  const px = value => Math.round(parseFloat(value) * 2) / 2;
  const bodySize = parseFloat(getComputedStyle(document.querySelector('main p, p') || document.body).fontSize) || 16;
  const spacingValues = new Set();
  for (const el of all.slice(0, 1500)) {
    const s = getComputedStyle(el);
    for (const value of [s.marginTop, s.marginBottom, s.paddingTop, s.paddingBottom, s.paddingLeft, s.rowGap, s.columnGap]) {
      const n = parseFloat(value);
      if (n > 0) spacingValues.add(Math.round(n));
    }
  }
  const inFirst = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw; };
  const firstText = textEls.filter(inFirst);
  const large = firstText.filter(el => parseFloat(getComputedStyle(el).fontSize) >= bodySize * 1.8);
  const focal = large.filter(el => !large.some(other => other !== el && other.contains(el))); // a heading and its inner span are one focal point
  const firstActions = all.filter(el => inFirst(el) && el.matches('a[href],button,input,select,textarea,[role="button"]'));
  // Ink coverage: share of the first viewport covered by leaf content boxes (text, media, controls). Overlaps are clipped on a coarse grid.
  const cell = 8, cols = Math.ceil(vw / cell), rows = Math.ceil(vh / cell), grid = new Uint8Array(cols * rows);
  const leaves = all.filter(el => inFirst(el) && (el.matches('img,svg,video,canvas,picture,input,select,textarea,button') || [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())));
  for (const el of leaves) {
    let r = el.getBoundingClientRect();
    if (!el.matches('img,svg,video,canvas,picture,input,select,textarea,button')) {
      const range = document.createRange(); range.selectNodeContents(el); r = range.getBoundingClientRect();
    }
    if (r.width * r.height > vw * vh * 0.9) continue; // full-bleed media is a ground, not ink
    for (let y = Math.max(0, Math.floor(r.top / cell)); y < Math.min(rows, Math.ceil(r.bottom / cell)); y++)
      for (let x = Math.max(0, Math.floor(r.left / cell)); x < Math.min(cols, Math.ceil(r.right / cell)); x++) grid[y * cols + x] = 1;
  }
  const inkCoverage = grid.reduce((sum, v) => sum + v, 0) / grid.length;
  const smallTargets = all.filter(el => el.matches('a[href],button,input:not([type="hidden"]),select,textarea,[role="button"],[role="link"],[role="tab"]') && !el.closest('p,li,td') && (() => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; })());
  const longMeasure = all.filter(el => el.matches('p,li') && (el.innerText || '').length > 160 && el.getBoundingClientRect().width / (parseFloat(getComputedStyle(el).fontSize) * 0.5) > 90);
  const noise = {
    fontSizes: distinct(textEls, el => px(getComputedStyle(el).fontSize)),
    textColors: distinct(textEls, el => getComputedStyle(el).color),
    radii: distinct(all, el => { const r = getComputedStyle(el).borderTopLeftRadius; return parseFloat(r) > 0 ? r : null; }),
    shadows: distinct(all, el => { const v = getComputedStyle(el).boxShadow; return v === 'none' ? null : v; }),
    borderedBoxes: all.filter(el => parseFloat(getComputedStyle(el).borderTopWidth) > 0 && el.getBoundingClientRect().width > 80 && el.getBoundingClientRect().height > 40).length,
    spacingValues: spacingValues.size,
    firstViewport: { textBlocks: firstText.length, actions: firstActions.length, focalCandidates: focal.length, inkCoverage: Math.round(inkCoverage * 100) / 100 },
    smallTargets: smallTargets.length,
    longMeasure: longMeasure.length,
  };
  if (noise.fontSizes > 9) add('type-size-sprawl', `${noise.fontSizes} distinct rendered font sizes; a disciplined scale rarely needs more than 6-9.`);
  if (noise.textColors > 8) add('text-color-sprawl', `${noise.textColors} distinct text colors; check that each is a named token role.`);
  if (noise.radii > 4) add('radius-sprawl', `${noise.radii} distinct corner radii; geometry should come from a few named roles.`);
  if (noise.shadows > 3) add('shadow-sprawl', `${noise.shadows} distinct box-shadows; depth should follow one elevation rule.`);
  if (noise.spacingValues > 16) add('spacing-sprawl', `${noise.spacingValues} distinct margin/padding/gap values; compare with the design.md spacing scale.`);
  if (noise.firstViewport.focalCandidates > 2) add('competing-focal-points', `${noise.firstViewport.focalCandidates} large text elements in the first viewport compete for attention.`, focal.map(label));
  if (noise.firstViewport.actions > 8) add('first-view-action-overload', `${noise.firstViewport.actions} interactive elements in the first viewport; check the primary action is unmistakable.`);
  if (noise.firstViewport.inkCoverage > 0.55) add('crowded-first-view', `Content covers ${Math.round(noise.firstViewport.inkCoverage * 100)}% of the first viewport; check grouping and breathing room against the negative-space budget.`);
  if (noise.smallTargets) add('small-targets', `${noise.smallTargets} standalone control(s) under 24x24 CSS px (WCAG 2.2 SC 2.5.8 needs size or spacing).`, smallTargets.map(label));
  if (noise.longMeasure) add('long-measure', `${noise.longMeasure} paragraph(s) wider than about 90 characters per line.`, longMeasure.map(label));

  // Drawn stand-ins for missing assets: freehand SVG scenes, figures, objects and big decorative shapes.
  const drawn = [...document.querySelectorAll('svg')].filter(svg => visible(svg) && !svg.closest('header,nav,footer,button,a,label') && !svg.parentElement?.closest('svg')).map(svg => {
    const r = svg.getBoundingClientRect();
    const shapes = svg.querySelectorAll('path,circle,ellipse,polygon,polyline,rect,line').length;
    return { svg, area: (r.width * r.height) / (vw * vh), shapes };
  }).filter(d => !infoGraphic(d.svg) && ((d.shapes >= 8 && d.area >= 0.015) || (d.area >= 0.15 && d.shapes >= 1)));
  // Icons shown as pictures: a set of SVG icons at picture size (40-160px), even inside buttons, used as content.
  const iconPictures = [...document.querySelectorAll('svg')].filter(svg => visible(svg) && !svg.closest('header,nav,footer') && !svg.parentElement?.closest('svg') && !infoGraphic(svg)).filter(svg => {
    const r = svg.getBoundingClientRect(), side = Math.max(r.width, r.height);
    return Math.min(r.width, r.height) >= 40 && side <= 160;
  });
  if (iconPictures.length >= 4) add('icon-pictures', `${iconPictures.length} SVG icons drawn at picture size (40-160px). Shown as content, a set of icons reads as clip-art and lowers the page. Use words, real or generated images, or type; keep icons small (16-24px) inside controls, unless they come from the brand or the user asked for them (asset-direction.md).`, iconPictures.slice(0, 8).map(label));
  if (drawn.length) add('drawn-illustration', `${drawn.length} large SVG drawing(s) with no data or labels (${drawn.slice(0, 4).map(d => `${d.shapes} shapes over ${Math.round(d.area * 100)}% of the view`).join('; ')}). Drawn people, objects, scenes, devices, mascots and decorative blobs read as clip-art. Replace each with supplied, real, licensed or generated imagery, typography, or an honest captioned placeholder. Keep it only if it is a logo, an information graphic built from real data or geometry, or the user asked for illustration (asset-direction.md).`, drawn.slice(0, 8).map(d => label(d.svg)));

  // Craft benchmarks measured on five award-level references (2026-11): largest type 83-381px, bordered boxes
  // 0.06-0.9 per 1000px of page, 11-33 large visuals, first-view media 12-100%. Generic builds measured
  // 64px, 4.5-6.2 boxes, 0-2 visuals and <=14%. Candidates only; the screenshots decide.
  if (pageKind === 'website' && vw >= 1200) {
    const pageH = document.documentElement.scrollHeight;
    const maxType = Math.max(0, ...textEls.filter(visible).map(el => parseFloat(getComputedStyle(el).fontSize)));
    if (maxType < 80) add('display-timid', `Largest type is ${Math.round(maxType)}px on ${Math.round(bodySize)}px body. The references set one display moment at 83-140px+ (5-9x body); scale contrast is what reads as designed.`);
    const boxes = all.filter(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderLeftWidth) > 0 && r.width > 80 && r.height > 40 && visible(el); });
    const perK = boxes.length / pageH * 1000;
    if (perK > 2) add('boxed-ui', `${boxes.length} outlined boxes (${perK.toFixed(1)} per 1000px; references 0.1-0.9). Bordered cards and panels read as a form or admin screen: group with space, rules, type and colour fields instead.`, boxes.slice(0, 12).map(label));
    // An SVG counts as a visual only when it carries information or a real image: labelled text (a chart, map or
    // diagram), an embedded <image>, or a declared chart/map/diagram. A drawing does not stand in for a photograph.
    const visual = el => el.matches('img,video,canvas,picture') || (el.matches('svg') && !el.closest('button,a,label') && infoGraphic(el));
    const bigVisuals = all.filter(el => visual(el) && visible(el)).filter(el => { const r = el.getBoundingClientRect(); return r.width * r.height > vw * vh * 0.12; });
    if (bigVisuals.length < Math.max(3, pageH / 2500)) add('asset-poor', `${bigVisuals.length} large visual(s) on a ${pageH}px page (references: 11-33). If imagery serves a ranked need, use the supplied or real material at scale, licensed or generated photography, or information graphics from real data. With no assets, a type- and colour-led page is valid: record the because. Never fill the gap with drawn SVG illustration (asset-direction.md).`);
    // Union of every visual larger than 1% of the viewport, so a row of objects counts like one large image.
    const vc = 8, vcols = Math.ceil(vw / vc), vrows = Math.ceil(vh / vc), vgrid = new Uint8Array(vcols * vrows);
    for (const el of all.filter(el => visual(el) && visible(el))) {
      const r = el.getBoundingClientRect();
      if (r.width * r.height < vw * vh * 0.01) continue;
      for (let y = Math.max(0, Math.floor(r.top / vc)); y < Math.min(vrows, Math.ceil(r.bottom / vc)); y++)
        for (let x = Math.max(0, Math.floor(r.left / vc)); x < Math.min(vcols, Math.ceil(r.right / vc)); x++) vgrid[y * vcols + x] = 1;
    }
    const firstMedia = vgrid.reduce((sum, v) => sum + v, 0) / vgrid.length;
    // The default opening: headline in the left half, one picture in the right half, neither spanning the view.
    const h1el = document.querySelector('h1');
    // A framed panel (border or its own background) beside the headline counts like a picture: text left, box right.
    const framed = el => { const st = getComputedStyle(el); const bg = st.backgroundColor; return parseFloat(st.borderTopWidth) > 0 || (bg && bg !== 'transparent' && !/rgba\(\d+, \d+, \d+, 0\)/.test(bg) && bg !== getComputedStyle(el.parentElement ?? document.body).backgroundColor); };
    const panel = el => h1el && el.matches('div,section,aside,form,figure,article') && !el.contains(h1el) && !h1el.contains(el) && framed(el);
    const bigFirst = all.filter(el => (visual(el) || panel(el)) && visible(el)).map(el => el.getBoundingClientRect()).filter(r => r.top < vh && r.bottom > 0 && r.width * r.height > vw * vh * 0.06 && r.width < vw * 0.9).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (h1el && bigFirst) {
      const h = h1el.getBoundingClientRect();
      const hx = (h.left + h.right) / 2 / vw, mx = (bigFirst.left + bigFirst.right) / 2 / vw;
      if (h.top < vh && hx < 0.45 && h.right < vw * 0.62 && mx > 0.58 && bigFirst.width < vw * 0.6 && bigFirst.top < h.bottom && bigFirst.bottom > h.top)
        add('split-hero', 'The first view is the default split hero (headline left, picture or framed panel right). None of the reference sites opens this way; choose the opening from your needs (creative-direction.md library) or record the because.');
    }
    const firstType = Math.max(0, ...textEls.filter(visible).filter(el => el.getBoundingClientRect().top < vh).map(el => parseFloat(getComputedStyle(el).fontSize)));
    if (firstMedia < 0.33 && firstType < vh * 0.12) add('hero-visual-weak', `Visuals cover ${Math.round(firstMedia * 100)}% of the first view (references 37-100%) and the largest type there is ${Math.round(firstType)}px. Give the opening one dominant real, licensed or generated image or film, or let type carry it at full scale (type as image). A drawn SVG illustration is not a substitute (asset-direction.md).`);
    const wire = textEls.filter(el => /\b(placeholder|image block|image \d+|img \d+)\b/i.test(el.textContent) && el.textContent.length < 80 && visible(el));
    if (wire.length) add('wireframe-placeholder', `${wire.length} visible placeholder label(s). Placeholder slots still need art direction: composed colour field, subject, crop and a real caption; never a wireframe tag.`, wire.slice(0, 8).map(label));
  }

  if (pageKind === 'website' && vw <= 430) {
    // Diagrams scale down with the viewport; their SVG labels often end up unreadable on phones.
    const tiny = [...document.querySelectorAll('svg text')].filter(t => {
      if (!t.textContent.trim() || !visible(t)) return false;
      const m = t.getScreenCTM();
      return m && parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b) < 11;
    });
    if (tiny.length >= 5) add('diagram-labels-tiny', `${tiny.length} SVG label(s) render under 11px at ${vw}px. Give phones their own diagram (fewer labels, larger type, or a list beside it) instead of a scaled-down desktop drawing.`, tiny.slice(0, 6).map(t => t.textContent.trim().slice(0, 30)));
  }

  const text = document.body.innerText;
  const emoji = text.match(/\p{Extended_Pictographic}/gu) || [];
  if (emoji.length) add('emoji', `${emoji.length} emoji or pictograph character(s) in visible text.`, [...new Set(emoji)]);
  const dashes = (text.match(/—/g) || []).length;
  const words = text.split(/\s+/).length;
  if (dashes > 2 && dashes / Math.max(words, 1) > 1 / 250) add('em-dashes', `${dashes} em dashes across ${words} words.`);
  if (document.documentElement.scrollWidth > window.innerWidth + 1) add('horizontal-overflow', `Page is ${document.documentElement.scrollWidth}px wide in a ${window.innerWidth}px viewport.`);

  const h1 = document.querySelector('h1');
  return {
    title: document.title,
    h1: h1 ? h1.innerText.trim().slice(0, 120) : null,
    pageHeight: document.documentElement.scrollHeight,
    families: Object.fromEntries(families),
    noise,
    findings,
  };
}

// Scroll the page with the wheel (so Lenis and ScrollTrigger run) and count elements whose transform, opacity or
// clip-path changes between steps. Measures how alive the page is, not whether the motion is good.
async function scrollMotion(page) {
  const snap = () => page.evaluate(() => [...document.body.querySelectorAll('*')].map(el => { const s = getComputedStyle(el); return `${s.transform}|${s.opacity}|${s.clipPath}`; }));
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const limit = Math.min(height, 20000), changed = new Set();
  let prev = await snap(), scrolled = 0;
  while (scrolled + 600 < limit) {
    await page.mouse.wheel(0, 600);
    scrolled += 600;
    await page.waitForTimeout(250);
    const cur = await snap();
    cur.forEach((value, i) => { if (prev[i] !== undefined && prev[i] !== value) changed.add(i); });
    prev = cur;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return { moved: changed.size, scrolled };
}

export async function capture(options) {
  const resolved = locatePlaywright();
  if (!resolved) {
    const error = new Error('Playwright is not available. Rerun with --install, or use the agent\'s Playwright browser tools (see references/visual-review-loop.md).');
    error.code = 'NO_PLAYWRIGHT';
    throw error;
  }
  const playwright = await import(pathToFileURL(resolved).href);
  const chromium = playwright.chromium || playwright.default?.chromium;
  const target = resolveTarget(options.url);
  const dir = path.resolve(options.out, `round-${options.round}`);
  fs.mkdirSync(dir, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch();
  } catch (error) {
    throw new Error(`Chromium could not launch: ${error.message.split('\n')[0]}. Rerun with --install to download it.`);
  }
  const report = { url: target, round: options.round, reducedMotion: options.reducedMotion, capturedAt: new Date().toISOString(), viewports: {} };
  try {
    for (const name of options.viewports) {
      const context = await browser.newContext({ viewport: VIEWPORTS[name], reducedMotion: options.reducedMotion ? 'reduce' : 'no-preference' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('requestfailed', request => errors.push(`Failed request: ${request.url()}`));
      // First-load weight: every response body until the page settles, before any scrolling.
      const loaded = [];
      const onResponse = async response => { try { const len = Number(response.headers()['content-length'] || 0) || (await response.body()).length; loaded.push([response.url(), len]); } catch {} };
      page.on('response', onResponse);
      await page.goto(target, { waitUntil: 'load', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      page.off('response', onResponse);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700);
      const suffix = options.reducedMotion ? '-reduced' : '';
      const first = path.join(dir, `${name}${suffix}-first.png`);
      const full = path.join(dir, `${name}${suffix}-full.png`);
      await page.screenshot({ path: first });
      await page.screenshot({ path: full, fullPage: true });
      report.viewports[name] = { ...VIEWPORTS[name], screenshots: { first, full }, errors, ...(await page.evaluate(auditPage, { kind: options.kind })) };
      const firstBytes = loaded.reduce((sum, [, len]) => sum + len, 0);
      report.viewports[name].firstLoadBytes = firstBytes;
      // References load 0.1-5.4 MB before scrolling in this capture; raw photographs dropped into a page reached 18-30 MB.
      if ((options.kind ?? 'website') === 'website' && firstBytes > 8 * 1048576) {
        const heaviest = loaded.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([url, len]) => `${url.split('/').pop().split('?')[0]} ${(len / 1048576).toFixed(1)} MB`);
        report.viewports[name].findings.push({ kind: 'page-weight', detail: `First load is ${(firstBytes / 1048576).toFixed(1)} MB before any scrolling (references 0.1-5.4 MB; budget 8 MB, aim for under 3). Resize images to about twice their display width, convert to WebP or AVIF, add srcset and lazy-load everything below the first view (art-direction-polish.md, preparing assets).`, samples: heaviest });
      }
      if ((options.kind ?? 'website') === 'website' && !options.reducedMotion && VIEWPORTS[name].width >= 1200) {
        report.viewports[name].motion = await scrollMotion(page);
        const { moved, scrolled } = report.viewports[name].motion;
        const perK = moved / Math.max(scrolled, 1) * 1000;
        if (perK < 6) report.viewports[name].findings.push({ kind: 'motion-sparse', detail: `${moved} element(s) changed transform, opacity or clip during a ${scrolled}px scroll (${perK.toFixed(1)} per 1000px; references 7.8-19). Most of the page is still. If a ranked need calls for more life, build it from the product's motion signature (art-direction-polish.md); stillness can be a deliberate choice.`, samples: [] });
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  return { dir, report };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.install) install();
  if (!options.url) return;
  const { dir, report } = await capture(options);
  console.log(`Round ${report.round} captured in ${dir}`);
  for (const [name, view] of Object.entries(report.viewports)) {
    console.log(`\n${name} ${view.width}x${view.height}: first-frame ${view.screenshots.first}`);
    if (view.errors.length) console.log(`  runtime errors: ${view.errors.length} (see report.json)`);
    const n = view.noise;
    console.log(`  noise: ${n.fontSizes} font sizes, ${n.textColors} text colors, ${n.radii} radii, ${n.shadows} shadows, ${n.spacingValues} spacing values; first view ${n.firstViewport.textBlocks} text blocks, ${n.firstViewport.actions} actions, ink ${Math.round(n.firstViewport.inkCoverage * 100)}%`);
    for (const finding of view.findings) console.log(`  [${finding.kind}] ${finding.detail}`);
    if (!view.findings.length) console.log('  no template tells detected; still look at the screenshots.');
  }
  console.log('\nThe audit flags candidates. Open every screenshot and judge the composition yourself.');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = error.code === 'NO_PLAYWRIGHT' ? 2 : 1;
  });
}
