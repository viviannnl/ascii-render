# Technique: how a glyph is chosen

Contents: 1. Glyph shape vectors · 2. Sub-cell sampling · 3. Fill vs edge · 4. Contrast enhancement · 5. Overhang
bands · 6. Typed layers · 7. Overlays and depth · 8. Render, trails, glow · 9. The kit API · 10. Extending it

## 1. Glyph shape vectors

Render each candidate glyph with the exact font, weight and size used on screen into a canvas of one cell
(`ceil(width of 'M')` x `round(fontSize * 1.15)`), centred, `textBaseline = 'middle'`. Split the cell into SX x SY
regions (2 x 3) and take the mean alpha per region: a 6-vector. Normalise every component by the largest component
over ALL printable ASCII (33-126), not just the chosen set, so sets are on one scale and full ink is ~1.

Matching: Euclidean distance between the cell's 6-vector and each glyph's. Cache: quantise each component to 8 levels
-> 8^6 = 262 144 keys in a `Uint8Array` holding the best glyph index + 1 (0 = not computed); compute on a miss from the
centre of the quantisation bin. After a few frames almost every lookup is a hit.

Re-measure on resize and after `document.fonts.load(...)`: a fallback font has different shapes.

## 2. Sub-cell sampling

Grid: `SW = cols * SX`, `SH = rows * SY`. Each scene sample (projected screen point, depth z with bigger = closer,
brightness 0..1, colour, type) lands in one sub-cell. Two passes:

1. front depth per sub-cell = max z of its samples;
2. average brightness / colour of the samples within `layerTol` of the front (the front layer only).

Then:
- **Hole fill:** an empty sub-cell with >= 3 of its 4 neighbours covered takes their average (pinholes from sparse
  sampling; a real silhouette has <= 2 covered neighbours, so outlines are kept).
- **Depth-aware blur:** brightness = (2 x self + neighbours within `smoothTol` in depth) / weight, over the 8
  neighbours. Removes sample noise without bleeding across silhouettes or layers.

Density: aim for >= 1 front sample per sub-cell (6 per character cell of surface). Points on an analytic surface work
(area-weighted: `r = R * sqrt(u)` on a disc, `h = u^(1/(k+1))` on a flared cone); so do mesh vertices (densify by
sampling triangles), or a GPU depth + normal + colour buffer read back at `SW x SH` (one `readPixels` per frame).

Lighting for the brightness value: use the smooth analytic normal. Per-sample jitter that looks like sparkle in a
point renderer becomes noise here. Put texture into colour (a small hue / value variation), or into overlay glyphs.

## 3. Fill vs edge

Per cell, with `vec[k] = min(1, subV * gain)` (0 for uncovered regions):

- `cov = covered regions`. `cov < SK` -> silhouette -> EDGE.
- `max(vec) - min(vec) > splitEdge` (0.6) -> a hard split inside -> EDGE.
- Otherwise FILL: `index = round(pow(mean / gain, gamma) * (n - 1))` over the fill ramp (space first). By index, not by
  matching ink: the ramp's ink values are bunched at the top, and ink-matching puts most of a lit surface on `#`.

Silhouette cells may take an `edgeTint` (frost, rim light) mixed into their colour.

## 4. Contrast enhancement (edge cells only)

1. **Directional:** for region k at (kx, ky), look at the sub-cell just outside the cell on each side it touches (left
   column -> the sub-cell to the left, top row -> above, etc.). `M = max(vec[k], those outside values)`;
   `vec[k] = M > 0 ? (vec[k] / M)^dirExp * M : 0` (dirExp 2.2). A region next to something brighter is pushed down, so
   the boundary between two lit surfaces turns into a line glyph instead of a mid-density blob.
2. **Global:** `m = max(vec)`; `vec[k] = (vec[k] / m)^globalExp * m` (globalExp 1.6). Sharpens the shape inside the
   cell without changing its peak brightness. A uniform cell is unchanged (good: smooth gradients stay smooth).

## 5. Overhang bands

Scan bottom-up: if the sub-cell above is closer by more than `overhang` (0.2 scene units), this sub-cell is just under
an overhanging edge: multiply its brightness by 0.2 and the next one down by 0.5. Applied before glyph picking, so the
band shows as sparser glyphs (`. :`) under each layer: tree tiers, eaves, a hat brim, a shelf. Do not force edge
glyphs there; that made `/ \ ^` clutter at every scallop.

## 6. Typed layers

Each sample carries a type (0 = generic surface). In a cell, if one non-zero type covers >= `share` (default 0.5) of
the covered regions:
- colour = the average of THAT type's sub-cells only (no grey from averaging a red box with blue snow);
- `types[t].glyph` -> a fixed glyph (a ribbon `=`, a window `#`), with `share` raised (0.6) so it wins only where the
  part clearly owns the cell;
- `types[t].floor` -> fill level at least `floor` (0..1) inside the object (a box reads as a solid block); its
  silhouette cells still use edge shapes.

## 7. Overlays and depth

After `resolve()`, each cell holds the front surface depth. `put(c, r, ch, R, G, B, z, moving)` writes only if
`z > depth` there: stars at `-1e9` sit behind everything, lights at `surfaceDepth + epsilon` sit on the surface and
hide behind it when it turns, sparks at `1e30` are on top. `top()` writes on top only where it is brighter than what
is there (fireworks over a lit tree). Overlay glyphs: `* + .` by brightness for stars, `o O @` by projected size for
round objects, `- / | \` by the projected direction of a line (a garland, a ray): `atan2` of the screen-space step.
Multi-cell sprites (an ASCII heart, a bow) are templates of strings stamped with `put`, scaled by choosing a smaller
template for far ones, never by resampling.

## 8. Render, trails, glow

- Background: a gradient fill, then glyphs. A dark, slightly coloured background (`#05030b` -> `#1a1036`) beats pure
  black.
- Trails: moving glyphs are drawn on a second canvas that is washed with `rgba(0,0,0,0.55)` each frame, then composited
  under the static glyphs. That canvas is opaque black, so it hides the background: paint halos AFTER it, before the
  static glyphs.
- Glyphs: `fillText` per cell, centred in the cell, colour clamped to 0..255.
- Glow: copy the frame into a canvas at 1/3 size with `filter: blur(1.5px)`, then that into 1/9 size with `blur(2px)`,
  draw both back over the frame with `globalCompositeOperation = 'lighter'` at alpha 0.75 and 0.8. Bright glyphs bloom,
  dim ones barely change. Values above 255 in a colour are clamped in `fillText`, so make "brighter than white" things
  bigger glyphs or add a neighbouring dimmer glyph (a light's `-` halo) instead.

## 9. The kit API (`assets/ascii-kit.js`)

```js
const A = createAsciiCanvas(canvas, options);   // options: see DEFAULTS at the top of the file
A.resize(w?, h?)        // on window resize (re-measures glyphs)
A.begin()               // start a frame
A.surface(px, py, z, value, r, g, b, type?)     // any number of samples
A.resolve()             // surfaces -> glyphs
A.put(c, r, ch, R, G, B, z?, moving?) / A.putPx(px, py, ...) / A.top(c, r, ...)   // overlays
A.render()              // draw
A.cols, A.rows, A.cellW, A.cellH, A.width, A.height, A.depthAt(c, r), A.pickFill(lum), A.pickEdge(vec6)
```

Options worth knowing: `font`, `weight`, `fontPx(w, h)`, `fill`, `edge`, `gain`, `splitEdge`, `dirExp`, `globalExp`,
`layerTol`, `smoothTol`, `overhang`, `overhangDark`, `edgeTint`, `background`, `trail`, `glow` (null = off), `types`.

## 10. Extending it

- **A sky or a field that is not a lit surface** (a galaxy, fog, water): draw it per cell with `put` at a far depth
  before or after `resolve` (`put` respects depth). The Christmas tree's galaxy: fbm noise + a two-arm log spiral
  `cos(2 * (atan2(w, u) - 2.3 * ln r))^2` in the galaxy's own tilted, rotating frame, density mapped to `. : - ~ = + * x %`.
- **More shape detail:** `sub: [3, 4]` (12 regions) gives better matches for big cells (a hero section with large
  type); the LUT grows as 8^12, so switch the cache to a `Map` keyed by the quantised vector.
- **A GPU path** for large grids: render the scene to a `SW x SH` float target (brightness, depth, type), `readPixels`,
  and run `resolve` on that buffer instead of the sample queue (replace the two-pass accumulation).
- **Other alphabets:** braille (`U+2800` block, 2 x 4 dots) for fine detail, block elements `▁▂▃▄▅▆▇█` for a ramp; keep
  one family per layer.
