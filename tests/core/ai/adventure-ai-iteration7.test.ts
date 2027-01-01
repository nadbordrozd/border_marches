/**
 * The adventure AI's iteration-7 decisions (bead bzc.324.3) on small
 * hand-built states: which fights it picks, week two, and gold that waited
 * for the dearest dwelling. Whole matches belong to the simulation tier
 * (tools/sim/match.ts).
 */
import { describe, expect, it } from "vitest";
import { createBattleResolver } from "../../../src/core/battle/index.ts";
import {
  AdventureAi,
  buildingRank,
  buildQueue,
  chooseBuild,
  FightOracle,
} from "../../../src/core/ai/index.ts";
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
import { townTree } from "../../../src/data/factions.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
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
    towns: {
      ...s.towns,
      t0: bare("t0", me.garrison),
      t1: bare("t1", foe.garrison),
    },
    heroes: s.heroes.map((h) =>
      h.owner === 0
        ? { ...h, x: me.x, army: me.army }
        : { ...h, x: foe.x, army: foe.army },
    ),
  };
}

const far: Side = {
  x: 28,
  army: army(["skeleton", 5]),
  garrison: army(["skeleton", 300]),
};
/** What a fight with one stack is about. */
const purse = (x: number, y: number): MapObject =>
  pickup("gold", x, y, { resource: "gold", amount: 4000 });

describe("which fights it picks", () => {
  /** A fight costs a fifth of the army; fewer than 35 men lose. */
  const tiring: BattleResolver = (setup) => {
    const men = setup.attacker.stacks.reduce((n, s) => n + s.count, 0);
    return men < 35
      ? {
          winner: "defender",
          attacker: setup.attacker.stacks.map(() => 0),
          defender: setup.defender.stacks.map((s) => s.count),
        }
      : winning(0.8)(setup);
  };

  it("guesses close to what the quick battle says", () => {
    const real = createBattleResolver({ ai: "fast" });
    let off = 0;
    let wrong = 0;
    const cases = [
      ["squire", 40, "goblin", 70],
      ["squire", 40, "goblin", 60],
      ["squire", 60, "skeleton", 60],
      ["longbowman", 40, "goblin", 70],
      ["skeleton", 80, "squire", 40],
      ["goblin", 90, "squire", 40],
    ] as const;
    for (const [mine, n, theirs, m] of cases) {
      const s = duel(30, { x: 2, army: army([mine, n]) }, far, [
        monster("m1", 12, 2, theirs, m),
      ]);
      const oracle = new FightOracle(real);
      const fight = {
        kind: "monster",
        objectId: "m1",
        heroId: "hero-0",
      } as const;
      const guess = oracle.guess(s, fight)!;
      const fought = oracle.confirm(s, fight)!;
      off += Math.abs(guess.lossShare - fought.lossShare);
      if (guess.win !== fought.win) wrong++;
    }
    expect(off / cases.length).toBeLessThan(0.15);
    expect(wrong).toBe(0);
  });

  it("fights a battle again once the hero's mana is gone", () => {
    const oracle = new FightOracle(winning(0.8));
    const s = duel(30, { x: 2, army: army(["squire", 40]) }, far, [
      monster("m1", 12, 2, "goblin", 60),
    ]);
    const fight = {
      kind: "monster",
      objectId: "m1",
      heroId: "hero-0",
    } as const;
    const spent: GameState = {
      ...s,
      heroes: s.heroes.map((h) => ({ ...h, mana: h.mana + 20 })),
    };
    oracle.confirm(s, fight);
    oracle.confirm(s, fight);
    expect(oracle.simulations).toBe(1);
    oracle.confirm(spent, fight);
    expect(oracle.simulations).toBe(2);
  });

  /**
   * A purse behind a stack; `flanked`: the stack is one of five across the
   * field, so that whoever beats one is attacked by the next.
   */
  const guardedPurse = (flanked: boolean): GameState =>
    duel(30, { x: 2, army: army(["squire", 40]) }, far, [
      monster("m2", 8, 2, "goblin", 45),
      ...(flanked ? [0, 1, 3, 4] : []).map((y) =>
        monster(`m${y}`, 8, y, "goblin", 45),
      ),
      purse(9, 2),
    ]);
  const play = (s: GameState): GameState =>
    turnActions(s, new AdventureAi({ resolver: tiring }), tiring).state;

  it("counts what the first of two stacks leaves of the army", () => {
    // Alone the stack costs 8 men of 40; the 32 left lose to the next.
    expect(play(guardedPurse(false)).monsters["m2"]).toBeUndefined();
    const after = play(guardedPurse(true));
    expect(after.monsters["m2"]).toBeDefined();
    expect(heroesOf(after, 0)[0]?.army[0]?.count).toBe(40);
  });

  it("looks round the corner before it strikes", () => {
    const s = guardedPurse(true);
    // Only the first stack and the purse are in sight.
    const after = play({
      ...s,
      players: s.players.map((p) => ({
        ...p,
        explored: p.explored.map(
          (_, i) => i % 30 < 8 || (i % 30 < 10 && Math.floor(i / 30) === 2),
        ),
      })),
    });
    expect(after.monsters["m2"]).toBeDefined();
    expect(heroesOf(after, 0)[0]?.army[0]?.count).toBe(40);
  });

  /** The same state with a wall in these columns, open only in row 2. */
  const walled = (
    s: GameState,
    columns: (x: number) => boolean,
  ): GameState => ({
    ...s,
    map: {
      ...s.map,
      cells: s.map.cells.map((c, i) =>
        columns(i % s.map.width) && Math.floor(i / s.map.width) !== 2
          ? { ...c, obstacle: "mountain" as const }
          : c,
      ),
    },
  });

  it("counts the guards of the place whose door it fights from", () => {
    const cottage: MapObject = {
      id: "cottage",
      kind: "bank",
      x: 7,
      y: 2,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: {
        type: "gingerbread-cottage",
        value: 1000,
        guard: [{ creature: "goblin", count: 45 }],
      },
    };
    const s = duel(30, { x: 2, army: army(["squire", 40]) }, far, [
      monster("m2", 8, 2, "goblin", 45),
      cottage,
      purse(9, 2),
    ]);
    const after = play(walled(s, (x) => x === 7 || x === 8));
    // One of the two, never both on one day.
    expect(heroesOf(after, 0)[0]?.army[0]?.count).toBeGreaterThanOrEqual(32);
  });

  it("does not step into a guarded town for the view", () => {
    // The town's gate is the only cell with new ground in sight.
    const s = duel(30, { x: 2, army: army(["squire", 1]) }, far, [
      town("t2", 10, 2, null),
    ]);
    const after = play({
      ...walled(s, (x) => x >= 4 && x < 26),
      towns: {
        ...s.towns,
        t2: { ...s.towns["t2"]!, garrison: army(["goblin", 100]) },
      },
      players: s.players.map((p) => ({
        ...p,
        explored: p.explored.map((_, i) => i % 30 < 12),
      })),
    });
    expect(heroesOf(after, 0).some((h) => h.id === "hero-0")).toBe(true);
  });

  it("does not flee into a guarded town", () => {
    // West of the scout the corridor ends at the gate, east comes a rival.
    const s = duel(
      30,
      { x: 11, army: army(["squire", 1]) },
      { x: 17, army: army(["vampire", 20]) },
      [town("t2", 10, 2, null)],
    );
    const after = play({
      ...walled(s, (x) => x >= 4 && x < 26),
      towns: {
        ...s.towns,
        t2: { ...s.towns["t2"]!, garrison: army(["goblin", 100]) },
      },
    });
    expect(heroesOf(after, 0).some((h) => h.id === "hero-0")).toBe(true);
  });
});

/**
 * One undead town with its main hero in it or 20 cells off, twenty ghouls and
 * eight banshees for hire.
 */
function realm(
  day: number,
  gold: number,
  heroHome: boolean,
  buildings: string[],
  extra: MapObject[] = [],
  squad: ArmySlots = army(["skeleton", 300]),
  ore = 40,
): GameState {
  const s = newGame(
    buildMap(field(30, 5), [
      town("t0", 0, 2, 0),
      heroStart(20, 2, 0),
      ...extra,
    ]),
    { players: [{ kind: "ai", faction: "undead" }] },
  );
  const t0 = s.towns["t0"]!;
  return {
    ...s,
    day,
    players: s.players.map((p) => ({
      ...p,
      resources: { gold, wood: 40, ore, essence: 25 },
      explored: p.explored.map(() => true),
    })),
    // Four heroes, the most a player wants: nobody is hired.
    heroes: s.heroes.flatMap((h) => [
      { ...h, x: heroHome ? 0 : 20, army: squad },
      ...[25, 26, 27].map((x) => ({
        ...h,
        id: `scout-${x}`,
        x,
        army: army(["skeleton", 1]),
      })),
    ]),
    towns: {
      t0: {
        ...t0,
        garrison: army(),
        buildings: [...t0.buildings, ...buildings] as TownState["buildings"],
        dwellings: {
          ghoul: { available: 20, remainder: 0 },
          banshee: { available: 8, remainder: 0 },
        } as never,
      },
    },
  };
}
/** Everything up to the Funeral Parlour (5,000 gold). */
const upToParlour = [
  "town-hall",
  "charnel-pit",
  "fort-1",
  "wailing-tower",
  "city-hall",
  "marketplace",
  "rot-cellar",
];
const playTurn = (s: GameState): GameAction[] =>
  turnActions(s, new AdventureAi({ resolver: null })).actions;

describe("week two", () => {
  it("hires for the hero who is leaving before it builds", () => {
    const of = (s: GameState): { hired: number; built: string[] } => {
      const actions = playTurn(s);
      return {
        hired: actions.reduce(
          (n, a) => n + (a.type === "recruit" ? a.count : 0),
          0,
        ),
        built: actions.flatMap((a) => (a.type === "build" ? [a.building] : [])),
      };
    };
    // 5,500 gold: the parlour or the troops, not both.
    expect(of(realm(9, 5500, true, upToParlour))).toEqual({
      hired: 28,
      built: [],
    });
    // Enough for both, or nobody there to lead them away: it builds.
    expect(of(realm(9, 9500, true, upToParlour)).built).toEqual([
      "funeral-parlour",
    ]);
    expect(of(realm(9, 5500, false, upToParlour)).built).toEqual([
      "funeral-parlour",
    ]);
    // Income pays the troops back.
    expect(
      of(
        realm(
          9,
          5500,
          true,
          upToParlour.filter((b) => b !== "city-hall"),
        ),
      ).built,
    ).toEqual(["city-hall"]);
  });

  it("leaves a dear mine guard to next week's troops", () => {
    const takes = (day: number, share: number): boolean => {
      const s = realm(
        day,
        0,
        false,
        ["town-hall", "charnel-pit", "fort-1"],
        [mine("iron", 24, 0, "ore"), monster("m1", 24, 1, "goblin", 60)],
        army(["skeleton", 120]),
        0,
      );
      const resolver = winning(1 - share);
      const { state } = turnActions(s, new AdventureAi({ resolver }), resolver);
      return state.monsters["m1"] === undefined;
    };
    expect(takes(9, 0.25)).toBe(true);
    expect(takes(13, 0.25)).toBe(false);
    expect(takes(13, 0.15)).toBe(true);
    // In week one the mine is worth more than the men.
    expect(takes(6, 0.25)).toBe(true);
  });
});

describe("saving for the dearest dwelling", () => {
  it("hires in the meantime, and holds back only in the last days", () => {
    const tree = townTree("undead")!;
    const top = tree.buildings["royal-mausoleum" as never]!;
    const before = buildQueue(realm(23, 0, false, []).towns["t0"]!)
      .filter((d) => buildingRank(d) < buildingRank(top))
      .map((d) => d.id);
    /** Recruits hired on a Tuesday with this much gold, the hero away. */
    const hired = (gold: number): number => {
      const s = realm(23, gold, false, before);
      expect(chooseBuild(s, s.towns["t0"]!).saving?.id).toBe("royal-mausoleum");
      return playTurn(s).reduce(
        (n, a) => n + (a.type === "recruit" ? a.count : 0),
        0,
      );
    };
    const income = dailyIncome(realm(23, 0, false, before), 0).gold;
    expect(hired(25000 - 4 * income)).toBe(28);
    expect(hired(25000 - 2 * income)).toBe(0);
  });
});
