/**
 * Dwelling prices at Heroes scale (bead bzc.243, BALANCE.md section 14):
 * in every faction a dwelling costs more gold than the tier below it, and
 * the tier 6 dwelling costs at least the floor that keeps it out of the
 * first three weeks.
 */
import { describe, expect, it } from "vitest";
import { getCreature } from "../../src/data/creatures.ts";
import { playableFactions, townTree } from "../../src/data/factions.ts";
import type { BuildingDef } from "../../src/data/types.ts";

/**
 * Floors of the tier 6 dwelling (BALANCE.md 14). With a City Hall, a gold
 * mine and the weekly pickups a player banks about 14,500 gold a week
 * after recruiting tiers 1-5; 20,000 is more than that on top of the
 * 11,000-12,000 tier 5, so the two never fit in one week and a player who
 * recruits every week cannot have the tier 6 before week 4. 12 essence is
 * more than one spring and the weekly crystals give in a week (10).
 */
const T6_GOLD_FLOOR = 20000;
const T6_ESSENCE_FLOOR = 12;

function dwellingsByTier(faction: string): BuildingDef[] {
  const tree = townTree(faction as never);
  if (tree === undefined) throw new Error(`no tree for ${faction}`);
  const out: BuildingDef[] = [];
  for (const id of tree.order) {
    const def = tree.buildings[id] as BuildingDef;
    if (def.dwelling === undefined) continue;
    out[getCreature(def.dwelling).tier - 1] = def;
  }
  return out;
}

describe("dwelling prices (bead bzc.243)", () => {
  const factions = playableFactions().map((f) => f.id);

  it("covers the six factions, one dwelling per tier", () => {
    expect(factions).toHaveLength(6);
    for (const f of factions) {
      const tiers = dwellingsByTier(f);
      expect(tiers, f).toHaveLength(6);
      expect(tiers.every((d) => d !== undefined)).toBe(true);
    }
  });

  it("every tier's dwelling costs strictly more gold than the tier below", () => {
    for (const f of factions) {
      const gold = dwellingsByTier(f).map((d) => d.cost.gold ?? 0);
      for (let t = 1; t < gold.length; t++)
        expect(gold[t], `${f} tier ${t + 1}`).toBeGreaterThan(gold[t - 1]!);
    }
  });

  it("the tier 6 dwelling costs at least the floor in gold and essence", () => {
    for (const f of factions) {
      const top = dwellingsByTier(f)[5]!;
      expect(top.cost.gold ?? 0, f).toBeGreaterThanOrEqual(T6_GOLD_FLOOR);
      expect(top.cost.essence ?? 0, f).toBeGreaterThanOrEqual(T6_ESSENCE_FLOOR);
    }
  });

  it("the tier 6 dwelling costs at least twice the tier 5, the tier 5 twice the tier 4", () => {
    for (const f of factions) {
      const gold = dwellingsByTier(f).map((d) => d.cost.gold ?? 0);
      expect(gold[5], f).toBeGreaterThanOrEqual(2 * gold[4]!);
      expect(gold[4], f).toBeGreaterThanOrEqual(2 * gold[3]!);
    }
  });
});
