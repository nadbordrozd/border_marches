#!/usr/bin/env node
/* global console */
// The small posters of the named maps on the main menu (bead bzc.284): the
// minimap of each at its start, unfogged, as src/assets/posters/<id>.png.
// Building a map takes up to half a second, so the menu no longer does it.
// tests/ui/named-posters.test.ts builds the maps again and compares; when it
// fails (the generator or a named map changed), run
//
//   npm run menu:posters
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
import { encodePng } from "./art/lib/png.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src/assets/posters");
const { module } = await runnerImport(join(ROOT, "src/ui/named-setup.ts"), {
  root: ROOT,
  configFile: false,
  logLevel: "error",
});
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const def of module.NAMED_MAPS) {
  const { width, height, pixels } = module.namedMapPixels(def);
  const file = join(OUT, `${def.id}.png`);
  writeFileSync(file, encodePng({ width, height, data: pixels }));
  console.log(
    `${def.id}: ${width}x${height}, ${readFileSync(file).length} bytes`,
  );
}
