# Integration: ASCII as a style of an existing (Three.js) page

## Layout

- A `<canvas>` fixed over the 3D canvas (`position: fixed; inset: 0; pointer-events: none`), hidden when the style is
  off. When the ASCII style is on, skip the 3D render (`if (style === 'ascii') return;`): it is covered anyway and the
  GPU time is better spent elsewhere.
- UI above it (`z-index`). Load the monospace webfont in the page head and re-measure glyphs once it loads (unless the user wants one self-contained file or offline use: then a system monospace stack, no font link).

## Sampling the scene

Two ways:
1. **Its own scene in the same world space** (what the Christmas tree did): an analytic description of the subject
   (tiers of flared cones, boxes, a ground disc) sampled into points once, scaled into the 3D scene's units so its
   silhouette matches the 3D model. Fit the silhouette by overlaying a 3D frame and an ASCII frame in one screenshot,
   then refit the parameters until the outlines coincide.
2. **From the 3D model itself:** sample mesh triangles into points (area-weighted), keep vertex normals (smooth), use the
   material colour. Small decorative parts (balls, bows) become overlay glyphs at their centroids: split the mesh into
   connected components (union-find over the index buffer + welding equal positions) and draw one glyph per component.

## Sharing the camera (seamless style cuts)

Each frame: `e = (camera.projectionMatrix x camera.matrixWorldInverse).elements`, then per world point (X, Y, Z):

```js
const w = e[3] * X + e[7] * Y + e[11] * Z + e[15];          // skip if w < near
const sx = ((e[0] * X + e[4] * Y + e[8] * Z + e[12]) / w + 1) * 0.5 * W;
const sy = (1 - (e[1] * X + e[5] * Y + e[9] * Z + e[13]) / w) * 0.5 * H;
const depth = -w;                                            // bigger = closer
```

Same camera, same aspect, same canvas size -> the ASCII subject sits exactly where the 3D one does, and orbit controls
move both. Check by toggling the style on one page and blending the two screenshots.

## State sync

Effects (lights, weather, modes) live in the app's store; the ASCII renderer reads them each frame
(`sync({ state, extras })`) and animates its own transitions (fade glow in over ~0.5 s, grow a garland by a fraction).
One-shot events (a burst of hearts) come from the event bus. Keep the ASCII renderer free of app logic: it only draws.

## Lighting with a low camera

A camera near the ground looking up sees the undersides; top-lit surfaces are backlit and the whole subject goes
dark. Compute lighting in view space rotated ~25 deg (0.45 rad) toward a top view, so it is lit as if seen from above.

## Testing

- Capture with a fresh headless Chromium at deviceScaleFactor 2 after the fonts load and a few frames (`?still` to
  freeze camera motion). Crop the subject for review.
- Capture every state, and a before / after pair for every visual change.
- Keep e2e checks for: no console errors, the canvas is not blank (mean / std of pixels), each state differs from the
  base.
- Measure fps in the live loop over a second (`requestAnimationFrame` count), not by timing one call.
