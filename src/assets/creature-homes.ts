/**
 * The native landscape of every creature (bead border_marches-bzc.248):
 * the land its picture stands in on the hero sheet, the town and the
 * meeting (src/ui/creature-backdrop.ts paints it from the battle scenery).
 *
 * - A faction's creatures stand on the faction's home terrain: the native
 *   terrain its hero classes share (src/data/classes.ts): the Realm on
 *   grass, the Restless on wasteland, the Horde on badlands, the Candy
 *   Kingdom on frosting, the Deepforge on volcanic ground, the Lost World
 *   in the jungle.
 * - A stray or caretaker stands on the first terrain of its own home list
 *   (STRAY_HOMES, CONTENT_CREATURES section 3), unless {@link STRAY_PICK}
 *   picks a more telling one from that same list.
 * - Sea guardians stand in the open sea, and so does the Deep-Sea Diver.
 * - The two neutrals with no home of their own (the Orc Brute and the
 *   Troll) are in {@link NEUTRAL_HOME}.
 */
import { HERO_CLASSES } from "../data/classes.ts";
import { CREATURES } from "../data/creatures.ts";
import { SEA_CREATURE_IDS } from "../data/sea.ts";
import { STRAY_HOMES } from "../data/strays.ts";
import type { StrayCreatureId } from "../data/types.ts";
import type { GroundTerrain } from "./manifest.ts";

/** A creature's native landscape: a battle ground, or the open sea. */
export type HomeLand = GroundTerrain | "sea";

/** Every faction's home terrain, from its hero classes' native terrain. */
export const FACTION_HOME: Readonly<Record<string, GroundTerrain>> =
  Object.fromEntries(
    Object.values(HERO_CLASSES).map((c) => [
      c.faction,
      c.nativeTerrain === "water" ? "grass" : c.nativeTerrain,
    ]),
  );

/**
 * Strays whose picture takes another terrain of their own home list than
 * the first, with the reason: the name or the look says where it lives.
 */
export const STRAY_PICK: Readonly<Partial<Record<StrayCreatureId, HomeLand>>> =
  {
    // A leech of the bog.
    "bog-leech": "swamp",
    // A lurker in the reeds of a lagoon.
    "lagoon-lurker": "swamp",
    // A diver goes down into the sea (it swims; NAVAL.md 4.4).
    "deep-sea-diver": "sea",
    // A fire-eater among the cinders.
    "fire-eater": "volcanic",
    // A rime-walrus on the ice.
    "rime-walrus": "snow",
  };

/** Neutrals without a home of their own: the Horde's kin on its badlands. */
export const NEUTRAL_HOME: Readonly<Record<string, HomeLand>> = {
  "orc-brute": "badlands",
  // Trolls live under bridges in the wet, as in the tales.
  troll: "swamp",
};

/** The landscape a creature stands in; grass for an unknown id. */
export function creatureHome(id: string): HomeLand {
  const pick = NEUTRAL_HOME[id] ?? STRAY_PICK[id as StrayCreatureId];
  if (pick !== undefined) return pick;
  if ((SEA_CREATURE_IDS as readonly string[]).includes(id)) return "sea";
  const stray = STRAY_HOMES[id as StrayCreatureId] as
    (typeof STRAY_HOMES)[StrayCreatureId] | undefined;
  const first = stray?.terrain[0];
  if (first !== undefined) return first === "water" ? "sea" : first;
  const def = Object.hasOwn(CREATURES, id)
    ? CREATURES[id as keyof typeof CREATURES]
    : undefined;
  return (def && FACTION_HOME[def.faction]) ?? "grass";
}
