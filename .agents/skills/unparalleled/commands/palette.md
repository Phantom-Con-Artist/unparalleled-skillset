# /unparalleled palette "<vibe>"

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

1. `node $U/scripts/intent.mjs "<vibe>" --json`, then read `color_engine_request`, the color axes and `excluded_terms`.
   If the product supplies a colour (logo, material, photograph), run `node $U/scripts/palette-library.mjs for <hex>` for the combinations Sanzo Wada built around a colour close to it, and `adapt <number>` to map one onto roles ([palette library](../references/palette-library.md)).
2. Generate with the Color Intelligence Layer (MCP `generate_palette`, or `color-intelligence generate "<vibe>" --tokens '<json>' --theme <theme> --level <AA|AAA>`). The engine reads free-form briefs through the intent model when no exact vocabulary term matches, and reports the `route` it took.
3. Read `status`, `changes`, `unresolved` and `certificate.audits`. Extend to the full role set and check every real pair with `analyze_palette`.
4. Present roles as **source → role → reason**, with measured pairs. Never call the similarity score a match percentage.
