// The one spell card and the Fuel and Echo buttons in plain words (bead
// border_marches-bzc.313): a new player understands a spell in one glance,
// and Fuel and Echo speak only when they can do something.
import { beforeAll, describe, expect, it } from "vitest";
import type { ActTarget, BattleState } from "../../src/core/battle/index.ts";
import { battlePageMana, battlePagePower } from "../../src/core/magic/index.ts";
import { fuelChange } from "../../src/core/magic/helpers.ts";
import {
  ADVENTURE_SPELLS,
  BATTLE_SPELLS,
  spellDef,
} from "../../src/core/magic/index.ts";
import {
  cardEffects,
  effectText,
  keywordIds,
} from "../../src/data/keywords.ts";
import {
  castAction,
  echoOptions,
  fuelOptions,
  heroBook,
} from "../../src/ui/battle/magic.ts";
import type { BookEntry } from "../../src/ui/battle/magic.ts";
import { pageCard, switchButton } from "../../src/ui/battle/spellbook.ts";
import {
  bookSwitchOff,
  spellSwitchOff,
  switchPlan,
  switchRule,
} from "../../src/ui/battle/switches.ts";
import { withKeywordBoxes } from "../../src/ui/keywords.ts";
import { NO_HERO, setSpellReader, spellTip } from "../../src/ui/spell-card.ts";
import {
  S,
  battle,
  cast,
  hpLost,
  withConditions,
} from "../core/magic/helpers.ts";
import { field as mapField, gameOn } from "../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();
// The target line's pictogram is an SVG: a plain fake element will do.
beforeAll(() => {
  Object.assign(document, {
    createElementNS: (_ns: string, tag: string) => document.createElement(tag),
  });
});

const node = (n: unknown): FakeElement => n as FakeElement;
const text = (n: unknown): string => node(n).textContent;
/** Words a new player has never met. */
const JARGON =
  /\b(?:Fuel|Echo|[Cc]onditions?|'s size|Harm|Holds?|[Gg]ate|[Bb]anes?|[Bb]oons?|debt|bears|[Aa]llied|[Oo]pposed|[Tt]ier)\b/;

describe("a spell's card", () => {
  it("Treacle: name, level, mana, the sentence, the details, one box", () => {
    const card = spellTip("treacle", { hero: null }) as HTMLElement;
    expect(text(card)).toBe(
      "TreacleLevel 2 · Clock · 7 mana" +
        "Every enemy stack on a hex and the 6 around it moves 2 hexes less for 3 rounds." +
        "They are Slowed 2. Your own stacks are spared.",
    );
    expect(node(card).dataset["kwBoxes"]).toBe("slowed:2");
    expect(effectText("slowed", 2)).toBe(
      "Moves 2 hexes less, but always at least 1.",
    );
  });

  it("no spell's card or box uses jargon, and none has more than two boxes", () => {
    for (const s of [...BATTLE_SPELLS, ...ADVENTURE_SPELLS]) {
      const card = text(spellTip(s.id, { hero: null }));
      // "Hold the Line" is a name.
      expect(card.replace(s.name, ""), s.id).not.toMatch(JARGON);
      const boxes = cardEffects([s.text(1), s.more?.(1) ?? ""]);
      expect(boxes.length, s.id).toBeLessThanOrEqual(2);
      for (const b of boxes) {
        const said = effectText(b.id, b.size);
        expect(said, `${s.id} ${b.id}`).not.toMatch(JARGON);
        expect(said, `${s.id} ${b.id}`).not.toMatch(/[{}[\]]|null/);
      }
    }
  });

  it("shows the numbers of the hero looking, and Power 1 only with nobody", () => {
    const s = gameOn(mapField(12, 12), []);
    const hero = s.heroes[0]!;
    hero.skills = [{ id: "tempest", rank: 2 }];
    const own = text(spellTip("the-sky-falls", { hero }));
    const p = battlePagePower(hero, "the-sky-falls", false);
    expect(own).toContain(spellDef("the-sky-falls").text(p));
    expect(own).toContain(`${battlePageMana(hero, "the-sky-falls")} mana`);
    expect(own).not.toContain("Power");
    // No number to grow: no note, though nobody looks.
    expect(text(spellTip("hurry-up", { hero: null }))).not.toContain(NO_HERO);
    // A dialog that names no hero uses the game's selected one.
    setSpellReader(() => hero);
    expect(text(spellTip("the-sky-falls"))).toBe(own);
    setSpellReader(null);
    expect(text(spellTip("the-sky-falls"))).toContain(NO_HERO);
    expect(text(spellTip("jolt", { hero, scroll: true }))).toContain(
      "scroll, no mana",
    );
  });

  it("in battle it is the same card, with the target", () => {
    const s = battle({
      mine: [{ hex: { col: 1, row: 5 } }],
      theirs: [{ hex: { col: 8, row: 5 } }],
    });
    const e = heroBook(s, "attacker").find((x) => x.id === "treacle")!;
    const card = text(pageCard(e));
    expect(card).toContain("Level 2 · Clock · 7 mana");
    expect(card).toContain(e.text);
    expect(card).not.toMatch(JARGON);
  });

  it("other cards keep the glossary's full boxes", () => {
    expect(keywordIds("Fuel and Echo")).toEqual(["fuel", "echo"]);
    expect(withKeywordBoxes).toBeTypeOf("function");
  });
});

describe("Fuel in numbers", () => {
  it("starts from a number on the card", () => {
    for (const s of BATTLE_SPELLS) {
      if (s.fuel === null) continue;
      for (const p of [1, 4])
        for (const { value } of s.fuel(1, p))
          expect(`${s.text(p)} ${s.more?.(p) ?? ""}`, s.id).toContain(
            value.replace(/^up to |%$/g, ""),
          );
    }
  });

  it("reads as one change, held to the effect's limit", () => {
    const at = (id: string, times = 2): string =>
      fuelChange(spellDef(id).fuel!, times, 2);
    expect(at("jolt")).toBe("40 damage becomes 80");
    expect(at("jolt", 3)).toBe("40 damage becomes 120");
    expect(at("treacle")).toBe("2 hexes less becomes 4");
    expect(at("soft-words")).toBe("25% less damage becomes 50%");
    expect(at("sanctuary-oath")).toBe("40% less damage becomes 75%");
    expect(at("cold-snap")).toBe("up to 180 HP becomes 360");
    expect(at("sprout")).toBe("13 Seedlings become 26");
    expect(at("the-long-table")).toBe("+5 Attack and Defense becomes +10");
    expect(at("the-big-red-button")).toBe(
      "216 damage and 54 to each of your own become 432 and 108",
    );
    // Its blow falls next round, when Bonfire's third part is not counted.
    expect(at("appointment", 3)).toBe("58 damage becomes 116");
  });

  it("is what the engine does: every one-target damage spell", () => {
    const s0 = battle({
      mine: [{ hex: { col: 1, row: 5 } }],
      theirs: [{ hex: { col: 8, row: 5 }, count: 900 }],
    });
    const kinds = { bloom: "venomed", accord: "shielded", clock: "slowed" };
    let checked = 0;
    for (const spell of BATTLE_SPELLS) {
      const part = spell.fuel?.(2, 2)[0];
      if (part?.what !== "damage" || !["enemy", "stack"].includes(spell.target))
        continue;
      if (["appointment", "deadline"].includes(spell.id)) continue;
      for (const kind of Object.values(kinds)) {
        const s = withConditions(s0, "d0", [{ kind, size: 1, clock: 3 }]);
        const fuel = fuelOptions(s, spell.id, [S("d0")])[0];
        if (fuel === undefined) continue;
        const after = cast(s, spell.id, [S("d0")], { fuel: fuel.ref }).state;
        const part2 = spell.fuel!(2, power(s, spell.id))[0]!;
        expect(hpLost(s, after, "d0"), spell.id).toBe(Number(part2.value));
        checked++;
        break;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });
});

const power = (s: BattleState, id: string): number =>
  s.sides.attacker.magic?.pages.includes(id) === true
    ? heroBook(s, "attacker").find((x) => x.id === id)!.power
    : 2;

describe("the Fuel and Echo buttons", () => {
  const field = (magic = {}): BattleState =>
    battle({
      mine: [{ hex: { col: 1, row: 5 } }, { hex: { col: 1, row: 6 } }],
      theirs: [{ hex: { col: 8, row: 5 } }, { hex: { col: 8, row: 6 } }],
      magic,
    });
  const entry = (s: BattleState, id: string): BookEntry =>
    heroBook(s, "attacker").find((x) => x.id === id)!;

  it("say what they do in one sentence", () => {
    const s = field();
    expect(switchRule(s, "attacker", "fuel")).toBe(
      "Fuel, once a battle: uses up one effect on the target to double the spell.",
    );
    expect(switchRule(s, "attacker", "echo")).toBe(
      "Echo: also makes one effect on the target last 1 round longer.",
    );
    expect(
      switchRule(field({ fuelMax: 2, echoRounds: 2 }), "attacker", "fuel"),
    ).toBe(
      "Fuel, twice a battle (2 left): uses up one effect on the target to double the spell.",
    );
    expect(switchRule(field({ echoRounds: 2 }), "attacker", "echo")).toBe(
      "Echo: also makes one effect on the target last 2 rounds longer.",
    );
  });

  it("are greyed with the reason where they can do nothing", () => {
    const s0 = field();
    const off = (s: BattleState, kind: "echo" | "fuel", id: string) =>
      spellSwitchOff(s, "attacker", kind, entry(s, id));
    expect(
      bookSwitchOff(s0, "attacker", "fuel", heroBook(s0, "attacker")),
    ).toBe("Fuel: no stack has an effect on it yet.");
    const slowed = withConditions(s0, "d0", [
      { kind: "slowed", size: 2, clock: 3 },
    ]);
    expect(off(slowed, "fuel", "jolt")).toBeNull();
    expect(off(slowed, "echo", "jolt")).toBe(
      "Echo: no stack this spell can reach has a Bloom or Hush effect to make longer.",
    );
    expect(off(slowed, "fuel", "wildfire")).toMatch(/^Fuel: no stack/);
    expect(off(slowed, "fuel", "feed")).toBe(
      "Fuel: this spell has no number to double.",
    );
    // An effect on the enemy is out of reach of a spell for your own.
    expect(off(slowed, "fuel", "hothead")).toMatch(/^Fuel: no stack/);
    const book = heroBook(slowed, "attacker");
    expect(bookSwitchOff(slowed, "attacker", "fuel", book)).toBeNull();
    const spent = field({ fuelMax: 0 });
    expect(off(spent, "fuel", "jolt")).toBe("Fuel is used up for this battle.");
  });

  it("say what they will do to the spell, then on the target", () => {
    const s = withConditions(field(), "d0", [
      { kind: "slowed", size: 2, clock: 3 },
      { kind: "venomed", size: 2, clock: 2 },
    ]);
    expect(switchPlan(s, "attacker", "fuel", entry(s, "jolt"))).toBe(
      "Fuel: 40 damage becomes 80, and one effect on the target ends.",
    );
    const at: ActTarget[] = [S("d0")];
    expect(fuelOptions(s, "jolt", at)[0]?.effect).toBe(
      "Fuel: 40 damage becomes 80, ends Slowed",
    );
    expect(echoOptions(s, "jolt", at)[0]?.effect).toBe(
      "Echo: Venomed lasts 3 rounds instead of 2",
    );
    // Over an area the effect's stack is named.
    expect(
      fuelOptions(s, "broadside", [{ hex: { col: 8, row: 5 } }])[0]?.effect,
    ).toMatch(/ends Slowed on Pikeman$/);
    expect(castAction(s, entry(s, "jolt"), at).type).toBe("heroAct");
  });

  it("a greyed button is not lit and does not press", () => {
    let pressed = 0;
    const press = (): void => void pressed++;
    const b = node(
      switchButton("fuel", { on: true, rule: "R", off: "No." }, press),
    );
    expect(b.classList.contains("bm-on")).toBe(false);
    expect(b.getAttribute("aria-disabled")).toBe("true");
    expect(b.getAttribute("data-tip")).toBe("No.");
    const lit = node(
      switchButton("fuel", { on: true, rule: "R", off: null }, press),
    );
    expect(lit.classList.contains("bm-on")).toBe(true);
    expect(lit.getAttribute("data-tip")).toBe("R");
    expect(pressed).toBe(0);
  });
});
