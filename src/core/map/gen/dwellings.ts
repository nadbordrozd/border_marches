/**
 * No two dwellings of one creature side by side (bead bzc.321.5): within
 * {@link GUARD_SPACING} cells of each other the map's faction outposts,
 * stray huts and caretaker lodges each offer another creature.
 *
 * A dwelling that repeats a nearer one keeps its place, type and tier (so
 * its value, and the guard sized by it, stay as they are) and offers
 * another creature of that tier. An outpost turns to a faction that prefers
 * a ground of its own (gen/native-ground.ts) only on that ground. Where the
 * type has no other creature of the tier left (tier 3 has one hut stray),
 * the dwelling stays as it is.
 */
import { CREATURES, getCreature } from "../../../data/creatures.ts";
import {
  HUT_STRAYS,
  LODGE_CARETAKERS,
  STRAY_HOMES,
} from "../../../data/strays.ts";
import { createRng, deriveSeed } from "../../rng.ts";
import { GUARD_SPACING } from "../guard-roll.ts";
import { cellAt } from "../types.ts";
import type { GameMap, MapObject } from "../types.ts";
import { NATIVE_GROUND } from "./native-ground.ts";

/** The map's dwellings that offer one creature. */
export const DWELLING_TYPES: readonly string[] = [
  "faction-outpost",
  "stray-hut",
  "caretaker-lodge",
];

const typeOf = (o: MapObject): string => String(o.data["type"]);
const creatureOf = (o: MapObject): string => String(o.data["creature"]);

/** What a dwelling may offer in place of its creature, itself included. */
function choices(map: GameMap, o: MapObject): string[] {
  const tier = getCreature(creatureOf(o)).tier;
  switch (typeOf(o)) {
    case "stray-hut":
      return HUT_STRAYS.filter((id) => getCreature(id).tier === tier);
    case "caretaker-lodge":
      return LODGE_CARETAKERS.filter((id) => getCreature(id).tier === tier);
    default: {
      const ground = cellAt(map, o.x, o.y)?.terrain;
      return Object.values(CREATURES)
        .filter((c) => {
          if (c.faction === "neutral" || c.growth <= 0 || c.tier !== tier)
            return false;
          const own = NATIVE_GROUND[c.faction];
          return own === undefined || own.zone === ground;
        })
        .map((c) => c.id);
    }
  }
}

/** Gives repeated dwellings another creature, in place. */
export function spaceDwellings(
  map: GameMap,
  fixed: (o: MapObject) => boolean = () => false,
): void {
  const all = map.objects.filter(
    (o) =>
      DWELLING_TYPES.includes(typeOf(o)) &&
      typeof o.data["creature"] === "string",
  );
  const near = (o: MapObject, creature: string): boolean =>
    all.some(
      (d) =>
        d !== o &&
        creatureOf(d) === creature &&
        Math.max(Math.abs(d.x - o.x), Math.abs(d.y - o.y)) <= GUARD_SPACING,
    );
  for (const o of all) {
    if (fixed(o) || !near(o, creatureOf(o))) continue;
    const free = choices(map, o).filter((c) => !near(o, c));
    if (free.length === 0) continue;
    const c = createRng(deriveSeed(map.seed >>> 0, "dwelling", o.id)).pick(
      free,
    );
    o.data = {
      ...o.data,
      creature: c,
      ...(typeOf(o) === "faction-outpost"
        ? { faction: getCreature(c).faction }
        : {}),
      ...(typeOf(o) === "caretaker-lodge"
        ? { school: STRAY_HOMES[c as keyof typeof STRAY_HOMES].school }
        : {}),
    };
  }
}
