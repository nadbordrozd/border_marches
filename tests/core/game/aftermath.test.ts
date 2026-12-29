/**
 * What a battle won gives (bead bzc.307, core/game/aftermath.ts): Gardener's
 * Apron, Field Surgeon, Sexton's Spade and the Bailiff's Greatcoat, the same
 * in the result window (losses.ts) and in the game. No army comes back
 * larger than it was, but for the Spade's Skeletons.
 */
import { describe, expect, it } from "vitest";
import {
  applyBattleResult,
  battleAftermath,
  battleSetup,
  cloneState,
  findPath,
  moveHeroAlong,
  type BattleResult,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { aftermathLines } from "../../../src/ui/battle/losses.ts";
import { field, gameOn, monster, ok } from "./helpers.ts";

const APRON = "gardeners-apron";
const SPADE = "sextons-spade";
const COAT = "bailiffs-greatcoat";

/** 30 squires and 3 longbowmen about to fight 12 trolls. */
function pending(edit: (h: HeroState) => void): GameState {
  const s0 = cloneState(
    gameOn(field(8, 3), [monster("m", 4, 1, "troll", 12)], 1, 1),
  );
  const h = s0.heroes[0]!;
  h.defId = "nobody";
  h.skills = [];
  h.army = [
    { creature: "squire", count: 30 },
    { creature: "longbowman", count: 3 },
    null,
    null,
    null,
    null,
    null,
  ];
  edit(h);
  const path = findPath(s0, "hero-0", 4, 1, { ignoreFog: true })!;
  return ok(moveHeroAlong(s0, "hero-0", path.steps)).state;
}

/** We won with these left; the trolls (split into stacks) all died. */
const won = (left: number[]): BattleResult => ({
  winner: "attacker",
  attacker: left,
  defender: [],
});

/** Fights it out: the army after, and the window's lines. */
function after(s: GameState, outcome: BattleResult) {
  const setup = battleSetup(s)!;
  const result = { ...outcome, defender: setup.defender.stacks.map(() => 0) };
  const r = ok(applyBattleResult(s, result));
  return {
    army: r.state.heroes[0]!.army,
    gold: r.state.players[0]!.resources.gold - s.players[0]!.resources.gold,
    lines: aftermathLines(setup, result, "attacker").map((l) => l.text),
    event: r.events.find((e) => e.type === "battle-aftermath"),
  };
}

describe("the aftermath of a battle won", () => {
  it("a plain hero gets nothing back", () => {
    const s = pending(() => {});
    expect(battleAftermath(battleSetup(s)!, won([20, 1]))).toBeNull();
    expect(after(s, won([20, 1]))).toMatchObject({ lines: [], gold: 0 });
  });

  it("Gardener's Apron: a quarter of each stack's losses, to the nearest", () => {
    const s = pending((h) => (h.worn[3] = APRON));
    const r = after(s, won([20, 1]));
    expect(r.army[0]).toEqual({ creature: "squire", count: 23 }); // 2.5 -> 3
    expect(r.army[1]).toEqual({ creature: "longbowman", count: 2 }); // 0.5 -> 1
    expect(r.lines).toEqual([
      "Gardener's Apron: 3 Squires and 1 Longbowman come back.",
    ]);
    expect(r.event).toMatchObject({ back: 4, raised: 0, gold: 0 });
  });

  it("never brings back more than were lost", () => {
    for (let lost = 0; lost <= 30; lost++) {
      const s = pending((h) => {
        h.worn[3] = APRON;
        h.skills.push({ id: "field-surgeon", rank: 3 });
      });
      const army = after(s, won([30 - lost, 3])).army;
      expect(army[0]!.count).toBeLessThanOrEqual(30);
      expect(army[1]!.count).toBe(3);
    }
  });

  it("an enemy that retreats: the Apron yes, the surgeon no", () => {
    const s = pending((h) => {
      h.worn[3] = APRON;
      h.feats = ["field-surgeon"];
    });
    const setup = battleSetup(s)!;
    const r = battleAftermath(setup, {
      ...won([20, 3]),
      retreat: "defender",
    });
    expect(r?.back[0]).toBe(3);
  });

  it("Sexton's Spade: a tenth of all the dead's health as Skeletons", () => {
    const s = pending((h) => (h.worn[5] = SPADE));
    const dead = 10 * getCreature("squire").hp + 12 * getCreature("troll").hp;
    const n = Math.floor(dead / 10 / getCreature("skeleton").hp);
    const r = after(s, won([20, 3]));
    expect(n).toBeGreaterThan(1);
    expect(r.army[2]).toEqual({ creature: "skeleton", count: n });
    expect(r.lines).toEqual([`Sexton's Spade: ${n} Skeletons join your army.`]);
    // With Skeletons already there they join them; with no room, none do.
    const more = pending((h) => {
      h.worn[5] = SPADE;
      h.army[1] = { creature: "skeleton", count: 4 };
    });
    expect(after(more, won([20, 4])).army[1]).toEqual({
      creature: "skeleton",
      count: 4 + n,
    });
    const full = pending((h) => {
      h.worn[5] = SPADE;
      h.army = h.army.map(
        (a) => a ?? { creature: "longbowman", count: 1 },
      ) as HeroState["army"];
    });
    const f = after(full, won([20, 3, 1, 1, 1, 1, 1]));
    expect(f.army.some((a) => a?.creature === "skeleton")).toBe(false);
    expect(f.lines[0]).toMatch(/no free slot/);
    expect(f.event).toMatchObject({ raised: 0 });
  });

  it("the Bailiff's Greatcoat: 500 gold and 100 a level", () => {
    const s = pending((h) => {
      h.worn[7] = COAT;
      h.level = 4;
    });
    const r = after(s, won([30, 3]));
    expect(r.gold).toBeGreaterThanOrEqual(900);
    expect(r.lines).toEqual(["Bailiff's Greatcoat: +900 gold."]);
  });

  it("gives nothing to the loser", () => {
    const s = pending((h) => (h.worn[7] = COAT));
    const lost: BattleResult = {
      winner: "defender",
      attacker: [0, 0],
      defender: [5],
    };
    expect(aftermathLines(battleSetup(s)!, lost, "attacker")).toEqual([]);
  });
});
