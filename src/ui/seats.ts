/**
 * The seats of a new game (bead bzc.292): a seat is a player colour with its
 * own start on the map; one seat is the human's, the others the computer's,
 * and each has a faction or Random. A named map may lock parts of a seat.
 * Pure, without the page: seat-row.ts draws the seats, setup.ts keeps them.
 */
import type { SeatSetup } from "../core/game/index.ts";
import type { SeatLock } from "../core/map/named.ts";
import { findFaction, playableFactions } from "../data/factions.ts";
import { MAX_PLAYERS, playerColour } from "../data/players.ts";
import type { FactionId } from "../data/types.ts";
import type { SaveStorage } from "./save.ts";

export type SeatFaction = SeatSetup["faction"];
export type SeatLocks = readonly (SeatLock | null | undefined)[];

export interface Seating {
  /** The human's seat. */
  readonly human: number;
  /** Every seat's faction; their number is the number of players. */
  readonly factions: readonly SeatFaction[];
}

/** What a click on a crest goes through: every faction, then Random. */
export function seatChoices(): SeatFaction[] {
  return [...playableFactions().map((f) => f.id), "random"];
}

function isSeatFaction(value: unknown): value is SeatFaction {
  return seatChoices().some((f) => f === value);
}

/** The first faction in turn that none of `factions` has. */
function nextFree(factions: readonly SeatFaction[]): FactionId {
  const playable = playableFactions().map((f) => f.id);
  const last = playable.findIndex((f) => f === factions.at(-1));
  for (let k = 1; k <= playable.length; k++) {
    const f = playable[(last + k) % playable.length];
    if (f !== undefined && !factions.includes(f)) return f;
  }
  return playable[0] ?? "humans";
}

/**
 * The seats before the player changes anything. A named map brings a faction
 * for each seat (`own`): the human's goes to its seat and swaps with the
 * seat that had it. On a random map (`own` a number of players) the
 * computers take the factions after the human's in turn.
 */
export function defaultSeating(
  own: number | readonly FactionId[],
  human: number,
  faction: SeatFaction,
): Seating {
  const count = typeof own === "number" ? own : own.length;
  const seat = Math.min(Math.max(0, human), count - 1);
  let factions: SeatFaction[];
  if (typeof own === "number") {
    const playable = playableFactions().map((f) => f.id);
    const start = Math.max(0, playable.indexOf(faction as FactionId));
    factions = Array.from(
      { length: count },
      (_, i) =>
        playable[(start + ((i - seat + count) % count)) % playable.length] ??
        "humans",
    );
  } else {
    factions = [...own];
    const other = factions.indexOf(faction);
    if (other >= 0) factions[other] = factions[seat] ?? faction;
  }
  factions[seat] = faction;
  return { human: seat, factions };
}

/**
 * The same seats for another number of players: new seats take factions
 * nobody has; when the human's seat goes, the human and its faction move to
 * the last one left.
 */
export function resizeSeating(seating: Seating, count: number): Seating {
  const factions = seating.factions.slice(0, count);
  while (factions.length < count) factions.push(nextFree(factions));
  if (seating.human < count) return { human: seating.human, factions };
  const human = count - 1;
  factions[human] = seating.factions[seating.human] ?? "random";
  return { human, factions };
}

/** The seats the human may take. */
export function openSeats(locks: SeatLocks, count: number): number[] {
  const seats = Array.from({ length: count }, (_, i) => i);
  const fixed = seats.filter((i) => locks[i]?.kind === "human");
  if (fixed.length > 0) return fixed.slice(0, 1);
  return seats.filter((i) => locks[i]?.kind !== "ai");
}

/** The seats as the map's locks have them. */
export function applyLocks(seating: Seating, locks: SeatLocks): Seating {
  const open = openSeats(locks, seating.factions.length);
  return {
    human: open.includes(seating.human) ? seating.human : (open[0] ?? 0),
    factions: seating.factions.map((f, i) => locks[i]?.faction ?? f),
  };
}

/** The seat's next faction (`step` 1) or the one before (-1). */
export function cycleFaction(
  seating: Seating,
  seat: number,
  step: 1 | -1,
  locks: SeatLocks = [],
): Seating {
  if (locks[seat]?.faction !== undefined) return seating;
  const choices = seatChoices();
  const at = choices.findIndex((f) => f === seating.factions[seat]);
  const next = choices[(at + step + choices.length) % choices.length];
  if (next === undefined) return seating;
  return {
    ...seating,
    factions: seating.factions.map((f, i) => (i === seat ? next : f)),
  };
}

/** The seat takes this faction (its picture was clicked), unless locked. */
export function giveFaction(
  seating: Seating,
  seat: number,
  faction: SeatFaction,
  locks: SeatLocks = [],
): Seating {
  if (locks[seat]?.faction !== undefined || seating.factions[seat] === faction)
    return seating;
  return {
    ...seating,
    factions: seating.factions.map((f, i) => (i === seat ? faction : f)),
  };
}

/** The human moves to `seat`; every seat keeps its faction. */
export function takeSeat(
  seating: Seating,
  seat: number,
  locks: SeatLocks = [],
): Seating {
  return openSeats(locks, seating.factions.length).includes(seat)
    ? { ...seating, human: seat }
    : seating;
}

/**
 * A press on a seat's shield (bead bzc.321.37): on another player's it takes
 * the seat, on one's own (or one that cannot be taken) the faction changes.
 */
export function pressShield(
  seating: Seating,
  seat: number,
  locks: SeatLocks = [],
): Seating {
  return seat === seating.human || kindLocked(seating, seat, locks)
    ? cycleFaction(seating, seat, 1, locks)
    : takeSeat(seating, seat, locks);
}

/** Whether the map keeps the seat's kind as it is. */
export function kindLocked(
  seating: Seating,
  seat: number,
  locks: SeatLocks,
): boolean {
  const open = openSeats(locks, seating.factions.length);
  return !open.includes(seat) || open.length < 2;
}

/** The players of a new game on these seats. */
export function seatSetups(seating: Seating): SeatSetup[] {
  return seating.factions.map((faction, i) => ({
    kind: i === seating.human ? "human" : "ai",
    faction,
  }));
}

export function seatFactionName(faction: SeatFaction): string {
  return faction === "random"
    ? "Random"
    : (findFaction(faction)?.name ?? faction);
}

/** Why a locked faction does not change, in one line. */
export function factionLockLine(seat: number, lock: SeatLock): string {
  const name = seatFactionName(lock.faction ?? "random");
  return `On this map ${playerColour(seat).name} is always ${name.replace(/^The /, "the ")}.`;
}

/** Why a locked seat does not change hands, in one line. */
export function kindLockLine(seating: Seating, seat: number): string {
  return seat === seating.human
    ? `On this map you always play ${playerColour(seat).name}.`
    : `On this map ${playerColour(seat).name} is always a computer player.`;
}

// ------------------------------------------------------------ the address

/**
 * `factions=undead,random,goblins` (a word it does not know leaves the seat
 * as it was) and `seat=2` in the address.
 */
export function seatingFromAddress(
  seating: Seating,
  params: URLSearchParams,
): Seating {
  const seat = params.get("seat") ?? "";
  const human = /^\d$/.test(seat) ? Number(seat) : seating.human;
  const given = (params.get("factions") ?? "").split(",");
  const factions = seating.factions.map((f, i) => {
    const word = given[i]?.trim();
    return isSeatFaction(word) ? word : f;
  });
  return { human: human < factions.length ? human : seating.human, factions };
}

/**
 * The checks' `locks=goblins,,ai,human+undead` in the address: a lock per
 * seat, over the map's own (no shipped map has any).
 */
export function locksFromAddress(text: string | null): SeatLocks {
  if (text === null || text === "") return [];
  // A "+" in an address reads as a space.
  return text.split(",").map((entry) => {
    const words = entry.split(/[+\s]+/);
    const kind = words.find((w) => w === "human" || w === "ai");
    const faction = playableFactions().find((f) => words.includes(f.id))?.id;
    if (kind === undefined && faction === undefined) return null;
    return {
      ...(kind === undefined ? {} : { kind }),
      ...(faction === undefined ? {} : { faction }),
    };
  });
}

// ------------------------------------------------------------ remembered

/** The browser key of the remembered seats. */
export const SEATS_SETTING_KEY = "border-marches.seats";

/** The remembered seats, all of them, or null. */
export function readSeats(storage: SaveStorage | null): Seating | null {
  try {
    const raw = JSON.parse(
      storage?.getItem(SEATS_SETTING_KEY) ?? "null",
    ) as Partial<Seating> | null;
    const { human, factions } = raw ?? {};
    if (
      !Array.isArray(factions) ||
      factions.length !== MAX_PLAYERS ||
      !factions.every(isSeatFaction) ||
      typeof human !== "number" ||
      !factions.some((_, i) => i === human)
    )
      return null;
    return { human, factions: [...factions] };
  } catch {
    return null;
  }
}

export function writeSeats(
  storage: SaveStorage | null,
  seating: Seating,
): void {
  try {
    storage?.setItem(
      SEATS_SETTING_KEY,
      JSON.stringify(resizeSeating(seating, MAX_PLAYERS)),
    );
  } catch {
    // Private windows and full storage: the choice is not kept.
  }
}
