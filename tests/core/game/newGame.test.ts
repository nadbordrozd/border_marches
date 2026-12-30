import { describe, expect, it } from "vitest";
import {
  build,
  endDay,
  findPath,
  heroIncome,
  isExplored,
  recruit,
  moveHeroAlong,
  newGame,
} from "../../../src/core/game/index.ts";
import { playerSpecials } from "../../../src/core/game/state.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import { buildNamedMap } from "../../../src/core/map/named.ts";
import { DEFAULT_FACTION } from "../../../src/data/defaults.ts";
import {
  buildingDef,
  playableFactions,
  townTree,
} from "../../../src/data/factions.ts";
import { ADMIRALTY_SPECIAL } from "../../../src/data/naval.ts";
import { findHeroDef } from "../../../src/data/players.ts";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { buildSmallMap } from "../../fixtures/small-map.ts";
import { ok } from "./helpers.ts";

describe("newGame on the small fixture map", () => {
  const state = newGame(buildSmallMap());

  it("places a Realm hero with its starting army in its town's gate", () => {
    // A player given no faction plays the Realm (DEFAULT_FACTION); this
    // seed draws an Enchanter.
    expect(state.players[0]!.faction).toBe(DEFAULT_FACTION);
    expect(DEFAULT_FACTION).toBe("humans");
    expect(state.heroes).toHaveLength(1);
    const hero = state.heroes[0]!;
    expect(hero).toMatchObject({
      id: "hero-0",
      owner: 0,
      heroClass: "enchanter",
      // The hero start is (5, 6); the town's gate beside it (bzc.321.11).
      x: 4,
      y: 4,
      mp: 1500,
      maxMp: 1500,
      attack: 1,
      defense: 1,
      power: 2,
      lore: 2,
      xp: 0,
      level: 1,
      alive: true,
    });
    // 8 Squires since the stronger Friar (bzc.253; 9 before).
    expect(hero.army).toEqual([
      { creature: "squire", count: 8 },
      { creature: "longbowman", count: 3 },
      { creature: "friar", count: 2 },
      null,
      null,
      null,
      null,
    ]);
  });

  it("sets up resources, the town, mines and monsters", () => {
    expect(state.day).toBe(1);
    expect(state.status).toBe("playing");
    expect(state.players).toHaveLength(1);
    expect(state.players[0]!.resources).toEqual({
      gold: 7500,
      wood: 20,
      ore: 10,
      essence: 4,
    });
    const town = state.towns["town-1"]!;
    expect(town.owner).toBe(0);
    expect(town.isHold).toBe(false);
    expect(town.faction).toBe("humans");
    expect(town.buildings).toEqual(["village-hall", "tavern", "squires-hall"]);
    expect(town.dwellings).toEqual({
      squire: { available: 14, remainder: 0 },
    });
    expect(state.mines["mine-ore-1"]).toEqual({
      id: "mine-ore-1",
      resource: "ore",
      owner: null,
    });
    expect(state.monsters["monster-1"]).toEqual({
      id: "monster-1",
      creature: "wolf-rider",
      count: 8,
      x: 14,
      y: 9,
    });
    expect(state.pendingBattle).toBeNull();
  });

  it("reveals fog around the hero (6) and the town (5)", () => {
    expect(isExplored(state, 0, 4, 4)).toBe(true);
    // Both stand in the gate, and the hero sees farther.
    expect(isExplored(state, 0, 10, 4)).toBe(true); // 6 east of the hero
    expect(isExplored(state, 0, 11, 4)).toBe(false);
    expect(isExplored(state, 0, 4, 0)).toBe(true); // 4 north of the gate
    expect(isExplored(state, 0, 20, 11)).toBe(false);
  });

  it("is deterministic and JSON-serialisable", () => {
    const again = newGame(buildSmallMap());
    expect(again).toEqual(state);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it("walks the hero out of its town and back in", () => {
    const out = findPath(state, "hero-0", 5, 6)!;
    const away = ok(moveHeroAlong(state, "hero-0", out.steps)).state;
    const path = findPath(away, "hero-0", 4, 4)!;
    expect(path.total).toBe(241);
    const { state: next, events } = ok(
      moveHeroAlong(away, "hero-0", path.steps),
    );
    expect(next.heroes[0]).toMatchObject({
      x: 4,
      y: 4,
      mp: 1500 - out.total - 241,
    });
    expect(events).toContainEqual({
      type: "visit-town",
      heroId: "hero-0",
      townId: "town-1",
    });
  });

  it("plans to the ore mine without crossing the guarded pass", () => {
    const path = findPath(state, "hero-0", 20, 11, { ignoreFog: true })!;
    expect(path).not.toBeNull();
    for (const s of path.steps) {
      expect(Math.max(Math.abs(s.x - 14), Math.abs(s.y - 9))).toBeGreaterThan(
        1,
      );
    }
    const attack = findPath(state, "hero-0", 14, 9, { ignoreFog: true })!;
    expect(attack.steps.at(-1)).toMatchObject({ x: 14, y: 9, attack: true });
  });

  it("rejects maps without a hero start or with unknown creatures", () => {
    const noHero = buildSmallMap();
    noHero.objects = noHero.objects.filter((o) => o.kind !== "hero-start");
    expect(() => newGame(noHero)).toThrow(/hero start/);
    const badMonster = buildSmallMap();
    badMonster.objects = badMonster.objects.map((o) =>
      o.kind === "monster"
        ? { ...o, data: { creature: "dragon", count: 1 } }
        : o,
    );
    expect(() => newGame(badMonster)).toThrow(/dragon/);
  });
});

describe("a town's faction (bead bzc.172)", () => {
  const withFaction = (faction: string) => {
    const map = buildSmallMap();
    map.objects = map.objects.map((o) =>
      o.id === "town-1" ? { ...o, data: { ...o.data, faction } } : o,
    );
    return map;
  };

  it("comes from the map object when the player is given none", () => {
    for (const { id } of playableFactions()) {
      const s = newGame(withFaction(id));
      expect(s.players[0]!.faction).toBe(id);
      const town = s.towns["town-1"]!;
      expect(town.faction).toBe(id);
      expect(findHeroDef(s.heroes[0]!.defId)?.faction).toBe(id);
      // So its special buildings count, the Admiralty among them.
      town.buildings.push("admiralty");
      expect(playerSpecials(s, 0)).toContain(ADMIRALTY_SPECIAL);
    }
  });

  it("is the player's own when the setup gives one", () => {
    const s = newGame(withFaction("undead"), {
      players: [{ kind: "human", faction: "dwarves" }],
    });
    expect(s.players[0]!.faction).toBe("dwarves");
    expect(s.towns["town-1"]!.faction).toBe("dwarves");
  });

  it(
    "is right for every town of a real game, whoever sits where",
    { timeout: HEAVY_TIMEOUT },
    () => {
      const factions = playableFactions().map((f) => f.id);
      for (const map of [
        buildNamedMap("keepers-toll"),
        generateMap(3, { size: "S", players: 4, activePlayers: 4 }),
      ]) {
        const seats = map.objects.filter((o) => o.kind === "hero-start").length;
        factions.forEach((_, turn) => {
          const players = Array.from({ length: seats }, (_v, k) => ({
            kind: k === 0 ? ("human" as const) : ("ai" as const),
            faction: factions[(turn + k) % factions.length]!,
          }));
          const s = newGame(map, { players });
          for (const town of Object.values(s.towns)) {
            if (town.isHold) continue;
            if (town.owner !== null)
              expect(town.faction).toBe(players[town.owner]!.faction);
            const tree = townTree(town.faction)!;
            expect(
              tree.order.some(
                (b) => buildingDef(town.faction, b)?.special !== undefined,
              ),
            ).toBe(true);
          }
        });
      }
    },
  );
});

describe("determinism", () => {
  function script() {
    let s = newGame(buildSmallMap());
    s = ok(build(s, "town-1", "town-hall")).state;
    s = ok(recruit(s, "town-1", "squire", 14)).state;
    const out = findPath(s, "hero-0", 5, 6)!;
    s = ok(moveHeroAlong(s, "hero-0", out.steps)).state;
    for (let i = 0; i < 8; i++) s = ok(endDay(s)).state;
    const attack = findPath(s, "hero-0", 14, 9, { ignoreFog: true })!;
    s = ok(moveHeroAlong(s, "hero-0", attack.steps)).state;
    return s;
  }

  it("gives identical states for the same commands", () => {
    const a = script();
    const b = script();
    expect(a).toEqual(b);
    expect(a.day).toBe(9);
    expect(a.towns["town-1"]!.dwellings.squire!.available).toBe(14);
    // Plus the start hero's income (skills, specialty: RULES_V2 3.7).
    const daily = 1000 + heroIncome(a.heroes[0]!, 2).gold;
    expect(a.players[0]!.resources.gold).toBe(
      // Squires at 42 gold since balance round 6.
      7500 - 2500 - 14 * 42 + 8 * daily,
    );
  });
});
