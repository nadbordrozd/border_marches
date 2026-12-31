// The painted heroes on screen (bead border_marches-bzc.297): the framed
// portrait, the faces, the special by its own name and the life story.
import { describe, expect, it } from "vitest";
import { heroEffects, specialtyText } from "../../src/core/game/effects.ts";
import { cloneState } from "../../src/core/game/state.ts";
import type { HeroState } from "../../src/core/game/index.ts";
import { iconFor } from "../../src/assets/icons.ts";
import { NAMED_HEROES } from "../../src/data/classes.ts";
import { findHeroDef } from "../../src/data/players.ts";
import {
  heroFace,
  heroPortraitFrame,
  heroStory,
  heroStoryCard,
  specialBlock,
} from "../../src/ui/hero-portrait.ts";
import { heroCard, mapCardView } from "../../src/ui/map-card.ts";
import { tavernBooth } from "../../src/ui/town-tavern.ts";
import { field, gameOn } from "../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

const node = (n: unknown): FakeElement => n as FakeElement;

describe("large portrait", () => {
  it("draws the painting 1:1 in its frame", () => {
    const image = node(heroPortraitFrame("cuthbert", "knight-errant")).one(
      "hp-img",
    );
    expect(image?.["src"]).toContain("cuthbert");
    expect([image?.["width"], image?.["height"]]).toEqual([160, 192]);
  });

  it("waits dark until the picture is here, then shows it at once", () => {
    const first = node(heroPortraitFrame("skarn", "warlord"));
    expect(first.classList.contains("hp-loading")).toBe(true);
    for (const f of first.one("hp-img")?.listeners.get("load") ?? []) f({});
    expect(first.classList.contains("hp-loading")).toBe(false);
    const second = node(heroPortraitFrame("skarn", "warlord"));
    expect(second.classList.contains("hp-loading")).toBe(false);
  });

  it("shows an unnamed hero's class portrait at twice its size", () => {
    const image = node(heroPortraitFrame("nobody", "warlord")).one("hp-img");
    expect([image?.["width"], image?.["height"]]).toEqual([96, 96]);
  });
});

describe("face", () => {
  it("is smoothed at half size only", () => {
    const small = node(heroFace({ defId: "skarn" }, 48));
    const whole = node(heroFace({ defId: "skarn" }, 96));
    expect(small["width"]).toBe(48);
    expect(small.classList.contains("hp-face-half")).toBe(true);
    expect(whole["width"]).toBe(96);
    expect(whole.classList.contains("hp-face-half")).toBe(false);
  });
});

describe("special and story", () => {
  it("shows every named hero's special by name, with a picture and rule", () => {
    for (const d of NAMED_HEROES) {
      const story = heroStory(d.id);
      expect(story, d.id).not.toBeNull();
      if (story === null) continue;
      const block = node(specialBlock(story));
      expect(block.one("hp-special-name")?.textContent).toBe(d.special);
      expect(block.one("hp-special-rule")?.textContent).toBe(
        specialtyText(d.specialty),
      );
      expect(block.one("hp-special-pic")?.children, d.id).toHaveLength(1);
      if (d.specialty.kind === "knack") {
        const { kind, id } = d.specialty.icon;
        expect(iconFor(kind, id).fallback, d.id).toBe(false);
      }
      const card = node(heroStoryCard(d.id, "Level 1")).textContent;
      expect(card).toContain(d.special);
      expect(card).toContain(d.bio);
    }
  });

  it("has none for a hero of no name", () => {
    expect(heroStory("nobody")).toBeNull();
    expect(heroStoryCard("nobody", "Level 1 Warlord")).toBe("Level 1 Warlord");
  });

  it("puts name, rank, special and army in a tavern booth", () => {
    const def = findHeroDef("skarn");
    if (def === undefined) throw new Error("no Skarn");
    const text = node(
      tavernBooth(
        { def, rank: "Warlord, level 1", retreated: false },
        document.createElement("button"),
      ),
    ).textContent;
    for (const part of [def.name, def.special, "Warlord, level 1", "19"])
      expect(text).toContain(part);
  });

  it("names the special in the map's hero card", () => {
    const s = cloneState(gameOn(field(9, 5), [], 2, 1));
    const h = s.heroes[0] as HeroState;
    h.defId = "cuthbert";
    for (const player of [0, 1])
      expect(node(mapCardView(heroCard(s, h, player))).textContent).toContain(
        "Back in the Saddle: Knights",
      );
  });

  it("names the special as the source of what it gives", () => {
    const s = cloneState(gameOn(field(9, 5), [], 2, 1));
    const h = s.heroes[0] as HeroState;
    h.defId = "cuthbert";
    const labels = heroEffects(h)
      .filter((e) => e.source.kind === "specialty")
      .map((e) => e.source.label);
    expect(labels.length).toBeGreaterThan(0);
    expect(new Set(labels)).toEqual(new Set(["Back in the Saddle"]));
  });
});
