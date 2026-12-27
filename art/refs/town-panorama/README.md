# Inputs of the painted town panoramas

- `painted-style.png`: the style image of every painted landscape (688 x 384,
  PixelLab `generate-image-v2`, job `3845247c-96d9-469d-bf50-612b68f93414`,
  US$0.15; the orchestrator's experiment of 2026-12-26, bead
  border_marches-bzc.274).
- `<faction>/sprites/`: the faction's sprites before the repaint (derived
  from `art/sets/town-panorama*`; `plot-sign.png` is drawn by hand).
- `<faction>/sketch.png`, `sheet-<n>.png`, `sheets.json`: written by
  `node tools/art/town-painted.mjs sketch|pack <faction>` from
  `art/town-sites/<faction>.json`; the images PixelLab was sent. `studio-art.mjs validate` fails when one differs from what an accepted take's
  record says was sent.
- `dwarves/style.png`, `undead/style.png`: the style images of the Deepforge's
  and the Restless's lands, `painted-style.png` recoloured (snow at dusk,
  moonlit night) by `node tools/art/town-style.mjs`.
- `undead/collage.png`: the Restless's first land with painted cliffs, grass,
  earth and water laid over its flat areas by `node tools/art/town-collage.mjs`;
  the reference of the land in use.
