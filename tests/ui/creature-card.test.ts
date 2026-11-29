// A creature card's lines (CREATURES_V3 8): ability, faction trait, then the
// Drill, greyed with its building's name until built.
import { afterEach, describe, expect, it } from "vitest";
import { creatureCardLines, setViewerDrills } from "../../src/ui/info-tips.ts";

const summary = (lines: ReturnType<typeof creatureCardLines>) =>
  lines.map((l) => [l.name, l.greyed === true]);

describe("creatureCardLines", () => {
  afterEach(() => setViewerDrills(null));

  it("lists the ability, the trait, then the greyed Drill", () => {
    expect(summary(creatureCardLines("longbowman"))).toEqual([
      ["Covering Fire", false],
      ["Shield Wall", false],
      ["Double Shot (Butts, not built)", true],
    ]);
  });

  it("shows a built Drill plainly, from the caller or the viewer", () => {
    const built = [
      ["Covering Fire", false],
      ["Shield Wall", false],
      ["Double Shot (Butts)", false],
    ];
    const flags = ["longbowman:double-shot"];
    expect(summary(creatureCardLines("longbowman", flags))).toEqual(built);
    setViewerDrills(() => flags);
    expect(summary(creatureCardLines("longbowman"))).toEqual(built);
    // An enemy's card names no Drills of its own.
    expect(creatureCardLines("longbowman", []).at(-1)?.greyed).toBe(true);
  });

  it("has no Drill line for a creature without one", () => {
    expect(summary(creatureCardLines("squire"))).toEqual([
      ["Shield Bearer", false],
      ["Shield Wall", false],
    ]);
  });
});
