/**
 * Magic guilds (RULES_V2.md 2.9, MAGIC_V3.md): what each level of a town's
 * guild teaches: the faction's own spells, always, and guests from the
 * shared schools, drawn once per town from a seed and the faction's school
 * weights, visible before building; and learning on a hero's visit.
 *
 * Nothing of an offer is stored: it is worked out from the seed each time,
 * so a saved game's towns show the current rules' offers.
 */

import { createRng, deriveSeed } from "../rng.ts";
import type { School } from "../battle/index.ts";
import { SCHOOLS } from "../battle/index.ts";
import { allSpells } from "./catalog.ts";
import type { SpellInfo } from "./catalog.ts";
import { factionSpells } from "./factions/index.ts";
import { learnBlock } from "./hero.ts";
import type { HeroMagic } from "./hero.ts";

export type SchoolWeights = { readonly [S in School]: number };

/** The faction's own spells per guild level 1..5 (index = level - 1). */
export const OWN_OFFERS: readonly number[] = [2, 2, 2, 1, 1];

/** Guests from the shared schools per guild level 1..5. */
export const GUEST_OFFERS: readonly number[] = [2, 1, 1, 1, 1];

/** Spells offered per guild level 1..5: 4, 3, 3, 2, 2; tier = level. */
export const GUILD_OFFERS: readonly number[] = OWN_OFFERS.map(
  (own, i) => own + (GUEST_OFFERS[i] as number),
);

export const MAX_GUILD_LEVEL = 5;

/**
 * The guests' school weights from FACTION_HUMANS/UNDEAD/GOBLINS/CANDY/
 * DWARVES/LOST_WORLD section 2. Every faction's guild has five levels
 * (MAGIC_V3.md rule 1).
 */
export const FACTION_SCHOOL_WEIGHTS: Readonly<
  Record<
    string,
    {
      readonly weights: SchoolWeights;
      readonly cap: number;
    }
  >
> = {
  humans: {
    weights: { bloom: 3, accord: 4, clock: 2, hush: 0, storm: 1 },
    cap: 5,
  },
  undead: {
    weights: { bloom: 0, accord: 1, clock: 3, hush: 4, storm: 2 },
    cap: 5,
  },
  goblins: {
    weights: { bloom: 4, accord: 0, clock: 2, hush: 2, storm: 2 },
    cap: 5,
  },
  candy: {
    weights: { bloom: 1, accord: 3, clock: 4, hush: 2, storm: 0 },
    cap: 5,
  },
  dwarves: {
    weights: { bloom: 1, accord: 0, clock: 2, hush: 3, storm: 4 },
    cap: 5,
  },
  "lost-world": {
    weights: { bloom: 4, accord: 3, clock: 0, hush: 1, storm: 2 },
    cap: 5,
  },
};

/** Weights for a faction without documented ones: every school 1. */
export const EVEN_WEIGHTS: SchoolWeights = {
  bloom: 1,
  accord: 1,
  clock: 1,
  hush: 1,
  storm: 1,
};

export function factionMagic(faction: string): {
  weights: SchoolWeights;
  cap: number;
} {
  return FACTION_SCHOOL_WEIGHTS[faction] ?? { weights: EVEN_WEIGHTS, cap: 5 };
}

function validate(weights: SchoolWeights): void {
  const positive = SCHOOLS.filter((s) => weights[s] > 0).length;
  if (positive < 2)
    throw new Error("school weights: at least two schools above 0");
  for (const s of SCHOOLS) {
    const w = weights[s];
    if (!Number.isInteger(w) || w < 0 || w > 4)
      throw new Error(`school weight ${s} must be 0..4`);
  }
}

/** Picks one spell, weighted by its school's weight. */
function pick(
  rng: ReturnType<typeof createRng>,
  pool: readonly SpellInfo[],
  weights: SchoolWeights,
): SpellInfo | null {
  const total = pool.reduce((t, s) => t + weights[s.school], 0);
  if (total <= 0) return null;
  let r = rng.int(1, total);
  for (const s of pool) {
    r -= weights[s.school];
    if (r <= 0) return s;
  }
  return null;
}

function heaviest(weights: SchoolWeights): School {
  let best: School = SCHOOLS[0] as School;
  for (const s of SCHOOLS) if (weights[s] > weights[best]) best = s;
  return best;
}

/**
 * The spells of every guild level of one town, levels 1 to `cap` (index =
 * level - 1): first `faction`'s own spells of that tier (MAGIC_V3.md rule
 * 2), then guests drawn without replacement from the shared pool, weighted
 * by school (rule 3). A guest also takes each own slot the faction's book
 * does not fill yet; then, and with no faction, level 1 keeps its guarantee
 * of a spell of the heaviest school, so a new hero finds something to learn.
 *
 * The pool holds battle and adventure spells; own spells, creature pages and
 * the five tools that change another effect (Feed, Share, Wind, Pass On, Set
 * Off; rule 4) are not in it, and the naval spells only when `naval` (NAVAL 7.5: filtered
 * before drawing, so a map that is not naval draws as if there were none).
 */
export function guildSpells(
  seed: number,
  weights: SchoolWeights,
  cap = MAX_GUILD_LEVEL,
  faction?: string,
  naval = false,
): string[][] {
  validate(weights);
  const rng = createRng(deriveSeed(seed, "magic-guild"));
  const pool = allSpells().filter(
    (s) => s.pool && !s.tool && weights[s.school] > 0 && (naval || !s.naval),
  );
  const book = faction === undefined ? [] : factionSpells(faction);
  const levels: string[][] = [];
  for (let level = 1; level <= Math.min(cap, MAX_GUILD_LEVEL); level++) {
    const own = book.filter((s) => s.tier === level).map((s) => s.id);
    const want = Math.max(0, (GUILD_OFFERS[level - 1] as number) - own.length);
    let tierPool = pool.filter((s) => s.tier === level);
    const guests: SpellInfo[] = [];
    const take = (s: SpellInfo | null): void => {
      if (!s) return;
      guests.push(s);
      tierPool = tierPool.filter((x) => x.id !== s.id);
    };
    if (level === 1 && own.length < (OWN_OFFERS[0] as number)) {
      const top = heaviest(weights);
      const first = tierPool.filter((s) => s.school === top);
      take(pick(rng, first, weights));
    }
    while (guests.length < want && tierPool.length > 0) {
      take(pick(rng, tierPool, weights));
    }
    levels.push([...own, ...guests.map((s) => s.id)]);
  }
  return levels;
}

/** The seed of one town's guild (drawn at map creation, per town). */
export function townGuildSeed(gameSeed: number, townId: string): number {
  return deriveSeed(gameSeed, `guild:${townId}`);
}

/**
 * A town's guild offer for its faction (all levels up to the cap); on a
 * naval map (`naval`) the naval spells are in its pool (NAVAL 7.5).
 */
export function townGuild(
  gameSeed: number,
  town: { readonly id: string; readonly faction: string },
  naval = false,
): string[][] {
  const { weights, cap } = factionMagic(town.faction);
  return guildSpells(
    townGuildSeed(gameSeed, town.id),
    weights,
    cap,
    town.faction,
    naval,
  );
}

/**
 * Built guild level of a town: the highest `magic-guild-<n>` building
 * (the faction bead names its guild buildings this way).
 */
export function guildLevelOf(town: {
  readonly buildings: readonly string[];
}): number {
  let level = 0;
  for (const b of town.buildings) {
    const m = /^magic-guild-(\d)$/.exec(b);
    if (m) level = Math.max(level, Number(m[1]));
  }
  return level;
}

/**
 * The spells a hero learns from a guild of `level`: every offered spell up
 * to that level it can learn and does not know (2.9).
 */
export function learnableFromGuild(
  magic: HeroMagic,
  offer: readonly (readonly string[])[],
  level: number,
): string[] {
  const out: string[] = [];
  for (const ids of offer.slice(0, level)) {
    for (const id of ids) {
      if (magic.knownSpells.includes(id)) continue;
      if (learnBlock(magic, id) === null) out.push(id);
    }
  }
  return out;
}
