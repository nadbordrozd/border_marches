import { describe, expect, it } from "vitest";
import {
  compareEntries,
  creatureAsset,
  groundShadows,
  mineBiome,
  objectEntries,
  TOWN_SEAT_PX,
  terrainEntries,
  town3x2Asset,
  townAsset,
} from "../../src/render/map/scene.ts";
import type { MapObject, Terrain } from "../../src/core/map/types.ts";
import { MINE_BIOMES } from "../../src/assets/map-objects.ts";
import type { SceneEntry } from "../../src/render/map/scene.ts";
import { ALL_ASSETS } from "../../src/assets/manifest.ts";
import { buildSmallMap } from "../fixtures/small-map.ts";

const stub = (over: Partial<SceneEntry>): SceneEntry => ({
  pass: "FOREGROUND",
  row: 0,
  col: 0,
  layer: 1,
  seq: 0,
  shadows: [],
  sprites: [],
  x0: 0,
  y0: 0,
  x1: 0,
  y1: 0,
  ...over,
});

describe("draw order", () => {
  it("sorts by pass, then row, then column, then layer", () => {
    const entries = [
      stub({ pass: "FOREGROUND", row: 0, seq: 1 }),
      stub({ pass: "TALL_BODY", row: 9, seq: 2 }),
      stub({ row: 2, col: 1, layer: 5, seq: 3 }),
      stub({ row: 2, col: 1, layer: 1, seq: 4 }),
      stub({ row: 2, col: 0, layer: 7, seq: 5 }),
      stub({ row: 1, col: 9, seq: 6 }),
    ];
    expect([...entries].sort(compareEntries).map((e) => e.seq)).toEqual([
      2, 1, 6, 5, 4, 3,
    ]);
  });
});

describe("terrain entries", () => {
  const map = buildSmallMap();
  const entries = terrainEntries(map, map.objects);
  const keys = new Set(ALL_ASSETS.map((a) => a.key));

  it("only names images of the manifest", () => {
    for (const e of entries)
      for (const s of e.sprites)
        expect(keys.has(s.key) || s.key.startsWith("canopy-band:")).toBe(true);
  });

  it("is deterministic", () => {
    const again = terrainEntries(map, map.objects);
    const strip = (list: SceneEntry[]) => list.map((e) => ({ ...e, seq: 0 }));
    expect(strip(again)).toEqual(strip(entries));
  });

  it("puts bodies in the body pass and the upward bands in the foreground", () => {
    const bands = entries.filter((e) => e.pass === "FOREGROUND");
    expect(bands.length).toBeGreaterThan(0);
    for (const band of bands)
      // Crown bands sort half a row early (before the row they belong to).
      for (const s of band.sprites)
        expect(s.dy + s.sh).toBe(Math.ceil(band.row) * 80);
  });
});

describe("object entries", () => {
  const map = buildSmallMap();
  const entries = objectEntries(map.objects);

  it("draws a growing town bottom-centred over its footprint", () => {
    const full = map.objects.find((o) => o.kind === "town")!;
    const town = { ...full, data: { ...full.data, level: 1 } };
    const art = townAsset(town);
    const entry = objectEntries([town]).find((e) => e.objectId === town.id)!;
    const sprite = entry.sprites[0]!;
    expect(sprite.key).toBe(art.key);
    const centre = sprite.dx + (art.ground.left + art.ground.right) / 2;
    expect(Math.abs(centre - (3 + 3 / 2) * 80)).toBeLessThanOrEqual(1);
    expect(sprite.dy + art.ground.contactY).toBe(5 * 80 - TOWN_SEAT_PX);
    // Sorted at the footprint's bottom row.
    expect(entry.row).toBe(4);
  });

  it("draws a full 3x2 town with its 3x2 sprite on the footprint", () => {
    const town = map.objects.find((o) => o.kind === "town")!;
    const art = town3x2Asset(town)!;
    expect(art).not.toBeNull();
    const entry = entries.find((e) => e.objectId === town.id)!;
    const sprite = entry.sprites[0]!;
    expect(sprite.key).toBe(art.key);
    expect([sprite.dx, sprite.dy]).toEqual([3 * 80, 3 * 80 - art.up]);
    expect(entry.row).toBe(4);
    expect(town3x2Asset({ ...town, data: { ...town.data, level: 2 } })).toBe(
      null,
    );
  });

  it("draws a v0.2 faction town at its fort stage at every level (bzc.15)", () => {
    const town = map.objects.find((o) => o.kind === "town")!;
    const at = (faction: string, fort: number | undefined, level = 1) =>
      town3x2Asset({ ...town, data: { ...town.data, faction, level, fort } })
        ?.key;
    expect(at("humans", 0)).toBe("realm-village-3x2");
    expect(at("humans", 2)).toBe("realm-castle-3x2");
    expect(at("undead", 1, 3)).toBe("restless-graveyard-3x2");
    expect(at("undead", 3)).toBe("restless-churchyard-3x2");
    expect(at("goblins", undefined)).toBe("horde-warcamp-3x2");
    expect(at("goblins", 2)).toBe("goblin-hold-3x2");
    // The neutral Warlord's Hold keeps its art.
    expect(at("goblin", undefined, 3)).toBe("goblin-hold-3x2");
  });

  it("draws every mine with its type's art seated on the 2x1 footprint", () => {
    const mine = (data: Record<string, unknown>): MapObject => ({
      id: "mine-1",
      kind: "mine",
      x: 4,
      y: 2,
      footprint: { w: 2, h: 1 },
      blocked: [[3, 2]],
      data,
    });
    const cases: [Record<string, unknown>, string][] = [
      [{ type: "sawmill", resource: "wood" }, "map-object-sawmill"],
      // Without a ground, the biome mines take their grass look (bzc.200).
      [{ type: "ore-pit", resource: "ore" }, "map-object-ore-pit-grass"],
      [{ type: "gold-mine", resource: "gold" }, "map-object-gold-mine-grass"],
      [{ resource: "essence" }, "map-object-essence-spring-grass"],
      [{ type: "haunted-mine", resource: "gold" }, "map-object-haunted-mine"],
    ];
    for (const [data, key] of cases) {
      const sprite = objectEntries([mine(data)])[0]!.sprites[0]!;
      expect(sprite.key).toBe(key);
      // Bottom-centred on the footprint (cells 3-4 of row 2), seated 4 px
      // above its bottom edge, rising over the row behind.
      expect(sprite.dx + Math.floor(sprite.sw / 2)).toBe(4 * 80);
      expect(sprite.dy + sprite.sh - 1).toBe(3 * 80 - 4);
      expect(sprite.sh).toBeGreaterThan(80);
    }
  });

  it("draws the gold mine, ore pit and essence spring in the biome under their entrance (bzc.200)", () => {
    const mine = (type: string): MapObject => ({
      id: "m",
      kind: "mine",
      x: 4,
      y: 2,
      footprint: { w: 2, h: 1 },
      blocked: [[3, 2]],
      data: { type },
    });
    for (const biome of MINE_BIOMES) {
      // The entrance (4, 2) decides, whatever the blocked cell stands on.
      const ground = (x: number): Terrain => (x === 4 ? biome : "snow");
      for (const type of ["gold-mine", "ore-pit", "essence-spring"]) {
        const sprite = objectEntries([mine(type)], ground)[0]!.sprites[0]!;
        expect(sprite.key).toBe(`map-object-${type}-${biome}`);
      }
    }
    // Water under the entrance: the footprint's land; none: grass.
    const m = mine("gold-mine");
    expect(mineBiome(m, (x) => (x === 4 ? "water" : "sand"))).toBe("sand");
    expect(mineBiome(m, () => "water")).toBeUndefined();
    expect(objectEntries([m], () => "water")[0]!.sprites[0]!.key).toBe(
      "map-object-gold-mine-grass",
    );
    // The sawmill and the haunted mine keep their one look on any ground.
    expect(
      objectEntries([mine("sawmill")], () => "snow")[0]!.sprites[0]!.key,
    ).toBe("map-object-sawmill");
    expect(
      objectEntries([mine("haunted-mine")], () => "volcanic")[0]!.sprites[0]!
        .key,
    ).toBe("map-object-haunted-mine");
  });

  it("maps creatures to unit sprites and draws them on their cell", () => {
    expect(creatureAsset("raptor").key).toBe("dinosaur-raptor");
    expect(creatureAsset("troll").key).toBe("goblin-troll");
    const monster = entries.find((e) => e.objectId === "monster-1")!;
    expect(monster.row).toBe(9);
    expect(monster.shadows.length).toBe(1);
  });
});

describe("ground shadows (bzc.97)", () => {
  it("never show in front of the foot and cast to the north-east", () => {
    for (const base of [20, 60, 180]) {
      const [cast, contact] = groundShadows(100, 200, base);
      // The contact ellipse's lowest edge is at most 2 px under the foot.
      expect(contact!.cy + contact!.ry).toBeLessThanOrEqual(202);
      expect(contact!.rx).toBeCloseTo(base / 2);
      // The cast one lies behind and to the right (the sun is bottom left).
      expect(cast!.cx).toBeGreaterThan(contact!.cx);
      expect(cast!.cy).toBeLessThan(contact!.cy);
      expect(cast!.alpha).toBeLessThan(contact!.alpha);
    }
  });

  it("seat every object's shadow on its foot, not in front of it", () => {
    const map = buildSmallMap();
    for (const e of objectEntries(map.objects)) {
      if (e.shadows.length !== 2) continue; // units keep their own
      const sprite = e.sprites[0]!;
      const bottom = sprite.dy + (sprite.dh ?? sprite.sh);
      for (const s of e.shadows)
        expect(s.cy + s.ry, e.objectId).toBeLessThanOrEqual(bottom + 2);
    }
  });
});
