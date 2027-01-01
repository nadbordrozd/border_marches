/**
 * The Grand Tour (bead bzc.289), the demo map: six towns, one of each
 * faction, all the player's, each with a hero at home; a treasury for
 * everything, any number of buildings a day and one command that finishes a
 * town; no rival and no end. The usual rules hold on every other map.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import {
  build,
  buildStatus,
  endTurn,
  finishTown,
  heroInTownOf,
  recruitAllPlan,
  townDock,
  type GameState,
} from "../../src/core/game/index.ts";
import { ok } from "../core/game/helpers.ts";
import { DAY_MP, travelCosts } from "../../src/core/map/fairness.ts";
import {
  MATCH_MAPS,
  NAMED_MAPS,
  buildNamedMap,
} from "../../src/core/map/named.ts";
import { validateMap } from "../../src/core/map/types.ts";
import { getCreature } from "../../src/data/creatures.ts";
import { playableFactions, townTree } from "../../src/data/factions.ts";
import { findHeroDef } from "../../src/data/players.ts";
import type { FactionId } from "../../src/data/types.ts";
import { createGame, namedMapHint, playerSetups } from "../../src/ui/setup.ts";
import { readSave, saveGame, type SaveStorage } from "../../src/ui/save.ts";
import { buildAction, buildRule } from "../../src/ui/town-build.ts";
import { buildSummary } from "../../src/ui/town-hall.ts";

const FACTIONS = playableFactions().map((f) => f.id);
const map = buildNamedMap("grand-tour");
const game = (faction: FactionId = "humans", id = "grand-tour"): GameState =>
  createGame({ seed: 7, size: "M", players: 2, faction, map: id });
const homes = (s: GameState) =>
  Object.values(s.towns).filter((t) => t.owner === 0);
const fv = (
  stacks: ReadonlyArray<{ creature: string; count: number } | null>,
) =>
  stacks.reduce(
    (n, s) =>
      s === null
        ? n
        : n +
          s.count *
            getCreature(s.creature as Parameters<typeof getCreature>[0])
              .fightValue,
    0,
  );

function memory(): SaveStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("The Grand Tour", { timeout: HEAVY_TIMEOUT }, () => {
  it("is the last named map, marked as a demo and kept out of the matches", () => {
    const def = NAMED_MAPS.at(-1)!;
    expect(def.id).toBe("grand-tour");
    expect(namedMapHint(def)).toMatch(/^Demo/);
    expect(NAMED_MAPS.filter((m) => m.demo !== undefined)).toEqual([def]);
    expect(MATCH_MAPS).toEqual(NAMED_MAPS.slice(0, -1));
  });

  it("builds the same valid map every time", () => {
    expect(validateMap(map)).toEqual([]);
    expect(JSON.stringify(buildNamedMap("grand-tour"))).toBe(
      JSON.stringify(map),
    );
  });

  it.each(FACTIONS.map((f) => [f]))(
    "gives one town and one hero of every faction, whoever is picked (%s)",
    (picked) => {
      const setup = {
        seed: 7,
        size: "M",
        players: 2,
        faction: picked,
      } as const;
      expect(playerSetups({ ...setup, map: "grand-tour" })).toEqual([
        { kind: "human", faction: picked },
      ]);
      const s = game(picked);
      expect(s.players).toHaveLength(1);
      expect(
        homes(s)
          .map((t) => t.faction)
          .sort(),
      ).toEqual([...FACTIONS].sort());
      expect(s.heroes).toHaveLength(6);
      expect(new Set(s.heroes.map((h) => h.id)).size).toBe(6);
      for (const t of homes(s)) {
        // Bare, as any start town.
        const tree = townTree(t.faction)!;
        expect(t.buildings).toEqual(
          tree.order.filter((b) => tree.buildings[b]?.startBuilt === true),
        );
        const hero = heroInTownOf(s, t);
        expect(findHeroDef(hero!.defId)?.faction, t.name).toBe(t.faction);
      }
      // The game opens on the picked faction's hero.
      expect(findHeroDef(s.heroes[0]!.defId)?.faction).toBe(picked);
      expect(s.players[0]!.explored.every((e) => e)).toBe(true);
    },
  );

  it("keeps the towns within about two days of each other, on the coast but one", () => {
    const towns = map.objects.filter((o) => o.data["home"] === true);
    expect(towns).toHaveLength(6);
    for (const a of towns) {
      const d = travelCosts(map, a.x, a.y);
      for (const b of towns)
        expect((d[b.y * map.width + b.x] ?? Infinity) / DAY_MP).toBeLessThan(
          2.2,
        );
    }
    expect(towns.filter((t) => townDock(map, t.id) !== null)).toHaveLength(5);
  });

  it("camps one weak band near each town, a third of its hero's army at most", () => {
    const s = game();
    const bands = Object.values(s.monsters);
    expect(bands).toHaveLength(6);
    for (const t of homes(s)) {
      const hero = heroInTownOf(s, t)!;
      const near = bands.filter(
        (m) => Math.max(Math.abs(m.x - hero.x), Math.abs(m.y - hero.y)) <= 5,
      );
      expect(near, t.name).toHaveLength(1);
      expect(fv(near)).toBeLessThan(fv(hero.army) / 3);
    }
  });

  it("raises every building of all six towns in one day, on the treasury", () => {
    let s = game();
    for (const t of homes(s)) {
      for (;;) {
        const next = townTree(t.faction)!.order.find(
          (b) => buildStatus(s, t.id, b) === "ok",
        );
        if (next === undefined) break;
        s = ok(build(s, t.id, next)).state;
        expect(s.towns[t.id]!.builtToday).toBe(false);
      }
      expect(buildSummary(s, s.towns[t.id]!).text, t.name).toBe("All built");
    }
    expect(s.day).toBe(1);
    // And everyone waiting can be hired as well.
    for (const t of homes(s)) {
      const plan = recruitAllPlan(s, t.id);
      const waiting = Object.values(s.towns[t.id]!.dwellings).reduce(
        (n, d) => n + d.available,
        0,
      );
      expect(plan.steps.reduce((n, x) => n + x.count, 0)).toBe(waiting);
    }
  });

  it("still asks for what a building needs", () => {
    const s = game();
    const t = homes(s).find((x) => x.faction === "humans")!;
    expect(buildStatus(s, t.id, "city-hall")).toBe("requirements");
    expect(build(s, t.id, "city-hall").ok).toBe(false);
  });

  it("finishes a town at a stroke, for nothing", () => {
    let s = game();
    const before = s.players[0]!.resources;
    for (const t of homes(s)) {
      s = ok(finishTown(s, t.id)).state;
      const done = s.towns[t.id]!;
      const missing = townTree(t.faction)!.order.filter(
        (b) => !done.buildings.includes(b),
      );
      // The inland town has no harbour.
      expect(missing, t.name).toHaveLength(
        townDock(s.map, t.id) === null ? 3 : 0,
      );
      expect(buildSummary(s, done).text).toBe("All built");
    }
    expect(s.players[0]!.resources).toEqual(before);
  });

  it("goes on: no goal, no rival, day after day", () => {
    let s = game();
    expect(s.scenario).toBeNull();
    for (let d = 2; d <= 4; d++) {
      s = ok(endTurn(s)).state;
      expect([s.day, s.status, s.currentPlayer]).toEqual([d, "playing", 0]);
    }
    // Even with the Warlord's Hold taken.
    const hold = Object.values(s.towns).find((t) => t.isHold)!;
    s = { ...s, towns: { ...s.towns, [hold.id]: { ...hold, owner: 0 } } };
    expect(ok(endTurn(s)).state.status).toBe("playing");
  });

  it("keeps its rules through a save", () => {
    const storage = memory();
    expect(saveGame(storage, game("goblins"))).toBe(true);
    const read = readSave(storage);
    if (read.kind !== "ok") throw new Error(read.kind);
    const t = homes(read.state)[0]!;
    let s = ok(build(read.state, t.id, "town-hall")).state;
    s = ok(build(s, t.id, "marketplace")).state;
    expect(buildRule(s, s.towns[t.id]!)).toMatch(/as much as you like/);
    expect(ok(finishTown(s, t.id)).state.towns[t.id]!.buildings).toContain(
      "city-hall",
    );
  });
});

describe("every other map", { timeout: HEAVY_TIMEOUT }, () => {
  it("still builds once a day and finishes no town", () => {
    const s0 = game("humans", "keepers-toll");
    expect(homes(s0)).toHaveLength(1);
    const t = homes(s0)[0]!;
    expect(buildRule(s0, t)).toBe("Each town can raise one building a day.");
    const s = ok(build(s0, t.id, "town-hall")).state;
    expect(buildStatus(s, t.id, "marketplace")).toBe("built-today");
    expect(build(s, t.id, "marketplace").ok).toBe(false);
    expect(buildAction(s, s.towns[t.id]!, "marketplace").choice).toBeNull();
    expect(finishTown(s, t.id).ok).toBe(false);
  });
});
