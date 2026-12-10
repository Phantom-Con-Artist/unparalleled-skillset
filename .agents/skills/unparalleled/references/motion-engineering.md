# Motion engineering

Motion answers "what changed?" or "where should I look?". Scroll motion paces a story. Neither replaces content, and both stand down when a person asks for less motion. This file gives working patterns. The audit checks the safety rules (`motion/*`, `interaction` dimension), and you check the feel in a rendered capture and a screen recording.

Starting values come from `parameters.motion` in the intent read: profile, base duration, easing, reveal distance, stagger, and whether smooth scroll and page transitions apply.

## Studying motion on another site

To learn how a reference moves, measure it: `node scripts/inspect-motion.mjs --url <page> --out <dir>` in the discipline skill reports the libraries, every animation's duration and easing, scroll-scrubbed, triggered and pinned elements, and with `--frames <selector>` a frame strip of one interaction ([finding and studying references](reference-techniques.md#finding-and-studying-references)). Take timing, easing and choreography; never the code or the assets. Run it on your own build too: it shows the motion you actually shipped.

## Choosing the stack

| Need | Use | Why |
| --- | --- | --- |
| State changes (hover, open, select) | CSS transitions on `transform`, `opacity`, `color` | Compositor-only and cheap. No library needed. |
| Reveal on enter, no scrub | CSS scroll-driven `animation-timeline: view()` inside `@supports`, or IntersectionObserver + class | Zero JS for the common case. |
| Scrubbed choreography, pinning, sequencing | GSAP + ScrollTrigger | Timeline control, pin spacing, robust refresh. |
| Inertia (smoothed) scrolling | Lenis on the GSAP ticker | Smooth wheel input that keeps native scrollbar, keyboard and anchor behavior. |
| Line and word reveals | GSAP SplitText (`SplitText.create`, `autoSplit`, `mask: 'lines'`) | Re-splits on resize and font load, keeps an aria-label of the original text. |
| Page-to-page transitions (MPA) | View Transitions API (`@view-transition { navigation: auto }`) | Native and progressive. Falls back to normal navigation. |
| Page transitions (SPA-like on static sites) | Barba.js or Taxi.js | Use only when continuity between pages carries meaning. Focus and title handling are mandatory. |
| React apps | Motion (`motion/react`) with `useReducedMotion` | Declarative layout animation, spring physics. |
| Rendered films, product loops, kinetic type | Remotion composition rendered to video (see the website skill's motion-graphics pipeline) | Frame-exact. Ship as `<video>` with poster, captions and controls. |

## Lenis + GSAP, the reference setup

Measured across studied award-level sites: Lenis `duration` 1.1–1.15 s, exponential ease-out, driven by GSAP's ticker, lag smoothing off, disabled under reduced motion.

```js
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ duration: 1.1, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);          // triggers follow the smoothed position
  gsap.ticker.add(time => lenis.raf(time * 1000));   // one clock for scroll and animation
  gsap.ticker.lagSmoothing(0);                       // no jump after a long frame
}
// Anchor links go through Lenis so smoothing and focus agree.
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const target = document.querySelector(a.getAttribute('href'));
  if (!target) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(target, { duration: 1.2, onComplete: () => target.focus({ preventScroll: true }) }) : target.scrollIntoView();
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
}));
```

Rules: never block wheel or keyboard scrolling. Never hide the scrollbar. Keep `html { scroll-behavior: auto }` while Lenis runs. Modals stop Lenis (`lenis.stop()`) and restore it on close.

## Choreography patterns

Each pattern names the question it answers. Values are starting points. Derive yours from `parameters.motion`.

| Pattern | Answers | Recipe |
| --- | --- | --- |
| Line-mask headline reveal | "Read this first" | `SplitText.create(el, { type: 'lines', mask: 'lines', autoSplit: true, onSplit: s => gsap.from(s.lines, { yPercent: 110, duration: 1.1, stagger: 0.08, ease: 'expo.out' }) })` |
| Clip-path media reveal | "This image belongs to this text" | `gsap.fromTo(media, { clipPath: 'inset(12% 8% round 24px)' }, { clipPath: 'inset(0% 0% round 0px)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: media, start: 'top 85%', once: true } })` |
| Scrubbed statement fill | "Follow the argument word by word" | Split words, start at 25–35% opacity, timeline with `scrub: 0.5`, `start: 'top 80%'`, `end: 'bottom 45%'`. The final state must be full contrast. |
| Hero parallax | "There is depth behind the title" | `gsap.to(hero, { yPercent: -10, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })`. Keep it at 15% or less, and never on text people must read while it moves. |
| Pinned sequence | "These steps happen in order" | `pin: true`, `scrub: 1`, `end: '+=' + steps * 80 + '%'`. Each step stays legible when paused. Provide a static stacked layout under reduced motion. |
| Counter | "This number is the point" | Tween from 0 once on enter. Render the final value in the HTML, so the counter is decoration over real text. |
| Rule draw | "This divides two ideas" | `scaleX: 0 → 1` from the start edge, 1–1.4 s, `power3.out`. |
| Cursor follower | "This is interactive" | `gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' })`. Only with `(hover: hover) and (pointer: fine)`. Never hide the system cursor. |
| Marquee | "There are more of these" | Duplicate the track, `xPercent: -50`, `repeat: -1`. Pause on hover and focus, provide a pause control if it runs over 5 s (WCAG 2.2.2), and stop it under reduced motion. |
| Spring UI | "This responded to you" | Spring eases for menus and chips (Framer-style damping). Keep durations ≤ 0.65 s. |

## CSS scroll-driven animations (no JS)

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 10% cover 30%; }
  }
}
@keyframes reveal { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
```

Without support or with reduced motion, `.reveal` is simply visible. The finished state is the default state.

## Page transitions

- **View Transitions (MPA):** `@view-transition { navigation: auto; }` and `view-transition-name` on shared elements. Wrap it in `@media (prefers-reduced-motion: no-preference)`.
- **Barba/Taxi:** after the new container enters, set `document.title`, move focus to the new `<h1>` (`tabindex="-1"`), announce the title in a polite live region, re-run page scripts, call `ScrollTrigger.refresh()` and `lenis.scrollTo(0, { immediate: true })`. The audit's `spa-transition-focus` rule looks for this.

## Reduced motion: the whole behavior

Under `prefers-reduced-motion: reduce`:
- No Lenis. Native scroll.
- No parallax, scrub, pin or marquee. Content appears in its final state.
- Reveals become instant, or fades of 150 ms or less with no movement.
- Video does not autoplay. A poster frame shows, and controls are present.
- `gsap.matchMedia()` holds both branches, so every timeline has a reduced version:

```js
const mm = gsap.matchMedia();
mm.add({ motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, ctx => {
  if (ctx.conditions.reduce) { gsap.set('[data-reveal]', { clearProps: 'all' }); return; }
  // full choreography here
});
```

## Performance

Animate `transform` and `opacity` only (the audit flags layout properties and `transition: all`). Use `will-change` only during an animation. Keep one rAF loop (the GSAP ticker). Lazy-load WebGL and pause it when off screen. Target 60 fps on a mid-range phone: record a 6 s trace at 4× CPU slowdown before calling motion done.

## Section transitions and micro-interactions

Recipes for section-to-section transitions (panel opens to full bleed, drawn edges, overlap and lift, statement
hand-off, word fill, theme handover), the minimum micro-interaction set and the motion values read from the
references' own scripts are in [art direction and polish](art-direction-polish.md) §3–5. Remotion loops for
heavy motion graphics are in §2 there.

## Where studied sites fell short (beat them here)

The audit of five award-level references found the motion craft strong and accessible: every one gated Lenis and reveals behind reduced motion. The same sites had 22–37 ad hoc font sizes, mono labels at 5–11 px, 40–80 raw color literals, and `width`/`left` transitions. Match their motion quality, and hold the type scale, token discipline and readability floor they skipped.
