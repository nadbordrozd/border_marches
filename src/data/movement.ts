/**
 * Adventure-map movement costs (GAME_DESIGN.md section 7.1).
 */
import type { Terrain } from "../core/map/types.ts";

/** Straight-step cost of entering a cell; null = impassable. */
export const TERRAIN_MOVE_COST: Readonly<Record<Terrain, number | null>> = {
  grass: 100,
  steppe: 100,
  jungle: 150,
  badlands: 125,
  wasteland: 150,
  // Volcanic ground (bead bzc.83): cracked basalt and ash, as rough as the
  // wasteland.
  volcanic: 150,
  // Snow (bead bzc.87): as heavy as the roughest grounds, like Heroes'
  // snow; a Hunter's Lodge's snowshoes bring it down to 100.
  snow: 150,
  // Desert sand (bead bzc.88): soft dunes, as slow as the badlands (150
  // pushed the start kit of a home next to a desert out of reach).
  sand: 125,
  // The Candy Kingdom's frosting (bead bzc.115): soft icing that sticks to
  // boots, as slow as the sand; 100 for Candy heroes, whose native
  // terrain it is.
  frosting: 125,
  // The swamp (bead bzc.126): knee-deep mud and reeds, the slowest ground
  // (175: a day of 1500 crosses about eight cells, against ten on the
  // wasteland). Swamp zones never touch a start zone's home (tier 1 or
  // deeper), and roads cross them at road cost.
  swamp: 175,
  water: null,
};

/**
 * Straight step when both cells have a road. 70, not the MVP's 75 (bead
 * bzc.44): two road steps (140) must cost less than one diagonal step on
 * the cheapest terrain (141), so following a road always beats cutting
 * across the field beside it.
 */
export const ROAD_MOVE_COST = 70;

/**
 * A diagonal step between two road cells whose shared corner cell is also
 * road: one more than the two straight road steps round the corner, so the
 * walk through the corner (the road as drawn) always wins.
 */
export const ROAD_CORNER_DIAGONAL_COST = 2 * ROAD_MOVE_COST + 1;

/**
 * Wading a stream (bead bzc.182): this much more for a straight step onto a
 * stream cell, on top of what the ground there costs the hero (half a step
 * on grass). A stream cell with a road is a bridge and costs nothing extra.
 */
export const STREAM_WADE_COST = 50;

/**
 * Fording a lava stream (bead bzc.183): as {@link STREAM_WADE_COST}, but a
 * whole step's worth (picking a way over the cooling crust). A road crosses
 * by a stone bridge and costs nothing extra.
 */
export const LAVA_FORD_COST = 100;

/** Straight step onto the hero's native terrain. */
export const NATIVE_MOVE_COST = 100;

/** Diagonal steps cost the straight cost x DIAGONAL_NUM / DIAGONAL_DEN, rounded. */
export const DIAGONAL_NUM = 1414;
export const DIAGONAL_DEN = 1000;
