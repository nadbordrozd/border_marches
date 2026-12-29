/**
 * The magic wheel (bead border_marches-bzc.100): its model is read from the
 * game's data, so these check that it says what the rules say. The dialog
 * itself is checked by the screen tour (tests/ui/screens-check.mjs,
 * "wheel-*").
 */

import { describe, expect, it } from "vitest";
import {
  SCHOOLS,
  alliedSchools,
  opposedSchools,
  schoolRelation,
} from "../../src/core/battle/index.ts";
import type { School } from "../../src/core/battle/index.ts";
import { FACTION_SCHOOL_WEIGHTS } from "../../src/core/magic/guild.ts";
import { FACTIONS, playableFactions } from "../../src/data/factions.ts";
import { keyword } from "../../src/data/keywords.ts";
import { SCHOOL_NAMES } from "../../src/data/effects.ts";
import {
  leaningAngle,
  magicWheelModel,
  rankWords,
} from "../../src/ui/magic-wheel-model.ts";
import {
  STAGE_W,
  factionPoint,
  fcardSide,
  polar,
} from "../../src/ui/magic-wheel.ts";

const model = magicWheelModel();

/** Smallest distance between two angles in degrees. */
function apart(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

describe("magic wheel model: schools and links", () => {
  it("has the five schools in wheel order, 72 degrees apart", () => {
    expect(model.schools.map((s) => s.id)).toEqual([...SCHOOLS]);
    expect(model.schools.map((s) => s.angle)).toEqual([0, 72, 144, 216, 288]);
  });

  it("gives each school the rule's allied and opposed pairs", () => {
    for (const s of model.schools) {
      expect([...s.allied].sort()).toEqual(alliedSchools(s.id).sort());
      expect([...s.opposed].sort()).toEqual(opposedSchools(s.id).sort());
    }
  });

  it("has every pair once: five allied, five opposed, symmetric", () => {
    const allied = model.links.filter((l) => l.kind === "allied");
    const opposed = model.links.filter((l) => l.kind === "opposed");
    expect(allied).toHaveLength(5);
    expect(opposed).toHaveLength(5);
    const keys = model.links.map((l) => [l.a, l.b].sort().join("-"));
    expect(new Set(keys).size).toBe(10);
    for (const l of model.links) {
      expect(schoolRelation(l.a, l.b)).toBe(l.kind);
      expect(schoolRelation(l.b, l.a)).toBe(l.kind);
    }
    // Allied are neighbours (one step), opposed are across (two steps).
    for (const l of model.links) {
      const d = Math.abs(SCHOOLS.indexOf(l.a) - SCHOOLS.indexOf(l.b));
      expect(Math.min(d, 5 - d)).toBe(l.kind === "allied" ? 1 : 2);
    }
  });

  it("takes each theme from the glossary, whose relation sentence matches the rule", () => {
    for (const s of model.schools) {
      expect(s.theme.length).toBeGreaterThan(10);
      expect(s.theme).not.toMatch(/Allied|opposed/);
      const text = keyword(`school-${s.id}`).text;
      const names = (list: readonly School[]): string =>
        list.map((x) => SCHOOL_NAMES[x]).join(" and ");
      expect(text).toContain(
        `Allied with ${names(s.allied)}; opposed to ${names(s.opposed)}.`,
      );
    }
  });

  it("says what each rank gives (RULES_V2 2.2)", () => {
    expect(model.ranks.map(rankWords)).toEqual([
      "learns tiers 1-2",
      "learns tiers 1-4, +2 Power",
      "learns tiers 1-5, +4 Power",
    ]);
    expect(model.schools.map((s) => s.skill)).toEqual(
      expect.arrayContaining(["Greencraft", "Stormcalling", "Quietus"]),
    );
  });

  it("explains allied and opposed in play: Echo, Fuel, the Glove", () => {
    expect(model.echo).toMatch(/allied/);
    expect(model.fuel).toMatch(/opposed/);
    const names = model.opposedArtifacts.map((a) => a.name);
    // Bead bzc.245: the assembled Glove takes any other school now; its
    // three pieces still pay for opposed ones.
    expect(names).toContain("The Glove's Thumb");
    expect(names.length).toBeGreaterThanOrEqual(3);
  });
});

describe("magic wheel model: factions", () => {
  it("lists every magical faction with the schools its guild teaches", () => {
    const magical = model.factions.filter((f) => f.magical);
    expect(magical.map((f) => f.id).sort()).toEqual(
      Object.keys(FACTION_SCHOOL_WEIGHTS).sort(),
    );
    for (const f of magical) {
      const w = FACTION_SCHOOL_WEIGHTS[f.id]?.weights;
      expect(f.weights).toEqual(w);
      expect(f.schools.length).toBeGreaterThanOrEqual(2);
      for (const s of SCHOOLS)
        expect(f.schools.includes(s)).toBe((w?.[s] ?? 0) > 0);
      // Heaviest first.
      const ws = f.schools.map((s) => f.weights[s]);
      expect(ws).toEqual([...ws].sort((a, b) => b - a));
      expect(f.guildCap).toBe(FACTION_SCHOOL_WEIGHTS[f.id]?.cap);
      expect(f.angle).not.toBeNull();
      expect(f.hero.leaning).toBe("magic");
    }
    // Every playable faction is on the wheel and magical.
    for (const p of playableFactions())
      expect(magical.map((f) => f.id)).toContain(p.id);
  });

  it("sits each faction nearest its heaviest school", () => {
    for (const f of model.factions.filter((x) => x.magical)) {
      const top = f.schools[0] as School;
      const near = [...model.schools].sort(
        (a, b) =>
          apart(a.angle, f.angle as number) - apart(b.angle, f.angle as number),
      );
      expect(near.slice(0, 2).map((s) => s.id)).toContain(top);
    }
    expect(
      leaningAngle({ bloom: 0, accord: 0, clock: 0, hush: 0, storm: 0 }),
    ).toBeNull();
    expect(
      leaningAngle({ bloom: 0, accord: 0, clock: 4, hush: 0, storm: 0 }),
    ).toBeCloseTo(144);
    // The Candy Kingdom between Accord and Clock, halfway from the Realm to
    // the Restless (FACTION_CANDY 2; playable since bzc.117).
    const at = (id: string): number =>
      model.factions.find((f) => f.id === id)?.angle ?? NaN;
    expect(at("candy")).toBeCloseTo(126, 0);
    expect(at("humans")).toBeCloseTo(54, 0);
    expect(at("undead")).toBeCloseTo(198, 0);
    expect(model.factions.find((f) => f.id === "candy")?.playable).toBe(true);
    // The Deepforge between Hush and Storm, 49.6 degrees from the Restless
    // and 58.4 from the Horde (FACTION_DWARVES 2; playable since bzc.135).
    expect(at("dwarves")).toBeCloseTo(247.6, 0);
    expect(at("goblins")).toBeCloseTo(306, 0);
    expect(model.factions.find((f) => f.id === "dwarves")?.playable).toBe(true);
    // Its card goes under its portrait: left of it the stage's edge would
    // cut it; the others keep their sides.
    const side = (id: string): string => fcardSide(polar(at(id), 280).x);
    expect(side("dwarves")).toBe("below");
    expect(side("goblins")).toBe("left");
    expect(side("undead")).toBe("left");
    expect(side("humans")).toBe("right");
    expect(side("candy")).toBe("right");
  });

  it("puts the Lost World near Bloom at the top, playable (bzc.217)", () => {
    // FACTION_LOST_WORLD 2 (bead bzc.212): Bloom 4, Accord 3, Storm 2,
    // Hush 1, Clock 0 sit at 4.4 degrees; the Big Rock's guild has five
    // levels (bead bzc.303; four before). Playable since the integration bead (bzc.217).
    const lost = model.factions.find((f) => f.id === "lost-world");
    expect(lost).toBeDefined();
    expect(lost?.magical).toBe(true);
    expect(lost?.angle).toBeCloseTo(4.4, 1);
    expect(lost?.guildCap).toBe(5);
    expect(lost?.schools[0]).toBe("bloom");
    expect(lost?.playable).toBe(true);
    // No faction stands apart without magic any more.
    expect(model.factions.filter((f) => !f.magical)).toHaveLength(0);
    expect(model.factions.every((f) => f.playable)).toBe(true);
  });

  it("keeps the Lost World's portrait and card on the stage, clear of the Realm's and the Horde's", () => {
    // The stage's top edge would cut a portrait at 4.4 degrees (its centre
    // 12.8 px from the top): it comes down to 40 px, and its card sits
    // right of it with its top on the portrait's (magic-wheel.css: cards
    // 124 x about 82 px, 8 px from a 64 px portrait).
    const at = (id: string): number =>
      model.factions.find((f) => f.id === id)?.angle ?? NaN;
    const lost = factionPoint(at("lost-world"));
    expect(polar(at("lost-world"), 280).y).toBeLessThan(32);
    expect(lost.y).toBe(40);
    expect(lost.x).toBeCloseTo(polar(at("lost-world"), 280).x, 6);
    expect(fcardSide(lost.x, lost.y)).toBe("top");
    // Every other faction keeps its place and its side.
    for (const id of ["humans", "undead", "goblins", "candy", "dwarves"])
      expect(factionPoint(at(id))).toEqual(polar(at(id), 280));
    expect(fcardSide(factionPoint(at("humans")).x, 127)).toBe("right");
    type Box = { l: number; t: number; r: number; b: number };
    const card = (id: string): Box => {
      const p = factionPoint(at(id));
      const side = fcardSide(p.x, p.y);
      const top = side === "top" ? p.y - 32 : p.y - 41;
      const left = side === "left" ? p.x - 40 - 124 : p.x + 40;
      return { l: left, t: top, r: left + 124, b: top + 82 };
    };
    const portrait = (id: string): Box => {
      const p = factionPoint(at(id));
      return { l: p.x - 32, t: p.y - 32, r: p.x + 32, b: p.y + 32 };
    };
    const meets = (a: Box, b: Box): boolean =>
      a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const lw = card("lost-world");
    expect(lw.t).toBeGreaterThanOrEqual(0);
    expect(portrait("lost-world").t).toBeGreaterThanOrEqual(0);
    expect(lw.r).toBeLessThanOrEqual(STAGE_W);
    for (const id of ["humans", "goblins"]) {
      expect(meets(lw, card(id)), id).toBe(false);
      expect(meets(lw, portrait(id)), id).toBe(false);
      expect(meets(portrait("lost-world"), card(id)), id).toBe(false);
    }
  });

  it("lists, for each school, the factions that lean on it", () => {
    for (const s of model.schools) {
      for (const f of model.factions)
        expect(s.leaners.some((l) => l.faction === f.id)).toBe(
          f.weights[s.id] > 0,
        );
    }
    // Nobody's guild skips every faction's school: each is taught somewhere.
    for (const s of model.schools) expect(s.leaners.length).toBeGreaterThan(0);
  });

  it("keeps the faction registry's leanings equal to the guild's", () => {
    for (const f of FACTIONS) {
      if (f.schools === undefined) continue;
      expect(f.schools).toEqual(FACTION_SCHOOL_WEIGHTS[f.id]?.weights);
      expect(f.guildCap).toBe(FACTION_SCHOOL_WEIGHTS[f.id]?.cap);
    }
  });
});
