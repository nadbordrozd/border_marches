/**
 * Guard competence (bead bzc.222): a map guard's melee stacks that a
 * player's archers shoot close in and attack instead of Defending at the
 * edge of the player's reach, on hand-built boards with today's creatures.
 *
 * Two causes, each with its own checks below:
 *
 * 1. The threat map counted an enemy shot alike wherever the stack waited,
 *    so waiting out of reach looked free (`underFire`, for any side the
 *    enemy out-shoots).
 * 2. A guard feared the player's melee reach for its first six rounds
 *    although the player need never come to it (`outshotGuardsAdvance`,
 *    as sea guards already did).
 *
 * The player's side plays like a cautious human: its shooters shoot, its
 * melee stacks strike what stands next to them and otherwise Defend.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  battleStatsFromCreature,
  canShoot,
  chooseAiAction,
  createBattle,
  creatureFightValue,
  evaluateFor,
  getStack,
  hexDistance,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type {
  AiWeights,
  BattleAction,
  BattleStackSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { patchStack } from "./helpers.ts";

registerSpells();

const at = (col: number, row: number): Hex => ({ col, row });
const MODES = ["full", "fast"] as const;
/** The AI as it was before bead bzc.222 (and without closing in, 321.7). */
const BEFORE: Partial<AiWeights> = {
  underFire: 0,
  outshotGuardsAdvance: 0,
  closeRound: 0,
};

function unit(
  id: CreatureId,
  count: number,
  hex: Hex,
  native = false,
): BattleStackSetup {
  return {
    creature: battleStatsFromCreature(getCreature(id)),
    count,
    hex,
    native,
  };
}

const fv = (id: CreatureId): number =>
  creatureFightValue(battleStatsFromCreature(getCreature(id)));

/**
 * A player army (the attacker, native stacks, no hero): Longbowmen behind
 * two Men-at-Arms, against a guard of `id` worth 0.8 of it in three stacks
 * on the far edge (the defender: no hero, no native stack). Before the fix
 * the faster guards walked to just outside the Men-at-Arms' reach and
 * Defended there while the Longbowmen shot them. With `native`, the same
 * stacks are an AI army's (not a neutral guard: only `underFire` applies).
 */
function guardBattle(id: CreatureId, native = false): BattleState {
  const player = [
    unit("longbowman", 20, at(0, 5), true),
    unit("man-at-arms", 12, at(1, 3), true),
    unit("man-at-arms", 12, at(1, 7), true),
  ];
  const playerFv = 20 * fv("longbowman") + 24 * fv("man-at-arms");
  const total = Math.max(3, Math.round((0.8 * playerFv) / fv(id)));
  const each = Math.floor(total / 3);
  return createBattle({
    seed: 1,
    obstacles: [],
    attacker: { hero: null, stacks: player },
    defender: {
      hero: null,
      stacks: [
        unit(id, each, at(14, 2), native),
        unit(id, each, at(14, 5), native),
        unit(id, total - 2 * each, at(14, 8), native),
      ],
    },
  }).state;
}

/** The cautious player: shoot, strike what is adjacent, else Defend. */
function playerAction(s: BattleState): BattleAction {
  const acts = legalActions(s);
  const self = getStack(s, s.activeStackId as string);
  const shot = acts.find((a) => a.type === "shoot");
  if (shot !== undefined) return shot;
  const strike = acts.find(
    (a) =>
      a.type === "attack" &&
      a.from.col === self.hex.col &&
      a.from.row === self.hex.row,
  );
  if (strike !== undefined) return strike;
  return acts.find((a) => a.type === "defend") ?? (acts[0] as BattleAction);
}

const nearestEnemy = (s: BattleState, id: string): number => {
  const me = getStack(s, id);
  let d = Infinity;
  for (const x of s.stacks)
    if (x.side !== me.side && x.count > 0)
      d = Math.min(d, hexDistance(x.hex, me.hex));
  return d;
};

interface Watch {
  /** The round of each guard stack's first attack. */
  readonly firstAttack: Map<string, number>;
  /**
   * Guard stack turns, while a player shooter can shoot, that Defend or
   * walk no nearer to the player: all of them, and the longest run of one
   * stack's. A Wait counts by what the stack does later in the round: a
   * line that Waits and then comes together closes in (bead bzc.321.7).
   */
  readonly passive: number;
  readonly passiveRun: number;
}

/** Plays `rounds` rounds: the guard by the AI, the player as above. */
function watch(
  start: BattleState,
  rounds: number,
  options: { mode: "full" | "fast"; weights?: Partial<AiWeights> },
): Watch {
  let s = start;
  const firstAttack = new Map<string, number>();
  const run = new Map<string, number>();
  let passive = 0;
  let passiveRun = 0;
  for (let i = 0; i < 400 && s.winner === null && s.round <= rounds; i++) {
    const a = getStack(s, s.activeStackId as string);
    if (a.side === "attacker") {
      s = applyAction(s, playerAction(s)).state;
      continue;
    }
    const underFire = s.stacks.some(
      (x) => x.side === "attacker" && x.count > 0 && canShoot(s, x.id),
    );
    const before = nearestEnemy(s, a.id);
    const round = s.round;
    const act = chooseAiAction(s, options);
    s = applyAction(s, act).state;
    if (act.type === "attack" && !firstAttack.has(a.id))
      firstAttack.set(a.id, round);
    const after =
      getStack(s, a.id).count > 0 ? nearestEnemy(s, a.id) : -Infinity;
    const idle =
      act.type === "defend" || (act.type === "move" && after >= before);
    if (act.type === "wait") continue;
    if (idle && underFire) {
      passive++;
      const r = (run.get(a.id) ?? 0) + 1;
      run.set(a.id, r);
      passiveRun = Math.max(passiveRun, r);
    } else if (!idle) run.set(a.id, 0);
  }
  return { firstAttack, passive, passiveRun };
}

/** Guard creatures of every faction and the strays, slow and fast. */
const GUARDS: readonly CreatureId[] = [
  "goblin",
  "orc-brute",
  "skeleton",
  "ghoul",
  "squire",
  "gummy-bear",
  "tinker",
  "caveman",
  "triceratops",
  "bellhop",
  "giant-crab",
];

describe("guards under fire close in (bead bzc.222)", () => {
  const closesIn = (id: CreatureId, native: boolean): void => {
    for (const mode of MODES) {
      const w = watch(guardBattle(id, native), 4, { mode });
      // At most one guard turn in four rounds is passive under fire (a
      // stack whose friend silences the shooter next may hold a turn).
      expect(w.passive, `${mode}: passive turns`).toBeLessThanOrEqual(1);
      expect(w.passiveRun, `${mode}: in a row`).toBeLessThanOrEqual(1);
      const first = Math.min(...w.firstAttack.values());
      expect(first, `${mode}: the first attack`).toBeLessThanOrEqual(4);
    }
  };

  it.each(GUARDS)("guard of %s: closes in, never waits under fire", (id) =>
    closesIn(id, false),
  );

  it.each(GUARDS)("AI army of %s: closes in too (underFire alone)", (id) =>
    closesIn(id, true),
  );

  it("before the fix the same stacks waited under fire", () => {
    // The board above shows the defect: with the old weights the faster
    // stacks stood off at the edge of the Men-at-Arms' reach and Defended
    // (once in four rounds, not twice, since long shots do half damage).
    for (const native of [false, true]) {
      const waited = GUARDS.filter(
        (id) =>
          watch(guardBattle(id, native), 4, { mode: "fast", weights: BEFORE })
            .passive >= 1,
      );
      expect(waited.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("the shots to come (underFire)", () => {
  /** Ten Orc Brutes (Speed 4) of the defender's against 25 Longbowmen. */
  const outshot = (): BattleState => {
    const s = createBattle({
      seed: 1,
      obstacles: [],
      attacker: {
        hero: null,
        stacks: [unit("longbowman", 25, at(0, 5), true)],
      },
      defender: {
        hero: null,
        stacks: [unit("orc-brute", 10, at(14, 5), true)],
      },
    }).state;
    return { ...s, activeStackId: "d0" };
  };

  it("walking toward the shooter is worth the turns of shots it saves", () => {
    const s = outshot();
    const value = (hex: Hex, weights: Partial<AiWeights> = {}): number =>
      evaluateFor(patchStack(s, "d0", { hex }), "defender", { weights });
    // From 14 hexes off (four turns at Speed 4) to 10 (three): one turn of
    // shots fewer.
    const gain = value(at(10, 5)) - value(at(14, 5));
    const plain =
      value(at(10, 5), { underFire: 0 }) - value(at(14, 5), { underFire: 0 });
    expect(gain).toBeGreaterThan(plain);
    // Next to the shooter it is silenced: no shots to come at all.
    expect(value(at(1, 5)) - value(at(1, 5), { underFire: 0 })).toBeCloseTo(
      0,
      6,
    );
  });

  it("a Defend now does not make the shots to come cheaper", () => {
    const s = outshot();
    const term = (b: BattleState): number =>
      evaluateFor(b, "defender", { weights: { underFire: 0 } }) -
      evaluateFor(b, "defender");
    expect(term(s)).toBeGreaterThan(0);
    const defended = patchStack(s, "d0", { defending: true });
    expect(term(defended)).toBeCloseTo(term(s), 6);
  });

  it("the side that out-shoots the enemy counts no shots to come", () => {
    const s = outshot();
    const v = (weights: Partial<AiWeights>): number =>
      evaluateFor(s, "attacker", { weights });
    expect(v({})).toBeCloseTo(v({ underFire: 0 }), 6);
  });

  it("an out-shot melee stack walks toward the shooter", () => {
    for (const mode of MODES) {
      const a = chooseAiAction(outshot(), { mode });
      expect(a.type).toBe("move");
      if (a.type === "move")
        expect(hexDistance(a.to, at(0, 5))).toBeLessThan(14);
    }
  });

  it("in reach of the shooter, it strikes the shooter", () => {
    const s = patchStack(outshot(), "d0", { hex: at(4, 5) });
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode })).toMatchObject({
        type: "attack",
        targetId: "a0",
      });
  });
});

describe("an out-shot guard fears no reach (outshotGuardsAdvance)", () => {
  it("it walks into the Men-at-Arms' reach toward the Longbowmen", () => {
    // Round 2, Goblins 9 hexes off: before the fix they stopped outside
    // the Men-at-Arms' reach, 7 hexes off or more, or Defended where they
    // stood (long shots, half damage, made that cheap; bead bzc.321.7).
    const s = until(guardBattle("goblin"), "d1", 2, BEFORE);
    const off = (a: BattleAction): number =>
      a.type === "move"
        ? nearestEnemy(patchStack(s, "d1", { hex: a.to }), "d1")
        : nearestEnemy(s, "d1");
    // Without closing in (bead bzc.321.7), which would Wait for the line
    // first: this rule alone.
    for (const mode of MODES) {
      const now = chooseAiAction(s, { mode, weights: { closeRound: 0 } });
      const old = chooseAiAction(s, { mode, weights: BEFORE });
      expect(off(old)).toBeGreaterThanOrEqual(7);
      expect(now.type).toBe("move");
      expect(off(now)).toBeLessThan(off(old));
    }
  });

  it("a guard with the better shooters keeps its fear", () => {
    const s = createBattle({
      seed: 1,
      obstacles: [],
      attacker: {
        hero: null,
        stacks: [unit("squire", 30, at(8, 5), true)],
      },
      defender: {
        hero: null,
        stacks: [
          unit("orc-brute", 10, at(12, 5)),
          unit("bomb-chucker", 20, at(14, 5)),
        ],
      },
    }).state;
    const fear = (b: BattleState): number =>
      evaluateFor(b, "defender", { weights: { enemyThreat: 0 } }) -
      evaluateFor(b, "defender");
    // The Squires reach the Brutes: the enemy-threat term counts.
    expect(fear(s)).toBeGreaterThan(0);
    // Out-shot (the Bomb Chuckers have no shots left), it fears nothing.
    const dry = patchStack(s, "d1", { shotsLeft: 0 });
    const squireShots = patchStack(dry, "a0", {
      creature: { ...getStack(dry, "a0").creature, shots: 4 },
      shotsLeft: 4,
    });
    expect(fear(squireShots)).toBeCloseTo(0, 6);
  });
});

/**
 * Plays on until `id` is active in round `round`: the player as above, the
 * guard by the AI.
 */
function until(
  s: BattleState,
  id: string,
  round: number,
  weights: Partial<AiWeights> = {},
): BattleState {
  let cur = s;
  for (
    let i = 0;
    i < 80 && (cur.activeStackId !== id || cur.round < round);
    i++
  ) {
    const a = getStack(cur, cur.activeStackId as string);
    cur = applyAction(
      cur,
      a.side === "attacker"
        ? playerAction(cur)
        : chooseAiAction(cur, { weights }),
    ).state;
  }
  expect(cur.activeStackId).toBe(id);
  expect(cur.round).toBe(round);
  return cur;
}
