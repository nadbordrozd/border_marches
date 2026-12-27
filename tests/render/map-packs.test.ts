/**
 * The packed map art (bead border_marches-bzc.284): the checked-in index
 * lists what the game draws, and the files a map loads hold every sprite
 * its view asks for. That the files show their PNGs is
 * `tools/art/map-packs.mjs validate`, run by `studio-art.mjs validate`.
 */
import { describe, expect, it } from "vitest";
import { ALL_ASSETS, assetUrl } from "../../src/assets/manifest.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { NAMED_MAPS, buildNamedMap } from "../../src/core/map/named.ts";
import type { GameMap } from "../../src/core/map/types.ts";
import { PACKED_FILES } from "../../src/render/map/asset-files.ts";
import { mapAssetList } from "../../src/render/map/asset-list.ts";
import { decorationShowcase } from "../../src/render/map/decoration-showcase.ts";
import { mapDecorations } from "../../src/render/map/decorations.ts";
import type { PlacedDecoration } from "../../src/render/map/decorations.ts";
import {
  COMMONEST_GROUNDS,
  filesForGround,
  filesForMap,
  groundsOf,
  mapPackList,
} from "../../src/render/map/packs.ts";
import {
  decorationEntries,
  groundOf,
  objectEntries,
} from "../../src/render/map/scene.ts";
import { planTerrain } from "../../src/render/map/terrain-plan.ts";
import { HEAVY_TIMEOUT } from "../timeouts.ts";

const REPACK = "run node tools/art/map-packs.mjs pack";
const list = mapPackList();

describe("the packed map art's index", () => {
  it("lists every image the map draws, once, at its size", () => {
    const drawn = Object.fromEntries(
      Object.entries(list.sheets).map(([name, sprites]) => [
        name,
        Object.fromEntries(sprites.map((s) => [s.key, [s.w, s.h]])),
      ]),
    );
    const packed = Object.fromEntries(
      Object.entries(PACKED_FILES).flatMap(([name, { sprites }]) =>
        sprites === undefined
          ? []
          : [
              [
                name,
                Object.fromEntries(
                  Object.entries(sprites).map(([k, [, , w, h]]) => [k, [w, h]]),
                ),
              ],
            ],
      ),
    );
    expect(packed, REPACK).toEqual(drawn);
    const textures = Object.entries(PACKED_FILES).flatMap(([name, f]) =>
      f.source === undefined ? [] : [[name, f.source]],
    );
    expect(textures, REPACK).toEqual(list.textures.map((t) => [t.key, t.path]));
    const all = new Set(mapAssetList().map((a) => a.key));
    const sprites = Object.values(list.sheets).flat();
    expect(sprites.length + list.textures.length).toBe(all.size);
  });

  it("serves a ground's packed file wherever its texture is used", () => {
    for (const texture of list.textures) {
      const file = PACKED_FILES[texture.key]!;
      expect(assetUrl(texture, "/x/")).toBe(`/x/${file.path}?v=${file.hash}`);
    }
    const unit = ALL_ASSETS.find((a) => a.category === "unit")!;
    expect(assetUrl(unit, "/x/")).toBe(`/x/${unit.path}`);
  });
});

/** The manifest sprites a map's view draws that its files do not hold. */
function missing(
  map: GameMap,
  decorations: readonly PlacedDecoration[] = mapDecorations(map),
): string[] {
  const shipped = new Set(ALL_ASSETS.map((a) => a.key));
  const loaded = new Set(
    filesForMap({ cells: map.cells, decorations }).flatMap((name) =>
      Object.keys(PACKED_FILES[name]?.sprites ?? {}),
    ),
  );
  const plan = planTerrain(map);
  const asked = [
    ...plan.bodies,
    ...plan.flats,
    ...plan.bands.flatMap((band) => band.trees),
    ...objectEntries(map.objects, groundOf(map)),
    ...decorationEntries(decorations),
  ].flatMap((e) =>
    "sprites" in e
      ? e.sprites.flatMap((s) =>
          s.sea === undefined
            ? [s.key]
            : [s.sea.base, ...(s.sea.rock ? [s.sea.rock.key] : [])],
        )
      : [e.key],
  );
  return [...new Set(asked)].filter((k) => shipped.has(k) && !loaded.has(k));
}

describe("the files a map loads", () => {
  it(
    "hold every sprite the view draws",
    () => {
      // Dry land, every ground, and the sea's sites and scenery.
      const ids = ["keepers-toll", "cartographers-folly", "saltglass-isles"];
      const maps = NAMED_MAPS.filter((m) => ids.includes(m.id));
      expect(maps).toHaveLength(ids.length);
      for (const def of maps)
        expect({ map: def.id, missing: missing(buildNamedMap(def)) }).toEqual({
          map: def.id,
          missing: [],
        });
      for (const seed of [3, 231])
        expect(missing(generateMap(seed, { size: "S" }))).toEqual([]);
      const show = decorationShowcase();
      expect(missing(show.map, show.decorations)).toEqual([]);
    },
    HEAVY_TIMEOUT,
  );

  it("leave out the grounds the map does not have", () => {
    const map = {
      cells: [{ terrain: "grass" }, { terrain: "water" }, { terrain: "snow" }],
    } as const;
    expect(groundsOf(map)).toEqual(["grass", "snow"]);
    expect(filesForMap(map)).toEqual([
      "common",
      "ground-edge-mask",
      "ground-grass",
      "land-grass",
      "ground-snow",
      "land-snow",
    ]);
    // The volcanic borrows the wasteland's land and has its lava overlay.
    expect(filesForGround("volcanic")).toEqual([
      "ground-volcanic",
      "ground-volcanic-cracks",
      "land-wasteland",
    ]);
  });

  it("are few, and every ground is fetched ahead", () => {
    const all = Object.keys(PACKED_FILES);
    expect(all.length).toBeLessThanOrEqual(24);
    expect(
      new Set([
        "common",
        "ground-edge-mask",
        ...COMMONEST_GROUNDS.flatMap(filesForGround),
      ]),
    ).toEqual(new Set(all));
  });
});
