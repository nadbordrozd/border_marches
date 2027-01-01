/**
 * The Help page (bead border_marches-bzc.321.37): the first evening in six
 * short steps, in words that are true of the game.
 */
import { describe, expect, it } from "vitest";
import { FACTIONS, townTree } from "../../src/data/factions.ts";
import { helpSteps } from "../../src/ui/help.ts";

describe("the first evening", () => {
  const steps = helpSteps();

  it("goes from the town to the end of the turn in six steps", () => {
    expect(steps.map((s) => s.id)).toEqual([
      "build",
      "recruit",
      "lead",
      "mine",
      "guard",
      "turn",
    ]);
  });

  it("says each in a line or two: 100 letters at most", () => {
    for (const s of steps) expect(s.text.length, s.id).toBeLessThanOrEqual(100);
  });

  it("names the Town Hall as every town does, and its gold", () => {
    expect(steps[0]?.text).toContain("Town Hall first: twice the gold");
    for (const faction of FACTIONS.map((f) => f.id)) {
      const hall = townTree(faction)?.buildings["town-hall"];
      expect(hall?.name, faction).toBe("Town Hall");
      expect(hall?.effect).toMatch(/1000 gold per day/);
    }
  });

  it("taps where a finger plays, points where a mouse does", () => {
    const guard = (touch: boolean) =>
      helpSteps(touch).find((s) => s.id === "guard")?.text;
    expect(guard(false)).toMatch(/^Point at a guard/);
    expect(guard(true)).toMatch(/^Tap a guard/);
  });
});
