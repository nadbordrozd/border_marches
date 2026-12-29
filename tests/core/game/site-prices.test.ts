/**
 * What a hero pays and is paid at map sites (bead bzc.298): Silver
 * Tongue's hiring discount and Packrat's selling price, as the options say
 * them and as the player's gold shows. The computer player answers with
 * the same `siteOptions` and `useSite`, so it pays the same.
 */
import { describe, expect, it } from "vitest";
import {
  cloneState,
  describeObject,
  siteOptions,
  useSite,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { ARTIFACT_LIST } from "../../../src/data/artifacts.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { OBJECT_TYPES } from "../../../src/data/objectTypes.ts";
import { field, gameOn, ok } from "./helpers.ts";

const hero = (s: GameState): HeroState => s.heroes[0]!;
const gold = (s: GameState): number => s.players[0]!.resources.gold;
const obj = (s: GameState): MapObject =>
  s.map.objects.find((o) => o.id === "x")!;

/** A hero with `skills` standing on a site that is its player's. */
function at(
  type: keyof typeof OBJECT_TYPES,
  data: Record<string, unknown>,
  skills: HeroState["skills"],
  purse: number,
): GameState {
  const site: MapObject = {
    id: "x",
    kind: OBJECT_TYPES[type].kind,
    x: 1,
    y: 1,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type, ...data },
  };
  const s = cloneState(gameOn(field(5, 3), [site], 0, 1));
  hero(s).x = 1;
  s.sites["x"] = { owner: 0 };
  s.players[0]!.resources.gold = purse;
  hero(s).defId = "nobody";
  hero(s).skills = skills;
  return s;
}

describe("Silver Tongue: hiring on the map", () => {
  const price = getCreature("goblin").cost.gold!;

  for (const [rank, percent] of [
    [1, 10],
    [2, 20],
    [3, 30],
  ] as const) {
    const each = Math.ceil((price * (100 - percent)) / 100);

    for (const type of ["faction-outpost", "caretaker-lodge"] as const)
      it(`rank ${rank}: ${percent}% less gold at a ${type}`, () => {
        const s = at(
          type,
          { creature: "goblin" },
          [{ id: "silver-tongue", rank }],
          100000,
        );
        s.sites["x"]!.players = [0]; // the lodge's errand is done
        const o = siteOptions(s, hero(s), obj(s))[0]!;
        const n = Number(o.id.split(":")[1]);
        expect(n).toBeGreaterThan(1);
        expect(o.reason).toBe(`Silver Tongue ${rank}: ${percent}% less gold`);
        const after = ok(useSite(s, "hero-0", "x", o.id)).state;
        expect(gold(s) - gold(after)).toBe(n * each);
        expect(describeObject(s, 0, obj(s), "hero-0").join(" ")).toContain(
          `for ${each} gold each (Silver Tongue ${rank}: ${percent}% less gold)`,
        );
      });

    it(`rank ${rank}: the same purse hires as many as the lower price allows`, () => {
      const s = at(
        "faction-outpost",
        { creature: "goblin" },
        [{ id: "silver-tongue", rank }],
        each * 2,
      );
      expect(siteOptions(s, hero(s), obj(s))[0]!.id).toBe("hire:2");
      const after = ok(useSite(s, "hero-0", "x", "hire:2")).state;
      expect(gold(after)).toBe(0);
    });
  }

  it("a hero without it pays the full price, with no reason given", () => {
    const s = at("faction-outpost", { creature: "goblin" }, [], price * 2 - 1);
    const o = siteOptions(s, hero(s), obj(s))[0]!;
    expect(o.id).toBe("hire:1");
    expect(o.reason).toBeUndefined();
  });

  it("discounts a stray hut's own hiring price", () => {
    const full = at("stray-hut", { creature: "wolf-rider" }, [], 100000);
    const cheap = cloneState(full);
    hero(cheap).skills = [{ id: "silver-tongue", rank: 3 }];
    const [option] = siteOptions(full, hero(full), obj(full));
    const n = Number(option!.id.split(":")[1]);
    const each = (s: GameState): number =>
      (gold(s) - gold(ok(useSite(s, "hero-0", "x", `hire:${n}`)).state)) / n;
    expect(each(cheap)).toBe(Math.ceil((each(full) * 70) / 100));
  });
});

describe("Packrat: selling at a tollhouse", () => {
  const art = ARTIFACT_LIST.find((a) => a.kind === "worn" && a.value > 0)!;
  const sale = (rank: number): { paid: number[]; reason?: string } => {
    const s = at(
      "tollhouse",
      { pool: [art.id] },
      rank === 0 ? [] : [{ id: "packrat", rank }],
      0,
    );
    hero(s).backpack = [art.id];
    hero(s).scrolls = ["mend"];
    const options = siteOptions(s, hero(s), obj(s)).filter((o) =>
      o.id.startsWith("sell"),
    );
    const paid = options.map((o) => {
      const got = gold(ok(useSite(s, "hero-0", "x", o.id)).state);
      expect(o.label).toContain(`for ${got} gold`);
      return got;
    });
    const reason = options[0]?.reason;
    return { paid, ...(reason === undefined ? {} : { reason }) };
  };

  it("pays half without Packrat 2, three quarters with it", () => {
    const plain = sale(0);
    expect(plain.paid[0]).toBe(Math.floor(art.value / 2));
    expect(plain.reason).toBeUndefined();
    expect(sale(1)).toEqual(plain);
    for (const rank of [2, 3]) {
      const better = sale(rank);
      expect(better.paid[0]).toBe(Math.floor((art.value * 75) / 100));
      expect(better.paid[1]).toBeGreaterThan(plain.paid[1]!);
      expect(better.reason).toBe(`Packrat ${rank}: 75% of its value`);
    }
  });
});
