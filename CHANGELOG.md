# Changelog

Changes to Unparalleled's public package and design workflow are recorded here. Version entries describe repository changes; they do not imply a registry publication or Git tag exists.

## Unreleased

From the suggestions in issue #1.

### Design reasoning, from research

- **Think before you design** (core invariant U10, discipline invariant I13): decisions are sized as small, visible or identity. Identity decisions get options including the default, For, Against as a pre-mortem, a weighing, then a decision or a question. Questions are asked only on triggers the agent can point to (conflicting top needs, a missing fact that changes the decision, words that point two ways, a hard-to-undo choice resting on an assumption); with nobody to ask, the agent chooses what is easiest to undo and records the assumption.
- **Directions sampled from the tail:** five directions with probabilities, keeping those below 0.10 that serve the top needs (Verbalized Sampling, 2025), and the risky decision built first so the first capture judges it.
- **Ranked, evidence-only review:** findings get a severity from 4 (a floor broken) to 1 (polish), fixed from the top by cause; judgement calls are compared blind; loops stop when nothing above polish remains.
- **References:** where to look by need, measuring references instead of eyeballing them, technique cards, and closing the references before designing (design fixation).
- **Prompt architect:** positive, few and ordered constraints; creative choices requested as a spread; the asset situation and who can answer stated.

### Missing assets

- A route order for briefs with no assets: ask, real material, licensed or generated imagery, a type- and colour-led page, honest placeholders. Hand-drawn SVG illustration is not a route unless the user asks for it.
- `capture.mjs` no longer counts drawn SVGs as visuals (only photographs, video, canvas and information graphics count), reports them as `drawn-illustration`, reports sets of icons drawn at picture size as `icon-pictures`, treats a framed panel beside the headline as a split hero, and does not flag a first view carried by very large type.
- The website skill's autonomous section, which low-effort runs read in full, now carries the tail-sampled directions, the For/Against rule, the no-assets route and severity-ranked review. A Sonnet low-effort run had read only the first 6,000 characters of the skill and missed them.

### Motion, words and colour

- New `inspect-motion.mjs` in both discipline skills: motion stack, CSS and Web Animations with timings and easings, transitions and `element.animate()` calls as they start, GSAP tweens and ScrollTriggers when exposed, scroll classification (scrubbed, triggered, pinned), a reduced-motion comparison, and a deterministic frame strip with a contact sheet.
- Writing patterns from Wikipedia's "Signs of AI writing" and GOV.UK's words to avoid, with a plain replacement for each; the audit counts twelve more chatbot phrases.
- The palette library of Sanzo Wada's combinations (see the colour guide).

### Existing design systems

- New `detect-design-system.mjs` in the core skill. It finds component libraries, token sources (DTCG, Style Dictionary, Tokens Studio), Tailwind themes, theme objects, custom-property systems, design-system docs, Storybook, and stylesheets that are generated, vendored or owned in CODEOWNERS. Its verdict is established, partial or none. It is read-only and makes no network calls.
- New system-bound mode (core invariant U9, discipline invariant I12, [existing-design-system.md](.agents/skills/unparalleled/references/existing-design-system.md)). An established system's tokens, type scale, spacing, components and do-not-edit files are locked. The ledger and design.md record inherited values with their sources, and no brand kit or new palette is made. Gaps go to `system-proposals.md` for the system's owners. `audit`, `polish` and `upgrade` run the detector first; `upgrade` asks whether it may change the system.
- New installer options `--manual-only` (writes `disable-model-invocation: true` into each installed SKILL.md and a manual-only routing note) and `--auto-invoke` to undo it. The choice is recorded and kept by reinstalls and `update`.

### Verifiable audit WebAssembly

- The audit build is reproducible. `packages/audit/rust-toolchain.toml` pins Rust 1.98.1, and the build script remaps absolute paths, so the binary no longer embeds the build machine's home folder. The SHA-256 is recorded next to the `.wasm`.
- New `npm run audit:verify` rebuilds and compares. The new GitHub Actions workflow `verify` runs it, plus the Node tests, skill validation and contrast checks, on every push and pull request. `npm test` checks the recorded checksum and that no build-machine paths are embedded.

### Repository and docs

- The website, its demo sites (with their Blender sources, 3D models and films) and the Color Engine research moved to a separate repository, [unparalleled-site](https://github.com/Phantom-Con-Artist/unparalleled-site), with their history. The `site:*` scripts and the `site` workspace are gone from this repository, and the token-conditioning research test moved with the research it tests.
- The intent model has one committed copy, in the core skill. Training writes there; the Python package copy is generated by `npm run intent:sync` (run by `color:setup` and `test:color`) and gitignored. This removes a duplicate 4.5 MB from the tree.
- README: "What you need, and what still works without it" (Node, browser tool, Python, Rust, Blender).
- The prompt hook no longer fires on everyday coding prompts that share a word with interface work ("the orders table", "settings.json", "console.log"). Weak words now need a design word beside them.
- Installation guide: what the prompt hook adds to a prompt, measured time and context cost, its keyword false positives, and how to remove it.

## 1.4.0 — 2026-11-15

### Commands and pipeline

- New core skill `unparalleled`, always installed beside the discipline skills: `/unparalleled upgrade | polish | audit | intent | brandkit | palette | copy | motion | brief | review`.
- New REASON state in both skills: a nine-step design reasoning ledger (intent, color, contrast, brightness, typography scale, rhythm, negative space, motion, voice) checked by `ledger-check.mjs`, then `brandkit.mjs` emits `brandkit.json` and `tokens.css`.
- The prompt architect contract applies five-pillar grounding (invariant, contrast pair, ontology, rubric, stance) and starts from the intent read. The Claude Code intake hook attaches the intent read.
- New references: motion engineering (Lenis, GSAP ScrollTrigger, SplitText, scroll-driven CSS, View Transitions, Barba/Taxi, Remotion), copy and positioning, a WCAG 2.2 checklist, and techniques measured from five award-level reference sites.

### Creative direction and craft

- **Reasoning-led direction.** The skill no longer prescribes what to build. direction.md records the page's job, the needs ranked in the model's own words, product facts, the default to beat, three directions (at least one bold) and a decisions table where every choice has a because. Openings, sections, palette structures and transitions became a library consulted after deciding; a house-style watch lists this skill's own recurring moves (giant wordmark footer, word-fill band, ghost numerals, ledgers) and allows at most two per page. Invariant U8: reason, then choose.
- **Floors** replace the ambition checklist: truth, user and brand choices win, accessibility (including display legibility), reduced motion, the primary action within reach, negative space (one focal point per view, three spacing levels about 3× apart, subtract clutter but never ambition), variety and pace (no two adjacent sections alike, a series varies, at least two changes of pace), colour range (two or three grounds from the assets), performance. Defaults such as the split hero, one ground colour or one repeated layout need a because specific to the product; the neutral review caps unargued defaults at 5.
- **The target: distinction with restraint.** A few bold decisions, each given room: an opening only this product could have, two or three grounds from its own colours, every section composed for its content, with one focal point per view, measured space and no decorative clutter. Two questions test every capture: would someone recognise the page from any one section, and what could be removed without losing meaning.
- **Research, words, set piece, shipping.** With web access the model studies 2–3 sites in the category (the real default) and 1–2 award-level sites elsewhere, recording techniques never identity. Every section answers a visitor question in full sentences from the facts. Capable models build one choreographed set piece. A ship list covers title, meta, favicon, social preview, structured data and focus states. Concrete product examples were removed from the method so they cannot be copied.
- **Performance with teeth.** Provided photographs are resized and converted (WebP or AVIF, srcset, lazy below the first view; a 2.25 MB PNG became 182 KB). `capture.mjs` reports `page-weight` when the first load exceeds 8 MB (references 0.1–5.4 MB; generated pages using raw photos 18–30 MB).
- **Bold, then polish.** The model chooses the boldest direction that serves the top needs and polishes until every part fits, never retreating to the default; bold means few strong decisions with room around them, not more elements.
- **Whitespace and layout first** in art-direction-polish.md: subtract before adding, statements get their own viewport, a text grid with an edge-to-edge media layer (carousels, galleries, marquees, full-bleed photographs), fewer and larger images. Motion starts from how the product's real things move and varies across families (reveal, scroll mechanics, pointer, feedback, ambient, transition). Interactions are chosen by need (action, wayfinding, understanding, delight).
- **Critique against the model's own needs**, starting each loop by subtracting, then a neutral review by a reviewer that did not build the page (seven criteria, three fixes). capture.mjs and audit findings are measurements to explain, not targets.

- The core skill acts as a creative director: write the default page a capable model would build, inventory product facts, derive a signature artefact, compose each section on a different blueprint, then run at least two critique loops on 1440/390 captures. `references/creative-direction.md` holds the method and an eleven-point ambition floor.
- Autonomous lean path for headless or review-waived runs: `direction.md` plus a one-line ledger, no design.html or contract paperwork; the effort goes into the page.
- `references/art-direction-polish.md`: the measured gap to five award-level sites (largest type 83–381 px vs 56–67 px, outlined boxes 0.06–0.9 vs 4.5–6.2 per 1000 px, 11–33 large visuals vs 0–2), layout and placement rules, asset systems (Remotion loops, generated SVG/canvas art, art-directed placeholder plates), six section-transition recipes and twelve micro-interactions.
- `capture.mjs` craft findings for public pages: `display-timid`, `boxed-ui`, `asset-poor`, `hero-visual-weak` (union of first-view visuals), `wireframe-placeholder`, `motion-sparse` (elements that move during a wheel-driven scroll pass, per 1000 px) and `diagram-labels-tiny` (SVG labels under 11 px on phones), calibrated so all five references pass. `--kind ui` (default in the UI skill) skips them.
- Category clichés: invariant U7 "the category is not the palette". The intent read reports `typical_palette` (the default to beat) and `cliche_warnings`; the audit's `color/category-cliche` flags a dominant palette that matches the category default (coffee cream, fintech navy and gold, AI purple). `brandkit.mjs` no longer derives colours from vibe words.
- Palette structure: eight of nine generated pages (three categories, with and without the skill) used off-white paper + near-black ink + one rust or ochre accent. The audit's `house-palette` flags it on any page (all three classes among the dominant colours; all five references pass), the intent read always warns about it, and creative-direction §7 has the palette structure be chosen before hues (coloured ground, true white with colour blocks, dark ground, two-ink print, material ground, data palette).
- Openings: every with-skill run opened with a split hero because the blueprint table listed it first. Creative direction now has an opening table (full-bleed scene, centred statement over objects, artefact as hero, type as image, editorial cover, three-part stage, pinned stage); `capture.mjs` reports `split-hero`. `direction.md` is required before code in autonomous runs.
- Audit: body text under 16 px on public pages is a major (`public-body-size`); a public page audited without captures cannot pass (`review/not-looked-at`).
- Measured on Gemini 4 Hydrogen with the same brief: round 1 matched the no-skill page's skeleton and palette; round 3 with this layer cleared every craft finding with a fact-sourced palette, a 120 px display line, a drawn route transition and a self-demonstrating order ticket.

### Intent model

- Reads free-form briefs into eleven design axes with the clauses that drove each, plus vocabulary terms, a typical palette (the default to beat), Google Fonts candidates and deterministic starting parameters. Handles intensifiers, diminishers and negation.
- Static embeddings (`minishlab/potion-base-8M`, PCA 128, int8) with heads trained on measured PAT palettes and project-authored anchors, distilled from `BAAI/bge-base-en-v1.5`. Node and Python runtimes match (parity fixtures). 4.5 MB, offline, no dependencies.
- Held-out results (run 20261115T132227): PAT color-axis Spearman 0.350 (TF-IDF baseline 0.271, teacher 0.395); held-out anchor MAE 0.153 (TF-IDF 0.200, neutral 0.215); palette matching distance 17.57 (shipped pat-ridge-1 17.73, mean palette 19.05); directional cases 56/67; modifier orderings 4/5; tokenizer parity 100%. Non-color labels are project hypotheses, not human ratings.
- Color Intelligence Layer 0.3.0a1: `generate(brief=...)` no longer fails on briefs without an exact vocabulary alias; it routes through the intent model and reports `route`. New MCP tool `interpret_brief`.

### Audit (Rust → WebAssembly)

- `packages/audit`: deterministic checks for contrast (WCAG 2.2 + APCA), type scale fit, line height, fluid display, spacing grid and rhythm, color literals and brand-kit conformance, CSS and JS motion safety (Lenis, GSAP, ScrollTrigger, Barba), static WCAG checks on HTML, copy clarity and negative space from screenshots. Calibrated against five reference sites; repeats collapse into one finding.

### Repository

- Imported the Color Engine project into `packages/color-intelligence` (research, scripts, PAT dataset, legacy training, tests); compiled caches untracked.
- Shared discipline-skill files have one source in `.agents/shared/` (`npm run skills:sync`, checked by `validate-all`).
- npm CLI: `intent`, `audit`, `brandkit`, `ledger`, `color`; package exports `./intent` and `./audit`. Architecture map in `docs/ARCHITECTURE.md`.

## 1.3.0 — 2026-11-03

### Fixed design flow

- Both skills now follow one fixed state machine: intake (prompt architect subagent) → product → design → design review → build → verify → human review → deliver. A "no" at any review returns to refinement.
- New artifacts replace the brand kit, prospective direction, surface brief and specimen viewer: `product.md` (product truth and vocabulary), `design.md` (the written design system in a fixed order) and `design.html` (its live rendering and representative design).
- Contract schema `/3` with gates `design`, `build` and `deliver` checks product.md vocabulary, every design.md section in order, the design-tokens block, Color Intelligence evidence, design approval at the current revision, and a passing built-product sync report. `/1` and `/2` records remain readable; `contract` and `execute` are accepted gate aliases.

### Design intelligence

- Added `references/intelligence/` to both skills: brand personality, color, typography, spatial and layout, negative space, visual assets, components, UX and information architecture, responsive, motion, accessibility and conversion. Each lists standards to fetch, allowed practice, banned practice, what to record and how to verify.
- Negative space is the governing discipline, with a measurable noise budget.
- Added `sources.md`: primary sources (WCAG 2.2, WAI-ARIA APG, CSS specifications, NN/g, professional design systems, Baymard, EAA/EN 301 549) each checked to load on 2026-11-03.
- Added a sloppy-prompt to high-performance-prompt worked example to the prompt research guidelines.

### Tools

- Vendored the Color Intelligence Layer (`packages/color-intelligence`, Apache-2.0) with `npm run color:setup`, `color:doctor` and `test:color`; setup registers its MCP server in `.mcp.json`.
- Added `check-design-sync.mjs`: compares a rendered page with design.md's tokens, fonts and noise budget.
- `capture.mjs` now reports a `noise` block (font sizes, text colors, radii, shadows, spacing values, first-view focal points, actions and ink coverage) and flags small targets and long measures.

### Removed (merged into the intelligence files or new artifacts)

- Website: `color-oklch-tokens`, `typography-fluid-scales`, `motion-choreography`, `design-measurements`, `professional-design-sources`, `design-brand-kit`, `vocabulary-generator`, `specimen-architectures`, `philosophy-manifesto`; templates `brand-kit`, `prospective-design`, `user-design-principle`, `design-specimens.html`.
- UI: `ui-tokens`, `keyboard-nav-a11y`, `form-engineering`, `component-states-contracts`, `design-measurements`, `professional-design-sources`, `design-brand-kit`, `philosophy-manifesto`, `app-screen-patterns`; templates `brand-kit`, `surface-brief`.
- Anti-slop invariants and generic tells no longer repeat discipline-specific bans.

## 1.2.0 — 2026-11-03

### Design workflow

- Added research-first prompt architect delegation, consequential clarification interviews and faithful executable handoffs to both independently installable skills.
- Added a binding, vocabulary-led Design/Brand Kit covering philosophy, typography, semantic color, component geometry, spacing, illustration/assets, UX states and production pipelines.
- Added nested inner Playwright inspection/repair and outer human review for brand kits, consequential choices, live specimens and progressive development milestones.
- Added current-revision review records, milestone dependencies, feedback history and scoped waivers to contract schema `/2`; retained legacy `/1` reading with a diagnostic note.
- Replaced blanket anti-pill instructions with dynamic product/task/brand-derived geometry. Pills, rounded forms and square edges remain available.

### Measurement and guidance

- Added project-specific palette diagnostics for luminance range, saturation, hue dispersion and separation, with independent contrast acceptance.
- Added primary-source design research and explicit limits for harmony models, typography ratios, spacing, scanning patterns, motion and performance heuristics.
- Expanded rendered review guidance for zoom, device scale, alpha edges, foreground/background states and actual media frames.

### Documentation and release maintenance

- Rebuilt the README with an original SVG mark, version badges, workflow diagram, Studio screenshot and focused navigation.
- Added separate Unparalleled and Studio manuals, including brand review, progressive work, page picking, Vite, MCP, references, guarded patches and recovery.
- Standardized download commands on the GitHub repository, including CLI help and recovery messages.
- Documented existing Studio capabilities accurately, including MCP and atomic multi-file patches; removed obsolete claims that they were unavailable.
- Set package and bundled Studio component versions to 1.2.0 and synchronized release metadata.
- Removed unused legacy layout fragments and retired catalog stubs. Preserved the runnable scaffold and Studio examples.
- Excluded local Impeccable state, handoff notes and generated review artifacts from tracking/package output.

### Fixes

- Fixed direct Studio, agent and MCP executables silently exiting when launched through npm global symlinks.

### Verification

- Added behavioral coverage for palette diagnostics and prompt/kit/progressive review gates.
- Kept skill structure/link checks and reference contrast fixtures separate from actual product design/accessibility verification.

## Earlier history

See the [commit history](https://github.com/Phantom-Con-Artist/unparalleled-skillset/commits/main/) for earlier installer, skill, Studio and showcase changes. Earlier work was not retroactively assigned release dates or fabricated version entries.
