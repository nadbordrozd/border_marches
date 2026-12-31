/**
 * Swaps on hover (intent.ts), the exact preview of positional acts and
 * condition clocks (magic.ts castPreview, grammar.ts chainLines), and the
 * info panel's abilities with their sources (info.ts).
 */

import { describe, expect, it } from "vitest";
import {
  applyAction,
  createBattle,
  getStack,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { hexToStage } from "../../../src/render/battle/geometry.ts";
import { stackInfo } from "../../../src/ui/battle/info.ts";
import {
  hoverIntent,
  indexLegalActions,
} from "../../../src/ui/battle/intent.ts";
import { castPreview, roundsChange } from "../../../src/ui/battle/magic.ts";
import {
  decorateScenario,
  giveTurn,
  scenarioSetup,
} from "../../../src/ui/battle/scenarios.ts";
import { at, battle, unit } from "../../core/battle/faction-helpers.ts";

/** A Realm army whose natives deploy Sworn in pairs (slot order). */
function realm(): BattleState {
  const sc = scenarioSetup("realm", 3);
  if (!sc) throw new Error("no scenario");
  return giveTurn(
    decorateScenario("realm", createBattle(sc.engine).state),
    "a0",
  );
}

describe("swaps (Sworn)", () => {
  it("indexes the swap apart from walks and offers it on the partner", () => {
    const s = realm();
    const legal = indexLegalActions(legalActions(s));
    expect([...legal.swaps.keys()]).toEqual(["a1"]);
    const partner = getStack(s, "a1");
    expect(legal.moves.has(partner.hex.col + partner.hex.row * 15)).toBe(false);
    const it = hoverIntent(
      s,
      legal,
      partner.hex,
      hexToStage(partner.hex),
      true,
    );
    expect(it.kind).toBe("swap");
    if (it.kind !== "swap") return;
    expect(it.action).toEqual({
      type: "move",
      stackId: "a0",
      to: partner.hex,
      swapWith: "a1",
    });
    const pv = castPreview(s, it.action);
    expect(pv.summary).toEqual([
      "Squires: swaps places",
      "Longbowmen: swaps places",
    ]);
    expect(pv.lines).toEqual(["Squires swap places with Longbowmen"]);
  });

  it("a shot needs no swap when the shooter can shoot where it stands", () => {
    const s = giveTurn(realm(), "a1");
    const legal = indexLegalActions(legalActions(s));
    for (const a of legal.shots.values()) expect(a.swapWith).toBeUndefined();
  });
});

describe("previews of positional acts and clocks", () => {
  it("names the push of a Hurl and the extra turn of a Pinch of Sand", () => {
    const s = giveTurn(
      battle(
        {
          hero: { attack: 0, defense: 0, itemActs: ["a-pinch-of-sand"] },
          stacks: [unit("ogre", 2, at(5, 5), { abilities: ["hurl"] })],
        },
        { stacks: [unit("squire", 5, at(6, 5))] },
      ),
      "a0",
    );
    const hurl = castPreview(s, {
      type: "ability",
      stackId: "a0",
      ability: "hurl",
      targets: [{ stack: "d0" }],
    });
    expect(hurl.summary).toEqual(["Squires: pushed 6 hexes"]);
    expect(hurl.lines).toEqual(["Ogres: Hurl", "Squires pushed 6 hexes"]);
    const sc = scenarioSetup("realm", 3);
    if (!sc) throw new Error("no scenario");
    const r = giveTurn(
      decorateScenario("realm", createBattle(sc.engine).state),
      "a0",
    );
    const pinch = castPreview(r, {
      type: "heroAct",
      stackId: "a0",
      act: "a-pinch-of-sand",
      targets: [{ stack: "a1" }],
    });
    expect(pinch.summary).toEqual([expect.stringMatching(/: an extra turn$/)]);
  });

  it("words a condition's new length in rounds, never as a clock", () => {
    expect(roundsChange(2, 4)).toBe("for 2 → 4 rounds");
    expect(roundsChange(2, 1)).toBe("for 2 → 1 round");
    expect(roundsChange(undefined, 3)).toBe("for 3 rounds");
    expect(roundsChange(null, 2)).toBe("for the whole battle → 2 rounds");
    expect(roundsChange(2, null)).toBe("for 2 rounds → the whole battle");
  });
});

describe("the info panel's abilities", () => {
  it("names each ability's source: own, Drill, birthright", () => {
    const sc = scenarioSetup("horde", 3);
    if (!sc) throw new Error("no scenario");
    const s = createBattle(sc.engine).state;
    const info = stackInfo(s, getStack(s, "a2"));
    expect(info.abilities.map((a) => [a.name, a.source, a.activated])).toEqual([
      ["Savage Bite", "ability", null],
      ["Hit and Run", "drill", null],
      ["Gang Up", "birthright", null],
    ]);
    expect(info.birthright?.name).toBe("Gang Up");
    expect(info.drills).toEqual(["Racing Track"]);
    const ogres = stackInfo(s, getStack(s, "a4"));
    expect(ogres.abilities[0]).toMatchObject({
      name: "Smash",
      activated: null,
    });
  });

  it("shows a caster's pages at its Power, Drills and the trait", () => {
    const sc = scenarioSetup("restless", 3);
    if (!sc) throw new Error("no scenario");
    const s = createBattle(sc.engine).state;
    const g = stackInfo(s, getStack(s, "a3"));
    expect(g.pages.map((p) => [p.id, p.spent])).toEqual([
      ["second-shift", false],
    ]);
    expect(g.castPower).toBe(3);
    const v = stackInfo(s, getStack(s, "a4"));
    // Its own abilities, then the Drill, then the trait (CREATURES_V3 8).
    expect(v.abilities.map((a) => [a.name, a.source])).toEqual([
      ["Life Drain", "ability"],
      ["Mist", "ability"],
      ["Charm", "drill"],
      ["Rise Again", "birthright"],
    ]);
    const r = realm();
    const squires = stackInfo(r, getStack(r, "a0"));
    expect(squires.birthright?.name).toBe("Shield Wall");
    expect(squires.abilities.map((a) => a.name)).toEqual([
      "Shield Bearer",
      "Shield Wall",
    ]);
  });

  it("says when a once-a-battle ability may be used", () => {
    const s = battle(
      { stacks: [unit("vampire", 4, at(2, 5), { extra: ["mesmerise"] })] },
      { stacks: [unit("orc-brute", 4, at(6, 5))] },
    );
    expect(
      stackInfo(s, getStack(s, "a0")).abilities.find(
        (a) => a.id === "mesmerise",
      )?.activated,
    ).toBe(
      "Once per battle, instead of attacking. It may walk first. Not used yet.",
    );
  });

  it("says when a Sugarplum has sung her lullaby (Nighty-Night)", () => {
    const s = giveTurn(
      battle(
        { stacks: [unit("sugarplum", 4, at(2, 5))] },
        { stacks: [unit("orc-brute", 20, at(3, 5))] },
      ),
      "a0",
    );
    const note = (x: BattleState) =>
      stackInfo(x, getStack(x, "a0")).abilities.find(
        (a) => a.id === "nighty-night",
      )?.activated;
    expect(note(s)).toBeNull();
    const { state } = applyAction(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(2, 5),
    });
    expect(note(state)).toBe("Used this battle.");
  });

  it("counts the Shield Wall in the standing Defense", () => {
    const s = battle(
      {
        birthright: "shield-wall",
        stacks: [
          unit("man-at-arms", 5, at(5, 5), { native: true }),
          unit("squire", 10, at(6, 5), { native: true }),
        ],
      },
      { stacks: [unit("orc-brute", 4, at(12, 5))] },
    );
    const def = stackInfo(s, getStack(s, "a0")).stats.find(
      (x) => x.label === "Defense",
    );
    expect(def).toMatchObject({
      value: "12",
      note: "9 base, +3 Shield Wall",
    });
  });
});
