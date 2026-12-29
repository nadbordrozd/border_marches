/**
 * The six tomes (CONTENT_ARTIFACTS 3.2, bead bzc.307): the hero who wears
 * one casts a faction's own low spells as if they were in its book. They
 * never enter `hero.pages`, so taking the tome off takes them away, and a
 * guild still teaches them for good.
 */

import { factionSpells } from "../magic/factions/index.ts";
import { effectsOf } from "./effects.ts";
import type { HeroState } from "./types.ts";

/** The spells a worn tome lends the hero and its own book does not hold. */
export function tomeSpells(hero: HeroState): string[] {
  const out = new Set<string>();
  for (const { effect } of effectsOf(hero, "knows-faction-spells"))
    for (const s of factionSpells(effect.faction))
      if (s.tier <= effect.maxTier) out.add(s.id);
  return [...out].filter((id) => !hero.pages.includes(id));
}

/** Every page the hero can cast: its book's, then its tome's. */
export function knownPages(hero: HeroState): string[] {
  return [...hero.pages, ...tomeSpells(hero)];
}
