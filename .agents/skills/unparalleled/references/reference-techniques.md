# Reference techniques

Five award-level sites the maintainer named as the quality bar were studied on 2026-11-15 by reading their shipped HTML, CSS and JavaScript and running `scripts/audit.mjs` on them. They teach **techniques and a quality bar**. Their names, layouts, copy, imagery and identities are theirs; never reproduce them (invariant U4). Variety comes from recombining techniques under a product's own facts, not from re-skinning a reference.

| Site | Stack observed | Signature techniques |
| --- | --- | --- |
| studiokalex.com (studio portfolio) | Next.js, Taxi.js page transitions, View Transitions, Lenis, GSAP ScrollTrigger, Three.js/WebGL, Lottie, Framer Motion | Page-to-page continuity, WebGL hero, matchMedia-gated motion (28 queries) |
| lumocgi.vercel.app (3D product studio) | Static HTML, GSAP 3.12 + ScrollTrigger + MotionPath, Lenis 1.1 | Rotating word ticker, clip-path media reveals with rounded insets, scrubbed word-by-word statement fill, strike-through "old way" sequence, spring eases |
| sonivoagents.vercel.app (AI music product) | Static HTML, GSAP + ScrollTrigger, Lenis | Blur-in word reveals, Framer-style spring as a GSAP ease, morphing menu panel, cursor-following tooltip via `quickTo`, flying cards on curved paths, counters |
| isobath.vercel.app (developer tool) | Static HTML, GSAP 3.13 + ScrollTrigger + SplitText + MotionPath, Lenis 1.3, canvas contour field | SplitText line masks (`yPercent` 105–110, expo.out 1.1–1.3 s, stagger 0.08–0.1), hero fade/parallax on scrub, nav themed per band, generative contour graphics tied to the product metaphor |
| sustainable-mocha.vercel.app (circular-goods brand) | Next.js, GSAP ScrollTrigger, Lenis, 58 `clamp()` sizes | Fluid type throughout, product-material photography, restrained motion |

## What they share (adopt)

- **One clock.** Lenis runs on `gsap.ticker` with `lagSmoothing(0)`, duration 1.1–1.15 s, exponential ease-out.
- **Reduced motion is respected.** Every site checks `prefers-reduced-motion` before starting Lenis and reveals.
- **Motion carries the product metaphor.** Depth contours for a code-depth tool, curved flight paths for music clips. The signature motion is derived from the subject, not picked from a menu.
- **Text enters by lines and words, not by blocks.** Masks, blur-in and stagger under 0.1 s.
- **Media is revealed, not faded.** Clip-path insets with rounded corners opening to full bleed.
- **Scrub is reserved for arguments.** Scrubbed fills and strikes appear where the copy makes a point, not on every section.
- **Spring physics on UI and expo-out on content.**

## Where they fall short (beat them)

Measured with the audit (static reading; confirm rendered pairs before quoting):

| Measure | Range across the five |
| --- | --- |
| Distinct font sizes | 22–37 (a system needs 8–10) |
| Smallest text | 5.4–11 px mono labels |
| Body text size | 12–16 px (most common sizes 12, 13, 14) |
| Raw color literals in components | 39–83 |
| Spacing values on a 4px grid | 55–75% |
| Distinct spacing values | 35–47 |
| Other | `transition: width/left`, missing skip links, heading-level jumps, autoplay video without controls, low-contrast form inputs |

An Unparalleled build matches their motion craft and beats them on the system underneath: one type ratio, body text at 16px or more, labels at 12px or more, tokens only, a spacing grid, and full keyboard and screen-reader paths.

## The craft gap, measured

The numbers that separate these sites from a competent generated page (largest type, outlined boxes, large
visuals, first-view media, motion density), the asset systems they use and the section transitions and
micro-interactions they ship are in [art direction and polish](art-direction-polish.md). `capture.mjs` measures
the same gap on every build.

## Technique → when it fits (by intent axes)

| Technique | Fits when |
| --- | --- |
| Lenis inertia scroll | website, energy 0.3–0.8, expressiveness ≥ 0.4; never on app surfaces |
| Line-mask headline reveal | expressiveness ≥ 0.45; formal briefs use shorter distance (≤ 60%) and power2 |
| Clip-path media reveal | strong imagery exists (real product or material photos) |
| Scrubbed statement fill | the page makes an argument in one or two sentences |
| Pinned sequence | a real process with 3–6 ordered steps |
| WebGL/3D hero | the user named 3D, or the product is spatial (dimension rule in the website skill) |
| Page transitions | multi-page site where continuity carries meaning (portfolio to project) |
| Cursor follower, marquee | energy ≥ 0.6 and formality ≤ 0.5 |
