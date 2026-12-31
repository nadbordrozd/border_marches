/**
 * Battles get going (bead bzc.321.7): from round 2 a side that gains nothing
 * by standing off walks into the fight as one line and strikes, whether a
 * guard or a rival hero's army; the side whose shots win may still wait, and
 * shooters whose shots are all long step up. Hand-built battles; each fails
 * with `closeRound: 0` (the AI before the bead).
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
import type { CreatureId } from "../../../src/data/types.ts";

registerSpells();

const MODES = ["full", "fast"] as const;
const BEFORE: Partial<AiWeights> = { closeRound: 0 };
type BattleSideSetup = BattleSetup["attacker"];
const at = (col: number, row: number): Hex => ({ col, row });

const unit = (
  id: CreatureId,
  count: number,
  hex: Hex,
  native = true,
): BattleStackSetup => ({
  creature: battleStatsFromCreature(getCreature(id)),
  count,
  hex,
  native,
});

const HERO = { attack: 2, defense: 2 };

const field = (
  attacker: BattleSideSetup,
  defender: BattleSideSetup,
): BattleState =>
  createBattle({ seed: 1, obstacles: [], attacker, defender }).state;

/** The player at the edge: 40 Squires and 12 Men-at-Arms in three stacks. */
const PLAYER: BattleSideSetup = {
  hero: HERO,
  stacks: [
    unit("squire", 40, at(0, 3)),
    unit("man-at-arms", 12, at(0, 5)),
    unit("squire", 40, at(0, 7)),
  ],
};

/** 1. A rival hero's army of walkers, no shooter. */
const rival = (): BattleState =>
  field(PLAYER, {
    hero: HERO,
    stacks: [
      unit("orc-brute", 12, at(14, 2)),
      unit("goblin", 40, at(14, 5)),
      unit("orc-brute", 12, at(14, 8)),
    ],
  });

/** 2. A guard of the same. */
const guard = (): BattleState =>
  field(PLAYER, {
    hero: null,
    stacks: [
      unit("orc-brute", 12, at(14, 2), false),
      unit("goblin", 40, at(14, 5), false),
      unit("orc-brute", 12, at(14, 8), false),
    ],
  });

interface Watch {
  /** Round of each AI stack's first attack. */
  readonly first: readonly number[];
  /** Defends with no attack in reach, two rounds running or more. */
  readonly twice: number;
}

/** The player Defends, always; the AI plays the defender. */
function wait(
  start: BattleState,
  mode: "full" | "fast",
  weights: Partial<AiWeights> = {},
): Watch {
  let s = start;
  const first = new Map<string, number>();
  const idle = new Map<string, number>();
  let twice = 0;
  while (s.winner === null && s.round <= 6) {
    const a = getStack(s, s.activeStackId as string);
    if (a.side === "attacker") {
      s = applyAction(s, { type: "defend", stackId: a.id }).state;
      continue;
    }
    const act = chooseAiAction(s, { mode, weights });
    if (act.type === "attack" && !first.has(a.id)) first.set(a.id, s.round);
    if (
      act.type === "defend" &&
      !legalActions(s).some((x) => x.type === "attack")
    ) {
      if (idle.get(a.id) === s.round - 1) twice++;
      idle.set(a.id, s.round);
    }
    s = applyAction(s, act).state;
  }
  return { first: [...first.values()], twice };
}

describe("a player who Defends at the edge is met", () => {
  // 14 hexes at Speed 4 and 5: round 3 is the first a blow can fall.
  it.each([
    ["a rival hero's army", rival],
    ["a guard", guard],
  ] as const)("by %s, all together", (_, battle) => {
    for (const mode of MODES) {
      const w = wait(battle(), mode);
      expect(w.first.length, `${mode}: stacks that struck`).toBe(3);
      expect(Math.min(...w.first), `${mode}: first blow`).toBeLessThanOrEqual(
        4,
      );
      // Never one at a time: every stack strikes within a round.
      expect(
        Math.max(...w.first) - Math.min(...w.first),
        `${mode}: apart`,
      ).toBeLessThanOrEqual(1);
      expect(w.twice, `${mode}: stood off`).toBe(0);
    }
  });

  it("before, the rival's army stood outside reach", () => {
    expect(
      MODES.some((mode) => {
        const w = wait(rival(), mode, BEFORE);
        return w.twice > 0 || Math.min(...w.first) > 4;
      }),
    ).toBe(true);
  });
});

/** The AI's choice, its Wait played out to the turn it comes back to. */
function settled(s0: BattleState, mode: "full" | "fast"): BattleAction {
  let s = s0;
  const id = s.activeStackId;
  let a = chooseAiAction(s, { mode });
  while (a.type === "wait") {
    s = applyAction(s, a).state;
    while (s.activeStackId !== id)
      s = applyAction(s, {
        type: "defend",
        stackId: s.activeStackId as string,
      }).state;
    a = chooseAiAction(s, { mode });
  }
  return a;
}

describe("the reasons to wait", () => {
  /** The AI's Brutes in round 3, out of reach, behind `bows` Longbowmen. */
  const behind = (bows: number): BattleState => ({
    ...field(
      { hero: HERO, stacks: [unit("squire", 40, at(3, 5))] },
      {
        hero: HERO,
        stacks: [
          unit("orc-brute", 12, at(11, 5)),
          ...(bows > 0 ? [unit("longbowman", bows, at(12, 3))] : []),
        ],
      },
    ),
    round: 3,
    activeStackId: "d0",
    queue: [],
  });
  const nearer = (a: BattleAction): boolean =>
    a.type === "move" && hexDistance(a.to, at(3, 5)) < 8;

  it("an army whose shots win the exchange may hold; without them it comes", () => {
    for (const mode of MODES) {
      const held = behind(40);
      expect(chooseAiAction(held, { mode })).toEqual(
        chooseAiAction(held, { mode, weights: BEFORE }),
      );
      const bare = behind(0);
      expect(nearer(settled(bare, mode)), mode).toBe(true);
    }
  });
});

describe("shooters step up", () => {
  /** Ten Bomb Chuckers 13 hexes from Squires (Speed 5), in round 2. */
  const far = (foe: CreatureId): BattleState => ({
    ...field(
      { hero: HERO, stacks: [unit(foe, 20, at(1, 5))] },
      { hero: null, stacks: [unit("bomb-chucker", 10, at(14, 5), false)] },
    ),
    round: 2,
    activeStackId: "d0",
  });

  it("when every shot is a long one and nobody can reach them", () => {
    for (const mode of MODES) {
      const a = chooseAiAction(far("squire"), { mode });
      expect(a.type, mode).toBe("move");
      if (a.type === "move")
        expect(hexDistance(a.to, at(1, 5))).toBeGreaterThanOrEqual(8);
      expect(
        chooseAiAction(far("squire"), { mode, weights: BEFORE }).type,
      ).toBe("shoot");
    }
  });

  it("not before archers", () => {
    for (const mode of MODES)
      expect(chooseAiAction(far("longbowman"), { mode }).type).toBe("shoot");
  });
});
