/**
 * The naval layer on the adventure screen (bead bzc.149): ships as drawn
 * (also mid-walk), the path preview's anchor and landing marks, the ship
 * hover card and the points left on a mixed path.
 */
import { describe, expect, it } from "vitest";
import {
  findPath,
  moveHeroAlong,
  type GameState,
} from "../../src/core/game/index.ts";
import {
  pathMarkers,
  LANDING_LABEL,
} from "../../src/render/map/path-markers.ts";
import { SHIP_ART } from "../../src/assets/map-objects.ts";
import { OWNER_FLAG } from "../../src/assets/owner-flag.ts";
import { compareEntries } from "../../src/render/map/scene.ts";
import {
  artSprite,
  shipEntries,
  shipLook,
} from "../../src/render/map/ship-art.ts";
import { pathSummary } from "../../src/ui/hints.ts";
import { mapCard } from "../../src/ui/map-card.ts";
import { displayObjects } from "../../src/ui/objects.ts";
import {
  carriedAtStart,
  carryStep,
  mapShips,
  shipCalledLine,
} from "../../src/ui/ships.ts";
import { ok } from "../core/game/helpers.ts";
import { STRAIT, boat, navalGame } from "../core/game/naval-helpers.ts";

function game(): GameState {
  const s = navalGame(STRAIT, [], [boat("boat-1", 5, 5)]);
  return {
    ...s,
    heroes: s.heroes.map((h) => ({
      ...h,
      mp: 1500,
      maxMp: 1500,
      seaMaxMp: 1500,
    })),
  };
}

describe("ships as drawn", () => {
  it("draws moored ships grey and not as map objects", () => {
    const s = game();
    expect(mapShips(s, [])).toEqual([{ id: "ship-1", x: 5, y: 5 }]);
    expect(displayObjects(s).some((o) => o.kind === "boat")).toBe(false);
  });

  it("carries the boarded ship along a walk and leaves it on landing", () => {
    const s = game();
    const hero = s.heroes[0]!;
    let carried = carriedAtStart(s, hero);
    expect(carried).toBeNull();
    carried = carryStep(s, carried, 5, 5);
    expect(carried).toEqual({ shipId: "ship-1", x: 5, y: 5 });
    carried = carryStep(s, carried, 6, 5);
    expect(carried).toEqual({ shipId: "ship-1", x: 6, y: 5 });
    const moved = new Map([["ship-1", { x: 6, y: 5 }]]);
    expect(mapShips(s, [{ id: hero.id, x: 6, y: 5 }], moved)).toEqual([
      { id: "ship-1", x: 6, y: 5, heroId: hero.id },
    ]);
    expect(carryStep(s, carried, 15, 5)).toBeNull();
  });

  it("colours a ship with its owner once a hero takes it", () => {
    const s = ok(moveHeroAlong(game(), "hero-0", [{ x: 5, y: 5 }])).state;
    const [ship] = mapShips(s, [{ id: "hero-0", x: 5, y: 5 }]);
    expect(ship).toMatchObject({ heroId: "hero-0" });
    expect(typeof ship?.colour).toBe("string");
  });
});

describe("the path preview at sea", () => {
  it("marks a boarding with an anchor and a day-ending landing", () => {
    const s = game();
    const path = findPath(s, "hero-0", 17, 5, { ignoreFog: true })!;
    const markers = pathMarkers(
      path.steps.map((st) => ({
        x: st.x,
        y: st.y,
        reachable: st.day === 0,
        ...(st.board === undefined ? {} : { board: true }),
        ...(st.endsDay === true ? { landEndsDay: true } : {}),
      })),
      { x: 4, y: 5 },
    );
    const centres = markers.filter(
      (m) => m.cx === m.cell.x + 0.5 && m.cy === m.cell.y + 0.5,
    );
    expect(centres.find((m) => m.cell.x === 5)?.kind).toBe("anchor");
    const landing = centres.find((m) => m.cell.x === 15);
    expect(landing).toMatchObject({ kind: "landing", label: LANDING_LABEL });
  });

  it("tells the points left from the exact conversions", () => {
    const s = game();
    const path = findPath(s, "hero-0", 12, 5, { ignoreFog: true })!;
    // 100 to board, 1400 sea points, seven sea steps: 700 left today.
    expect(pathSummary(path, s.heroes[0]!)).toMatchObject({
      days: 0,
      left: 700,
    });
  });
});

describe("the ship hover card", () => {
  it("names a moored boat and how to board it", () => {
    const s = game();
    const card = mapCard(s, 0, 5, 5, "hero-0")!;
    expect(card.title).toBe("Moored Boat");
    expect(card.subtitle).toBe("Neutral · moored");
    expect(card.lines.some((l) => l.kind === "path")).toBe(true);
  });

  it("shows the hero's card, with sea moves, when it is aboard", () => {
    const s = ok(moveHeroAlong(game(), "hero-0", [{ x: 5, y: 5 }])).state;
    const card = mapCard(s, 0, 5, 5, "hero-0")!;
    expect(card.subtitle).toContain("aboard a ship");
    expect(
      card.lines.some(
        (l) => l.kind === "text" && l.text.includes("/ 1500 at sea"),
      ),
    ).toBe(true);
  });

  it("calls open sea the sea", () => {
    const card = mapCard(game(), 0, 8, 8, "hero-0")!;
    expect(card.title).toBe("Sea");
  });
});

describe("the log line of Call the Boat (bead bzc.159)", () => {
  const event = {
    type: "ship-called",
    heroId: "hero-0",
    shipId: "ship-1",
    x: 5,
    y: 5,
    built: false,
  } as const;

  it("says what came to the player's own hero, with a new boat's price", () => {
    const s = game();
    const name = s.heroes[0]!.name;
    expect(shipCalledLine(s, event, 0)).toEqual({
      text: `${name} calls the boat: it sails up alongside`,
      quiet: false,
    });
    expect(shipCalledLine(s, { ...event, built: true }, 0)?.text).toBe(
      `${name} calls for a boat: a new one is built alongside (1000 gold, 10 wood)`,
    );
  });

  it("tells of another player's boat only on explored water, quietly", () => {
    const s = game();
    const other = 1;
    const seen = (explored: boolean): GameState => ({
      ...s,
      players: [
        s.players[0]!,
        {
          ...s.players[0]!,
          id: other,
          explored: s.players[0]!.explored.map(() => explored),
        },
      ],
    });
    expect(shipCalledLine(seen(false), event, other)).toBeNull();
    const line = shipCalledLine(seen(true), event, other);
    expect(line?.quiet).toBe(true);
    expect(line?.text).toMatch(/ calls a boat$/);
  });
});

describe("the ship's owner flag (bead bzc.192)", () => {
  const flown = { colour: "#d8402f", cell: "ship:ship-1" };

  it("flies the owner flag from the masthead, sailing and moored", () => {
    for (const look of ["sailing", "moored"] as const) {
      const art = SHIP_ART[look];
      const mast = art.mast;
      if (mast === null) throw new Error(`${look}: no mast`);
      const [ship, flag] = shipEntries(artSprite(art), 5, 6, undefined, flown);
      const hull = ship?.sprites[0];
      const op = flag?.sprites[0];
      if (hull === undefined || op === undefined) throw new Error("no flag");
      // The art as it is: no tinted copy, the sail keeps its colour.
      expect(hull.key).toBe(art.asset.key);
      expect(op.key).toBe(OWNER_FLAG.key);
      expect(op.flag).toEqual(flown);
      expect(op.dx + OWNER_FLAG.poleX).toBe(hull.dx + mast.x);
      expect(op.dy + op.sh - 1).toBe(hull.dy + mast.y);
      // The flag rises over its own ship.
      expect(op.dy).toBeLessThan(hull.dy);
      expect(
        [...shipEntries(artSprite(art), 5, 6, undefined, flown)]
          .sort(compareEntries)
          .map((e) => e.sprites[0]?.key),
      ).toEqual([art.asset.key, OWNER_FLAG.key]);
    }
  });

  it("moves with the hero aboard", () => {
    const entries = shipEntries(
      artSprite(SHIP_ART.sailing),
      5,
      6,
      "hero-0",
      flown,
    );
    expect(entries.map((e) => e.objectId)).toEqual(["hero-0", "hero-0"]);
  });

  it("flies none on an unowned boat or the pirate ship", () => {
    expect(shipEntries(artSprite(SHIP_ART.moored), 5, 6)).toHaveLength(1);
    expect(SHIP_ART.pirate.mast).toBeNull();
    expect(
      shipEntries(artSprite(SHIP_ART.pirate), 5, 6, undefined, flown),
    ).toHaveLength(1);
  });

  it("looks sailing with a hero aboard, moored without", () => {
    expect(shipLook(true)).toBe("sailing");
    expect(shipLook(false)).toBe("moored");
  });
});
