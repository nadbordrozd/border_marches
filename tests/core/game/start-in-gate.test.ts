// The first hero of a player stands in its town's gate, as in Heroes (bead
// border_marches-bzc.321.11): for the human, the computer player, on the
// Grand Tour, under attack, and on the first day's walk.
import { describe, expect, it } from "vitest";
import { AdventureAi } from "../../../src/core/ai/adventure-ai.ts";
import {
  applyAction,
  battleSetup,
  findPath,
  heroInTownOf,
  heroesOf,
  moveHeroAlong,
  newGame,
  takeGarrison,
  townsOf,
} from "../../../src/core/game/index.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import { DAY_MP, startTownsOf } from "../../../src/core/map/fairness.ts";
import { FIRST_FIGHT_DAYS } from "../../../src/core/map/gen/first-fights.ts";
import { FIRST_FIGHT } from "../../../src/core/map/guard-roll.ts";
import { MATCH_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { buildMap, errorOf, field, heroStart, ok, town } from "./helpers.ts";

const four = generateMap(3, { size: "M", players: 4 });

/** Two towns with their starts just south of the gates, ten cells apart. */
const duel = (): GameState =>
  newGame(
    buildMap(field(14, 6), [
      town("t0", 1, 2, 0),
      heroStart(1, 3, 0),
      town("t1", 11, 2, 1),
      heroStart(11, 3, 1),
    ]),
  );

describe("the first hero", { timeout: HEAVY_TIMEOUT }, () => {
  it("stands in the gate of its town in every seat, with a whole day", () => {
    for (const players of [2, 4]) {
      const s = newGame(four, {
        players: Array.from({ length: players }, (_, i) => ({
          kind: i === 0 ? ("human" as const) : ("ai" as const),
          faction: "humans" as const,
        })),
      });
      for (const p of s.players) {
        const hero = heroesOf(s, p.id)[0]!;
        const home = townsOf(s, p.id)[0]!;
        expect(heroInTownOf(s, home)?.id, `seat ${p.id}`).toBe(hero.id);
        expect(hero.mp).toBe(hero.maxMp);
      }
    }
  });

  it("walks out on the first day for one step", () => {
    const s = duel();
    const path = findPath(s, "hero-0", 1, 3)!;
    expect(path.steps).toHaveLength(1);
    const out = ok(moveHeroAlong(s, "hero-0", path.steps)).state;
    const hero = heroesOf(out, 0)[0]!;
    expect([hero.x, hero.y]).toEqual([1, 3]);
    expect(hero.mp).toBe(hero.maxMp - 100);
    expect(heroInTownOf(out, out.towns["t0"]!)).toBeUndefined();
  });

  it("keeps the map's own cell when its town is not beside it", () => {
    const s = newGame(
      buildMap(field(10, 4), [town("t0", 8, 1, 0), heroStart(1, 1)]),
    );
    expect([s.heroes[0]!.x, s.heroes[0]!.y]).toEqual([1, 1]);
  });

  it("of every town of the Grand Tour stands in that town", () => {
    const s = newGame(buildNamedMap("grand-tour"), 1);
    const homes = townsOf(s, 0);
    expect(homes).toHaveLength(6);
    expect(new Set(homes.map((t) => heroInTownOf(s, t)?.id)).size).toBe(6);
  });
});

describe("from the gate, the start's first fights", () => {
  // Beads bzc.321.5 and bzc.325.4 (three a start where they fit) measure them
  // on the map; this walks the real hero there.
  const seats = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      kind: i === 0 ? ("human" as const) : ("ai" as const),
      faction: "humans" as const,
    }));
  const maps = [
    ...MATCH_MAPS.map((def) => ({ label: def.id, map: buildNamedMap(def) })),
    ...(["S", "SM"] as const).map((size) => ({
      label: size,
      map: generateMap(1, { size, activePlayers: 4 }),
    })),
  ];

  it.each(maps)(
    "are reached past no other fight: $label",
    ({ map }) => {
      const starts = startTownsOf(map).length;
      const s = newGame(map, { players: seats(starts) });
      const fights = s.map.objects.filter((o) => o.data[FIRST_FIGHT] === true);
      expect(fights.length).toBeGreaterThan(2 * starts);
      expect(fights.length).toBeLessThanOrEqual(3 * starts);
      // What lies on the way is picked up or visited in passing.
      s.collected = s.map.objects
        .filter((o) =>
          ["pickup", "artifact", "site", "dwelling"].includes(o.kind),
        )
        .map((o) => o.id);
      const taken = new Set<string>();
      for (const p of s.players) {
        const hero = heroesOf(s, p.id)[0]!;
        expect(heroInTownOf(s, townsOf(s, p.id)[0]!)?.id).toBe(hero.id);
        // findPath gives no way through another stack's ground.
        const near = fights.filter((o) => {
          const path = findPath(s, hero.id, o.x, o.y, { ignoreFog: true });
          return (path?.total ?? Infinity) < FIRST_FIGHT_DAYS * DAY_MP + 900;
        });
        expect(near.length, `seat ${p.id}`).toBeGreaterThanOrEqual(2);
        for (const o of near) taken.add(o.id);
      }
      expect(taken.size).toBe(fights.length);
    },
    HEAVY_TIMEOUT,
  );
});

describe("a rival at the gate", () => {
  it("fights the hero in it behind the town's walls", () => {
    const s = duel();
    s.towns["t0"]!.buildings.push("fort-1");
    const foe = heroesOf(s, 1)[0]!;
    foe.x = 1;
    foe.y = 3;
    s.currentPlayer = 1;
    const at = ok(moveHeroAlong(s, foe.id, [{ x: 1, y: 2 }])).state;
    expect(at.pendingBattle).toMatchObject({
      kind: "hero",
      objectId: "hero-0",
      heroId: foe.id,
      townId: "t0",
    });
    expect(battleSetup(at)?.siege).toBeDefined();
  });

  it("is never the town's visitor and cannot take its troops", () => {
    const s = duel();
    s.heroes = s.heroes.filter((h) => h.owner === 1);
    s.heroes[0]!.x = 1;
    s.heroes[0]!.y = 2;
    expect(heroInTownOf(s, s.towns["t0"]!)).toBeUndefined();
    expect(errorOf(takeGarrison(s, "t0"))).toBe("not-in-town");
    s.currentPlayer = 1;
    expect(takeGarrison(s, "t0").ok).toBe(false);
  });
});

describe("the computer player", { timeout: HEAVY_TIMEOUT }, () => {
  it("takes its troops, frees the gate and still hires on day 1", () => {
    let s = newGame(generateMap(3, { size: "S", players: 2 }), {
      players: [
        { kind: "ai", faction: "goblins" },
        { kind: "ai", faction: "humans" },
      ],
    });
    const ai = new AdventureAi();
    const first = heroesOf(s, 0)[0]!;
    const size = (): number =>
      s.heroes
        .find((h) => h.id === first.id)!
        .army.reduce((n, x) => n + (x?.count ?? 0), 0);
    const before = size();
    const done: string[] = [];
    // Its decisions up to the hire: no battle, no other player's turn.
    while (done.length < 12 && done.at(-1) !== "hire") {
      const action = ai.decide(s, 0);
      done.push(action.type);
      s = ok(applyAction(s, action)).state;
      expect(s.pendingBattle).toBeNull();
    }
    expect(done.at(-1)).toBe("hire");
    expect(done).toContain("move");
    expect(s.day).toBe(1);
    expect(heroesOf(s, 0)).toHaveLength(2);
    expect(size()).toBeGreaterThan(before);
  });
});
