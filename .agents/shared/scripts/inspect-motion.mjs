#!/usr/bin/env node
// Study how a page moves, to learn timing and choreography from a reference, or to check your own build.
// Reports the motion libraries a page runs, its CSS and Web Animations with timings and easings, transitions and
// element.animate() calls as they start, GSAP tweens and ScrollTriggers when the page exposes them, what changes as
// you scroll (scrubbed, triggered, pinned), and, with --frames, a deterministic frame strip of one interaction.
// Learn the technique; never copy a site's code, assets, copy or identity (references/reference-techniques.md).
//
// Usage: node scripts/inspect-motion.mjs --url <url|file> --out <dir> [--viewport desktop|laptop|tablet|phone|narrow]
//          [--steps 24] [--reduced-motion] [--frames <css selector> --action hover|click|scroll|none
//          --duration 1200 --fps 30] [--install]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { install, locatePlaywright, resolveTarget, VIEWPORTS } from './capture.mjs';

export function parseArgs(argv) {
  const o = { viewport: 'desktop', steps: 24, reducedMotion: false, action: 'hover', duration: 1200, fps: 30, install: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value`); return v; };
    if (flag === '--url') o.url = value();
    else if (flag === '--out') o.out = value();
    else if (flag === '--viewport') o.viewport = value();
    else if (flag === '--steps') o.steps = Number(value());
    else if (flag === '--reduced-motion') o.reducedMotion = true;
    else if (flag === '--frames') o.frames = value();
    else if (flag === '--action') o.action = value();
    else if (flag === '--duration') o.duration = Number(value());
    else if (flag === '--fps') o.fps = Number(value());
    else if (flag === '--install') o.install = true;
    else if (flag === '--help') o.help = true;
    else throw new Error(`Unknown option: ${flag}`);
  }
  if (o.help || (o.install && !o.url)) return o;
  if (!o.url || !o.out) throw new Error('Both --url and --out are required.');
  if (!VIEWPORTS[o.viewport]) throw new Error(`Unknown viewport: ${o.viewport}. Use ${Object.keys(VIEWPORTS).join(', ')}.`);
  if (!Number.isInteger(o.steps) || o.steps < 0 || o.steps > 200) throw new Error('--steps must be a whole number from 0 to 200.');
  if (!['hover', 'click', 'scroll', 'none'].includes(o.action)) throw new Error('--action must be hover, click, scroll or none.');
  if (!(o.duration > 0 && o.duration <= 10000) || !(o.fps > 0 && o.fps <= 60)) throw new Error('--duration must be 1–10000 ms and --fps 1–60.');
  return o;
}

// Runs before any page script: a selector helper, and a log of transitions, CSS animations and element.animate() calls.
function probe() {
  const sel = el => {
    if (!el || el.nodeType !== 1) return null;
    if (el.id) return `#${CSS.escape(el.id)}`;
    const part = node => {
      const classes = [...node.classList].filter(c => !/^(is-|has-|js-)|\d{3,}/.test(c)).slice(0, 2).map(c => `.${CSS.escape(c)}`).join('');
      const same = node.parentElement ? [...node.parentElement.children].filter(c => c.tagName === node.tagName) : [];
      return `${node.tagName.toLowerCase()}${classes}${!classes && same.length > 1 ? `:nth-of-type(${same.indexOf(node) + 1})` : ''}`;
    };
    const parent = el.parentElement && el.parentElement !== document.body ? (el.parentElement.id ? `#${CSS.escape(el.parentElement.id)}` : part(el.parentElement)) : null;
    return (parent ? `${parent} > ` : '') + part(el);
  };
  window.__motionSel = sel;
  const log = (window.__motionLog = { transitions: [], animations: [], waapi: [] });
  const push = (list, item) => { if (list.length < 300) list.push(item); };
  const at = (list, i) => { const parts = list.split(','); return parts[i % parts.length]?.trim(); };
  document.addEventListener('transitionstart', e => {
    const cs = getComputedStyle(e.target);
    const props = cs.transitionProperty.split(',').map(p => p.trim());
    const i = Math.max(0, props.indexOf(e.propertyName) >= 0 ? props.indexOf(e.propertyName) : props.indexOf('all'));
    push(log.transitions, { at: Math.round(performance.now()), target: sel(e.target), property: e.propertyName, duration: at(cs.transitionDuration, i), easing: at(cs.transitionTimingFunction, i), delay: at(cs.transitionDelay, i) });
  }, true);
  document.addEventListener('animationstart', e => {
    const cs = getComputedStyle(e.target);
    const names = cs.animationName.split(',').map(n => n.trim());
    const i = Math.max(0, names.indexOf(e.animationName));
    push(log.animations, { at: Math.round(performance.now()), target: sel(e.target), name: e.animationName, duration: at(cs.animationDuration, i), easing: at(cs.animationTimingFunction, i), delay: at(cs.animationDelay, i) });
  }, true);
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (keyframes, options) {
    try {
      const frames = Array.isArray(keyframes) ? keyframes : keyframes ? [keyframes] : [];
      const properties = [...new Set(frames.flatMap(k => Object.keys(k)))].filter(p => !['offset', 'easing', 'composite'].includes(p));
      const opts = typeof options === 'number' ? { duration: options } : options ?? {};
      push(log.waapi, { at: Math.round(performance.now()), target: sel(this), properties, duration: opts.duration ?? null, easing: opts.easing ?? 'linear', delay: opts.delay ?? 0, iterations: opts.iterations === Infinity ? 'infinite' : opts.iterations ?? 1 });
    } catch { /* logging must never break the page */ }
    return animate.apply(this, arguments);
  };
}

function detectStack() {
  const w = window, d = document, html = d.documentElement, q = s => d.querySelector(s);
  const g = w.gsap;
  const globals = g?.core?.globals?.() ?? {};
  const named = n => Boolean(w[n] || globals[n]);
  let sheets = 0, unreadable = 0, scrollTimelines = 0, viewTransitions = 0, reducedMotionRules = 0;
  for (const sheet of d.styleSheets) {
    let text = '';
    try { text = [...sheet.cssRules].map(r => r.cssText).join('\n'); sheets++; } catch { unreadable++; continue; }
    scrollTimelines += (text.match(/animation-timeline|view-timeline|scroll-timeline/g) || []).length;
    viewTransitions += (text.match(/@view-transition|::view-transition|view-transition-name/g) || []).length;
    reducedMotionRules += (text.match(/prefers-reduced-motion/g) || []).length;
  }
  const canvases = [...d.querySelectorAll('canvas')].map(c => c.getBoundingClientRect()).filter(r => r.width * r.height > 0);
  const viewportArea = innerWidth * innerHeight;
  const singleChars = [...d.querySelectorAll('h1 span, h2 span, h3 span, p span')].filter(s => s.children.length === 0 && s.textContent.trim().length === 1).length;
  const generator = q('meta[name="generator"]')?.content ?? null;
  return {
    gsap: g ? { version: g.version ?? null, plugins: ['ScrollTrigger', 'ScrollSmoother', 'SplitText', 'Flip', 'Observer', 'MotionPathPlugin', 'DrawSVGPlugin', 'MorphSVGPlugin', 'CustomEase', 'Draggable', 'InertiaPlugin'].filter(named) } : null,
    smoothScroll: html.classList.contains('lenis') || html.classList.contains('lenis-smooth') || w.lenis || w.Lenis ? 'Lenis'
      : html.classList.contains('has-scroll-smooth') || q('[data-scroll-container]') || w.LocomotiveScroll ? 'Locomotive Scroll'
      : (q('#smooth-wrapper') && q('#smooth-content')) || named('ScrollSmoother') ? 'GSAP ScrollSmoother'
      : getComputedStyle(html).scrollBehavior === 'smooth' ? 'CSS scroll-behavior: smooth' : null,
    pageTransitions: q('[data-barba="wrapper"]') || w.barba ? 'Barba' : w.swup || q('#swup') ? 'Swup' : q('[data-taxi]') ? 'Taxi' : q('[data-router-wrapper]') ? 'Highway' : null,
    three: w.__THREE__ ?? null,
    canvas: { count: canvases.length, largestShare: canvases.length ? Math.round((Math.max(...canvases.map(r => r.width * r.height)) / viewportArea) * 100) / 100 : 0 },
    lottie: Boolean(w.lottie || w.bodymovin || q('lottie-player, dotlottie-player, dotlottie-wc')),
    rive: Boolean(w.rive || q('canvas[data-rive], rive-canvas')),
    spline: Boolean(q('spline-viewer') || [...d.scripts].some(s => /splinetool|spline\.design/.test(s.src))),
    framer: Boolean(q('[data-framer-name], [data-framer-component-type]') || /framer/i.test(generator ?? '')),
    webflow: html.hasAttribute('data-wf-site') || Boolean(w.Webflow) ? { interactions: d.querySelectorAll('[data-w-id]').length } : null,
    framework: w.__NEXT_DATA__ || q('script[src*="/_next/"]') ? 'Next.js' : w.__NUXT__ ? 'Nuxt' : q('astro-island') || /astro/i.test(generator ?? '') ? 'Astro' : null,
    splitText: singleChars >= 20 ? `${singleChars} single-character spans in headings and text (text split for animation)` : null,
    css: { readableSheets: sheets, unreadableSheets: unreadable, scrollDrivenRules: scrollTimelines, viewTransitionRules: viewTransitions, reducedMotionQueries: reducedMotionRules },
    generator,
  };
}

function listAnimations() {
  const sel = window.__motionSel ?? (el => el?.tagName?.toLowerCase());
  const value = v => (v === Infinity ? 'infinite' : v);
  return document.getAnimations().slice(0, 200).map(a => {
    const t = a.effect?.getTiming?.() ?? {};
    const frames = a.effect?.getKeyframes?.() ?? [];
    const properties = [...new Set(frames.flatMap(k => Object.keys(k)))].filter(p => !['offset', 'computedOffset', 'easing', 'composite'].includes(p));
    const pick = k => (k ? Object.fromEntries(properties.filter(p => k[p] !== undefined).map(p => [p, String(k[p]).slice(0, 80)])) : null);
    return {
      kind: a.constructor.name,
      name: a.animationName ?? a.transitionProperty ?? a.id ?? '',
      target: sel(a.effect?.target),
      duration: value(t.duration),
      delay: t.delay,
      easing: t.easing,
      keyframeEasings: [...new Set(frames.map(k => k.easing).filter(e => e && e !== 'linear'))],
      iterations: value(t.iterations),
      direction: t.direction,
      timeline: a.timeline === document.timeline ? 'document' : a.timeline?.constructor?.name ?? null,
      properties,
      from: pick(frames[0]),
      to: pick(frames[frames.length - 1]),
      playState: a.playState,
    };
  });
}

function readGsap() {
  const g = window.gsap;
  if (!g) return null;
  const sel = window.__motionSel ?? (el => el?.tagName?.toLowerCase());
  const globals = g.core?.globals?.() ?? {};
  const ST = window.ScrollTrigger ?? globals.ScrollTrigger;
  const RESERVED = new Set(['ease', 'duration', 'delay', 'stagger', 'repeat', 'yoyo', 'repeatDelay', 'scrollTrigger', 'onStart', 'onUpdate', 'onComplete', 'onRepeat', 'paused', 'immediateRender', 'overwrite', 'id', 'data', 'callbackScope', 'inherit', 'lazy', 'runBackwards', 'startAt', 'keyframes', 'onReverseComplete', 'onInterrupt', 'reversed']);
  const brief = st => ({ trigger: typeof st.trigger === 'string' ? st.trigger : sel(st.trigger), start: Number.isFinite(st.start) ? Math.round(st.start) : null, end: Number.isFinite(st.end) ? Math.round(st.end) : null, pin: st.pin ? (typeof st.pin === 'string' ? st.pin : sel(st.pin) ?? true) : false, scrub: st.vars?.scrub ?? false, toggleActions: st.vars?.toggleActions ?? null, animates: Boolean(st.animation) });
  let tweens = [];
  try {
    tweens = (g.globalTimeline?.getChildren?.(true, true, false) ?? []).slice(0, 80).map(tw => ({
      targets: (tw.targets?.() ?? []).slice(0, 3).map(t => (t?.nodeType === 1 ? sel(t) : typeof t)),
      duration: tw.duration?.() ?? null,
      delay: tw.delay?.() ?? null,
      ease: typeof tw.vars?.ease === 'string' ? tw.vars.ease : tw.vars?.ease ? 'custom function' : 'default (power1.out)',
      properties: Object.keys(tw.vars ?? {}).filter(k => !RESERVED.has(k)),
      stagger: tw.vars?.stagger ?? null,
      repeat: tw.vars?.repeat ?? 0,
      scrollTrigger: tw.scrollTrigger ? brief(tw.scrollTrigger) : null,
    }));
  } catch { /* a page may expose a partial gsap object */ }
  let scrollTriggers = null;
  try { scrollTriggers = ST?.getAll?.().slice(0, 60).map(brief) ?? null; } catch { scrollTriggers = null; }
  return { version: g.version ?? null, activeTweens: tweens, scrollTriggers, note: 'getChildren lists only tweens still alive; finished intro tweens no longer appear.' };
}

function setupScrollProbe() {
  const skip = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'BR', 'TEMPLATE', 'PATH', 'G', 'DEFS', 'STOP', 'TSPAN', 'USE', 'CLIPPATH', 'MASK']);
  const els = [...document.querySelectorAll('body *')].filter(el => !skip.has(el.tagName.toUpperCase())).filter(el => { const r = el.getBoundingClientRect(); return r.width * r.height >= 64; }).slice(0, 2500);
  const index = new Map(els.map((el, i) => [el, i]));
  const parent = els.map(el => { let p = el.parentElement; while (p && !index.has(p)) p = p.parentElement; return p ? index.get(p) : -1; });
  window.__motionProbe = { els, last: els.map(() => null) };
  return { count: els.length, parent, selectors: els.map(el => window.__motionSel(el)) };
}

// First look at a scroll position: remember each element's state without reporting it.
function markScroll() {
  const p = window.__motionProbe;
  p.marked = p.els.map(el => { const cs = getComputedStyle(el); return [cs.transform, cs.opacity, cs.clipPath, cs.filter].join('|'); });
}

// Second look, a moment later at the same position: report what changed since the last position, and whether it was
// still moving while the scroll stood still (time-driven: a triggered transition, or scrub smoothing catching up).
function sampleScroll() {
  const p = window.__motionProbe;
  const changes = [];
  p.els.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const row = [cs.transform, cs.opacity, cs.clipPath, cs.filter, cs.position, Math.round(r.top)];
    const moving = Boolean(p.marked && p.marked[i] !== row.slice(0, 4).join('|'));
    const key = row.join('|');
    if (key !== p.last[i] || moving) { changes.push([i, ...row, moving]); p.last[i] = key; }
  });
  return { y: Math.round(window.scrollY), changes };
}

const PROPS = ['transform', 'opacity', 'clipPath', 'filter'];

function readable(prop, value) {
  if (prop !== 'transform') return value;
  if (!value || value === 'none') return 'none';
  const n = value.match(/-?[\d.e]+/g)?.map(Number) ?? [];
  if (value.startsWith('matrix3d') && n.length >= 16) return `translate(${Math.round(n[12])}px, ${Math.round(n[13])}px) (3D)`;
  if (n.length < 6) return value;
  const [a, b, , , e, f] = n;
  const scale = Math.round(Math.hypot(a, b) * 100) / 100, rotate = Math.round((Math.atan2(b, a) * 180) / Math.PI);
  return [`translate(${Math.round(e)}px, ${Math.round(f)}px)`, scale !== 1 ? `scale(${scale})` : '', rotate ? `rotate(${rotate}deg)` : ''].filter(Boolean).join(' ');
}

// Turns per-step samples into scrubbed (changes over 3+ steps), triggered (1–2 steps) and pinned (stays put while the page scrolls).
export function summarizeScroll(samples, probe, loops = new Set()) {
  const timelines = new Map();
  samples.forEach(({ y, changes }, step) => {
    for (const [i, transform, opacity, clipPath, filter, position, top, moving] of changes) {
      if (!timelines.has(i)) timelines.set(i, []);
      timelines.get(i).push({ step, y, transform, opacity, clipPath, filter, position, top, moving });
    }
  });
  const scrubbed = [], triggered = [], pinned = [], fixed = [];
  const ys = samples.map(s => s.y);
  for (const [i, points] of timelines) {
    const timeDriven = points.some(p => p.step > 0 && p.moving);
    const full = [];
    let current = points[0];
    for (let step = 0, k = 0; step < samples.length; step++) {
      if (points[k] && points[k].step === step) { current = points[k]; k++; }
      full.push({ ...current, y: ys[step] });
    }
    for (const prop of PROPS) {
      if (loops.has(`${probe.selectors[i]}|${prop}`)) continue; // an endless clock-driven animation, listed under "running at load"
      const changesAt = [];
      for (let s = 1; s < full.length; s++) if (full[s][prop] !== full[s - 1][prop]) changesAt.push(s);
      if (!changesAt.length) continue;
      const first = changesAt[0], last = changesAt[changesAt.length - 1];
      const entry = { selector: probe.selectors[i], property: prop, from: readable(prop, full[first - 1][prop]), to: readable(prop, full[last][prop]), scroll: [full[first - 1].y, full[last].y] };
      // Follows the scroll across 3+ positions: scrubbed (smoothed when it also kept moving while the scroll stood still).
      if (changesAt.length >= 3) scrubbed.push({ ...entry, steps: changesAt.length, smoothed: timeDriven });
      else triggered.push({ ...entry, steps: changesAt.length, timed: timeDriven });
    }
    if (full[0].position === 'fixed' && full.every(p => p.position === 'fixed')) { fixed.push({ selector: probe.selectors[i] }); continue; }
    let run = 0, best = null;
    for (let s = 1; s < full.length; s++) {
      const still = Math.abs(full[s].top - full[s - 1].top) <= 1 && full[s].y > full[s - 1].y && full[s].top > -innerHeightGuess && full[s].top < innerHeightGuess;
      run = still ? run + 1 : 0;
      if (run >= 2 && (!best || run > best.run)) best = { run, end: s };
    }
    if (best) pinned.push({ selector: probe.selectors[i], position: full[best.end].position, scroll: [full[best.end - best.run].y, full[best.end].y] });
  }
  const parents = new Set(pinned.map(p => probe.selectors.indexOf(p.selector)));
  const outermost = pinned.filter(p => { let a = probe.parent[probe.selectors.indexOf(p.selector)]; while (a >= 0) { if (parents.has(a)) return false; a = probe.parent[a]; } return true; });
  const byRange = list => list.sort((a, b) => a.scroll[0] - b.scroll[0]).slice(0, 40);
  const outerFixed = fixed.filter(f => { let a = probe.parent[probe.selectors.indexOf(f.selector)]; while (a >= 0) { if (fixed.some(x => probe.selectors.indexOf(x.selector) === a)) return false; a = probe.parent[a]; } return true; });
  return { scrubbed: byRange(scrubbed), triggered: byRange(triggered), pinned: byRange(outermost), fixed: outerFixed.slice(0, 10) };
}
let innerHeightGuess = 900;

async function frameStrip(page, context, browser, o, outDir) {
  const handle = await page.$(o.frames);
  if (!handle) return { error: `No element matches ${o.frames}` };
  await handle.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);
  const box = await handle.boundingBox();
  if (!box) return { error: `${o.frames} has no visible box` };
  const vp = VIEWPORTS[o.viewport];
  const pad = Math.max(24, Math.round(Math.max(box.width, box.height) * 0.25));
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad) };
  clip.width = Math.min(vp.width - clip.x, box.width + pad * 2);
  clip.height = Math.min(vp.height - clip.y, box.height + pad * 2);
  await page.evaluate(() => {
    const control = new Map();
    window.__motionStep = dt => {
      for (const a of document.getAnimations()) {
        if (a.timeline && a.timeline !== document.timeline) continue; // scroll and view timelines follow the scroll
        if (!control.has(a)) { if (a.playState !== 'running') continue; control.set(a, a.currentTime ?? 0); a.pause(); }
        const t = control.get(a) + dt;
        control.set(a, t);
        a.currentTime = t;
      }
      for (const v of document.querySelectorAll('video')) if (v.duration) { v.pause(); v.currentTime = (v.currentTime + dt / 1000) % v.duration; }
    };
  });
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 50);
  await page.evaluate(() => window.__motionStep(0));
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  if (o.action === 'hover') await page.mouse.move(cx, cy, { steps: 2 });
  else if (o.action === 'click') await page.mouse.click(cx, cy);
  else if (o.action === 'scroll') await page.evaluate(() => { window.scrollBy(0, Math.round(innerHeight * 0.5)); dispatchEvent(new Event('scroll')); });
  const cdp = await context.newCDPSession(page);
  const dir = path.join(outDir, 'frames');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const dt = 1000 / o.fps, count = Math.min(120, Math.max(2, Math.round((o.duration / 1000) * o.fps)));
  const files = [];
  for (let i = 0; i < count; i++) {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
    const file = path.join(dir, `${String(i).padStart(3, '0')}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    files.push({ file, ms: Math.round(i * dt) });
    await page.evaluate(step => window.__motionStep(step), dt);
    await page.clock.runFor(Math.round(dt));
  }
  // A contact sheet: every frame on one image, labelled with its time, so the motion can be read at a glance.
  const sheetContext = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const sheetPage = await sheetContext.newPage();
  const cell = Math.min(220, Math.round(clip.width));
  const items = files.map(f => `<figure><img src="data:image/png;base64,${fs.readFileSync(f.file).toString('base64')}"><figcaption>${f.ms} ms</figcaption></figure>`).join('');
  await sheetPage.setContent(`<style>body{margin:16px;font:12px/1.2 system-ui;background:#f4f4f2;color:#222}main{display:grid;grid-template-columns:repeat(auto-fill,${cell}px);gap:10px}figure{margin:0}img{width:${cell}px;display:block;border:1px solid #ccc;background:#fff}figcaption{margin-top:3px}</style><h1 style="font-size:14px">${o.action} on ${o.frames.replace(/</g, '&lt;')}: ${count} frames at ${o.fps} fps</h1><main>${items}</main>`);
  const sheet = path.join(outDir, 'frames-sheet.png');
  await sheetPage.screenshot({ path: sheet, fullPage: true });
  await sheetContext.close();
  return { selector: o.frames, action: o.action, fps: o.fps, frames: files.length, dir, sheet };
}

export async function inspectMotion(o) {
  const resolved = locatePlaywright();
  if (!resolved) { const e = new Error('Playwright is not available. Rerun with --install, or use the browser tools (references/visual-review-loop.md).'); e.code = 'NO_PLAYWRIGHT'; throw e; }
  const playwright = await import(pathToFileURL(resolved).href);
  const chromium = playwright.chromium || playwright.default?.chromium;
  const target = resolveTarget(o.url);
  const outDir = path.resolve(o.out);
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] }).catch(e => { throw new Error(`Chromium could not launch: ${e.message.split('\n')[0]}. Rerun with --install.`); });
  const vp = VIEWPORTS[o.viewport];
  innerHeightGuess = vp.height;
  const notes = [];
  const report = { url: target, viewport: { name: o.viewport, ...vp }, inspectedAt: new Date().toISOString() };
  try {
    const context = await browser.newContext({ viewport: vp, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    if (o.frames) await page.clock.install();
    await page.addInitScript(probe);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.goto(target, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(1500);
    report.stack = await page.evaluate(detectStack);
    report.animations = await page.evaluate(listAnimations);
    report.gsap = await page.evaluate(readGsap);
    if (o.steps > 0) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const max = Math.max(0, height - vp.height);
      const probeInfo = await page.evaluate(setupScrollProbe);
      const samples = [];
      for (let s = 0; s <= o.steps; s++) {
        const y = Math.round((max * s) / o.steps);
        await page.evaluate(y => { if (window.lenis?.scrollTo) window.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); dispatchEvent(new Event('scroll')); }, y);
        await page.waitForTimeout(120);
        await page.evaluate(markScroll);
        await page.waitForTimeout(450);
        samples.push(await page.evaluate(sampleScroll));
      }
      const moved = samples.some(sample => sample.y > 0);
      if (max > 0 && !moved) notes.push('Native scrolling did not move the page; it probably scrolls a transformed wrapper. Scroll results are incomplete.');
      const loops = new Set(report.animations.filter(a => a.timeline === 'document' && a.iterations === 'infinite').flatMap(a => a.properties.map(p => `${a.target}|${p === 'clip-path' ? 'clipPath' : p}`)));
      report.scroll = { height, steps: o.steps, ...summarizeScroll(samples, probeInfo, loops) };
      report.animationsAfterScroll = (await page.evaluate(listAnimations)).filter(a => !report.animations.some(b => b.target === a.target && b.name === a.name));
      await page.evaluate(() => { window.scrollTo(0, 0); dispatchEvent(new Event('scroll')); });
      await page.waitForTimeout(300);
    }
    report.events = await page.evaluate(() => window.__motionLog ?? null);
    report.errors = errors;
    if (o.reducedMotion) {
      const rmContext = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
      const rm = await rmContext.newPage();
      await rm.goto(target, { waitUntil: 'load', timeout: 45000 });
      await rm.waitForTimeout(1500);
      const running = await rm.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
      const normal = report.animations.filter(a => a.playState === 'running').length;
      report.reducedMotion = { runningNormally: normal, runningWithReduce: running, honoured: running < normal || normal === 0 };
      await rmContext.close();
    }
    if (o.frames) report.frames = await frameStrip(page, context, browser, o, outDir);
    if (!report.gsap && report.stack.gsap === null && (report.scroll?.scrubbed.length ?? 0) > 0) notes.push('Elements move with the scroll but no animation library is exposed on window; it is probably bundled. The scroll results still show what moves.');
    report.notes = notes;
    await context.close();
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(outDir, 'motion.json'), JSON.stringify(report, null, 2) + '\n');
  const summary = summarize(report);
  fs.writeFileSync(path.join(outDir, 'motion.md'), summary + '\n');
  return { report, summary, outDir };
}

export function summarize(r) {
  const s = r.stack ?? {};
  const lines = [`# Motion on ${r.url} (${r.viewport.name} ${r.viewport.width}×${r.viewport.height})`, ''];
  const stack = [
    s.gsap && `GSAP ${s.gsap.version ?? ''}${s.gsap.plugins?.length ? ` with ${s.gsap.plugins.join(', ')}` : ''}`,
    s.smoothScroll && `smooth scroll: ${s.smoothScroll}`, s.pageTransitions && `page transitions: ${s.pageTransitions}`,
    s.three && `Three.js r${s.three}`, s.canvas?.count && `${s.canvas.count} canvas (largest covers ${Math.round(s.canvas.largestShare * 100)}% of the view)`,
    s.lottie && 'Lottie', s.rive && 'Rive', s.spline && 'Spline', s.framer && 'Framer', s.webflow && `Webflow (${s.webflow.interactions} interaction targets)`,
    s.framework, s.splitText, s.css?.scrollDrivenRules && `${s.css.scrollDrivenRules} CSS scroll-driven rules`, s.css?.viewTransitionRules && 'View Transitions',
  ].filter(Boolean);
  lines.push(`Stack: ${stack.length ? stack.join('; ') : 'no motion library detected'}.`);
  lines.push(`Reduced motion: ${s.css?.reducedMotionQueries ?? 0} prefers-reduced-motion queries in readable CSS${r.reducedMotion ? `; running animations ${r.reducedMotion.runningNormally} → ${r.reducedMotion.runningWithReduce} with reduce (${r.reducedMotion.honoured ? 'honoured' : 'not honoured'})` : ''}.`);
  const ease = a => (a.easing === 'linear' && a.keyframeEasings?.length ? `${a.keyframeEasings.join(' / ')} (per keyframe)` : a.easing);
  const timing = list => list.slice(0, 12).map(a => `- ${a.target ?? '?'}: ${a.name || a.properties?.join(', ') || a.property} ${a.duration}${typeof a.duration === 'number' ? 'ms' : ''}, ${ease(a)}${a.delay ? `, delay ${a.delay}` : ''}${a.iterations && a.iterations !== 1 ? `, ×${a.iterations}` : ''}${a.timeline && a.timeline !== 'document' ? ` (${a.timeline})` : ''}`);
  if (r.animations?.length) lines.push('', `## Running at load (${r.animations.length})`, ...timing(r.animations));
  const ev = r.events ?? {};
  if (ev.transitions?.length) lines.push('', `## Transitions that started (${ev.transitions.length})`, ...ev.transitions.slice(0, 12).map(t => `- ${t.target}: ${t.property} ${t.duration}, ${t.easing}${t.delay && t.delay !== '0s' ? `, delay ${t.delay}` : ''} at ${t.at} ms`));
  if (ev.waapi?.length) lines.push('', `## element.animate() calls (${ev.waapi.length})`, ...ev.waapi.slice(0, 12).map(t => `- ${t.target}: ${t.properties.join(', ')} ${t.duration}ms, ${t.easing}${t.delay ? `, delay ${t.delay}ms` : ''}`));
  if (r.gsap) {
    lines.push('', `## GSAP ${r.gsap.version ?? ''}`);
    for (const t of r.gsap.activeTweens.slice(0, 12)) lines.push(`- tween ${t.targets.join(', ')}: ${t.properties.join(', ')} ${t.duration}s, ${t.ease}${t.stagger ? `, stagger ${JSON.stringify(t.stagger)}` : ''}${t.scrollTrigger ? `, ScrollTrigger ${t.scrollTrigger.start}–${t.scrollTrigger.end}px${t.scrollTrigger.scrub ? ` scrub ${t.scrollTrigger.scrub}` : ''}` : ''}`);
    for (const t of (r.gsap.scrollTriggers ?? []).slice(0, 12)) lines.push(`- ScrollTrigger on ${t.trigger}: ${t.start}–${t.end}px${t.pin ? `, pins ${t.pin}` : ''}${t.scrub ? `, scrub ${t.scrub}` : ''}${t.toggleActions ? `, ${t.toggleActions}` : ''}`);
  }
  if (r.scroll) {
    const sc = r.scroll;
    lines.push('', `## While scrolling ${sc.height}px in ${sc.steps} steps`);
    for (const e of sc.scrubbed.slice(0, 12)) lines.push(`- scrubbed${e.smoothed ? ' (smoothed)' : ''} ${e.selector}: ${e.property} ${e.from} → ${e.to} over ${e.scroll[0]}–${e.scroll[1]}px`);
    for (const e of sc.triggered.slice(0, 12)) lines.push(`- triggered ${e.selector}: ${e.property} ${e.from} → ${e.to} near ${e.scroll[1]}px`);
    for (const e of sc.pinned.slice(0, 8)) lines.push(`- pinned ${e.selector} (${e.position}) over ${e.scroll[0]}–${e.scroll[1]}px`);
    if (sc.fixed.length) lines.push(`- fixed for the whole page: ${sc.fixed.map(f => f.selector).join(', ')}`);
  }
  if (r.frames && !r.frames.error) lines.push('', `## Frames`, `- ${r.frames.frames} frames of ${r.frames.action} on ${r.frames.selector} at ${r.frames.fps} fps: ${r.frames.sheet}`);
  else if (r.frames?.error) lines.push('', `Frames: ${r.frames.error}`);
  for (const n of r.notes ?? []) lines.push('', `Note: ${n}`);
  lines.push('', 'Learn the timing, easing and choreography. Never copy the code, assets, copy or identity.');
  return lines.join('\n');
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { console.log('Usage: node scripts/inspect-motion.mjs --url <url|file> --out <dir> [--viewport desktop] [--steps 24] [--reduced-motion] [--frames <selector> --action hover|click|scroll|none --duration 1200 --fps 30] [--install]'); return; }
  if (o.install) install();
  if (!o.url) return;
  const { summary, outDir } = await inspectMotion(o);
  console.log(summary);
  console.log(`\nFull report: ${path.join(outDir, 'motion.json')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch(error => { console.error(error.message); process.exitCode = error.code === 'NO_PLAYWRIGHT' ? 2 : 1; });
}
