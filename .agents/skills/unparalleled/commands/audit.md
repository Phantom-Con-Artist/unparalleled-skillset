# /unparalleled audit <path>

Report only. Change nothing.

1. Capture with the discipline skill's `scripts/capture.mjs` if a browser is available. Otherwise say the rendered half is unverified.
2. `node scripts/audit.mjs <path> [--capture <round>] [--expect brandkit.json] --json --out evidence/audit.json`
3. Open the screenshots. Do a keyboard pass (Tab through the page, check that focus is visible and in order) and a reduced-motion pass.
4. Report in plain words with [client-report](../../unparalleled-ui/templates/client-report.template.md) structure. Give the verdict and counts, the three findings that matter most for the visitor (not the most numerous), what the audit cannot see, and suggested next command (`polish` or `upgrade`).

Never present a score as a quality grade. Scores are arithmetic over findings.
