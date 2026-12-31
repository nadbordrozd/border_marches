/**
 * The battle AI with and against the Candy Kingdom (FACTION_CANDY.md
 * section 12, bead bzc.116), on hand-built boards: Stuck in the threat
 * map and the evaluation, Sitting Ducks, Run, Run, Lasso, Chewy, the
 * Larder, the Commands, and the Pass On counter to Stuck. The Reel In and
 * Afters hints went with those abilities (bead bzc.189).
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  chooseAiAction,
  evaluateFor,
  getStack,
  scoreActions,
  stepHex,
} from "../../../src/core/battle/index.ts";
import type {
  BattleAction,
  BattleSide,
  BattleState,
  GroundFeature,
  Hex,
} from "../../../src/core/battle/index.ts";
import { placedEstimates } from "../../../src/core/battle/ai.ts";
import { at, battle, stats, unit } from "./faction-helpers.ts";
import { cond, patchStack } from "./helpers.ts";

const native = { native: true };
const STICKY = { birthright: "sticky" };
/** Weights that read the threat map alone (no pressing, no fading). */
const PLAIN = { behindPresses: 0, guardsPress: 0, aheadRounds: 0 };

function stuck(s: BattleState, id: string, clock = 2, uid = 900): BattleState {
  return patchStack(s, id, {
    conditions: [...getStack(s, id).conditions, cond("stuck", { clock }, uid)],
  });
}

/** Plays defends until `id` is the active stack. */
function until(s: BattleState, id: string): BattleState {
  let cur = s;
  for (let i = 0; i < 40 && cur.activeStackId !== id; i++)
    cur = applyAction(cur, {
      type: "defend",
      stackId: cur.activeStackId as string,
    }).state;
  expect(cur.activeStackId).toBe(id);
  return cur;
}

/** The enemy-threat term of `side`'s evaluation (fear weight 1). */
function enemyThreat(s: BattleState, side: BattleSide): number {
  const w = { ...PLAIN, ownThreat: 0 };
  return (
    evaluateFor(s, side, { weights: { ...w, enemyThreat: 0 } }) -
    evaluateFor(s, side, { weights: { ...w, enemyThreat: 1 } })
  );
}

function moved(s: BattleState, id: string, hex: Hex): BattleState {
  return patchStack(s, id, { hex });
}

function heroAct(a: BattleAction) {
  expect(a.type).toBe("heroAct");
  return a as Extract<BattleAction, { type: "heroAct" }>;
}

function sweets(hex: Hex): GroundFeature {
  return {
    hex,
    kind: "sweets",
    class: "remains",
    school: null,
    size: 0,
    clock: null,
    remains: {
      creature: stats("gingerbread-man"),
      owner: "attacker",
      initialCount: 6,
    },
    source: "dead",
  };
}

describe("the fast estimate", () => {
  it("matches the evaluation with Stuck stacks about", () => {
    const s = stuck(
      battle(
        {
          stacks: [
            unit("bomb-chucker", 10, at(2, 5)),
            unit("orc-brute", 6, at(9, 4)),
          ],
        },
        {
          ...STICKY,
          stacks: [
            unit("taffy-wrangler", 6, at(14, 5), native),
            unit("gingerbread-man", 10, at(10, 4), native),
            unit("rock-candy-dragon", 1, stepHex(at(8, 8), 0), native),
          ],
        },
      ),
      "d1",
    );
    const t = until(s, "a0");
    const hexes = [at(3, 5), at(6, 4), at(9, 3), at(11, 4), at(8, 8)];
    const fast = placedEstimates(t, hexes);
    hexes.forEach((h, i) => {
      expect(fast[i]).toBeCloseTo(
        evaluateFor(moved(t, "a0", h), "attacker"),
        6,
      );
    });
  });
});

describe("Stuck in the evaluation", () => {
  it("a Stuck stack threatens only what stands next to it", () => {
    // Brutes far from the archers: free, they could walk up; Stuck, not.
    const s = battle(
      {
        ...STICKY,
        stacks: [unit("peppermint-archer", 10, at(2, 5), native)],
      },
      { stacks: [unit("orc-brute", 8, at(6, 5))] },
    );
    expect(enemyThreat(s, "attacker")).toBeGreaterThan(0);
    expect(enemyThreat(stuck(s, "d0"), "attacker")).toBe(0);
  });

  it("a shooter held Stuck beside an enemy is worth far less than one in the clear", () => {
    const pinned = battle(
      {
        ...STICKY,
        stacks: [unit("gummy-bear", 2, at(8, 5), native)],
      },
      { stacks: [unit("longbowman", 12, stepHex(at(8, 5), 0))] },
    );
    const clear = moved(pinned, "d0", at(14, 1));
    const loss = (b: BattleState): number =>
      evaluateFor(stuck(b, "d0"), "attacker") - evaluateFor(b, "attacker");
    expect(loss(pinned)).toBeGreaterThan(5 * loss(clear));
  });

  it("Sitting Ducks: the Archers shoot the Stuck stack", () => {
    const s = battle(
      {
        ...STICKY,
        stacks: [unit("peppermint-archer", 15, at(1, 5), native)],
      },
      {
        stacks: [
          unit("orc-brute", 10, at(12, 3)),
          unit("orc-brute", 10, at(12, 7)),
        ],
      },
    );
    for (const id of ["d0", "d1"]) {
      const a = chooseAiAction(stuck(s, id));
      expect(a).toEqual({ type: "shoot", stackId: "a0", targetId: id });
    }
  });
});

describe("Run, Run, Lasso and Chewy", () => {
  it("the Gingerbread Men raid the shooters and are back where they were", () => {
    const home = at(4, 5);
    const s = battle(
      {
        ...STICKY,
        stacks: [unit("gingerbread-man", 15, home, native)],
      },
      { stacks: [unit("bomb-chucker", 12, at(10, 5))] },
    );
    for (const mode of ["full", "fast"] as const) {
      const a = chooseAiAction(s, { mode });
      expect(a).toMatchObject({ type: "attack", targetId: "d0" });
      const after = applyAction(s, a).state;
      expect(getStack(after, "a0").hex).toEqual(home);
      expect(getStack(after, "d0").count).toBeLessThan(12);
    }
  });

  it("the Taffy Wranglers attack: Lasso spares them the reply", () => {
    const s = battle(
      { ...STICKY, stacks: [unit("taffy-wrangler", 6, at(5, 5), native)] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    expect(chooseAiAction(s)).toMatchObject({
      type: "attack",
      targetId: "d0",
    });
  });

  it("Chewy: the AI sees the first melee blow on the Gummy Bears halved", () => {
    const s = battle(
      { stacks: [unit("orc-brute", 12, at(6, 5))] },
      {
        ...STICKY,
        stacks: [unit("gummy-bear", 3, stepHex(at(6, 5), 0), native)],
      },
    );
    const hit = (b: BattleState): number =>
      scoreActions(b).find(
        (x) => x.action.type === "attack" && x.action.targetId === "d0",
      )?.score ?? NaN;
    const chewed = patchStack(s, "d0", { meleeStruckRound: s.round });
    expect(hit(s)).toBeLessThan(hit(chewed));
  });
});

describe("the Larder", () => {
  it("a wounded native walks onto sweets to eat them", () => {
    const sw = at(2, 9);
    const s0 = battle(
      {
        ...STICKY,
        stacks: [
          unit("gingerbread-man", 4, at(2, 5), {
            native: true,
            extra: ["larder"],
          }),
        ],
      },
      { stacks: [unit("orc-brute", 5, at(14, 5))] },
      [sweets(sw)],
    );
    const s = patchStack(s0, "a0", { initialCount: 12 });
    const a = chooseAiAction(s);
    expect(a).toEqual({ type: "move", stackId: "a0", to: sw });
    // Without the Larder the sweets are only ground.
    const plain = patchStack(s, "a0", { creature: stats("gingerbread-man") });
    expect(chooseAiAction(plain)).not.toEqual({
      type: "move",
      stackId: "a0",
      to: sw,
    });
  });
});

describe("the Commands", () => {
  it("Crack! when two friendly stacks stand beside a Stuck enemy", () => {
    const D = at(6, 5);
    const s = stuck(
      battle(
        {
          ...STICKY,
          hero: { attack: 2, defense: 2, command: "crack", commandC: 1 },
          stacks: [
            unit("gingerbread-man", 20, stepHex(D, 1), native),
            unit("gingerbread-man", 20, stepHex(D, 5), native),
            unit("peppermint-archer", 10, at(0, 0), native),
          ],
        },
        { stacks: [unit("orc-brute", 12, D)] },
      ),
      "d0",
    );
    // The first may run round for an unanswered blow (Run, Run) before it.
    let cur = s;
    let a = chooseAiAction(cur);
    for (
      let i = 0;
      i < 4 && a.type !== "heroAct" && cur.round === s.round;
      i++
    ) {
      cur = applyAction(cur, a).state;
      a = chooseAiAction(cur);
    }
    expect(cur.round).toBe(s.round);
    expect(heroAct(a).act).toBe("crack");
    expect(heroAct(a).targets).toEqual([{ stack: "d0" }]);
  });

  it("Come In, Dear pulls the enemy shooter, not the brute", () => {
    const s = battle(
      {
        ...STICKY,
        hero: { attack: 2, defense: 2, command: "come-in-dear", commandC: 1 },
        stacks: [
          unit("gummy-bear", 3, at(3, 5), native),
          unit("gingerbread-man", 10, at(1, 2), native),
        ],
      },
      {
        stacks: [
          unit("bomb-chucker", 12, at(8, 5)),
          unit("orc-brute", 6, at(7, 8)),
        ],
      },
    );
    const a = heroAct(chooseAiAction(s));
    expect(a.act).toBe("come-in-dear");
    expect(a.targets[0]).toEqual({ stack: "d0" });
  });
});

describe("counters to Stuck", () => {
  it("Pass On hands a Stuck back to the native that made it", () => {
    const s0 = battle(
      {
        hero: { attack: 1, defense: 1 },
        magic: {
          power: 2,
          mana: 30,
          schoolRanks: { bloom: 0, accord: 0, clock: 1, hush: 1, storm: 0 },
          pages: ["pass-on", "wind"],
        },
        stacks: [unit("orc-brute", 12, at(6, 5))],
      },
      {
        ...STICKY,
        stacks: [
          unit("gingerbread-man", 6, stepHex(at(6, 5), 0), native),
          unit("peppermint-archer", 12, at(10, 9), native),
        ],
      },
    );
    const s = until(stuck(s0, "a0"), "a0");
    for (const mode of ["full", "fast"] as const) {
      const a = heroAct(chooseAiAction(s, { mode }));
      expect(a.act).toBe("pass-on");
      expect(a.targets).toEqual([
        { stack: "a0", condition: 900 },
        { stack: "d0" },
      ]);
    }
  });
});
