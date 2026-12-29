// Read the Seal's window (bead border_marches-bzc.306): what an enemy hero
// carries and what a sealed box or mystery bag holds, by name with numbers,
// never an id or raw data.
import { describe, expect, it } from "vitest";
import type { GameState } from "../../src/core/game/index.ts";
import { cloneState } from "../../src/core/game/state.ts";
import { mysteryArtifactOf } from "../../src/core/map/mystery.ts";
import type { MapObject } from "../../src/core/map/types.ts";
import { findArtifact } from "../../src/data/artifacts.ts";
import { sealReading } from "../../src/ui/seal-reading.ts";
import { adventureAims } from "../../src/ui/adventure-targets.ts";
import { field, gameOn } from "../core/game/helpers.ts";

function box(id: string, x: number, data: Record<string, unknown>): MapObject {
  return {
    id,
    kind: "site",
    x,
    y: 1,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data,
  };
}

function game(objects: MapObject[]): GameState {
  const s = cloneState(gameOn(field(12, 3), objects, 0, 1));
  s.players[0]!.explored.fill(true);
  return s;
}

const read = (s: GameState, what: { foeId?: string; objectId?: string }) =>
  sealReading(s, { type: "seal-read", heroId: "hero-0", ...what })!;

describe("Read the Seal's window", () => {
  it("lists an enemy hero's spells, scrolls and artifacts, with its mana", () => {
    const s = game([]);
    const foe = { ...cloneState(s).heroes[0]!, id: "foe", name: "Mirra" };
    foe.owner = 1;
    foe.level = 7;
    foe.mana = 12;
    foe.pages = ["jolt", "treacle"];
    foe.scrolls = ["lullaby"];
    foe.worn = foe.worn.map(() => null);
    foe.backpack = ["lucky-penny"];
    s.heroes.push(foe);
    const r = read(s, { foeId: "foe" });
    expect(r.title).toBe("What Mirra carries");
    expect(r.sentence).toMatch(
      /^A level 7 [A-Z][\w' -]+ with 12 of \d+ mana\.$/,
    );
    expect(r.groups.map((g) => [g.label, g.icons.map((i) => i.id)])).toEqual([
      ["Spells", ["jolt", "treacle"]],
      ["Scrolls", ["lullaby"]],
      ["Backpack", ["lucky-penny"]],
    ]);
    expect(r.none).toBe("No artifact worn.");
  });

  it("says what a Sealed Box holds, and what jumps out of it", () => {
    const s = game([
      box("gold", 3, { type: "sealed-box", prize: { gold: 2400 } }),
      box("trap", 5, {
        type: "sealed-box",
        prize: { gold: 5000, artifacts: ["lucky-penny"] },
        guard: [{ creature: "goblin", count: 12 }],
      }),
    ]);
    expect(read(s, { objectId: "gold" })).toEqual({
      title: "Inside the Sealed Box",
      sentence: "2400 gold.",
      groups: [],
      none: null,
    });
    const trap = read(s, { objectId: "trap" });
    expect(trap.sentence).toBe(
      "A trap: 12 Goblins jump out. Beat them for 5000 gold, Lucky Penny.",
    );
    expect(trap.groups[0]!.icons).toEqual([
      { kind: "artifact", id: "lucky-penny" },
    ]);
  });

  it("names the artifact of a Mystery Bag", () => {
    const bag = box("bag", 3, { type: "mystery-bag", grade: "trinket" });
    const s = game([bag]);
    const id = mysteryArtifactOf(s.map, bag);
    const r = read(s, { objectId: "bag" });
    expect(r.sentence).toBe(`${findArtifact(id)!.name}.`);
    expect(r.groups[0]!.icons).toEqual([{ kind: "artifact", id }]);
  });

  it("the spell's targets on the map carry names, not ids", () => {
    const s = game([box("site-41", 3, { type: "sealed-box" })]);
    const h = s.heroes[0]!;
    h.pages = ["read-the-seal"];
    h.mana = 10;
    expect(
      adventureAims(s, h, "read-the-seal", false)!.map((a) => a.label),
    ).toEqual(["Sealed Box"]);
  });
});
