# /unparalleled polish <path>

Raise the craft of an existing page without changing its identity. Colors, type families, layout structure and voice stay. Rhythm, scale consistency, contrast, motion safety, accessibility and copy clarity improve. Polish skips direction review, because the identity is inherited. A change that would alter identity stops and asks.

## Steps

1. **Measure.** `node scripts/audit.mjs <path> --capture <round> --out evidence/polish-before.json`, then open the captures.
2. **Infer the system already there.** Read `dimensions.typography.best_fit` (ratio and base), `dimensions.spacing.detected_base_px` and the existing color tokens. Polish snaps the page onto the system it almost has; it does not impose a new one. Write the inferred system as a short `brandkit.json` with `audit_expect` set to those values.
3. **Fix in this order** (highest leverage first):
   1. Blockers: contrast, accessible names, focus visibility, zoom lock, form labels.
   2. Type: collapse near-duplicate sizes onto the inferred scale, turn display sizes into `clamp()`, set body line height to 1.45–1.7 and display line height to 0.9–1.2, and lift text under 12px.
   3. Rhythm: snap spacing to the base grid, then make sure section gaps are at least 4× component gaps.
   4. Color discipline: move raw literals into tokens, and tint pure #000/#fff unless a reason is recorded.
   5. Motion: name the transitioned properties, use transform/opacity only, and add the reduced-motion branch for CSS and JS. Wire Lenis to ScrollTrigger if both are present.
   6. Copy: replace buzzwords with the facts behind them, rename vague CTAs, add a value statement, and fix title and meta description ([copy](../references/copy-positioning.md)).
   7. Craft ([art direction and polish](../references/art-direction-polish.md)), for public pages, inside the existing identity: subtract what does not pay rent, restore one focal point per view and three clear spacing levels, put text on a grid and let media break out where it helps, art-direct weak media, and give motion the product's own signature with some variety. Use capture.mjs findings as measurements to explain, not targets.
4. **Re-measure** with `--expect brandkit.json` and compare the counts with the "before" report. Open the "after" captures side by side with the "before" ones. Any visual regression means revert that change.

## Done means

No blockers. Majors are fixed or explained. Capture findings are explained against the page's needs. The identity is visibly the same, which you confirm by comparing captures, not from the audit alone.
