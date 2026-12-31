// The painted tavern and recruiting yard (bead border_marches-bzc.322.4):
// what the innkeeper says and who sits where, how many figures stand for a
// stock, and what a dwelling on the map offers. The pictures and presses
// are checked in tests/ui/town-check.mjs --part=rooms.
import { describe, expect, it } from "vitest";
import type { MapObject } from "../../src/core/map/types.ts";
import { OBJECT_TYPES } from "../../src/data/objectTypes.ts";
import { MAX_HEROES } from "../../src/data/players.ts";
import { addLead } from "../../src/core/game/leads.ts";
import { siteDialogModel } from "../../src/ui/dialog-kinds.ts";
import { companySize } from "../../src/ui/muster.ts";
import { arrivals } from "../../src/ui/town-recruit.ts";
import { tavernRumours, tavernView } from "../../src/ui/town-tavern.ts";
import { field, gameOn, town } from "../core/game/helpers.ts";

/** A site on the map. */
function site(
  id: string,
  type: keyof typeof OBJECT_TYPES,
  x: number,
  y: number,
  data: Record<string, unknown> = {},
): MapObject {
  return {
    id,
    kind: OBJECT_TYPES[type].kind,
    x,
    y,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type, ...data },
  };
}

/** A human town with a garrison gate, its owner rich, on day 3. */
function start() {
  const s = gameOn(field(16, 9), [town("t", 6, 5, 0)], 1, 1);
  const me = s.players[0]!;
  me.resources = { gold: 9000, wood: 20, ore: 20, essence: 5 };
  me.tavern.offer = ["skarn", "bartholomew"];
  me.tavern.retreated = [];
  s.day = 3;
  return s;
}

describe("the tavern", () => {
  it("seats the week's heroes and says when new ones come", () => {
    const view = tavernView(start(), "t")!;
    expect(view.guests.map((g) => g.def.id)).toEqual(["skarn", "bartholomew"]);
    expect(view.guests[0]!.rank).toBe("Warlord, level 1");
    expect(view.reason).toBeNull();
    expect(view.talk.at(-1)).toBe("New faces come in 5 days.");
  });

  it("puts a hero back from battle first, with the level they had", () => {
    const s = start();
    const old = structuredClone(s.heroes[0]!);
    s.heroes.push({
      ...old,
      id: "back",
      defId: "mogra",
      alive: false,
      level: 7,
    });
    s.players[0]!.tavern.retreated = [{ heroId: "back", refreshesLeft: 2 }];
    const [first] = tavernView(s, "t")!.guests;
    expect(first!.def.id).toBe("mogra");
    expect(first!.retreated).toBe(true);
    expect(first!.rank).toMatch(/level 7$/);
  });

  it("says why nobody can be hired", () => {
    const gate = start();
    Object.assign(gate.heroes[0]!, { x: 6, y: 5 });
    expect(tavernView(gate, "t")!.reason).toMatch(/town gate/);
    const poor = start();
    poor.players[0]!.resources.gold = 2499;
    expect(tavernView(poor, "t")!.reason).toMatch(/2500 gold/);
    const many = start();
    for (let i = 1; i < MAX_HEROES; i++)
      many.heroes.push({ ...structuredClone(many.heroes[0]!), id: `h${i}` });
    const view = tavernView(many, "t")!;
    expect(view.reason).toMatch(/the most you can lead/);
    expect(view.talk[0]).toBe(view.reason);
  });

  it("has nobody some weeks, and no reason to give", () => {
    const s = start();
    s.players[0]!.tavern.offer = [null, null];
    const view = tavernView(s, "t")!;
    expect(view.guests).toEqual([]);
    expect(view.reason).toBeNull();
    expect(view.talk[0]).toMatch(/Nobody/);
  });

  it("retells the rumours the player was told, by the names of places", () => {
    const s = start();
    expect(tavernRumours(s, 0)).toEqual([]);
    s.map.objects.push(site("c", "buried-cache", 12, 5));
    addLead(s, 0, "c", { x: 10, y: 3, w: 5, h: 5 });
    const [told] = tavernRumours(s, 0);
    expect(told).toMatch(/^They say a cache lies buried .+\.$/);
    expect(tavernView(s, "t")!.talk).toContain(told);
  });
});

describe("the yard", () => {
  it("shows a few, a group or a crowd", () => {
    expect([0, 1, 3, 4, 9, 10, 1240].map(companySize)).toEqual([
      1, 1, 1, 2, 2, 3, 3,
    ]);
  });

  it("says how many more come, and when", () => {
    const view = {
      building: "squires-hall",
      name: "Squires' Hall",
      creature: "squire",
      tier: 1,
      built: true,
      available: 3,
      growth: 14,
      poster: 0,
    } as const;
    expect(arrivals(view, 3)).toBe("+14 a week, next in 5 days");
    expect(arrivals({ ...view, poster: 4 }, 7)).toBe(
      "+14 a week, +4 from the Recruiting Poster, next tomorrow",
    );
  });
});

describe("a dwelling on the map", () => {
  const visit = (gold: number, stock = 5) => {
    const s = gameOn(
      field(8, 3),
      [site("d", "faction-outpost", 4, 1, { creature: "goblin" })],
      1,
      1,
    );
    s.sites["d"] = { owner: 0, stock, stockWeek: 1 };
    s.players[0]!.resources.gold = gold;
    return s;
  };
  const hireOf = (s: ReturnType<typeof visit>) =>
    siteDialogModel(
      s,
      s.heroes[0]!,
      s.map.objects.find((o) => o.id === "d")!,
      "Faction Outpost: 5.",
      true,
    ).hire;

  it("offers as many as wait and can be paid, on its own ground", () => {
    const all = hireOf(visit(9000))!;
    expect(all).toMatchObject({
      creature: "goblin",
      waiting: 5,
      max: 5,
      reason: null,
      terrain: "grass",
    });
    expect(hireOf(visit((all.each.gold ?? 0) * 2))!.max).toBe(2);
  });

  it("says why there is none to be had", () => {
    expect(hireOf(visit(0))!.reason).toBe("Not enough gold for one.");
    expect(hireOf(visit(9000, 0))!.reason).toMatch(/^None left this week/);
    const s = visit(9000);
    s.heroes[0]!.army = s.heroes[0]!.army.map((_, i) => ({
      creature: i % 2 === 0 ? "squire" : "friar",
      count: 1,
    }));
    expect(hireOf(s)!.reason).toMatch(/^No free slot in .+'s army\.$/);
  });
});
