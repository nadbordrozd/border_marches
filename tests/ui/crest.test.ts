// A town's crest (bead border_marches-bzc.321.11): the owner's colour and
// the faction's emblem, the same in every list. A Realm town of Red is red.
import { describe, expect, it } from "vitest";
import { newGame } from "../../src/core/game/index.ts";
import type { GameState } from "../../src/core/game/index.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { FACTIONS } from "../../src/data/factions.ts";
import { PLAYER_COLOURS } from "../../src/data/players.ts";
import { EMBLEM, townCrest } from "../../src/ui/crest.ts";
import { endTurnRows } from "../../src/ui/dialog-kinds.ts";
import { kingdomModel } from "../../src/ui/kingdom-model.ts";
import { townRowView } from "../../src/ui/kingdom.ts";
import { townRow } from "../../src/ui/side-panel.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();

const node = (n: unknown): FakeElement => n as FakeElement;

function game(): GameState {
  return newGame(generateMap(7, { size: "S", players: 2 }), {
    players: [
      { kind: "human", faction: "humans" },
      { kind: "ai", faction: "undead" },
    ],
  });
}

describe("a town's crest", () => {
  it("has an emblem for every faction, each its own", () => {
    const heads = FACTIONS.map((f) => EMBLEM[f.id]);
    expect(heads.every((h) => h !== undefined)).toBe(true);
    expect(new Set(heads).size).toBe(FACTIONS.length);
  });

  it("follows the owner, not the faction", () => {
    for (const [owner, c] of PLAYER_COLOURS.entries()) {
      const crest = node(townCrest({ faction: "humans", owner }));
      expect(crest.style["--crest"]).toBe(c.hex);
    }
    const free = node(townCrest({ faction: "neutral", owner: null }));
    expect(PLAYER_COLOURS.map((c) => c.hex)).not.toContain(
      free.style["--crest"],
    );
  });

  it("is red for Red's Realm town in every list", () => {
    const s = game();
    const town = Object.values(s.towns).find((t) => t.owner === 0)!;
    expect(town.faction).toBe("humans");
    const red = PLAYER_COLOURS[0]!.hex;
    expect(townRow(s, town.id, false)!.colour).toBe(red);
    const row = kingdomModel(s, 0).towns[0]!;
    const view = node(townRowView(row, () => {}));
    expect(view.one("gm-crest")?.style["--crest"]).toBe(red);
    const warned = endTurnRows(s, [
      { kind: "can-build", id: town.id, text: "can build" },
    ])[0]!;
    expect(warned.crest).toMatchObject({ faction: "humans", owner: 0 });
    // Taken by Blue it is blue, and still a Realm town.
    town.owner = 1;
    expect(townRow(s, town.id, false)!.colour).toBe(PLAYER_COLOURS[1]!.hex);
  });
});
