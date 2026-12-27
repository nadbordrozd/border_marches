#!/usr/bin/env node
// Inputs of a painted town panorama (bead border_marches-bzc.274; see
// docs/art/classes/towns.md, "Painted panoramas"). Works from the faction's
// town site, art/town-sites/<faction>.json. No network.
//
//   node tools/art/town-painted.mjs sketch <faction>
//       draws the layout sketch (plots, roads, square, crag, woods, river)
//       -> art/refs/town-panorama/<faction>/sketch.png, the land's reference
//   node tools/art/town-painted.mjs pack <faction>
//       packs the faction's old sprites (art/refs/town-panorama/<faction>/
//       sprites/) at their final size on flat #ff00ff (or the site's `key`),
//       512 x 512 a sheet
//       -> sheet-<n>.png and sheets.json (each sprite's cell)
//   node tools/art/town-painted.mjs outputs <faction> <take-of-sheet-1> [<take-of-sheet-2> ...]
//       prints the recipe outputs that cut the repainted sheets back into
//       sprites (crop the cell, key out the magenta, trim)
//   node tools/art/town-painted.mjs check [<faction>]
//       fails when a committed sketch or sheet is not what the site derives
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng, pixelSha256 } from "./lib/png.mjs";
import { drawSketch } from "./lib/town-sketch.mjs";
import { cutSteps, packSheets } from "./lib/town-sheet.mjs";
import { derive as deriveSteps } from "./lib/steps.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SITES = path.join(ROOT, "art", "town-sites");
const refs = (faction) => path.join(ROOT, "art", "refs", "town-panorama", faction);
const read = (file) => decodePng(fs.readFileSync(file));

function site(faction) {
  const file = path.join(SITES, `${faction}.json`);
  if (!fs.existsSync(file)) throw new Error(`no town site art/town-sites/${faction}.json`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/** Every derived file of a site: its path and pixels. */
function derived(faction, what) {
  const s = site(faction);
  const files = [];
  if (what !== "sheets") files.push(["sketch.png", drawSketch(s)]);
  if (what !== "sketch" && s.sheets) {
    const load = (name) => {
      const file = path.join(refs(faction), "sprites", `${name}.png`);
      if (!fs.existsSync(file)) throw new Error(`${faction}: no sprite ${path.relative(ROOT, file)} to repaint`);
      return read(file);
    };
    const { sheets, cells } = packSheets(s, load);
    sheets.forEach((raster, i) => files.push([`sheet-${i + 1}.png`, raster]));
    files.push(["sheets.json", cells]);
  }
  return files;
}

const [command, faction, ...rest] = process.argv.slice(2);
try {
  if (command === "sketch" || command === "pack") {
    fs.mkdirSync(refs(faction), { recursive: true });
    for (const [name, value] of derived(faction, command === "pack" ? "sheets" : "sketch")) {
      const file = path.join(refs(faction), name);
      fs.writeFileSync(file, name.endsWith(".json") ? `${JSON.stringify(value, null, 2)}\n` : encodePng(value));
      console.log(`wrote ${path.relative(ROOT, file)}`);
    }
  } else if (command === "outputs") {
    const cells = JSON.parse(fs.readFileSync(path.join(refs(faction), "sheets.json"), "utf8"));
    const recipes = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, "art", "sets", site(faction).set, "records.json"), "utf8")));
    const master = (take) => {
      const [id, n] = take.split("#");
      const c = recipes.find((r) => r.id === id)?.candidates[Number(n)];
      if (c === undefined) throw new Error(`${take} was not generated`);
      const file = path.join(ROOT, "art", "masters", site(faction).set, `${id}-${n}.png`);
      if (!fs.existsSync(file)) throw new Error(`accept ${take} first`);
      return read(file);
    };
    const out = cells.map((cell) => {
      const take = rest[cell.sheet - 1];
      if (take === undefined) throw new Error(`no take given for sheet ${cell.sheet}`);
      const steps = cutSteps(cell, site(faction).key);
      const { width, height } = deriveSteps(master(take), steps);
      return { path: `public/assets/towns/panorama/${faction}/${cell.name}.png`, from: take, steps, width, height };
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (command === "check") {
    const factions = faction ? [faction] : fs.readdirSync(SITES).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
    let bad = 0;
    for (const f of factions)
      for (const [name, value] of derived(f)) {
        const file = path.join(refs(f), name);
        const same = fs.existsSync(file) && (name.endsWith(".json") ? JSON.stringify(JSON.parse(fs.readFileSync(file, "utf8"))) === JSON.stringify(value) : pixelSha256(read(file)) === pixelSha256(value));
        if (!same) {
          bad += 1;
          console.log(`FAIL ${path.relative(ROOT, file)} is not what art/town-sites/${f}.json derives`);
        }
      }
    if (bad) process.exit(1);
    console.log(`ok: ${factions.length} town site(s)`);
  } else {
    console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   ")).map((l) => l.slice(3)).join("\n"));
    process.exit(command ? 1 : 0);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
