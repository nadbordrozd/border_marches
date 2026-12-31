/**
 * The battle AI with and against the Lost World (FACTION_LOST_WORLD.md
 * section 12, bead bzc.216), on hand-built boards: standing off for
 * Running Start, Pounce's second blow in the threat map, Blinding Spit's
 * worth and the Wait for it, Fern Dash's Wait-then-pounce, War Paint's
 * target, Gore's attack hexes, Roar in the threat map, Tame, and the Fuel
 * and Echo choices of the faction's conditions.
 */
import { describe, expect, it } from "vitest";
import {
  battleStatsFromCreature,
  canWait,
  chooseAiAction,
  createBattle,
  directionToward,
  evaluateFor,
  getStack,
  hexDistance,
  isAdjacent,
  scoreActions,
  stepHex,
} from "../../../src/core/battle/index.ts";
import type {
  BattleAction,
  BattleArmySetup,
  BattleSide,
  BattleStackSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { aiValuePerHp, placedEstimates } from "../../../src/core/battle/ai.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { pinnedLostWorld } from "./pinned-stats.ts";
import { cond, patchStack, play } from "./helpers.ts";

registerSpells();

const at = (col: number, row: number): Hex => ({ col, row });
const RUN = { birthright: "running-start" };
const MODES = ["full", "fast"] as const;
/** Weights that read the threat map alone (no pressing, no fading). */
const PLAIN = { behindPresses: 0, guardsPress: 0, aheadRounds: 0 };

/** A stack of a creature as src/data has it (native unless told). */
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

const guest = { native: false };

function battle(
  attacker: Partial<BattleArmySetup> & { stacks: BattleStackSetup[] },
  defender: Partial<BattleArmySetup> & { stacks: BattleStackSetup[] },
  obstacles: Hex[] = [],
): BattleState {
  return createBattle({
    seed: 1,
    obstacles,
    attacker: { hero: null, ...attacker },
    defender: { hero: null, ...defender },
  }).state;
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

/** The own-threat term of `side`'s evaluation (weight 1). */
function ownThreat(s: BattleState, side: BattleSide): number {
  const w = { ...PLAIN, enemyThreat: 0 };
  return (
    evaluateFor(s, side, { weights: { ...w, ownThreat: 1 } }) -
    evaluateFor(s, side, { weights: { ...w, ownThreat: 0 } })
  );
}

/** The same stack without one of its abilities. */
function without(s: BattleState, id: string, abilityId: string): BattleState {
  const c = getStack(s, id).creature;
  expect(c.abilities).toContain(abilityId);
  return patchStack(s, id, {
    creature: { ...c, abilities: c.abilities.filter((a) => a !== abilityId) },
  });
}

function moved(s: BattleState, id: string, hex: Hex): BattleState {
  return patchStack(s, id, { hex });
}

function heroAct(a: BattleAction) {
  expect(a.type).toBe("heroAct");
  return a as Extract<BattleAction, { type: "heroAct" }>;
}

describe("Running Start: standing off", () => {
  // A native with no target in reach this turn, against Orc Brutes (Speed
  // 4: reach 5).
  const BRUTES = at(10, 5);
  const field = (c: CreatureId, n: number, col = 10): BattleState =>
    battle(
      { ...RUN, stacks: [lw(c, n, at(1, 5))] },
      { stacks: [lw("orc-brute", 12, at(col, 5), guest)] },
    );

  it("ends out of every enemy's reach, where it charges next turn with a run of 4", () => {
    for (const [c, n] of [
      ["raptor", 7],
      ["t-rex", 1],
      ["triceratops", 2],
      ["caveman", 20],
    ] as const) {
      const s = field(c, n);
      const speed = getStack(s, "a0").creature.speed;
      for (const mode of MODES) {
        const a = chooseAiAction(s, { mode });
        expect(a.type, `${c} ${mode}`).toBe("move");
        if (a.type !== "move") continue;
        const d = hexDistance(a.to, BRUTES);
        // Out of the Brutes' reach (Speed 4 + 1)...
        expect(d, `${c} ${mode}`).toBeGreaterThan(5);
        // ... and they are in its own next turn, with a run of 4 or more.
        expect(d, `${c} ${mode}`).toBeLessThanOrEqual(speed + 1);
        expect(d - 1, `${c} ${mode}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("fearless, it still stops where it has a run rather than walk up", () => {
    // No fear of the Brutes' reach (a pressing side late in the battle):
    // only the run tells the hexes in reach of them apart.
    const s = field("raptor", 7, 10);
    const weights = { enemyThreat: 0 };
    const moveTo = (h: Hex): number =>
      evaluateFor(moved(s, "a0", h), "attacker", { weights });
    // Two hexes from the Brutes (a run of 1) against five (a run of 4).
    expect(hexDistance(at(8, 5), at(10, 5))).toBe(2);
    expect(hexDistance(at(5, 5), at(10, 5))).toBe(5);
    expect(moveTo(at(5, 5))).toBeGreaterThan(moveTo(at(8, 5)) + 1);
    for (const mode of MODES) {
      const a = chooseAiAction(s, { mode, weights });
      expect(a.type).toBe("move");
      if (a.type !== "move") continue;
      expect(hexDistance(a.to, at(10, 5)) - 1).toBeGreaterThanOrEqual(4);
    }
  });

  it("the threat map counts the charge's run: +8 Attack from 5 hexes, none from 2", () => {
    const base = field("t-rex", 1);
    const near = moved(base, "a0", at(8, 5));
    const far = moved(base, "a0", at(5, 5));
    expect(hexDistance(at(8, 5), BRUTES)).toBe(2);
    expect(hexDistance(at(5, 5), BRUTES)).toBe(5);
    // Both in reach: the same Strike, but from five hexes at +8 Attack.
    const ratio = ownThreat(far, "attacker") / ownThreat(near, "attacker");
    expect(ratio).toBeGreaterThan(1.15);
    // A guest (no Running Start) is worth the same from both.
    const guestNear = without(near, "a0", "running-start");
    const guestFar = without(far, "a0", "running-start");
    expect(ownThreat(guestFar, "attacker")).toBeCloseTo(
      ownThreat(guestNear, "attacker"),
      6,
    );
  });
});

describe("Pounce in the threat map", () => {
  it("Raptors that can reach with a run of 3 count two blows, from 2 hexes one", () => {
    // Guests: no Running Start, so only Pounce tells the hexes apart.
    const s = battle(
      { stacks: [lw("raptor", 7, at(1, 5), guest)] },
      { stacks: [lw("orc-brute", 30, at(10, 5), guest)] },
    );
    const from = (col: number) =>
      ownThreat(moved(s, "a0", at(col, 5)), "attacker");
    // Run 4 and run 3: two blows; run 2 and run 1: one.
    expect(from(5) / from(8)).toBeCloseTo(2, 6);
    expect(from(6)).toBeCloseTo(from(5), 6);
    expect(from(7)).toBeCloseTo(from(8), 6);
  });

  it("a stack without Pounce counts one blow from anywhere", () => {
    const s = without(
      battle(
        { stacks: [lw("raptor", 7, at(1, 5), guest)] },
        { stacks: [lw("orc-brute", 30, at(10, 5), guest)] },
      ),
      "a0",
      "pounce",
    );
    const from = (col: number) =>
      ownThreat(moved(s, "a0", at(col, 5)), "attacker");
    expect(from(5)).toBeCloseTo(from(8), 6);
  });
});

describe("Blinding Spit", () => {
  // 9 Spitters and 7 native Raptors against 12 Orc Brutes eight hexes
  // from the Raptors (in their reach, out of the Brutes'); a pack of
  // Goblins on the other flank. Order: Raptors, Goblins, Spitters, Brutes.
  const field = (): BattleState =>
    battle(
      {
        ...RUN,
        stacks: [lw("spitter", 9, at(1, 2)), lw("raptor", 7, at(1, 8))],
      },
      {
        stacks: [
          lw("orc-brute", 12, at(9, 8), guest),
          lw("goblin", 20, at(9, 2), guest),
        ],
      },
    );
  const score = (s: BattleState, target: string): number => {
    const o = scoreActions(s).find(
      (x) => x.action.type === "shoot" && x.action.targetId === target,
    );
    expect(o).toBeDefined();
    return o?.score ?? 0;
  };

  it("the Raptors Wait for the Spitters rather than charge into the retaliation", () => {
    const s = field();
    expect(s.activeStackId).toBe("a1");
    expect(s.queue.indexOf("a0")).toBeGreaterThan(0);
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode })).toEqual({
        type: "wait",
        stackId: "a1",
      });
  });

  it("without a Spitter to come they do not Wait (and do not charge twelve Brutes)", () => {
    const s = patchStack(field(), "a0", { count: 0, topHp: 0 });
    for (const mode of MODES) {
      const a = chooseAiAction(s, { mode });
      expect(a.type).not.toBe("wait");
      expect(a.type).not.toBe("attack");
    }
  });

  it("a shot is worth the retaliation it denies the chargers still to come", () => {
    const waited = until(
      play(field(), { type: "wait", stackId: "a1" }).state,
      "a0",
    );
    // The Raptors have had their turn: nothing is denied.
    const acted = { ...waited, waiting: [] };
    const denied = score(waited, "d0") - score(acted, "d0");
    expect(denied).toBeGreaterThan(0.5 * score(acted, "d0"));
    // A stack already Jinxed has nothing left to deny.
    const blind = (b: BattleState) =>
      patchStack(b, "d0", {
        conditions: [cond("jinxed", { size: 0, clock: 1 })],
      });
    expect(score(blind(waited), "d0")).toBeLessThan(
      score(waited, "d0") - denied / 2,
    );
    for (const mode of MODES)
      expect(chooseAiAction(waited, { mode })).toEqual({
        type: "shoot",
        stackId: "a0",
        targetId: "d0",
      });
  });

  it("doc 6.1: spit, wait, pounce: the Raptors' charge meets no retaliation", () => {
    let s = play(field(), { type: "wait", stackId: "a1" }).state;
    s = until(s, "a0");
    s = play(s, chooseAiAction(s)).state;
    expect(getStack(s, "d0").conditions.map((c) => c.kind)).toContain("jinxed");
    s = until(s, "a1");
    for (const mode of MODES) {
      const a = chooseAiAction(s, { mode });
      expect(a).toMatchObject({ type: "attack", targetId: "d0" });
      const { events } = play(s, a);
      expect(
        events.some((e) => e.type === "damage" && e.kind === "retaliation"),
      ).toBe(false);
      // Two blows (Pounce).
      expect(
        events.filter(
          (e) =>
            e.type === "damage" && e.sourceId === "a1" && e.kind === "melee",
        ).length,
      ).toBe(2);
    }
  });
});

describe("Fern Dash: Wait, then pounce on what has acted", () => {
  // 7 native Raptors with Fern Dash, 5 Orc Brutes seven hexes away (in
  // the Raptors' reach, out of theirs).
  const field = (extra: string[] = ["fern-dash"]): BattleState =>
    battle(
      { ...RUN, stacks: [lw("raptor", 7, at(1, 5), { extra })] },
      { stacks: [lw("orc-brute", 5, at(8, 5), guest)] },
    );

  it("the Raptors Wait for the Brutes to act, then pounce and run back", () => {
    const s = field();
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode })).toEqual({
        type: "wait",
        stackId: "a0",
      });
    const after = play(play(s, { type: "wait", stackId: "a0" }).state, {
      type: "defend",
      stackId: "d0",
    }).state;
    expect(after.activeStackId).toBe("a0");
    for (const mode of MODES) {
      const a = chooseAiAction(after, { mode });
      expect(a).toMatchObject({ type: "attack", targetId: "d0" });
      expect(getStack(play(after, a).state, "a0").hex).toEqual(at(1, 5));
    }
  });

  it("without the Drill the same Raptors charge at once", () => {
    const s = field([]);
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode })).toMatchObject({
        type: "attack",
        targetId: "d0",
      });
  });

  it("not when the target can reach them first (it would take the run)", () => {
    // Five hexes: the Brutes reach the Raptors.
    const s = moved(field(), "d0", at(6, 5));
    for (const mode of MODES)
      expect(chooseAiAction(s, { mode }).type).not.toBe("wait");
  });
});

describe("War Paint's target", () => {
  // Two Shamans paint before the charge: a T-Rex (1, the harder blow)
  // or three Gummy Bears (guests: worth more, hitting softer).
  const field = (): BattleState =>
    until(
      battle(
        {
          ...RUN,
          stacks: [
            lw("shaman", 2, at(1, 2)),
            lw("t-rex", 1, at(1, 8)),
            lw("gummy-bear", 3, at(1, 5), guest),
          ],
        },
        { stacks: [lw("orc-brute", 12, at(13, 5), guest)] },
      ),
      "a0",
    );
  const paint = (s: BattleState, target: string): number =>
    scoreActions(s).find(
      (x) =>
        x.action.type === "creatureCast" &&
        x.action.targets[0] !== undefined &&
        "stack" in x.action.targets[0] &&
        x.action.targets[0].stack === target,
    )?.score ?? NaN;

  it("goes on the stack with the most expected melee damage, not the most valuable", () => {
    const s = field();
    const value = (id: string) => {
      const x = getStack(s, id);
      return x.count * x.creature.hp * aiValuePerHp(x.creature);
    };
    expect(value("a2")).toBeGreaterThan(value("a1"));
    expect(paint(s, "a1")).toBeGreaterThan(paint(s, "a2"));
    for (const mode of MODES) {
      const a = chooseAiAction(s, { mode });
      expect(a).toEqual({
        type: "creatureCast",
        stackId: "a0",
        spell: "war-paint",
        targets: [{ stack: "a1" }],
      });
    }
  });

  it("Ripening is worth what it adds to the bearer's best Strike over its turns", () => {
    const s = field();
    // The condition's own worth (the threat map off: it counts the
    // Strikes as they are now, Ripening included).
    const weights = { ...PLAIN, ownThreat: 0, enemyThreat: 0 };
    const ripe = (clock: number, size = 14) =>
      evaluateFor(
        patchStack(s, "a1", {
          conditions: [cond("ripening", { size, clock, maxSize: 42 })],
        }),
        "attacker",
        { weights },
      ) - evaluateFor(s, "attacker", { weights });
    expect(ripe(1)).toBeGreaterThan(0);
    // Each turn left adds its growing share (24%, 34%, 44%).
    expect(ripe(2) / ripe(1)).toBeCloseTo(58 / 24, 6);
    // ... up to its largest size (42).
    expect(ripe(3) / ripe(1)).toBeCloseTo((24 + 34 + 42) / 24, 6);
  });
});

describe("Gore's attack hexes", () => {
  // 2 native Triceratops against 8 Orc Brutes with one Brute behind them
  // on the line from the nearest attack hex.
  const field = (): BattleState =>
    battle(
      { ...RUN, stacks: [lw("triceratops", 2, at(1, 5))] },
      {
        stacks: [
          lw("orc-brute", 8, at(5, 5), guest),
          lw("orc-brute", 1, at(6, 5), guest),
        ],
      },
    );

  it("attacks from a hex whose push is free: no retaliation", () => {
    const s = field();
    for (const mode of MODES) {
      const a = chooseAiAction(s, { mode });
      expect(a).toMatchObject({ type: "attack", targetId: "d0" });
      if (a.type !== "attack") continue;
      expect(a.from).not.toEqual(at(4, 5));
      const { state, events } = play(s, a);
      expect(getStack(state, "d0").hex).not.toEqual(at(5, 5));
      expect(
        events.some((e) => e.type === "damage" && e.kind === "retaliation"),
      ).toBe(false);
    }
  });

  it("fast mode ranks the free hexes first, the run alike", () => {
    // The blocker behind the push from (5, 4), the first attack hex listed
    // and as long a run as the others: only the push tells them apart.
    const behind = stepHex(at(5, 5), directionToward(at(5, 4), at(5, 5)));
    const s = battle(
      { ...RUN, stacks: [lw("triceratops", 2, at(1, 5))] },
      {
        stacks: [
          lw("orc-brute", 8, at(5, 5), guest),
          lw("orc-brute", 1, behind, guest),
        ],
      },
    );
    const a = chooseAiAction(s, { mode: "fast" });
    expect(a).toMatchObject({ type: "attack", targetId: "d0" });
    if (a.type !== "attack") return;
    expect(a.from).not.toEqual(at(5, 4));
    expect(
      play(s, a).events.some(
        (e) => e.type === "damage" && e.kind === "retaliation",
      ),
    ).toBe(false);
  });

  it("the blocked hex is rehearsed and seen to cost the retaliation", () => {
    const scores = scoreActions(field()).filter(
      (x) => x.action.type === "attack" && x.action.targetId === "d0",
    );
    const blocked = scores.find(
      (x) => x.action.type === "attack" && x.action.from.col === 4,
    );
    const free = scores.filter((x) => x !== blocked);
    expect(blocked).toBeDefined();
    for (const f of free)
      expect(f.score).toBeGreaterThan(blocked?.score ?? Infinity);
  });
});

describe("Roar in the threat map", () => {
  // A T-Rex and Raptors against 8 Orc Brutes.
  const field = (brutes: Hex): BattleState =>
    battle(
      { stacks: [lw("t-rex", 1, at(1, 5)), lw("raptor", 7, at(1, 9))] },
      { stacks: [lw("orc-brute", 8, brutes, guest)] },
    );

  it("an enemy next to a T-Rex threatens x 75%, wherever it was first asked", () => {
    const next = field(at(2, 5));
    expect(isAdjacent(at(2, 5), at(1, 5))).toBe(true);
    const ratio =
      ownThreat(next, "defender") /
      ownThreat(without(next, "a0", "roar"), "defender");
    expect(ratio).toBeCloseTo(0.75, 1);
    // Away from it, the Brutes' threat on the Raptors is not reduced.
    const away = field(at(3, 9));
    expect(isAdjacent(at(3, 9), at(1, 5))).toBe(false);
    expect(ownThreat(away, "defender")).toBeCloseTo(
      ownThreat(without(away, "a0", "roar"), "defender"),
      6,
    );
  });

  it("the fast estimate of a T-Rex's walk matches the evaluation of the board", () => {
    // The T-Rex is active; its hex decides which Brutes it roars at.
    const s = battle(
      { stacks: [lw("t-rex", 1, at(1, 5)), lw("raptor", 7, at(1, 9))] },
      {
        stacks: [
          lw("orc-brute", 8, at(5, 5), guest),
          lw("goblin", 20, at(5, 8), guest),
        ],
      },
    );
    expect(s.activeStackId).toBe("a0");
    const hexes = [at(4, 5), at(4, 6), at(4, 7), at(3, 5), at(2, 2)];
    const est = placedEstimates(s, hexes);
    hexes.forEach((h, i) =>
      expect(est[i]).toBeCloseTo(evaluateFor(moved(s, "a0", h), "attacker"), 6),
    );
  });
});

describe("Tame (the Beastcaller's Command)", () => {
  // Natives with a Beastcaller (C = 1: the gate is 120 HP) against two
  // enemy stacks within it, both still to act.
  const field = (second: BattleStackSetup): BattleState =>
    battle(
      {
        ...RUN,
        hero: { attack: 1, defense: 1, command: "tame", commandC: 1 },
        stacks: [lw("raptor", 7, at(1, 5))],
      },
      { stacks: [lw("orc-brute", 4, at(12, 5), guest), second] },
    );
  /** The same board with `id`'s turn over this round. */
  const acted = (s: BattleState, id: string): BattleState => ({
    ...s,
    queue: s.queue.filter((x) => x !== id),
  });
  const tamed = (a: BattleAction): string => {
    const h = heroAct(a);
    expect(h.act).toBe("tame");
    const t = h.targets[0];
    return t !== undefined && "stack" in t ? t.stack : "";
  };

  it("on the strongest enemy stack within the gate ", () => {
    // 4 Orc Brutes (112 HP) are worth more than 10 Goblins (80 HP).
    const s = field(lw("goblin", 10, at(14, 2), guest));
    for (const mode of MODES) {
      expect(tamed(chooseAiAction(s, { mode }))).toBe("d0");
      // Acted or not: Tame lasts to the end of its next turn (bzc.321.27).
      expect(tamed(chooseAiAction(acted(s, "d0"), { mode }))).toBe("d0");
    }
  });

  it("a shooter first", () => {
    // 6 Longbowmen (78 HP, worth less than the Brutes) shoot for us.
    const s = field(lw("longbowman", 6, at(14, 2), guest));
    for (const mode of MODES)
      expect(tamed(chooseAiAction(s, { mode }))).toBe("d1");
  });
});

describe("Fuel and Echo with the faction's conditions", () => {
  // A hero with one page, native Raptors (active, about to charge) and
  // Spitters against 12 Orc Brutes bearing the Bolas' Slowed and/or the
  // Spitters' Jinxed.
  const SLOWED = cond("slowed", { size: 1, clock: 2 }, 901);
  const JINXED = cond("jinxed", { size: 0, clock: 1 }, 902);
  const field = (
    page: string,
    school: "bloom" | "storm" | "accord",
    power: number,
    conditions: ReturnType<typeof cond>[],
  ): BattleState =>
    patchStack(
      battle(
        {
          ...RUN,
          hero: { attack: 1, defense: 1 },
          magic: {
            power,
            mana: 60,
            schoolRanks: {
              bloom: 0,
              accord: 0,
              clock: 0,
              hush: 0,
              storm: 0,
              [school]: 2,
            },
            pages: [page],
          },
          stacks: [lw("raptor", 7, at(1, 5)), lw("spitter", 9, at(1, 2))],
        },
        { stacks: [lw("orc-brute", 12, at(8, 5), guest)] },
      ),
      "d0",
      { conditions },
    );
  /** The Spitters' turn, the Raptors' charge over. */
  const charged = (s: BattleState): BattleState => {
    const t = until(s, "a1");
    return { ...t, waiting: t.waiting.filter((x) => x !== "a0") };
  };

  it("a Bloom page burns the Bolas' Slowed, not the Spitters' Jinxed", () => {
    const s = field("nettle", "bloom", 8, [SLOWED, JINXED]);
    expect(s.activeStackId).toBe("a0");
    for (const mode of MODES)
      expect(heroAct(chooseAiAction(s, { mode })).fuel).toEqual({
        stack: "d0",
        condition: 901,
      });
  });

  it("the Jinxed only once the friendly charges of the round have struck", () => {
    // Power 1, was 4: Nettle deals more since bead bzc.306, and this is about
    // a page as strong as before (47 damage).
    const s = field("nettle", "bloom", 1, [JINXED]);
    for (const mode of MODES) {
      // The Raptors still to charge: the page goes in unfuelled.
      const before = heroAct(chooseAiAction(s, { mode }));
      expect(before.act).toBe("nettle");
      expect(before.fuel).toBeUndefined();
      expect(heroAct(chooseAiAction(charged(s), { mode })).fuel).toEqual({
        stack: "d0",
        condition: 902,
      });
    }
  });

  it("a Storm page Echoes the Spitters' Jinxed", () => {
    const s = field("jolt", "storm", 8, [JINXED]);
    for (const mode of MODES)
      expect(heroAct(chooseAiAction(s, { mode })).echo).toEqual({
        stack: "d0",
        condition: 902,
      });
  });

  it("an Accord page Echoes War Paint's Ripening", () => {
    const s = patchStack(
      battle(
        {
          ...RUN,
          hero: { attack: 1, defense: 1 },
          magic: {
            power: 2,
            mana: 60,
            schoolRanks: { bloom: 0, accord: 2, clock: 0, hush: 0, storm: 0 },
            pages: ["close-ranks"],
          },
          stacks: [lw("t-rex", 1, at(1, 5)), lw("caveman", 14, at(1, 2))],
        },
        { stacks: [lw("orc-brute", 12, at(12, 5), guest)] },
      ),
      "a0",
      {
        conditions: [
          cond("ripening", { size: 26, clock: 2, maxSize: 48 }, 903),
        ],
      },
    );
    for (const mode of MODES) {
      const a = heroAct(chooseAiAction(s, { mode }));
      expect(a.act).toBe("close-ranks");
      expect(a.echo).toEqual({ stack: "a0", condition: 903 });
    }
  });
});
