/**
 * Flotsam is mostly resources (bead bzc.242, docs/design/NAVAL.md 28). The
 * user: "flotsam and jetsam should contain wood and maybe a bit of gold
 * etc. ... mostly basic stuff, on occassion something valuable." Each
 * Flotsam holds wood, gold, ore or (rarely) essence, looks like what it
 * holds, floats loose (under the sea guards' 1500) and says on hover what
 * it holds; on generated naval maps the open water's pickups are mostly
 * Flotsam of basic resources.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { createRng } from "../../../src/core/rng.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import type { MapSize, WaterMode } from "../../../src/core/map/generate.ts";
import { DEFAULT_GEN_CONFIG } from "../../../src/core/map/gen/config.ts";
import {
  flotsam,
  seaContents,
} from "../../../src/core/map/gen/sea-contents.ts";
import { buildNamedMap } from "../../../src/core/map/named.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { FLOTSAM, SEA_PICKUP_TYPES } from "../../../src/data/sea-objects.ts";
import { describeSite } from "../../../src/core/game/sites.ts";
import { field, gameOn } from "../game/helpers.ts";

type Prize = Partial<Record<"wood" | "gold" | "ore" | "essence", number>>;

const LOOK_HOLDS: Readonly<Record<string, string>> = {
  logs: "wood",
  wreckage: "gold+wood",
  barrel: "gold",
  crate: "ore",
  crystals: "essence",
};

const holds = (p: Prize): string => Object.keys(p).sort().join("+");

describe("flotsam contents (bead bzc.242)", () => {
  it("is mostly wood, some gold and ore, now and then essence", () => {
    const rng = createRng(242);
    const n = 6000;
    const by = new Map<string, number>();
    for (let k = 0; k < n; k++) {
      const d = flotsam(rng);
      const p = d["prize"] as Prize;
      const look = String(d["look"]);
      // The look shows what it holds.
      expect(holds(p), look).toBe(LOOK_HOLDS[look]);
      // Within its kind's ranges, gold in hundreds; the value is the sum.
      const kind = FLOTSAM.find((f) => f.look === look);
      expect(kind, look).toBeDefined();
      let value = 0;
      for (const [r, amount] of Object.entries(p)) {
        const range = kind?.prize[r as keyof Prize];
        expect(range, `${look} ${r}`).toBeDefined();
        expect(amount).toBeGreaterThanOrEqual(range?.[0] ?? 0);
        expect(amount).toBeLessThanOrEqual(range?.[1] ?? 0);
        if (r === "gold") expect(amount % 100).toBe(0);
        value += amount * { wood: 100, ore: 150, gold: 1, essence: 500 }[r]!;
      }
      expect(d["value"]).toBe(value);
      // Loose: never worth a sea guard.
      expect(value).toBeLessThan(DEFAULT_GEN_CONFIG.sea.guardFrom);
      by.set(look, (by.get(look) ?? 0) + 1);
    }
    const share = (look: string): number => (by.get(look) ?? 0) / n;
    // Wood in most (logs and wreckage), wood alone the commonest.
    expect(share("logs") + share("wreckage")).toBeGreaterThan(0.6);
    expect(share("logs")).toBeGreaterThan(0.4);
    // Some gold and ore.
    expect(share("barrel")).toBeGreaterThan(0.1);
    expect(share("crate")).toBeGreaterThan(0.1);
    // The valuable find is rare.
    expect(share("crystals")).toBeGreaterThan(0.03);
    expect(share("crystals")).toBeLessThan(0.09);
  });

  it("leaves the sea fill's stream where the old roll left it", () => {
    // The named maps' edits were drawn on the fill after it.
    for (let seed = 1; seed <= 50; seed++) {
      const a = createRng(seed);
      seaContents("flotsam", a, 1);
      const b = createRng(seed);
      if (b.chance(0.5)) b.int(5, 10);
      else {
        b.int(4, 6);
        b.int(3, 5);
      }
      expect(a.getState()).toEqual(b.getState());
    }
  });
});

const typeOf = (o: MapObject): string => String(o.data["type"] ?? o.kind);

function openWater(map: GameMap): MapObject[] {
  return map.objects.filter(
    (o) =>
      map.cells[o.y * map.width + o.x]?.terrain === "water" &&
      SEA_PICKUP_TYPES.has(typeOf(o)),
  );
}

const CASES: ReadonlyArray<[WaterMode, MapSize, number]> = [
  ["islands", "M", 1],
  ["inland", "M", 2],
  ["coast", "M", 3],
];

describe(
  "the open water's pickups (bead bzc.242)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("are mostly Flotsam of basic resources, with rare valuable finds", () => {
      const maps: Array<[string, GameMap]> = [
        ...CASES.map(([water, size, seed]): [string, GameMap] => [
          `${water} ${size} ${seed}`,
          generateMap(seed, { size, water }),
        ]),
        ["saltglass-isles", buildNamedMap("saltglass-isles")],
        ["tenfold-shore", buildNamedMap("tenfold-shore")],
      ];
      const state = gameOn(field(3, 1), []);
      let all = 0;
      let basic = 0;
      let valuable = 0;
      for (const [label, map] of maps) {
        const wet = openWater(map);
        const flot = wet.filter((o) => typeOf(o) === "flotsam");
        expect(flot.length / wet.length, label).toBeGreaterThan(0.6);
        for (const o of flot) {
          const p = o.data["prize"] as Prize;
          expect(holds(p), `${label} ${o.id}`).toBe(
            LOOK_HOLDS[String(o.data["look"])],
          );
          // Hovering tells what it holds.
          const text = describeSite(state, 0, o)?.what ?? "";
          for (const [r, amount] of Object.entries(p))
            expect(text, `${label} ${o.id}`).toContain(`${amount} ${r}`);
        }
        all += wet.length;
        basic += flot.filter(
          (o) => (o.data["prize"] as Prize).essence === undefined,
        ).length;
        valuable += wet.filter(
          (o) =>
            typeOf(o) === "sea-chest" ||
            (typeOf(o) === "flotsam" &&
              (o.data["prize"] as Prize).essence !== undefined),
        ).length;
      }
      expect(basic / all).toBeGreaterThan(0.6);
      expect(valuable / all).toBeGreaterThan(0.05);
      expect(valuable / all).toBeLessThan(0.25);
    });
  },
);
