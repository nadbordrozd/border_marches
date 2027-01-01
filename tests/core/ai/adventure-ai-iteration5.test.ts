/**
 * The adventure AI's iteration-5 decisions (bead bzc.324.1) on small
 * hand-built states: threats measured by the walk, one army in a town, no
 * one-way trips, garrisons behind heroes, and thinking time as counted
 * work. Whole matches belong to the simulation tier (tools/sim/match.ts).
 */
import { describe, expect, it } from "vitest";
import { AdventureAi, rehearseTurn } from "../../../src/core/ai/index.ts";
import { TURN_LIMIT_MS } from "../../../src/core/ai/adventure-ai.ts";
import { reachFor } from "../../../src/core/ai/reach.ts";
import {
  armyFv,
  fastPredictedMs,
  fastSpentMs,
  FightOracle,
  heroPower,
} from "../../../src/core/ai/strength.ts";
import { walkField, walkFrom } from "../../../src/core/ai/threat.ts";
import {
  aiStep,
  battleSetup,
  newGame,
  type ArmySlots,
  type BattleResolver,
  type GameAction,
  type GameEvent,
  type GameState,
  type PlayerController,
} from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { OBJECT_TYPES } from "../../../src/data/objectTypes.ts";
import {
  buildMap,
  field,
  heroStart,
  monster,
  pickup,
  town,
} from "../game/helpers.ts";

registerSpells();

/** The attacker always wins, losing a tenth of every stack. */
const winSome: BattleResolver = (setup) => ({
  winner: "attacker",
  attacker: setup.attacker.stacks.map((s) => Math.ceil(s.count * 0.9)),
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

function allSeen(s: GameState): GameState {
  return {
    ...s,
    players: s.players.map((p) => ({
      ...p,
      explored: p.explored.map(() => true),
    })),
  };
}

/** The heroes moved (a map may not start two objects on one cell). */
function standing(s: GameState, ...at: Array<[number, number]>): GameState {
  return {
    ...s,
    heroes: s.heroes.map((h, i) => {
      const [x, y] = at[i] ?? [h.x, h.y];
      return { ...h, x, y };
    }),
  };
}

function withArmies(s: GameState, ...armies: ArmySlots[]): GameState {
  return {
    ...s,
    heroes: s.heroes.map((h, i) => ({ ...h, army: armies[i] ?? h.army })),
  };
}

function turnActions(
  s: GameState,
  ai: PlayerController,
  resolver: BattleResolver = winSome,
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

function waystone(x: number, y: number, exit: [number, number]): MapObject {
  return {
    id: "stone",
    kind: OBJECT_TYPES["one-way-waystone"].kind,
    x,
    y,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: { type: "one-way-waystone", exit },
  };
}

/** A wall of mountains down column `x`, open only in the last row. */
function walled(width: number, height: number, x: number): string[] {
  return field(width, height).map((row, y) =>
    y === height - 1 ? row : `${row.slice(0, x)}M${row.slice(x + 1)}`,
  );
}

describe("how far a rival is (threat.ts)", () => {
  const goal = { x: 2, y: 0 };

  it("walks round the mountains the player knows, not over them", () => {
    const s = newGame(buildMap(walled(9, 20, 4), [heroStart(0, 0)]));
    const seen = s.players[0]!.explored.map(() => true);
    const walk = walkFrom(walkField(s, seen, goal, 1000), 9, 6, 0);
    // Four cells away as the crow flies; down the wall and back up.
    expect(walk).toBeGreaterThan(3500);
    // Ground never seen might be open: the fear stays.
    const blind = seen.map(() => false);
    expect(walkFrom(walkField(s, blind, goal, 1000), 9, 6, 0)).toBe(400);
    // A way the player *knows* needs ground it has seen.
    const known = walkField(s, blind, goal, 1000, {
      limit: Infinity,
      knownTo: 0,
    });
    expect(walkFrom(known, 9, 6, 0)).toBe(Infinity);
  });

  it("lets a stack in the pass bar a weak rival, not a strong one", () => {
    const rows = field(9, 3).map((row, y) =>
      y === 1 ? row : `${row.slice(0, 4)}M${row.slice(5)}`,
    );
    const s = newGame(
      buildMap(rows, [heroStart(0, 0), monster("m1", 4, 1, "goblin", 100)]),
    );
    const seen = s.players[0]!.explored.map(() => true);
    const guard = armyFv(army(["goblin", 100]));
    const at = { x: 1, y: 1 };
    expect(walkFrom(walkField(s, seen, at, guard), 9, 7, 1)).toBe(Infinity);
    expect(walkFrom(walkField(s, seen, at, guard * 2), 9, 7, 1)).toBe(600);
  });

  it("does not keep the main hero home from a rival behind a mountain", () => {
    const at = (rows: string[]): GameState =>
      withArmies(
        allSeen({
          ...newGame(
            buildMap(rows, [
              town("t0", 2, 0, 0),
              heroStart(1, 0, 0),
              heroStart(7, 0, 1),
              town("t1", 8, 0, 1),
              pickup("gold", 0, 9, { resource: "gold", amount: 1000 }),
            ]),
          ),
          day: 10,
        }),
        army(["squire", 20]),
        army(["squire", 60]),
      );
    const took = (s: GameState): boolean =>
      turnActions(s, fast()).state.collected.includes("gold");
    expect(took(at(walled(9, 24, 4)))).toBe(true);
    expect(took(at(field(9, 24)))).toBe(false);
  });
});

describe("one army in a town", () => {
  it("joins the garrison to the main hero against a rival in reach", () => {
    const base = newGame(
      buildMap(field(16, 8), [
        town("t0", 2, 2, 0),
        heroStart(3, 3, 0),
        heroStart(9, 2, 1),
        town("t1", 15, 7, 1),
      ]),
    );
    const s0 = withArmies(
      standing(allSeen({ ...base, day: 10 }), [2, 2]),
      army(["squire", 30]),
      army(["squire", 50]),
    );
    const s: GameState = {
      ...s0,
      towns: {
        ...s0.towns,
        t0: { ...s0.towns["t0"]!, garrison: army(["longbowman", 40]) },
      },
    };
    // Apart they are weaker than the rival, together stronger.
    expect(heroPower(s.heroes[0]!)).toBeLessThan(heroPower(s.heroes[1]!));
    const { actions } = turnActions(s, fast());
    expect(actions[0]).toMatchObject({
      type: "transfer",
      args: { from: { army: "garrison" }, to: { army: "hero" } },
    });
  });

  it("counts the garrison that fights after the hero in its town", () => {
    const attacks = (garrison: ArmySlots): boolean => {
      const base = newGame(
        buildMap(field(10, 5), [
          heroStart(2, 2, 0),
          town("t0", 0, 0, 0),
          town("t1", 6, 2, 1),
          heroStart(7, 3, 1),
        ]),
      );
      const s0 = withArmies(
        standing(allSeen({ ...base, day: 20 }), [2, 2], [6, 2]),
        army(["squire", 60]),
        army(["squire", 20]),
      );
      const s: GameState = {
        ...s0,
        towns: { ...s0.towns, t1: { ...s0.towns["t1"]!, garrison } },
      };
      return turnActions(s, fast()).events.some((e) => e.type === "battle");
    };
    expect(attacks(army())).toBe(true);
    expect(attacks(army(["squire", 100]))).toBe(false);
  });
});

describe("one-way waystones", () => {
  /** The near side, a wall, and land beyond it only the stone leads to. */
  const rows = field(30, 9).map((r) => `${r.slice(0, 8)}M${r.slice(9)}`);
  const start = (squires: number): GameState => {
    const s = newGame(
      buildMap(rows, [
        town("t0", 1, 1, 0),
        heroStart(2, 4, 0),
        waystone(4, 4, [20, 4]),
        heroStart(29, 0, 1),
      ]),
    );
    return withArmies(
      {
        ...s,
        players: s.players.map((p) => ({
          ...p,
          explored: p.explored.map((_, i) => i % 30 < 9),
        })),
      },
      army(["squire", squires]),
    );
  };

  it("an army stays on the side of its towns, a scout may look", () => {
    const x = (squires: number): number =>
      turnActions(start(squires), fast()).state.heroes[0]!.x;
    expect(x(60)).toBeLessThan(8);
    expect(x(1)).toBeGreaterThan(8);
  });

  it("an army does not attack from one either", () => {
    // The stack beside the stone would carry the winner away (XL seed 31:
    // the goblins' main hero, day 7).
    const s0 = start(60);
    const map = {
      ...s0.map,
      objects: [...s0.map.objects, monster("m1", 5, 4, "goblin", 5)],
    };
    const s: GameState = {
      ...s0,
      map,
      monsters: {
        m1: { id: "m1", creature: "goblin" as never, count: 5, x: 5, y: 4 },
      } as unknown as GameState["monsters"],
    };
    const { state } = turnActions(s, fast());
    expect(Object.keys(state.monsters)).toEqual([]);
    expect(state.heroes[0]!.x).toBeLessThan(8);
  });

  it("an army takes a two-way one only where it can step off and back", () => {
    const beyond = (count: number): boolean => {
      const twin = (id: string, x: number, y: number): MapObject => ({
        ...waystone(x, y, [0, 0]),
        id,
        data: { type: "two-way-waystone", pair: "p" },
      });
      const s = allSeen(
        newGame(
          buildMap(rows, [
            town("t0", 1, 1, 0),
            heroStart(2, 4, 0),
            twin("a", 4, 4),
            twin("b", 20, 4),
            // A weak stack best attacked from the near stone's cell.
            monster("m0", 5, 4, "goblin", 5),
            // Four stacks whose zones cover every cell round the twin.
            monster("m1", 18, 4, "goblin", count),
            monster("m2", 22, 4, "goblin", count),
            monster("m3", 20, 2, "goblin", count),
            monster("m4", 20, 6, "goblin", count),
            pickup("gold", 20, 8, { resource: "gold", amount: 5000 }),
            heroStart(29, 0, 1),
          ]),
        ),
      );
      const poor: GameState = {
        ...withArmies(s, army(["squire", 40])),
        players: s.players.map((p) => ({
          ...p,
          explored: p.explored.map(() => true),
          resources: { ...p.resources, gold: 0 },
        })),
        towns: {
          ...s.towns,
          t0: { ...s.towns["t0"]!, garrison: army(), dwellings: {} },
        },
      };
      return turnActions(poor, fast()).state.heroes[0]!.x > 8;
    };
    expect(beyond(5)).toBe(true);
    expect(beyond(400)).toBe(false);
  });

  it("no route is planned through one that is closed to the hero", () => {
    const s = allSeen(start(60));
    const hero = s.heroes[0]!;
    const exit = 4 * 30 + 20;
    expect(reachFor(s, hero, 3000).cost.has(exit)).toBe(true);
    const shut = reachFor(s, hero, 3000, new Set(), { carried: () => false });
    expect(shut.cost.has(exit)).toBe(false);
  });
});

describe("a guess about a fight", () => {
  const battle = (s: GameState, id: string) =>
    ({ kind: "monster", objectId: id, heroId: s.heroes[0]!.id }) as const;
  /** Wins cheaply against forty goblins, dearly against thirty. */
  const uneven: BattleResolver = (setup) => {
    const few = setup.defender.stacks.reduce((n, x) => n + x.count, 0) < 35;
    return {
      winner: "attacker",
      attacker: setup.attacker.stacks.map((x) =>
        Math.ceil(x.count * (few ? 0.2 : 0.95)),
      ),
      defender: setup.defender.stacks.map(() => 0),
      rounds: 5,
    };
  };
  const two = (): GameState =>
    withArmies(
      allSeen(
        newGame(
          buildMap(field(30, 8), [
            town("t0", 0, 0, 0),
            heroStart(2, 1, 0),
            heroStart(29, 7, 1),
            monster("m1", 28, 1, "goblin", 40),
            monster("m2", 5, 4, "goblin", 30),
          ]),
        ),
      ),
      army(["squire", 40]),
    );

  it("is fought out before the army marches in on it", () => {
    const s = two();
    const oracle = new FightOracle(uneven);
    oracle.estimate(s, battle(s, "m1"));
    const guess = oracle.guess(s, battle(s, "m2"));
    expect(guess?.simulated).toBe(false);
    expect(guess!.lossShare).toBeLessThan(0.3);
    expect(oracle.confirm(s, battle(s, "m2"))?.lossShare).toBeCloseTo(0.8, 1);
    // From then on the guess is the fight itself; nothing is fought twice.
    expect(oracle.guess(s, battle(s, "m2"))?.simulated).toBe(true);
    expect(oracle.simulations).toBe(2);
  });

  it("keeps the main hero from marching into the bad one", () => {
    const facing = (count: number): GameState => {
      const s = withArmies(
        allSeen(
          newGame(
            buildMap(field(30, 8), [
              town("t0", 0, 0, 0),
              heroStart(2, 1, 0),
              heroStart(29, 7, 1),
              monster("m1", 5, 4, "goblin", count),
            ]),
          ),
        ),
        army(["squire", 40]),
      );
      return {
        ...s,
        towns: {
          ...s.towns,
          t0: { ...s.towns["t0"]!, garrison: army(), dwellings: {} },
        },
        players: s.players.map((p) => ({
          ...p,
          resources: { ...p.resources, gold: 0 },
        })),
      };
    };
    const fights = (ai: AdventureAi, count: number): boolean =>
      turnActions(facing(count), ai, uneven).events.some(
        (e) => e.type === "battle",
      );
    const ai = new AdventureAi({ resolver: uneven });
    expect(fights(ai, 40)).toBe(true);
    expect(fights(ai, 30)).toBe(false);
  });

  it("is still checked before a march when the turn's budget is spent", () => {
    // Bead bzc.324.3: it stood before, and an army marched on a guess.
    const s = two();
    const oracle = new FightOracle(uneven);
    oracle.budget = 0;
    expect(oracle.estimate(s, battle(s, "m2"))?.sure).toBe(false);
    expect(oracle.simulations).toBe(0);
    expect(oracle.confirm(s, battle(s, "m2"))?.simulated).toBe(true);
  });
});

describe("a pile beside the way", () => {
  it("does not write off the pile the hero was walking to", () => {
    const s = allSeen(
      newGame(
        buildMap(field(60, 5), [
          town("t0", 0, 4, 0),
          heroStart(1, 2, 0),
          heroStart(59, 4, 1),
          pickup("big", 9, 2, { resource: "gold", amount: 1000 }),
          pickup("small", 5, 3, { resource: "gold", amount: 300 }),
        ]),
      ),
    );
    const poor: GameState = {
      ...s,
      players: s.players.map((p) => ({
        ...p,
        resources: { ...p.resources, gold: 0 },
      })),
      // Nothing at home to fetch first.
      towns: {
        ...s.towns,
        t0: { ...s.towns["t0"]!, garrison: army(), dwellings: {} },
      },
    };
    const { state } = turnActions(poor, fast());
    expect([...state.collected].sort()).toEqual(["big", "small"]);
  });
});

describe("a vow against some creatures", () => {
  it("troops the main hero may not take stay with their hero", () => {
    // The rules refuse them, and a refused action ends the whole turn.
    const s0 = allSeen(
      newGame(
        buildMap(field(30, 5), [
          town("t0", 0, 4, 0),
          heroStart(5, 2, 0),
          heroStart(29, 4, 1),
        ]),
      ),
    );
    const main = {
      ...s0.heroes[0]!,
      feats: ["vow-of-flesh-and-blood"],
      army: army(["squire", 60]),
    };
    const other = {
      ...s0.heroes[0]!,
      id: "hero-b",
      x: 6,
      feats: [],
      army: army(["winder", 5], ["squire", 5]),
    };
    const s: GameState = {
      ...s0,
      heroes: [main, other, ...s0.heroes.slice(1)],
    };
    const { state } = turnActions(s, fast());
    const of = (id: string): string[] =>
      state.heroes
        .find((h) => h.id === id)!
        .army.flatMap((x) => (x === null ? [] : [x.creature]));
    expect(of(main.id)).not.toContain("winder");
    // The rest of its troops were handed over.
    expect(of("hero-b")).not.toContain("squire");
    expect(of("hero-b")).toContain("winder");
  });
});

describe("thinking time is counted work", () => {
  /** Five stacks a side that fight to the last allowed round. */
  const crowd = (goblins = 150): GameState => {
    const guards = Array.from({ length: 24 }, (_, i) =>
      monster(
        `m${i}`,
        3 + (i % 8) * 3,
        2 + Math.floor(i / 8) * 4,
        "goblin",
        goblins + i,
      ),
    );
    const s = allSeen(
      newGame(
        buildMap(field(30, 14), [
          town("t0", 0, 0, 0),
          heroStart(1, 1, 0),
          heroStart(29, 13, 1),
          ...guards,
        ]),
      ),
    );
    return withArmies(
      s,
      army(["squire", 30], ["longbowman", 30], ["friar", 10], ["goblin", 60]),
    );
  };

  it("charges a battle for the rounds it went on", () => {
    const s = crowd();
    const battle = {
      kind: "monster",
      objectId: "m0",
      heroId: s.heroes[0]!.id,
    } as const;
    const setup = battleSetup({ ...s, pendingBattle: battle })!;
    const spend = (rounds: number): number => {
      const oracle = new FightOracle((x) => ({ ...winSome(x), rounds }), {
        costOf: fastPredictedMs,
        spent: fastSpentMs,
      });
      oracle.estimate(s, battle);
      return oracle.simCost;
    };
    expect(spend(5)).toBeCloseTo(fastPredictedMs(setup), 5);
    expect(spend(15)).toBeCloseTo(3 * fastPredictedMs(setup), 5);
  });

  it("a turn stops simulating at its limit, whatever the battles cost", () => {
    for (const level of ["easy", "normal", "hard"] as const) {
      let spent = 0;
      let longest = 0;
      const slow: BattleResolver = (setup) => {
        const cost = fastSpentMs(setup, 15);
        spent += cost;
        longest = Math.max(longest, cost);
        return { ...winSome(setup), rounds: 15 };
      };
      const ai = new AdventureAi({
        resolver: slow,
        difficulty: level,
        families: false,
      });
      turnActions(crowd(), ai);
      expect(spent).toBeGreaterThan(0);
      // At most one battle past the limit, never more. (The budget alone
      // bounded it until bead bzc.324.3: an army that marches is checked
      // even when that is spent.)
      expect(spent).toBeLessThanOrEqual(TURN_LIMIT_MS + longest);
    }
  });

  it("the first turn after a saved game is loaded simulates less", () => {
    /** Counted cost of the battles in a turn that would like three of 200. */
    const simulated = (day: number, played = false): number => {
      const ai = new AdventureAi({
        resolver: winSome,
        difficulty: "hard",
        families: false,
        simCost: () => 200,
      });
      if (played) turnActions({ ...crowd(70), day: day - 1 }, ai);
      const before = ai.simCost;
      turnActions({ ...crowd(70), day }, ai);
      return ai.simCost - before;
    };
    // The browser has not compiled the code yet (bead bzc.324.3).
    expect(simulated(2)).toBe(400);
    // A game played from its start on keeps the usual budget.
    expect(simulated(1)).toBe(600);
    expect(simulated(2, true)).toBe(600);
  });

  it("a rehearsed turn runs a step at a time and changes nothing", () => {
    const s = { ...crowd(12), day: 2 };
    const saved = JSON.stringify(s);
    const plain = turnActions(s, new AdventureAi({ resolver: winSome }));
    let fought = 0;
    const counted: BattleResolver = (x) => {
      fought++;
      return winSome(x);
    };
    const steps = [...rehearseTurn(s, counted)].length;
    // It plays the turn, battles included, and leaves the game as it was.
    expect(steps).toBeGreaterThan(3);
    expect(fought).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toBe(saved);
    const after = turnActions(s, new AdventureAi({ resolver: winSome }));
    expect(after.actions).toEqual(plain.actions);
  });

  it("a turn stops at its limit of work; the towns are still run", () => {
    const run = (
      workLimit: number,
    ): { work: number; fights: number; actions: GameAction[] } => {
      const ai = new AdventureAi({ resolver: winSome, workLimit });
      const { actions, events } = turnActions(crowd(12), ai);
      const fights = events.filter((e) => e.type === "battle").length;
      return { work: ai.planned() + ai.simCost + fights * 90, fights, actions };
    };
    const free = run(Infinity);
    expect(free.fights).toBeGreaterThan(2);
    const short = run(free.work / 3);
    // The last decision may run over the limit, never a whole turn more.
    expect(short.work).toBeLessThan(free.work * 0.75);
    expect(short.fights).toBeLessThan(free.fights);
    expect(short.actions.some((a) => a.type === "build")).toBe(true);
    expect(short.actions.at(-1)?.type).toBe("end-turn");
    // The limit counts work, so the same turn is played every time.
    expect(run(free.work / 3)).toEqual(short);
  });
});
