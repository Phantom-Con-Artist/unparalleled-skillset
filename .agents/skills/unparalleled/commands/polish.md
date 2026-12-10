# /unparalleled polish <path>

Raise the craft of an existing page without changing its identity. Colors, type families, layout structure and voice stay. Rhythm, scale consistency, contrast, motion safety, accessibility and copy clarity improve. Polish skips direction review, because the identity is inherited. A change that would alter identity stops and asks ([think before you design](../references/think-before-you-design.md): in polish, identity decisions are keep).

Polish is measured work. Editing before step 1 has produced captures you have opened is not polish; it is guessing.

**Paths.** Run every command from the project root. `$U` is this skill's folder and `$D` is the discipline skill's folder, wherever your agent installed them: for example `.agents/skills/unparalleled` and `.agents/skills/unparalleled-website` (use `unparalleled-ui` for application screens), or the same names under `.claude/skills/`.

## Steps

1. **Measure (required, before any edit).**
   1. Build the page and serve it (the project's own preview command, or any static server on its build output).
   2. Capture it: `node $D/scripts/capture.mjs --url <url> --out evidence/polish --round 1`. Add `--install` once if no browser is available.
   3. Audit it with those captures: `node $U/scripts/audit.mjs --css '<src>/**/*.css' --html '<built html>' --scripts '<src>/**/*.{js,ts,tsx,jsx}' --capture evidence/polish/round-1 --json --out evidence/polish/before.json`.
   4. Open the desktop and phone captures and write three lines: what the first view is about, what looks unfinished, what does not pay rent.
2. **Infer the system already there.** First run `node $U/scripts/detect-design-system.mjs <root>`. If it reports an established system, that system is the target: take `audit_expect` from its tokens and type scale, never edit the files it lists under "Do not edit", and send any token or component change to `system-proposals.md` ([existing design system](../references/existing-design-system.md)). Otherwise read `dimensions.typography.best_fit` (ratio and base), `dimensions.spacing.detected_base_px` and the existing color tokens. Polish snaps the page onto the system it almost has; it does not impose a new one. Write the inferred system as a short `brandkit.json` with `audit_expect` set to those values.
3. **Fix in this order** (highest leverage first):
   1. Blockers: contrast, accessible names, focus visibility, zoom lock, form labels.
   2. Type: collapse near-duplicate sizes onto the inferred scale, turn display sizes into `clamp()`, set body line height to 1.45–1.7 and display line height to 0.9–1.2, and lift text under 12px.
   3. Rhythm: snap spacing to the base grid, then make sure section gaps are at least 4× component gaps.
   4. Color discipline: move raw literals into tokens, and tint pure #000/#fff unless a reason is recorded.
   5. Motion: name the transitioned properties, use transform/opacity only, and add the reduced-motion branch for CSS and JS. Wire Lenis to ScrollTrigger if both are present.
   6. Copy: replace buzzwords with the facts behind them, rename vague CTAs, add a value statement, and fix title and meta description ([copy](../references/copy-positioning.md)).
   7. Craft ([art direction and polish](../references/art-direction-polish.md)), for public pages, inside the existing identity: subtract what does not pay rent, restore one focal point per view and three clear spacing levels, put text on a grid and let media break out where it helps, art-direct weak media (the project's own unused assets first), and give motion the product's own signature with some variety. Use capture findings as measurements to explain, not targets.
4. **Re-measure.** Rebuild, capture with `--round 2`, audit with `--capture evidence/polish/round-2 --expect brandkit.json --out evidence/polish/after.json`, and compare the counts with `before.json`. Open the round-1 and round-2 captures side by side. Any visual regression means revert that change.

## Done means

- `evidence/polish/before.json` and `evidence/polish/after.json` exist, from captures you opened.
- No blockers. Majors are fixed or explained. Capture findings are explained against the page's needs.
- The identity is visibly the same, which you confirm by comparing captures, not from the audit alone.
- Your final message lists the finding counts before and after and the capture paths you compared.

If the browser or a script cannot run, say so in the final message, name the step that could not be measured, and do not describe the polish as measured.
