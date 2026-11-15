# Design reasoning: <product>

Brief: "<verbatim>"
Intent read: evidence/intent.json (<model version>)

## 1. Intent
Engine: <axes that moved, with driving clauses; vocabulary terms; excluded terms>
Decision: <readings accepted and rejected>
Because: <product.md fact or quoted user words>
Check: <how a reviewer confirms the reading held>

## 2. Color
Engine: <lightness, chroma, temperature, hue spread; color_engine_request; certificate status>
Decision: <canvas OKLCH, number of chromatic roles, accent job, locked colors>
Because: <material, brand asset, product fact>
Check: <analyze_palette usages; audit contrast pairs>

## 3. Contrast
Engine: <contrast axis, level>
Decision: <AA or AAA per text role, contrast intent, e.g. body 7:1>
Because: <audience fact or standard>
Check: <audit contrast/* with declared pairs>

## 4. Brightness and depth
Engine: <canvas lightness from parameters.color>
Decision: <surface lightness steps, e.g. 0.14 / 0.18 / 0.22; brightest element>
Because: <fact>
Check: <capture review: the brightest element is the focal point>

## 5. Typography scale
Engine: <ratio, base, display clamp, line heights, font candidates>
Decision: <families, ratio, base px, display clamp, line heights, tracking, measure>
Because: <fact>
Check: <audit typography/* with --expect brandkit.json>

## 6. Rhythm
Engine: <spacing base, scale, section gap>
Decision: <base px, scale, section:component ratio, heading spacing rule>
Because: <fact>
Check: <audit spacing/*>

## 7. Negative space
Engine: <ink coverage band, focal points>
Decision: <coverage band, focal point, what is left out>
Because: <fact>
Check: <audit negative_space/* on first-view screenshots>

## 8. Motion
Engine: <profile, duration, easing, smooth scroll, page transitions>
Decision: <patterns used and the question each answers; durations in ms; reduced behavior>
Because: <fact>
Check: <audit motion/* and interaction; reduced-motion capture; throttled trace>

## 9. Voice and words
Engine: <copy brief from prompt-handoff.md>
Decision: <name treatment, headline, value statement, CTA, reading-level target, banned words>
Because: <fact>
Check: <audit copy/*; read aloud to someone outside the project>
