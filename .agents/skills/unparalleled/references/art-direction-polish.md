# Art direction and polish

Craft guidance from five award-level references (studiokalex, lumo, sonivo, isobath, understory; captured
2026-11) and from generated pages on the same briefs. Learn the technique, never the identity: no reference's
layout, copy, palette or assets are copied. Everything here is consulted **after** the decisions in
[creative direction](creative-direction.md); each choice still needs a because.

## What was measured

| Measure (1440 wide) | References | Generated pages | capture.mjs reports |
| --- | --- | --- | --- |
| Largest type on the page | 83–381 px (5–9× body) | 56–67 px (≈3× body) | `display-timid` |
| Outlined boxes per 1000 px of page | 0.06–0.9 | 2.9–6.2 | `boxed-ui` |
| Visuals larger than 12% of a viewport (photographs, video, canvas, information graphics; never drawings) | 11–33 | 0–3 | `asset-poor` |
| Visuals covering the first view (union), unless type carries it at full scale | 37–100% | 10–27% | `hero-visual-weak` |
| Large SVG drawings with no data or labels | 0 | common when no assets were supplied | `drawn-illustration` |
| Elements that move while scrolling, per 1000 px | 7.8–19 | 1.5–7.0 | `motion-sparse` |
| SVG diagram labels under 11 px on a phone | 0–2 | 5–67 | `diagram-labels-tiny` |
| Section padding (median) | 96–158 px | 128–152 px | — |
| First load before scrolling | 0.1–5.4 MB | 18–30 MB with raw photographs | `page-weight` (over 8 MB) |

These describe; they are not targets. A page can clear every number and still be cluttered. The commonest
failure after this skill's first polish layer was the opposite of timidity: **too much**. More assets, more
motion, more labels, more sections, and too little room around any of it. Whitespace comes first.

## 1. Whitespace engineering (decide this first)

Negative space is a material, not the gap left over. Every element pays rent by serving a ranked need; anything
that does not is removed before anything is added.

- **One focal point per view.** Each viewport has one thing the eye lands on. A second large element competes.
  `capture.mjs` reports `competing-focal-points` and first-view ink coverage.
- **Three spacing levels, clearly apart.** Inside a group (label to value, heading to paragraph): 8–24 px.
  Between groups in a section: 48–96 px. Between sections: 128–200 px (references' median 96–158 px). Each level
  at least about 3× the one below, so proximity alone tells people what belongs together. Name the three levels
  as tokens and use nothing else for vertical rhythm.
- **Statements get a room of their own.** A one-line claim or a single number can own a whole viewport with
  nothing else in it. Sonivo and studiokalex do this between denser sections; it is what makes the dense parts
  readable.
- **Subtract clutter before you add.** Each critique loop starts by removing: duplicate images, repeated
  captions, chips and tags nobody needs, decorative labels in small mono type, a second button that does the same
  thing. Subtract clutter, never ambition: scale, colour range and compositional variety stay.
  References keep small text sparse (understory: 3% of text under 13 px); generated pages ran to 24–54%.
- **Fewer, larger.** Two large photographs say more than five small ones in a collage. One caption per image, or
  none.
- **Space is not sameness.** A page with generous space and one layout repeated, on one ground colour, reads as
  a template. Vary the composition between sections and let the grounds change; the space is what lets that
  variety read clearly.
- **Density can be a choice, then contained.** A product index, a fee table or a spec list may be dense; give it a
  calm frame of space on every side so the density reads as intended.

## 2. Layout: a text grid and a media layer

Reference pages run two layers at once:

- **The text layer** sits on a grid: a centred or offset container (about 1200–1360 px) with a measured column
  for reading (paragraphs 350–640 px wide, 45–75 characters). Headings align to that grid.
- **The media layer breaks the grid.** Carousels, image rows, marquees, logo strips, galleries, full-bleed
  photographs, edge ribbons and section edges run **edge to edge** or bleed off one side, while the text beside
  them stays on the grid. studiokalex's opening carousel spans the whole viewport under a contained headline;
  sonivo's logo marquee and understory's photographs bleed; isobath's coastline edges cross the full width.

Rules of thumb:

- Not everything centred, not everything contained. Decide per element: text on the grid, media allowed out.
- A horizontal carousel or gallery runs to the viewport edge and is cut off by it (the cut is the cue that it
  scrolls); give it drag or wheel support, arrows and a visible keyboard path.
- Bleed one side for asymmetry: an image flush to the right edge with its text on the left grid line.
- Overlap deliberately: media can cross a section boundary by 48–120 px, or text can sit on a quiet area of an
  image with a scrim.
- Mobile: the grid collapses to one column with 16–24 px gutters; edge-to-edge media stays edge to edge.

## 3. Scale and hierarchy

- One display moment per section, set big enough to be the focal point (references: openings 83–140 px, a single
  word or number up to 380 px; section heads 44–85 px). Body 16–20 px; meta 12–13 px and rare.
- Fluid with `clamp()`; display `line-height` 0.9–1.05, tracking −0.01 to −0.04 em.
- Display legibility: thin hairline serifs fall apart over photographs and below about 48 px. Choose a weight
  that holds, or give the text a calm backing.
- Fewer sizes is a strength (one generated page used 8 distinct sizes, the references 16–38): a tight scale
  with large jumps reads as designed.

## 4. Assets

Every reference has one coherent visual material at large scale: rendered product films (lumo), 3D objects on
white (sonivo), generated contours drawn from data (isobath), photography (understory), case-study videos
(studiokalex).

- **Real photographs given to you are the material.** Crop them with intent (tight on texture, wide for place),
  use the transparent cut-outs as objects that can float, overlap or move, and let the best one be big. Do not
  repeat the same photo in one section.
- **Prepare provided assets before using them.** Raw photographs are often 2–3 MB each; a page built on them
  weighed 18–30 MB. Make sized copies and leave the originals untouched:

  ```bash
  mkdir -p assets/web
  for f in assets/*.png assets/*.jpg; do
    n=$(basename "${f%.*}")
    for w in 800 1600 2400; do magick "$f" -resize "${w}x>" -quality 80 "assets/web/$n-$w.webp"; done
  done
  ```

  ```html
  <img src="assets/web/photo-1600.webp" srcset="assets/web/photo-800.webp 800w, assets/web/photo-1600.webp 1600w,
       assets/web/photo-2400.webp 2400w" sizes="(min-width: 1024px) 50vw, 100vw" width="1600" height="1067"
       alt="…" loading="lazy" decoding="async">
  ```

  WebP keeps transparency for cut-outs (a 2.25 MB transparent PNG became 182 KB). The `>` flag never enlarges, so
  widths above the original come out at the original size; drop those duplicates from `srcset`. Use `fetchpriority="high"` and no `loading="lazy"` on the first-view
  image. If ImageMagick is missing, `cwebp` or `npx sharp-cli` do the same.
- **No assets:** follow the route order in [asset direction](../../unparalleled-website/references/asset-direction.md#when-no-assets-are-supplied):
  ask, real material (the live interface, real data as charts, real maps, the product's words as type),
  licensed or generated imagery, then a type- and colour-led page. Never drawn objects, figures or scenes.
- **Placeholder slots** still get a composed colour field, a subject, a crop ratio and a real caption.

### Remotion loops (motion graphics as video)

For an animated product story that would be heavy in the DOM, compose it in Remotion and ship a muted loop:

```bash
npx create-video@latest site-loops --template blank   # once, outside the site folder
npx remotion render src/index.ts Loop out/loop.mp4 --codec h264 --crf 23
npx remotion still src/index.ts Loop out/loop.jpg --frame 0
```

```html
<video class="loop" muted playsinline loop preload="metadata" poster="loop.jpg" aria-hidden="true">
  <source src="loop.mp4" type="video/mp4">
</video>
```

Play only while visible, never autoplay under reduced motion (show the poster), keep each under 1.5 MB, and put
any information the film carries in text beside it.

## 5. Section transitions

Hard colour cuts are fine. When a change of section should feel like an event, derive it from the product:

| Transition | Recipe |
| --- | --- |
| Panel opens to full bleed | Section starts inset with rounded corners (`clip-path: inset(0 4% round 40px)`), scrubs to `inset(0 0 round 0)` on enter |
| Drawn edge | An SVG or canvas edge between bands whose shape is a product fact (a coastline, a route, a torn label) |
| Overlap and lift | The next section slides over a pinned previous one, rounded top, soft shadow |
| Statement hand-off | One line blurs out while the next fades in on the same sticky stage |
| Word fill | A paragraph at 20–30% opacity fills word by word as it scrolls |
| Theme handover | The page background tweens between section colours at mid-viewport |
| Image-led cut | A full-bleed photograph scales or unmasks into the next section's ground colour |
| Curtain or split | The current section parts horizontally to reveal the next |

Use one or two per page. Under reduced motion every transition shows its end state.

## 6. Motion: a signature first, then variety

Generated pages tend to share one motion kit (fade-up reveals, a magnetic button, a word fill). That kit is a
safe floor, not a design. Capable models should go further:

1. **Find the product's motion.** How do its real things move, physically or in use? Look at the assets and facts:
   materials, tools, processes, the moment the product is used. Name a movement only this product has. Write one sentence: "This page moves like …".
2. **Build one signature motion from it**, used where it serves a need (the opening, the signature element, the
   primary action's feedback).
3. **Build one set piece**: a single choreographed moment, pinned or scrubbed, where the signature element and
   the motion signature meet (an object that assembles, a sequence that plays as you scroll, a transformation
   the product performs). Every reference has one; it is what people remember. Give it a complete static state
   under reduced motion.
4. **Choose the rest from different families** below, at most one or two per family, and never all of the same
   kind. Vary between sections: a page whose every element fades up 24 px is as monotone as a page with none.

| Family | Options |
| --- | --- |
| Reveal | masked line rise · clip-path wipe in a product direction · blur to sharp · scale down from a full-bleed image · letter or number scramble · split columns sliding apart · SVG stroke draw |
| Scroll mechanics | pinned horizontal gallery · sticky stacking cards · scrubbed image sequence or video · layered parallax at different depths · progress-driven drawing · scroll-linked colour change |
| Pointer | magnetic action · cursor-following preview image · tilt toward the cursor · spotlight or flashlight reveal · drag-to-scroll carousel with inertia · hover image swap |
| Feedback | spring press on buttons · state morph (button becomes confirmation) · inline success with a product-specific motion · optimistic counters |
| Ambient | slow idle drift on cut-out objects · steam, light or grain shaders kept subtle · looping video only in view |
| Transition | see §5 |

The safe kit alone is playing safe. Every build takes at least one motion idea from the product; capable models
should build a real signature from it and use at least three families, varied between sections. Every motion still answers a question, has a reduced-motion state, and animates only
`transform`, `opacity`, `clip-path` or `filter`.

## 7. Interaction by need

Choose interactions from the needs list, not from a quota:

- **Action:** a sticky or always-visible primary action on long pages; inline booking, search or install where
  the need is transactional; clear confirmation states.
- **Wayfinding:** a progress rail or section index on long pages, a nav that reflects the current section and
  changes theme over dark bands, back-to-top on very long pages.
- **Understanding:** tabs, filters or toggles that let people compare (products, plans, options), self-
  demonstrating configurators that cycle until touched.
- **Delight:** the signature motion, used once or twice where it lands best.

## 8. Motion values from the references' own scripts

- Eases: `expo.out` for entrances, `power3.out` for UI, `none` for scrub, springs (`back.out(1.4)` or a custom
  spring) for things the user moves.
- Durations: entrances 0.9–1.4 s, UI 0.4–0.6 s, hovers 0.3–0.55 s. Line rise `yPercent: 110`; element rise
  24–48 px; parallax at most 15%.
- One Lenis instance driving `ScrollTrigger.update`; `gsap.matchMedia()` gating `(prefers-reduced-motion:
  no-preference)` and `(hover: hover) and (pointer: fine)`; `clearProps` after entrances so hover works.

## 9. Polish questions for the critique loop

- Where is the eye meant to land in each view, and does anything compete with it?
- Are the three spacing levels visible, and does each section have room around it?
- What did this loop remove?
- Is text on a grid while at least some media breaks out of it?
- Does the motion come from the product, and does it vary across families and sections?
- Can a visitor always see where they are and how to act?
