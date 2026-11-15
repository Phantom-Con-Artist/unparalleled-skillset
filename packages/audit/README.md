# unparalleled-audit

A deterministic design audit written in Rust, compiled to WebAssembly for the Unparalleled core skill (`.agents/skills/unparalleled/engine/audit/`) and to a native CLI. Same input, same report: no clock, randomness, network or locale enters the result.

## What it measures

| Dimension | Rules |
| --- | --- |
| contrast | WCAG 2.2 ratio (1.4.3, 1.4.6, 1.4.11) and APCA-W3 0.98G Lc for declared pairs and same-rule color/background pairs, composited over alpha. Ratios are floored, so 4.499 never passes. |
| typography | Modular-scale fit (best standard ratio, mean step error), distinct size count, minimum and body size, line height for running text and display, fluid `clamp()` display sizes, display tracking, brand-kit ratio conformance. |
| spacing | Grid adherence (detected or brand-kit base), distinct values, rhythm range (section vs component spacing). |
| color | Raw color literals outside tokens, pure #000/#fff, distinct color count, off-palette colors versus the brand kit (ΔE_OK > 0.03). |
| motion | `transition: all` (including implicit all), layout-property transitions and keyframes, missing `prefers-reduced-motion`, smooth scroll and scroll-driven animations without reduced/`@supports` paths. |
| interaction (JS) | Lenis, GSAP, ScrollTrigger, Barba, Locomotive, Framer Motion and Three.js detection. Missing reduced-motion branch, Lenis↔ScrollTrigger sync, ticker lag smoothing, SPA transitions without focus and title handling, wheel hijacking. |
| accessibility (HTML/CSS) | `lang`, zoom lock, image alt, accessible names, input labels, click-only divs, heading order and h1, main landmark, skip link, autoplay, positive tabindex, removed focus outlines, text clipping, reflow. |
| copy | Buzzwords, Flesch–Kincaid reading grade, sentence length, headline length, value statement, vague CTAs, exclamation marks, unsourced proof, emoji headings, `<title>`, meta description, Open Graph. |
| negative_space | From PNG screenshots: ink coverage, empty-cell share, side-margin balance, whitespace bands and their regularity, versus the brand kit's coverage band. |
| capture | Folds in `capture.mjs` reports: small targets, long measure, focal competition, runtime errors. |

Repeats of one rule collapse into a single finding with occurrences, so the report reads as decisions to make. Scores are arithmetic (blocker 40, major 15, minor 5, info 0) and say nothing about design quality.

## Use

```bash
npx unparalleled audit ./site                                  # css, html and js under ./site
npx unparalleled audit --css 'src/**/*.css' --html dist/index.html --scripts 'src/**/*.ts' \
  --capture evidence/captures/round-1 --expect brand/brandkit.json --strict --out evidence/audit.json
```

Exit codes: 0 PASS/ATTENTION (ATTENTION fails with `--strict`), 2 FAIL, 3 invalid input.

Input schema (`audit(input)` in Node, or JSON on stdin to the native binary): `{ css: [{path,text}], html: [...], scripts: [...], pairs: [{role, foreground, background, kind: "text"|"non_text", font_size_px, font_weight}], screenshots: {label: base64png}, capture: <capture report>, expect: {type_ratio, type_base_px, spacing_base_px, colors: [...], ink_coverage: [lo, hi], level: "AA"|"AAA"} }`.

## Build

```bash
npm run audit:test    # cargo test
npm run audit:build   # cargo test + wasm32 release build, copied into the core skill
```

The `.wasm` is committed, so package users never need Rust.

## Limits

It reads authored stylesheets statically. The cascade, inheritance and runtime styles are not resolved, so pairs read from one rule are reported as "confirm the rendered pair". Rendered measurement, keyboard runs and human review remain necessary.
