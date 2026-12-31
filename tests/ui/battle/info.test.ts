import { describe, expect, it } from "vitest";
import { getStack, makeCondition } from "../../../src/core/battle/index.ts";
import { roundLimitInfo, stackInfo } from "../../../src/ui/battle/info.ts";
import { at, battle, patch, unit } from "./helpers.ts";

describe("stackInfo", () => {
  it("shows standing modifiers: hero, War Drums, Venom, Defend", () => {
    let s = battle(
      [unit("raptor", 7, at(3, 5)), unit("shaman", 2, at(4, 5))],
      [unit("orc-brute", 19, at(10, 5))],
    );
    s = patch(s, "a0", {
      defending: true,
      conditions: [
        makeCondition({ kind: "venomed", size: 3, clock: 2 }, 900, "d0"),
      ],
    });
    const info = stackInfo(s, getStack(s, "a0"));
    expect(info.title).toBe("Raptors");
    expect(info.stats[0]).toEqual({
      label: "Attack",
      value: "12",
      note: "8 base, +2 hero, +2 War Drums",
    });
    // 5 + 2 hero - 3 venom = 4, defending: round_half_up(4 x 1.3) = 5.
    expect(info.stats[1]).toEqual({
      label: "Defense",
      value: "5",
      note: "5 base, +2 hero, −3 Venomed = 4, ×1.3 defending",
    });
    expect(info.ability?.name).toBe("Pack Hunter");
    expect(info.statuses).toEqual([
      "Venomed (Bloom bane, size 3, 2 rounds left): -3 Defense (never below 0) for 2 rounds.",
      "Defending: +30% Defense until its next turn",
      "Can retaliate this round",
    ]);
  });

  it("shows plain stats and shots for shooters", () => {
    const s = battle(
      [unit("caveman", 5, at(0, 5))],
      [unit("bomb-chucker", 8, at(14, 5))],
      null,
    );
    const info = stackInfo(s, getStack(s, "d0"));
    expect(info.stats.map((x) => [x.label, x.value, x.note])).toEqual([
      ["Attack", "6", ""],
      ["Defense", "3", ""],
      ["Damage", "3", "per creature"],
      ["Health", "12/12", "top creature"],
      ["Speed", "4", ""],
      ["Shots", "8/8", "half damage beyond 8 hexes"],
    ]);
    // The Bomb Chucker is the Horde's since v0.2 (FACTION_GOBLINS 5).
    expect(info.ability?.name).toBe("Splash Bomb");
  });
});

describe("roundLimitInfo", () => {
  it("shows the round and, in plain words, who wins at the limit", () => {
    // 6 Men-at-Arms (FV 211) against 5 Orc Brutes (FV 227).
    const s = battle(
      [unit("man-at-arms", 6, at(3, 5))],
      [unit("orc-brute", 5, at(10, 5))],
    );
    const info = roundLimitInfo(s, "attacker");
    expect(info.label).toBe("Round 1 / 15");
    expect(info.title).toBe("Round 1 of 15");
    expect(info.left).toBe("15 rounds left");
    expect(info.value).toEqual({ attacker: 6 * 211, defender: 5 * 227 });
    expect(info.winner).toBe("attacker");
    expect(info.verdict).toBe("If the battle ends now, you win.");
    expect(info.score).toBe("Fight value left: you 1266, the enemy 1135.");
    const theirs = roundLimitInfo(s, "defender");
    expect(theirs.verdict).toBe("If the battle ends now, the enemy wins.");
    expect(theirs.score).toBe("Fight value left: you 1135, the enemy 1266.");
    expect(info.rule).toContain("end of round 15");
    // A wounded top creature counts its HP left: 4 x 26 + 10 = 114 HP of
    // 26-HP Men-at-Arms is floor(211 x 114 / 26) = 925. The last round says so.
    const hurt = patch({ ...s, round: 15 }, "a0", { count: 5, topHp: 10 });
    const last = roundLimitInfo(hurt, null);
    expect(last.label).toBe("Round 15 / 15");
    expect(last.left).toBe("Last round");
    expect(last.value.attacker).toBe(925);
    expect(last.winner).toBe("defender");
    expect(last.verdict).toBe("If the battle ends now, the defender wins.");
    expect(last.score).toBe("Fight value left: attacker 925, defender 1135.");
  });

  it("warns in the last three rounds who wins if time runs out, and by how much", () => {
    // 6 x 211 = 1266 against 5 x 227 = 1135.
    const s = battle(
      [unit("man-at-arms", 6, at(3, 5))],
      [unit("orc-brute", 5, at(10, 5))],
    );
    const at13 = { ...s, round: 13 };
    expect(roundLimitInfo({ ...s, round: 12 }, "attacker").warning).toBeNull();
    for (const round of [13, 14, 15])
      expect(roundLimitInfo({ ...s, round }, "attacker").warning).toBe(
        "If time runs out, you win by 131 fight value.",
      );
    expect(roundLimitInfo(at13, "defender").warning).toBe(
      "If time runs out, the enemy wins by 131 fight value.",
    );
    expect(roundLimitInfo(at13, null).warning).toBe(
      "If time runs out, the attacker wins by 131 fight value.",
    );
    // A shorter limit moves the three rounds with it.
    const short = { ...s, roundLimit: 6 };
    expect(roundLimitInfo({ ...short, round: 3 }, null).warning).toBeNull();
    expect(roundLimitInfo({ ...short, round: 4 }, null).warning).not.toBeNull();
    // Even: the defender takes the tie.
    const even = battle(
      [unit("orc-brute", 5, at(3, 5))],
      [unit("orc-brute", 5, at(10, 5))],
    );
    expect(roundLimitInfo({ ...even, round: 15 }, "attacker").warning).toBe(
      "If time runs out, the enemy wins the tie.",
    );
  });
});
