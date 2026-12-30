// The window for a found artifact (bead border_marches-bzc.321.24): what it
// is, its effect, its curse, and what the hero does with it.
import { describe, expect, it } from "vitest";
import { equip } from "../../src/core/game/index.ts";
import type {
  GameEvent,
  GameState,
  HeroState,
} from "../../src/core/game/index.ts";
import { cloneState } from "../../src/core/game/state.ts";
import { ARTIFACT_LIST, WORN_SLOTS } from "../../src/data/artifacts.ts";
import {
  findModel,
  findsOf,
  freeSlot,
  withoutFinds,
} from "../../src/ui/find.ts";
import { findBox } from "../../src/ui/find-window.ts";
import type { VisitResult } from "../../src/ui/visit-results.ts";
import { field, gameOn } from "../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

const ME = "hero-0";
const WEAPON = WORN_SLOTS.indexOf("weapon");
const CURSED = ARTIFACT_LIST.find(
  (a) => a.kind === "worn" && a.cursed === true && a.slot === "neck",
)!;

const me = (s: GameState): HeroState => s.heroes.find((h) => h.id === ME)!;

/** A hero wearing `worn` (by slot) with `pack` in the backpack. */
function game(pack: string[], worn: Record<number, string> = {}): GameState {
  const s = gameOn(field(8, 5), [], 1, 1);
  me(s).worn = WORN_SLOTS.map((_, i) => worn[i] ?? null);
  me(s).backpack = pack;
  return s;
}

const model = (s: GameState, artifact: string, worn = false) =>
  findModel(s, { heroId: ME, artifact }, worn)!;

describe("what was found", () => {
  it("is what the hero holds now and did not before", () => {
    const before = game(["tin-sabre"]);
    const after = cloneState(before);
    me(after).backpack = ["tin-sabre", "tin-sabre", "parade-sword"];
    expect(findsOf(before, after, [], 0).map((f) => f.artifact)).toEqual([
      "tin-sabre",
      "parade-sword",
    ]);
    // Refused, worn or another player's: nothing.
    expect(findsOf(before, before, [], 0)).toEqual([]);
    expect(findsOf(before, after, [], 1)).toEqual([]);
    const { state } = equip(before, ME, 0) as { state: GameState };
    expect(findsOf(before, state, [], 0)).toEqual([]);
  });

  it("leaves a beaten hero's things to the window after the battle", () => {
    const before = game([]);
    const after = cloneState(before);
    me(after).backpack = ["tin-sabre"];
    const won = {
      type: "artifacts-won" as const,
      heroId: ME,
      fromHeroId: "x",
      artifacts: ["tin-sabre"],
    } satisfies GameEvent;
    expect(findsOf(before, after, [won], 0)).toEqual([]);
  });
});

describe("what to do with it", () => {
  it("goes on at once in a free place", () => {
    const s = game(["tin-sabre"]);
    expect(freeSlot(s, ME, "tin-sabre")).toBe(WEAPON);
    const m = model(s, "tin-sabre", true);
    expect(m.wear).toBeNull();
    expect(m.fate).toEqual({ text: `${me(s).name} wears it now.`, good: true });
    expect(m.thing).toMatchObject({
      kind: "Trinket · Weapon",
      effect: "+1 Attack.",
    });
  });

  it("asks when something is worn there, naming what comes off", () => {
    const s = game(["parade-sword"], { [WEAPON]: "tin-sabre" });
    expect(freeSlot(s, ME, "parade-sword")).toBeNull();
    expect(model(s, "parade-sword").wear).toMatchObject({
      slot: WEAPON,
      label: "Swap",
      off: { name: "Tin Sabre", effect: "+1 Attack." },
      first: true,
    });
    // A lesser thing: Enter keeps it in the backpack.
    const worse = game(["tin-sabre"], { [WEAPON]: "ringmasters-whip" });
    expect(model(worse, "tin-sabre").wear?.first).toBe(false);
  });

  it("offers a cursed thing with a warning and never puts it on", () => {
    const s = game([CURSED.id]);
    expect(freeSlot(s, ME, CURSED.id)).toBeNull();
    const m = model(s, CURSED.id);
    expect(m.curse).toMatch(/^Cursed: /);
    expect(m.wear).toMatchObject({ label: "Wear it", off: null, first: false });
  });

  it("says why it stays in the backpack", () => {
    const other = ARTIFACT_LIST.find(
      (a) => a.kind === "worn" && a.slot === "neck" && !a.cursed,
    )!;
    const neck = WORN_SLOTS.indexOf("neck");
    const s = game([other.id], { [neck]: CURSED.id });
    expect(model(s, other.id)).toMatchObject({
      wear: null,
      fate: {
        text: `The cursed ${CURSED.name} cannot come off for it. It waits in the backpack.`,
        good: false,
      },
    });
    const potion = ARTIFACT_LIST.find((a) => a.kind === "consumable")!;
    expect(model(game([potion.id]), potion.id)).toMatchObject({
      wear: null,
      fate: { text: "It waits in the backpack." },
    });
  });

  it("offers for everything in the catalogue what the rules then do", () => {
    for (const def of ARTIFACT_LIST) {
      const s = game([def.id]);
      const slot = freeSlot(s, ME, def.id) ?? model(s, def.id).wear?.slot;
      expect(slot !== undefined, def.id).toBe(def.kind === "worn");
      if (slot === undefined) continue;
      expect(equip(s, ME, 0, slot).ok, def.id).toBe(true);
    }
  });
});

describe("the place's own words", () => {
  const result = (sentence: string, icons: VisitResult["icons"]) =>
    ({
      show: "dialog",
      title: "Loose Artifact",
      sentence,
      text: sentence,
      picture: null,
      icons,
      note: null,
      area: null,
    }) satisfies VisitResult;
  const sabre = { kind: "artifact", id: "tin-sabre" } as const;

  it("are dropped when they only name the thing", () => {
    expect(
      withoutFinds(result("Found Tin Sabre.", [sabre]), ["tin-sabre"]),
    ).toEqual({ rest: null, story: null });
  });

  it("are the find's story when they say more", () => {
    const text = "Found Tin Sabre and 500 gold.";
    expect(withoutFinds(result(text, [sabre]), ["tin-sabre"])).toEqual({
      rest: null,
      story: text,
    });
  });

  it("keep their dialog for what else was given, or for a refusal", () => {
    const spell = { kind: "spell", id: "regrow" } as const;
    const both = result("Found Tin Sabre and a scroll of Regrow.", [
      sabre,
      spell,
    ]);
    expect(withoutFinds(both, ["tin-sabre"]).rest?.icons).toEqual([spell]);
    const refused = result("No room in the backpack for Tin Sabre.", [sabre]);
    expect(withoutFinds(refused, []).rest).toBe(refused);
  });
});

describe("the window", () => {
  it("shows the thing once and what comes off beside it", () => {
    const s = game(["parade-sword"], { [WEAPON]: "tin-sabre" });
    let chosen = "";
    const { box, buttons } = findBox(model(s, "parade-sword"), (v) => {
      chosen = v;
    });
    const text = (box as unknown as FakeElement).textContent;
    expect(text).toContain("Parade Sword");
    expect(text).toContain("Now worn: Tin Sabre");
    expect(buttons.map((b) => b.textContent)).toEqual([
      expect.stringContaining("Swap"),
      expect.stringContaining("Keep in the backpack"),
    ]);
    const swap = buttons[0] as unknown as FakeElement;
    for (const press of swap.listeners.get("click") ?? []) press({});
    expect(chosen).toBe("wear");
  });
});
