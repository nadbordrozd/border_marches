import { describe, expect, it } from "vitest";
import {
  build,
  endDay,
  findPath,
  moveHeroAlong,
  newGame,
} from "../../src/core/game/index.ts";
import type { GameState } from "../../src/core/game/index.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import {
  costLabel,
  dateLabel,
  describeCell,
  groupWord,
  monsterSpellLine,
  stackPhrase,
} from "../../src/ui/format.ts";
import { countWord } from "../../src/ui/map-card.ts";
import { cloneState } from "../../src/core/game/state.ts";
import { withHeroMagic } from "../../src/core/magic/index.ts";
import { field, gameOn, monster } from "../core/game/helpers.ts";
import {
  minimapCell,
  minimapLayout,
  minimapPixels,
  TERRAIN_COLOURS,
} from "../../src/ui/minimap.ts";
import {
  displayObjects,
  objectsSignature,
  townLevel,
} from "../../src/ui/objects.ts";
import {
  deleteSave,
  hasSave,
  loadGame,
  readSave,
  SAVE_KEY,
  saveGame,
} from "../../src/ui/save.ts";
import type { SaveStorage } from "../../src/ui/save.ts";

function fakeStorage(): SaveStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

let cached: GameState | null = null;
function game(): GameState {
  cached ??= newGame(generateMap(7, { size: "S" }));
  return cached;
}

describe("format", () => {
  it("labels dates as month, week, day", () => {
    expect(dateLabel(1)).toBe("Month 1, Week 1, Day 1");
    expect(dateLabel(8)).toBe("Month 1, Week 2, Day 1");
    expect(dateLabel(29)).toBe("Month 2, Week 1, Day 1");
  });

  it("describes stacks with a group word and the exact count", () => {
    expect(groupWord(12)).toBe("a pack");
    expect(stackPhrase("goblin", 12)).toBe("a pack of 12 Goblins");
    expect(stackPhrase("troll", 1)).toBe("a lone Troll");
    expect(stackPhrase("skeleton", 3)).toBe("a band of 3 Skeletons");
    // The map card's thresholds (bead bzc.80): 23 is "Lots" on both.
    expect(groupWord(23)).toBeNull();
    expect(stackPhrase("goblin", 23)).toBe("23 Goblins");
    expect(stackPhrase("goblin", 600)).toBe("600 Goblins");
  });

  it("changes the group word exactly where the card's count word changes", () => {
    // One table (bead bzc.80): the sentence and the card never disagree on
    // where a band starts, and say the same word where grammar allows.
    // "Lots of 23 Goblins" is no English: from there the number speaks alone.
    const sentence: Record<string, string | null> = {
      Few: "a band",
      Several: "a group",
      Lots: null,
      Zounds: null,
    };
    for (let n = 1; n <= 1200; n++) {
      const word = countWord(n);
      expect(groupWord(n), `${n}`).toBe(
        word in sentence ? sentence[word] : `a ${word.toLowerCase()}`,
      );
    }
  });

  it("lists costs in resource order", () => {
    expect(costLabel({ ore: 2, gold: 2500, wood: 5 })).toBe(
      "2500 gold, 5 wood, 2 ore",
    );
    expect(costLabel({})).toBe("free");
  });

  it("describes explored cells and hides unexplored ones", () => {
    const s = game();
    const hero = s.heroes[0]!;
    expect(describeCell(s, 0, hero.x, hero.y)).toBe(
      `${hero.name}, your Knight Errant`,
    );
    const town = s.map.objects.find(
      (o) => o.kind === "town" && o.data["owner"] === 0,
    )!;
    // The hero stands in the gate: a cell of the town beside it.
    expect(describeCell(s, 0, town.x + 1, town.y)).toMatch(/\(yours\)$/);
    const hidden = s.players[0]!.explored.indexOf(false);
    expect(
      describeCell(
        s,
        0,
        hidden % s.map.width,
        Math.floor(hidden / s.map.width),
      ),
    ).toBe("Unexplored");
  });

  it("tells whether Parley and Opening Salvo reach a hovered stack", () => {
    const s0 = gameOn(field(8, 3), [monster("m", 4, 1, "goblin", 5)], 1, 1);
    const s = cloneState(s0);
    const h = s.heroes[0]!;
    // Without either spell, no line.
    expect(monsterSpellLine(s, h, s.monsters["m"]!)).toBeNull();
    withHeroMagic(h, { knownSpells: ["parley"], scrolls: ["opening-salvo"] });
    // Three cells away: out of reach.
    expect(monsterSpellLine(s, h, s.monsters["m"]!)).toBe(
      "Out of reach of Parley or Opening Salvo: come within 2 cells to cast.",
    );
    h.x = 2;
    expect(monsterSpellLine(s, h, s.monsters["m"]!)).toBe(
      "In reach of Parley or Opening Salvo (within 2 cells).",
    );
    expect(describeCell(s, 0, 4, 1, h.id)).toContain(
      "In reach of Parley or Opening Salvo",
    );
    // Another player's view never shows it.
    expect(describeCell(s, 1, 4, 1, h.id) ?? "").not.toContain("reach");
  });
});

describe("save", () => {
  it("round-trips a game and refuses junk", () => {
    const storage = fakeStorage();
    expect(hasSave(storage)).toBe(false);
    expect(saveGame(storage, game())).toBe(true);
    const loaded = loadGame(storage)!;
    expect(loaded.day).toBe(1);
    expect(loaded.map.cells.length).toBe(game().map.cells.length);
    expect(loaded.heroes).toEqual(game().heroes);
    storage.data.set(SAVE_KEY, "{not json");
    expect(loadGame(storage)).toBeNull();
    storage.data.set(SAVE_KEY, JSON.stringify({ version: 999, state: {} }));
    expect(loadGame(storage)).toBeNull();
    deleteSave(storage);
    expect(hasSave(storage)).toBe(false);
  });

  it("round-trips a multi-player v4 game", () => {
    const storage = fakeStorage();
    const s = newGame(generateMap(7, { size: "S" }), {
      players: [
        { kind: "human", faction: "humans" },
        { kind: "ai", faction: "undead" },
      ],
    });
    saveGame(storage, s);
    expect(JSON.parse(storage.data.get(SAVE_KEY)!).version).toBe(4);
    const r = readSave(storage);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.upgraded).toBe(false);
      expect(JSON.stringify(r.state)).toBe(JSON.stringify(s));
    }
  });

  it("upgrades a v1 save and rejects unknown versions with a message", () => {
    const storage = fakeStorage();
    const v2 = game();
    const v1 = JSON.parse(JSON.stringify(v2)) as Record<string, unknown> & {
      players: Array<Record<string, unknown>>;
      heroes: Array<Record<string, unknown>>;
    };
    delete v1["currentPlayer"];
    delete v1["pool"];
    delete v1["scenario"];
    v1.players = v1.players.map((p) => ({
      id: p["id"],
      resources: p["resources"],
      explored: p["explored"],
    }));
    for (const h of v1.heroes) {
      delete h["defId"];
      delete h["name"];
      delete h["artifacts"];
    }
    storage.data.set(SAVE_KEY, JSON.stringify({ version: 1, state: v1 }));
    const r = readSave(storage);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.upgraded).toBe(true);
      expect(r.state.players).toHaveLength(1);
      expect(r.state.scenario?.kind).toBe("capture-towns");
    }
    storage.data.set(SAVE_KEY, JSON.stringify({ version: 99, state: v2 }));
    const bad = readSave(storage);
    expect(bad.kind).toBe("rejected");
    if (bad.kind === "rejected") expect(bad.message).toMatch(/version/);
    expect(loadGame(storage)).toBeNull();
  });

  it("upgrades a v2 save to heroes v2 (save v3)", () => {
    const storage = fakeStorage();
    const v3 = game();
    const v2 = JSON.parse(JSON.stringify(v3)) as Record<string, unknown> & {
      heroes: Array<Record<string, unknown>>;
    };
    const v3Only = new Set([
      "power",
      "lore",
      "mana",
      "levelUpStep",
      "redraw",
      "skills",
      "feats",
      "pages",
      "scrolls",
      "worn",
      "backpack",
      "nextBattle",
      "mpDebt",
    ]);
    v2.heroes = v2.heroes.map((h) => ({
      ...Object.fromEntries(Object.entries(h).filter(([k]) => !v3Only.has(k))),
      artifacts: ["tin-sabre", "unknown-amulet"],
    }));
    storage.data.set(SAVE_KEY, JSON.stringify({ version: 2, state: v2 }));
    const r = readSave(storage);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.upgraded).toBe(true);
      const h = r.state.heroes[0]!;
      expect(h).toMatchObject({
        power: 1,
        lore: 1,
        mana: 10,
        levelUpStep: "skill",
        feats: [],
        backpack: ["tin-sabre"],
      });
      expect(h.worn).toHaveLength(11);
      expect(h.skills).toEqual(v3.heroes[0]!.skills);
      expect("artifacts" in h).toBe(false);
    }
  });

  it("round-trips map object memory and site buffs (save v4)", () => {
    const storage = fakeStorage();
    const s = game();
    const h = s.heroes[0]!;
    const withMemory: GameState = {
      ...s,
      sites: {
        "stat-shrine-1": { heroes: [h.id], seen: [0] },
        "windmill-1": { week: 1 },
        "stray-hut-1": { owner: 0, stock: 3, stockWeek: 1 },
        "bank-1": { guard: [{ creature: "winder", count: 2 }] },
        "oasis-1": { last: { [h.id]: 1 } },
      },
      heroes: s.heroes.map((x, i) =>
        i === 0 ? { ...x, buffs: ["rally-camp"], stablesUntil: 7 } : x,
      ),
    };
    expect(saveGame(storage, withMemory)).toBe(true);
    const r = readSave(storage);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.state.sites).toEqual(withMemory.sites);
      expect(r.state.heroes[0]!.buffs).toEqual(["rally-camp"]);
      expect(r.state.heroes[0]!.stablesUntil).toBe(7);
    }
  });

  it("upgrades a v3 save to v4 with empty map object memory", () => {
    const storage = fakeStorage();
    const v4 = game();
    const v3 = JSON.parse(JSON.stringify(v4)) as Record<string, unknown> & {
      heroes: Array<Record<string, unknown>>;
    };
    delete v3["sites"];
    for (const h of v3.heroes) {
      delete h["buffs"];
      delete h["stablesUntil"];
    }
    storage.data.set(SAVE_KEY, JSON.stringify({ version: 3, state: v3 }));
    const r = readSave(storage);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.upgraded).toBe(true);
      expect(r.state.sites).toEqual({});
      expect(r.state.heroes.every((h) => h.buffs.length === 0)).toBe(true);
      expect(JSON.stringify(r.state)).toBe(JSON.stringify(v4));
    }
  });

  it("survives storage that throws", () => {
    const broken: SaveStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(saveGame(broken, game())).toBe(false);
    expect(loadGame(broken)).toBeNull();
    expect(() => deleteSave(broken)).not.toThrow();
    expect(loadGame(null)).toBeNull();
  });
});

describe("display objects", () => {
  it("drops hero starts and collected pickups, keeps live monster counts", () => {
    const s = game();
    const objs = displayObjects(s);
    expect(objs.some((o) => o.kind === "hero-start")).toBe(false);
    const monster = objs.find((o) => o.kind === "monster")!;
    expect(monster.data["count"]).toBe(s.monsters[monster.id]!.count);
    const pickup = objs.find((o) => o.kind === "pickup")!;
    const after = { ...s, collected: [pickup.id] };
    expect(displayObjects(after).some((o) => o.id === pickup.id)).toBe(false);
    expect(objectsSignature(displayObjects(after))).not.toBe(
      objectsSignature(objs),
    );
  });

  it("grows the town art with its halls", () => {
    let s = game();
    const townId = Object.values(s.towns).find((t) => t.owner === 0)!.id;
    expect(townLevel(s.towns[townId]!)).toBe(1);
    const r = build(s, townId, "town-hall");
    expect(r.ok).toBe(true);
    if (r.ok) s = r.state;
    expect(townLevel(s.towns[townId]!)).toBe(2);
    const shown = displayObjects(s).find((o) => o.id === townId)!;
    expect(shown.data["level"]).toBe(2);
  });
});

describe("minimap", () => {
  it("paints terrain, fog and owner colours", () => {
    let s = game();
    const px = minimapPixels(s, 0);
    expect(px.length).toBe(s.map.width * s.map.height * 4);
    const hidden = s.players[0]!.explored.indexOf(false);
    expect([...px.slice(hidden * 4, hidden * 4 + 3)]).toEqual([11, 10, 8]);
    // Fog is see-through: the canvas paints its hatch under the map.
    expect(px[hidden * 4 + 3]).toBe(0);
    // A plain explored cell shows its terrain colour.
    const plain = s.map.cells.findIndex(
      (c, i) =>
        s.players[0]!.explored[i] === true &&
        c.obstacle === "none" &&
        c.prop !== true &&
        !c.road &&
        c.terrain !== "water" &&
        !s.map.objects.some((o) =>
          [[o.x, o.y] as const, ...o.blocked].some(
            ([x, y]) => y * s.map.width + x === i,
          ),
        ) &&
        !s.heroes.some((h) => h.y * s.map.width + h.x === i),
    );
    expect(plain).toBeGreaterThanOrEqual(0);
    expect([...px.slice(plain * 4, plain * 4 + 3)]).toEqual([
      ...TERRAIN_COLOURS[s.map.cells[plain]!.terrain],
    ]);
    // Own town in the player colour, beside the hero in its gate.
    const town = s.map.objects.find(
      (o) => o.kind === "town" && o.data["owner"] === 0,
    )!;
    const t = town.y * s.map.width + town.x + 1;
    expect([...px.slice(t * 4, t * 4 + 3)]).toEqual([0xd8, 0x40, 0x2f]);
    // Walking reveals more of the map (to a pickup reached without a
    // fight: dense maps guard many of them).
    const hero = s.heroes[0]!;
    const target = s.map.objects.find((o) => {
      if (o.kind !== "pickup") return false;
      const p = findPath(s, hero.id, o.x, o.y, { ignoreFog: true });
      const m = p === null ? null : moveHeroAlong(s, hero.id, p.steps);
      return m !== null && m.ok && endDay(m.state).ok;
    })!;
    const path = findPath(s, hero.id, target.x, target.y, {
      ignoreFog: true,
    })!;
    const moved = moveHeroAlong(s, hero.id, path.steps);
    expect(moved.ok).toBe(true);
    if (moved.ok) s = moved.state;
    const day = endDay(s);
    expect(day.ok).toBe(true);
    const fogCells = (p: Uint8ClampedArray): number => {
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (p[i] === 11) n++;
      return n;
    };
    expect(fogCells(minimapPixels(s, 0))).toBeLessThan(fogCells(px));
  });

  it("paints props as blocking: forest by the woods, rock elsewhere (bzc.78)", () => {
    // A prop in place of an edge tree, a boulder in the open, one against
    // a mountain range, and a passable decoration (plain ground).
    const s = cloneState(
      gameOn(["FFFFgMMM", "FgggggMM", "gggggggg", "gggggggg"], [], 0, 3),
    );
    s.players[0]!.explored = s.players[0]!.explored.map(() => true);
    const W = s.map.width;
    for (const i of [1 * W + 0, 2 * W + 3, 2 * W + 6]) {
      s.map.cells[i]!.obstacle = "none";
      s.map.cells[i]!.prop = true;
    }
    s.map.decorations = [
      { id: "big-boulder", x: 0, y: 1, variant: 0 },
      { id: "big-boulder", x: 3, y: 2, variant: 0 },
      { id: "big-boulder", x: 6, y: 2, variant: 0 },
      { id: "butterflies", x: 2, y: 3, variant: 0 },
    ];
    const px = minimapPixels(s, 0);
    const rgb = (x: number, y: number): number[] => [
      ...px.slice((y * W + x) * 4, (y * W + x) * 4 + 3),
    ];
    const forest = rgb(1, 0);
    const rock = rgb(6, 0);
    expect(forest).not.toEqual(rock);
    expect(rgb(0, 1)).toEqual(forest);
    expect(rgb(3, 2)).toEqual(rock);
    expect(rgb(6, 2)).toEqual(rock);
    expect(rgb(2, 3)).toEqual([...TERRAIN_COLOURS.grass]);
  });

  it("fills its frame for every map size, aspect kept and centred", () => {
    // S, M and L maps (and the named maps, all square) in the frame sizes
    // the sidebar uses from 800x600 to 1920x1080, at 1x and 2x.
    for (const frame of [120, 192, 248, 312, 496, 624]) {
      for (const cells of [36, 48, 72]) {
        const at = minimapLayout(frame, frame, cells, cells);
        expect(at).toMatchObject({ x: 0, y: 0, w: frame, h: frame });
        expect(at.scale).toBeCloseTo(frame / cells);
      }
    }
    // A wide map is letterboxed top and bottom, centred.
    const wide = minimapLayout(200, 200, 72, 36);
    expect(wide).toMatchObject({ x: 0, y: 50, w: 200, h: 100 });
    // A tall frame centres a square map vertically.
    expect(minimapLayout(100, 140, 48, 48)).toMatchObject({
      x: 0,
      y: 20,
      w: 100,
      h: 100,
    });
  });

  it("maps a click in the frame to the cell under it, clamped", () => {
    const at = minimapLayout(192, 192, 48, 48); // 4 px per cell
    expect(minimapCell(at, 48, 48, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(minimapCell(at, 48, 48, 9, 13)).toEqual({ x: 2, y: 3 });
    expect(minimapCell(at, 48, 48, 191.9, 191.9)).toEqual({ x: 47, y: 47 });
    expect(minimapCell(at, 48, 48, 500, -20)).toEqual({ x: 47, y: 0 });
    // Letterbox: a click above the map goes to the top row.
    const wide = minimapLayout(200, 200, 72, 36);
    expect(minimapCell(wide, 72, 36, 100, 10)).toEqual({ x: 36, y: 0 });
    expect(minimapCell(wide, 72, 36, 100, 100)).toEqual({ x: 36, y: 18 });
  });
});
