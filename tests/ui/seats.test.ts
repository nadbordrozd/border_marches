/**
 * The seats of a new game (bead bzc.292): who plays which colour with which
 * faction, what a click changes, what a map locks and what is remembered.
 */
import { describe, expect, it } from "vitest";
import { resolveFactions } from "../../src/core/game/index.ts";
import {
  NAMED_MAPS,
  findNamedMap,
  type NamedMapDef,
} from "../../src/core/map/named.ts";
import { playableFactions } from "../../src/data/factions.ts";
import {
  SEATS_SETTING_KEY,
  applyLocks,
  cycleFaction,
  defaultSeating,
  factionLockLine,
  kindLocked,
  kindLockLine,
  locksFromAddress,
  openSeats,
  pressShield,
  readSeats,
  resizeSeating,
  seatChoices,
  seatingFromAddress,
  seatSetups,
  takeSeat,
  writeSeats,
  type Seating,
} from "../../src/ui/seats.ts";

const four: Seating = {
  human: 0,
  factions: ["humans", "undead", "goblins", "candy"],
};

describe("a press on a shield", () => {
  it("takes another player's seat first, then changes its faction", () => {
    const taken = pressShield(four, 2);
    expect(taken).toEqual({ human: 2, factions: four.factions });
    const turned = pressShield(taken, 2);
    expect(turned).toEqual(cycleFaction(taken, 2, 1));
    expect(turned.factions[2]).not.toBe("goblins");
    expect(turned.human).toBe(2);
  });

  it("changes the faction at once where the seat cannot be taken", () => {
    const locks = [null, { kind: "ai" }, { faction: "goblins" }] as const;
    expect(pressShield(four, 1, locks)).toEqual(cycleFaction(four, 1, 1));
    // A seat with a fixed faction may still be played.
    const taken = pressShield(four, 2, locks);
    expect(taken.human).toBe(2);
    expect(pressShield(taken, 2, locks)).toBe(taken);
  });
});

describe("the seats before anything is picked", () => {
  it("seats a named map's factions, the human's swapped into its seat", () => {
    const crown = findNamedMap("quartered-crown")!.factions;
    expect(crown).toEqual(["humans", "goblins", "lost-world", "undead"]);
    expect(defaultSeating(crown, 0, "humans").factions).toEqual(crown);
    expect(defaultSeating(crown, 2, "undead")).toEqual({
      human: 2,
      factions: ["humans", "goblins", "undead", "lost-world"],
    });
    // A faction no seat has, or Random, takes the place of the seat's own.
    expect(defaultSeating(crown, 1, "candy").factions).toEqual([
      "humans",
      "candy",
      "lost-world",
      "undead",
    ]);
    expect(defaultSeating(crown, 3, "random").factions[3]).toBe("random");
    // A smaller map has no fourth seat.
    expect(defaultSeating(["humans", "undead"], 3, "humans").human).toBe(1);
  });

  it("gives the computers of a random map the factions after the human's", () => {
    expect(defaultSeating(4, 0, "candy").factions).toEqual([
      "candy",
      "dwarves",
      "lost-world",
      "humans",
    ]);
    expect(defaultSeating(4, 2, "undead").factions).toEqual([
      "candy",
      "dwarves",
      "undead",
      "goblins",
    ]);
  });

  it("follows the number of players", () => {
    expect(resizeSeating(four, 2).factions).toEqual(["humans", "undead"]);
    expect(resizeSeating(resizeSeating(four, 2), 4).factions).toEqual([
      "humans",
      "undead",
      "goblins",
      "candy",
    ]);
    // Purple goes: the human takes the last seat with its faction.
    expect(resizeSeating({ ...four, human: 3 }, 3)).toEqual({
      human: 2,
      factions: ["humans", "undead", "candy"],
    });
  });
});

describe("clicks", () => {
  it("cycle a crest through every faction, then Random, both ways", () => {
    expect(seatChoices()).toEqual([
      ...playableFactions().map((f) => f.id),
      "random",
    ]);
    let s = four;
    const seen = seatChoices().map(() => {
      s = cycleFaction(s, 1, 1);
      return s.factions[1];
    });
    expect(new Set(seen)).toEqual(new Set(seatChoices()));
    expect(s).toEqual(four);
    expect(cycleFaction(cycleFaction(four, 1, 1), 1, -1)).toEqual(four);
    expect(cycleFaction(four, 0, -1).factions[0]).toBe("random");
    // Repeats are fine, and no other seat changes.
    expect(cycleFaction(four, 0, 1).factions).toEqual([
      "undead",
      "undead",
      "goblins",
      "candy",
    ]);
  });

  it("move the human to another colour; the factions stay", () => {
    const s = takeSeat(four, 2);
    expect(s).toEqual({ ...four, human: 2 });
    expect(seatSetups(s)).toEqual([
      { kind: "ai", faction: "humans" },
      { kind: "ai", faction: "undead" },
      { kind: "human", faction: "goblins" },
      { kind: "ai", faction: "candy" },
    ]);
    expect(takeSeat(four, 7)).toBe(four);
  });
});

describe("what a map locks", () => {
  /** Red is always goblins, purple always a computer's. */
  const fixture: NamedMapDef = {
    ...findNamedMap("quartered-crown")!,
    locks: [{ faction: "goblins" }, null, null, { kind: "ai" }],
  };
  const locks = fixture.locks!;

  it("no shipped map locks a seat", () => {
    for (const m of NAMED_MAPS) expect(m.locks, m.id).toBeUndefined();
  });

  it("holds a faction and a computer's seat", () => {
    const s = applyLocks(defaultSeating(fixture.factions, 3, "candy"), locks);
    expect(s).toEqual({
      human: 0,
      factions: ["goblins", "goblins", "lost-world", "candy"],
    });
    expect(cycleFaction(s, 0, 1, locks)).toBe(s);
    expect(cycleFaction(s, 3, 1, locks)).not.toBe(s);
    expect(takeSeat(s, 3, locks)).toBe(s);
    expect(takeSeat(s, 1, locks).human).toBe(1);
    expect([0, 1, 2, 3].map((i) => kindLocked(s, i, locks))).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(factionLockLine(0, locks[0]!)).toBe(
      "On this map Red is always the Goblin Horde.",
    );
    expect(kindLockLine(s, 3)).toBe(
      "On this map Purple is always a computer player.",
    );
  });

  it("holds the human's seat, and with it every other", () => {
    const mine = [null, { kind: "human" as const }];
    expect(openSeats(mine, 4)).toEqual([1]);
    const s = applyLocks(four, mine);
    expect(s.human).toBe(1);
    expect([0, 1, 2, 3].every((i) => kindLocked(s, i, mine))).toBe(true);
    expect(takeSeat(s, 0, mine)).toBe(s);
    expect(kindLockLine(s, 1)).toBe("On this map you always play Blue.");
  });

  it("reads the checks' locks from the address", () => {
    const text = new URLSearchParams("locks=goblins,,ai,human+undead").get(
      "locks",
    );
    expect(locksFromAddress(text)).toEqual([
      { faction: "goblins" },
      null,
      { kind: "ai" },
      { kind: "human", faction: "undead" },
    ]);
    expect(locksFromAddress(null)).toEqual([]);
  });
});

describe("Random", () => {
  it("is drawn from the seed, apart from the others while it can be", () => {
    const seats = seatSetups({ human: 0, factions: Array(4).fill("random") });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const drawn = resolveFactions(seats, seed);
      expect(resolveFactions(seats, seed)).toEqual(drawn);
      expect(new Set(drawn.map((p) => p.faction)).size).toBe(4);
      expect(drawn[0]!.kind).toBe("human");
      seen.add(drawn[0]!.faction);
    }
    expect(seen.size).toBe(playableFactions().length);
  });
});

describe("the address and the browser", () => {
  it("takes seat= and factions=, and leaves what it does not know", () => {
    const at = (q: string) => seatingFromAddress(four, new URLSearchParams(q));
    expect(at("seat=2")).toEqual({ ...four, human: 2 });
    expect(at("seat=9")).toEqual(four);
    expect(at("factions=dwarves,,random,elves")).toEqual({
      human: 0,
      factions: ["dwarves", "undead", "random", "candy"],
    });
  });

  it("remembers all four seats and drops what it cannot read", () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    };
    expect(readSeats(storage)).toBeNull();
    writeSeats(storage, { human: 1, factions: ["random", "candy"] });
    const back = readSeats(storage)!;
    expect(back.human).toBe(1);
    expect(back.factions.slice(0, 2)).toEqual(["random", "candy"]);
    expect(back.factions).toHaveLength(4);
    for (const bad of [
      "{",
      "[]",
      '{"human":0}',
      '{"human":7,"factions":["humans","undead","goblins","candy"]}',
      '{"human":0,"factions":["humans","elves","goblins","candy"]}',
    ]) {
      kept.set(SEATS_SETTING_KEY, bad);
      expect(readSeats(storage), bad).toBeNull();
    }
    expect(readSeats(null)).toBeNull();
  });
});
