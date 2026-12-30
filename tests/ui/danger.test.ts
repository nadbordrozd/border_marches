// Who attacks a hero who goes there (bead border_marches-bzc.321.24): the
// card, the path on the map, the cursor and the status line say what the
// rules then do, over every kind of thing that can lie on a cell.
import { describe, expect, it } from "vitest";
import {
  findPath,
  moveHeroAlong,
  newGame,
  pathFight,
} from "../../src/core/game/index.ts";
import type { GameState, HeroState } from "../../src/core/game/index.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import type { MapObject } from "../../src/core/map/types.ts";
import { OBJECT_TYPES } from "../../src/data/objectTypes.ts";
import { pathMarkers } from "../../src/render/map/path-markers.ts";
import { ODDS_TEXT, battleOdds } from "../../src/ui/hints.ts";
import { mapCard } from "../../src/ui/map-card.ts";
import type { CardLine } from "../../src/ui/map-card.ts";
import { PLAN_OPTIONS, mapAction } from "../../src/ui/map-clicks.ts";
import { previewSteps } from "../../src/ui/path-preview.ts";
import {
  field,
  gameOn,
  mine,
  monster,
  ok,
  pickup,
  town,
} from "../core/game/helpers.ts";

const ME = "hero-0";
/** Where the thing lies, and the stack beside it. */
const AT = { x: 6, y: 3 };
const STACK = { creature: "goblin", count: 490 };

const me = (s: GameState): HeroState => s.heroes.find((h) => h.id === ME)!;
const plan = (s: GameState, x: number, y: number) =>
  findPath(s, ME, x, y, PLAN_OPTIONS);

function world(thing: MapObject[], watched: boolean): GameState {
  const stack = monster(
    "m",
    watched ? 7 : 10,
    watched ? 2 : 6,
    STACK.creature,
    STACK.count,
  );
  const s = gameOn(field(12, 7), [...thing, stack], 1, 3);
  me(s).mp = me(s).maxMp = 4000;
  return s;
}

const guardsOn = (lines: readonly CardLine[]) =>
  lines.find((l) => l.kind === "stacks" && l.label === "Guarded by");

/** Every kind of thing: the catalogue, and what stands outside it. */
const THINGS: Array<[string, MapObject[]]> = [
  ["bare ground", []],
  ["gold", [pickup("o", AT.x, AT.y, { resource: "gold", amount: 800 })]],
  ["a chest", [pickup("o", AT.x, AT.y, { chest: true })]],
  [
    "a chest with an artifact",
    [pickup("o", AT.x, AT.y, { chest: true, artifact: "tin-sabre" })],
  ],
  ["a mine", [mine("o", AT.x, AT.y, "ore")]],
  ["an own town", [town("o", AT.x, AT.y, 0)]],
  ["a neutral town", [town("o", AT.x, AT.y, null)]],
  // The catalogue (its piles and chests are above; a boat floats).
  ...Object.entries(OBJECT_TYPES)
    .filter(([, def]) => def.kind !== "pickup" && def.kind !== "boat")
    .map(([type, def]): [string, MapObject[]] => [
      type,
      [
        {
          id: "o",
          kind: def.kind,
          ...AT,
          footprint: { w: 1, h: 1 },
          blocked: [],
          data: {
            type,
            ...(def.kind === "mine" ? { resource: "ore" } : {}),
            artifact: "tin-sabre",
            spell: "regrow",
          },
        },
      ],
    ]),
];

describe("who attacks on a cell", () => {
  it.each(THINGS)("%s: every place says what the rules do", (_name, thing) => {
    const s = world(thing, true);
    const card = mapCard(s, 0, AT.x, AT.y, ME)!;
    expect(guardsOn(card.lines)).toMatchObject({ stacks: [STACK] });
    // The threat counts everything there is to beat (a garrison too).
    const threat = card.lines.find((l) => l.kind === "threat");
    expect(threat?.foes).toContainEqual(expect.objectContaining(STACK));
    expect(threat?.word).toBe(ODDS_TEXT.deadly);
    expect(battleOdds(me(s), threat?.foes ?? []).odds).toBe("deadly");
    const path = plan(s, AT.x, AT.y);
    // A closed gate: no way there, but the card has warned.
    if (path === null) return;
    // The walk itself: the stack the card named attacks.
    const { state } = ok(moveHeroAlong(s, ME, path.steps));
    expect(state.pendingBattle).toMatchObject({
      kind: "monster",
      objectId: "m",
    });
    const action = mapAction({
      state: s,
      player: 0,
      heroId: ME,
      ...AT,
      planned: null,
      aiming: null,
    });
    expect(action.cursor).toBe("attack");
    expect(action.text).toMatch(/490 Goblins.*deadly/);
    const planned = mapAction({
      state: s,
      player: 0,
      heroId: ME,
      ...AT,
      planned: AT,
      aiming: null,
    });
    expect(planned.text).toBe(
      "Fight 490 Goblins first (deadly). Click again to attack.",
    );
    // Red from the step the hero is stopped on, swords and words there.
    const steps = previewSteps(s, me(s), path);
    const fight = pathFight(s, ME, path.steps)!;
    expect(steps.map((q) => q.danger === true)).toEqual(
      path.steps.map((_, i) => i >= fight.step),
    );
    const marks = pathMarkers(steps, me(s));
    expect(marks.filter((m) => m.kind === "fight")).toMatchObject([
      { label: "Deadly: 490 Goblins", tone: "bad", reachable: false },
    ]);
    expect(marks[0]?.reachable).toBe(true);
  });

  it.each(THINGS)("%s: calm with nobody beside it", (_name, thing) => {
    const s = world(thing, false);
    const card = mapCard(s, 0, AT.x, AT.y, ME)!;
    expect(guardsOn(card.lines)).toBeUndefined();
    const path = plan(s, AT.x, AT.y);
    if (path === null) return;
    expect(pathFight(s, ME, path.steps)).toBeNull();
    expect(previewSteps(s, me(s), path).some((q) => q.danger)).toBe(false);
  });

  it("warns without a selected hero, and not of a stack at peace", () => {
    const s = world([], true);
    expect(guardsOn(mapCard(s, 0, AT.x, AT.y)!.lines)).toBeUndefined();
    const gold = pickup("o", AT.x, AT.y, { resource: "gold", amount: 800 });
    const g = world([gold], true);
    expect(guardsOn(mapCard(g, 0, AT.x, AT.y)!.lines)).toBeDefined();
    // Parley today: no zone of control against this hero, and calm words.
    g.magic = {
      heroes: { [ME]: { castToday: [], parleyDay: g.day, parley: ["m"] } },
    };
    expect(guardsOn(mapCard(g, 0, AT.x, AT.y, ME)!.lines)).toBeUndefined();
    expect(pathFight(g, ME, plan(g, AT.x, AT.y)!.steps)).toBeNull();
  });

  it("names every stack that attacks in turn, the first one first", () => {
    const s = gameOn(
      field(12, 7),
      [monster("weak", 7, 3, "goblin", 2), monster("big", 6, 1, "troll", 60)],
      1,
      3,
    );
    // The hero goes for the two goblins from a cell the trolls watch too.
    const path = plan(s, 7, 3)!;
    const stand = path.steps.at(-2)!;
    const fight = pathFight(s, ME, path.steps)!;
    const near = Math.max(Math.abs(stand.x - 6), Math.abs(stand.y - 1)) <= 1;
    expect(fight.monsters).toEqual(near ? ["weak", "big"] : ["weak"]);
    // Bare ground that both watch.
    const both = pathFight(s, ME, plan(s, 6, 2)!.steps)!;
    expect(both.monsters).toEqual(["weak", "big"]);
    const card = mapCard(s, 0, 6, 2, ME)!;
    expect(guardsOn(card.lines)).toMatchObject({
      stacks: [{ creature: "goblin" }, { creature: "troll" }],
    });
  });

  it("agrees with the walk round every stack of a generated map", () => {
    const s = newGame(generateMap(11, { size: "S" }));
    for (const p of s.players) p.explored.fill(true);
    me(s).mp = me(s).maxMp = 100000;
    let fights = 0;
    for (const m of Object.values(s.monsters).slice(0, 14))
      for (const [dx, dy] of [
        [0, 0],
        [-1, 0],
        [1, 1],
        [0, -1],
        [2, 0],
      ] as const) {
        const path = plan(s, m.x + dx, m.y + dy);
        if (path === null) continue;
        const said = pathFight(s, ME, path.steps);
        const { state } = ok(moveHeroAlong(s, ME, path.steps));
        const battle = state.pendingBattle;
        const met =
          battle?.kind === "monster" || battle?.kind === "hero"
            ? battle.objectId
            : null;
        expect(said?.heroId ?? said?.monsters[0] ?? null).toBe(met);
        if (met !== null) fights++;
      }
    expect(fights).toBeGreaterThan(20);
  });
});
