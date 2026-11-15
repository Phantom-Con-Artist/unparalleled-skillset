# Design reasoning ledger

The main agent reasons through these steps **in order**, before any brand kit, design.md or code. Each step starts from a measured or computed value, makes one decision, and names the fact that justifies it. Later steps read earlier decisions; a change upstream re-opens everything below it.

Write the ledger to `design-reasoning.md` beside product.md. Check it with `node scripts/ledger-check.mjs design-reasoning.md`.

## Format (every step)

```markdown
## 3. Contrast
Engine: contrast axis 0.81 (stark), driven by "ultra professional"; level AA
Decision: AA everywhere, AAA (7:1) for body text on canvas
Because: product.md — claims adjusters read policy text for hours on older office monitors
Check: audit contrast pairs body/canvas ≥ 7:1; capture at 1440 and 390
```

`Engine` is what the intent model, the Color Intelligence Layer or the audit reported. `Decision` is a value or rule, never an adjective. `Because` cites product.md, the user's words (quoted), a brand asset or a standard. "It looks premium" is not a reason. `Check` is how the decision will be verified.

## The steps

1. **Intent.** Run `node scripts/intent.mjs "<raw brief>" --json`. Record the axes that moved (with their driving clauses), the vocabulary terms, excluded terms and anything the model could not read. Decide which readings you accept. Reject a reading when a product fact contradicts it, and say so.
2. **Color.** From color axes (lightness, chroma, temperature, hue spread), locked brand colors and material sources, decide the canvas, the number of chromatic roles and the accent's job. Generate through the Color Intelligence Layer with `color_engine_request` from step 1 (adjusted by your decisions). Record the certificate status, `changes` and `unresolved`.
3. **Contrast.** Choose the level (AA or AAA) per text role and the contrast intent (soft, moderate, stark). Soft intent never lowers a text pair below its WCAG floor; it moves the decorative and surface layers closer instead.
4. **Brightness and depth.** Canvas and surface lightness steps in OKLCH (for example 0.14 → 0.18 → 0.22 for dark; 0.97 → 0.94 → 0.90 for light), how elevation reads (lighter surfaces in dark themes, rules or tone shifts in light), and the brightest element in a view (it must be the focal point).
5. **Typography scale.** The ratio, base size, display clamp(), line heights, tracking and measure, starting from `parameters.typography`. Choose the families from `fonts` candidates or the brand. Record the role of each size (no size without a role). Dense apps may use 1.125–1.2; editorial and expressive pages 1.25–1.5+.
6. **Rhythm.** The spacing base and scale from `parameters.spacing`: component gaps, group gaps, section gaps. State the ratio between section and component spacing (at least 4:1 on public pages) and the vertical rhythm rule for headings (space above ≥ 2× space below).
7. **Negative space.** The first-view ink-coverage band, the single focal point, what is deliberately left out, and where density is allowed to rise (tables, specs). Every element pays rent: list any element you removed and why.
8. **Motion.** The profile (still, composed, lively, kinetic), duration and easing, which choreography patterns from [motion engineering](motion-engineering.md) apply, whether inertia scroll and page transitions are used, and the full reduced-motion behavior.
9. **Voice and words.** Product name treatment, the one-sentence value statement, headline, primary CTA wording, reading-level target, words banned for this product ([copy and positioning](copy-positioning.md)).

## Rules

- Never skip a step. A step that does not apply says why in `Decision` ("No motion beyond state changes: this is an internal admin tool used 6 hours a day").
- The engine value and the decision may differ. When they do, `Because` must say what the engine could not know.
- Keep numbers numeric. "Generous whitespace" is not a decision; "section gap 128px at desktop, 72px at 390px" is.
- Copy the final decisions into `brandkit.json` with `node scripts/brandkit.mjs --ledger design-reasoning.md`. The audit then checks the build against them (`--expect brandkit.json`).
