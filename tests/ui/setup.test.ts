/**
 * New-game setup with named maps (bead bzc.18): a named map takes its
 * players and map from its definition, gives the human the chosen faction
 * and the computer the map's other recommended factions, and loads the same
 * game every time.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import { DEFAULT_GEN_CONFIG, MAP_SIZES } from "../../src/core/map/generate.ts";
import { firstOf } from "../../src/core/map/first-fight-size.ts";
import { NAMED_MAPS, buildNamedMap } from "../../src/core/map/named.ts";
import type { GameMap } from "../../src/core/map/types.ts";
import { hasHeroArt, hasUnitArt } from "../../src/assets/unit-art.ts";
import { endTurn, humanPlayer, mapStarts } from "../../src/core/game/index.ts";
import { settleOutcome } from "../../src/core/game/players.ts";
import { getCreature } from "../../src/data/creatures.ts";
import { playableFactions } from "../../src/data/factions.ts";
import {
  DEFAULT_SETUP_SIZE,
  MAP_SIZE_INFO,
  SETUP_SIZES,
  createGame,
  playerSetups,
  playersFor,
  randomMapRows,
  DEFAULT_SETUP_WATER,
  WATER_INFO,
  WATER_SETTING_KEY,
  readWaterSetting,
  waterFor,
  writeWaterSetting,
} from "../../src/ui/setup.ts";
import { randomMap, randomMapPicture } from "../../src/ui/random-map.ts";
import { readSave, saveGame } from "../../src/ui/save.ts";
import { factionShowcase } from "../../src/ui/seat-row.ts";
import { WATER_MODES } from "../../src/core/map/generate.ts";
import { HARBOUR_SHIPYARD } from "../../src/data/naval.ts";

/** A map but for its first fights' sizes, which a game sets (bzc.325.5). */
const unsized = (map: GameMap): string =>
  JSON.stringify({
    ...map,
    objects: map.objects.map((o) =>
      firstOf(o) === undefined
        ? o
        : { ...o, data: { ...o.data, count: 0, fv: 0 } },
    ),
  });

describe("map sizes like Heroes (bead bzc.147)", () => {
  it("offers Small 36, Medium 72 (the default) and Large 108", () => {
    expect(SETUP_SIZES.map((s) => MAP_SIZE_INFO[s].label)).toEqual([
      "Small 36x36",
      "Medium 72x72",
      "Large 108x108",
    ]);
    expect(DEFAULT_SETUP_SIZE).toBe("M");
    // Every size's label names its real side; XL is generated, not offered.
    for (const s of MAP_SIZES) {
      const side = DEFAULT_GEN_CONFIG.sizes[s];
      expect(MAP_SIZE_INFO[s].label).toContain(`${side}x${side}`);
    }
    expect(DEFAULT_GEN_CONFIG.sizes).toEqual({
      S: 36,
      SM: 48,
      M: 72,
      L: 108,
      XL: 144,
    });
  });

  it("labels the named maps by their real size", () => {
    const labels = Object.fromEntries(
      NAMED_MAPS.map((m) => [m.id, MAP_SIZE_INFO[m.size].label]),
    );
    expect(labels).toEqual({
      "keepers-toll": "Small+ 48x48",
      "hourglass-marches": "Medium 72x72",
      "ninefold-landfall": "Medium 72x72",
      "cartographers-folly": "Medium 72x72",
      "saltglass-isles": "Medium 72x72",
      "tenfold-shore": "Large 108x108",
      "quartered-crown": "Large 108x108",
      "grand-tour": "Small+ 48x48",
    });
  });

  it("keeps the players within each size's range", () => {
    expect(playersFor("S", 4)).toBe(3);
    expect(playersFor("S", 2)).toBe(2);
    expect(playersFor("M", 4)).toBe(4);
    expect(playersFor("L", 1)).toBe(2);
    expect(playersFor("L", 9)).toBe(4);
    expect(playersFor("XL", 3)).toBe(3);
  });
});

describe("two-column setup screen (bead bzc.66)", () => {
  it("hides the size, players and seed rows for a named map", () => {
    expect(randomMapRows(null)).toEqual({
      size: true,
      players: true,
      seed: true,
      water: true,
    });
    expect(randomMapRows("keepers-toll")).toEqual({
      size: false,
      players: false,
      seed: false,
      water: false,
    });
    // An unknown id falls back to the random map's rows.
    expect(randomMapRows("nowhere").size).toBe(true);
  });

  it("shows each playable faction's hero and three of its own creatures, low to high", () => {
    for (const f of playableFactions()) {
      const show = factionShowcase(f.id);
      expect(show.heroClass).toBe(f.heroClasses[0]);
      expect(hasHeroArt(show.heroClass)).toBe(true);
      expect(show.creatures).toHaveLength(3);
      const tiers = show.creatures.map((id) => getCreature(id).tier);
      expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
      expect(new Set(tiers).size).toBe(3);
      for (const id of show.creatures) {
        expect(getCreature(id).faction).toBe(f.id);
        expect(hasUnitArt(id)).toBe(true);
      }
    }
    expect(factionShowcase("humans").creatures).toEqual([
      "squire",
      "man-at-arms",
      "dragonslayer",
    ]);
  });
});

describe(
  "Water in new-game setup (bead bzc.155)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("offers None, Coast, Inland Sea and Islands; None by default, remembered", () => {
      expect(WATER_MODES.map((m) => WATER_INFO[m].label)).toEqual([
        "None",
        "Coast",
        "Inland Sea",
        "Islands",
      ]);
      expect(DEFAULT_SETUP_WATER).toBe("none");
      expect(waterFor("S", "islands")).toBe("coast");
      expect(waterFor("M", "inland")).toBe("inland");
      const kept = new Map<string, string>();
      const storage = {
        getItem: (k: string) => kept.get(k) ?? null,
        setItem: (k: string, v: string) => void kept.set(k, v),
        removeItem: (k: string) => void kept.delete(k),
      };
      expect(readWaterSetting(storage)).toBe("none");
      writeWaterSetting(storage, "islands");
      expect(kept.get(WATER_SETTING_KEY)).toBe("islands");
      expect(readWaterSetting(storage)).toBe("islands");
      kept.set(WATER_SETTING_KEY, "lava");
      expect(readWaterSetting(storage)).toBe("none");
      expect(readWaterSetting(null)).toBe("none");
    });

    it("makes the same dry game by default and a naval one on request", () => {
      const base = {
        seed: 3,
        size: "M" as const,
        players: 2,
        faction: "humans" as const,
      };
      const dry = createGame(base);
      expect(dry.map.naval).toBeUndefined();
      expect(JSON.stringify(createGame({ ...base, water: "none" }).map)).toBe(
        JSON.stringify(dry.map),
      );
      const isles = createGame({ ...base, water: "islands" });
      expect(isles.map.naval).toBe(true);
      // Each start town has its Shipyard built and a boat at its dock.
      const mine = Object.values(isles.towns).filter((t) => t.owner !== null);
      expect(mine).toHaveLength(2);
      for (const t of mine) expect(t.buildings).toContain(HARBOUR_SHIPYARD);
      expect((isles.ships ?? []).length).toBeGreaterThanOrEqual(2);
    });
  },
);

describe(
  "a random map's picture (bead bzc.300)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it.each([
      { seed: 5, size: "S", players: 3, water: "none" },
      { seed: 9, size: "M", players: 2, water: "islands" },
    ] as const)("is the map the game makes: %o", (choice) => {
      const picture = randomMapPicture(choice);
      const game = createGame({ ...choice, faction: "humans" });
      expect(unsized(randomMap(choice))).toBe(unsized(game.map));
      const { width, height } = game.map;
      expect([picture.width, picture.height]).toEqual([width, height]);
      expect(picture.pixels).toHaveLength(width * height * 4);
      // One start a seat, on that seat's own town.
      expect(picture.starts).toHaveLength(choice.players);
      picture.starts.forEach((towns, seat) => {
        expect(towns).toHaveLength(1);
        const town = game.map.objects.find(
          (o) => o.kind === "town" && game.towns[o.id]?.owner === seat,
        );
        const [x = 0, y = 0] = towns[0] ?? [];
        expect(Math.abs((x / 100) * width - (town?.x ?? 0))).toBeLessThan(3);
        expect(Math.abs((y / 100) * height - (town?.y ?? 0))).toBeLessThan(3);
      });
    });
  },
);

describe(
  "any seat, any faction (bead bzc.292)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    const base = {
      seed: 11,
      size: "S" as const,
      players: 4,
      faction: "undead" as const,
      map: "quartered-crown",
    };

    it("starts the human in each of the four colours, on that colour's start", () => {
      const starts = mapStarts(buildNamedMap("quartered-crown"));
      const factions = ["humans", "undead", "goblins", "dwarves"] as const;
      for (const seat of [0, 1, 2, 3]) {
        const s = createGame({ ...base, seat, factions });
        expect(humanPlayer(s)).toBe(seat);
        expect(s.players.map((p) => p.kind)).toEqual(
          [0, 1, 2, 3].map((i) => (i === seat ? "human" : "ai")),
        );
        expect(s.players.map((p) => p.faction)).toEqual(factions);
        expect(s.players.map((p) => p.colour)).toEqual([
          "red",
          "blue",
          "green",
          "purple",
        ]);
        // Red moves first whoever plays it.
        expect(s.currentPlayer).toBe(0);
        const town = s.towns[starts[seat]!.townId!]!;
        expect([town.owner, town.faction]).toEqual([seat, factions[seat]]);
        const hero = s.heroes.find((h) => h.owner === seat)!;
        // In the gate, just north of the map's start (bead bzc.321.11).
        expect([hero.x, hero.y]).toEqual([
          starts[seat]!.x,
          starts[seat]!.y - 1,
        ]);
        // The human's own ground is what it sees.
        expect(s.players[seat]!.explored[hero.y * s.map.width + hero.x]).toBe(
          true,
        );
      }
    });

    it("lets the human win, lose and act from another seat than the first", () => {
      const s = createGame({ ...base, seat: 2 });
      let now = s;
      for (const p of [0, 1]) {
        expect(now.currentPlayer).toBe(p);
        const r = endTurn(now);
        if (!r.ok) throw new Error(r.message);
        now = r.state;
      }
      expect([now.currentPlayer, now.day]).toEqual([2, 1]);
      const out = (gone: number[]) => {
        const t = structuredClone(now);
        for (const p of t.players) p.eliminated = gone.includes(p.id);
        settleOutcome(t, []);
        return t.status;
      };
      expect(out([0])).toBe("playing");
      expect(out([0, 1, 3])).toBe("won");
      expect(out([2])).toBe("lost");
      // Its save is read back in its seat.
      const kept = new Map<string, string>();
      const storage = {
        getItem: (k: string) => kept.get(k) ?? null,
        setItem: (k: string, v: string) => void kept.set(k, v),
        removeItem: (k: string) => void kept.delete(k),
      };
      expect(saveGame(storage, now)).toBe(true);
      const again = readSave(storage);
      expect(again.kind === "ok" && humanPlayer(again.state)).toBe(2);
    });

    it("gives Hard's head start to the first seat when a computer has it", () => {
      const hard = createGame({ ...base, seat: 1, difficulty: "hard" });
      const gold = hard.players.map((p) => p.resources.gold);
      expect(gold[0]).toBeGreaterThan(gold[1]!);
      expect(gold[2]).toBe(gold[0]);
    });

    it("draws Random from the game's seed, on a random map too", () => {
      const four = (seed: number) =>
        createGame({
          seed,
          size: "M",
          players: 4,
          faction: "random",
          seat: 1,
          factions: ["random", "random", "goblins", "random"],
        }).players.map((p) => p.faction);
      const a = four(5);
      expect(four(5)).toEqual(a);
      expect(a[2]).toBe("goblins");
      // Nobody draws what another has.
      expect(new Set(a).size).toBe(4);
      expect(a).not.toContain("random");
    });

    it("takes the same faction for every seat", () => {
      const all = createGame({
        ...base,
        factions: ["candy", "candy", "candy", "candy"],
      });
      const homes = Object.values(all.towns).filter((t) => t.owner !== null);
      expect(homes.map((t) => t.faction)).toEqual(Array(4).fill("candy"));
      expect(new Set(all.heroes.map((h) => h.defId)).size).toBe(4);
    });

    it("keeps old addresses: a faction alone is the first seat's", () => {
      expect(playerSetups(base).map((p) => [p.kind, p.faction])).toEqual([
        ["human", "undead"],
        ["ai", "goblins"],
        ["ai", "lost-world"],
        ["ai", "humans"],
      ]);
    });
  },
);

describe("named maps in new-game setup", { timeout: HEAVY_TIMEOUT }, () => {
  it("seats the human's faction and the recommended rest", () => {
    const base = { seed: 1, size: "S" as const, players: 4 };
    const seats = (map: string, faction: "humans" | "undead" | "goblins") =>
      playerSetups({ ...base, map, faction }).map((p) => [p.kind, p.faction]);
    expect(seats("hourglass-marches", "humans")).toEqual([
      ["human", "humans"],
      ["ai", "undead"],
      ["ai", "goblins"],
    ]);
    expect(seats("hourglass-marches", "goblins")).toEqual([
      ["human", "goblins"],
      ["ai", "undead"],
      ["ai", "humans"],
    ]);
    expect(seats("keepers-toll", "undead")).toEqual([
      ["human", "undead"],
      ["ai", "humans"],
    ]);
    expect(seats("keepers-toll", "goblins")).toEqual([
      ["human", "goblins"],
      ["ai", "undead"],
    ]);
  });

  it("starts a named map game from its seed, whatever size and players say", () => {
    const base = {
      size: "S" as const,
      players: 4,
      faction: "undead" as const,
      map: "hourglass-marches",
    };
    const a = createGame({ ...base, seed: 5 });
    const b = createGame({ ...base, seed: 5, size: "SM", players: 2 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    // The map is the definition's; the seed only draws its guards (bead
    // bzc.184), so another game meets other creatures in the same places.
    const preview = buildNamedMap("hourglass-marches");
    const c = createGame({ ...base, seed: 999 });
    const places = (m: typeof preview) =>
      JSON.stringify(m.objects.map((o) => [o.id, o.x, o.y]));
    expect(places(a.map)).toBe(places(preview));
    expect(places(c.map)).toBe(places(preview));
    expect(JSON.stringify(c.monsters)).not.toBe(JSON.stringify(a.monsters));
    // The definition's own seed is the setup preview's roll.
    expect(unsized(createGame({ ...base, seed: preview.seed }).map)).toBe(
      unsized(preview),
    );
    expect(a.status).toBe("playing");
    expect(a.scenario).toBeNull();
    expect(a.players.map((p) => [p.kind, p.faction])).toEqual([
      ["human", "undead"],
      ["ai", "humans"],
      ["ai", "goblins"],
    ]);
    expect(a.heroes.map((h) => h.owner)).toEqual([0, 1, 2]);
    expect(a.towns["town-5"]?.name).toBe("Lantern Cross");
    expect(a.towns["town-5"]?.faction).toBe("humans");
    expect(a.towns["town-5"]?.owner).toBeNull();
  });

  it("starts the two-player map with the human against one computer", () => {
    const s = createGame({
      seed: 1,
      size: "M",
      players: 4,
      faction: "humans",
      map: "keepers-toll",
    });
    expect(s.map.width).toBe(48);
    expect(s.players.map((p) => [p.kind, p.faction])).toEqual([
      ["human", "humans"],
      ["ai", "undead"],
    ]);
    expect(s.towns["town-3"]?.name).toBe("Tollbridge");
  });

  it("refuses an unknown map", () => {
    expect(() =>
      createGame({
        seed: 1,
        size: "SM",
        players: 2,
        faction: "humans",
        map: "nowhere",
      }),
    ).toThrow(/nowhere/);
  });
});

describe(
  "difficulty in new-game setup (bead bzc.23)",
  { timeout: 60_000 },
  () => {
    const setup = {
      seed: 3,
      size: "S" as const,
      players: 2,
      faction: "humans" as const,
    };

    it("is normal by default and kept in the state", () => {
      const s = createGame(setup);
      expect(s.difficulty).toBe("normal");
      expect(createGame({ ...setup, difficulty: "easy" }).difficulty).toBe(
        "easy",
      );
    });

    it("gives the computer, never the human, Hard's head start", () => {
      const normal = createGame(setup);
      const hard = createGame({ ...setup, difficulty: "hard" });
      expect(hard.difficulty).toBe("hard");
      expect(hard.players[0]!.resources).toEqual(normal.players[0]!.resources);
      expect(hard.players[1]!.resources.gold).toBeGreaterThan(
        normal.players[1]!.resources.gold,
      );
    });
  },
);
