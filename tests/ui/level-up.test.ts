/**
 * The level-up (bead border_marches-bzc.322.7): each arch says what the hero
 * gains now, in one short sentence, and nothing of the rules' own language;
 * the whole rule is a hover away.
 */
import { describe, expect, it } from "vitest";
import { STAT_NAMES, type PrimaryStat } from "../../src/data/effects.ts";
import { FEATS } from "../../src/data/feats.ts";
import {
  featGain,
  GAIN_WORDS,
  skillGain,
  VOW_WORDS,
  vowPrice,
} from "../../src/data/gains.ts";
import { SKILLS } from "../../src/data/skills.ts";
import { cardFace, featCard, skillCard } from "../../src/ui/level-up.ts";
import { field, gameOn } from "../core/game/helpers.ts";
import type { HeroState } from "../../src/core/game/index.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

const words = (text: string): number => text.trim().split(/\s+/).length;
const sentences = (text: string): number =>
  (text.replace("Crack! ", "Crack ").match(/[.!?](\s|$)/g) ?? []).length;

function hero(skills: HeroState["skills"] = []): HeroState {
  return { ...gameOn(field(6, 3), [], 0, 1).heroes[0]!, skills };
}

describe("what a level brings, in one short sentence", () => {
  const says: [string, string][] = [
    ...Object.values(SKILLS).flatMap((s) =>
      s.ranks.map((_, i): [string, string] => [
        `${s.id} ${i + 1}`,
        skillGain(s.id, i + 1),
      ]),
    ),
    ...Object.values(FEATS).map((f): [string, string] => [
      f.id,
      featGain(f.id),
    ]),
  ];

  it(`${GAIN_WORDS} words at most, and one sentence`, () => {
    const bad = says.filter(
      ([, text]) =>
        words(text) > GAIN_WORDS ||
        sentences(text) !== 1 ||
        !/[.!]$/.test(text),
    );
    expect(bad).toEqual([]);
  });

  it("no ranks, no patterns, no keywords left in their brackets", () => {
    const bad = says.filter(([, text]) =>
      /\b(basic|advanced|expert|pattern|rank)\b|[[\]{}_]|undefined/i.test(text),
    );
    expect(bad).toEqual([]);
  });

  it(`a vow also says what it forbids, in ${VOW_WORDS} words`, () => {
    for (const f of Object.values(FEATS)) {
      const price = vowPrice(f.id);
      expect(price !== null, f.id).toBe(f.restriction !== undefined);
      if (price !== null)
        expect(words(price), price).toBeLessThanOrEqual(VOW_WORDS);
    }
  });
});

describe("the arches", () => {
  const text = (nodes: unknown[]): string =>
    nodes.map((n) => (n as FakeElement).textContent).join(" ");

  it("an upgrade shows its new rank and lights the skill held", () => {
    const h = hero([
      { id: "riposte", rank: 1 },
      { id: "bulwark", rank: 1 },
    ] as HeroState["skills"]);
    const card = skillCard({ kind: "upgrade", skill: "bulwark", rank: 2 }, h);
    expect(card.rank).toBe(2);
    expect(card.grows).toBe("skill-1");
    const face = cardFace(card);
    expect(text(face)).toContain(skillGain("bulwark", 2));
    expect(text(face)).not.toContain(skillGain("bulwark", 3));
  });

  it("a new skill lights the next empty place, a stat its own disc", () => {
    const h = hero([{ id: "bulwark", rank: 1 }] as HeroState["skills"]);
    expect(skillCard({ kind: "new", skill: "riposte" }, h)).toMatchObject({
      rank: 1,
      grows: "skill-1",
    });
    for (const stat of Object.keys(STAT_NAMES) as PrimaryStat[]) {
      const card = skillCard({ kind: "stat", stat }, h);
      expect(card.grows).toBe(stat);
      expect(words(card.gain)).toBeLessThanOrEqual(GAIN_WORDS);
    }
  });

  it("a vow stands in the plum arch with its price, a feat in the green", () => {
    for (const f of Object.values(FEATS)) {
      const card = featCard(f.id);
      expect(card.look).toBe(f.restriction === undefined ? "feat" : "vow");
      if (card.price !== null)
        expect(text(cardFace(card))).toContain(card.price);
    }
  });
});
