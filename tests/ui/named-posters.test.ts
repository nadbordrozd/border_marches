/**
 * The menu's posters of the named maps (bead bzc.284) are the maps as the
 * game builds them, and starts.json (bead bzc.292) where their players start; `npm run menu:posters` draws them again.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- untyped tool module
import { decodePng } from "../../tools/art/lib/png.mjs";
import STARTS from "../../src/assets/posters/starts.json";
import {
  NAMED_MAPS,
  namedMapPixels,
  namedMapStarts,
} from "../../src/ui/named-setup.ts";
import { HEAVY_TIMEOUT } from "../timeouts.ts";

const DIR = join(import.meta.dirname, "../../src/assets/posters");

describe("the named maps' posters", () => {
  it("are one per map", () => {
    expect(readdirSync(DIR).sort()).toEqual(
      [...NAMED_MAPS.map((m) => `${m.id}.png`), "starts.json"].sort(),
    );
    expect(Object.keys(STARTS)).toEqual(NAMED_MAPS.map((m) => m.id));
  });

  it.each(NAMED_MAPS.map((m) => [m.id, m] as const))(
    "%s shows the map",
    (id, def) => {
      const { width, height, pixels } = namedMapPixels(def);
      const poster = decodePng(readFileSync(join(DIR, `${id}.png`)));
      expect([poster.width, poster.height]).toEqual([width, height]);
      expect(
        Buffer.compare(Buffer.from(poster.data), Buffer.from(pixels)),
        "the map changed: run npm run menu:posters",
      ).toBe(0);
      const starts = namedMapStarts(def);
      expect(
        STARTS[id as keyof typeof STARTS],
        "the starts changed: run npm run menu:posters",
      ).toEqual(starts);
      // A seat of a match has at least one start town; a demo marks none.
      expect(starts).toHaveLength(def.demo === undefined ? def.players : 0);
      for (const towns of starts) expect(towns.length).toBeGreaterThan(0);
    },
    HEAVY_TIMEOUT,
  );
});
