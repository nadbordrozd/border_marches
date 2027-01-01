/**
 * Hero battle rules (src/data/effects.ts RULE_SWITCH_IDS): one hand-built
 * case per rule id, each the rule's catalogue sentence acted out on a tiny
 * board. The last test checks that every id has a case here.
 */
import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  canShoot,
  computeBreakdown,
  conditionKind,
  deployColumns,
  deployZone,
  hasAbility,
  heroActError,
  isLongShot,
  neighbors,
  registerAct,
  type BattleSide,
  type BattleStack,
  type BattleState,
  type ConditionSpec,
  type Hex,
  type StackId,
} from "../../../src/core/battle/index.ts";
import { heroCastError } from "../../../src/core/battle/magic.ts";
import { healFromWounds } from "../../../src/core/battle/creature-abilities.ts";
import {
  Draft,
  Resolver,
  attacksTwice,
  blowUpDamage,
  risingTargets,
} from "../../../src/core/battle/resolve.ts";
import {
  abilityReach,
  heroShootsTwice,
  retaliationLimit,
} from "../../../src/core/battle/rules.ts";
import { RULE_SWITCH_IDS } from "../../../src/data/effects.ts";
import { magicFromProfile } from "../../../src/core/battle/resolver.ts";
import type { HeroBattleProfile } from "../../../src/core/game/battle-profile.ts";
import {
  BOW,
  PIKE,
  S,
  battle,
  cast,
  castAction,
  hpLost,
  kinds,
  ref,
  stack,
  withConditions,
} from "../magic/helpers.ts";

const covered = new Set<string>();

/** A test of one rule id (registered for the coverage check). */
function rule(id: string, title: string, fn: () => void): void {
  covered.add(id);
  it(`${id}: ${title}`, fn);
}

/** Test surgery: give a side's hero these rules. */
function withRules(
  state: BattleState,
  side: BattleSide,
  rules: readonly string[],
): BattleState {
  const st = state.sides[side];
  return {
    ...state,
    sides: {
      ...state.sides,
      [side]: { ...st, rules: [...rules], rulesUsed: [] },
    },
  };
}

/** Test surgery: patch a stack. */
function patch(
  state: BattleState,
  id: StackId,
  p: Partial<BattleStack>,
): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((s) => (s.id === id ? { ...s, ...p } : s)),
  };
}

const CENTRE: Hex = { col: 7, row: 5 };
const around = neighbors(CENTRE);
const at = (i: number): Hex => around[i] as Hex;

/**
 * a0 (Speed 9, acts first) far left; a1 at the centre with a2 beside it;
 * d0 beside a1, d1 beside d0. Both sides have heroes; the defender's hero
 * has no book.
 */
function board(
  opts: {
    mine?: Parameters<typeof battle>[0]["mine"];
    theirs?: Parameters<typeof battle>[0]["theirs"];
    magic?: Parameters<typeof battle>[0]["magic"];
  } = {},
): BattleState {
  return battle({
    mine: opts.mine ?? [
      { hex: { col: 1, row: 1 } },
      { hex: CENTRE },
      { hex: at(3) },
    ],
    theirs: opts.theirs ?? [{ hex: at(0) }, { hex: neighbors(at(0))[0]! }],
    enemyMagic: { power: 0, mana: 0, pages: [] },
    ...(opts.magic ? { magic: opts.magic } : {}),
  });
}

function fx(state: BattleState): { d: Draft; fx: Resolver } {
  const d = new Draft(state);
  return { d, fx: new Resolver(d, () => false) };
}

function cond(state: BattleState, id: StackId, kind: string) {
  return stack(state, id).conditions.find((c) => c.kind === kind);
}

/** Every stack defends until round `n` starts. */
function toRound(state: BattleState, n: number): BattleState {
  let s = state;
  for (let i = 0; i < 100 && s.round < n && s.winner === null; i++) {
    s = applyAction(s, {
      type: "defend",
      stackId: s.activeStackId as string,
    }).state;
  }
  return s;
}

const totalHp = (s: BattleStack): number =>
  s.count === 0 ? 0 : (s.count - 1) * s.creature.hp + s.topHp;

describe("casting rules", () => {
  rule("second-cast-other-school", "a second page of another school", () => {
    const s0 = withRules(board(), "attacker", ["second-cast-other-school"]);
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    // Hush is opposed to Bloom, Storm allied: both are other schools.
    expect(actionError(s1, castAction(s1, "hush-now", [S("d0")]))).toBeNull();
    expect(actionError(s1, castAction(s1, "jolt", [S("d0")]))).toBeNull();
    expect(actionError(s1, castAction(s1, "thornskin", [S("a1")]))).toMatch(
      /different school/,
    );
    // In a later round too (bead bzc.245: the Glove is not round 1 only).
    const r3 = cast({ ...s0, round: 3 }, "nettle", [S("d0")]).state;
    expect(actionError(r3, castAction(r3, "jolt", [S("d0")]))).toBeNull();
    const s2 = cast(s1, "jolt", [S("d0")]).state;
    expect(heroActError(s2, "attacker", "hush-now")).toMatch(/twice/);
    const plain = cast(board(), "nettle", [S("d0")]).state;
    expect(
      actionError(plain, castAction(plain, "hush-now", [S("d0")])),
    ).toMatch(/already cast/);
  });

  rule("second-cast-round-1", "Vow of the Opening: any school", () => {
    const s0 = withRules(board(), "attacker", ["second-cast-round-1"]);
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    expect(actionError(s1, castAction(s1, "jolt", [S("d0")]))).toBeNull();
    const s2 = cast(s1, "jolt", [S("d0")]).state;
    expect(heroActError(s2, "attacker", "hush-now")).toMatch(/twice/);
  });

  rule("second-cast-once", "Tinderbox: a second spell, once a battle", () => {
    const s0 = withRules(board(), "attacker", ["second-cast-once"]);
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    // The first cast does not use it up; the second, of any school, does.
    expect(s1.sides.attacker.rulesUsed).toEqual([]);
    const s2 = cast(s1, "jolt", [S("d0")]).state;
    expect(s2.sides.attacker.rulesUsed).toEqual(["second-cast-once"]);
    expect(heroActError(s2, "attacker", "hush-now")).toMatch(/twice/);
    const r2 = cast({ ...s2, round: 2 }, "hush-now", [S("d0")]).state;
    expect(actionError(r2, castAction(r2, "on-credit", [S("d0")]))).toMatch(
      /already cast/,
    );
    // Beside the Glove it is kept for a second spell of the same school.
    const both = withRules(board(), "attacker", [
      "second-cast-other-school",
      "second-cast-once",
    ]);
    const b2 = cast(cast(both, "nettle", [S("d0")]).state, "jolt", [
      S("d0"),
    ]).state;
    expect(b2.sides.attacker.rulesUsed).toEqual([]);
  });

  rule("cast-fires-up", "The Odd Cufflink: every spell", () => {
    const s0 = withRules(board(), "attacker", ["cast-fires-up"]);
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    expect(cond(s1, "a0", "fired-up")).toMatchObject({ size: 3, clock: 2 });
  });

  rule("spell-damage-30", "Leaky Bucket: 30% more", () => {
    const base = patch(board(), "d0", { count: 60, initialCount: 60 });
    const x = hpLost(base, cast(base, "jolt", [S("d0")]).state, "d0");
    const wet = withRules(base, "attacker", ["spell-damage-30"]);
    expect(hpLost(wet, cast(wet, "jolt", [S("d0")]).state, "d0")).toBe(
      Math.floor(x * 1.3),
    );
    // Not the enemy's own effects on us.
    const foe = withRules(base, "defender", ["spell-damage-30"]);
    expect(hpLost(foe, cast(foe, "jolt", [S("d0")]).state, "d0")).toBe(x);
  });

  rule("first-scroll-free", "Packrat 3: the first scroll is free", () => {
    const s0 = withRules(
      board({ magic: { scrolls: ["jolt", "jolt"] } }),
      "attacker",
      ["first-scroll-free"],
    );
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    expect(
      actionError(s1, castAction(s1, "jolt", [S("d0")], { scroll: true })),
    ).toBeNull();
    const s2 = cast(s1, "jolt", [S("d0")], { scroll: true }).state;
    expect(
      actionError(s2, castAction(s2, "jolt", [S("d0")], { scroll: true })),
    ).toMatch(/already cast/);
  });

  rule("unspent-page", "The Unspent Page's page is never spent", () => {
    const s0 = withRules(
      board({ magic: { unspentPage: "nettle" } }),
      "attacker",
      ["unspent-page"],
    );
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    expect(s1.sides.attacker.magic!.spent).not.toContain("nettle");
    expect(s1.sides.attacker.magic!.mana).toBe(56);
    expect(heroCastError(s1, "attacker", "nettle", false)).toBeNull();
  });

  rule("tier1-twice", "The Torn Corner: tier 1 pages twice", () => {
    const s0 = withRules(board(), "attacker", ["tier1-twice"]);
    const s1 = cast(s0, "nettle", [S("d0")]).state;
    expect(heroCastError(s1, "attacker", "nettle", false)).toBeNull();
    const plain = cast(board(), "nettle", [S("d0")]).state;
    expect(heroCastError(plain, "attacker", "nettle", false)).toMatch(/spent/);
  });

  rule("scrolls-kept", "Vow of the Borrowed Book", () => {
    const s0 = withRules(board({ magic: { scrolls: ["jolt"] } }), "attacker", [
      "scrolls-kept",
    ]);
    const s1 = cast(s0, "jolt", [S("d0")], { scroll: true }).state;
    const m = s1.sides.attacker.magic!;
    expect(m.scrolls).toEqual(["jolt"]);
    expect(m.mana).toBe(56);
    expect(heroCastError(s1, "attacker", "jolt", true)).toMatch(/spent/);
  });

  rule("first-scroll-kept", "Bookbinder's Thread", () => {
    const s0 = withRules(
      board({ magic: { scrolls: ["jolt", "hush-now"] } }),
      "attacker",
      ["first-scroll-kept"],
    );
    const s1 = cast(s0, "jolt", [S("d0")], { scroll: true }).state;
    expect(s1.sides.attacker.magic!.scrolls).toEqual(["jolt", "hush-now"]);
    expect(s1.sides.attacker.magic!.scrollsUsed).toEqual([]);
    expect(s1.sides.attacker.magic!.mana).toBe(60);
  });

  rule("hush-unspent-own", "Vow of the Grave", () => {
    const s0 = withRules(board(), "attacker", ["hush-unspent-own"]);
    const own = cast(s0, "on-credit", [S("a1")]).state;
    expect(own.sides.attacker.magic!.spent).not.toContain("on-credit");
    const foe = cast(s0, "on-credit", [S("d0")]).state;
    expect(foe.sides.attacker.magic!.spent).toContain("on-credit");
  });

  rule("fuel-triples", "Bonfire: Fuel triples the size", () => {
    const base = withConditions(
      patch(board(), "d0", { count: 60, initialCount: 60 }),
      "d0",
      [{ kind: "shielded", size: 2, clock: 3 }],
    );
    const fuel = ref(base, "d0", "shielded");
    const doubled = cast(base, "jolt", [S("d0")], { fuel }).state;
    const tripled = cast(
      withRules(base, "attacker", ["fuel-triples"]),
      "jolt",
      [S("d0")],
      { fuel },
    ).state;
    const big = patch(board(), "d0", { count: 60, initialCount: 60 });
    const x = hpLost(big, cast(big, "jolt", [S("d0")]).state, "d0");
    expect(hpLost(base, doubled, "d0")).toBe(2 * x);
    expect(hpLost(base, tripled, "d0")).toBe(3 * x);
  });

  rule("storm-spares-own", "Vow of the Pyre", () => {
    const s0 = board();
    expect(hpLost(s0, cast(s0, "jolt", [S("a1")]).state, "a1")).toBeGreaterThan(
      0,
    );
    const v = withRules(s0, "attacker", ["storm-spares-own"]);
    const s1 = cast(v, "jolt", [S("a1")]).state;
    expect(hpLost(v, s1, "a1")).toBe(0);
    // The blast puts heart into it.
    expect(cond(s1, "a1", "fired-up")).toMatchObject({ size: 5, clock: 2 });
  });

  rule("chain-lightning", "a page's Harm to a Drenched enemy jumps", () => {
    const s0 = withConditions(
      withRules(
        board({
          mine: [{ hex: { col: 1, row: 1 } }],
          theirs: [
            { hex: CENTRE, count: 30 },
            { hex: at(0), count: 30 },
          ],
        }),
        "attacker",
        ["chain-lightning"],
      ),
      "d0",
      [{ kind: "drenched", size: 20, clock: 3 }],
    );
    const s1 = cast(s0, "jolt", [S("d0")]).state;
    // Half of Jolt's 40.
    expect(hpLost(s0, s1, "d1")).toBe(20);
  });

  rule("spillover", "the first bane spills to an adjacent stack", () => {
    const s0 = withRules(board(), "attacker", ["spillover"]);
    const s1 = cast(s0, "hush-now", [S("d0")]).state;
    expect(kinds(s1, "d0")).toContain("hushed");
    expect(kinds(s1, "d1")).toContain("hushed");
    expect(s1.sides.attacker.rulesUsed).toContain("spillover");
    const plain = cast(board(), "hush-now", [S("d0")]).state;
    expect(kinds(plain, "d1")).not.toContain("hushed");
  });

  it("Spillover never lands on the caster's own stack", () => {
    // d0's only neighbours are the caster's a1 and a2.
    const s0 = withRules(
      board({ theirs: [{ hex: at(0) }, { hex: { col: 13, row: 9 } }] }),
      "attacker",
      ["spillover"],
    );
    const s1 = cast(s0, "hush-now", [S("d0")]).state;
    expect(kinds(s1, "d0")).toContain("hushed");
    for (const id of ["a0", "a1", "a2", "d1"])
      expect(kinds(s1, id), id).not.toContain("hushed");
  });
});

describe("clock rules", () => {
  const withClocks = (rules: string[]): BattleState =>
    withRules(
      withConditions(
        withConditions(board(), "a1", [
          { kind: "fired-up", size: 2, clock: 1 },
          { kind: "slowed", size: 1, clock: 1 },
        ]),
        "a2",
        [{ kind: "fired-up", size: 2, clock: 1 }],
      ),
      "attacker",
      rules,
    );

  rule("own-clocks-frozen", "The Hourglass: no clock ticks", () => {
    const s = toRound(withClocks(["own-clocks-frozen"]), 2);
    expect(kinds(s, "a1")).toEqual(
      expect.arrayContaining(["fired-up", "slowed"]),
    );
    expect(kinds(toRound(withClocks([]), 2), "a1")).not.toContain("fired-up");
  });

  rule("banes-1-shorter", "The Upper Bulb: banes end a round sooner", () => {
    const clock = (rules: string[]): number | null | undefined => {
      const { d, fx: r } = fx(withRules(board(), "attacker", rules));
      r.addCondition("a1", { kind: "slowed", size: 2, clock: 3 });
      return cond(d.toState(), "a1", "slowed")?.clock;
    };
    expect(clock([])).toBe(3);
    expect(clock(["banes-1-shorter"])).toBe(2);
    // Never to nothing, and never the enemy's.
    const { d, fx: r } = fx(
      withRules(board(), "attacker", ["banes-1-shorter"]),
    );
    r.addCondition("a1", { kind: "slowed", size: 2, clock: 1 });
    r.addCondition("d0", { kind: "slowed", size: 2, clock: 3 });
    expect(cond(d.toState(), "a1", "slowed")?.clock).toBe(1);
    expect(cond(d.toState(), "d0", "slowed")?.clock).toBe(3);
  });

  rule("boons-1-longer", "The Lower Bulb: boons last a round more", () => {
    const { d, fx: r } = fx(withRules(board(), "attacker", ["boons-1-longer"]));
    r.addCondition("a1", { kind: "fired-up", size: 2, clock: 2 });
    r.addCondition("d0", { kind: "fired-up", size: 2, clock: 2 });
    expect(cond(d.toState(), "a1", "fired-up")?.clock).toBe(3);
    expect(cond(d.toState(), "d0", "fired-up")?.clock).toBe(2);
  });
});

describe("link rules", () => {
  rule("link-passes", "Treaty Ink: a dying end passes on", () => {
    const linked = (rules: string[]): BattleState =>
      withRules(
        withConditions(patch(board(), "a2", { count: 1 }), "a1", [
          { kind: "scapegoat", link: "a2", clock: 3 },
        ]),
        "attacker",
        rules,
      );
    const s0 = linked(["link-passes"]);
    const s1 = cast(s0, "jolt", [S("a2")]).state;
    expect(stack(s1, "a2").count).toBe(0);
    const c = cond(s1, "a1", "scapegoat");
    expect(c).toBeDefined();
    expect(c?.link).not.toBe("a2");
    const plain = cast(linked([]), "jolt", [S("a2")]).state;
    expect(cond(plain, "a1", "scapegoat")).toBeUndefined();
  });

  rule("links-clockless", "Vow of the Still Air", () => {
    const s0 = withRules(board(), "attacker", ["links-clockless"]);
    const s1 = cast(s0, "scapegoat", [S("a1"), S("a2")]).state;
    expect(cond(s1, "a1", "scapegoat")?.clock).toBeNull();
  });
});

describe("ground and remains rules", () => {
  rule("gleaner", "using remains returns 2 mana", () => {
    const withCorpse = (s: BattleState): BattleState => ({
      ...s,
      ground: [
        ...s.ground,
        {
          hex: { col: 2, row: 3 },
          kind: "corpse",
          class: "remains",
          school: null,
          size: 0,
          clock: null,
          remains: { creature: PIKE, owner: "attacker", initialCount: 5 },
          source: "test",
        },
      ],
    });
    const mana = (rules: string[]): number => {
      const s0 = withRules(withCorpse(board()), "attacker", rules);
      const s1 = cast(s0, "second-shift", [{ hex: { col: 2, row: 3 } }]).state;
      return s1.sides.attacker.magic!.mana;
    };
    expect(mana(["gleaner"]) - mana([])).toBe(2);
  });

  rule("mirror-ward", "Warded stacks take no Harm from ground", () => {
    const s = withConditions(board(), "a1", [{ kind: "warded", size: 30 }]);
    const harm = (st: BattleState): number => {
      const { d, fx: r } = fx(st);
      return d.within(null, "ground:fire", () => r.harm("a1", 10));
    };
    expect(harm(s)).toBe(7);
    expect(harm(withRules(s, "attacker", ["mirror-ward"]))).toBe(0);
  });

  rule("firewalkers", "no harm from fire or from its own blasts", () => {
    const s = board();
    const harm = (st: BattleState, rule0: string): number => {
      const { d, fx: r } = fx(st);
      return d.within(null, rule0, () => r.harm("a1", 10));
    };
    const fw = withRules(s, "attacker", ["firewalkers"]);
    expect(harm(s, "condition:burning")).toBe(10);
    expect(harm(fw, "condition:burning")).toBe(0);
    expect(harm(fw, "ground:fire")).toBe(0);
    expect(harm(fw, "nettle")).toBe(10);
    const blast = (side: "attacker" | "defender"): number =>
      fx(fw).fx.harm("a1", 10, { area: { centre: CENTRE, side } });
    expect(blast("attacker")).toBe(0);
    expect(blast("defender")).toBe(10);
  });

  rule("seed-bombs", "a shooter's first shot leaves brambles", () => {
    const s0 = withRules(
      board({
        mine: [{ hex: { col: 1, row: 1 }, creature: { ...BOW, speed: 9 } }],
        theirs: [{ hex: CENTRE, count: 30 }],
      }),
      "attacker",
      ["seed-bombs"],
    );
    const s1 = applyAction(s0, {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    }).state;
    expect(
      s1.ground.some(
        (g) => g.kind === "brambles" && g.hex.col === 7 && g.hex.row === 5,
      ),
    ).toBe(true);
    expect(s1.sides.attacker.rulesUsed).toContain("seed-bombs:a0");
  });
});

describe("retaliation rules", () => {
  /** d0 at the centre with a0, a1 and a2 all beside it. */
  const retBoard = (): BattleState =>
    battle({
      mine: [{ hex: at(1) }, { hex: at(2) }, { hex: at(3) }],
      theirs: [{ hex: CENTRE }, { hex: { col: 13, row: 9 } }],
      enemyMagic: { power: 0, mana: 0, pages: [] },
    });
  /** d0 is struck by a1 `n` times in one round; its retaliations. */
  const retaliations = (s: BattleState, n: number): number => {
    const { d, fx: r } = fx(s);
    for (let i = 0; i < n; i++) {
      d.beginStep();
      r.strikeKind(["a1", "a2", "a0"][i] as string, "d0", "melee", 0);
      r.resolveReactions();
    }
    return d.events.filter((e) => e.type === "retaliation").length;
  };
  const big = (s: BattleState): BattleState =>
    patch(patch(s, "d0", { count: 200, initialCount: 200 }), "a1", {
      count: 500,
      initialCount: 500,
    });

  rule("riposte-1", "the strongest stack retaliates twice", () => {
    expect(retaliations(big(retBoard()), 3)).toBe(1);
    expect(
      retaliations(withRules(big(retBoard()), "defender", ["riposte-1"]), 3),
    ).toBe(2);
  });

  rule("riposte-2", "the two strongest", () => {
    const s = withRules(big(retBoard()), "defender", ["riposte-2"]);
    expect(retaliationLimit(s, stack(s, "d1"))).toBe(2);
    expect(
      retaliationLimit(
        withRules(big(retBoard()), "defender", ["riposte-1"]),
        stack(s, "d1"),
      ),
    ).toBe(1);
  });

  rule("riposte-3", "the three strongest", () => {
    const s = withRules(board(), "attacker", ["riposte-3"]);
    for (const id of ["a0", "a1", "a2"])
      expect(retaliationLimit(s, stack(s, id))).toBe(2);
  });

  rule("shield-wall", "Shielded stacks retaliate every time", () => {
    const s = withRules(
      withConditions(big(retBoard()), "d0", [{ kind: "shielded", size: 2 }]),
      "defender",
      ["shield-wall"],
    );
    expect(retaliations(s, 3)).toBe(3);
  });

  rule("peace-dividend", "no retaliation from a Mollified stack", () => {
    const s = withConditions(big(retBoard()), "d0", [
      { kind: "mollified", size: 25 },
    ]);
    expect(retaliations(s, 1)).toBe(1);
    expect(retaliations(withRules(s, "attacker", ["peace-dividend"]), 1)).toBe(
      0,
    );
  });

  rule("gag-rule", "Hushed enemies cannot retaliate", () => {
    const s = withConditions(big(retBoard()), "d0", [{ kind: "hushed" }]);
    expect(retaliations(s, 1)).toBe(1);
    expect(retaliations(withRules(s, "attacker", ["gag-rule"]), 1)).toBe(0);
  });
});

describe("gates, shooting, timeline and the Command", () => {
  rule("gates-double-hp", "Vow of Bare Hands", () => {
    const sleep: ConditionSpec = {
      kind: "asleep",
      gate: { measure: "hp", max: 150 },
    };
    const land = (s: BattleState): boolean => {
      const { fx: r } = fx(s);
      return r.addCondition("a1", sleep).landed;
    };
    expect(land(board())).toBe(true);
    expect(land(withRules(board(), "attacker", ["gates-double-hp"]))).toBe(
      false,
    );
  });

  rule("soaked-powder", "Drenched enemy shooters cannot shoot", () => {
    const s0 = withConditions(
      board({
        mine: [{ hex: { col: 1, row: 1 }, creature: { ...BOW, speed: 9 } }],
        theirs: [{ hex: CENTRE }],
      }),
      "a0",
      [{ kind: "drenched", size: 20 }],
    );
    expect(canShoot(s0, "a0")).toBe(true);
    expect(canShoot(withRules(s0, "defender", ["soaked-powder"]), "a0")).toBe(
      false,
    );
  });

  rule("heartened-survives-once", "Vow of Flesh and Blood", () => {
    const s0 = withConditions(board(), "a0", [{ kind: "heartened" }]);
    const kept = applyAction(
      withRules(s0, "attacker", ["heartened-survives-once"]),
      { type: "defend", stackId: "a0" },
    ).state;
    expect(kinds(kept, "a0")).toContain("heartened");
    expect(kept.activeStackId).toBe("a0");
    const plain = applyAction(s0, { type: "defend", stackId: "a0" }).state;
    expect(kinds(plain, "a0")).not.toContain("heartened");
  });

  rule("mob-rule", "spending Heartened fires the stack up", () => {
    const s0 = withRules(
      withConditions(board(), "a0", [{ kind: "heartened" }]),
      "attacker",
      ["mob-rule"],
    );
    const s1 = applyAction(s0, { type: "defend", stackId: "a0" }).state;
    expect(cond(s1, "a0", "fired-up")?.size).toBe(3);
  });

  registerAct({
    id: "test-drill-command",
    name: "Test Command",
    text: "Choose a stack.",
    kind: "command",
    targets: 1,
    resolve() {},
  });
  const command = (rules: string[]): BattleState =>
    applyAction(withRules(board(), "attacker", rules), {
      type: "heroAct",
      stackId: "a0",
      act: "test-drill-command",
      targets: [S("a1")],
    }).state;

  rule("drill-sergeant-1", "Command targets gain Fired Up 2", () => {
    const s = command(["drill-sergeant-1"]);
    expect(cond(s, "a1", "fired-up")?.size).toBe(2);
    expect(kinds(s, "a1")).not.toContain("shielded");
    expect(kinds(command([]), "a1")).not.toContain("fired-up");
  });

  rule("drill-sergeant-3", "and Shielded 3", () => {
    const s = command(["drill-sergeant-3"]);
    expect(cond(s, "a1", "fired-up")?.size).toBe(2);
    expect(cond(s, "a1", "shielded")?.size).toBe(3);
  });
});

describe("Drill Sergeant and the stacks a Command makes Strike", () => {
  it("Stampede's own strikers gain it, the enemy picked does not", () => {
    const s0 = withRules(board(), "attacker", ["drill-sergeant-1"]);
    const side = s0.sides.attacker;
    const s = applyAction(
      {
        ...s0,
        sides: {
          ...s0.sides,
          attacker: {
            ...side,
            hero: { ...side.hero!, command: "stampede", commandC: 1 },
          },
        },
      },
      {
        type: "heroAct",
        stackId: "a0",
        act: "stampede",
        targets: [S("d0")],
      },
    ).state;
    expect(cond(s, "a1", "fired-up")?.size).toBe(2);
    expect(kinds(s, "a0")).not.toContain("fired-up");
    expect(kinds(s, "d0")).not.toContain("fired-up");
  });

  it("an enemy stack that Tame turns gains nothing by it", () => {
    const s0 = withRules(board(), "attacker", [
      "drill-sergeant-1",
      "drill-sergeant-3",
    ]);
    const side = s0.sides.attacker;
    const s = applyAction(
      {
        ...s0,
        sides: {
          ...s0.sides,
          attacker: {
            ...side,
            hero: { ...side.hero!, command: "tame", commandC: 40 },
          },
        },
      },
      { type: "heroAct", stackId: "a0", act: "tame", targets: [S("d0")] },
    ).state;
    expect(stack(s, "d0").side).toBe("attacker");
    expect(kinds(s, "d0")).toEqual(["turned"]);
  });
});

describe("ability reach (Long Shadow)", () => {
  const strong = (s: BattleState): BattleState =>
    patch(s, "a1", { count: 50, initialCount: 50 });

  rule("long-shadow-1", "the strongest stack reaches 2", () => {
    const s = withRules(strong(board()), "attacker", ["long-shadow-1"]);
    expect(abilityReach(s, stack(s, "a1"))).toBe(2);
    expect(abilityReach(s, stack(s, "a2"))).toBe(1);
    expect(abilityReach(strong(board()), stack(s, "a1"))).toBe(1);
  });

  rule("long-shadow-2", "the two strongest", () => {
    const s = withRules(strong(board()), "attacker", ["long-shadow-2"]);
    expect(abilityReach(s, stack(s, "a0"))).toBe(2);
    expect(abilityReach(s, stack(s, "a2"))).toBe(1);
  });

  rule("long-shadow-3", "every stack", () => {
    const s = withRules(board(), "attacker", ["long-shadow-3"]);
    for (const id of ["a0", "a1", "a2"])
      expect(abilityReach(s, stack(s, id))).toBe(2);
  });
});

describe("deployment (Vanguard)", () => {
  const army = (rules: string[]) => ({
    hero: { attack: 0, defense: 0 },
    rules,
    stacks: [{ creature: PIKE, count: 5 }],
  });
  const setup = (rules: string[]) => ({
    seed: 1,
    obstacles: [],
    attacker: army(rules),
    defender: { hero: null, stacks: [{ creature: PIKE, count: 5 }] },
  });
  const cols = (rules: string[]) => [
    ...new Set(deployZone(setup(rules), "attacker").map((h) => h.col)),
  ];

  rule("vanguard-1", "rearrange within the deployment column", () => {
    expect(deployColumns(army(["vanguard-1"]))).toBe(1);
    expect(cols(["vanguard-1"])).toEqual([0]);
    expect(deployColumns(army([]))).toBe(0);
  });

  rule("vanguard-2", "within the first 2 columns", () => {
    expect(cols(["vanguard-2"])).toEqual([0, 1]);
  });

  rule("vanguard-3", "within the first 3 columns", () => {
    expect(cols(["vanguard-3"])).toEqual([0, 1, 2]);
  });
});

describe("condition-kind rules", () => {
  const breakdown = (s: BattleState, a: StackId, d: StackId) =>
    computeBreakdown({
      state: s,
      attacker: stack(s, a),
      defender: stack(s, d),
      kind: "melee",
      hexesMoved: 0,
    });

  rule("cold-hands", "Frozen's Strike is x 300%", () => {
    const s = withConditions(board(), "d0", [{ kind: "frozen", clock: 1 }]);
    const pct = (st: BattleState) =>
      breakdown(st, "a1", "d0").abilityMultipliers.find(
        (m) => m.label === "Frozen",
      )?.percent;
    expect(pct(s)).toBe(200);
    expect(pct(withRules(s, "attacker", ["cold-hands"]))).toBe(300);
  });

  rule("double-or-nothing", "Lucky x 200%, then Jinxed", () => {
    const s = withRules(
      withConditions(board(), "a1", [{ kind: "lucky" }]),
      "attacker",
      ["double-or-nothing"],
    );
    expect(
      breakdown(s, "a1", "d0").abilityMultipliers.find(
        (m) => m.label === "Lucky",
      )?.percent,
    ).toBe(200);
    const { d, fx: r } = fx(s);
    r.endCondition("a1", cond(s, "a1", "lucky")!.uid);
    expect(d.get("a1").conditions.find((c) => c.kind === "jinxed")?.size).toBe(
      25,
    );
  });

  /** a1 at 5 of 10 Pikemen, bearing `spec`; its turn-start hook runs. */
  const turnStart = (
    rules: string[],
    spec: ConditionSpec,
    id: StackId = "a1",
  ): { before: BattleState; d: Draft } => {
    const s = withRules(
      withConditions(patch(board(), "a1", { count: 5 }), id, [spec]),
      "attacker",
      rules,
    );
    const c = cond(s, id, spec.kind)!;
    const { d, fx: r } = fx(s);
    conditionKind(c.kind).onTurnStart?.(r, id, c);
    r.resolveReactions();
    return { before: s, d };
  };

  rule("green-thumb", "Mending heals half again", () => {
    const m = { kind: "mending", size: 10 };
    const plain = turnStart([], m);
    const green = turnStart(["green-thumb"], m);
    expect(
      totalHp(plain.d.get("a1")) - totalHp(stack(plain.before, "a1")),
    ).toBe(10);
    expect(
      totalHp(green.d.get("a1")) - totalHp(stack(green.before, "a1")),
    ).toBe(15);
  });

  rule("harvest", "Ripening grows by 20", () => {
    const { d } = turnStart(["harvest"], { kind: "ripening", size: 10 });
    expect(
      d.get("a1").conditions.find((c) => c.kind === "ripening")?.size,
    ).toBe(30);
  });

  rule("compound-interest", "an enemy's Reckoning grows by half", () => {
    const s = withRules(
      withConditions(board(), "d0", [{ kind: "reckoning", size: 10 }]),
      "attacker",
      ["compound-interest"],
    );
    const c = cond(s, "d0", "reckoning")!;
    const { d, fx: r } = fx(s);
    conditionKind("reckoning").onTurnStart?.(r, "d0", c);
    expect(
      d.get("d0").conditions.find((x) => x.kind === "reckoning")?.size,
    ).toBe(15);
  });

  /** d0 is Leeched with its far end a1 (at 5 of 10); d0's turn starts. */
  const leech = (rules: string[]) => {
    const s = withRules(
      withConditions(patch(board(), "a1", { count: 5 }), "d0", [
        { kind: "leeched", size: 6, link: "a1" },
      ]),
      "attacker",
      rules,
    );
    const c = cond(s, "d0", "leeched")!;
    const { d, fx: r } = fx(s);
    conditionKind("leeched").onTurnStart?.(r, "d0", c);
    return { gained: totalHp(d.get("a1")) - totalHp(stack(s, "a1")), d };
  };

  rule("bloodletting", "Leeched heals its far end twice", () => {
    expect(leech([]).gained).toBe(6);
    expect(leech(["bloodletting"]).gained).toBe(12);
  });

  rule("thicker-than-water", "Leeched's heal fires the far end up", () => {
    const { d } = leech(["thicker-than-water"]);
    expect(
      d.get("a1").conditions.find((c) => c.kind === "fired-up")?.size,
    ).toBe(3);
    // Each drink adds 3, up to 9.
    const again = () => {
      const { d: d2, fx: r } = fx(d.toState());
      for (let i = 0; i < 4; i++) healFromWounds(r, "a1", 1);
      return d2.get("a1").conditions.find((c) => c.kind === "fired-up")?.size;
    };
    expect(again()).toBe(9);
  });

  /** d0 strikes a1 (Thorned 5) with `kind`; d0's conditions after. */
  const thorns = (rules: string[], kind: "melee" | "shot" = "melee") => {
    const s = withRules(
      withConditions(board(), "a1", [{ kind: "thorned", size: 5 }]),
      "attacker",
      rules,
    );
    const { d, fx: r } = fx(s);
    r.strikeKind("d0", "a1", kind, 0);
    r.resolveReactions();
    return {
      kinds: d.get("d0").conditions.map((c) => c.kind),
      lost: totalHp(stack(s, "d0")) - totalHp(d.get("d0")),
    };
  };

  rule("briar-patch", "Thorned's Harm venoms the striker", () => {
    expect(thorns(["briar-patch"]).kinds).toContain("venomed");
    expect(thorns([]).kinds).not.toContain("venomed");
  });

  rule("burr", "Thorned answers shots", () => {
    expect(thorns([], "shot").lost).toBe(0);
    expect(thorns(["burr"], "shot").lost).toBeGreaterThan(0);
  });

  rule("windfall", "ending Ripening spreads half to friends", () => {
    const s = withRules(
      withConditions(board(), "a1", [{ kind: "ripening", size: 20 }]),
      "attacker",
      ["windfall"],
    );
    const { d, fx: r } = fx(s);
    r.endCondition("a1", cond(s, "a1", "ripening")!.uid);
    expect(
      d.get("a2").conditions.find((c) => c.kind === "ripening")?.size,
    ).toBe(10);
    expect(d.get("d0").conditions.map((c) => c.kind)).not.toContain("ripening");
  });

  rule("quickstep", "Quickened adds twice its size in Attack", () => {
    const s = withConditions(board(), "a1", [{ kind: "quickened", size: 2 }]);
    const mod = (st: BattleState) =>
      breakdown(st, "a1", "d0").attackModifiers.find(
        (m) => m.label === "Quickstep",
      )?.amount;
    expect(mod(s)).toBeUndefined();
    expect(mod(withRules(s, "attacker", ["quickstep"]))).toBe(4);
  });

  rule("flypaper-ribbon", "whoever attacks a stack sticks", () => {
    const many = { count: 200, initialCount: 200 };
    const plain = patch(patch(board(), "d0", many), "a1", many);
    const ribbon = withRules(plain, "defender", ["flypaper-ribbon"]);
    const clock = (s: BattleState, kind: "melee" | "shot") => {
      const { d, fx: r } = fx(s);
      r.strikeKind("a1", "d0", kind, 0);
      r.resolveReactions();
      return cond(d.toState(), "a1", "stuck")?.clock;
    };
    expect(clock(plain, "melee")).toBeUndefined();
    expect(clock(ribbon, "melee")).toBe(2);
    expect(clock(ribbon, "shot")).toBe(2);
    // The side's own attacks stick nothing.
    const mine = withRules(plain, "attacker", ["flypaper-ribbon"]);
    const { d, fx: r } = fx(mine);
    r.strikeKind("a1", "d0", "melee", 0);
    r.resolveReactions();
    expect(cond(d.toState(), "a1", "stuck")).toBeUndefined();
  });

  rule("long-echo", "a spell's effects last a round longer", () => {
    const s = board({ magic: { power: 2, mana: 50, pages: ["treacle"] } });
    const clocks = (st: BattleState, kind: string, by: "page" | "item") => {
      const { d, fx: r } = fx(st);
      d.acting = { side: "attacker", by, school: "clock", fuelFactor: 2 };
      r.addCondition("d0", { kind, size: 1, clock: 1 });
      return cond(d.toState(), "d0", kind)?.clock;
    };
    const echo = withRules(s, "attacker", ["long-echo"]);
    expect(clocks(s, "slowed", "page")).toBe(1);
    expect(clocks(echo, "slowed", "page")).toBe(2);
    expect(clocks(echo, "slowed", "item")).toBe(1);
    // Never a lost turn more, nor a debt that falls due later.
    expect(clocks(echo, "dazed", "page")).toBe(1);
    expect(clocks(echo, "reckoning", "page")).toBe(1);
  });

  rule("scalding", "spent Steam leaves Burning of 5 x its size", () => {
    const s = withRules(
      withConditions(board(), "a1", [
        { kind: "steam", size: 2, maxSize: 3, clock: null },
      ]),
      "attacker",
      ["scalding"],
    );
    const { d, fx: r } = fx(s);
    r.strikeKind("a1", "d0", "melee", 0);
    r.resolveReactions();
    expect(cond(d.toState(), "a1", "steam")).toBeUndefined();
    expect(cond(d.toState(), "d0", "burning")).toMatchObject({
      size: 10,
      clock: 2,
    });
    // Without the rule the Steam is spent and nothing burns.
    const plain = fx(withRules(s, "attacker", []));
    plain.fx.strikeKind("a1", "d0", "melee", 0);
    plain.fx.resolveReactions();
    expect(cond(plain.d.toState(), "d0", "burning")).toBeUndefined();
  });

  rule("co-signer", "a Reckoning goes to the nearest enemy", () => {
    const s = withRules(
      withConditions(board(), "a1", [{ kind: "reckoning", size: 20 }]),
      "attacker",
      ["co-signer"],
    );
    const { d, fx: r } = fx(s);
    r.expire("a1", cond(s, "a1", "reckoning")!.uid);
    expect(totalHp(stack(s, "a1")) - totalHp(d.get("a1"))).toBe(0);
    expect(totalHp(stack(s, "d0")) - totalHp(d.get("d0"))).toBe(20);
  });

  rule("joint-and-several", "the debtor's neighbours pay as much", () => {
    const lost = (rules: string[]) => {
      const s0 = board({
        mine: [{ hex: { col: 1, row: 1 } }],
        theirs: [{ hex: CENTRE }, { hex: at(1) }, { hex: { col: 13, row: 1 } }],
      });
      const s = withRules(
        withConditions(s0, "d0", [{ kind: "reckoning", size: 20 }]),
        "attacker",
        rules,
      );
      const { d, fx: r } = fx(s);
      r.expire("d0", cond(s, "d0", "reckoning")!.uid);
      return ["d0", "d1", "d2"].map(
        (id) => totalHp(stack(s, id)) - totalHp(d.get(id)),
      );
    };
    expect(lost([])).toEqual([20, 0, 0]);
    expect(lost(["joint-and-several"])).toEqual([20, 20, 0]);
  });

  rule("seconds-please", "a stack that drains attacks twice", () => {
    const s0 = board({ mine: [{ hex: at(1) }], theirs: [{ hex: CENTRE }] });
    const fed = withConditions(s0, "a0", [{ kind: "bloodthirsty", size: 50 }]);
    const twice = (s: BattleState, rules: string[]) => {
      const st = withRules(s, "attacker", rules);
      return attacksTwice(st, stack(st, "a0"), "melee");
    };
    expect(twice(fed, ["seconds-please"])).toBe(true);
    expect(twice(fed, [])).toBe(false);
    expect(twice(s0, ["seconds-please"])).toBe(false);
  });

  rule("as-i-was-saying", "a risen stack strikes its neighbours", () => {
    const s = board({
      mine: [{ hex: CENTRE }],
      theirs: [{ hex: at(1) }, { hex: { col: 13, row: 1 } }],
    });
    const hit = (rules: string[]) => {
      const st = withRules(s, "attacker", rules);
      return risingTargets(st, stack(st, "a0"), CENTRE).map((x) => x.id);
    };
    expect(hit(["as-i-was-saying"])).toEqual(["d0"]);
    expect(hit([])).toEqual([]);
  });

  rule(
    "blaze-of-glory",
    "Fired Up expiring sets adjacent enemies alight",
    () => {
      const s = withRules(
        withConditions(board(), "a1", [{ kind: "fired-up", size: 3 }]),
        "attacker",
        ["blaze-of-glory"],
      );
      const { d, fx: r } = fx(s);
      r.expire("a1", cond(s, "a1", "fired-up")!.uid);
      expect(
        d.get("d0").conditions.find((c) => c.kind === "burning")?.size,
      ).toBe(30);
      expect(d.get("a2").conditions.map((c) => c.kind)).not.toContain(
        "burning",
      );
    },
  );
});

// Each mighty moment with a real hero is in builds.test.ts.
describe("mighty feats", () => {
  /** a0's attack on a one-pike d0 beside it. */
  const kill = (rules: string[]) => {
    const s0 = withRules(
      board({
        mine: [{ hex: at(1) }],
        theirs: [{ hex: CENTRE, count: 1 }, { hex: { col: 13, row: 9 } }],
      }),
      "attacker",
      rules,
    );
    return applyAction(s0, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(1),
    }).state;
  };
  rule("whos-next", "a stack destroyed in melee gives another turn", () => {
    expect(kill([]).activeStackId).not.toBe("a0");
    expect(kill(["whos-next"]).activeStackId).toBe("a0");
  });

  rule(
    "two-at-a-time",
    "the strongest shooter only, and only a shooter",
    () => {
      const s = withRules(
        board({
          mine: [
            { hex: { col: 1, row: 1 } },
            { hex: { col: 1, row: 4 }, creature: BOW, count: 5 },
            { hex: { col: 1, row: 7 }, creature: BOW, count: 9 },
          ],
        }),
        "attacker",
        ["two-at-a-time"],
      );
      expect(
        ["a0", "a1", "a2", "d0"].filter((id) =>
          heroShootsTwice(s, stack(s, id)),
        ),
      ).toEqual(["a2"]);
    },
  );

  rule("ask-questions-later", "the retaliation comes first, once", () => {
    const order = (rules: string[]) => {
      const s0 = withRules(
        board({ mine: [{ hex: at(1) }], theirs: [{ hex: CENTRE }] }),
        "defender",
        rules,
      );
      return applyAction(s0, {
        type: "attack",
        stackId: "a0",
        targetId: "d0",
        from: at(1),
      }).events.flatMap((e) =>
        e.type === "damage" ? [e.sourceId ?? "?"] : [],
      );
    };
    expect(order([])).toEqual(["a0", "d0"]);
    expect(order(["ask-questions-later"])).toEqual(["d0", "a0"]);
  });

  rule("pass-it-on", "used luck goes to the next stack, once", () => {
    const pass = (rules: string[]) => {
      const { d, fx: r } = fx(withRules(board(), "attacker", rules));
      r.passLuck("a0");
      return d.stacks.filter((x) =>
        x.conditions.some((c) => c.kind === "lucky"),
      ).length;
    };
    expect(pass([])).toBe(0);
    expect(pass(["pass-it-on"])).toBe(1);
  });

  // Given to the natives by the resolver adapter: builds-goblins.test.ts.
  rule("incoming", "is an ability of its own", () => {
    expect(hasAbility("incoming")).toBe(true);
  });

  rule("one-thing-led-to-another", "the dead hurt their neighbours", () => {
    const s0 = board({
      mine: [{ hex: at(2) }],
      theirs: [
        { hex: CENTRE, count: 8 },
        { hex: at(1), count: 60 },
      ],
    });
    const hit = (side: "attacker" | "defender") => {
      const s = withRules(s0, side, ["one-thing-led-to-another"]);
      const { d, fx: r } = fx(s);
      r.harm("d0", 9999);
      r.resolveReactions();
      return ["a0", "d1"].map((id) => hpLost(s, d.toState(), id));
    };
    const x = blowUpDamage(stack(s0, "d0"));
    expect(hit("attacker")).toEqual([0, x]);
    expect(hit("defender")[1]).toBe(0);
  });

  rule("and-again", "one more Command, and the enemy's is its own", () => {
    const s = applyAction(withRules(board(), "attacker", ["and-again"]), {
      type: "heroAct",
      stackId: "a0",
      act: "test-drill-command",
      targets: [S("a1")],
    }).state;
    expect(s.sides.attacker.commandUsed).toBe(false);
    expect(s.sides.attacker.rulesUsed).toContain("and-again");
  });

  rule("one-for-all", "the Sworn partner strikes unanswered", () => {
    const s0 = board({
      mine: [{ hex: at(1) }, { hex: { col: 1, row: 1 } }],
      theirs: [{ hex: CENTRE }],
    });
    const sworn = (id: StackId, link: StackId, s: BattleState) =>
      withConditions(s, id, [{ kind: "sworn", link, clock: null }]);
    const s = sworn("a1", "a0", sworn("a0", "a1", s0));
    const by = (rules: string[]) =>
      applyAction(withRules(s, "attacker", rules), {
        type: "attack",
        stackId: "a0",
        targetId: "d0",
        from: at(1),
      }).events.flatMap((e) =>
        e.type === "damage" ? [`${e.sourceId}>${e.targetId}`] : [],
      );
    expect(by([])).toEqual(["a0>d0", "d0>a0"]);
    expect(by(["one-for-all"]).sort()).toEqual(["a0>d0", "a1>d0", "d0>a0"]);
  });
});

/** Played in builds-candy.test.ts, on whole hand-built battles. */
for (const id of ["you-cant-catch-me", "one-big-bite"]) covered.add(id);
/** The same in builds-deepforge.test.ts. */
for (const id of ["over-the-red-line", "everybody-hold-hands"]) covered.add(id);

describe("profile switches (adventure to battle)", () => {
  // fuel-uses-plus-1 is read by the resolver adapter.
  rule("fuel-uses-plus-1", "two Fuels per battle", () => {
    expect(PROFILE_SWITCH_CHECK("fuel-uses-plus-1").fuelMax).toBe(2);
  });
});

function PROFILE_SWITCH_CHECK(id: string) {
  const p = {
    power: 2,
    mana: 10,
    schoolRanks: { bloom: 0, accord: 0, clock: 0, hush: 0, storm: 0 },
    pages: [],
    scrolls: [],
    pagePower: {},
    scrollPower: 2,
    manaCostPercent: 0,
    switches: [id],
    restrictions: [],
    spellPower: {},
    startSpent: [],
  } as unknown as HeroBattleProfile;
  return magicFromProfile(p);
}

describe("long shots", () => {
  rule("sure-shot", "Marksmanship: shots as strong from any distance", () => {
    const s = battle({
      mine: [{ creature: BOW, hex: { col: 0, row: 5 } }],
      theirs: [{ hex: { col: 12, row: 5 } }],
      enemyMagic: { power: 0, mana: 0, pages: [] },
    });
    const far = { col: 12, row: 5 };
    const a0 = stack(s, "a0");
    expect(isLongShot(s, a0, a0.hex, far)).toBe(true);
    expect(
      isLongShot(withRules(s, "attacker", ["sure-shot"]), a0, a0.hex, far),
    ).toBe(false);
    // The enemy's marksmen do not lengthen this side's bows.
    expect(
      isLongShot(withRules(s, "defender", ["sure-shot"]), a0, a0.hex, far),
    ).toBe(true);
  });
});

describe("coverage", () => {
  it("every rule id has a case above", () => {
    const missing = RULE_SWITCH_IDS.filter((id) => !covered.has(id));
    expect(missing).toEqual([]);
  });
});
