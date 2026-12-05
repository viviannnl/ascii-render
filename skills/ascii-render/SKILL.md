---
name: ascii-render
description: >-
  Builds real-time ASCII-art renderings of 3D or 2D scenes in the browser: a scene, a character, a product, a hero
  section, a background or a whole style mode drawn live in coloured monospace characters, with crisp silhouettes,
  smooth shading, glow, twinkling overlays and motion. Carries a working Canvas 2D engine (shape-matched edge glyphs,
  a density ramp inside, sub-cell sampling, contrast enhancement, typed colour layers, trails and glow), the rules and
  numbers that made a shipped ASCII Christmas tree go from "doesn't look nice" to "clear improvement", and the mistakes
  on the way. Use it whenever the user wants anything rendered as ASCII / text-mode / character art / terminal-style
  graphics in a web page or canvas (an "ASCII version" of a Three.js scene, an ASCII shader or post effect, a
  matrix/terminal look, an ASCII hero or background, a style switch to ASCII), or says an existing ASCII renderer looks
  noisy, blurry, like random letters, or not as good as a reference, even if they never say "shader" or "glyph".
  Not for ASCII diagrams, box-drawing tables, text banners (figlet) or converting a single image offline.
---

# ASCII render

A scene drawn in characters, live: every cell of a monospace grid gets one glyph and one colour. What separates a good
one from noise is not the font or the colours but HOW each cell's glyph is chosen. The method here came out of one
project (a gesture-controlled Christmas tree with an ASCII style that had to cut seamlessly with its 3D version): five
rounds of a brightness-only renderer the user called "doesn't really look nice", a study of the best public work
(`references/prior-art.md`), then a rewrite the user judged "everything about the tree is better". Its numbers are
starting points that held up; the brief and the user's eye win over them.

## 1. What makes it read (the rules, with why)

1. **Characters have shape, not just ink.** A cell is not a pixel. Brightness-only selection (`" .:-=+*#%@"` by mean
   lightness) blurs every edge into a staircase of dense glyphs. Split each cell into 2 x 3 regions, measure how much
   ink each glyph of the REAL font puts in each region, and at edges pick the glyph whose 6-vector is nearest to the
   cell's 6 sub-samples (`/` for a diagonal edge, `_` for a lower edge, `|` for a vertical one). Silhouettes go crisp.
2. **Two layers: fill inside, shape at edges.** Shape matching everywhere fails on anything with texture or noise:
   every slightly uneven cell turns into a random letter or bracket ("a page of garbled text"). Inside a surface,
   map brightness EVENLY onto a short ramp by index (`. , : - = + * x #`); only cells that are on a silhouette (not
   fully covered) or split hard inside (max - min of the sub-samples > ~0.6 of full scale) get shape matching. This is
   p5.asciify's brightness + edge layering, and it is what made the result clean.
3. **Feed it a smooth image.** Shape matching is only as good as its input. Light surfaces with smooth normals (the
   analytic normal of the cone / sphere / plane, not per-point jittered ones), keep only the front depth layer per
   sub-cell, fill pinholes, and blur only among sub-cells at the same depth. Texture belongs in colour or in sparse
   overlay sparkles, never in the brightness the glyph picker reads.
4. **Curated glyph sets.** Fill: `.,:-=+*x#`. Edge: `.,'-_~^|/\()`. No letters in either (they read as words), no
   `[]{}<>` (noise), and keep `@ O o 0 *` for OBJECTS (ornaments, lights, stars) so they stay readable. Measure the
   glyph shapes from the font actually drawn, at the cell size actually used, after the webfont has loaded.
5. **Contrast enhancement at edges.** Before matching an edge cell: directional contrast (each region compared with
   the sub-sample just outside the cell on its side, `v = (v / M)^2.2 * M` with `M` = the max of the two), then
   global (`v = (v / max)^1.6 * max`). Edges between two lit surfaces separate instead of melting together.
6. **Show the structure the eye expects.** Where an upper layer overhangs a lower one (a depth jump > the layer
   tolerance between a sub-cell and the one above it), darken the band under it (x0.2, then x0.5). Tree tiers, roof
   eaves, a chin over a neck: the layers separate. This was the single change the user called out ("the layer of the
   tree is better").
7. **Density carries light; colour carries hue.** Do not darken the colour with the light as well, or the shaded
   side vanishes twice: keep the colour at >= ~30 % of its full value (`u = 0.3 + 0.7 * lum`) and let the glyph thin
   out. Overall gain ~0.5: if most of a lit surface is the densest glyph, the gain is too high.
8. **Objects are layers of their own.** Never average colour across different objects in one cell: a gift next to
   snow turns grey. Tag samples with a type; when one type owns a cell, use only its colour, give it a density floor
   (so it reads as a solid), and fixed glyphs for parts (`=` for a ribbon). Small things (lights, sparks, snowflakes,
   stars, ornaments) are overlay glyphs with a depth test, not surfaces.
9. **Palette: pieces brighter and more saturated than the ground, no hue collisions.** On a dark background the
   ground (snow, floor) sits darker and less saturated than what stands on it; a piece the same hue family as the
   ground or its neighbour disappears (a blue gift on lilac snow, a green gift by a green tree). One lead family plus
   contrasting accents. `references/palette.md`.
10. **Glow and motion make it feel alive, and stay subtle.** Glow = draw, downscale x3 + blur 1.5 px, downscale x9 +
    blur 2 px, add both back with `lighter` (alpha ~0.75 / 0.8). Moving glyphs (snow, sparks) leave short trails on a
    separate canvas faded ~0.55 per frame. Background elements move slowly (a galaxy turning in its own plane: ~50 s a
    revolution). Twinkle overlays with per-glyph phases, never in sync. Light sources in the scene (a lamp, a
    lighthouse, a window, a candle) get a soft radial halo painted on the background under the glyphs (a gradient
    ~3-6 cells wide, alpha ~0.25-0.4, pulsing with the light) and, where it fits, a slow beam of dim overlay glyphs
    (`- ~ .` fading with distance): users liked it even in a run they otherwise called ugly.
11. **Same camera, same scene, different look.** If the ASCII is a style of an existing 3D view, project the ASCII
    scene through the 3D camera's matrices so a style switch is a seamless cut (`references/integration.md`).

## 2. The pipeline

```
scene samples (points on surfaces, with depth, brightness, colour, type)
  -> SURFACE: sub-cell grid (cols*2 x rows*3): front layer, hole fill, depth-aware blur, overhang bands
     -> per cell: covered fully and even?  fill ramp by brightness
                  silhouette or split?     contrast enhancement -> nearest edge glyph by shape
                  owned by a typed object?  its own colour, its density floor / fixed glyph
  -> OVERLAYS: put() small glyphs with a depth test (stars behind, lights on the surface, sparks on top)
  -> RENDER: background, trails for moving glyphs, fillText per cell, two-pass glow
```

The engine is `assets/ascii-kit.js` (one ES module, Canvas 2D, no dependencies; the whole API is in its header and
`references/technique.md`). `assets/demo.html` is a worked example (a turning layered tree, two gift boxes, stars):
read it to see the calls, serve the folder over http to run it, never copy its scene as the user's.

```js
import { createAsciiCanvas } from './ascii-kit.js';
const A = createAsciiCanvas(canvas, { types: { 1: { floor: 0.95 }, 2: { glyph: '=' } }, edgeTint: [220, 240, 255, 0.15] });
// every frame:
A.begin();
for (const p of samples) A.surface(px, py, depth, brightness, r, g, b, type);   // depth: bigger = closer
A.resolve();
A.putPx(x, y, '*', 255, 230, 140, depthOrInfinity, moving);                       // overlays after resolve
A.render();
```

## 3. Before code: write the ASCII spec

Fill this in (in the plan or at the top of the main file) with numbers, then ask: "would I write this for any other
subject?" If yes, push it toward the subject.

```text
SUBJECT    what is drawn, what the eye goes to first, what must stay readable (a face, a logo, ornaments, gifts)
REFERENCE  the user's references and what each gives (palette, density, background, motion); a screenshot of the
           current version if one exists (the baseline every change is judged against)
SURFACES   each big lit thing, how it is sampled (points on the analytic surface, a mesh's vertices, a rendered
           depth/normal buffer), its smooth normal, its colour family, its type id
OVERLAYS   each small thing drawn as one glyph (lights, stars, sparks, snow, ornaments, text) and its depth rule
GRID       font (monospace, bold, webfont loaded), cell size (rows on screen: ~60-70 for a full scene), sub-cells 2 x 3
GLYPHS     fill ramp, edge set, reserved object glyphs
PALETTE    background, ground, lead family, accents, overlay colours; check: pieces vs ground vs neighbours
LIGHT      direction (from the upper left, toward the viewer); for a low camera compute it as if seen from above
MOTION     what moves and how slowly (background turn, twinkle, drift), what leaves trails
INTEGRATE  standalone canvas | overlay on a 3D page sharing its camera | a style switch that must cut seamlessly
QA         the frames you will capture (each state, 1x and 2x crops) and what each must show
```

## 4. Workflow

1. **Baseline.** Screenshot what exists (or the reference) at the target size AND at device-pixel-ratio 2. Glyph
   quality is only judgeable at 2x crops: at 1x everything looks like texture.
2. **Sample the scene.** Surfaces as dense points or a buffer (enough that a sub-cell gets >= 1 front sample: ~5-10
   per character cell of surface on screen; the Christmas tree used 72 000 foliage points for ~3 000 cells), with
   smooth-normal lighting. Overlays as lists.
3. **First frame with the kit defaults**, then tune ONE thing at a time, each judged on the same 2x crop: gain
   (density), the fill ramp, the edge set, `splitEdge`, the overhang band, colours. Five quick rounds beat one big
   rewrite.
4. **Side by side.** Old vs new in one image (both states: e.g. lights off / on), cropped to the subject, and show the
   user. Taste is theirs: say what got better AND what got worse.
5. **Every state.** If the scene has modes (lights, weather, effects), capture each one; overlays and typed layers
   regress silently.
6. **Performance.** Measure fps in the live loop. The cost is samples (projection) + cells (resolve) + glyphs
   (fillText): ~80 k samples and ~10 k cells run at 60 fps on a laptop; a headless browser reads 2-3x slower.
7. **Boil check.** `node scripts/motion-map.mjs <url> --out map.png` records ~3 s of the live canvas and prints how
   much changes per frame plus a heat map. Boil (random flicker inside surfaces) shows as cell-sized blocks full of
   hot strokes; real motion (snow, trails, a turning camera) as thin hot paths. Measured: a brightness ramp with
   `Math.random` noise scored 59 % flickering blocks (BOIL); the shipped tree and a skill-built renderer scored 0 %.
   Run it after every change to lighting, sampling or the glyph picker.
8. **Debug views.** Give the renderer `?view=value | depth | type | edge`: the sub-cell brightness (what the glyph
   picker is fed), the front depth, the typed layers, and which cells took the fill ramp vs shape matching (grey /
   cyan / orange). When a frame looks wrong, the views say which step is wrong: speckle in `value` is sampling or
   lighting, a gift speckled with surface in `type` is the type share, cyan inside a surface in `edge` is
   `splitEdge`. Fix the earliest step that is wrong.

### Keep what is better, revert what is worse

- **Keep an approved state.** When the user (or you, clearly) prefers a frame, snapshot the files and its captures
  (`approved/v03/`), shot at fixed cameras and times (seeded randomness and a `?still` / `?t=` freeze make the same
  URL give the same picture).
- **Every change is judged against the approved state, not the last attempt**: the same crops side by side. Promote
  it only when it is better region by region, not merely different or better on one number.
- **A change that makes things worse is reverted at once**, even if it fixed what it aimed at; never stack a fix on
  a regression. Copy the approved files back and try another approach.
- **A critic pass** before showing the user: a fresh agent (no stake in the work) gets the brief, the approved and
  the new captures (normal + debug views, 2x crops), and scores glyph quality, shading, colour separation and motion
  0-100 with one finding per line (evidence: a crop; a target). Fix blockers first, one finding per iteration.
- **The user's eye decides.** In the eval that tested this skill, the user preferred the smooth, shaded version on
  every task, including two where the reviewing agent had judged a clip-art version "more legible".

## 5. Tells (ban list), each with the fix that worked

| Tell | Why | Fix |
|---|---|---|
| A wall of `@`, `#`, `%` | gain too high, or the fill picks by ink and every bright cell maps to the densest glyph | gain ~0.5; spread the ramp by index; drop `@ %` from the fill |
| Letters everywhere (`Q j g W b d`), "a page of text" | shape matching over the whole surface with letters in the set | letters out of both sets; shape matching only at edges |
| `[ ] { }` and `( )` scattered inside | noisy sub-samples look like vertical edges | smooth normals + depth-aware blur; brackets out of the fill |
| Vertical stripes of `1 i l` | mid-density cells on a noisy input match narrow glyphs | the fill ramp inside, not shape matching |
| Random `/ \ ^` inside a surface | edge test too sensitive (max - min threshold too low), or every depth jump marked as an edge | `splitEdge` ~0.6; overhang bands darken, they do not force line glyphs |
| Holes and sparkle where the surface should be solid | too few samples per sub-cell, or back-face culling with a tilted lighting normal | more samples, hole fill, cull by depth test not by normal |
| An object melts into its neighbour | colour averaged across objects in a cell; same hue family as ground or neighbour | typed layers; change the object's hue (warm on cool, saturated on muted), dim the ground |
| Everything dark on one side | colour darkened by light AND glyphs thinned | colour floor ~30 %; light from above for low cameras |
| Glyph metrics wrong (gaps, overlaps) | shapes measured before the webfont loaded, or at another size | re-measure on `document.fonts.load` and on resize |
| A flat, dead frame | no glow, nothing moving | two-pass glow, twinkle, a slow background motion |
| Clip-art letters: `H` for a tower, `>>>` for a sail, `^` trees, `A`, `@` blocks | hand-picking a "pictorial" glyph per object type looks easy to read in a crop but the user judged the whole frame ugly next to the shaded version | one fill ramp + shape-matched edges for every surface; tell objects apart by colour (typed layers), value and their silhouettes; fixed glyphs only for real parts (a ribbon `=`) |

## 6. Starting values

| Thing | Value | Why |
|---|---|---|
| Font | bold monospace (JetBrains Mono 700), cell = width of `M` x 1.15 font size | bold strokes survive blur and glow |
| Font, single-file ask | no webfont link: `font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace` at weight 700 | a Google Fonts `<link>` breaks "one self-contained file" and offline use; glyphs are measured from whatever font renders, so the method still holds |
| Rows on screen | ~66 (`fontPx = clamp(H / 66, 9, 15)`) | dense enough for shapes, big enough to read the glyphs |
| Sub-cells | 2 x 3 | Harri's 6 regions; finer adds little |
| Gain | 0.5 | most lit surface lands on `* x`, highlights on `#` |
| Fill ramp / gamma | `.,:-=+*x#` / 1.15 | even steps; reserve `@` |
| Edge set | `.,'-_~^|/\()` | line glyphs only |
| Contrast | directional 2.2, global 1.6 | crisp without chopping smooth gradients |
| Split edge | 0.6 | fewer false edges inside |
| Layer / smooth tolerance | 0.07 / 0.1 of the scene's depth unit (tree height ~2.3) | front layer only, blur stays in its layer |
| Overhang | jump 0.2, bands x0.2 then x0.5 | visible layer separation |
| Colour floor | 30 % | hue survives in the shade |
| Glow | x3 blur 1.5 px alpha 0.75 + x9 blur 2 px alpha 0.8, `lighter` | soft bloom on bright glyphs |
| Trails | black wash alpha 0.55 per frame | short streaks for snow and sparks |
| Background motion | a revolution in ~50 s | alive but calm |

## 7. Gotchas

- `fillText` per cell is the render cost; skip spaces and unchanged-empty cells, keep one font string per frame.
- Projection with the 3D camera: `clip = projectionMatrix x matrixWorldInverse x world`; screen = `(ndc + 1) / 2`;
  depth = `-w` (bigger = closer after negation). Do it with plain arrays, not `Vector3` objects, in the hot loop.
- A low camera makes up-facing surfaces backlit; compute the light in a view space tilted ~25 deg toward a top view.
- Variables named like the engine's buffers (`sr`, `sg`) shadowed later in the same function by `const` throw a TDZ
  error ("Cannot access 'sr' before initialization"): give buffers long names.
- Anything painted on the background (a light's halo, a vignette) vanishes if the trail canvas is composited after
  it: the trail canvas is opaque black (washed with black every frame), so it covers the background completely.
  Order: background, trail canvas, then halos (`lighter`), then the static glyphs, then glow. Measure the pixels
  around the light if a halo "does nothing".
- `Math.random` for stars, twinkle phases or sample jitter makes every reload and every resize a different picture,
  so before / after pairs differ in places nothing changed. Use a seeded generator (mulberry32), and store star
  positions as fractions of the screen so a resize keeps them in place.
- Headless screenshots: wait for fonts and a few frames; capture at deviceScaleFactor 2 for review; Playwright MCP on
  macOS can return stale frames from a background window: read `canvas.toDataURL()` or use a fresh browser.
- Third-party ASCII code: check the licence before reading or reusing it (one popular repo forbids use with AI tools);
  learning from a write-up is fine, copying code needs a licence (`references/prior-art.md`).

## 8. References

| Read | When |
|---|---|
| `references/technique.md` | the algorithm in detail (shape vectors, LUT, contrast formulas, typed layers), the kit API, how to extend it (a sky band, a custom glyph set, 3 x 4 sub-cells) |
| `references/palette.md` | choosing colours on a dark ASCII canvas, fixing objects that blend in |
| `references/integration.md` | sampling a Three.js scene, sharing its camera for seamless style cuts, overlay canvas, state sync, testing |
| `references/prior-art.md` | the public work this builds on, what each is good for, licences |
| `scripts/motion-map.mjs` | the boil check: per-frame change, flickering blocks, heat map (needs Playwright) |
