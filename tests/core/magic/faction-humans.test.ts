/**
 * The Realm's own spells (docs/design/MAGIC_V3.md), each on a hand-built
 * field at Power 2, and the battle AI casting each of them when it is good.
 * a0 (1,5) leads (Speed 9), a1 (1,6) is beside it; d0 (8,5), d1 (8,6).
 */

import { describe, expect, it } from "vitest";
import {
  applyAction,
  battleResult,
  chooseAiAction,
  isAlive,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import {
  FACTION_BOOKS,
  factionSpells,
  spellDef,
} from "../../../src/core/magic/index.ts";
import {
  BOW,
  H,
  OGRE,
  S,
  battle,
  cast,
  castAction,
  hpLost,
  kinds,
  stack,
  withConditions,
} from "./helpers.ts";
import type { Unit } from "./helpers.ts";

const MINE: Unit[] = [{ hex: { col: 1, row: 5 } }, { hex: { col: 1, row: 6 } }];
const THEIRS: Unit[] = [
  { hex: { col: 8, row: 5 } },
  { hex: { col: 8, row: 6 } },
];

function field(
  mine: Unit[] = MINE,
  theirs: Unit[] = THEIRS,
  magic: Partial<MagicSetup> = {},
): BattleState {
  return battle({ mine, theirs, magic });
}

function patch(
  state: BattleState,
  id: string,
  p: Partial<BattleState["stacks"][number]>,
): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((s) => (s.id === id ? { ...s, ...p } : s)),
  };
}

/** `id` attacks an enemy beside it; the damage done and the state after. */
function strike(
  state: BattleState,
  id: string,
  target: string,
): { hp: number; state: BattleState } {
  const at = { ...state, activeStackId: id };
  const step = applyAction(at, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(at, id).hex,
  });
  const hit = step.events.find(
    (e) => e.type === "damage" && e.targetId === target,
  );
  return { hp: hit?.type === "damage" ? hit.damage : 0, state: step.state };
}

/** Kills a stack the way a battle does: an enemy's blow. */
function fallen(): BattleState {
  // a1 (one Pikeman left) beside d0, whose blow kills it.
  const s0 = patch(
    field([{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 5 } }], THEIRS),
    "a1",
    { count: 1, topHp: 1 },
  );
  const s1 = strike({ ...s0, queue: [...s0.queue] }, "d0", "a1").state;
  expect(isAlive(stack(s1, "a1"))).toBe(false);
  return { ...s1, activeStackId: "a0" };
}

describe("the Realm's book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    const book = factionSpells("humans");
    expect(book.map((s) => [s.id, s.tier, s.school, s.mana])).toEqual([
      ["mend", 1, "bloom", 4],
      ["hold-the-line", 1, "accord", 4],
      ["charge", 2, "accord", 7],
      ["royal-volley", 2, "storm", 7],
      ["royal-pardon", 3, "bloom", 10],
      ["reinforcements", 3, "accord", 10],
      ["shining-armour", 4, "accord", 14],
      ["miracle-at-dawn", 5, "bloom", 20],
    ]);
  });

  it("every faction's own spell is out of the shared pool", () => {
    for (const b of FACTION_BOOKS)
      for (const s of b.spells) {
        expect(s.faction).toBe(b.faction);
        expect(s.pool).toBe(false);
      }
  });

  it("levels 1 and 2 say it plainly, with real numbers", () => {
    expect(factionSpells("humans").map((s) => s.text(3))).toEqual([
      "Heals one stack for 75 HP and brings back dead creatures.",
      "All your stacks get +5 Defense for 3 rounds.",
      "One of your stacks deals double damage with its next attack.",
      "Arrows deal 94 damage to one enemy stack.",
      "Heals all your stacks for 36 HP, bringing back dead creatures, and ends every harmful effect on them.",
      "Calls 20 Squires to an empty hex to fight for you this battle.",
      "All your stacks take 25% less damage from attacks for 3 rounds.",
      "All your stacks heal 135 HP; dead creatures and even fallen stacks come back.",
    ]);
  });
});

describe("each spell", () => {
  it("Hold the Line: +5 Defense for every own stack, 3 rounds", () => {
    const s1 = cast(field(), "hold-the-line", []).state;
    for (const id of ["a0", "a1"])
      expect(stack(s1, id).conditions).toMatchObject([
        { kind: "shielded", size: 5, clock: 3 },
      ]);
    expect(kinds(s1, "d0")).toEqual([]);
  });

  it("Charge!: the next attack deals double, then it is over", () => {
    const s0 = field(
      [{ hex: { col: 7, row: 5 } }, { hex: { col: 1, row: 6 } }],
      [{ hex: { col: 8, row: 5 }, count: 40 }],
    );
    const plain = strike(s0, "a0", "d0").hp;
    const s1 = cast(s0, "charge", [S("a0")]).state;
    const hit = strike(s1, "a0", "d0");
    expect(hit.hp).toBe(2 * plain);
    expect(kinds(hit.state, "a0")).toEqual([]);
  });

  it("Charge! waits through a strike back", () => {
    const s0 = field(
      [{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 5 } }],
      THEIRS,
    );
    const s1 = cast(s0, "charge", [S("a1")]).state;
    const after = strike(s1, "d0", "a1").state;
    expect(kinds(after, "a1")).toEqual(["double-blow"]);
  });

  it("Royal Volley: 40 + 18 P to one enemy, never an own stack", () => {
    const s0 = field();
    expect(hpLost(s0, cast(s0, "royal-volley", [S("d0")]).state, "d0")).toBe(
      76,
    );
    expect(() => cast(s0, "royal-volley", [S("a1")])).toThrow();
  });

  it("Royal Pardon: heals every own stack and ends what harms it", () => {
    let s0 = patch(field(), "a1", { count: 4, topHp: 10 });
    s0 = withConditions(s0, "a1", [
      { kind: "burning", size: 5, clock: 3 },
      { kind: "asleep", clock: 2 },
      { kind: "shielded", size: 2, clock: 3 },
    ]);
    s0 = withConditions(s0, "d0", [{ kind: "burning", size: 5, clock: 3 }]);
    const s1 = cast(s0, "royal-pardon", []).state;
    // 15 + 7 x 2 = 29 HP on 4 Pikemen of 10 HP.
    expect(stack(s1, "a1")).toMatchObject({ count: 7, topHp: 9 });
    expect(kinds(s1, "a1")).toEqual(["shielded"]);
    expect(kinds(s1, "d0")).toEqual(["burning"]);
  });

  it("Reinforcements: Squires worth 80 + 50 P HP, gone after the battle", () => {
    const s0 = field();
    const s1 = cast(s0, "reinforcements", [H(4, 4)]).state;
    const squires = s1.stacks.filter((s) => s.creature.id === "squire");
    // 180 HP at 11 a head.
    expect(squires).toMatchObject([
      { count: 16, summoned: true, side: "attacker", hex: { col: 4, row: 4 } },
    ]);
    expect(battleResult(s1, "eliminated").stacks).toHaveLength(4);
    expect(() => cast(s0, "reinforcements", [H(8, 5)])).toThrow();
  });

  it("Shining Armour: attacks deal 25% less, spells as much as ever", () => {
    const s0 = field(
      [{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 5 }, count: 40 }],
      [{ hex: { col: 8, row: 5 }, count: 40 }],
    );
    const plain = strike(s0, "d0", "a1").hp;
    const s1 = cast(s0, "shining-armour", []).state;
    expect(strike(s1, "d0", "a1").hp).toBe(Math.round(plain * 0.75));
    expect(stack(s1, "a0").conditions).toMatchObject([
      { kind: "armoured", size: 25, clock: 3 },
    ]);
  });

  it("Miracle at Dawn: the living heal, the fallen stand up again", () => {
    const s0 = patch(fallen(), "a0", { count: 3, topHp: 2 });
    const s1 = cast(s0, "miracle-at-dawn", []).state;
    // 110 HP, and no stack past the ten it started with.
    expect(stack(s1, "a0")).toMatchObject({ count: 10, topHp: 10 });
    const back = stack(s1, "a1");
    expect(back).toMatchObject({
      count: 10,
      topHp: 10,
      hex: { col: 7, row: 5 },
    });
    expect(back.summoned).toBe(false);
    // Its remains are used up, and a won battle keeps the stack.
    expect(s1.ground.some((g) => g.class === "remains")).toBe(false);
    expect(
      battleResult(s1, "eliminated").stacks.find((x) => x.id === "a1")?.count,
    ).toBe(10);
  });

  it("Miracle at Dawn never brings back a summoned stack", () => {
    const s0 = cast(field(), "reinforcements", [H(4, 4)]).state;
    const id = s0.stacks.find((s) => s.creature.id === "squire")!.id;
    const s1 = {
      ...patch(s0, id, { count: 0 }),
      sides: field().sides,
      activeStackId: "a0",
    };
    const s2 = cast(s1, "miracle-at-dawn", []).state;
    expect(isAlive(stack(s2, id))).toBe(false);
  });
});

describe("the battle AI casts each when it is good", () => {
  /** Only this page in the book: does the AI cast it at some point now? */
  function casts(state: BattleState, spell: string): boolean {
    const a = chooseAiAction(state);
    return a.type === "heroAct" && a.act === spell;
  }
  const only = (spell: string): Partial<MagicSetup> => ({
    pages: [spell],
    power: 5,
  });
  /** Two armies in contact, both worth fighting over. */
  const clash = (spell: string): BattleState =>
    field(
      [
        { creature: OGRE, count: 12, hex: { col: 6, row: 5 } },
        { creature: OGRE, count: 12, hex: { col: 6, row: 7 } },
        { creature: BOW, count: 40, hex: { col: 1, row: 6 } },
      ],
      [
        { creature: OGRE, count: 12, hex: { col: 7, row: 5 } },
        { creature: OGRE, count: 12, hex: { col: 7, row: 7 } },
        { creature: BOW, count: 40, hex: { col: 12, row: 6 } },
      ],
      only(spell),
    );
  const wounded = (state: BattleState): BattleState =>
    patch(patch(state, "a0", { count: 6 }), "a1", { count: 6 });

  it("has something to cast in every case below", () => {
    for (const s of factionSpells("humans"))
      expect(legalActions(clash(s.id)).length, s.id).toBeGreaterThan(0);
  });

  for (const spell of [
    "hold-the-line",
    "charge",
    "royal-volley",
    "reinforcements",
    "shining-armour",
  ])
    it(spell, () => {
      expect(casts(clash(spell), spell)).toBe(true);
    });

  for (const spell of ["mend", "royal-pardon", "miracle-at-dawn"])
    it(`${spell}, on a wounded army`, () => {
      expect(casts(wounded(clash(spell)), spell)).toBe(true);
    });

  it("Miracle at Dawn for a fallen stack among wounded ones, not alone", () => {
    // Two stacks at full strength would waste two thirds of it (bzc.317).
    const s0 = patch(clash("miracle-at-dawn"), "a1", { count: 0 });
    expect(casts(s0, "miracle-at-dawn")).toBe(false);
    const s1 = patch(patch(s0, "a0", { count: 6 }), "a2", { count: 15 });
    expect(casts(s1, "miracle-at-dawn")).toBe(true);
  });

  it("does not heal an army with nothing to heal", () => {
    expect(casts(clash("royal-pardon"), "royal-pardon")).toBe(false);
    expect(casts(clash("mend"), "mend")).toBe(false);
  });

  it("castAction and the data agree on targets", () => {
    const s = clash("charge");
    expect(spellDef("charge").target).toBe("friendly");
    expect(castAction(s, "charge", [S("a0")]).type).toBe("heroAct");
  });
});
