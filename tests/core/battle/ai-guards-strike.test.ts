/**
 * Guards never stand off (bead bzc.321.4): a neutral guard's stack with an
 * enemy in reach attacks it, on hand-built battles against a hero who
 * holds still. Before, 41 Orc Brutes stood beside 41 Squires from round 6
 * to round 15, Defending, and won on the round limit: the one-turn search
 * counts the retaliation in full against the first stack to strike and does
 * not see its friends' blows then go unanswered.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  battleStatsFromCreature,
  chooseAiAction,
  createBattle,
  getStack,
  hexDistance,
  legalActions,
  scoreActions,
} from "../../../src/core/battle/index.ts";
import type {
  AiWeights,
  BattleAction,
  BattleSetup,
  BattleStackSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { splitNeutralStack } from "../../../src/core/game/index.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { patchStack } from "./helpers.ts";

registerSpells();

const at = (col: number, row: number): Hex => ({ col, row });
const MODES = ["full", "fast"] as const;
/** The AI as it was before beads bzc.321.4 and 321.7 (closing in). */
const BEFORE: Partial<AiWeights> = { guardsStrike: 0, closeRound: 0 };
/** Attacks of any kind. */
const STRIKES: readonly BattleAction["type"][] = [
  "attack",
  "shoot",
  "shootHex",
];

const unit = (
  id: CreatureId,
  count: number,
  extra: Partial<BattleStackSetup> = {},
): BattleStackSetup => ({
  creature: battleStatsFromCreature(getCreature(id)),
  count,
  ...extra,
});

/** The hero's troops (native) against a guard with no hero. */
function guardBattle(
  mine: readonly BattleStackSetup[],
  guard: readonly BattleStackSetup[],
  extra: Partial<BattleSetup> = {},
): BattleState {
  return createBattle({
    seed: 1,
    obstacles: [],
    attacker: {
      hero: { attack: 2, defense: 2 },
      stacks: mine.map((s) => ({ ...s, native: true })),
    },
    defender: { hero: null, stacks: guard },
    ...extra,
  }).state;
}

/** 41 Orc Brutes as the map deploys them. */
const BRUTES = splitNeutralStack(41).map((n) => unit("orc-brute", n));

/** The hero passes: shoots if it can, else Defends, and never strikes. */
function hold(s: BattleState): BattleAction {
  const acts = legalActions(s);
  return (
    acts.find((a) => a.type === "shoot") ??
    acts.find((a) => a.type === "defend") ??
    (acts[0] as BattleAction)
  );
}

interface Watch {
  readonly end: BattleState;
  /** Rounds in which a guard stack had an enemy in reach at its turn. */
  readonly inReach: readonly number[];
  /** Those of them in which no guard stack attacked. */
  readonly idle: readonly number[];
}

/** Plays the battle out: the guard by the AI, the hero holding. */
function watch(
  start: BattleState,
  options: { mode: "full" | "fast"; weights?: Partial<AiWeights> },
): Watch {
  let s = start;
  const inReach = new Set<number>();
  const struck = new Set<number>();
  for (let i = 0; i < 600 && s.winner === null; i++) {
    const guard = getStack(s, s.activeStackId as string).side === "defender";
    const act = guard ? chooseAiAction(s, options) : hold(s);
    if (guard) {
      if (legalActions(s).some((a) => STRIKES.includes(a.type)))
        inReach.add(s.round);
      // A shooter stepping up out of long range (half damage) uses its turn.
      const stepsUp =
        act.type === "move" && getStack(s, act.stackId).shotsLeft > 0;
      if (STRIKES.includes(act.type) || stepsUp) struck.add(s.round);
    }
    s = applyAction(s, act).state;
  }
  return {
    end: s,
    inReach: [...inReach],
    idle: [...inReach].filter((r) => !struck.has(r)),
  };
}

const BATTLES: readonly (readonly [string, () => BattleState])[] = [
  [
    "41 Orc Brutes v 41 Squires and 15 Longbowmen (seed 724676)",
    () =>
      guardBattle([unit("squire", 41), unit("longbowman", 15)], BRUTES, {
        seed: 724676,
      }),
  ],
  [
    "41 Orc Brutes v 37 Squires",
    () => guardBattle([unit("squire", 37)], BRUTES),
  ],
  [
    "a mixed guard of Brutes, Skeletons and Goblins",
    () =>
      guardBattle(
        [unit("squire", 40), unit("man-at-arms", 15)],
        [
          unit("orc-brute", 8),
          unit("skeleton", 20),
          unit("goblin", 25),
          unit("skeleton", 20),
          unit("orc-brute", 8),
        ],
      ),
  ],
  [
    "a shooter guard of Bomb Chuckers",
    () =>
      guardBattle(
        [
          // Fewer than the 40 and 30 of bead bzc.321.4: a first round of long
          // shots (half damage) and a round of stepping up cost the guard two
          // rounds of the fifteen.
          unit("squire", 34, { hex: at(3, 3) }),
          unit("squire", 26, { hex: at(3, 7) }),
        ],
        splitNeutralStack(30).map((n) => unit("bomb-chucker", n)),
      ),
  ],
  [
    "a naval guard of Hammerheads at a ship",
    () =>
      guardBattle(
        [
          unit("knight", 6, { hex: at(3, 5) }),
          unit("knight", 6, { hex: at(3, 7) }),
        ],
        [
          unit("hammerhead", 2, { hex: at(14, 4) }),
          unit("hammerhead", 2, { hex: at(14, 7) }),
        ],
        { layout: "open-water", seed: 11 },
      ),
  ],
];

describe("a guard with an enemy in reach attacks", () => {
  it.each(BATTLES)("%s", (_, battle) => {
    for (const mode of MODES) {
      const w = watch(battle(), { mode });
      expect(w.inReach.length, `${mode}: rounds in reach`).toBeGreaterThan(1);
      expect(w.idle, `${mode}: rounds without an attack`).toEqual([]);
      expect(w.end.endReason, `${mode}: how it ends`).toBe("eliminated");
    }
  });

  it("before the fix the Brutes Defended to the round limit", () => {
    for (const mode of MODES) {
      const [, battle] = BATTLES[0] as (typeof BATTLES)[number];
      const w = watch(battle(), { mode, weights: BEFORE });
      expect(w.idle.length, mode).toBeGreaterThanOrEqual(8);
      expect(w.end.endReason).toBe("roundLimit");
      expect(w.end.winner).toBe("defender");
    }
  });
});

describe("the reasons to hold", () => {
  /** Seven Brutes beside 41 Squires, on the Brutes' turn. */
  const beside = (
    friends: readonly BattleStackSetup[] = [],
    extra: Partial<BattleSetup> = {},
  ): BattleState => {
    const s = guardBattle(
      [unit("squire", 41, { hex: at(6, 5) })],
      [unit("orc-brute", 7, { hex: at(7, 5) }), ...friends],
      extra,
    );
    return {
      ...s,
      activeStackId: "d0",
      queue: s.stacks.map((x) => x.id).filter((id) => id !== "d0"),
    };
  };

  it("the search alone would Defend: it counts the retaliation in full", () => {
    const s = beside();
    const best = (type: BattleAction["type"]): number =>
      Math.max(
        ...scoreActions(s)
          .filter((o) => o.action.type === type)
          .map((o) => o.score),
      );
    expect(best("attack")).toBeLessThan(best("defend") - 300);
    for (const mode of MODES) {
      expect(chooseAiAction(s, { mode, weights: BEFORE }).type).not.toBe(
        "attack",
      );
      expect(chooseAiAction(s, { mode })).toMatchObject({
        type: "attack",
        targetId: "a0",
      });
    }
  });

  it("it Waits for a friend's shot, once, and then attacks", () => {
    const s = beside([unit("bomb-chucker", 20, { hex: at(14, 5) })]);
    for (const mode of MODES) {
      expect(chooseAiAction(s, { mode }).type).toBe("wait");
      // The friend has had its turn, or is out of shots: no reason left.
      expect(
        chooseAiAction({ ...s, queue: ["a0"] }, { mode }).type,
        `${mode}: after the shot`,
      ).toBe("attack");
      expect(
        chooseAiAction(patchStack(s, "d1", { shotsLeft: 0 }), { mode }).type,
        `${mode}: no shots`,
      ).toBe("attack");
    }
  });

  it("it may walk past the front line toward archers that shoot it", () => {
    const s = guardBattle(
      [
        unit("squire", 41, { hex: at(6, 5) }),
        unit("longbowman", 25, { hex: at(1, 5) }),
      ],
      [unit("orc-brute", 7, { hex: at(7, 5) })],
    );
    const turn: BattleState = { ...s, activeStackId: "d0", queue: [] };
    for (const mode of MODES) {
      const a = chooseAiAction(turn, { mode });
      expect(a.type).toBe("move");
      if (a.type === "move")
        expect(hexDistance(a.to, at(1, 5))).toBeLessThan(6);
      // The archers' last arrow gone, the Squires are fought.
      expect(
        chooseAiAction(patchStack(turn, "a1", { shotsLeft: 0 }), { mode }).type,
      ).toBe("attack");
    }
  });

  it("a siege's defenders hold their walls", () => {
    const s = beside([], { siege: { fortLevel: 2 } });
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode })).toEqual(
        chooseAiAction(s, { mode, weights: BEFORE }),
      );
  });

  it("an army is no guard: in round 1 a hero's side and native troops choose as before", () => {
    const s = beside();
    const army = patchStack(s, "d0", { native: true });
    const led: BattleState = {
      ...s,
      sides: {
        ...s.sides,
        defender: { ...s.sides.defender, hero: { attack: 0, defense: 0 } },
      },
    } as BattleState;
    for (const x of [army, led])
      for (const mode of MODES) {
        const now = chooseAiAction(x, { mode });
        expect(now.type).not.toBe("attack");
        expect(now).toEqual(chooseAiAction(x, { mode, weights: BEFORE }));
      }
  });
});
