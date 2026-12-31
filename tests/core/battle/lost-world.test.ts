/**
 * The Lost World's battle rules on hand-built battles (FACTION_LOST_WORLD.md
 * sections 3, 5, 5.1, 7 and 9): Running Start and its distance rule
 * (detour, push, Wait, Stuck), Spear Toss, Blinding Spit, Pounce, War
 * Paint, Gore, Roar, the three Drills, the Stamping Ground, the Hot Springs
 * and Tame. The creatures are today's (src/data), not the pinned MVP ones,
 * with tiers 4-6 at the numbers the document's examples use (before bead
 * bzc.253's deeper tiers; pinned-stats.ts pinnedLostWorld).
 */

import { describe, expect, it } from "vitest";
import {
  actionError,
  battleStatsFromCreature,
  canWait,
  createBattle,
  getStack,
  hexDistance,
  isAdjacent,
  previewAttack,
  stepHex,
} from "../../../src/core/battle/index.ts";
import type {
  AttackAction,
  BattleArmySetup,
  BattleStackSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { pinnedLostWorld } from "./pinned-stats.ts";
import { cond, conditionsOf, patchStack, play, withFx } from "./helpers.ts";
import { strikes } from "./faction-helpers.ts";

registerSpells();

const at = (col: number, row: number): Hex => ({ col, row });
const E = 0; // hex direction east
const W = 3; // hex direction west
const RUN = { birthright: "running-start" };

/** A stack of a creature as src/data has it, with extra abilities. */
function lw(
  id: CreatureId,
  count: number,
  hex: Hex,
  opts: { native?: boolean; extra?: string[] } = {},
): BattleStackSetup {
  const base = battleStatsFromCreature(pinnedLostWorld(id));
  return {
    creature: {
      ...base,
      abilities: [...base.abilities, ...(opts.extra ?? [])],
    },
    count,
    hex,
    native: opts.native ?? true,
  };
}

function battle(
  attacker: Partial<BattleArmySetup> & { stacks: BattleStackSetup[] },
  defender: Partial<BattleArmySetup> & { stacks: BattleStackSetup[] },
  obstacles: Hex[] = [],
): { state: BattleState; events: ReturnType<typeof createBattle>["events"] } {
  return createBattle({
    seed: 1,
    obstacles,
    attacker: { hero: null, ...attacker },
    defender: { hero: null, ...defender },
  });
}

/** Others Wait (or Defend) until `id` is active. */
function until(s: BattleState, id: string): BattleState {
  let cur = s;
  for (let i = 0; i < 60 && cur.activeStackId !== id; i++) {
    const a = cur.activeStackId as string;
    const type = canWait(getStack(cur, a)) ? "wait" : "defend";
    cur = play(cur, { type, stackId: a }).state;
  }
  expect(cur.activeStackId).toBe(id);
  return cur;
}

function attack(stackId: string, targetId: string, from: Hex): AttackAction {
  return { type: "attack", stackId, targetId, from };
}

/** The Running Start modifier of a preview's first strike (0: none). */
function runBonus(p: ReturnType<typeof previewAttack>): number {
  return (
    p.strike?.breakdown.attackModifiers.find(
      (m) => m.source === "running-start",
    )?.amount ?? 0
  );
}

describe("Running Start (FACTION_LOST_WORLD 3)", () => {
  // Raptors (Speed 7) against Orc Brutes; the Raptors act first.
  const raptors = (brutes: Hex, extra: Partial<BattleArmySetup> = {}) =>
    battle(
      { ...RUN, ...extra, stacks: [lw("raptor", 7, at(1, 5))] },
      { stacks: [lw("orc-brute", 12, brutes, { native: false })] },
    ).state;

  it("+2 Attack a hex of run, named in the preview, at most +8", () => {
    for (const [col, want] of [
      [4, 4],
      [5, 6],
      [6, 8],
      [9, 8],
    ] as const) {
      const s = raptors(at(col, 5));
      expect(s.activeStackId).toBe("a0");
      const from = stepHex(at(col, 5), W);
      const p = previewAttack(s, attack("a0", "d0", from));
      expect(runBonus(p), `brutes at col ${col}`).toBe(want);
      expect(p.strike?.breakdown.attackModifiers).toContainEqual(
        expect.objectContaining({ label: "Running Start", amount: want }),
      );
    }
  });

  it("a stack that starts next to its target has nothing to run with", () => {
    const s = raptors(at(2, 5));
    expect(runBonus(previewAttack(s, attack("a0", "d0", at(1, 5))))).toBe(0);
  });

  it("is distance, not path: a detour round rocks adds nothing", () => {
    // Rocks across the straight line make the walk longer than the run.
    const rocks = [at(2, 4), at(2, 5), at(2, 6), at(3, 4), at(3, 6)];
    const s = battle(
      { ...RUN, stacks: [lw("raptor", 7, at(1, 5))] },
      { stacks: [lw("orc-brute", 12, at(4, 5), { native: false })] },
      rocks,
    ).state;
    const from = at(3, 5);
    const p = previewAttack(s, attack("a0", "d0", from));
    const run = hexDistance(at(1, 5), from);
    expect(run).toBe(2);
    expect(p.hexesMoved).toBeGreaterThan(run);
    expect(runBonus(p)).toBe(2 * run);
  });

  it("retaliations have no run", () => {
    const s = raptors(at(6, 5));
    const p = previewAttack(s, attack("a0", "d0", at(5, 5)));
    expect(p.retaliation).not.toBeNull();
    // The Brutes are not natives here; a native Raptor's own retaliation:
    const r = battle(
      { stacks: [lw("orc-brute", 12, at(1, 5), { native: false })] },
      { ...RUN, stacks: [lw("raptor", 7, at(6, 5))] },
    ).state;
    const brutesFirst = until(r, "a0");
    const back = previewAttack(brutesFirst, attack("a0", "d0", at(5, 5)));
    expect(
      back.retaliation?.breakdown.attackModifiers ?? [],
    ).not.toContainEqual(expect.objectContaining({ source: "running-start" }));
  });

  it("guests do not run: no birthright, no bonus (the Raptor still Pounces)", () => {
    const s = battle(
      { stacks: [lw("raptor", 7, at(1, 5), { native: false })] },
      { stacks: [lw("orc-brute", 12, at(6, 5), { native: false })] },
    ).state;
    const p = previewAttack(s, attack("a0", "d0", at(5, 5)));
    expect(runBonus(p)).toBe(0);
    expect(p.secondStrike).not.toBeNull();
  });

  it("a stack that Waits runs in its later turn, from where it stood", () => {
    const s = raptors(at(9, 5));
    const waited = play(s, { type: "wait", stackId: "a0" }).state;
    // The Brutes walk up to five hexes from the Raptors.
    const brutes = play(waited, {
      type: "move",
      stackId: "d0",
      to: at(6, 5),
    }).state;
    expect(brutes.activeStackId).toBe("a0");
    const p = previewAttack(brutes, attack("a0", "d0", at(5, 5)));
    expect(runBonus(p)).toBe(8);
    expect(getStack(brutes, "a0").turnStartHex).toEqual(at(1, 5));
  });

  it("a push before its turn moves the start: the run counts from there", () => {
    const s = raptors(at(9, 5));
    const waited = play(s, { type: "wait", stackId: "a0" }).state;
    // A rule pushes the waiting Raptors 3 hexes east before their turn.
    const pushed = withFx(waited, (fx) => {
      fx.push("a0", at(0, 5), 3);
    }).state;
    expect(getStack(pushed, "a0").hex).toEqual(at(4, 5));
    const next = play(pushed, { type: "defend", stackId: "d0" }).state;
    expect(next.activeStackId).toBe("a0");
    expect(getStack(next, "a0").turnStartHex).toEqual(at(4, 5));
    // From (4,5) to (8,5) is a run of 4, not the 7 from where it began.
    const p = previewAttack(next, attack("a0", "d0", at(8, 5)));
    expect(runBonus(p)).toBe(8);
    // Pushed next to the Brutes, it would have nothing to run with.
    const close = withFx(waited, (fx) => {
      fx.push("a0", at(0, 5), 7);
    }).state;
    expect(getStack(close, "a0").hex).toEqual(at(8, 5));
    const mine = play(close, { type: "defend", stackId: "d0" }).state;
    expect(runBonus(previewAttack(mine, attack("a0", "d0", at(8, 5))))).toBe(0);
  });

  it("a Stuck stack cannot walk: no run, no Pounce", () => {
    const s0 = raptors(at(2, 5));
    const s = patchStack(s0, "a0", {
      conditions: [cond("stuck", { clock: 2 })],
    });
    expect(actionError(s, attack("a0", "d0", at(1, 4)))).not.toBeNull();
    const p = previewAttack(s, attack("a0", "d0", at(1, 5)));
    expect(runBonus(p)).toBe(0);
    expect(p.secondStrike).toBeNull();
  });

  it("a swap before the attack counts no run", () => {
    // Raptors Sworn to Cavemen four hexes on swap into place and attack.
    const s0 = battle(
      {
        ...RUN,
        stacks: [lw("raptor", 7, at(1, 5)), lw("caveman", 5, at(5, 5))],
      },
      { stacks: [lw("orc-brute", 12, at(6, 5), { native: false })] },
    ).state;
    const s = patchStack(
      patchStack(s0, "a0", {
        conditions: [cond("sworn", { link: "a1", clock: null }, 901)],
      }),
      "a1",
      { conditions: [cond("sworn", { link: "a0", clock: null }, 902)] },
    );
    expect(s.activeStackId).toBe("a0");
    const swap: AttackAction = {
      ...attack("a0", "d0", at(5, 5)),
      swapWith: "a1",
    };
    expect(actionError(s, swap)).toBeNull();
    const p = previewAttack(s, swap);
    expect(runBonus(p)).toBe(0);
    expect(p.secondStrike).toBeNull();
  });

  it("the Stamping Ground raises the cap to +12", () => {
    const s = raptors(at(9, 5), { flags: ["stamping-ground"] });
    const p = previewAttack(s, attack("a0", "d0", at(8, 5)));
    expect(runBonus(p)).toBe(12);
    const four = previewAttack(
      raptors(at(6, 5), { flags: ["stamping-ground"] }),
      attack("a0", "d0", at(5, 5)),
    );
    expect(runBonus(four)).toBe(8);
  });

  it("doc 6.1: Raptors from four hexes with Running Start and Pounce", () => {
    // A Chieftain with Attack 2 and Defense 2; 7 Raptors on 12 Orc Brutes
    // five hexes away: A 17, D 6, 7 x 5 x 1.55 = 54 a blow.
    const s = battle(
      {
        ...RUN,
        hero: { attack: 2, defense: 2 },
        stacks: [lw("raptor", 7, at(1, 5))],
      },
      { stacks: [lw("orc-brute", 12, at(6, 5), { native: false })] },
    ).state;
    const p = previewAttack(s, attack("a0", "d0", at(5, 5)));
    expect(p.strike?.breakdown.attack).toBe(17);
    expect(p.strike?.damage).toBe(54);
    expect(p.secondStrike).not.toBeNull();
  });
});

describe("Pounce (FACTION_LOST_WORLD 5)", () => {
  const s = (col: number) =>
    battle(
      { ...RUN, stacks: [lw("raptor", 7, at(1, 5))] },
      { stacks: [lw("orc-brute", 12, at(col, 5), { native: false })] },
    ).state;

  it("strikes twice after a run of 3, once after a run of 2", () => {
    const three = previewAttack(s(5), attack("a0", "d0", at(4, 5)));
    expect(three.secondStrike).not.toBeNull();
    const two = previewAttack(s(4), attack("a0", "d0", at(3, 5)));
    expect(two.secondStrike).toBeNull();
  });

  it("the first blow, its retaliation, then the second blow, at the same run", () => {
    const { events } = play(s(6), attack("a0", "d0", at(5, 5)));
    const hits = strikes(events);
    expect(hits.map(([a, t, k]) => [a, t, k])).toEqual([
      ["a0", "d0", "melee"],
      ["d0", "a0", "retaliation"],
      ["a0", "d0", "melee"],
    ]);
    const blows = events.flatMap((e) =>
      e.type === "damage" && e.sourceId === "a0" ? [e.breakdown] : [],
    );
    expect(
      blows.map(
        (b) =>
          b.attackModifiers.find((m) => m.source === "running-start")?.amount,
      ),
    ).toEqual([8, 8]);
  });
});

describe("Spear Toss and Bolas (FACTION_LOST_WORLD 5, 5.1)", () => {
  it("a battle-start shot at half damage on the strongest enemy stack", () => {
    const { state, events } = battle(
      { stacks: [lw("caveman", 14, at(0, 5))] },
      {
        stacks: [
          lw("orc-brute", 4, at(14, 2), { native: false }),
          lw("ogre", 2, at(14, 8), { native: false }),
        ],
      },
    );
    const hits = strikes(events);
    expect(hits).toHaveLength(1);
    const [src, target, kind] = hits[0]!;
    expect([src, target, kind]).toEqual(["a0", "d1", "shot"]);
    const dmg = events.find((e) => e.type === "damage");
    expect(
      dmg?.type === "damage" &&
        dmg.breakdown.abilityMultipliers.map((m) => [m.label, m.percent]),
    ).toEqual([["Spear Toss", 50]]);
    expect(conditionsOf(state, "d1")).toEqual([]);
    // Not retaliated, and the Cavemen keep no shots.
    expect(getStack(state, "a0").count).toBe(14);
    expect(getStack(state, "a0").shotsLeft).toBe(0);
  });

  it("ties go to the nearest stack", () => {
    const { events } = battle(
      { stacks: [lw("caveman", 14, at(0, 5))] },
      {
        stacks: [
          lw("orc-brute", 4, at(14, 0), { native: false }),
          lw("orc-brute", 4, at(6, 5), { native: false }),
        ],
      },
    );
    expect(strikes(events).map(([, t]) => t)).toEqual(["d1"]);
  });

  it("with Bolas the stack struck is also Slowed 1 for 2 rounds", () => {
    const { state } = battle(
      { stacks: [lw("caveman", 14, at(0, 5), { extra: ["bolas"] })] },
      { stacks: [lw("ogre", 3, at(14, 5), { native: false })] },
    );
    expect(conditionsOf(state, "d0")).toEqual([
      { kind: "slowed", clock: 2, size: 1 },
    ]);
  });

  it("doc 6.3: 42 Cavemen on 5 Ogres throw 52", () => {
    // A Chieftain with Attack 2 (section 6): A 6, D 10.
    const { events } = battle(
      {
        hero: { attack: 2, defense: 2 },
        stacks: [lw("caveman", 42, at(0, 5))],
      },
      { stacks: [lw("ogre", 5, at(14, 5), { native: false })] },
    );
    expect(strikes(events)[0]?.[3]).toBe(52);
  });
});

describe("Blinding Spit and Acid Spit (FACTION_LOST_WORLD 5, 5.1)", () => {
  const spitters = (extra: string[] = []) =>
    until(
      battle(
        { stacks: [lw("spitter", 9, at(1, 5), { extra })] },
        { stacks: [lw("orc-brute", 12, at(12, 5), { native: false })] },
      ).state,
      "a0",
    );

  it("the stack shot is Jinxed 0 until the round ends: no retaliation", () => {
    const shot = play(spitters(), {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    }).state;
    expect(conditionsOf(shot, "d0")).toEqual([
      { kind: "jinxed", clock: 1, size: 0 },
    ]);
    // A melee attack on it this round meets no retaliation.
    const s = battle(
      {
        ...RUN,
        stacks: [lw("spitter", 9, at(1, 2)), lw("raptor", 7, at(1, 8))],
      },
      { stacks: [lw("orc-brute", 12, at(6, 8), { native: false })] },
    ).state;
    const w = play(s, { type: "wait", stackId: "a1" }).state;
    const spat = play(w, {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    }).state;
    const after = play(spat, { type: "defend", stackId: "d0" }).state;
    expect(after.activeStackId).toBe("a1");
    const p = previewAttack(after, attack("a1", "d0", at(5, 8)));
    expect(p.retaliation).toBeNull();
    expect(p.secondStrike).not.toBeNull();
  });

  it("Jinxed 0 is gone after the round", () => {
    const shot = play(spitters(), {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    }).state;
    let cur = shot;
    for (let i = 0; i < 6 && cur.round === 1; i++)
      cur = play(cur, {
        type: "defend",
        stackId: cur.activeStackId as string,
      }).state;
    expect(cur.round).toBe(2);
    expect(conditionsOf(cur, "d0")).toEqual([]);
  });

  it("with Acid Spit the stack shot also gains Venomed 2 for 2 rounds", () => {
    const shot = play(spitters(["acid-spit"]), {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    }).state;
    expect(conditionsOf(shot, "d0")).toEqual([
      { kind: "jinxed", clock: 1, size: 0 },
      { kind: "venomed", clock: 2, size: 2 },
    ]);
  });
});

describe("War Paint (FACTION_LOST_WORLD 5)", () => {
  it("four Shamans paint a friend: Ripening 16, clock 3", () => {
    const s = until(
      battle(
        {
          stacks: [lw("shaman", 4, at(1, 2)), lw("t-rex", 1, at(1, 8))],
        },
        { stacks: [lw("orc-brute", 12, at(13, 5), { native: false })] },
      ).state,
      "a0",
    );
    const { state, events } = play(s, {
      type: "creatureCast",
      stackId: "a0",
      spell: "war-paint",
      targets: [{ stack: "a1" }],
    });
    expect(
      events.find((e) => e.type === "creatureCast" && e.power === 3),
    ).toBeDefined();
    expect(conditionsOf(state, "a1")).toEqual([
      { kind: "ripening", clock: 3, size: 16 },
    ]);
  });

  it("only on a friendly stack, once a battle", () => {
    const s = until(
      battle(
        { stacks: [lw("shaman", 4, at(1, 5))] },
        { stacks: [lw("orc-brute", 12, at(13, 5), { native: false })] },
      ).state,
      "a0",
    );
    expect(
      actionError(s, {
        type: "creatureCast",
        stackId: "a0",
        spell: "war-paint",
        targets: [{ stack: "d0" }],
      }),
    ).not.toBeNull();
  });
});

describe("Gore (FACTION_LOST_WORLD 5)", () => {
  const trikes = (enemy: Hex, behind?: Hex) =>
    battle(
      { ...RUN, stacks: [lw("triceratops", 2, at(1, 5))] },
      {
        stacks: [
          lw("orc-brute", 8, enemy, { native: false }),
          ...(behind ? [lw("orc-brute", 1, behind, { native: false })] : []),
        ],
      },
    ).state;

  it("pushes the stack struck 1 hex away before it retaliates: none", () => {
    const s = trikes(at(6, 5));
    const { state, events } = play(s, attack("a0", "d0", at(5, 5)));
    expect(getStack(state, "d0").hex).toEqual(at(7, 5));
    expect(strikes(events).map(([a, , k]) => [a, k])).toEqual([
      ["a0", "melee"],
    ]);
  });

  it("doc 6.2: 2 Triceratops from four hexes deal 49 to 8 Brutes", () => {
    const s = battle(
      {
        ...RUN,
        hero: { attack: 2, defense: 2 },
        stacks: [lw("triceratops", 2, at(1, 5))],
      },
      { stacks: [lw("orc-brute", 8, at(6, 5), { native: false })] },
    ).state;
    const p = previewAttack(s, attack("a0", "d0", at(5, 5)));
    expect([p.strike?.breakdown.attack, p.damage, p.kills]).toEqual([
      21, 49, 1,
    ]);
    expect(p.retaliation).toBeNull();
  });

  it("a blocked push leaves it adjacent: it retaliates", () => {
    const s = trikes(at(6, 5), at(7, 5));
    const { state, events } = play(s, attack("a0", "d0", at(5, 5)));
    expect(getStack(state, "d0").hex).toEqual(at(6, 5));
    expect(strikes(events).map(([a, , k]) => [a, k])).toEqual([
      ["a0", "melee"],
      ["d0", "retaliation"],
    ]);
  });

  it("a Command's or a rule's melee Strike does not gore", () => {
    const s = trikes(at(2, 5));
    const { state } = withFx(s, (fx) => {
      fx.strike("a0", "d0", { kind: "melee", label: "Stampede" });
    });
    expect(getStack(state, "d0").hex).toEqual(at(2, 5));
  });
});

describe("Roar (FACTION_LOST_WORLD 5)", () => {
  // Brutes next to the T-Rex attack the Raptors beside it.
  const field = (rexes: Hex[]) =>
    battle(
      {
        stacks: [
          lw("raptor", 7, at(5, 5)),
          ...rexes.map((h) => lw("t-rex", 1, h)),
        ],
      },
      { stacks: [lw("orc-brute", 8, at(6, 5), { native: false })] },
    ).state;

  const roarOf = (s: BattleState) => {
    const ready = until(s, "d0");
    const p = previewAttack(ready, attack("d0", "a0", at(6, 5)));
    return [
      p.strike?.breakdown.abilityMultipliers.filter((m) => m.source === "roar")
        .length,
      p.strike?.breakdown.abilityMultipliers.find((m) => m.source === "roar")
        ?.percent,
    ];
  };

  it("an enemy next to a T-Rex strikes anyone at x 75%", () => {
    expect(isAdjacent(at(6, 5), at(6, 4))).toBe(true);
    expect(roarOf(field([at(6, 4)]))).toEqual([1, 75]);
  });

  it("two Roars do not add up; an enemy not next to one is not reduced", () => {
    expect(roarOf(field([at(6, 4), at(6, 6)]))).toEqual([1, 75]);
    expect(roarOf(field([at(1, 0)]))).toEqual([0, undefined]);
  });

  it("the retaliation of an enemy next to it is x 75% too", () => {
    const s = battle(
      { stacks: [lw("t-rex", 1, at(1, 5))] },
      { stacks: [lw("orc-brute", 8, at(3, 5), { native: false })] },
    ).state;
    const p = previewAttack(s, attack("a0", "d0", at(2, 5)));
    expect(
      p.retaliation?.breakdown.abilityMultipliers.map((m) => m.percent),
    ).toEqual([75]);
  });
});

describe("Fern Dash (FACTION_LOST_WORLD 5.1)", () => {
  const raptors = (col: number) =>
    battle(
      { ...RUN, stacks: [lw("raptor", 7, at(1, 5), { extra: ["fern-dash"] })] },
      { stacks: [lw("orc-brute", 12, at(col, 5), { native: false })] },
    ).state;
  /** The Raptors Wait; the Brutes Defend: they have acted this round. */
  const acted = (col: number) => {
    const w = play(raptors(col), { type: "wait", stackId: "a0" }).state;
    const s = play(w, { type: "defend", stackId: "d0" }).state;
    expect(s.activeStackId).toBe("a0");
    return s;
  };

  it("after a Pounce on a stack that has acted, the Raptors run back", () => {
    const p = previewAttack(acted(6), attack("a0", "d0", at(5, 5)));
    expect(p.secondStrike).not.toBeNull();
    expect(p.returnsTo).toEqual(at(1, 5));
    const { state } = play(acted(6), attack("a0", "d0", at(5, 5)));
    expect(getStack(state, "a0").hex).toEqual(at(1, 5));
  });

  it("a stack still to act this round is not left behind: they stay", () => {
    const s = raptors(6);
    expect(s.queue).toContain("d0");
    const p = previewAttack(s, attack("a0", "d0", at(5, 5)));
    expect(p.secondStrike).not.toBeNull();
    expect(p.returnsTo).toBeNull();
    const { state } = play(s, attack("a0", "d0", at(5, 5)));
    expect(getStack(state, "a0").hex).toEqual(at(5, 5));
  });

  it("no Pounce, no dash: a run of 2 stays", () => {
    const p = previewAttack(acted(4), attack("a0", "d0", at(3, 5)));
    expect(p.returnsTo).toBeNull();
  });
});

describe("The Hot Springs (FACTION_LOST_WORLD 9)", () => {
  it("each stack with it starts the battle Mending 10 x tier, clock 3", () => {
    const { state } = battle(
      {
        stacks: [
          lw("caveman", 10, at(0, 2), { extra: ["the-hot-springs"] }),
          lw("t-rex", 1, at(0, 8), { extra: ["the-hot-springs"] }),
        ],
      },
      { stacks: [lw("orc-brute", 1, at(14, 5), { native: false })] },
    );
    expect(conditionsOf(state, "a0")).toContainEqual({
      kind: "mending",
      clock: 3,
      size: 10,
    });
    expect(conditionsOf(state, "a1")).toContainEqual({
      kind: "mending",
      clock: 3,
      size: 60,
    });
  });
});

describe("Tame (FACTION_LOST_WORLD 7)", () => {
  const tame = (count: number, c = 1) =>
    battle(
      {
        hero: { attack: 1, defense: 1, command: "tame", commandC: c },
        stacks: [lw("raptor", 7, at(1, 5))],
      },
      { stacks: [lw("orc-brute", count, at(12, 5), { native: false })] },
    ).state;

  it("turns an enemy stack within 60 + 60 x C HP for the round", () => {
    // 4 Orc Brutes: 112 HP, under C = 1's 120.
    const { state } = play(tame(4), {
      type: "heroAct",
      stackId: "a0",
      act: "tame",
      targets: [{ stack: "d0" }],
    });
    expect(conditionsOf(state, "d0")).toEqual([
      { kind: "turned", clock: 1, size: 0 },
    ]);
    expect(getStack(state, "d0").side).toBe("attacker");
  });

  it("holds a stack that has already acted to the end of its next turn", () => {
    const s = tame(4);
    const { state } = play(
      { ...s, queue: s.queue.filter((id) => id !== "d0") },
      {
        type: "heroAct",
        stackId: "a0",
        act: "tame",
        targets: [{ stack: "d0" }],
      },
    );
    expect(conditionsOf(state, "d0")).toEqual([
      { kind: "turned", clock: 2, size: 0 },
    ]);
    // Round 2: its turn is the player's; round 3 has it back.
    const mine = until(state, "d0");
    expect(mine.round).toBe(2);
    expect(getStack(mine, "d0").side).toBe("attacker");
    let later = mine;
    while (later.round < 3)
      later = play(later, {
        type: "defend",
        stackId: later.activeStackId as string,
      }).state;
    expect(getStack(later, "d0").side).toBe("defender");
  });

  it("refuses a stack above the gate; a higher C opens it", () => {
    const act = {
      type: "heroAct" as const,
      stackId: "a0",
      act: "tame",
      targets: [{ stack: "d0" }],
    };
    // 5 Orc Brutes: 140 HP.
    expect(actionError(tame(5), act)).toMatch(/at most 120 HP/);
    expect(actionError(tame(5, 2), act)).toBeNull();
  });
});

describe("the distance rule's own words", () => {
  it("records the turn's start only for stacks that read it", () => {
    const s = battle(
      { ...RUN, stacks: [lw("raptor", 7, at(1, 5))] },
      { stacks: [lw("orc-brute", 12, at(9, 5), { native: false })] },
    ).state;
    expect(getStack(s, "a0").turnStartHex).toEqual(at(1, 5));
    const brutes = until(s, "d0");
    expect(getStack(brutes, "d0").turnStartHex).toBeUndefined();
    expect(stepHex(at(1, 5), E)).toEqual(at(2, 5));
  });
});
