/**
 * The adventure AI's iteration-6 decisions (bead bzc.324.2) on small
 * hand-built states: coming back after a lost army, holding a town a rival
 * is near, and spending gold instead of saving it for ever. Whole matches
 * belong to the simulation tier (tools/sim/match.ts).
 */
import { describe, expect, it } from "vitest";
import {
  AdventureAi,
  armyFv,
  buildingRank,
  buildQueue,
  chooseBuild,
} from "../../../src/core/ai/index.ts";
import { holdFor, STOCK, waitFor } from "../../../src/core/ai/economy.ts";
import {
  aiStep,
  dailyIncome,
  heroesOf,
  newGame,
  type ArmySlots,
  type BattleResolver,
  type GameAction,
  type GameEvent,
  type GameState,
  type PlayerController,
  type TownState,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { townTree } from "../../../src/data/factions.ts";
import type { Resources } from "../../../src/data/types.ts";
import {
  buildMap,
  field,
  heroStart,
  mine,
  monster,
  pickup,
  town,
} from "../game/helpers.ts";

registerSpells();

/** The attacker always wins, keeping this share of every stack. */
const winning =
  (keep: number): BattleResolver =>
  (setup) => ({
    winner: "attacker",
    attacker: setup.attacker.stacks.map((s) => Math.ceil(s.count * keep)),
    defender: setup.defender.stacks.map(() => 0),
  });

const fast = (): AdventureAi => new AdventureAi({ resolver: null });

function army(...stacks: Array<[string, number]>): ArmySlots {
  const out: ArmySlots = [null, null, null, null, null, null, null];
  stacks.forEach(([creature, count], i) => {
    out[i] = { creature: creature as never, count };
  });
  return out;
}

function turnActions(
  s: GameState,
  ai: PlayerController,
  resolver: BattleResolver = winning(0.9),
): { actions: GameAction[]; events: GameEvent[]; state: GameState } {
  const actions: GameAction[] = [];
  const events: GameEvent[] = [];
  let state = s;
  for (let i = 0; i < 200; i++) {
    const step = aiStep(state, () => ai, resolver);
    if (step.action !== null) actions.push(step.action);
    events.push(...step.events);
    state = step.state;
    if (step.outcome !== "continue") break;
  }
  return { actions, events, state };
}

interface Side {
  x: number;
  army: ArmySlots;
  garrison?: ArmySlots;
}

/**
 * An open field, all of it seen: humans with a town at the west end and
 * undead with one at the east end. Nobody has gold or troops for hire.
 */
function duel(
  width: number,
  me: Side,
  foe: Side,
  extra: MapObject[] = [],
  gold = 0,
  home = 0,
): GameState {
  const s = newGame(
    buildMap(field(width, 5), [
      town("t0", home, 2, 0),
      heroStart(me.x === home ? home + 1 : me.x, 2, 0),
      town("t1", width - 1, 2, 1),
      heroStart(Math.min(width - 2, foe.x), 2, 1),
      ...extra,
    ]),
    {
      players: [
        { kind: "ai", faction: "humans" },
        { kind: "ai", faction: "undead" },
      ],
    },
  );
  const bare = (id: string, garrison: ArmySlots | undefined): TownState => ({
    ...s.towns[id]!,
    garrison: garrison ?? army(),
    dwellings: {},
    builtToday: true,
  });
  return {
    ...s,
    day: 20,
    players: s.players.map((p) => ({
      ...p,
      explored: p.explored.map(() => true),
      resources: { gold, wood: 0, ore: 0, essence: 0 },
    })),
    towns: { t0: bare("t0", me.garrison), t1: bare("t1", foe.garrison) },
    heroes: s.heroes.map((h) =>
      h.owner === 0
        ? { ...h, x: me.x, army: me.army }
        : { ...h, x: foe.x, army: foe.army },
    ),
  };
}

/** Player 0 sees only the columns west of `x`. */
function fogFrom(s: GameState, x: number): GameState {
  return {
    ...s,
    players: s.players.map((p) =>
      p.id === 0
        ? { ...p, explored: p.explored.map((_, i) => i % s.map.width < x) }
        : p,
    ),
  };
}

describe("after a lost army", () => {
  const scout = army(["squire", 1]);
  const strong = army(["vampire", 10]);
  const troops = army(["squire", 40]);

  it("hires a hero to lead the garrison, to the last coin", () => {
    // The scout stands days away: 2,500 gold, no cushion.
    const s = duel(
      60,
      { x: 45, army: scout, garrison: troops },
      { x: 58, army: strong },
      [],
      2500,
    );
    const { actions, state } = turnActions(s, fast());
    expect(actions.some((a) => a.type === "hire")).toBe(true);
    const best = Math.max(...heroesOf(state, 0).map((h) => armyFv(h.army)));
    expect(best).toBeGreaterThan(armyFv(troops) * 0.5);
  });

  it("does not when a hero can be there tomorrow, or leads an army", () => {
    const hires = (x: number, a: ArmySlots): boolean =>
      turnActions(
        duel(
          60,
          { x, army: a, garrison: troops },
          { x: 58, army: strong },
          [],
          2500,
        ),
        fast(),
      ).actions.some((y) => y.type === "hire");
    expect(hires(10, scout)).toBe(false);
    expect(hires(45, troops)).toBe(false);
  });

  it("takes the bigger half along though a rival is about", () => {
    /** Against a rival of `share` times the power of the two together. */
    const taken = (share: number): boolean => {
      const joined = armyFv(army(["squire", 50]));
      const vampires = Math.round(
        (joined * share) / armyFv(army(["vampire", 1])),
      );
      const s = duel(
        60,
        { x: 0, army: army(["squire", 10]), garrison: troops },
        { x: 28, army: army(["vampire", vampires]) },
      );
      return turnActions(s, fast()).actions.some(
        (a) => a.type === "transfer" && a.args.from.army === "garrison",
      );
    };
    expect(taken(1.8)).toBe(true);
    // Against ten times its power the garrison is better behind its walls.
    expect(taken(10)).toBe(false);
  });

  it("without a town takes one back though the rival stands near", () => {
    const s0 = duel(
      40,
      { x: 10, army: army(["squire", 60]) },
      { x: 4, army: army(["vampire", 14]) },
    );
    const s: GameState = {
      ...s0,
      towns: {
        ...s0.towns,
        t0: { ...s0.towns["t0"]!, owner: 1, garrison: army(["ghoul", 3]) },
      },
    };
    expect(turnActions(s, fast()).state.towns["t0"]!.owner).toBe(0);
  });
});

describe("a town only its hero holds", () => {
  const mine0 = army(["squire", 80]);

  /** The rival's main hero is a day and a half off, its scout at `x`. */
  const chase = (x: number): { fought: boolean; ends: number } => {
    const s0 = duel(
      60,
      { x: 0, army: mine0 },
      { x: 20, army: army(["vampire", 9]) },
    );
    const rival = s0.heroes.find((h) => h.owner === 1)!;
    const s: GameState = {
      ...s0,
      heroes: [
        ...s0.heroes,
        { ...rival, id: "scout", x, y: 2, army: army(["ghoul", 1]) },
      ],
    };
    const { events, state } = turnActions(s, fast());
    return {
      fought: events.some((e) => e.type === "battle"),
      ends: heroesOf(state, 0)[0]!.x,
    };
  };

  it("goes out after a scout only if it is back in the evening", () => {
    expect(chase(5)).toEqual({ fought: true, ends: 0 });
    expect(chase(11)).toEqual({ fought: false, ends: 0 });
  });

  it("stays for two days after the rival went into the fog", () => {
    const s = duel(
      60,
      { x: 0, army: mine0 },
      { x: 22, army: army(["vampire", 11]) },
      [mine("m", 25, 4, "gold")],
    );
    const evening = (day: number, seen: boolean): number => {
      const ai = fast();
      if (seen) ai.decide(s, 0);
      const later = fogFrom({ ...s, day }, 18);
      return heroesOf(turnActions(later, ai).state, 0)[0]!.x;
    };
    expect(evening(21, false)).toBeGreaterThan(0);
    expect(evening(21, true)).toBe(0);
    expect(evening(28, true)).toBeGreaterThan(0);
  });
});

describe("a capital under threat", () => {
  /** A rival a day away with `share` times the power of the hero at home. */
  const evening = (share: number): number => {
    const mine0 = army(["squire", 60]);
    const vampires = (armyFv(mine0) * share) / armyFv(army(["vampire", 1]));
    const s = duel(
      60,
      { x: 20, army: mine0 },
      { x: 34, army: army(["vampire", Math.round(vampires)]) },
      [],
      0,
      20,
    );
    return Math.abs(heroesOf(turnActions(s, fast()).state, 0)[0]!.x - 20);
  };

  it("is held by a hero nearly as strong, and left to a giant", () => {
    expect(evening(1.25)).toBe(0);
    expect(evening(4)).toBeGreaterThan(0);
  });

  it("keeps a guard against a rival seen ten days ago", () => {
    const left = (seen: boolean): number => {
      const s0 = duel(
        60,
        { x: 0, army: army(["squire", 80]), garrison: army(["squire", 40]) },
        { x: 25, army: army(["vampire", 12]) },
        [mine("m", 30, 4, "gold")],
      );
      const ai = fast();
      if (seen) ai.decide(s0, 0);
      const later = fogFrom({ ...s0, day: 30 }, 18);
      return armyFv(turnActions(later, ai).state.towns["t0"]!.garrison);
    };
    expect(left(true)).toBeGreaterThan(left(false));
  });
});

describe("a scout beside its main hero", () => {
  it("is no bait", () => {
    const s0 = duel(
      60,
      { x: 20, army: army(["squire", 60]) },
      { x: 32, army: army(["vampire", 25]) },
    );
    const rival = s0.heroes.find((h) => h.owner === 1)!;
    const s: GameState = {
      ...s0,
      heroes: [
        ...s0.heroes,
        { ...rival, id: "scout", x: 28, y: 2, army: army(["ghoul", 1]) },
      ],
    };
    const { events } = turnActions(s, fast());
    expect(events.some((e) => e.type === "battle")).toBe(false);
  });
});

describe("the last days of the week", () => {
  it("keeps a weak hero in its last town while a rival is about", () => {
    // Seen five days ago with three times the hero's power, now in the fog.
    const evening = (day: number, seen: boolean): number => {
      const s = duel(
        70,
        { x: 0, army: army(["squire", 30]) },
        { x: 35, army: army(["vampire", 14]) },
        [mine("m", 7, 4, "gold")],
      );
      const ai = fast();
      if (seen) ai.decide({ ...s, day: day - 5 }, 0);
      const later = fogFrom({ ...s, day }, 18);
      return heroesOf(turnActions(later, ai).state, 0)[0]!.x;
    };
    // Day 26 is the fifth of its week, day 23 the second.
    expect(evening(26, false)).toBeGreaterThan(0);
    expect(evening(26, true)).toBe(0);
    expect(evening(23, true)).toBeGreaterThan(0);
  });

  it("keeps the gold for the new week's troops, not for a hall", () => {
    // Everything ranked before the City Hall (5,000 gold) stands.
    const hall = townTree("humans")!.buildings["city-hall" as never]!;
    const before = Object.values(townTree("humans")!.buildings)
      .filter((d) => d !== undefined && buildingRank(d) < buildingRank(hall))
      .map((d) => d!.id);
    const builds = (day: number, count: number): boolean => {
      const s0 = duel(
        60,
        { x: 0, army: army(["squire", count]) },
        { x: 58, army: army(["ghoul", 1]) },
        [],
        5500,
      );
      const t0 = s0.towns["t0"]!;
      const s: GameState = {
        ...s0,
        day,
        players: s0.players.map((p) => ({
          ...p,
          resources: { gold: 5500, wood: 40, ore: 40, essence: 25 },
        })),
        towns: {
          ...s0.towns,
          t0: {
            ...t0,
            builtToday: false,
            buildings: [...before, "marketplace"] as never,
            dwellings: {
              knight: { level: 1, available: 0 },
              friar: { level: 1, available: 0 },
            } as never,
          },
        },
      };
      return turnActions(s, fast()).actions.some(
        (a) => a.type === "build" && a.building === "city-hall",
      );
    };
    // Without an army worth the name, on the last day of the week.
    expect(builds(21, 10)).toBe(false);
    // Early in the week, and with an army, it builds.
    expect(builds(16, 10)).toBe(true);
    expect(builds(21, 400)).toBe(true);
  });
});

describe("a week with nothing to do", () => {
  it("makes the main hero take a dearer fight", () => {
    const s = duel(
      30,
      { x: 1, army: army(["squire", 40]) },
      { x: 28, army: army(["vampire", 5]) },
      [
        monster("m1", 6, 2, "goblin", 40),
        pickup("gold", 7, 2, { resource: "gold", amount: 5000 }),
      ],
    );
    // Shut in by mountains with one stack that costs 35%.
    const rows = field(30, 5).map((r) => `${r.slice(0, 9)}M${r.slice(10)}`);
    const shut: GameState = {
      ...s,
      map: { ...s.map, cells: buildMap(rows, []).cells },
    };
    const resolver = winning(0.65);
    const ai = new AdventureAi({ resolver });
    const fought: number[] = [];
    let state = shut;
    for (let day = 20; day < 25; day++) {
      const r = turnActions({ ...state, day }, ai, resolver);
      if (r.events.some((e) => e.type === "battle")) fought.push(day);
      state = {
        ...r.state,
        currentPlayer: 0,
        heroes: r.state.heroes.map((h) => ({ ...h, mp: h.maxMp })),
      };
    }
    expect(fought[0]).toBeGreaterThan(21);
    expect(fought[0]).toBeLessThan(25);
  });
});

describe("idle gold", () => {
  /** An undead town with every building ranked before the parlour. */
  const undead = (
    resources: Resources,
    extra: readonly string[] = ["wailing-tower"],
    day = 22,
  ): GameState => {
    const s = newGame(
      buildMap(field(30, 5), [
        town("t0", 0, 2, 0),
        heroStart(20, 2, 0),
        mine("iron", 24, 0, "ore"),
        mine("wood", 24, 4, "wood"),
      ]),
      { players: [{ kind: "ai", faction: "undead" }] },
    );
    const t0 = s.towns["t0"]!;
    return {
      ...s,
      day,
      players: s.players.map((p) => ({
        ...p,
        resources: { ...resources },
        explored: p.explored.map(() => true),
      })),
      towns: {
        t0: {
          ...t0,
          garrison: army(),
          dwellings: {},
          buildings: [
            ...t0.buildings,
            "town-hall",
            "charnel-pit",
            "fort-1",
            ...extra,
          ] as TownState["buildings"],
        },
      },
    };
  };
  const parlour = townTree("undead")!.buildings["funeral-parlour" as never]!;

  it("puts up a Marketplace when no mine brings what is missing", () => {
    const s = undead({ gold: 5500, wood: 40, ore: 0, essence: 9 }, []);
    expect(waitFor(s, 0, parlour).days).toBe(Infinity);
    const choice = chooseBuild(s, s.towns["t0"]!);
    expect(choice.build).toBe("marketplace");
    expect(choice.saving?.id).toBe("wailing-tower");
    // Nothing is kept back for what cannot be had.
    expect(holdFor(s, 0, parlour)).toEqual({});
  });

  it("buys the ore as soon as the gold pays for both", () => {
    const has = ["wailing-tower", "marketplace", "city-hall"];
    // The parlour: 5,000 gold and 10 ore at 250.
    const s0 = undead({ gold: 7500, wood: 40, ore: 0, essence: 9 }, has);
    const second = { ...s0.heroes[0]!, id: "second", x: 25 };
    const s = { ...s0, heroes: [...s0.heroes, second] };
    const { actions } = turnActions(s, fast());
    expect(actions.slice(0, 2)).toEqual([
      { type: "trade", give: "gold", amount: 2500, get: "ore" },
      { type: "build", townId: "t0", building: "funeral-parlour" },
    ]);
  });

  it("builds something small now and then while it saves for long", () => {
    const tree = townTree("undead")!;
    const top = tree.buildings["royal-mausoleum" as never]!;
    const base = undead({ gold: 0, wood: 0, ore: 0, essence: 0 });
    const before = buildQueue(base.towns["t0"]!)
      .filter((d) => buildingRank(d) < buildingRank(top))
      .map((d) => d.id);
    const at = (daysOff: number, day: number) => {
      const s0 = undead(
        { gold: 0, wood: 40, ore: 40, essence: 25 },
        ["wailing-tower", ...before],
        day,
      );
      const gold = 25000 - daysOff * dailyIncome(s0, 0).gold;
      const s: GameState = {
        ...s0,
        players: s0.players.map((p) => ({
          ...p,
          resources: { ...p.resources, gold },
        })),
      };
      expect(waitFor(s, 0, top).days).toBe(daysOff);
      return chooseBuild(s, s.towns["t0"]!);
    };
    // Every third day while it is a week away, and it stays the aim.
    expect(at(8, 21).build).not.toBeNull();
    expect(at(8, 21).saving?.id).toBe("royal-mausoleum");
    expect(at(8, 22).build).toBeNull();
    // Never in the last days.
    expect(at(4, 21).build).toBeNull();
    expect(at(0, 21).build).toBe("royal-mausoleum");
  });

  it("hires for the hero at home while the hall is days away", () => {
    const hired = (gold: number): number => {
      const s0 = undead({ gold, wood: 40, ore: 40, essence: 25 }, [
        "wailing-tower",
        "magic-guild-1",
        "marketplace",
        "rot-cellar",
      ]);
      expect(chooseBuild(s0, s0.towns["t0"]!).saving?.id).toBe("city-hall");
      const t0 = s0.towns["t0"]!;
      const hero = {
        ...s0.heroes[0]!,
        x: 0,
        y: 2,
        army: army(["skeleton", 200]),
      };
      const s: GameState = {
        ...s0,
        heroes: [hero],
        towns: {
          t0: {
            ...t0,
            dwellings: { ghoul: { level: 1, available: 20 } } as never,
          },
        },
      };
      return turnActions(s, fast()).actions.reduce(
        (n, a) => n + (a.type === "recruit" ? a.count : 0),
        0,
      );
    };
    // The City Hall costs 5,000 and 1,000 gold a day come in.
    expect(hired(1500)).toBeGreaterThan(10);
    // Two days off: only what the hall can spare.
    expect(hired(3500)).toBeLessThan(hired(1500));
  });

  it("does not walk home for troops the town will not pay for", () => {
    /** What the hero, six cells off, thinks the way home is worth. */
    const worth = (extra: string[]): number => {
      const s0 = undead({ gold: 4500, wood: 40, ore: 40, essence: 25 }, [
        "wailing-tower",
        "magic-guild-1",
        "marketplace",
        "rot-cellar",
        ...extra,
      ]);
      const t0 = s0.towns["t0"]!;
      const s: GameState = {
        ...s0,
        heroes: [
          { ...s0.heroes[0]!, x: 6, y: 2, army: army(["skeleton", 110]) },
          { ...s0.heroes[0]!, id: "second", x: 28, army: army(["ghoul", 1]) },
        ],
        towns: {
          t0: {
            ...t0,
            dwellings: { ghoul: { level: 1, available: 60 } } as never,
          },
        },
      };
      let home = 0;
      const ai = new AdventureAi({
        resolver: null,
        note: (n) => {
          if (n.type === "goal" && n.key === "home:t0") home = n.value;
        },
      });
      turnActions(s, ai);
      return home;
    };
    // The City Hall is a day off, its gold is kept: only the guild's pages
    // are left to go for. With the hall built the troops are worth the way.
    expect(worth([])).toBeLessThan(1000);
    expect(worth(["city-hall"])).toBeGreaterThan(1000);
  });

  it("sells wood no building will ever ask for", () => {
    const rich = { gold: 100, wood: 200, ore: 5, essence: 0 };
    const sold = turnActions(undead(rich, ["marketplace"]), fast());
    expect(sold.actions[0]).toEqual({
      type: "trade",
      give: "wood",
      amount: 200 - STOCK.wood,
      get: "gold",
    });
    const none = turnActions(undead({ ...rich, gold: 0 }), fast());
    expect(none.actions.some((a) => a.type === "trade")).toBe(false);
  });

  it("goes for the mine its next building waits for", () => {
    const first = (wood: number, ore: number): string => {
      const s = undead({ gold: 0, wood, ore, essence: 9 });
      const { events } = turnActions(s, fast());
      const e = events.find((x) => x.type === "mine-flagged");
      return e === undefined ? "" : JSON.stringify(e);
    };
    expect(first(40, 0)).toContain("iron");
    expect(first(0, 40)).toContain('"wood');
  });
});
