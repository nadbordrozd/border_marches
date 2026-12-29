/**
 * The Town Bell (bead bzc.307): once a day a hero wearing it is brought to
 * its player's nearest town, for all the movement it has left. Works on
 * land only: a hero afloat would leave its ship behind.
 */
import { visitAtHero } from "./adventure.ts";
import { hasEffect } from "./effects.ts";
import { heroSight, isAfloat } from "./naval.ts";
import {
  checkTurn,
  cloneState,
  fail,
  findHero,
  findPlayer,
  heroAt,
  must,
  revealDisc,
  success,
  townAtHero,
} from "./state.ts";
import type {
  CommandResult,
  GameEvent,
  GameState,
  HeroState,
  TownState,
} from "./types.ts";

/** Whether the hero wears a bell to ring. */
export function hasTownBell(hero: HeroState): boolean {
  return hasEffect(hero, "town-bell");
}

/** The town's entrance on the map. */
function doorOf(
  state: GameState,
  town: TownState,
): { x: number; y: number } | null {
  const o = state.map.objects.find((m) => m.id === town.id);
  return o === undefined ? null : { x: o.x, y: o.y };
}

/**
 * Where the bell would bring the hero, or why it cannot be rung now: the
 * nearest of its player's towns (cells counted as a king moves, the first
 * on a tie) whose gate no other hero stands in.
 */
export function bellTown(
  state: GameState,
  hero: HeroState,
): { town: TownState } | { reason: string } {
  if (!hasTownBell(hero)) return { reason: "The hero wears no bell." };
  if (hero.bellDay === state.day)
    return { reason: "The bell has been rung today." };
  if (isAfloat(state, hero)) return { reason: "The bell rings on land only." };
  if (hero.mp <= 0) return { reason: "The hero has no movement left today." };
  const here = townAtHero(state, hero);
  if (here !== undefined && here.owner === hero.owner)
    return { reason: "The hero is in your town already." };
  let best: TownState | null = null;
  let bestDistance = Infinity;
  let owned = 0;
  for (const town of Object.values(state.towns)) {
    if (town.owner !== hero.owner) continue;
    const door = doorOf(state, town);
    if (door === null) continue;
    owned++;
    if (heroAt(state, door.x, door.y) !== undefined) continue;
    const distance = Math.max(
      Math.abs(door.x - hero.x),
      Math.abs(door.y - hero.y),
    );
    if (distance < bestDistance) {
      best = town;
      bestDistance = distance;
    }
  }
  if (best !== null) return { town: best };
  return {
    reason:
      owned === 0
        ? "You have no town to go to."
        : "Another hero stands in the gate of every town you have.",
  };
}

/** Rings the bell: the hero stands in its nearest town, its day spent. */
export function ringBell(state: GameState, heroId: string): CommandResult {
  const hero0 = findHero(state, heroId);
  if (hero0 === undefined || !hero0.alive)
    return fail("unknown-hero", `no hero ${heroId}`);
  const blocked = checkTurn(state, hero0.owner);
  if (blocked !== null) return blocked;
  const to = bellTown(state, hero0);
  if ("reason" in to) return fail("no-bell", to.reason);
  const next = cloneState(state);
  const hero = must(findHero(next, heroId), "hero");
  const door = must(doorOf(next, to.town) ?? undefined, "town entrance");
  hero.x = door.x;
  hero.y = door.y;
  hero.mp = 0;
  hero.bellDay = next.day;
  const player = findPlayer(next, hero.owner);
  if (player !== undefined)
    revealDisc(
      next.map,
      player.explored,
      hero.x,
      hero.y,
      heroSight(next, hero),
    );
  const events: GameEvent[] = [
    {
      type: "teleported",
      heroId,
      x: hero.x,
      y: hero.y,
      via: "town-bell",
    },
  ];
  visitAtHero(next, hero, events);
  return success(next, events);
}
