/**
 * The battle spellbook's logic (src/ui/battle/magic.ts): page states, the
 * targeting steps, Echo and Fuel options with what they do, and the exact
 * rehearsed chain of a cast.
 */

import { describe, expect, it } from "vitest";
import { applyAction } from "../../../src/core/battle/index.ts";
import type { ActTarget, BattleState } from "../../../src/core/battle/index.ts";
import {
  castAction,
  castPreview,
  echoOptions,
  fuelOptions,
  heroBook,
  heroSideNow,
  isOwnLoss,
  nextStep,
  spellAreaHexes,
  stepPrompt,
} from "../../../src/ui/battle/magic.ts";
import { stackInfo } from "../../../src/ui/battle/info.ts";
import {
  lineEnd,
  spellTargetKind,
} from "../../../src/ui/battle/spell-targets.ts";
import {
  H,
  S,
  battle,
  cast,
  stack,
  withConditions,
} from "../../core/magic/helpers.ts";

const field = (magic = {}) =>
  battle({
    mine: [{ hex: { col: 1, row: 5 } }, { hex: { col: 1, row: 6 } }],
    theirs: [{ hex: { col: 8, row: 5 } }, { hex: { col: 8, row: 6 } }],
    magic,
  });

describe("the battle spellbook", () => {
  it("lists pages by school and tier with mana and Power, scrolls last", () => {
    const s = field({
      pages: ["jolt", "regrow", "nettle"],
      scrolls: ["wind", "wind"],
    });
    const book = heroBook(s, "attacker");
    expect(
      book.map((e) => [e.id, e.source, e.mana, e.power, e.status]),
    ).toEqual([
      ["nettle", "page", 4, 2, "ready"],
      ["regrow", "page", 8, 2, "ready"],
      ["jolt", "page", 4, 2, "ready"],
      ["wind", "scroll", 0, 2, "ready"],
    ]);
    expect(book[3]?.count).toBe(2);
    expect(book[2]?.text).toBe("Deals 40 damage to one stack.");
  });

  it("greys spent pages, unaffordable pages and pages after the round's cast", () => {
    const s0 = field({ pages: ["jolt", "deadline"], mana: 10 });
    expect(
      heroBook(s0, "attacker").find((e) => e.id === "deadline"),
    ).toMatchObject({
      status: "mana",
      reason: "Needs 14 mana (10 left)",
    });
    const s1 = cast(s0, "jolt", [S("d0")]).state;
    const book = heroBook(s1, "attacker");
    expect(book.find((e) => e.id === "jolt")).toMatchObject({
      status: "spent",
      reason: "Spent for this battle",
    });
  });

  it("knows whose turn lets the player cast", () => {
    const s = field();
    expect(heroSideNow(s, new Set(["attacker"]))).toBe("attacker");
    expect(heroSideNow(s, new Set(["defender"]))).toBeNull();
  });
});

describe("targeting", () => {
  it("walks the steps of each target rule", () => {
    expect(nextStep("jolt", [])).toBe("stack");
    expect(nextStep("jolt", [S("d0")])).toBeNull();
    expect(nextStep("gust", [S("d0")])).toBeNull();
    expect(nextStep("share", [])).toBe("condition");
    expect(nextStep("share", [{ stack: "a0", condition: 1 }])).toBeNull();
    expect(nextStep("leech-line", [S("d0")])).toBe("stack");
    expect(nextStep("wind", [{ stack: "d0", condition: 1 }])).toBe("choice");
    expect(nextStep("orchard-day", [])).toBeNull();
    expect(stepPrompt("leech-line", [])).toBe("Choose the enemy stack.");
  });

  it("shows an area spell's hexes", () => {
    expect(spellAreaHexes("broadside", { col: 7, row: 5 })).toHaveLength(7);
    expect(spellAreaHexes("whiteout", { col: 7, row: 5 })).toHaveLength(19);
    expect(spellAreaHexes("jolt", { col: 7, row: 5 })).toHaveLength(1);
  });
});

describe("Echo and Fuel options", () => {
  it("offers allied conditions to Echo and opposed ones to burn, with the effect", () => {
    const s = withConditions(field(), "d0", [
      { kind: "venomed", size: 2, clock: 2 },
      { kind: "shielded", size: 2, clock: 3 },
    ]);
    expect(echoOptions(s, "jolt", [S("d0")])).toMatchObject([
      {
        label: "Venomed on Pikeman",
        effect: "Echo: Venomed lasts 3 rounds instead of 2",
      },
    ]);
    expect(fuelOptions(s, "jolt", [S("d0")])).toMatchObject([
      {
        label: "Shielded on Pikeman",
        effect: "Fuel: 40 damage becomes 80, ends Shielded",
      },
    ]);
    expect(fuelOptions(s, "hush-now", [S("d0")])).toEqual([]);
  });
});

describe("the cast preview", () => {
  it("is the exact rehearsed chain, and the cast applies it", () => {
    const s = withConditions(field(), "d0", [
      { kind: "shielded", size: 2, clock: 3 },
    ]);
    const entry = { id: "jolt", source: "page" as const };
    const action = castAction(s, entry, [S("d0")], {
      fuel: {
        stack: "d0",
        condition: s.stacks.find((x) => x.id === "d0")!.conditions[0]!.uid,
      },
    });
    const p = castPreview(s, action);
    expect(p.legal).toBe(true);
    expect(p.summary).toEqual(["Pikeman: −80 HP, 8 killed, −Shielded"]);
    expect(p.lines).toEqual([
      "Shielded on Pikeman ends",
      "Pikeman take 80 Harm, 8 killed",
    ]);
    const after = applyAction(s, action).state;
    expect(after.stacks.find((x) => x.id === "d0")?.count).toBe(2);
  });

  it("names the refusal of an illegal cast", () => {
    const s = field({ mana: 1 });
    const p = castPreview(
      s,
      castAction(s, { id: "jolt", source: "page" }, [S("d0")]),
    );
    expect(p).toMatchObject({
      legal: false,
      message: "needs 4 mana, the hero has 1",
    });
  });

  it("reports summoned stacks", () => {
    const s = field();
    const p = castPreview(
      s,
      castAction(s, { id: "sprout", source: "page" }, [
        { hex: { col: 4, row: 5 } },
      ]),
    );
    expect(p.summary).toContain("Seedling ×13 join the battle");
  });

  // Bead bzc.310: what the forecast of the strongest spells must not hide.
  it("names the fallen stacks a spell brings back, first", () => {
    const s0 = field();
    const s = {
      ...s0,
      stacks: s0.stacks.map((x) =>
        x.id === "a1"
          ? { ...x, count: 0 }
          : x.id === "a0"
            ? { ...x, count: 4 }
            : x,
      ),
    };
    const p = castPreview(
      s,
      castAction(s, { id: "miracle-at-dawn", source: "page" }, []),
    );
    expect(p.summary).toEqual([
      "Pikeman ×10 come back from the dead",
      "Leader: +60 HP, 6 back",
    ]);
  });

  const bigOne = () => {
    const s = battle({
      mine: [
        { hex: { col: 1, row: 5 } },
        { hex: { col: 7, row: 5 }, count: 40 },
      ],
      theirs: [
        { hex: { col: 8, row: 5 }, count: 40 },
        { hex: { col: 9, row: 5 }, count: 40 },
      ],
    });
    return {
      s,
      action: castAction(s, { id: "the-big-one", source: "page" }, [H(8, 5)]),
    };
  };

  it("says first what a spell does to the caster's own, then the fire", () => {
    const { s, action } = bigOne();
    expect(castPreview(s, action).summary).toEqual([
      "Your Pikeman: −174 HP, 17 killed",
      "The ground burns for 2 rounds: 27 damage a turn",
      "Pikeman: −174 HP, 17 killed",
      "Pikeman: −174 HP, 17 killed",
    ]);
  });

  it("says when an Appointment falls due, and Bramble Row in one line (bzc.306)", () => {
    const s = field();
    const of = (id: string, t: ActTarget[], f?: BattleState) =>
      castPreview(f ?? s, castAction(f ?? s, { id, source: "page" }, t))
        .summary;
    expect(of("appointment", [S("d0")])).toEqual([
      "Pikeman: −58 HP at the start of round 2",
    ]);
    expect(of("appointment", [S("a0")])).toEqual([
      "Your Leader: −58 HP at the start of round 2",
    ]);
    expect(of("bramble-row", [H(3, 8), H(4, 8), H(5, 8)])).toEqual([
      "Brambles on 3 hexes for 3 rounds: 38 damage to a stack that steps in",
    ]);
  });

  it("the Fuel sentence and the forecast of an Appointment agree, with and without Bonfire (bzc.316)", () => {
    const s = withConditions(field(), "d0", [
      { kind: "venomed", size: 1, clock: 3 },
    ]);
    const bonfire: BattleState = {
      ...s,
      sides: {
        ...s.sides,
        attacker: { ...s.sides.attacker, rules: ["fuel-triples"] },
      },
    };
    for (const [state, harm] of [
      [s, 116],
      [bonfire, 174],
    ] as const) {
      const fuel = fuelOptions(state, "appointment", [S("d0")])[0]!;
      expect(fuel.effect).toBe(`Fuel: 58 damage becomes ${harm}, ends Venomed`);
      const action = castAction(
        state,
        { id: "appointment", source: "page" },
        [S("d0")],
        { fuel: fuel.ref },
      );
      expect(castPreview(state, action).summary).toContain(
        `Pikeman: −${harm} HP at the start of round 2`,
      );
    }
  });

  it("a stack's card names the fire it stands in", () => {
    const { s, action } = bigOne();
    const after = applyAction(s, action).state;
    expect(stackInfo(after, stack(after, "d0")).statuses[0]).toBe(
      "Stands in Fire (2 rounds left): Fire: 27 Harm to a stack that enters or starts its turn here.",
    );
    expect(stackInfo(after, stack(after, "a0")).statuses[0]).not.toMatch(
      /Fire/,
    );
  });

  it("says when a push has nowhere to go", () => {
    const roar = (s: ReturnType<typeof field>) =>
      castPreview(s, castAction(s, { id: "roar", source: "page" }, [S("d0")]))
        .summary;
    expect(roar(field())).toEqual(["Pikeman: pushed 3 hexes, +Terrified"]);
    const held = battle({
      mine: [{ hex: { col: 1, row: 5 } }],
      theirs: [{ hex: { col: 8, row: 5 } }, { hex: { col: 9, row: 5 } }],
    });
    expect(roar(held)).toEqual([
      "Pikeman: +Terrified, not pushed: the way is blocked",
    ]);
  });
});

describe("the forecast says what a cast costs you (bzc.309)", () => {
  const cost = (s: BattleState, id: string, targets: ActTarget[] = []) =>
    castPreview(s, castAction(s, { id, source: "page" }, targets)).summary;

  it("own losses come first and are named as yours, whole stacks too", () => {
    const s = field({ pages: ["the-big-red-button", "cannon-shot"] });
    const lines = cost(s, "the-big-red-button");
    const own = lines.filter(isOwnLoss);
    expect(own.length).toBe(
      s.stacks.filter((x) => x.side === "attacker").length,
    );
    expect(lines.slice(0, own.length)).toEqual(own);
    expect(own[0]).toMatch(/^Your .+: −\d+ HP, \d+ killed$/);
    const small: BattleState = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.id === "a1" ? { ...x, count: 2, topHp: 1 } : x,
      ),
    };
    expect(cost(small, "the-big-red-button").join("; ")).toContain(
      "all 2 killed",
    );
  });

  it("warns when the cast would lose the battle", () => {
    const s = field({ pages: ["the-big-red-button"] });
    const frail: BattleState = {
      ...s,
      stacks: s.stacks.map((x) =>
        x.side === "attacker" ? { ...x, count: 1 } : { ...x, count: 900 },
      ),
    };
    expect(cost(frail, "the-big-red-button")[0]).toBe(
      "Your army would be gone: the battle is lost",
    );
  });

  it("Overheat says what it burns", () => {
    const s = field({ pages: ["overheat"] });
    expect(cost(s, "overheat", [S("a1")]).join("; ")).toMatch(
      /\+Burning \(−\d+ HP at each of its turns\)/,
    );
  });

  it("Iron Wall is one line, and its line of 3 is known from the second hex", () => {
    const s = field({ pages: ["iron-wall"] });
    const at = [3, 4, 5].map((col) => ({ hex: { col, row: 5 } }));
    expect(cost(s, "iron-wall", at)).toEqual([
      "Iron Wall on 3 hexes for 3 rounds",
    ]);
    expect(lineEnd({ col: 3, row: 5 }, { col: 4, row: 5 })).toEqual({
      col: 5,
      row: 5,
    });
    expect(lineEnd({ col: 1, row: 5 }, { col: 0, row: 5 })).toBeNull();
  });

  it("the target line names your stacks where the spell hits them", () => {
    expect(spellTargetKind("the-big-red-button")?.label).toBe(
      "Every stack, yours too (no aiming)",
    );
    expect(spellTargetKind("cannon-shot")?.label).toMatch(/your stacks too$/);
    expect(spellTargetKind("the-big-one")?.label).toMatch(/your stacks too$/);
    expect(spellTargetKind("gumball-hail")?.label).toBe(
      "Every enemy stack (no aiming)",
    );
  });
});
