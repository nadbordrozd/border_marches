// The spell frames of the book and the magic wheel (beads border_marches-bzc.99
// and bzc.322.2), kept as data: one accepted 96x96 PixelLab take per school
// (set `spell-frames-96`), plain and gilded (the `gild` step of
// tools/art/lib/frames.mjs), one art pixel to a CSS pixel like the 64 px icon
// inside.
//
//   node art/review/spell-frames.mjs --write           # outputs[] of the set + src/ui/spell-frames.json
//   node art/review/spell-frames.mjs --sheet <out.png> # plain and gilded, on light and dark, with parchment and an icon
//
// The hole (the transparent region reached from the centre) is where the
// parchment medallion shows: its bounding box goes to src/ui/spell-frames.json
// and the book paints the parchment there under the frame.
import fs from "node:fs";
import path from "node:path";
import { blank, composite, decodePng, encodePng, fillRect, parseColour, scaleNearest } from "../../tools/art/lib/png.mjs";
import { loadConfig } from "../../tools/art/lib/common.mjs";
import { boundsOf, holeOf } from "../../tools/art/lib/frames.mjs";
import { derive } from "../../tools/art/lib/steps.mjs";

const cfg = loadConfig();
const SET = "spell-frames-96";
const SIZE = 96;

/** The accepted take of each school (see verdicts.json) and its own steps. */
export const PICKS = {
  bloom: { take: "bloom-a#0" },
  accord: { take: "accord-a#0", steps: [{ op: "hollow" }] },
  clock: { take: "clock-b#0" },
  hush: { take: "hush-g#0" },
  storm: { take: "storm-b#0" },
};
const GILD = { op: "gild", rim: 2 };

function master(take) {
  const [id, n] = take.split("#");
  const file = path.join(cfg.dataDir, "masters", SET, `${id}-${n}.png`);
  return decodePng(fs.readFileSync(fs.existsSync(file) ? file : path.join(cfg.rawDir, SET, `${id}-${n}.png`)));
}

function write() {
  const file = path.join(cfg.dataDir, "sets", SET, "recipes.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  data.outputs = [];
  const holes = {};
  for (const [school, { take, steps = [] }] of Object.entries(PICKS)) {
    holes[school] = boundsOf(holeOf(derive(master(take), steps)), SIZE);
    const out = (name, all) => data.outputs.push({ path: `public/assets/frames/${name}.png`, from: take, ...(all.length > 0 ? { steps: all } : {}), width: SIZE, height: SIZE });
    out(`spell-${school}`, steps);
    out(`spell-${school}-gilded`, [...steps, GILD]);
  }
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  const json = { _doc: "Written by art/review/spell-frames.mjs: the frame size and, per school, the bounding box of the frame's hole, where the book paints the parchment medallion under the frame.", size: SIZE, holes };
  fs.writeFileSync(path.join(cfg.root, "src/ui/spell-frames.json"), `${JSON.stringify(json, null, 2)}\n`);
  console.log(`wrote ${data.outputs.length} outputs and src/ui/spell-frames.json`);
}

function sheet(out) {
  const icons = { bloom: "regrow", accord: "close-ranks", clock: "wind", hush: "lullaby", storm: "jolt" };
  const cell = SIZE * 2 + 8;
  const img = blank(8 + 4 * cell, 8 + 5 * cell, parseColour("#8f949b"));
  Object.entries(PICKS).forEach(([school, { take, steps = [] }], row) => {
    const plain = derive(master(take), steps);
    const hole = boundsOf(holeOf(plain), SIZE);
    const icon = decodePng(fs.readFileSync(path.join(cfg.root, "public/assets/icons/spells-64", `${icons[school]}.png`)));
    [plain, derive(plain, [GILD])].forEach((frame, v) => {
      ["#f2f2f2", "#1e2126"].forEach((bg, b) => {
        const t = blank(SIZE, SIZE, parseColour(bg));
        fillRect(t, hole.x, hole.y, hole.width, hole.height, parseColour("#f1e2bd"));
        composite(t, frame, 0, 0);
        composite(t, icon, 16, 16);
        composite(img, scaleNearest(t, 2), 8 + (v * 2 + b) * cell, 8 + row * cell);
      });
    });
  });
  fs.writeFileSync(out, encodePng(img));
  console.log(`wrote ${out}`);
}

const args = process.argv.slice(2);
if (args[0] === "--write") write();
else if (args[0] === "--sheet") sheet(args[1]);
else console.log("usage: --write | --sheet <out.png>");
