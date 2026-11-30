/**
 * Artifact tiers (bead bzc.202, CONTENT_ARTIFACTS section 9): every
 * artifact has a tier, and the ranking is monotone in power: every
 * artifact of a tier is stronger than every artifact of the tiers below.
 */
import { describe, expect, it } from "vitest";
import {
  ARTIFACT_LIST,
  ARTIFACT_TIER,
  ARTIFACT_TIERS,
  TIER_NAMES,
  artifactPower,
  artifactTier,
  statPoints,
} from "../../src/data/artifacts.ts";
import {
  PRIZE_GUARD_CLASSES,
  TIER_GUARD_CLASS,
  tierGuardClass,
} from "../../src/data/guardClasses.ts";

describe("artifact tiers (bzc.202)", () => {
  it("names every artifact once, and nothing else", () => {
    const ids = ARTIFACT_LIST.map((a) => a.id).sort();
    expect(Object.keys(ARTIFACT_TIER).sort()).toEqual(ids);
    for (const a of ARTIFACT_LIST)
      expect(ARTIFACT_TIERS, a.id).toContain(artifactTier(a.id));
    expect(Object.keys(TIER_NAMES)).toHaveLength(4);
  });

  it("ranks by power: a higher tier is always stronger", () => {
    const byTier = ARTIFACT_TIERS.map((t) =>
      ARTIFACT_LIST.filter((a) => artifactTier(a.id) === t).map((a) =>
        artifactPower(a),
      ),
    );
    for (let t = 1; t < byTier.length; t++) {
      const below = Math.max(...(byTier[t - 1] ?? []));
      const here = Math.min(...(byTier[t] ?? []));
      expect(
        here,
        `tier ${t + 1} weakest vs tier ${t} strongest`,
      ).toBeGreaterThan(below);
    }
    // The bands of the design (CONTENT_ARTIFACTS 9).
    for (const a of ARTIFACT_LIST) {
      const p = artifactPower(a);
      const band = p <= 1.5 ? 1 : p < 4 ? 2 : p < 6 ? 3 : 4;
      expect(artifactTier(a.id), `${a.id} power ${p}`).toBe(band);
    }
  });

  it("a stat-only artifact's value is its stat total", () => {
    // So the values the rest of the ranking reads are on the same scale.
    let counted = 0;
    for (const a of ARTIFACT_LIST) {
      const s = statPoints(a);
      if (s === undefined) continue;
      counted++;
      expect(a.value, a.id).toBe(Math.round(s * 1000));
    }
    expect(counted).toBeGreaterThanOrEqual(30);
  });

  it("each tier asks for a guard at least as strong as the one below", () => {
    const rank = (t: (typeof ARTIFACT_TIERS)[number]): number => {
      const need = TIER_GUARD_CLASS[t];
      if (need === "free") return -2;
      if (need === "guard") return -1;
      return PRIZE_GUARD_CLASSES.findIndex((c) => c.id === need);
    };
    for (let t = 1; t < ARTIFACT_TIERS.length; t++) {
      const lo = ARTIFACT_TIERS[t - 1]!;
      const hi = ARTIFACT_TIERS[t]!;
      expect(rank(hi)).toBeGreaterThan(rank(lo));
    }
    expect(TIER_GUARD_CLASS[1]).toBe("free");
    // The top tier only under the strongest prize class.
    expect(tierGuardClass(4)).toBe(PRIZE_GUARD_CLASSES.at(-1));
  });
});
