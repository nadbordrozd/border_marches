/**
 * Artifact tiers on the map (bead bzc.202, docs/design/MAP_COMPOSITION.md
 * section 17): which artifacts a map object shows or holds, the strongest
 * tier a guard's prize holds, and the check that every artifact lies where
 * its tier allows (tests/core/map/artifact-tiers.test.ts).
 *
 * Counted: what a hero takes by stepping on or opening a map object (a
 * Loose Artifact, a Mystery Bag's hidden artifact, a chest's, a Fallen
 * Adventurer's, a sealed box's prize). Not counted: a bank's or site's
 * hoard (behind its own guard, by the bank classes), a buried cache (dug
 * up, never in view), a quest's reward, a shop's stock.
 */
import {
  artifactTier,
  findArtifact,
  type ArtifactTier,
} from "../../data/artifacts.ts";
import { tierGuardClass, type GuardClass } from "../../data/guardClasses.ts";
import { isMystery, mysteryArtifactOf } from "./mystery.ts";
import type { GameMap, MapObject } from "./types.ts";

/** The artifacts a map object gives a hero who takes it (see above). */
export function heldArtifacts(
  map: Pick<GameMap, "seed" | "naval">,
  obj: MapObject,
): string[] {
  if (obj.kind === "bank" || obj.kind === "buried" || obj.kind === "monster")
    return [];
  if (isMystery(obj)) return [mysteryArtifactOf(map, obj)];
  const out: string[] = [];
  const one = obj.data["artifact"];
  if (typeof one === "string" && findArtifact(one) !== undefined) out.push(one);
  const prize = obj.data["prize"] as { artifacts?: unknown } | undefined;
  if (prize !== undefined && Array.isArray(prize.artifacts)) {
    for (const a of prize.artifacts)
      if (typeof a === "string" && findArtifact(a) !== undefined) out.push(a);
  }
  return out;
}

/** The strongest tier among `ids` (0: none). */
export function topTier(ids: Iterable<string>): ArtifactTier | 0 {
  let top: ArtifactTier | 0 = 0;
  for (const id of ids) {
    const t = artifactTier(id);
    if (t > top) top = t;
  }
  return top;
}

/** The artifacts a guard holds (every object it guards). */
export function guardedArtifacts(
  map: Pick<GameMap, "seed" | "naval">,
  guard: MapObject,
  byId: ReadonlyMap<string, MapObject>,
): string[] {
  const held = guard.data["guards"];
  if (!Array.isArray(held)) return [];
  return held.flatMap((id) => {
    const o = byId.get(String(id));
    return o === undefined ? [] : heldArtifacts(map, o);
  });
}

/**
 * The prize class a guard needs for the artifacts it holds (undefined:
 * none above "guard").
 */
export function tierClassOf(
  map: Pick<GameMap, "seed" | "naval">,
  guard: MapObject,
  byId: ReadonlyMap<string, MapObject>,
): GuardClass | undefined {
  const t = topTier(guardedArtifacts(map, guard, byId));
  return t === 0 ? undefined : tierGuardClass(t);
}

export interface TierPlacement {
  object: MapObject;
  artifact: string;
  tier: ArtifactTier;
  /** The map guard that holds it, if any. */
  guard?: MapObject;
  /** The object fights for itself (a sealed box with a guard inside). */
  ownGuard: boolean;
}

/** Every counted artifact on the map with its tier and guard. */
export function tierPlacements(map: GameMap): TierPlacement[] {
  const holder = new Map<string, MapObject>();
  for (const o of map.objects) {
    const held = o.data["guards"];
    if (o.kind !== "monster" || !Array.isArray(held)) continue;
    for (const id of held) holder.set(String(id), o);
  }
  const out: TierPlacement[] = [];
  for (const o of map.objects) {
    for (const artifact of heldArtifacts(map, o)) {
      const guard = holder.get(o.id);
      out.push({
        object: o,
        artifact,
        tier: artifactTier(artifact),
        ...(guard !== undefined ? { guard } : {}),
        ownGuard: Array.isArray(o.data["guard"]),
      });
    }
  }
  return out;
}
