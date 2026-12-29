/**
 * The six wonders of the adventure map (bead bzc.307): the Town Bell, Money
 * Tree in a Pot, the Wagon Wheel, the Teapot, the Recruiting Poster and the
 * Opera Glasses, with what the player is shown of each.
 */
import { describe, expect, it } from "vitest";
import {
  bellTown,
  cloneState,
  dailyIncome,
  posterGrowth,
  readsHeroes,
  ringBell,
  playerGrowthPercent,
  regeneratedMana,
  maxMana,
  heroStats,
  type GameState,
} from "../../../src/core/game/index.ts";
import { sightRadius } from "../../../src/core/game/effects.ts";
import { growTown } from "../../../src/core/game/turn.ts";
import { WORN_SLOTS, wornDef } from "../../../src/data/artifacts.ts";
import { heroCard } from "../../../src/ui/map-card.ts";
import { dwellingStrip } from "../../../src/ui/town-dwellings.ts";
import { errorOf, field, gameOn, ok, town } from "./helpers.ts";

function worn(id: string, s0 = world()): GameState {
  const s = cloneState(s0);
  s.heroes[0]!.worn[WORN_SLOTS.indexOf(wornDef(id)!.slot)] = id;
  return s;
}

/** A hero at (1, 1); its towns at (9, 1) and (20, 1), another's at (3, 1). */
function world(): GameState {
  return gameOn(
    field(24, 3),
    [town("near", 9, 1, 0), town("far", 20, 1, 0), town("theirs", 3, 1, null)],
    1,
    1,
  );
}

describe("the Town Bell", () => {
  it("brings the hero to its nearest town for the rest of its movement", () => {
    const s = worn("the-town-bell");
    const h = s.heroes[0]!;
    expect(bellTown(s, h)).toMatchObject({ town: { id: "near" } });
    const r = ok(ringBell(s, h.id));
    expect(r.state.heroes[0]).toMatchObject({ x: 9, y: 1, mp: 0 });
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: "teleported", via: "town-bell" }),
    );
    // The land round the town is seen.
    expect(r.state.players[0]!.explored[1 * 24 + 11]).toBe(true);
  });

  it("rings once a day, and only when there is somewhere to go", () => {
    const s = worn("the-town-bell");
    const h = s.heroes[0]!;
    const rung = ok(ringBell(s, h.id)).state;
    const again = rung.heroes[0]!;
    again.x = 1;
    again.mp = 500;
    expect(bellTown(rung, again)).toEqual({
      reason: "The bell has been rung today.",
    });
    rung.day++;
    expect(bellTown(rung, again)).toHaveProperty("town");
    again.x = 9;
    expect(bellTown(rung, again)).toEqual({
      reason: "The hero is in your town already.",
    });
    again.x = 1;
    again.mp = 0;
    expect(errorOf(ringBell(rung, again.id))).toBe("no-bell");
    expect(errorOf(ringBell(world(), "hero-0"))).toBe("no-bell");
  });

  it("passes a town whose gate another hero holds", () => {
    const s = worn("the-town-bell");
    s.heroes.push({ ...structuredClone(s.heroes[0]!), id: "x", x: 9, y: 1 });
    expect(bellTown(s, s.heroes[0]!)).toMatchObject({ town: { id: "far" } });
  });
});

describe("income, mana and growth", () => {
  it("the Money Tree and the Wagon Wheel pay every day", () => {
    const plain = dailyIncome(world(), 0);
    const tree = dailyIncome(worn("money-tree-in-a-pot"), 0);
    expect(tree.gold - plain.gold).toBe(500);
    const s = worn("quartermasters-wagon-wheel");
    const days = [2, 3].map((day) => {
      s.day = day;
      const got = dailyIncome(s, 0);
      return [
        got.wood - plain.wood,
        got.ore - plain.ore,
        got.essence - plain.essence,
      ];
    });
    expect(days).toEqual([
      [1, 1, 1],
      [1, 1, 0],
    ]);
  });

  it("the Teapot fills the mana every day and never lowers it", () => {
    const s = worn("bottomless-teapot");
    const h = s.heroes[0]!;
    h.mana = 0;
    expect(regeneratedMana(h)).toBe(maxMana(h));
    h.mana = maxMana(h) + 7;
    expect(regeneratedMana(h)).toBe(maxMana(h) + 7);
  });

  it("the Poster adds a tenth to every dwelling's week, at least 1", () => {
    expect([1, 9, 20, 34].map((n) => posterGrowth(n, 10))).toEqual([
      1, 1, 2, 3,
    ]);
    expect(posterGrowth(0, 10)).toBe(0);
    const s = worn("recruiting-poster");
    expect(playerGrowthPercent(s, 0)).toBe(10);
    expect(playerGrowthPercent(world(), 0)).toBe(0);
    const t = s.towns["near"]!;
    const first = dwellingStrip(t).find((d) => d.built)!;
    const plain = structuredClone(t);
    const before = t.dwellings[first.creature]!.available;
    growTown(plain);
    growTown(t, 10);
    const more =
      t.dwellings[first.creature]!.available -
      plain.dwellings[first.creature]!.available;
    expect(plain.dwellings[first.creature]!.available).toBeGreaterThan(before);
    expect(more).toBeGreaterThanOrEqual(1);
    // The recruit card says so.
    expect(
      dwellingStrip(t, 10).find((d) => d.creature === first.creature)!.poster,
    ).toBe(more);
  });
});

describe("the Opera Glasses", () => {
  it("see 5 cells farther and read the enemy heroes in sight", () => {
    const s = worn("opera-glasses");
    const h = s.heroes[0]!;
    expect(sightRadius(h, false)).toBe(
      sightRadius(world().heroes[0]!, false) + 5,
    );
    expect(readsHeroes(h)).toBe(true);
    const foe = {
      ...structuredClone(h),
      id: "foe",
      owner: 1,
      x: 6,
      y: 1,
      mana: 3,
    };
    foe.worn = foe.worn.map(() => null);
    foe.worn[4] = "tin-sabre";
    s.heroes.push(foe);
    const text = (state: GameState): string =>
      heroCard(state, state.heroes.at(-1)!, 0)
        .lines.map((l) =>
          l.kind === "text" ? `${l.lead ?? ""} ${l.text}` : "",
        )
        .join("\n");
    const st = heroStats(foe);
    expect(text(s)).toContain(`Attack ${st.attack}, Defense ${st.defense}`);
    expect(text(s)).toContain("Mana 3 /");
    expect(text(s)).toContain("Tin Sabre");
    // Out of sight, or without the glasses: nothing.
    const away = cloneState(s);
    away.heroes.at(-1)!.x = 22;
    expect(text(away)).not.toContain("Mana");
    const bare = cloneState(s);
    bare.heroes[0]!.worn = bare.heroes[0]!.worn.map(() => null);
    expect(text(bare)).not.toContain("Mana");
  });
});
