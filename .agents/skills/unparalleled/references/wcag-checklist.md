# WCAG 2.2 checklist for Unparalleled work

AA is the floor for every delivery. AAA criteria apply where the brief, the audience (public services, health, education, older readers) or the intent read (`contrast_level: AAA`) calls for them. The **Audit rule** column is what `scripts/audit.mjs` checks deterministically. **You check** lists what only a rendered run or a person can confirm. A criterion is done only when both columns are done.

| SC | Level | Requirement (short) | Audit rule | You check |
| --- | --- | --- | --- | --- |
| 1.1.1 Non-text content | A | Images have text alternatives; decorative ones `alt=""` | `accessibility/img-alt` | Alt text says what the image means *here* |
| 1.2.2 / 1.2.5 Captions, audio description | A / AA | Video with speech has captions | n/a | Captions track present and accurate |
| 1.3.1 Info and relationships | A | Structure in markup: headings, lists, labels, landmarks | `heading-order`, `heading-h1`, `main-landmark`, `input-label` | Screen-reader rotor shows the outline you intended |
| 1.3.2 Meaningful sequence | A | DOM order matches reading order | n/a | Read with CSS off, then with a screen reader |
| 1.4.1 Use of color | A | Color is never the only signal | n/a (static) | Grayscale capture: links and status still distinguishable |
| 1.4.2 Audio control | A | Auto-playing audio can be stopped | `autoplay-audio` | |
| 1.4.3 Contrast (minimum) | AA | Text 4.5:1, large text 3:1 | `contrast/text-contrast` | Measure composited pairs over images, gradients and video frames |
| 1.4.4 Resize text | AA | 200% zoom without loss | `zoom-locked`, `text-clipping` | Zoom to 200%: nothing clipped or overlapping |
| 1.4.6 Contrast (enhanced) | AAA | Text 7:1, large 4.5:1 | `text-contrast` with `level: AAA` | |
| 1.4.10 Reflow | AA | No 2-D scrolling at 320 CSS px | `reflow` | Capture at 320px width; no horizontal scroll |
| 1.4.11 Non-text contrast | AA | UI boundaries, focus, icons, chart marks 3:1 | `non-text-contrast` (declared pairs) | Declare every meaningful boundary as a `non_text` pair |
| 1.4.12 Text spacing | AA | Survives line-height 1.5, paragraph 2×, letter 0.12em, word 0.16em | `body-line-height`, `text-clipping` | Apply the text-spacing bookmarklet; nothing cut off |
| 1.4.13 Content on hover or focus | AA | Tooltips dismissible, hoverable, persistent | n/a | Esc dismisses; pointer can move onto the tooltip |
| 2.1.1 Keyboard | A | Everything works by keyboard | `div-button` | Tab through the whole task |
| 2.1.2 No keyboard trap | A | Focus can always leave | n/a | Modals, carousels, embedded 3D |
| 2.2.2 Pause, stop, hide | A | Moving content over 5 s can be paused | `autoplay-pause` | Marquees and carousels have pause controls |
| 2.3.1 Three flashes | A | Nothing flashes over 3 times per second | n/a | Check strobe, glitch and neon-flicker effects |
| 2.3.3 Animation from interactions | AAA | Motion can be disabled | `reduced-motion`, `js-reduced-motion`, `scroll-driven-reduced`, `smooth-scroll-reduced` | Reduced-motion capture: final states visible, no parallax or inertia |
| 2.4.1 Bypass blocks | A | Skip link or landmarks | `skip-link`, `main-landmark` | Skip link is visible on focus |
| 2.4.2 Page titled | A | Descriptive `<title>` | `copy/page-title` | |
| 2.4.3 Focus order | A | Order preserves meaning | `tabindex-positive`, `spa-transition-focus` | After a page transition, focus lands on the new `<h1>` |
| 2.4.4 Link purpose | A | Link text makes sense in context | `copy/vague-cta` | |
| 2.4.6 Headings and labels | AA | Headings and labels describe their content | n/a | |
| 2.4.7 Focus visible | AA | Keyboard focus is visible | `focus-removed`, `focus-style` | Focus ring visible on every control, over every surface |
| 2.4.11 Focus not obscured | AA | Sticky headers or overlays don't hide focus | n/a | Tab under the sticky nav; use `scroll-padding-top` |
| 2.5.3 Label in name | A | Accessible name contains the visible label | n/a | |
| 2.5.7 Dragging movements | AA | Drag has a single-pointer alternative | n/a | Sliders, reorderable lists, 3D orbit |
| 2.5.8 Target size (minimum) | AA | Targets at least 24×24 CSS px | `accessibility/target-size` (from capture) | |
| 3.1.1 Language of page | A | `lang` on `<html>` | `html-lang` | |
| 3.1.5 Reading level | AAA | Simpler version beyond lower-secondary level | `copy/reading-level` | |
| 3.2.2 On input | A | Inputs don't trigger surprise context changes | n/a | |
| 3.3.1 / 3.3.3 Error identification, suggestion | A / AA | Errors in text, with a fix | n/a | Submit the form empty and with bad data |
| 3.3.2 Labels or instructions | A | Inputs have labels | `input-label` | |
| 3.3.8 Accessible authentication | AA | No cognitive test to log in | n/a | Paste allowed; no puzzle CAPTCHA |
| 4.1.2 Name, role, value | A | Custom controls expose name, role and state | `control-name`, `div-button` | Toggle states announced (`aria-pressed`, `aria-expanded`) |
| 4.1.3 Status messages | AA | Status announced without focus change | `spa-transition-focus` (transitions) | Toasts and form results in a live region |

## Beyond WCAG (Unparalleled floors)

- Body text at least 16px on public pages; nothing under 12px (`typography/min-size`, `body-size`).
- APCA Lc 75+ for body text when practical (`contrast/apca-body` is info only, since APCA is supplementary).
- Reduced motion means the *whole* experience: Lenis off, no parallax, scrub, pin or marquee, and reveals instant.
- Plain language: grade 8–9 target for public pages (`copy/reading-level`).
- Every claim in copy traces to a fact (`copy/unsourced-proof` reminds you; only you can check).

Sources: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [Understanding WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/), [APCA](https://github.com/Myndex/apca-w3).
