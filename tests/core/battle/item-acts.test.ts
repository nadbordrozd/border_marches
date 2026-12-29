/**
 * Item acts (RULES_V2 4.6 form 4, CONTENT_ARTIFACTS 3 and 5): one
 * hand-built use of each registered item act, once per battle; and the
 * hero's Spell specialty, The Missing Page and The Unspent Page as they
 * reach the battle.
 */
import { describe, expect, it } from "vitest";
import {
  act as actDef,
  actionError,
  applyAction,
  manaCost,
  neighbors,
  type BattleAction,
  type BattleState,
  type Hex,
} from "../../../src/core/battle/index.ts";
import { heroManaCost } from "../../../src/core/battle/magic.ts";
import { ITEM_ACT_IDS } from "../../../src/core/battle/hero-effects.ts";
import { heroBook } from "../../../src/ui/battle/magic.ts";
import { turnQueue } from "../../../src/ui/battle/queue.ts";
import { heroBattleProfile } from "../../../src/core/game/index.ts";
import { unspentPageOf } from "../../../src/core/game/battle-profile.ts";
import { magicFromProfile } from "../../../src/core/battle/resolver.ts";
import { ARTIFACT_LIST } from "../../../src/data/artifacts.ts";
import { battle, S, stack } from "../magic/helpers.ts";
import { field, gameOn } from "../game/helpers.ts";

const CENTRE: Hex = { col: 7, row: 5 };
const around = neighbors(CENTRE);

/** a0 acts first; a1 at the centre with a2 and d0 beside it. */
function board(items: readonly string[]): BattleState {
  const s = battle({
    mine: [
      { hex: { col: 1, row: 1 } },
      { hex: CENTRE, count: 5 },
      { hex: around[3] as Hex },
    ],
    theirs: [{ hex: around[0] as Hex }],
  });
  return {
    ...s,
    stacks: s.stacks.map((x) =>
      x.id === "a1" ? { ...x, initialCount: 10 } : x,
    ),
    sides: {
      ...s.sides,
      attacker: {
        ...s.sides.attacker,
        hero: { attack: 0, defense: 0, itemActs: items },
      },
    },
  };
}

const item = (
  s: BattleState,
  act: string,
  targets: BattleAction extends never
    ? never
    : Extract<BattleAction, { type: "heroAct" }>["targets"],
): BattleAction => ({
  type: "heroAct",
  stackId: s.activeStackId as string,
  act,
  targets,
});

describe("item acts", () => {
  it("every artifact item act is registered and listed", () => {
    const acts = ARTIFACT_LIST.flatMap((a) =>
      a.kind === "worn" ? (a.itemActs ?? []) : [],
    );
    expect([...acts].sort()).toEqual([...ITEM_ACT_IDS].sort());
  });

  it("Cider Flask: 150 HP to one of your stacks, once, reviving", () => {
    const s0 = board(["cider-flask"]);
    const act = item(s0, "cider-flask", [S("a1")]);
    expect(actionError(s0, act)).toBeNull();
    const s1 = applyAction(s0, act).state;
    expect(stack(s1, "a1").count).toBe(10); // 5 of 10 dead, never more back
    expect(actionError(s1, item(s1, "cider-flask", [S("a1")]))).toMatch(/used/);
    expect(actionError(s0, item(s0, "cider-flask", [S("d0")]))).toMatch(
      /yours/,
    );
    expect(actionError(s0, item(s0, "cider-flask", [S("a2")]))).toMatch(
      /lost no health/,
    );
    expect(actionError(board([]), item(s0, "cider-flask", [S("a1")]))).toMatch(
      /no such item/,
    );
  });

  it("The Bellhop's Cap: one of your stacks to any free hex", () => {
    const s0 = board(["the-bellhops-cap"]);
    const far: Hex = { col: 13, row: 9 };
    const act = item(s0, "the-bellhops-cap", [S("a1"), { hex: far }]);
    expect(actionError(s0, act)).toBeNull();
    const s1 = applyAction(s0, act).state;
    expect(stack(s1, "a1").hex).toEqual(far);
    expect(s1.activeStackId).toBe(s0.activeStackId); // it takes no turn
    const bad = (t: Parameters<typeof item>[2]) =>
      actionError(s0, item(s0, "the-bellhops-cap", t));
    expect(bad([S("d0"), { hex: far }])).toMatch(/yours/);
    expect(bad([S("a1"), { hex: around[0] as Hex }])).toMatch(/not free/);
  });

  it("A Pinch of Sand: the stack acts again right after this turn", () => {
    const s0 = board(["a-pinch-of-sand"]);
    const s1 = applyAction(s0, item(s0, "a-pinch-of-sand", [S("a1")])).state;
    const s2 = applyAction(s1, {
      type: "defend",
      stackId: s1.activeStackId as string,
    }).state;
    expect(s2.activeStackId).toBe("a1");
    const turns = (s: BattleState): number => {
      let n = 0;
      for (let x = s; x.round === 1; n++) {
        if (n > 20) break;
        x = applyAction(x, {
          type: "defend",
          stackId: x.activeStackId as string,
        }).state;
      }
      return n;
    };
    expect(turns(s1)).toBe(turns(s0) + 1);
    expect(actionError(s0, item(s0, "a-pinch-of-sand", [S("d0")]))).toMatch(
      /yours/,
    );
  });

  it("A Pinch of Sand: the queue shows the extra turn besides its own", () => {
    const s0 = board(["a-pinch-of-sand"]);
    const s1 = applyAction(s0, item(s0, "a-pinch-of-sand", [S("a1")])).state;
    const now = s0.activeStackId as string;
    const keys = (s: BattleState): string[] => turnQueue(s).map((e) => e.key);
    expect(turnQueue(s1)[1]).toMatchObject({ id: "a1", extra: true });
    expect(keys(s1).slice(0, 2)).toEqual([now, "a1:extra"]);
    expect(keys(s1)).toContain("a1");
    // Taken: its own turn is still in the queue, and it cannot Wait first.
    const s2 = applyAction(s1, { type: "defend", stackId: now }).state;
    expect(keys(s2)[0]).toBe("a1:extra");
    expect(keys(s2)).toContain("a1");
    expect(actionError(s2, { type: "wait", stackId: "a1" })).toMatch(/again/);
  });

  it("the computer player's item targets are legal", () => {
    for (const id of ["a-pinch-of-sand", "cider-flask", "the-bellhops-cap"]) {
      const s0 = board([id]);
      const targets = actDef(id).aiTargets!(s0, s0.activeStackId as string);
      expect(targets.length, id).toBeGreaterThan(0);
      for (const t of targets)
        expect(actionError(s0, item(s0, id, t)), id).toBeNull();
    }
  });
});

describe("pages and the hero profile", () => {
  const hero = () => {
    const s = gameOn(field(4, 3), [], 1, 1);
    const h = structuredClone(s.heroes[0]!);
    h.defId = "nobody";
    h.pages = ["nettle", "jolt", "deadline", "ripen"];
    return h;
  };

  it("The Missing Page spends the highest-tier page before round 1", () => {
    const h = hero();
    h.worn[2] = null;
    h.worn[0] = "the-missing-page";
    const p = heroBattleProfile(h);
    expect(p.startSpent).toEqual(["deadline"]);
    const battleState = battle({
      mine: [{ hex: { col: 1, row: 1 } }],
      theirs: [{ hex: CENTRE }],
      magic: magicFromProfile(p),
    });
    expect(battleState.sides.attacker.magic!.spent).toEqual(["deadline"]);
  });

  it("The Unspent Page keeps the chosen page, else the highest tier", () => {
    const h = hero();
    h.worn[1] = "the-unspent-page";
    expect(heroBattleProfile(h).unspentPage).toBe("deadline");
    h.unspentPage = "jolt";
    expect(unspentPageOf(h)).toBe("jolt");
    expect(magicFromProfile(heroBattleProfile(h)).unspentPage).toBe("jolt");
  });

  it("named Spell specialties reach the battle (Abbess Wilhelmina: Mend)", () => {
    const h = hero();
    h.defId = "wilhelmina";
    h.heroClass = "enchanter";
    h.level = 10;
    h.pages = [...h.pages, "mend"];
    const p = heroBattleProfile(h);
    expect(p.spellPower).toEqual({ mend: 5 }); // 3 + 10 / 5: a class page (bzc.296)
    expect(magicFromProfile(p).spellPower).toEqual({ mend: 5 });
  });

  it("a half-mana Spell specialty makes that one page cheaper in battle", () => {
    const h = hero(); // Old Mother Treacle: Treacle, 7 mana listed
    h.defId = "treacle";
    h.pages = ["treacle", "jolt"];
    h.mana = 4;
    const fight = (magic = magicFromProfile(heroBattleProfile(h))) =>
      battle({
        mine: [{ hex: { col: 1, row: 1 } }],
        theirs: [{ hex: CENTRE }],
        magic,
      });
    const cost = (s: BattleState, act: string) =>
      heroManaCost(s, "attacker", actDef(act), false);
    const s = fight();
    expect(cost(s, "treacle")).toBe(4); // 7 / 2, rounded up
    expect(cost(s, "jolt")).toBe(4); // its listed cost: untouched
    // The computer player prices a cast with the same number.
    expect(manaCost(actDef("treacle"), s.sides.attacker.magic!)).toBe(4);
    // The battle book shows it, and the cast takes it.
    const entry = heroBook(s, "attacker").find((e) => e.id === "treacle");
    expect(entry).toMatchObject({ mana: 4, status: "ready" });
    const cast: BattleAction = {
      type: "heroAct",
      stackId: "a0",
      act: "treacle",
      targets: [{ hex: CENTRE }],
    };
    expect(actionError(s, cast)).toBeNull();
    expect(applyAction(s, cast).state.sides.attacker.magic?.mana).toBe(0);
    // The same hero without the special cannot pay for it.
    h.defId = "nobody";
    expect(actionError(fight(), cast)).toBe("needs 7 mana, the hero has 4");
  });

  it("half mana multiplies with other reductions, rounds once, at least 1", () => {
    const h = hero();
    h.defId = "treacle";
    h.pages = ["treacle"];
    const m = magicFromProfile(heroBattleProfile(h));
    const cost = (costPercent: number) =>
      heroManaCost(
        battle({
          mine: [{ hex: { col: 1, row: 1 } }],
          theirs: [{ hex: CENTRE }],
          magic: { ...m, costPercent },
        }),
        "attacker",
        actDef("treacle"),
        false,
      );
    expect(cost(50)).toBe(2); // 7 x 50% x 50% = 1.75
    expect(cost(80)).toBe(3); // 2.8
    expect(cost(1)).toBe(1);
  });

  it("a Spell specialty casts its spell at +2 Power (+1 per 5 levels)", () => {
    const h = hero();
    h.level = 5;
    // A named hero with a Spell specialty arrives with the factions bead;
    // the specialty is an effect like any other.
    const p0 = heroBattleProfile(h);
    expect(p0.spellPower).toEqual({});
    const withSpec = {
      ...p0,
      spellPower: { jolt: 3 },
    };
    const s = battle({
      mine: [{ hex: { col: 1, row: 1 } }],
      theirs: [{ hex: CENTRE }],
      magic: magicFromProfile(withSpec),
    });
    const s1 = applyAction(s, {
      type: "heroAct",
      stackId: "a0",
      act: "jolt",
      targets: [S("d0")],
    });
    const cast = s1.events.find((e) => e.type === "heroAct");
    const plain = applyAction(
      battle({
        mine: [{ hex: { col: 1, row: 1 } }],
        theirs: [{ hex: CENTRE }],
        magic: magicFromProfile(p0),
      }),
      { type: "heroAct", stackId: "a0", act: "jolt", targets: [S("d0")] },
    ).events.find((e) => e.type === "heroAct");
    expect(
      cast?.type === "heroAct" && plain?.type === "heroAct"
        ? (cast.cast?.power ?? 0) - (plain.cast?.power ?? 0)
        : -1,
    ).toBe(3);
  });
});
