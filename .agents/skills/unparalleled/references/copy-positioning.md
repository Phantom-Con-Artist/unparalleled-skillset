# Copy and positioning

A visitor decides in seconds whether a page is for them. Words win that decision when they say **what this is, who it is for and what to do next** in language the widest audience reads at a glance. Grandeur loses it: "revolutionary AI-powered platform" tells nobody anything.

The audit's `copy/*` rules flag buzzwords, reading level, long sentences, vague CTAs, missing value statements and missing metadata. They cannot judge whether a sentence is true. You do that against product.md.

## The five lines every public page needs

Write these before any layout. They go in design-reasoning.md step 9 and in product.md.

| Line | Job | Test | Example (ceramics studio) |
| --- | --- | --- | --- |
| **Name treatment** | Say the name the way people will repeat it. Add a descriptor if the name alone is opaque. | Could someone tell a friend in one breath? | "Hollow Clay — a pottery studio in Leith" |
| **Headline (h1)** | The promise or the subject, concrete, 4–10 words. | Does it survive with the logo covered? Could a competitor say it word for word? If yes, rewrite. | "Make your first pot in one evening." |
| **Value statement** | One plain sentence: what it is, for whom, the outcome. 12–25 words. | Grade 8 or lower. No word a 14-year-old would need to look up. | "Small wheel classes for complete beginners. You leave with a fired, glazed piece two weeks later." |
| **Primary CTA** | Verb + object, saying what happens next. | Makes sense out of context (WCAG 2.4.4). | "Book a taster class", not "Get started" |
| **Proof** | One specific, checkable fact that makes the promise believable. | Has a source, number, name or date. | "Six people per class. Kiln fired on site every Thursday." |

## Naming a product

- Prefer names that say something true (function, place, material, method) or that are short, sayable and spellable after hearing them once.
- Check: pronounceable by your audience, no awkward meaning in their main languages, domain and handle available, not confusable with a competitor.
- A coined or abstract name needs a descriptor everywhere it first appears ("Isobath, depth charts for your codebase").
- Never ship a name with a hype suffix ("-ify", "AI" tacked on) unless the user chose it.

## Plain language rules

- **Reading level.** Target grade 8–9 on public pages (Flesch–Kincaid, measured by the audit). Technical audiences may read higher in technical sections, never in the headline or value statement. WCAG 3.1.5 (AAA) asks for a simpler version when content needs more than lower-secondary reading ability.
- **Sentences.** One idea each, mostly under 20 words, none over 32.
- **Words.** Concrete nouns and active verbs. "We fire kilns on Thursdays", not "Our firing process is optimized for timely delivery."
- **Numbers.** Real, sourced, and in context ("4,200 shops since 2021", not "thousands of happy customers").
- **Accessibility of words.** Expand acronyms on first use. Avoid idioms that do not translate. Write link text that names its target. Write alt text that says what the image shows *for this page's purpose*.
- **Inclusive outreach.** Address the reader ("you"). Avoid insider jargon in navigation. Name the price, time and requirements early: people with less time or money need them most.

## Banned, unless the user's own brand voice uses them (record the request)

`revolutionary`, `cutting-edge`, `seamless`, `next-gen`, `game-changing`, `unleash`, `unlock`, `empower`, `supercharge`, `elevate`, `synergy`, `leverage`, `world-class`, `best-in-class`, `state-of-the-art`, `disruptive`, `groundbreaking`, `effortless`, `ultimate`, `unmatched`, `redefine`, `reimagine`, `magic`, `blazing fast`, `10x`, `superpowers`, `next level`, `in today's fast-paced world`, `delve`, `tapestry`, `embark`, `realm`. Also banned: "Learn more", "Click here" and bare "Get started" as the only label; three or more exclamation marks on a page; emoji in headings; uppercase typed into the markup (use `text-transform`).

## Presentation order on a landing page

1. What it is (h1 + value statement) and the primary action, in the first view.
2. Proof that it is real (a fact, a photo of the actual thing, a named customer).
3. How it works, in 3–5 steps described by outcome, not feature names.
4. Who it is for and who it is not for (honesty widens trust).
5. Price, time or requirements.
6. The action again, with what happens after clicking.

Motion and visuals serve this order. A cinematic hero that delays the value statement past the first view fails step 1.

## Metadata is outreach

`<title>` as "Name — what it does" (WCAG 2.4.2), a meta description of 140–160 characters that repeats the value statement, Open Graph title, description and image, and `lang` on `<html>`. The audit checks all four.
