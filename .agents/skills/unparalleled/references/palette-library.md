# Palette library: tested partners for the product's own colours

The library holds Sanzo Wada's *A Dictionary of Color Combinations*: 159 named colours and the 348 combinations of two, three and four that he published in 1933–34, as printed swatches converted to screen values. It also holds 949 common colour names from the xkcd survey, and a way to describe any colour in plain words. Sources and licences: [engine/palettes/SOURCES.md](../engine/palettes/SOURCES.md).

The library does not choose a palette. It tells you which colours a careful colourist put beside the colour you already have for a reason, and it measures what happens when those colours become a screen.

## When to open it

Once the colour step of the [design reasoning ledger](design-reasoning.md) has a **source pigment**: a colour that comes from the product, such as its logo, its material, its photographs, its place or its packaging. Then:

- **To find partners for that pigment.** Wada's combinations that include a colour close to it are pairings someone tested by eye, in print, before any of today's defaults existed. That is a better starting point than a generator's rule.
- **To name colours precisely.** "Sudan Brown and Ivory Buff", or "a deep reddish brown", tells the reader of design.md more than "a warm accent".
- **When the product has no colour facts at all** (a new name, no assets), browse by measured properties that serve the ranked needs. Record why those properties serve them.

Open it later than the product's own colours, never instead of them. A Wada combination picked because it is beautiful is still a palette with no because. Wada's muted, printed look is itself a recognisable style; if every build reaches for it, it becomes the next house palette.

## The method

1. **Start from the pigment.** `node $U/scripts/palette-library.mjs for <hex>` (`$U` is the unparalleled skill folder) lists the closest dictionary colours (OKLab distance, ΔE) and every combination that contains them. Partners are the other colours in those combinations. Nothing is returned when nothing is close; then the dictionary has no partner list for this pigment, and you build from the product.
2. **Choose by the needs, not by taste.** Read the measurements beside each combination: light or dark, muted or vivid, warm or cool, how the hues relate, and the best text pair. A page that must feel calm at reading distance needs a wide lightness range and one quiet ground. A page that must be found in a busy feed needs one vivid colour with room around it. Write the because.
3. **Adapt it to roles.** `node $U/scripts/palette-library.mjs adapt <number> --theme light|dark` maps the colours onto a ground, text, an accent, the text on the accent and support fills, and measures every pair. When the combination lacks a colour light or dark enough to read on, it derives one from the combination's own hues and labels it **derived**. When the accent is too faint for controls, it adds an `accent-ui` at the same hue.
4. **Certify and extend.** Put the roles through the Color Intelligence Layer (`analyze_palette` with every real pairing as usages) or the discipline skill's `scripts/check-contrast.mjs --pairs <file>`, add status, focus and selection colours, then judge it in captures.
5. **Record it.** In design.md and the ledger: "Wada combination 214 (Ivory Buff, Sudan Brown, Violet), adapted: ground from Ivory Buff, text from Violet, because <need or fact>". Credit Wada and the dictionary on any page that publishes the palette's origin.

## Turning a printed combination into a screen palette

- **Proportion decides the result.** Wada shows colours side by side in equal blocks; a page never does. Start from one dominant ground (about 60–70% of a view), support fills (20–30%) and a sharp accent (5–10%), then adjust from captures. One dominant colour with a sharp accent reads stronger than colours spread evenly.
- **Print is not light.** These values come from printed CMYK. On a screen they can look flatter or brighter than the book. Judge them in captures on the real page, and keep every adjustment's hue so the relationship survives.
- **Text needs contrast the book never needed.** Two colours that sing together in print can sit at 1.1:1. Keep such pairs for areas, illustration and borders that carry no meaning, and take text from the pair the adapt step measured at 4.5:1 or more.
- **Use one combination per page.** Mixing two combinations brings back the evenly spread palette the method avoids.

## Keeping it varied

- `browse` returns combinations in a seeded order. Record the seed and the combination you used in direction.md. On the next build of a similar brief, pass `--exclude` with the numbers you used before.
- Measure your own outputs: if two consecutive builds ended on Wada's muted, printed look, the third starts from a different palette structure ([creative direction, palette structures](creative-direction.md#palette-structures)).

## Commands

| Command | What it answers |
| --- | --- |
| `for <hex> [--size 2\|3\|4]` | Which combinations contain a colour close to this pigment, and what its partners are |
| `near <hex>` | The closest dictionary colours and their combination numbers |
| `show <number>` | One combination with its measurements |
| `name <hex>` | A plain-language description and the closest common names |
| `adapt <number\|hex,hex,...> --theme light\|dark [--css]` | Roles, derived colours, every measured pair, starting proportions and CSS |
| `browse [--size] [--theme] [--vividness] [--temperature] [--exclude] [--seed]` | Combinations filtered by measurement, in a seeded order |

Add `--json` to any command for the raw result. Everything the script prints is measurement; it never scores a combination's beauty.
