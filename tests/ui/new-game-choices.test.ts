/**
 * What the New game screen keeps (bead border_marches-bzc.322.5): the
 * address first, then what the browser remembers, then the defaults; and
 * the game the choices make.
 */
import { describe, expect, it } from "vitest";
import { NewGameChoices, readWaterSetting } from "../../src/ui/setup.ts";
import {
  cycleFaction,
  giveFaction,
  readSeats,
  takeSeat,
} from "../../src/ui/seats.ts";

function storage() {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
}
const choices = (address = "", store = storage()) =>
  new NewGameChoices(new URLSearchParams(address), store);

describe("the choices for a new game", () => {
  it("are a playable game before anything is chosen", () => {
    const c = choices();
    const s = c.setup();
    expect(s).toMatchObject({
      size: "M",
      players: 2,
      seat: 0,
      faction: "humans",
      difficulty: "normal",
      water: "none",
    });
    expect(s.map).toBeUndefined();
    expect(Number.isInteger(s.seed)).toBe(true);
    expect(c.seed).toBe(s.seed);
  });

  it("take everything the address says", () => {
    const c = choices(
      "seed=42&size=l&players=4&water=islands&difficulty=hard&seat=2&factions=undead,random,goblins,candy",
    );
    expect(c.setup()).toEqual({
      seed: 42,
      size: "L",
      players: 4,
      seat: 2,
      faction: "goblins",
      factions: ["undead", "random", "goblins", "candy"],
      difficulty: "hard",
      water: "islands",
    });
    expect(choices("map=quartered-crown").setup().map).toBe("quartered-crown");
    expect(choices("map=nowhere").setup().map).toBeUndefined();
  });

  it("keep a map's locks", () => {
    const c = choices(
      "map=quartered-crown&factions=humans,undead,candy,dwarves&seat=3&locks=goblins,,,ai",
    );
    expect(c.seating.factions[0]).toBe("goblins");
    expect(c.seating.human).not.toBe(3);
    expect(giveFaction(c.seating, 0, "candy", c.locks)).toEqual(c.seating);
    expect(giveFaction(c.seating, 1, "candy", c.locks).factions[1]).toBe(
      "candy",
    );
  });

  it("remember seats and water for the next visit", () => {
    const store = storage();
    const c = choices("players=3", store);
    c.setSeating(takeSeat(cycleFaction(c.seating, 1, 1), 1));
    expect(readSeats(store)?.human).toBe(1);
    expect(c.setWater("coast")).toBe(true);
    expect(readWaterSetting(store)).toBe("coast");
    const again = choices("players=3", store);
    expect(again.seating).toEqual(c.seating);
    expect(again.water).toBe("coast");
  });

  it("give a small map fewer players and no islands", () => {
    const c = choices("players=4");
    const four = c.seating.factions;
    c.setSize("S");
    expect(c.players).toBe(3);
    expect(c.setWater("islands")).toBe(false);
    // The fourth seat comes back as it was.
    c.setSize("M");
    c.setPlayers(4);
    expect(c.seating.factions).toEqual(four);
  });

  it("carry you over to another map, and each map keeps its seats", () => {
    const c = choices();
    c.setSeating(giveFaction(c.seating, 0, "dwarves"));
    c.setMap("keepers-toll");
    expect(c.seating.factions[c.seating.human]).toBe("dwarves");
    c.setSeating(giveFaction(c.seating, c.seating.human, "candy"));
    c.setMap(null);
    expect(c.seating.factions[0]).toBe("dwarves");
    c.setMap("keepers-toll");
    expect(c.seating.factions[c.seating.human]).toBe("candy");
  });

  it("draw a new seed for a game when what is typed is no number", () => {
    const c = choices("seed=9");
    expect(c.setup().seed).toBe(9);
    c.seedText = "a word";
    expect(c.seed).toBeNull();
    expect(Number.isInteger(c.setup().seed)).toBe(true);
  });
});
