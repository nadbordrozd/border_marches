#!/usr/bin/env node
// Review sheets of the factions' own magic (bead border_marches-bzc.305):
//
//   node art/review/faction-magic-sheet.mjs <folder>
//
// icons.png: the 48 own spells by faction and level, each at 64 px, at half
// size (32 px, box-filtered as a 1x screen shows it) and x2, on light and
// dark, in its school's frame colour; icons-<faction>.png the same for one
// faction. guild-<faction>.png: the faction's
// painted Magic Guild at every level on its own land, x3.
import fs from "node:fs";
import path from "node:path";
import { blank, composite, crop, decodePng, encodePng, fillRect, parseColour, scaleNearest } from "../../tools/art/lib/png.mjs";
import { drawText } from "../../tools/art/lib/font.mjs";

const out = path.resolve(process.argv[2] ?? ".orchestration/magic/review");
fs.mkdirSync(out, { recursive: true });
const read = (file) => decodePng(fs.readFileSync(path.join("public", file)));
const FACTIONS = [
  ["humans", "REALM", ["Mend", "Hold the Line", "Charge!", "Royal Volley", "Royal Pardon", "Reinforcements", "Shining Armour", "Miracle at Dawn"]],
  ["undead", "RESTLESS", ["Last Breath", "Grave Chill", "Up Again", "Blood Thirst", "Terror", "Plague", "Death's Door", "The Long Night"]],
  ["goblins", "GOBLIN HORDE", ["War Paint", "Big Rock", "Hurry Up!", "Stink Bomb", "Mob Rule", "Boom Barrel", "Big Loud Horn", "Smash Everything!"]],
  ["candy", "CANDY KINGDOM", ["Sugar Rush", "Sticky Toffee", "Slice of Cake", "Gingerbread Guard", "Brain Freeze", "Gumball Hail", "Sugar Crash", "Nap Time"]],
  ["dwarves", "DEEPFORGE", ["Chain Spark", "Plate Up", "Clockwork Gunners", "Overheat", "Cannon Shot", "Iron Wall", "Thunderhead", "The Big Red Button"]],
  ["lost-world", "LOST WORLD", ["Hot Rock", "Thick Hide", "Call the Pack", "Roar", "Blood Frenzy", "Tar Pit", "Trample", "The Big One"]],
];
// Schools and frame colours as src/assets/icons.ts has them (plain node cannot
// import it: it reads a JSON module). The creature pages keep their folder.
const ICONS = fs.readFileSync("src/assets/icons.ts", "utf8");
const FRAMES = Object.fromEntries([...ICONS.matchAll(/frame\("([a-z]+)", "(#[0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));
const SCHOOLS = Object.fromEntries([...ICONS.matchAll(/\["([^"]+)", "(bloom|accord|clock|hush|storm)", "[a-z-]+"\]/g)].map((m) => [m[1], m[2]]));
const PAGES = { Mend: "bloom", "Last Breath": "hush", "War Paint": "bloom" };
const fileId = (name) => name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const LEVEL = [1, 1, 2, 2, 3, 3, 4, 5];
const LIGHT = parseColour("#f2f2f2");
const DARK = parseColour("#1e2126");
const PAGE = parseColour("#8f949b");
const INK = parseColour("#101114");

/** Half size, the average of each 2 x 2 block. */
function half(src) {
  const small = blank(src.width / 2, src.height / 2);
  for (let y = 0; y < small.height; y += 1)
    for (let x = 0; x < small.width; x += 1) {
      const sum = [0, 0, 0, 0];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = ((y * 2 + dy) * src.width + x * 2 + dx) * 4;
        const a = src.data[i + 3];
        for (let k = 0; k < 3; k += 1) sum[k] += src.data[i + k] * a;
        sum[3] += a;
      }
      const at = (y * small.width + x) * 4;
      for (let k = 0; k < 3; k += 1) small.data[at + k] = sum[3] === 0 ? 0 : Math.round(sum[k] / sum[3]);
      small.data[at + 3] = Math.round(sum[3] / 4);
    }
  return small;
}

/** One spell: a light and a dark row, each half size, native and x2. */
const CELL = { width: 264, height: 288 };
function sheet([, title, spells]) {
  const page = blank(CELL.width * 4 + 8, CELL.height * 2 + 28, PAGE);
  drawText(page, title, 8, 8, INK, 2);
  spells.forEach((name, n) => {
    const frame = FRAMES[PAGES[name] ?? SCHOOLS[name]];
    if (frame === undefined) throw new Error(`no icon for ${name}`);
    const icon = read(`assets/icons/${name in PAGES ? "pages" : "spells"}-64/${fileId(name)}.png`);
    const x = 8 + (n % 4) * CELL.width;
    const y = 28 + Math.floor(n / 4) * CELL.height;
    drawText(page, `${LEVEL[n]} ${name.toUpperCase()}`, x, y, INK, 1);
    [LIGHT, DARK].forEach((ground, row) => {
      let left = x;
      for (const image of [half(icon), icon, scaleNearest(icon, 2)]) {
        const top = y + 10 + row * 138;
        fillRect(page, left, top, image.width + 8, image.height + 8, parseColour(frame));
        fillRect(page, left + 2, top + 2, image.width + 4, image.height + 4, ground);
        composite(page, image, left + 4, top + 4);
        left += image.width + 12;
      }
    });
  });
  return page;
}

/** The painted guild at every level, side by side on its own land. */
function guild([faction]) {
  const folder = `assets/towns/panorama/${faction}`;
  const levels = [1, 2, 3, 4, 5].map((n) => read(`${folder}/magic-guild-${n}.png`));
  const land = read(`${folder}/panorama.png`);
  const step = Math.max(...levels.map((s) => s.width)) + 14;
  const height = Math.max(...levels.map((s) => s.height)) + 18;
  const strip = blank(step * 5, height);
  composite(strip, crop(land, Math.floor((land.width - step * 5) / 2), land.height - height - 30, step * 5, height), 0, 0);
  levels.forEach((s, i) => composite(strip, s, i * step + Math.floor((step - s.width) / 2), height - 8 - s.height));
  return scaleNearest(strip, 3);
}

const save = (name, raster) => {
  fs.writeFileSync(path.join(out, name), encodePng(raster));
  console.log(path.join(out, name));
};
const pages = FACTIONS.map(sheet);
const all = blank(pages[0].width, pages.reduce((h, p) => h + p.height, 0), PAGE);
pages.reduce((top, p) => (composite(all, p, 0, top), top + p.height), 0);
save("icons.png", all);
FACTIONS.forEach((f, i) => {
  save(`icons-${f[0]}.png`, pages[i]);
  save(`guild-${f[0]}.png`, guild(f));
});
