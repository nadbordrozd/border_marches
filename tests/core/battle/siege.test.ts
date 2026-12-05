/**
 * Siege battles, part 1 (docs/design/SIEGE.md, bead bzc.255): walls, the
 * gate, breaches, the moat, the towers, the halved shots over the walls,
 * fliers, the catapult and its aim, and the AI taking a walled town.
 */
import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  autoCatapultTarget,
  autoPlay,
  catapultHits,
  computeBreakdown,
  createBattle,
  hexIndex,
  previewAttack,
  reachableHexes,
  towerTarget,
} from "../../../src/core/battle/index.ts";
import type {
  BattleArmySetup,
  BattleEvent,
  BattleSetup,
  BattleState,
  SiegePieceId,
  SiegeSetup,
} from "../../../src/core/battle/index.ts";
import { siegeField } from "../../../src/core/battle/siege.ts";
import {
  BOMB_CHUCKER,
  GOBLIN,
  OGRE,
  ORC_BRUTE,
  SKELETON,
  TROLL,
  dummy,
} from "./fixtures.ts";
import { stack } from "./helpers.ts";

const at = (col: number, row: number) => ({ col, row });

function army(
  stacks: BattleArmySetup["stacks"],
  extra: Partial<BattleArmySetup> = {},
): BattleArmySetup {
  return { hero: null, stacks, ...extra };
}

function siegeBattle(
  siege: SiegeSetup,
  attacker: BattleArmySetup["stacks"],
  defender: BattleArmySetup["stacks"],
  seed = 1,
): { state: BattleState; events: readonly BattleEvent[] } {
  const setup: BattleSetup = {
    seed,
    obstacles: [],
    siege,
    attacker: army(attacker),
    defender: army(defender),
  };
  return createBattle(setup);
}

/** The state with one piece's HP set (test surgery). */
function withHp(state: BattleState, id: SiegePieceId, hp: number): BattleState {
  const siege = state.siege!;
  return {
    ...state,
    siege: {
      ...siege,
      pieces: siege.pieces.map((p) => (p.id === id ? { ...p, hp } : p)),
    },
  };
}

function reaches(state: BattleState, id: string, col: number, row: number) {
  return reachableHexes(state, id).has(hexIndex(at(col, row)));
}

/** Every active stack Defends until round `round` has started. */
function toRound(
  state: BattleState,
  round: number,
): { state: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let cur = state;
  while (cur.round < round && cur.winner === null) {
    const step = applyAction(cur, {
      type: "defend",
      stackId: cur.activeStackId!,
    });
    events.push(...step.events);
    cur = step.state;
  }
  return { state: cur, events };
}

/** A seed whose catapult throw hits (or misses) in `round`. */
function seedWhere(round: number, hit: boolean): number {
  for (let seed = 1; ; seed++)
    if (catapultHits(seed, round) === hit) return seed;
}

const WALKER = dummy({ id: "walker", speed: 12 });

describe("the siege field (SIEGE.md 3)", () => {
  it("lays four sections and a gate on column 11, a moat at fort 2, towers at fort 3", () => {
    const f1 = siegeField({ fortLevel: 1 })!;
    expect(f1.wallCol).toBe(11);
    expect(
      f1.pieces.map((p) => [p.id, p.hexes.map((h) => h.row), p.hp]),
    ).toEqual([
      ["wall-0", [0, 1, 2], 2],
      ["wall-1", [3, 4], 2],
      ["gate", [5], 2],
      ["wall-2", [6, 7], 2],
      ["wall-3", [8, 9, 10], 2],
    ]);
    expect(f1.pieces.every((p) => p.hexes.every((h) => h.col === 11))).toBe(
      true,
    );
    expect(f1.moat).toEqual([]);
    expect(f1.towers).toEqual([]);
    const f2 = siegeField({ fortLevel: 2 })!;
    expect(f2.pieces.every((p) => p.hp === 3 && p.maxHp === 3)).toBe(true);
    // The moat column but the causeway before the gate.
    expect(f2.moat.map((h) => [h.col, h.row])).toEqual(
      [0, 1, 2, 3, 4, 6, 7, 8, 9, 10].map((r) => [10, r]),
    );
    const f3 = siegeField({ fortLevel: 3, towerHarm: 40 })!;
    expect(f3.towers).toEqual([
      { id: "tower-top", hex: at(11, 0), piece: "wall-0", harm: 40 },
      { id: "tower-bottom", hex: at(11, 10), piece: "wall-3", harm: 40 },
    ]);
    expect(siegeField({ fortLevel: 0 })).toBeNull();
    expect(siegeField(undefined)).toBeNull();
  });

  it("keeps seeded obstacles off the wall and moat columns and stacks off the wall", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { state } = createBattle({
        seed,
        siege: { fortLevel: 2 },
        attacker: army([{ creature: GOBLIN, count: 5 }]),
        defender: army([{ creature: GOBLIN, count: 5 }]),
      });
      expect(
        state.ground.some((g) => g.hex.col === 10 || g.hex.col === 11),
      ).toBe(false);
    }
    expect(() =>
      siegeBattle(
        { fortLevel: 1 },
        [{ creature: GOBLIN, count: 5 }],
        [{ creature: GOBLIN, count: 5, hex: at(11, 2) }],
      ),
    ).toThrow(/on the wall/);
  });

  it("has no siege on a sea layout", () => {
    const { state } = createBattle({
      seed: 3,
      layout: "deck",
      siege: { fortLevel: 3, towerHarm: 30 },
      attacker: army([{ creature: GOBLIN, count: 5 }]),
      defender: army([{ creature: GOBLIN, count: 5 }]),
    });
    expect(state.siege).toBeUndefined();
  });
});

describe("walls and gate (SIEGE.md 4)", () => {
  const { state } = siegeBattle(
    { fortLevel: 2 },
    [{ creature: WALKER, count: 5, hex: at(9, 5) }],
    [{ creature: WALKER, count: 5, hex: at(13, 5) }],
  );

  it("walls block attackers: nothing inside is reachable while they stand", () => {
    const reach = reachableHexes(state, "a0");
    for (const i of reach.keys()) expect(i % 15).toBeLessThan(11);
    expect(
      actionError(state, { type: "move", stackId: "a0", to: at(12, 5) }),
    ).toBe("destination not reachable");
  });

  it("the gate lets defenders through, never attackers", () => {
    expect(reaches(state, "a0", 11, 5)).toBe(false);
    expect(reaches(state, "d0", 11, 5)).toBe(true);
    expect(reaches(state, "d0", 10, 5)).toBe(true);
    // Walls block the defenders too.
    expect(reaches(state, "d0", 11, 4)).toBe(false);
  });

  it("a fallen piece is rubble anyone walks over", () => {
    const open = withHp(state, "gate", 0);
    expect(reaches(open, "a0", 11, 5)).toBe(true);
    expect(reaches(open, "a0", 13, 4)).toBe(true);
    const breach = withHp(state, "wall-1", 0);
    expect(reaches(breach, "a0", 11, 4)).toBe(true);
    expect(reaches(breach, "a0", 11, 5)).toBe(false);
  });
});

describe("the moat (SIEGE.md 4)", () => {
  const MIST = dummy({ id: "mist-walker", speed: 6, abilities: ["mist"] });
  const base = siegeBattle(
    { fortLevel: 2 },
    [
      { creature: WALKER, count: 5, hex: at(7, 1) },
      { creature: MIST, count: 5, hex: at(8, 8) },
    ],
    [{ creature: WALKER, count: 5, hex: at(13, 1) }],
  ).state;
  const breached = withHp(base, "wall-0", 0);

  it("entering the moat ends the walk; a walk may start in it", () => {
    expect(reaches(breached, "a0", 10, 1)).toBe(true);
    expect(reaches(breached, "a0", 11, 1)).toBe(false);
    expect(reaches(breached, "a0", 12, 1)).toBe(false);
    const inMoat = {
      ...breached,
      stacks: breached.stacks.map((s) =>
        s.id === "a0" ? { ...s, hex: at(10, 1) } : s,
      ),
    };
    expect(reaches(inMoat, "a0", 11, 1)).toBe(true);
    expect(reaches(inMoat, "a0", 12, 0)).toBe(true);
  });

  it("costs 3 Defense to a stack standing in it, but not to a flier", () => {
    const placed = {
      ...breached,
      stacks: breached.stacks.map((s) =>
        s.id === "a0"
          ? { ...s, hex: at(10, 1) }
          : s.id === "a1"
            ? { ...s, hex: at(10, 2) }
            : s,
      ),
    };
    const hit = (id: string) =>
      computeBreakdown({
        state: placed,
        attacker: stack(placed, "d0"),
        defender: stack(placed, id),
        kind: "melee",
        hexesMoved: 0,
      });
    expect(hit("a0").defenseModifiers).toContainEqual(
      expect.objectContaining({ source: "moat", amount: -3 }),
    );
    expect(hit("a0").defense).toBe(WALKER.defense - 3);
    expect(hit("a1").defenseModifiers.some((m) => m.source === "moat")).toBe(
      false,
    );
  });

  it("fliers cross the walls and the moat but cannot stand on a wall", () => {
    expect(reaches(base, "a1", 12, 8)).toBe(true);
    expect(reaches(base, "a1", 13, 7)).toBe(true);
    expect(reaches(base, "a1", 11, 8)).toBe(false);
  });
});

describe("shots over the walls (SIEGE.md 7)", () => {
  const SHOOTER = dummy({ id: "archer", speed: 7, shots: 10, damage: 3 });
  const field = (siege?: SiegeSetup) =>
    createBattle({
      seed: 1,
      obstacles: [],
      ...(siege ? { siege } : {}),
      attacker: army([{ creature: SHOOTER, count: 20, hex: at(3, 5) }]),
      defender: army([
        {
          creature: dummy({ id: "pikes", speed: 2 }),
          count: 20,
          hex: at(13, 4),
        },
        { creature: { ...SHOOTER, speed: 6 }, count: 20, hex: at(13, 6) },
      ]),
    }).state;

  it("halve an attacker's shot from outside at a stack inside", () => {
    const walled = field({ fortLevel: 1 });
    const open = field();
    const shot = { type: "shoot", stackId: "a0", targetId: "d0" } as const;
    const w = previewAttack(walled, shot);
    const o = previewAttack(open, shot);
    expect(w.strike?.breakdown.abilityMultipliers).toContainEqual(
      expect.objectContaining({ source: "siege-walls", percent: 50 }),
    );
    expect(w.damage).toBe(Math.floor(o.damage / 2));
  });

  it("cost a defender shooting out nothing", () => {
    // The defenders' shooter acts after the attacker's: the attacker waits.
    const walled = field({ fortLevel: 1 });
    const next = applyAction(walled, { type: "defend", stackId: "a0" }).state;
    expect(next.activeStackId).toBe("d1");
    const w = previewAttack(next, {
      type: "shoot",
      stackId: "d1",
      targetId: "a0",
    });
    expect(
      w.strike?.breakdown.abilityMultipliers.some(
        (m) => m.source === "siege-walls",
      ),
    ).toBe(false);
  });
});

describe("the catapult (SIEGE.md 5)", () => {
  it("throws at the gate at every round start, 75% hits by a seeded roll", () => {
    const seed = seedWhere(1, true);
    const { state, events } = siegeBattle(
      { fortLevel: 1 },
      [{ creature: WALKER, count: 5, hex: at(2, 5) }],
      [{ creature: WALKER, count: 5, hex: at(13, 5) }],
      seed,
    );
    const throws = events.filter((e) => e.type === "catapult");
    expect(throws).toHaveLength(1);
    expect(throws[0]).toMatchObject({
      target: "gate",
      aimed: false,
      hit: true,
      hpAfter: 1,
      rule: "siege:catapult",
    });
    expect(state.siege!.pieces.find((p) => p.id === "gate")!.hp).toBe(1);
    const miss = seedWhere(1, false);
    const missed = siegeBattle(
      { fortLevel: 1 },
      [{ creature: WALKER, count: 5, hex: at(2, 5) }],
      [{ creature: WALKER, count: 5, hex: at(13, 5) }],
      miss,
    );
    expect(missed.events.find((e) => e.type === "catapult")).toMatchObject({
      hit: false,
      hpAfter: 2,
    });
    let hits = 0;
    for (let round = 1; round <= 400; round++)
      if (catapultHits(12345, round)) hits++;
    expect(hits / 400).toBeGreaterThan(0.68);
    expect(hits / 400).toBeLessThan(0.82);
  });

  it("breaks a piece at 0 HP: wallDown, rubble, the way in open", () => {
    const seed = seedWhere(2, true);
    const start = siegeBattle(
      { fortLevel: 1 },
      [{ creature: WALKER, count: 5, hex: at(9, 5) }],
      [{ creature: WALKER, count: 5, hex: at(13, 5) }],
      seed,
    ).state;
    const { state, events } = toRound(withHp(start, "gate", 1), 2);
    const down = events.find((e) => e.type === "wallDown");
    expect(down).toMatchObject({
      piece: "gate",
      hexes: [at(11, 5)],
      towers: [],
    });
    const cause = events.find((e) => e.type === "catapult")!;
    expect(down!.cause).toBe(cause.index);
    expect(state.siege!.pieces.find((p) => p.id === "gate")!.hp).toBe(0);
    expect(reaches(state, "a0", 12, 5)).toBe(true);
  });

  it("the attacker may aim it: a free choice that keeps the turn", () => {
    const seed = seedWhere(2, true);
    const { state } = siegeBattle(
      { fortLevel: 2 },
      [{ creature: WALKER, count: 5, hex: at(2, 5) }],
      [{ creature: dummy({ id: "slow", speed: 2 }), count: 5, hex: at(13, 5) }],
      seed,
    );
    expect(state.activeStackId).toBe("a0");
    const aim = applyAction(state, {
      type: "aimCatapult",
      stackId: "a0",
      target: "wall-3",
    });
    expect(aim.state.siege!.aim).toBe("wall-3");
    expect(aim.state.activeStackId).toBe("a0");
    expect(aim.events.map((e) => e.type)).toEqual(["catapultAim"]);
    const { events } = toRound(aim.state, 2);
    expect(events.find((e) => e.type === "catapult")).toMatchObject({
      target: "wall-3",
      aimed: true,
      hit: true,
      hpAfter: 2,
    });
    // Back to the automatic choice.
    const auto = applyAction(aim.state, {
      type: "aimCatapult",
      stackId: "a0",
      target: null,
    }).state;
    expect(auto.siege!.aim).toBeNull();
  });

  it("only the attacker aims, and only at a standing piece", () => {
    const { state } = siegeBattle(
      { fortLevel: 1 },
      [{ creature: dummy({ id: "slow", speed: 2 }), count: 5, hex: at(2, 5) }],
      [{ creature: WALKER, count: 5, hex: at(13, 5) }],
    );
    expect(state.activeStackId).toBe("d0");
    expect(
      actionError(state, {
        type: "aimCatapult",
        stackId: "d0",
        target: "gate",
      }),
    ).toBe("only the attacker has a catapult");
    const after = applyAction(state, { type: "defend", stackId: "d0" }).state;
    expect(after.activeStackId).toBe("a0");
    expect(
      actionError(withHp(after, "wall-2", 0), {
        type: "aimCatapult",
        stackId: "a0",
        target: "wall-2",
      }),
    ).toBe("that wall piece is down");
    const open = createBattle({
      seed: 1,
      obstacles: [],
      attacker: army([{ creature: WALKER, count: 5 }]),
      defender: army([{ creature: GOBLIN, count: 5 }]),
    }).state;
    expect(
      actionError(open, { type: "aimCatapult", stackId: "a0", target: "gate" }),
    ).toBe("there is no siege");
  });

  it("aims by itself at the gate, then at the section nearest the strongest walker", () => {
    const { state } = siegeBattle(
      { fortLevel: 1 },
      [
        { creature: GOBLIN, count: 5, hex: at(3, 1) },
        { creature: OGRE, count: 5, hex: at(6, 9) },
        // A stronger shooter does not lead the way in.
        { creature: BOMB_CHUCKER, count: 400, hex: at(2, 2) },
      ],
      [{ creature: GOBLIN, count: 5, hex: at(13, 5) }],
    );
    expect(autoCatapultTarget(state)).toBe("gate");
    expect(autoCatapultTarget(withHp(state, "gate", 0))).toBe("wall-3");
  });
});

describe("the towers (SIEGE.md 6)", () => {
  const BIG = dummy({ id: "big", hp: 60, attack: 12, defense: 10, damage: 12 });

  it("each shoots once a round at the attacker it hurts most, as Harm", () => {
    const { state, events } = siegeBattle(
      { fortLevel: 3, towerHarm: 40 },
      [
        { creature: GOBLIN, count: 30, hex: at(1, 2) },
        { creature: BIG, count: 4, hex: at(1, 8) },
      ],
      [{ creature: GOBLIN, count: 10, hex: at(13, 5) }],
    );
    const shots = events.filter((e) => e.type === "towerShot");
    expect(shots.map((e) => e.type === "towerShot" && e.tower)).toEqual([
      "tower-top",
      "tower-bottom",
    ]);
    const harms = events.filter((e) => e.type === "harm");
    expect(harms).toHaveLength(2);
    for (const [i, h] of harms.entries()) {
      expect(h).toMatchObject({ x: 40, rule: "siege:tower" });
      expect(h.cause).toBe(shots[i]!.index);
    }
    const target = (shots[0] as Extract<BattleEvent, { type: "towerShot" }>)
      .targetId;
    expect(target).toBe("a1");
    // Two shots of 40 Harm took 80 of its 240 HP: one creature and 20 HP.
    expect(stack(state, "a1")).toMatchObject({ count: 3, topHp: 40 });
  });

  it("a tower is knocked out when its section falls", () => {
    const start = siegeBattle(
      { fortLevel: 3, towerHarm: 40 },
      [{ creature: GOBLIN, count: 30, hex: at(1, 2) }],
      [{ creature: GOBLIN, count: 10, hex: at(13, 5) }],
    ).state;
    const { events } = toRound(withHp(start, "wall-0", 0), 2);
    const shots = events.filter((e) => e.type === "towerShot");
    expect(shots.map((e) => e.type === "towerShot" && e.tower)).toEqual([
      "tower-bottom",
    ]);
  });

  it("picks the most valuable HP it can take, ties to the stronger stack", () => {
    const { state } = siegeBattle(
      { fortLevel: 3, towerHarm: 40 },
      [
        { creature: GOBLIN, count: 2, hex: at(1, 2) },
        { creature: TROLL, count: 3, hex: at(1, 8) },
      ],
      [{ creature: GOBLIN, count: 10, hex: at(13, 5) }],
    );
    expect(towerTarget(state.stacks, 40)).toBe("a1");
    expect(
      towerTarget(
        state.stacks.filter((s) => s.side === "defender"),
        40,
      ),
    ).toBeNull();
  });
});

describe("the battle AI in a siege (SIEGE.md 8)", () => {
  it("breaks the gate, comes in through it and takes the town", () => {
    const { state } = createBattle({
      seed: 7,
      obstacles: [],
      siege: { fortLevel: 1 },
      attacker: army([
        { creature: OGRE, count: 8 },
        { creature: TROLL, count: 12 },
        { creature: BOMB_CHUCKER, count: 25 },
      ]),
      defender: army([
        { creature: GOBLIN, count: 30 },
        { creature: SKELETON, count: 20 },
        { creature: ORC_BRUTE, count: 4 },
      ]),
    });
    const played = autoPlay(state, { ai: "fast" });
    const events = played.events;
    expect(
      events.some((e) => e.type === "wallDown" && e.piece === "gate"),
    ).toBe(true);
    // The attacker's walkers came in (onto the gate's rubble or inside).
    const inside = events.some(
      (e) => e.type === "move" && e.stackId.startsWith("a") && e.to.col >= 11,
    );
    expect(inside).toBe(true);
    // Its shooters shot over the walls.
    expect(
      events.some(
        (e) =>
          e.type === "damage" &&
          e.sourceId === "a2" &&
          e.breakdown.abilityMultipliers.some(
            (m) => m.source === "siege-walls",
          ),
      ),
    ).toBe(true);
    expect(played.result.winner).toBe("attacker");
  });
});
