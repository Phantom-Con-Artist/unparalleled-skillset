# /unparalleled audit <path>

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

Report only. Change nothing.

1. Capture with `node $D/scripts/capture.mjs --url <url> --out evidence --round 1` if a browser is available. Otherwise say the rendered half is unverified.
2. `node $U/scripts/audit.mjs --css '<src>/**/*.css' --html '<built html>' --scripts '<src>/**/*.{js,ts,tsx,jsx}' [--capture evidence/<round>] [--expect brandkit.json] --json --out evidence/audit.json`
3. Open the screenshots. Do a keyboard pass (Tab through the page, check that focus is visible and in order) and a reduced-motion pass.
4. Report in plain words with [client-report](../../unparalleled-ui/templates/client-report.template.md) structure. Give the verdict and counts, the three findings that matter most for the visitor (not the most numerous), what the audit cannot see, and suggested next command (`polish` or `upgrade`).

Never present a score as a quality grade. Scores are arithmetic over findings.
