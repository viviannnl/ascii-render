# ascii-render

A Claude Code skill for real-time ASCII-art rendering in the browser: a 3D or 2D scene, a character, a product, a
hero section, a background or a whole style mode drawn live in coloured monospace characters, with crisp
silhouettes, smooth shading, glow and motion.

![A rotating donut drawn in shaded, coloured ASCII](skills/ascii-render/assets/gallery/donut.png)

It is distilled from one shipped page, the ASCII style of a gesture-controlled Christmas tree, where the owner went
from "I'm not really happy with our ASCII" to "clear improvement". The skill carries the method, the numbers and the
mistakes made on the way.

The core idea comes from Alex Harri's
["ASCII characters are not pixels"](https://alexharri.com/blog/ascii-rendering): characters have shape, so at edges
pick the glyph whose shape matches the cell, and fill smooth surfaces from an even density ramp
(the layering idea from [p5.asciify](https://github.com/humanbydefinition/p5.asciify)).

## What it gives the agent

1. **Eleven rules** of what makes ASCII read instead of looking like random letters, each with its reason, and a
   spec to fill in before any code.
2. **A working engine**, `assets/ascii-kit.js` (one file, no dependencies, Canvas 2D): 2 x 3 sub-cell sampling,
   front-layer depth test, hole fill, depth-aware blur, a density ramp inside, shape-matched edge glyphs with
   directional and global contrast enhancement, overhang bands, typed colour layers, overlays with depth, trails and
   a two-pass glow. Plus `assets/demo.html`.
3. **A ban list** of the tells (a wall of `@`, letter soup, scattered brackets, `1 i l` stripes, objects melting into
   the ground, clip-art letters as pictures), each with the fix that worked.
4. **Starting values** for font, grid, gain, glyph sets, contrast exponents, glow.
5. **References**: the full technique, colour on a dark canvas, integrating with a Three.js page (same camera, so a
   style switch is a seamless cut), and prior art with licences.

## Does it help?

Three test prompts were run with and without the skill (a rotating donut page, an ASCII mode for a Three.js island,
fixing a noisy renderer). The owner preferred the with-skill result on all three.

![Before and after: a noisy brightness-ramp renderer vs the skill's version](skills/ascii-render/assets/gallery/before_after.png)

![The same island in 3D and in ASCII, one camera](skills/ascii-render/assets/gallery/island_3d_vs_ascii.png)

## Layout

```
skills/ascii-render/
├── SKILL.md                 rules, pipeline, spec, workflow, ban list, starting values, gotchas
├── references/
│   ├── technique.md         how a glyph is chosen, step by step; the kit API; extending it
│   ├── palette.md           colour on a dark ASCII canvas; fixing "X blends in"
│   ├── integration.md       ASCII as a style of an existing Three.js page
│   └── prior-art.md         what each reference project is good for, and its licence
├── scripts/
│   └── motion-map.mjs       heat map of what changes per frame: tells boil (flicker) from motion
├── assets/
│   ├── ascii-kit.js         the engine
│   ├── demo.html            a turning tree, two gift boxes and stars, using only the kit
│   └── gallery/             screenshots from the test runs
└── evals/                   three test prompts with their checks
```

## Install

```bash
git clone https://github.com/viviannnl/ascii-render.git
ln -s "$(pwd)/ascii-render/skills/ascii-render" ~/.claude/skills/ascii-render
```

Then ask for something in ASCII: "a slowly rotating ASCII 3D logo for my portfolio hero", "add an ASCII mode to my
Three.js scene", "my ASCII renderer looks like random letters, fix it".

## Try it without an agent

Serve `skills/ascii-render/assets/` (`python3 -m http.server`) and open `demo.html`.
