# Creative direction: reason from the brief

Capable models converge on one competent, forgettable page for every brief. Two things were measured while
building this skill:

- **Prescriptions converge too.** When this file listed a split hero first, every run opened with a split hero.
  When it listed polish recipes, every page ended with the same giant wordmark footer and word-fill band. When it
  set a palette threshold, the model renamed cream "limestone" and passed while looking the same.
- **Reasoning diverges.** When a run had to derive choices from the brief, it sampled colours from the client's
  own logo and products, chose a palette structure from what the photographs actually showed, and kept the
  client's brand on purpose with a recorded reason. No rule asked for any of that.

So this skill does not tell you what to build. It gives you a way to decide, a set of floors you may not go
below, and a library to consult once you know what you need. Your decisions must trace to the brief.

## The target: distinction with restraint

Two earlier builds of the same brief each got half of it right. One was **distinct**: an opening only that
product could have, at full scale; two or three grounds drawn from the product's own materials, changing as
you scrolled; every section composed for its content, so scrolling felt like turning the pages of a well-made
book. It was also busy. The other was **restrained**: one focal point per view, generous measured space, no
decorative clutter. It was also safe: a split hero, one ground colour, the same layout repeated. Aim for both
at once:

| Distinction (keep) | Restraint (keep) |
| --- | --- |
| An opening only this product could have, at a scale that owns the viewport | One focal point per view; nothing competes with it |
| Two or three grounds from the product's own colours, changing with the content | Generous, measured space with three clear levels |
| Each section composed for what it holds; a series varies as it repeats | Few elements per section; no decorative labels, chips, duplicates or extra captions |
| One signature element, and type with a voice that dominates once per view | Motion that settles quickly and appears where it means something |
| Media that breaks out of the grid, edge to edge where it helps | Small text rare; a quiet navigation; the primary action always within reach |

In one line: **a few bold decisions, each given room.** Two questions test it in every capture:

- *Distinction:* would someone recognise this page from a screenshot of any one section?
- *Restraint:* is there anything in this view I could remove without losing meaning?

## The method (write it in direction.md before any code)

### 1. The job

In five short lines: what this page must achieve, for whom, the one action that matters most (if any), what a
visitor must know and feel within five seconds, and what is fixed (brand, assets, stack, explicit user choices;
fixed things win).

### 2. Needs, ranked

List 5–8 needs in your own words, most important first. Each comes from the brief, the assets or the facts, not
from this file. Cover at least: the **action** (what must be easy to do, and where), **understanding** (what must
be clear), **trust** (what proves it is real) and **feeling** (what it should be like to be here). Write each
need as "<who> needs to <do or know> <what>, <where on the page>". Two products in the same category can rank
the same needs differently; the ranking is what makes the page yours.

### 3. Facts

8–12 facts that would be false for a competitor: places, numbers, objects, routines, materials, people,
constraints, and what the provided assets actually show. Design material comes from here.

Then list what a visitor must **learn** to act: the questions they arrive with, in their words. Every section
answers one of them in full sentences that use the relevant facts: what it is, how it is made or works, why it
matters, what it costs or takes. A name followed by a list of components is a label, not an answer. Never
invent facts to fill space; if the facts run out, the section is shorter.

### 4. Research, then the default to beat

**When you can browse the web** (a browser, fetch or search tool), spend about ten minutes before deciding:

- Open 2–3 live sites in this product's own category. Write what they share: that shared page is the real
  default to beat, more reliable than your own guess.
- Open 1–2 award-level sites from a different category (a gallery such as Awwwards, Godly, Land-book or
  One Page Love helps). Note techniques that could serve your top needs: how they open, pace sections, use
  space, set type, move.
- Record findings in direction.md as techniques, never identity: "opens with the product working at full width,
  the headline as its caption", not "looks like <site>". Copy no layout, copy, palette or asset.
- Where to look, how to measure a reference's type, space and motion (`capture.mjs`, `inspect-motion.mjs`) and how
  to write a technique card: [reference techniques](reference-techniques.md#finding-and-studying-references).
- **Close the references before you design.** Designers copy features of examples they have seen, even when told
  not to (Jansson and Smith, 1991). Look at three or more from different categories, write what you learned as
  technique cards in words, and build from the cards, never with a reference open beside the page.

Without web access, skip the research and use the library below.

Then write five lines describing the page a capable model would build for this brief: skeleton, palette
structure, type, motion, voice. Include this skill's own habits (see the library's house-style list). You will
compare captures against it.

### 5. Directions sampled from the tail

Write **five** directions for the top three needs. For each: one sentence of idea, how it serves needs 1–3, and a
probability: how likely a capable model given this brief would be to produce it (0–1; your honest estimate). The
step-4 default goes first, at its real probability. Keep the directions you rate **below 0.10** that still serve
the top three needs and the floors; if none does, write five more from the unlikely end. Asking a model for a
spread of options with their probabilities, then sampling the tail, roughly doubles the diversity of what it
makes without costing quality (Zhang et al., Verbalized Sampling, 2025). A tail direction is bold by
construction: an unexpected opening, a palette structure the category never uses, type at a scale that
dominates, the product's real object as the interface, a motion idea only this product could have.

Choose the **boldest direction that still serves the top needs and the floors**. Do not play safe: a safe page
is the default, and the default is what this skill exists to beat. Restraint, calm and focus are qualities of a
bold page, not reasons to fall back to a split hero, one ground colour or one repeated layout. Then polish it
until everything fits: every section, spacing level, colour and motion serves the bold idea. When something
does not fit, refine it toward the idea; never fix it by retreating to the default.

Bold is not busy. A bold page makes a few strong decisions at full commitment and leaves generous space around
them; clutter is a lack of decisions. (The human picks the direction in guided mode.)

**Build the risky decision first.** The decision the chosen direction depends on most (the unusual opening, the
scale, the palette structure) goes into the first build pass at full commitment, and the first capture judges
it before anything else depends on it. When it breaks a floor, refine it toward the idea: a larger crop, another
scale, a scrim. After two refinements that still fail, move to the next tail direction, never back to the
default.

### 6. Decisions: think before you design

Size every decision first ([think before you design](think-before-you-design.md)). The **identity** rows below
(opening, palette structure, type voice, signature element, primary action placement, and any row a brand or user
choice touches) get the full block: options including the default, For, Against as a pre-mortem, weigh, decide or
ask. Every other row gets one line with its because.

| Decision | Choice | Because (need # or fact) |
| --- | --- | --- |
| Negative space: the one focal point per view, the three spacing levels, what each section leaves out | | |
| Layout layers: what sits on the text grid, which media break out edge to edge | | |
| Opening (first viewport) | | |
| Palette structure, ground, accent | | |
| Type voice and scale | | |
| Section sequence (each section → the need it serves) | | |
| Signature element (what only this product could have) | | |
| Assets: supplied, real, licensed or generated, what each shows, how large, where; with none, how type and colour carry the page | | |
| Motion signature ("this page moves like …", from how the product's real things move) and the families used | | |
| Interaction (each answers a need: action, wayfinding, understanding, delight) | | |
| Set piece: one choreographed moment (pinned or scrubbed) built from the signature element | | |
| Words: the questions each section answers, and the facts it uses | | |
| Primary action placement | | |

A choice with no because is a habit. Remove it or find the reason. When one of the four ask triggers is true (two
top needs conflict with no fact to settle it, a missing fact would change an identity decision, the user's words
point two ways, or the decision is hard to undo and rests on an assumption), ask; without anyone to ask, choose
what is easiest to undo and record the assumption.

## The floors (fixed; never traded for style)

1. **Truth.** No invented facts, products, prices, awards, reviews or numbers. Use the assets you were given. A
   drawing is not a stand-in for a missing photograph: with no assets, use real material, licensed or generated
   imagery, or type and colour, and never hand-drawn SVG people, objects, scenes or devices
   ([asset direction](../../unparalleled-website/references/asset-direction.md#when-no-assets-are-supplied)).
2. **The user's and the brand's choices win.** A palette or type given in the brief or a brand document is used;
   record it as deliberate even when the audit flags it as a default.
3. **Accessibility.** WCAG 2.2 AA; body text at 16 px or more on public pages; display type legible (stroke
   weight that holds at its size, real contrast, a solid or scrimmed backing when set over photographs);
   keyboard and screen-reader paths work; targets at least 24 px.
4. **Reduced motion.** Every animation path has a complete static state; nothing is hidden until scroll when
   motion is off, or when scripts fail.
5. **The primary action.** If the page exists to get a booking, purchase, sign-up or install, that action is
   usable within the first screen or one scroll, and reachable from anywhere on the page.
6. **Defaults need reasons, and the reasons must be specific.** The category palette, the house palette (paper +
   ink + one warm accent), the split hero, one ground colour for the whole page and one layout repeated for a
   series are defaults. Each is allowed only with a because that is true of this product and no other ("it is
   clean" or "it keeps focus" is not specific). The neutral review scores an unargued default down.
7. **Negative space.** One focal point per view; three spacing levels (inside groups, between groups, between
   sections) each about 3× apart. Remove clutter: duplicate images, extra captions, chips and tags, decorative
   labels, second buttons that do the same thing. Subtracting never removes boldness, scale, colour range or
   compositional variety; a calm page can still be bold.
8. **Variety and pace.** No two adjacent sections share a composition. A series (products, plans, steps) may
   repeat its structure only when each instance changes something visible: scale, crop, alignment, ground or the
   media's relation to the grid. The page changes pace at least twice (a different ground colour, a full-bleed
   moment, a pinned or horizontal sequence, a statement given its own viewport).
9. **Colour range.** Take two or three grounds from the assets and facts (the colours the photographs, products,
   materials or places actually contain), not one ground for the whole page. A single ground needs the specific
   because of floor 6.
10. **Performance.** First load under about 3 MB (`capture.mjs` reports `page-weight` above 8 MB). Never ship
   provided photographs raw: resize each to about twice its largest display width, convert to WebP or AVIF
   (keep alpha for cut-outs), serve `srcset` sizes, give the first-view image `fetchpriority="high"` and
   lazy-load everything below it ([art direction and polish](art-direction-polish.md), preparing assets). Motion
   on transform and opacity; loops paused off screen.

## Before you finish

A page is not done until it ships like a real site:

- `<title>`, meta description, `lang`, a favicon (from the logo if one is provided).
- A social preview: `og:title`, `og:description`, `og:image` (1200×630, cut from the best provided image).
- Structured data that matches the product type (JSON-LD), using only facts you were given.
- Visible `:focus-visible` states on every control; a skip link; no console errors.
- The neutral review's three fixes done, and a final capture looked at.

## The library (consult after step 6, never before)

Every entry is an option. Using one needs a because from your needs or facts. Entries you have just read are the
ones you will copy; that is why the library comes after your own decisions.

### House-style watch

This skill's past outputs repeat these moves. Each is good once; together they are a new template. Use at most
two per page, only with a because, and never the same pair you used for the previous build of this brief:
giant wordmark footer · word-by-word fill statement band · ghosted oversized section numerals · a "ledger"
section · dashed route or path lines between sections · ticket or label configurators · inset dark panel that
opens to full bleed.

### Openings

| Opening | How it is built | Serves |
| --- | --- | --- |
| Full-bleed photograph or scene | The strongest image fills the viewport; type sits in a calm area or on a scrim | Desire, place, atmosphere |
| Centred statement over objects | Large centred line; a row or arc of products around it | Several products or tools |
| Artefact as hero | The product working, at full scale | "Show me it works" needs |
| Action-first | The booking, search or install control is the hero, framed by one image or line | Transactional needs |
| Type as image | One word or figure very large, cropped by the viewport | A name or number the page hinges on |
| Editorial cover | Masthead title, an off-grid image, an issue line of facts | Story-led brands |
| Pinned stage | The first view transforms as the visitor scrolls | A process or transformation |
| Split (text beside image) | The default; needs a because | When the image and the claim must be read together |

### Sections

| Blueprint | Serves |
| --- | --- |
| Asymmetric split | A claim paired with one piece of evidence |
| Editorial column with marginalia | Story, people, process |
| Full-bleed band | A change of pace, one statement |
| Index or numbered list with rules | Comparable items without cards |
| Pinned or stepped sequence | A real process of 3–6 steps |
| Gallery or collage | Several real photographs that tell one story |
| Map or diagram | Geography, routes, systems |
| Specimen, label or ticket | Something shaped like the product's real object |
| Practical block (hours, fees, access, FAQ) | Trust and logistics, plainly |

### Palette structures

Measured across nine generated pages in three categories, eight used warm off-white paper, near-black ink and one
rust or ochre accent. Changing the accent does not escape it. Decide the structure first: coloured ground · true
white with full-colour blocks · dark ground lit by the product · two-ink print · the product's material as
ground · a data palette. Pure white is often right; tint only when the tint is a fact. The audit reports
`house-palette`; the intent read always warns about it. Once the structure and the product's pigment are known,
the [palette library](palette-library.md) lists the partners Sanzo Wada chose for a colour close to that pigment.

### Category clichés

| Category | Cliché palette | Look elsewhere |
| --- | --- | --- |
| Coffee, bakery, café | cream, espresso brown, terracotta | the colours in this business's own place, vessels and packaging |
| Wellness, spa, skincare | sage, sand, blush | the actual ingredients and materials |
| Eco, sustainability | leaf green, kraft | the material's real colour |
| Finance, fintech | navy, gold, money green | the customers' world, the product's own data |
| AI, developer tools | purple-blue gradient, neon cyan on slate | the product's own interface and data |
| Luxury | black and gold | the craft material itself |
| Kids, education | primary red, yellow, blue | the subject's world |
| Health, medical | clinical blue and white | the patient's environment, calm and warm |
| Food delivery | red and yellow | the cuisine's ingredients and the city |

A brand that already owns one of these keeps it (floor 2).

### Craft

Scale, open composition, asset systems, section transitions and interaction patterns, with what the reference
sites measured: [art direction and polish](art-direction-polish.md).

## The critique loop

After each build pass, capture at 1440 and 390 (`capture.mjs`) and look at the images. **Judge only what the
captures and measurements show**, never your memory of the code: without outside feedback, models rarely improve
their own work and sometimes make it worse (Huang et al., 2024). Judge against **your own needs list**, top three
first:

```text
Removed this loop: <what was taken out, and why it was not paying rent>
Need 1 <name>: served? <yes/partly/no> — evidence in the capture → fix
Need 2 …
Need 3 …
Distinction: which section could belong to any other site? → recompose it from the product
Restraint: what in each view could go without losing meaning? → remove it
Default or house style: what still looks like step 4 or the house-style list → change
Variety and colour: adjacent sections that share a composition, a series repeated unchanged, one ground everywhere → change
Floor: any floor broken → fix
```

`capture.mjs` and `audit.mjs` report measurements (scale, density, assets, motion, contrast, palette defaults).
They describe the page; they are not the goal. Keep a flagged choice when a need or the brand explains it, and
write the because.

Start every loop by subtracting (art-direction-polish.md §1), then **rank before you fix**: give each finding a
severity (4 a floor broken, 3 a top need not served, 2 distinction or restraint, 1 polish), fix from 4 down, and
fix causes, not symptoms (one missing type scale explains six line-height findings). Point at the region in the
capture ("phone, first view, headline block"). When a fix is uncertain, compare the before and after captures
unlabelled, in a random order, and keep the one that serves the need better; models favour their own latest
output when they know which it is (Panickssery et al., 2024). The full method is in
[visual review loop](../../unparalleled-website/references/visual-review-loop.md#rank-before-you-fix).

Two loops minimum. **Stop** when a loop finds nothing above severity 1, or when two loops in a row change
nothing above severity 1; more loops then only move pixels.

Then a **neutral review**: a reviewer that did not build the page reads only the brief, the assets list and the
captures, and scores eight criteria from 1–10 with one line of evidence each: first impression; art direction
and brand fit; use of imagery; whitespace and layout; variety and pace; the primary action; words, type and
readability (do sections answer the visitor's questions with facts?); interaction and wayfinding. Any default
from floor 6 without a specific because caps its criterion at 5. It answers the two target questions
(distinction, restraint) for each section and names the three changes that would raise the lowest scores. Use a
fresh subagent when the harness has one; otherwise do the review as a separate pass that ignores your own
direction.md. Fix those three, capture once more, finish the ship list, and stop.
