/**
 * The Lost World's rebuild on old saves (FACTION_LOST_WORLD 8 and 9, bead
 * bzc.212): MVP towns' Palisade becomes the Log Palisade (Fort 1) and the
 * Stockade is dropped; the eight retired stand-in heroes leave the pool and
 * the taverns, and one on the map becomes a free Lost World named hero.
 */
import { describe, expect, it } from "vitest";
import { migrateLostWorld, newGame } from "../../../src/core/game/index.ts";
import { returnToPool } from "../../../src/core/game/players.ts";
import type { GameState } from "../../../src/core/game/types.ts";
import { readSave, saveGame } from "../../../src/ui/save.ts";
import { buildMap, field, heroStart, town } from "./helpers.ts";

function lostWorld(): GameState {
  return newGame(buildMap(field(6, 1), [heroStart(0, 0), town("t", 2, 0, 0)]), {
    players: [{ kind: "human", faction: "lost-world" }],
  });
}

/** What an MVP save held: the MVP tree's buildings, stand-in heroes. */
function mvpSave(): GameState {
  const s = structuredClone(lostWorld());
  s.towns["t"]!.buildings = [
    "village-hall",
    "town-hall",
    "palisade",
    "stockade",
    "tavern",
    "cave",
    "spitter-nest",
    "raptor-pen",
  ];
  const hero = s.heroes[0]!;
  hero.defId = "brak";
  hero.name = "Brak";
  hero.heroClass = "chieftain";
  s.pool = ["grok", "tharn", "kael", "mogra", ...s.pool];
  s.players[0]!.tavern.offer = ["senn", "ula"];
  return s;
}

describe("migrateLostWorld", () => {
  it("the Palisade becomes Fort 1 and the Stockade is dropped", () => {
    const s = mvpSave();
    migrateLostWorld(s);
    expect(s.towns["t"]!.buildings).toEqual([
      "village-hall",
      "town-hall",
      "fort-1",
      "tavern",
      "cave",
      "spitter-nest",
      "raptor-pen",
    ]);
  });

  it("retired ids leave the pool and the offers", () => {
    const s = mvpSave();
    migrateLostWorld(s);
    for (const id of ["tharn", "kael", "senn", "brak"])
      expect(s.pool, id).not.toContain(id);
    expect(s.players[0]!.tavern.offer).toEqual([null, "ula"]);
  });

  it("a retired hero on the map becomes the first free Lost World Chieftain", () => {
    const s = mvpSave();
    s.heroes[0]!.army = [
      { creature: "caveman", count: 9 },
      ...s.heroes[0]!.army.slice(1),
    ];
    migrateLostWorld(s);
    const hero = s.heroes[0]!;
    expect([hero.defId, hero.name, hero.heroClass]).toEqual([
      "grok",
      "Grok Thunderfoot",
      "chieftain",
    ]);
    expect(hero.army[0]).toEqual({ creature: "caveman", count: 9 });
    expect(s.pool).not.toContain("grok");
    // A second one takes the next free one: Ula is on offer, so Tusk.
    const t = mvpSave();
    t.heroes.push({
      ...structuredClone(t.heroes[0]!),
      id: "h2",
      defId: "hagg",
    });
    t.heroes[0]!.defId = "grok";
    migrateLostWorld(t);
    expect(t.heroes.map((h) => h.defId)).toEqual(["grok", "mogra"]);
    const u = mvpSave();
    u.heroes[0]!.defId = "mogra";
    u.heroes.push({
      ...structuredClone(u.heroes[0]!),
      id: "h2",
      defId: "hagg",
    });
    u.heroes.push({
      ...structuredClone(u.heroes[0]!),
      id: "h3",
      defId: "grok",
    });
    migrateLostWorld(u);
    expect(u.heroes.map((h) => h.defId)).toEqual(["mogra", "tusk", "grok"]);
  });

  it("with none free it keeps its id, which never returns to the pool", () => {
    const s = mvpSave();
    for (const [i, id] of ["grok", "mogra", "ula", "tusk"].entries())
      s.heroes.push({
        ...structuredClone(s.heroes[0]!),
        id: `k${i}`,
        defId: id,
      });
    migrateLostWorld(s);
    expect(s.heroes[0]!.defId).toBe("brak");
    returnToPool(s, "brak");
    expect(s.pool).not.toContain("brak");
  });

  it("is idempotent, and a save carries it on load", () => {
    const s = mvpSave();
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    expect(saveGame(storage, s)).toBe(true);
    const loaded = readSave(storage);
    expect(loaded.kind).toBe("ok");
    if (loaded.kind !== "ok") return;
    const once = structuredClone(loaded.state);
    expect(once.towns["t"]!.buildings).toContain("fort-1");
    expect(once.heroes[0]!.defId).toBe("grok");
    migrateLostWorld(loaded.state);
    expect(loaded.state).toEqual(once);
  });

  it("leaves other factions' towns alone", () => {
    const s = mvpSave();
    s.towns["t"]!.faction = "humans";
    s.towns["t"]!.buildings = ["village-hall", "fort-1", "palisade"];
    migrateLostWorld(s);
    expect(s.towns["t"]!.buildings).toEqual([
      "village-hall",
      "fort-1",
      "palisade",
    ]);
  });
});
