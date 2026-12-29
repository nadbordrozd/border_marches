/**
 * Whose spell it is (MAGIC_V3.md): the short name of the faction whose own
 * spellbook holds it, as the guild, the spellbooks, the gallery and the
 * spell cards say it.
 */
import { isSpell, spellInfo } from "../core/magic/index.ts";
import { FACTIONS } from "../data/factions.ts";

/** "Realm", "Goblin Horde": a faction's name without its "The". */
export function shortFactionName(faction: string): string {
  const name = FACTIONS.find((f) => f.id === faction)?.name ?? faction;
  return name.replace(/^The /, "");
}

/** The short name of the faction whose own spell it is; null: shared. */
export function spellOwner(spell: string): string | null {
  const faction = isSpell(spell) ? spellInfo(spell).faction : null;
  return faction === null ? null : shortFactionName(faction);
}
