# Prior art (surveyed December 2026)

What each is good for, and whether code may be reused. Learning a method from a write-up is fine; copying code needs a
licence that allows it. Check before reading a repo: one popular ASCII repository's licence forbids use with AI tools.

| Work | What to take | Licence |
|---|---|---|
| Alex Harri, "ASCII characters are not pixels: a deep dive into ASCII rendering" (alexharri.com/blog/ascii-rendering) | the core idea: 6-D shape vectors per glyph, nearest-neighbour lookup with a quantised cache, directional and global contrast enhancement; interactive 3D examples that show the difference | blog, no code licence stated: method only |
| p5.asciify (github.com/humanbydefinition/p5.asciify, p5.textmode.art) | layering: a brightness renderer plus an edge renderer composited, per-cell foreground / background colour, many glyph sets | MIT |
| rasabaq/ascii-skill | an agent skill for image / video -> ASCII (offline, Python): ramp, shape, braille, stipple, mosaic modes, glyphs glowing over the photo; good showcase design | MIT |
| SiddDevZ/horizon | text of a page bent by a black hole (WebGL 2 ray tracer): the background itself as moving text | MIT |
| DeoVolenteGames/ascii-renderer | a Three.js ASCII renderer with per-cell colour (2018): the basic brightness approach | MIT |
| Codrops: "Efecto: building real-time ASCII and dithering effects with WebGL shaders" (Jan 2026), "Creating an ASCII shader using OGL" (Nov 2024) | GPU post-process ASCII (glyphs drawn procedurally in GLSL), eight ASCII styles, CRT effects | articles |
| TU Wien, "Structure-based ASCII art" (paper) | shape similarity matching, the academic background of Harri's approach | paper |

Basic brightness-ramp demos (many "ASCII three.js" repos and hero templates) render worse than a tuned brightness +
shape renderer; they are not worth studying beyond setup.

Related, not ASCII: **pixelcore** (github.com/xikhar/pixelcore, MIT), a pixel-art skill with a WebGL2 engine. Its
motion map and boil thresholds, debug views per operator, approved-state / revert discipline and critic passes
inspired `scripts/motion-map.mjs` and the workflow's last steps. Its rule "never draw a halo, glow only through
bloom" is for pixel art over moving layers; on a still, dark ASCII background a drawn halo under the glyphs works.
