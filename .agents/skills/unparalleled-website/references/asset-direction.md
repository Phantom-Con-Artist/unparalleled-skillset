# Assets are part of the concept

Decide how the product will be seen before committing to a composition. Inventory provided photography, product models, interface code, illustrations, video, audio, fonts, logos, source data, and rights. Inspect the actual assets, not only filenames. Record whether each is verified product evidence, contextual imagery, authored illustration, or a clearly labeled demonstration.

## Choose a credible route

Use the project's own assets when they fit the concept. Author supporting imagery or models when tools, time, and the brief justify them. Use licensed contextual material honestly, without presenting an unrelated place or person as the client's. Build code-native diagrams, spatial explanations, and product interfaces when those communicate the truth better. Code-native means information graphics and real interfaces built from real data, not freehand drawings (see below).

An ambitious brief deserves substantial authored material, not an empty page with a generic spinning object or a handful of flat pictograms. Conversely, generating a complex cinematic still does not prove that the actual interaction can be implemented. Label a still as a still, a prototype as a prototype, and an illustration as an illustration. Never hide missing business facts behind convincing visuals.

## When no assets are supplied

Many briefs arrive with no photographs, logo or illustration. Take the first route that works, in this order, and record which one in the direction or design record.

1. **Ask for the two or three images that matter most** when a human can answer, naming each precisely ("the workbench from above with the tools laid out; the doors open at dusk"). Keep building meanwhile. In autonomous runs, list these requests in the hand-off.
2. **Use real material that already exists:** the product's own interface rendered live (not a drawing of it), real numbers as charts, real places as maps from real geography (OpenStreetMap, with its attribution), the product's own words and names set as type, and any logo or mark on the client's existing pages.
3. **Use licensed photography or art** when the session can browse and download. The Smithsonian, The Met, the Art Institute of Chicago and the Rijksmuseum publish public-domain works under CC0; Openverse and Wikimedia Commons give a licence per file; Unsplash and Pexels have their own licences. Record source, author and licence. A contextual photograph never claims to show the client's own place, people or product.
4. **Generate imagery** when the session has an image model, following [image-generation-direction.md](image-generation-direction.md): one consistent visual world, prompts and files recorded, labelled as generated. Never generate documentary evidence such as a "team photo", a "customer", or a product that does not look like that.
5. **Let type, colour and composition carry the page.** A page without pictures is a professional result: posters, book covers and the best typographic websites are made of type, scale, colour fields and space. Set the name or the number the page hinges on very large, use grounds from the palette, and give real content the room an image would have had.
6. **Use honest placeholders** only when the design depends on an image the client must supply: a composed colour field at the real crop ratio, captioned with the subject ("Photograph: the doors at opening time, 3:2"), and listed in the hand-off.

**Hand-drawn illustration is not a route.** Freehand SVG or CSS drawings of people, faces, hands, animals, food, objects, devices, buildings, landscapes and scenes, mascots, fake product screens, and decorative blobs and waves read as clip-art; one of them lowers the whole page. `capture.mjs` reports them as `drawn-illustration`, and a set of icons drawn at picture size (40–160 px, even inside buttons) as `icon-pictures`; neither counts as a visual in its coverage checks. SVG stays the right tool for logos you were given, icons used sparingly inside controls, information graphics whose every shape comes from real data or geometry (charts, maps, diagrams, timelines), and simple structure (rules, frames, a shape that is a product fact). Illustration becomes a route only when the user asks for it or the brand already has an illustration system; then follow that system, or generate it in one style.

## Keep assets in one world

Direct camera angle, scale, light source, contrast, background separation, palette, crop, and texture together. Product detail should remain legible at the size used. Retouch or regenerate inconsistent supporting assets when appropriate rather than scattering unrelated photography through the page. A single outstanding scene can anchor the experience, but it must connect to the content that follows.

For type, verify the actual font source, license and redistribution requirements, scripts, weights, and fallback. For raster and video assets, set dimensions and poster/fallback behavior. For models and textures, plan format, compression, material complexity, and the small-device route. Use existing project capabilities before installing a dependency. Follow [framework-selection.md](framework-selection.md) when adding tools.

## Complete the path with honest fallbacks

The primary message, navigation, controls, and important facts must remain available while assets load or fail. Put a useful poster, still, diagram, or static composition in the baseline, and enhance only after the scene is ready. Keep 3D scene status distinct from task status; a failed shader should not turn a valid product action into an error.

If an essential asset truly cannot be produced from the available brief and tools, ask for that specific missing item while completing independent work. Do not pretend completion, promise an unavailable rendering capability, or block everything merely because an optional effect cannot be built.

## Production routes

Follow [pipeline-2d.md](pipeline-2d.md) for flat assets and interfaces, [pipeline-3d.md](pipeline-3d.md) for spatial production, and [pipeline-motion-graphics.md](pipeline-motion-graphics.md) for kinetic type, audio synchronization and Remotion/video output. Scratch models require open-model research and inspected visual references first; Blender MCP readiness gates dependent 3D production. For available Imagen/imagegen tools and product-specific cinematic studies, use [image-generation-direction.md](image-generation-direction.md). Preserve source/license records and distinguish generated studies from verified product geometry.
