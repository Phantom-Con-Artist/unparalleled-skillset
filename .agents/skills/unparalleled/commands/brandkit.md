# /unparalleled brandkit "<brief>"

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

1. If no `prompt-handoff.md` exists, run [brief](brief.md) first.
2. `node $U/scripts/intent.mjs "<brief>" --json --out evidence/intent.json`
3. Write `design-reasoning.md` through all nine steps ([ledger](../references/design-reasoning.md)). Generate color through the Color Intelligence Layer (MCP `generate_palette` with `color_engine_request`, or the CLI), save the JSON as `color/generate.json`, and extend the full role set with `analyze_palette` usages.
4. `node $U/scripts/brandkit.mjs "<brief>" --name "<product>" --ledger design-reasoning.md --colors color/generate.json --fonts "<Display>,<Body>" --set <key=value>... --out-dir brand`
   Each `--set` repeats a ledger decision that differs from the engine default (for example `--set typography.ratio=1.333`).
5. Build a one-page specimen (`brand/specimen.html`) using only `brand/tokens.css`. It shows the type scale at every step, the color roles with their measured pairs, spacing and rhythm, a motion sample with its reduced version, the name, headline, value statement and CTA.
6. `node $U/scripts/audit.mjs --css brand/tokens.css --html brand/specimen.html --expect brand/brandkit.json`
7. Present it with [review](review.md). The kit is approved only by the human's words.
