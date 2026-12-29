/**
 * What the faction books share (docs/design/MAGIC_V3.md, section 4): the
 * target rules, the conditions and the helpers no Realm spell uses, tried
 * directly so that the next book can rely on them.
 */

import { describe, expect, it } from "vitest";
import {
  applyAction,
  groundAt,
  isAlive,
} from "../../../src/core/battle/index.ts";
import type { BattleState, Effects } from "../../../src/core/battle/index.ts";
import { Draft, Resolver } from "../../../src/core/battle/resolve.ts";
import {
  endBanes,
  fallenOf,
  foesOf,
  foesOn,
  loseNextTurn,
  nextTurnClock,
  raiseRoster,
  rosterCount,
} from "../../../src/core/magic/helpers.ts";
import {
  ruleCandidates,
  ruleTouches,
  row3Hexes,
  targetRuleError,
} from "../../../src/core/magic/targets.ts";
import { BATTLE_HEIGHT, BATTLE_WIDTH } from "../../../src/core/battle/index.ts";
import { H, battle, kinds, stack, withConditions } from "./helpers.ts";
import type { Unit } from "./helpers.ts";

const MINE: Unit[] = [{ hex: { col: 6, row: 5 } }, { hex: { col: 1, row: 8 } }];
const THEIRS: Unit[] = [
  { hex: { col: 7, row: 5 } },
  { hex: { col: 9, row: 6 } },
  { hex: { col: 9, row: 9 } },
];
const field = (): BattleState => battle({ mine: MINE, theirs: THEIRS });

/** Runs effects outside a turn, as a spell's resolve does. */
function run(state: BattleState, fn: (fx: Effects) => void): BattleState {
  const d = new Draft(state);
  const fx = new Resolver(d, () => false);
  d.beginStep();
  d.within(null, "test", () => fn(fx));
  return d.toState();
}

function blow(
  state: BattleState,
  id: string,
  target: string,
): { hp: number; back: number; state: BattleState } {
  const at = { ...state, activeStackId: id };
  const step = applyAction(at, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(at, id).hex,
  });
  const on = (who: string): number =>
    step.events.reduce(
      (n, e) => (e.type === "damage" && e.targetId === who ? n + e.damage : n),
      0,
    );
  return { hp: on(target), back: on(id), state: step.state };
}

describe("target rules", () => {
  it("allEnemies: no choice, every enemy", () => {
    const s = field();
    expect(ruleCandidates("allEnemies", s, "a0")).toEqual([[]]);
    expect([...ruleTouches("allEnemies", s, "a0", [])].sort()).toEqual([
      "d0",
      "d1",
      "d2",
    ]);
    expect([...foesOf(s, "attacker")].sort()).toEqual(["d0", "d1", "d2"]);
    expect([...foesOf(s, "defender")].sort()).toEqual(["a0", "a1"]);
  });

  it("row3: a row and its neighbours, cut at the field's edge", () => {
    const s = field();
    expect(row3Hexes(5)).toHaveLength(3 * BATTLE_WIDTH);
    expect(row3Hexes(0)).toHaveLength(2 * BATTLE_WIDTH);
    expect(row3Hexes(BATTLE_HEIGHT - 1)).toHaveLength(2 * BATTLE_WIDTH);
    const t = [H(0, 5)];
    expect(targetRuleError("row3", s, "a0", t)).toBeNull();
    // Rows 4 to 6: friend and foe; a spell that spares its own says so.
    expect([...ruleTouches("row3", s, "a0", t)].sort()).toEqual([
      "a0",
      "d0",
      "d1",
    ]);
    expect(foesOn(s, "attacker", row3Hexes(5)).sort()).toEqual(["d0", "d1"]);
  });

  it("anyRemains: a fallen enemy's too, and Skeletons can rise there", () => {
    const s0 = run(field(), (fx) => void fx.harm("d1", 100000));
    const at = stack(s0, "d1").hex;
    expect(targetRuleError("anyRemains", s0, "a0", [{ hex: at }])).toBeNull();
    expect(targetRuleError("remains", s0, "a0", [{ hex: at }])).not.toBeNull();
    expect(ruleCandidates("anyRemains", s0, "a0")).toEqual([[{ hex: at }]]);
    expect(fallenOf(s0, "defender")).toEqual(["d1"]);
    const s1 = run(
      s0,
      (fx) => void raiseRoster(fx, "skeleton", 80, at, "attacker"),
    );
    const risen = s1.stacks.find((s) => s.creature.id === "skeleton")!;
    expect(risen).toMatchObject({
      side: "attacker",
      summoned: true,
      hex: at,
      count: rosterCount("skeleton", 80),
    });
    expect(groundAt(s1, at)).toBeNull();
  });
});

describe("conditions", () => {
  it("Enraged: its attacks deal N% more", () => {
    const s = field();
    const mad = withConditions(s, "a0", [
      { kind: "enraged", size: 50, clock: 2 },
    ]);
    const plain = blow(s, "a0", "d0").hp;
    expect(plain).toBeGreaterThan(0);
    expect(
      Math.abs(blow(mad, "a0", "d0").hp - 1.5 * plain),
    ).toBeLessThanOrEqual(1);
  });

  it("Bloodthirsty: heals the share it deals and brings back its dead", () => {
    const hurt = field();
    const s = {
      ...hurt,
      stacks: hurt.stacks.map((x) => (x.id === "a0" ? { ...x, count: 3 } : x)),
    };
    const thirsty = withConditions(
      withConditions(s, "a0", [{ kind: "bloodthirsty", size: 50, clock: 3 }]),
      "d0",
      [{ kind: "terrified", clock: 2 }],
    );
    const hp = (st: BattleState): number => {
      const a = stack(st, "a0");
      return (a.count - 1) * a.creature.hp + a.topHp;
    };
    const r = blow(thirsty, "a0", "d0");
    expect(hp(r.state) - hp(thirsty)).toBe(Math.floor(r.hp / 2));
  });

  it("Terrified: cannot strike back", () => {
    const s = field();
    expect(blow(s, "a0", "d0").back).toBeGreaterThan(0);
    const scared = withConditions(s, "d0", [{ kind: "terrified", clock: 2 }]);
    expect(blow(scared, "a0", "d0").back).toBe(0);
  });

  it("Dazed: misses exactly one turn, acted already or not", () => {
    /** Turns d0 takes in each of the next three rounds, everyone waiting. */
    const turns = (start: BattleState): number[] => {
      let s = start;
      const first = s.round;
      const out = [0, 0, 0];
      while (s.activeStackId !== null && s.round < first + 3) {
        const id = s.activeStackId!;
        if (id === "d0") out[s.round - first]! += 1;
        s = applyAction(s, { type: "defend", stackId: id }).state;
      }
      return out;
    };
    const s0 = field();
    const daze = (s: BattleState): BattleState =>
      run(s, (fx) => loseNextTurn(fx, "d0"));
    expect(turns(s0)).toEqual([1, 1, 1]);
    // d0 has not acted yet: this round's turn is lost.
    expect(nextTurnClock(s0, "d0")).toBe(1);
    expect(turns(daze(s0))).toEqual([0, 1, 1]);
    // d0 has just acted: next round's is.
    let s = s0;
    while (s.activeStackId !== "d0")
      s = applyAction(s, { type: "defend", stackId: s.activeStackId! }).state;
    s = applyAction(s, { type: "defend", stackId: "d0" }).state;
    if (s.round === s0.round) {
      expect(nextTurnClock(s, "d0")).toBe(2);
      expect(turns(daze(s))).toEqual([0, 0, 1]);
    }
    // Never twice in a row.
    const twice = daze(daze(s0));
    expect(kinds(twice, "d0").filter((k) => k === "dazed")).toHaveLength(1);
  });

  it("endBanes ends what harms and keeps what helps", () => {
    const s = withConditions(field(), "a0", [
      { kind: "terrified", clock: 2 },
      { kind: "burning", size: 4, clock: 3 },
      { kind: "enraged", size: 50, clock: 2 },
    ]);
    expect(
      kinds(
        run(s, (fx) => endBanes(fx, "a0")),
        "a0",
      ),
    ).toEqual(["enraged"]);
  });
});

it("a wall with a clock goes away by itself (Iron Wall)", () => {
  const h = { col: 4, row: 4 };
  let s = run(
    field(),
    (fx) => void fx.addGround({ kind: "rock", hex: h, clock: 1 }),
  );
  expect(groundAt(s, h)?.class).toBe("blocking");
  const round = s.round;
  while (s.round === round && isAlive(stack(s, "a0")))
    s = applyAction(s, { type: "defend", stackId: s.activeStackId! }).state;
  expect(groundAt(s, h)).toBeNull();
});
