/**
 * The creature ability primitives of CREATURES_V3.md 3.8 (bead bzc.187),
 * on test creatures: no creature of the game uses them yet.
 */
import { describe, expect, it } from "vitest";
import {
  adjacentBonus,
  applyAction,
  breath,
  chooseAiAction,
  createBattle,
  legalActions,
  pierce,
  previewAttack,
  runAutoBattle,
  splash,
  walkAfterSteps,
} from "../../../src/core/battle/index.ts";
import type {
  AttackAction,
  BattleCreatureStats,
  BattleEvent,
  BattleSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { registerAbility } from "../../../src/core/battle/registry.ts";
import { planBatch } from "../../../src/ui/battle/schedule.ts";
import { summarizePreview } from "../../../src/ui/battle/preview.ts";
import { damageEvents, patchStack, start, stack } from "./helpers.ts";
import { createRng } from "../../../src/core/rng.ts";
import { strikeAreaHexes } from "../../../src/ui/battle/targeting.ts";
import "../../../src/core/battle/factions/index.ts";

registerAbility({
  id: "test:claws",
  name: "Test Claws",
  description: "Attacks twice.",
  strikesTwice: "melee",
});
registerAbility({
  id: "test:volley",
  name: "Test Volley",
  description: "Shoots twice.",
  strikesTwice: "shot",
});

const at = (col: number, row: number): Hex => ({ col, row });

/** A plain creature: 10 HP, Attack and Defense 5, 2 damage, Speed 5. */
function creature(
  abilities: string[] = [],
  more: Partial<BattleCreatureStats> = {},
): BattleCreatureStats {
  return {
    id: `test-${abilities.join("-") || "plain"}`,
    tier: 1,
    hp: 10,
    attack: 5,
    defense: 5,
    damage: 2,
    speed: 5,
    abilities,
    ...more,
  };
}

interface Side {
  readonly abilities?: string[];
  readonly more?: Partial<BattleCreatureStats>;
  readonly count?: number;
  readonly hex: Hex;
}

function setup(a: Side, ...d: Side[]): BattleSetup {
  const side = (list: Side[]) => ({
    hero: null,
    stacks: list.map((s) => ({
      creature: creature(s.abilities, s.more),
      count: s.count ?? 10,
      hex: s.hex,
    })),
  });
  return { seed: 1, obstacles: [], attacker: side([a]), defender: side(d) };
}

const board = (a: Side, ...d: Side[]): BattleState => start(setup(a, ...d));

/** a0 attacks d0 from `from` (default: where it stands, at (6,5)). */
const hit = (
  from: Hex = at(6, 5),
): Extract<AttackAction, { type: "attack" }> => ({
  type: "attack",
  stackId: "a0",
  targetId: "d0",
  from,
});
const shot: AttackAction = { type: "shoot", stackId: "a0", targetId: "d0" };

/** "a0>d0:melee" for each Strike of the action's own chain. */
function strikes(events: readonly BattleEvent[]): string[] {
  return damageEvents(events).map(
    (e) => `${e.sourceId}>${e.targetId}:${e.kind}`,
  );
}

const MELEE: Side = { hex: at(6, 5) };
const FOE: Side = { hex: at(7, 5) };

describe("P1: strikes twice", () => {
  const claws = (a: Partial<Side> = {}, d: Partial<Side> = {}) =>
    board(
      { ...MELEE, abilities: ["test:claws"], ...a },
      { ...FOE, count: 30, ...d },
    );

  it("strikes, takes the retaliation, then strikes again", () => {
    const s = claws();
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual([
      "a0>d0:melee",
      "d0>a0:retaliation",
      "a0>d0:melee",
    ]);
    // The second blow comes from the stack the retaliation left.
    expect(p.secondStrike!.breakdown.count).toBeLessThan(
      p.strike!.breakdown.count,
    );
    expect(p.damage).toBe(p.strike!.damage + p.secondStrike!.damage);
    expect(p.kills).toBe(p.strike!.kills + p.secondStrike!.kills);
    expect(p.secondRetaliation).toBeNull();
    const after = applyAction(s, hit());
    expect(damageEvents(after.events)).toEqual(damageEvents(p.chain));
    expect(stack(after.state, "d0").count).toBe(
      p.secondStrike!.targetCountAfter,
    );
  });

  it("has no second blow when the first kills, or the reply does", () => {
    const kill = previewAttack(claws({}, { count: 1 }), hit());
    expect(strikes(kill.chain)).toEqual(["a0>d0:melee"]);
    expect(kill.secondStrike).toBeNull();
    const die = previewAttack(claws({ count: 1 }, { count: 50 }), hit());
    expect(strikes(die.chain)).toEqual(["a0>d0:melee", "d0>a0:retaliation"]);
    expect(die.secondStrike).toBeNull();
  });

  it("does not double a shot, nor the retaliation it makes", () => {
    const s = board(
      { hex: at(2, 5), abilities: ["test:claws"], more: { shots: 4 } },
      FOE,
    );
    expect(strikes(previewAttack(s, shot).chain)).toEqual(["a0>d0:shot"]);
    // The claws' owner only retaliates once.
    const back = board(MELEE, { ...FOE, abilities: ["test:claws"] });
    expect(strikes(previewAttack(back, hit()).chain)).toEqual([
      "a0>d0:melee",
      "d0>a0:retaliation",
    ]);
  });

  it("a shooter shoots twice, using a shot for each", () => {
    const s = board(
      { hex: at(2, 5), abilities: ["test:volley"], more: { shots: 3 } },
      { ...FOE, count: 30 },
    );
    const p = previewAttack(s, shot);
    expect(strikes(p.chain)).toEqual(["a0>d0:shot", "a0>d0:shot"]);
    const once = applyAction(s, shot).state;
    expect(stack(once, "a0").shotsLeft).toBe(1);
    // The last shot goes alone.
    const last = patchStack(s, "a0", { shotsLeft: 1 });
    expect(strikes(previewAttack(last, shot).chain)).toEqual(["a0>d0:shot"]);
    expect(stack(applyAction(last, shot).state, "a0").shotsLeft).toBe(0);
  });

  it("the preview names the second blow and shows both damages", () => {
    const s = claws();
    const p = previewAttack(s, hit());
    const sum = summarizePreview(s, p);
    expect(sum.strike!.damage).toBe(p.damage);
    expect(sum.strike!.after).toBe(p.secondStrike!.targetCountAfter);
    expect(sum.strike!.bonuses).toContain(
      `Strikes twice: ${p.strike!.damage} + ${p.secondStrike!.damage}`,
    );
  });

  it("the AI attacks for a kill that takes both blows", () => {
    // One blow deals 20 of the target's 30 HP, two kill it.
    const s = board(
      { ...MELEE, abilities: ["test:claws"] },
      { ...FOE, count: 3 },
      { hex: at(14, 0) },
    );
    expect(previewAttack(s, hit()).secondStrike).not.toBeNull();
    const a = chooseAiAction(s);
    expect(a.type).toBe("attack");
    const after = applyAction(s, a).state;
    expect(stack(after, "d0").count).toBe(0);
  });

  it("works in auto-resolve and animates as two lunges", () => {
    const played = runAutoBattle(
      setup({ hex: at(0, 5), abilities: ["test:claws"] }, { hex: at(14, 5) }),
    );
    expect(played.result.winner).toBe("attacker");
    const s = claws();
    const { events } = applyAction(s, hit());
    const beats = planBatch(events, s, { speed: 1, reduced: false });
    expect(beats.filter((b) => b.event.type === "attack")).toHaveLength(2);
  });
});

registerAbility({
  id: "test:guard",
  name: "Test Guard",
  description: "Retaliates twice.",
  retaliations: 2,
});
registerAbility({
  id: "test:ambush",
  name: "Test Ambush",
  description: "When attacked, strikes first.",
  firstStrike: true,
});
registerAbility({
  id: "test:lasso",
  name: "Test Lasso",
  description: "No retaliation.",
  preventsRetaliation: (ctx, owner) => owner.id === ctx.attacker.id,
});

registerAbility({
  id: "test:run",
  name: "Test Run",
  description: "Strikes and returns.",
  strikeAndReturn: true,
});

registerAbility({
  id: "test:glue",
  name: "Test Glue",
  description: "What it hits in melee is stuck.",
  onStrike(ctx, owner) {
    if (owner.id !== ctx.attacker.id || ctx.kind === "shot") return null;
    const target = ctx.defender.id;
    return (fx) => {
      fx.addCondition(target, { kind: "stuck", clock: 2 });
    };
  },
});

/** Three attackers around d0 at (7,5), each next to it. */
function gang(defender: string[]): BattleState {
  const one = (hex: Hex) => ({ creature: creature(), count: 10, hex });
  return start({
    attacker: {
      hero: null,
      stacks: [one(at(6, 5)), one(at(8, 5)), one(at(7, 4))],
    },
    defender: {
      hero: null,
      stacks: [{ creature: creature(defender), count: 25, hex: at(7, 5) }],
    },
  });
}

/** Each of the three attackers in turn strikes d0. */
function gangUp(s: BattleState): { state: BattleState; replies: number } {
  let state = s;
  let replies = 0;
  for (let i = 0; i < 3; i++) {
    const id = state.activeStackId as string;
    const step = applyAction(state, {
      type: "attack",
      stackId: id,
      targetId: "d0",
      from: stack(state, id).hex,
    });
    replies += step.events.filter((e) => e.type === "retaliation").length;
    state = step.state;
  }
  return { state, replies };
}

describe("P2: retaliates twice", () => {
  it("answers two attacks a round, not every one", () => {
    expect(gangUp(gang([])).replies).toBe(1);
    expect(gangUp(gang(["test:guard"])).replies).toBe(2);
  });

  it("has its two again the next round", () => {
    const { state } = gangUp(gang(["test:guard"]));
    const next = applyAction(state, { type: "defend", stackId: "d0" }).state;
    expect(next.round).toBe(2);
    expect(stack(next, "d0").retaliationsThisRound).toBe(0);
    expect(gangUp(next).replies).toBe(2);
  });

  it("answers both blows of a stack that strikes twice", () => {
    const s = board(
      { ...MELEE, abilities: ["test:claws"] },
      { ...FOE, abilities: ["test:guard"], count: 30 },
    );
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual([
      "a0>d0:melee",
      "d0>a0:retaliation",
      "a0>d0:melee",
      "d0>a0:retaliation",
    ]);
    expect(p.retaliationDamage).toBe(
      p.retaliation!.damage + p.secondRetaliation!.damage,
    );
    const sum = summarizePreview(s, p);
    expect(sum.retaliation!.damage).toBe(p.retaliationDamage);
    expect(sum.retaliation!.bonuses).toContain(
      `Retaliates twice: ${p.retaliation!.damage} + ${p.secondRetaliation!.damage}`,
    );
  });
});

describe("P4: first strike", () => {
  const ambush = (a: Partial<Side> = {}, d: Partial<Side> = {}) =>
    board(
      { ...MELEE, ...a },
      { ...FOE, abilities: ["test:ambush"], count: 20, ...d },
    );

  it("retaliates before the blow, and only then", () => {
    const s = ambush();
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual(["d0>a0:retaliation", "a0>d0:melee"]);
    expect(p.firstStrike).toBe(true);
    // The reply comes at full strength, the blow from the survivors.
    expect(p.retaliation!.breakdown.count).toBe(20);
    expect(p.strike!.breakdown.count).toBeLessThan(10);
    const step = applyAction(s, hit());
    expect(damageEvents(step.events)).toEqual(damageEvents(p.chain));
    expect(stack(step.state, "d0").retaliatedThisRound).toBe(true);
    const sum = summarizePreview(s, p);
    expect(sum.firstStrike).toBe(true);
    expect(sum.retaliation!.damage).toBe(p.retaliationDamage);
  });

  it("stops the blow when it kills the attacker", () => {
    const s = ambush({ count: 2 }, { count: 50 });
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual(["d0>a0:retaliation"]);
    expect(p.strike).toBeNull();
    expect(p.noStrike).toBe("attackerDied");
    expect(p.retaliationKills).toBe(2);
    const sum = summarizePreview(s, p);
    expect(sum.noStrike).toMatch(/to the first strike: no attack$/);
    expect(sum.retaliation).not.toBeNull();
    expect(stack(applyAction(s, hit()).state, "d0").count).toBe(50);
  });

  it("does not happen to a shot, or when retaliation is denied", () => {
    const far = board(
      { hex: at(2, 5), more: { shots: 4 } },
      { ...FOE, abilities: ["test:ambush"] },
    );
    expect(strikes(previewAttack(far, shot).chain)).toEqual(["a0>d0:shot"]);
    const s = ambush({ abilities: ["test:lasso"] });
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual(["a0>d0:melee"]);
    expect(p.firstStrike).toBe(false);
    expect(summarizePreview(s, p).noRetaliation).toBe(
      "Test Lasso: no retaliation",
    );
  });

  it("counts against the round's retaliations", () => {
    expect(gangUp(gang(["test:ambush"])).replies).toBe(1);
    expect(gangUp(gang(["test:ambush", "test:guard"])).replies).toBe(2);
  });

  it("works with strikes twice, in auto-resolve and in the animation", () => {
    const s = ambush({ abilities: ["test:claws"] }, { count: 40 });
    const step = applyAction(s, hit());
    expect(strikes(step.events)).toEqual([
      "d0>a0:retaliation",
      "a0>d0:melee",
      "a0>d0:melee",
    ]);
    const beats = planBatch(step.events, s, { speed: 1, reduced: false });
    const order = beats
      .map((b) => b.event.type)
      .filter((t) => t === "attack" || t === "retaliation");
    expect(order).toEqual(["retaliation", "attack", "attack"]);
    const played = runAutoBattle(
      setup({ hex: at(0, 5) }, { hex: at(14, 5), abilities: ["test:ambush"] }),
    );
    expect(played.events.some((e) => e.rule === "first-strike")).toBe(true);
    expect(played.result.winner).not.toBeNull();
  });
});

describe("P3: strike and return", () => {
  /** a0 at (3,5) attacks d0 from (6,5). */
  const runner = (more: string[] = [], d: Partial<Side> = {}) =>
    board(
      { hex: at(3, 5), abilities: ["test:run", ...more] },
      { ...FOE, count: 30, ...d },
    );
  const raid = hit(at(6, 5));

  it("walks back after the retaliation, as the preview says", () => {
    const s = runner();
    const p = previewAttack(s, raid);
    expect(strikes(p.chain)).toEqual(["a0>d0:melee", "d0>a0:retaliation"]);
    expect(p.returnsTo).toEqual(at(3, 5));
    expect(p.hexesMoved).toBe(3);
    const step = applyAction(s, raid);
    expect(stack(step.state, "a0").hex).toEqual(at(3, 5));
    expect(step.events.slice(0, p.chain.length)).toEqual(p.chain);
    expect(summarizePreview(s, p).returns).toBe(true);
    // Walk out, blow, reply, walk back.
    const beats = planBatch(step.events, s, { speed: 1, reduced: false });
    const order = beats
      .map((b) => b.event.type)
      .filter((t) => ["move", "attack", "retaliation"].includes(t));
    expect(order).toEqual(["move", "attack", "retaliation", "move"]);
  });

  it("returns after both blows of a stack that strikes twice", () => {
    const s = runner(["test:claws"]);
    const step = applyAction(s, raid);
    expect(
      strikes(step.events).filter((x) => x === "a0>d0:melee"),
    ).toHaveLength(2);
    expect(stack(step.state, "a0").hex).toEqual(at(3, 5));
  });

  it("stays when the reply sticks it, it dies, or it never left", () => {
    const sticky = runner([], { abilities: ["test:glue"] });
    expect(previewAttack(sticky, raid).returnsTo).toBeNull();
    const stuck = applyAction(sticky, raid).state;
    expect(stack(stuck, "a0").hex).toEqual(at(6, 5));
    const near = board({ ...MELEE, abilities: ["test:run"] }, FOE);
    expect(previewAttack(near, hit()).returnsTo).toBeNull();
    // A dead runner does not move.
    const dead = previewAttack(
      runner([], { count: 50, more: { damage: 50 } }),
      raid,
    );
    expect(dead.returnsTo).toBeNull();
  });

  it("gives no walk after the attack to choose", () => {
    const s = runner();
    const a0 = stack(s, "a0");
    expect(walkAfterSteps(a0.creature)).toBe(0);
    // A walk after the attack is ignored.
    const step = applyAction(s, { ...raid, after: at(5, 5) });
    expect(stack(step.state, "a0").hex).toEqual(at(3, 5));
  });

  it("the AI raids and is back out of reach in auto-resolve", () => {
    // A slow foe: the runner strikes and goes home.
    const s = board(
      { hex: at(3, 5), abilities: ["test:run"], count: 30 },
      { ...FOE, count: 10, more: { speed: 2 } },
    );
    const a = chooseAiAction(s);
    expect(a.type).toBe("attack");
    expect(stack(applyAction(s, a).state, "a0").hex).toEqual(at(3, 5));
    const played = runAutoBattle(
      setup(
        { hex: at(0, 5), abilities: ["test:run"], count: 30 },
        { hex: at(14, 5), more: { speed: 2 } },
      ),
    );
    expect(played.result.winner).toBe("attacker");
    expect(
      played.events.some((e) => e.rule === "engine:strike-and-return"),
    ).toBe(true);
  });
});

registerAbility({
  id: "test:wail",
  name: "Test Wail",
  description: "Shot splash.",
  ...splash({ label: "Test Wail", on: "shot" }),
});
registerAbility({
  id: "test:cleave",
  name: "Test Cleave",
  description: "Melee splash around itself.",
  ...splash({ label: "Test Cleave", on: "melee", around: "self" }),
});
registerAbility({
  id: "test:breath",
  name: "Test Breath",
  description: "Breath.",
  ...breath({ label: "Test Breath" }),
});
registerAbility({
  id: "test:pierce",
  name: "Test Pierce",
  description: "Ignores half the Defense.",
  ...pierce(),
});
registerAbility({
  id: "test:wall",
  name: "Test Wall",
  description: "+3 Defense per neighbour.",
  ...adjacentBonus({
    id: "test:wall",
    label: "Test Wall",
    stat: "defense",
    per: 3,
    max: 6,
  }),
});
registerAbility({
  id: "test:gang",
  name: "Test Gang",
  description: "+3 Attack per friend by the target.",
  ...adjacentBonus({
    id: "test:gang",
    label: "Test Gang",
    stat: "attack",
    per: 3,
    max: 9,
  }),
});

/** Two full armies on hand-picked hexes. */
function armies(attacker: Side[], defender: Side[]): BattleState {
  const side = (list: Side[]) => ({
    hero: null,
    stacks: list.map((s) => ({
      creature: creature(s.abilities, s.more),
      count: s.count ?? 10,
      hex: s.hex,
    })),
  });
  return start({ attacker: side(attacker), defender: side(defender) });
}

describe("shared hooks: splash and breath", () => {
  /** A shooter, its friend next to the target, and a cluster of foes. */
  const wail = (fast: Side[] = []) =>
    armies(
      [
        { hex: at(2, 5), abilities: ["test:wail"], more: { shots: 4 } },
        { hex: at(6, 5), more: { speed: 2 } },
      ],
      [
        { ...FOE, count: 20 },
        { hex: at(8, 5), count: 20 },
        { hex: at(13, 1), count: 20 },
        ...fast,
      ],
    );

  it("splash hits the enemies by the target for half, never a friend", () => {
    const s = wail();
    const p = previewAttack(s, shot);
    expect(strikes(p.chain)).toEqual(["a0>d0:shot", "a0>d1:shot"]);
    const [extra] = p.otherStrikes;
    expect(extra!.breakdown.abilityMultipliers).toEqual([
      { source: "ability:test:wail", label: "Test Wail", percent: 50 },
    ]);
    expect(extra!.damage).toBe(Math.floor(p.damage / 2));
    expect(p.retaliation).toBeNull();
    const after = applyAction(s, shot);
    expect(damageEvents(after.events)).toEqual(damageEvents(p.chain));
    expect(stack(after.state, "a1").count).toBe(10);
    expect(stack(after.state, "a0").shotsLeft).toBe(3);
    expect(summarizePreview(s, p).others).toEqual([
      `Also hits test-plain: ${extra!.damage} damage, ${extra!.kills} killed`,
    ]);
  });

  it("outlines the hexes it covers, for its kind of attack only", () => {
    const a0 = stack(wail(), "a0");
    const area = strikeAreaHexes(a0, at(2, 5), at(7, 5), "shot");
    expect(area).toHaveLength(6);
    expect(area).toContainEqual(at(8, 5));
    expect(strikeAreaHexes(a0, at(6, 5), at(7, 5), "melee")).toEqual([]);
  });

  it("the fast AI aims the splash at the cluster", () => {
    const s = wail();
    const a = chooseAiAction(s, { mode: "fast" });
    expect(a.type).toBe("shoot");
    if (a.type === "shoot") expect(["d0", "d1"]).toContain(a.targetId);
  });

  it("splash around the attacker (cleave); retaliations do not spread", () => {
    const s = armies(
      [{ ...MELEE, abilities: ["test:cleave"], count: 20 }],
      [
        { ...FOE, count: 20 },
        { hex: at(5, 5), count: 20 },
        { hex: at(9, 5), count: 20 },
      ],
    );
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual([
      "a0>d0:melee",
      "a0>d1:special",
      "d0>a0:retaliation",
    ]);
    // Attacked itself, it only retaliates.
    const back = armies(
      [MELEE, { hex: at(9, 9) }],
      [{ ...FOE, abilities: ["test:cleave"] }, { hex: at(8, 5) }],
    );
    expect(strikes(previewAttack(back, hit()).chain)).toEqual([
      "a0>d0:melee",
      "d0>a0:retaliation",
    ]);
  });

  it("breath hits the enemy behind the target, in a straight line", () => {
    const s = armies(
      [{ ...MELEE, abilities: ["test:breath"] }],
      [
        { ...FOE, count: 20 },
        { hex: at(8, 5), count: 20 },
        { hex: at(8, 4), count: 20 },
      ],
    );
    const p = previewAttack(s, hit());
    expect(strikes(p.chain)).toEqual([
      "a0>d0:melee",
      "a0>d1:special",
      "d0>a0:retaliation",
    ]);
    expect(p.otherStrikes[0]!.damage).toBe(p.damage);
    const a0 = stack(s, "a0");
    expect(strikeAreaHexes(a0, at(6, 5), at(7, 5), "melee")).toEqual([
      at(8, 5),
    ]);
    // No hex behind the edge of the field.
    expect(strikeAreaHexes(a0, at(1, 5), at(0, 5), "melee")).toEqual([]);
    // A friend behind is not burnt.
    const friend = armies(
      [{ ...MELEE, abilities: ["test:breath"] }, { hex: at(8, 5) }],
      [{ ...FOE, count: 20 }],
    );
    expect(strikes(previewAttack(friend, hit()).chain)).toEqual([
      "a0>d0:melee",
      "d0>a0:retaliation",
    ]);
  });
});

describe("shared hooks: pierce and adjacent bonus", () => {
  it("pierce ignores half the Defense and is named", () => {
    const more = { defense: 13 };
    const plain = previewAttack(board(MELEE, { ...FOE, more }), hit());
    const s = board({ ...MELEE, abilities: ["test:pierce"] }, { ...FOE, more });
    const p = previewAttack(s, hit());
    expect(p.strike!.breakdown.defenseModifiers).toEqual([
      { source: "test:pierce", label: "Test Pierce", amount: -6 },
    ]);
    expect(p.strike!.breakdown.defense).toBe(7);
    expect(p.damage).toBeGreaterThan(plain.damage);
    expect(summarizePreview(s, p).strike!.bonuses).toContain(
      "Test Pierce −6 Def",
    );
  });

  it("a defense bonus counts the like stacks next to the struck one", () => {
    const wall: Side = { hex: at(7, 5), abilities: ["test:wall"] };
    const near = (hex: Hex): Side => ({ hex, abilities: ["test:wall"] });
    const bonus = (...friends: Side[]) => {
      const s = armies([MELEE], [wall, ...friends]);
      return previewAttack(s, hit()).strike!.breakdown.defenseModifiers.map(
        (m) => [m.label, m.amount],
      );
    };
    expect(bonus()).toEqual([]);
    expect(bonus(near(at(8, 5)))).toEqual([["Test Wall", 3]]);
    expect(bonus(near(at(8, 5)), near(at(7, 4)), near(at(7, 6)))).toEqual([
      ["Test Wall", 6],
    ]);
    // A stack without the ability, or not next to it, does not count.
    expect(bonus({ hex: at(8, 5) }, near(at(10, 5)))).toEqual([]);
  });

  it("an attack bonus counts the like stacks next to the target", () => {
    const s = armies(
      [
        { ...MELEE, abilities: ["test:gang"] },
        { hex: at(8, 5), abilities: ["test:gang"] },
        { hex: at(7, 4), abilities: ["test:gang"] },
      ],
      [{ ...FOE, count: 30 }],
    );
    const p = previewAttack(s, hit());
    expect(p.strike!.breakdown.attackModifiers).toEqual([
      { source: "test:gang", label: "Test Gang", amount: 6 },
    ]);
    // The retaliation of a stack without it gets nothing.
    expect(p.retaliation!.breakdown.attackModifiers).toEqual([]);
  });
});

describe("primitives together: preview == apply (property)", () => {
  const POOL = [
    "test:claws",
    "test:volley",
    "test:guard",
    "test:ambush",
    "test:run",
    "test:wail",
    "test:cleave",
    "test:breath",
    "test:pierce",
    "test:wall",
    "test:gang",
  ];

  it("holds for every attack of random battles", () => {
    let checked = 0;
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const rng = createRng(500 + seed);
      const side = () => ({
        hero: null,
        stacks: Array.from({ length: rng.int(2, 5) }, () => ({
          creature: creature([rng.pick(POOL), rng.pick(POOL)], {
            id: "test-random",
            speed: rng.int(3, 8),
            ...(rng.chance(0.3) ? { shots: rng.int(1, 4) } : {}),
          }),
          count: rng.int(1, 25),
        })),
      });
      let state = createBattle({
        seed,
        attacker: side(),
        defender: side(),
      }).state;
      for (let n = 0; n < 60 && state.winner === null; n++) {
        const actions = legalActions(state);
        const attacks = actions.filter(
          (a): a is AttackAction => a.type === "attack" || a.type === "shoot",
        );
        const action =
          attacks.length > 0 && rng.chance(0.7)
            ? rng.pick(attacks)
            : rng.pick(actions);
        if (action.type !== "attack" && action.type !== "shoot") {
          state = applyAction(state, action).state;
          continue;
        }
        const p = previewAttack(state, action);
        const step = applyAction(state, action);
        expect(step.events.slice(0, p.chain.length)).toEqual(p.chain);
        expect(p.chain.some((e) => e.type === "contentError")).toBe(false);
        for (const e of p.chain) if (e.type === "damage") seen.add(e.rule);
        checked++;
        state = step.state;
      }
    }
    expect(checked).toBeGreaterThan(200);
    expect([...seen]).toEqual(
      expect.arrayContaining([
        "first-strike",
        "ability:test:wail",
        "ability:test:cleave",
        "ability:test:breath",
      ]),
    );
  });
});
