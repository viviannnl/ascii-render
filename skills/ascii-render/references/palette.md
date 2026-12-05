# Colour on a dark ASCII canvas

An ASCII frame is mostly background: colour has only the glyphs' thin strokes to live in, and glow spreads it. Pick
colours that stay distinct at stroke width.

## Rules

1. **Background:** near-black with a hue (`#05030b` -> a soft radial `#1a1036` toward the light or the sky's focus).
   Pure black looks like a terminal error; a mid-tone background kills the glow.
2. **One lead family + contrasting accents.** The subject's own colours (a tree: greens from `rgb(8,58,30)` to
   `rgb(150,235,140)`; ornaments red / gold / cream). Four competing hues on equal footing read as a toy box.
3. **The ground is darker and less saturated than what stands on it.** On dark, the floor (snow, grass, a table) takes
   a muted version (snow: `rgb(150,152,195)` at brightness x0.62); pieces standing on it are brighter and more
   saturated. Measured fix: gifts on lilac snow only read once the snow was dimmed and greyed.
4. **No hue collisions with neighbours.** A piece in the same family as the ground or the thing beside it vanishes,
   however bright. Gifts that disappeared: blue (`60,110,230`) on lilac snow, green (`40,170,110`) by a green tree.
   Gifts that read: red `235,45,60`, rose `255,70,160`, gold `255,190,50`, orange `255,120,40`, each with a contrasting
   ribbon (gold, cream, red). Warm on cool, saturated on muted.
5. **Colour floor.** Keep each surface's colour at >= ~30 % of full value in the shade
   (`u = 0.3 + 0.7 * lum` before mixing the gradient); the glyph density already says "dark".
6. **Light colours mix toward a target, not multiply.** Effects (lights on, a sweep of light, love-pink) mix the
   surface colour toward the effect colour by an amount (`c += (target - c) * k`), so hue shifts stay readable.
7. **Overlays are the brightest things.** Lights, stars and sparks at or above 255 in one channel with glow; the
   surfaces stay below ~240 so the overlays read as light sources.
8. **Edges can carry a tint** (frost `rgb(220-235, 240-245, 255)` at 0.12-0.5, rim light), mixed into silhouette cells
   only.

## Fixing "X blends in"

1. Look at a 2x crop: is it the hue (same family as a neighbour), the value (ground as bright), or averaging (cells
   half X, half ground turn grey)?
2. Averaging -> typed layer (`types`), colour from X's own samples only.
3. Hue -> move X to a contrasting family (warm vs cool, saturated vs muted).
4. Value -> dim the ground, give X a density floor.
5. Still weak -> a darker or brighter outline: silhouette cells of X in a stronger shade of its colour.
