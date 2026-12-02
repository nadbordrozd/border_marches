/**
 * The town on a town battle's field (bead bzc.228,
 * docs/design/BATTLE_SCENE.md 6 (c), docs/art/classes/battle-scenes.md):
 * per town art family and growth stage, the pieces of the wall that stands
 * outside the field along the defender's edge (towers, wall sections, a
 * gate; posts and a fence at the camp stage) and the landmark standing on
 * the horizon behind the defender's corner (the keep, or the camp's own).
 *
 * Families and stages are the map's (`townArt` in town-art.ts): the camp
 * stage at fort level 0-1, the fort stage at 2-3, and a town without art
 * of its own (the Warlord's Hold, unknown factions) the Horde's fort, as
 * the map draws it. A stage without a row falls back to the family's other
 * stage.
 *
 * Every file is a crop of an accepted take of the studio set
 * `battle-towns`, derived by `node tools/art/studio-art.mjs bake`.
 */
import type { ImageAsset, Town3x2Asset } from "./manifest.ts";

/** A town art family (the map's: humans, undead, goblin, ...). */
export type BattleTownFamily = Town3x2Asset["faction"];
/** A growth stage: camp at fort level 0-1, fort at 2-3. */
export type BattleTownStage = Town3x2Asset["stage"];

/** What one town's look on the battlefield is made of. */
export interface BattleTownLook {
  /** Towers (posts or watchtowers at the camp stage), on their foot. */
  readonly towers: readonly ImageAsset[];
  /** Wall (fence) sections between the towers. */
  readonly walls: readonly ImageAsset[];
  /** The gate, level with the field's middle. */
  readonly gates: readonly ImageAsset[];
  /** The landmark on the horizon behind the defender's corner. */
  readonly landmark: ImageAsset;
}

const art = (
  family: BattleTownFamily,
  file: string,
  w: number,
  h: number,
): ImageAsset => ({
  key: `battle-town-${family}-${file}`,
  path: `assets/battle/towns/${family}/${file}.png`,
  w,
  h,
  category: "battle-scenery",
});

type Size = readonly [file: string, w: number, h: number];

function look(
  family: BattleTownFamily,
  towers: readonly Size[],
  walls: readonly Size[],
  gates: readonly Size[],
  landmark: Size,
): BattleTownLook {
  const of = (s: Size): ImageAsset => art(family, s[0], s[1], s[2]);
  return {
    towers: towers.map(of),
    walls: walls.map(of),
    gates: gates.map(of),
    landmark: of(landmark),
  };
}

/** The looks per family and stage (set battle-towns). */
export const BATTLE_TOWNS: Readonly<
  Partial<
    Record<BattleTownFamily, Partial<Record<BattleTownStage, BattleTownLook>>>
  >
> = {
  humans: {
    fort: look(
      "humans",
      [["tower-a", 64, 107]],
      [["wall-a", 66, 58]],
      [["gate-a", 80, 105]],
      ["keep", 174, 112],
    ),
    camp: look(
      "humans",
      [["post-a", 56, 104]],
      [["fence-a", 78, 71]],
      [["fence-gate-a", 75, 72]],
      ["camp", 162, 112],
    ),
  },
  undead: {
    fort: look(
      "undead",
      [
        ["tower-a", 51, 104],
        ["tower-b", 76, 83],
      ],
      [["wall-a", 68, 81]],
      [["gate-a", 77, 86]],
      ["keep", 131, 112],
    ),
    camp: look(
      "undead",
      [["post-a", 39, 99]],
      [
        ["fence-a", 74, 47],
        ["fence-b", 78, 70],
      ],
      [["fence-gate-a", 79, 67]],
      ["camp", 174, 112],
    ),
  },
  goblin: {
    fort: look(
      "goblin",
      [["tower-a", 70, 110]],
      [
        ["wall-a", 74, 94],
        ["wall-b", 75, 89],
      ],
      [["gate-a", 79, 109]],
      ["keep", 192, 87],
    ),
    camp: look(
      "goblin",
      [["post-a", 64, 109]],
      [
        ["fence-a", 78, 70],
        ["fence-b", 77, 87],
      ],
      [["fence-gate-a", 78, 98]],
      ["camp", 191, 106],
    ),
  },
  candy: {
    fort: look(
      "candy",
      [["tower-a", 58, 101]],
      [["wall-a", 71, 74]],
      [["gate-a", 79, 75]],
      ["keep", 182, 112],
    ),
    camp: look(
      "candy",
      [
        ["post-a", 41, 108],
        ["post-b", 44, 108],
        ["post-c", 69, 110],
      ],
      [["fence-a", 78, 35]],
      [["fence-gate-a", 71, 79]],
      ["camp", 192, 112],
    ),
  },
  dwarves: {
    fort: look(
      "dwarves",
      [
        ["tower-a", 75, 96],
        ["tower-b", 73, 102],
      ],
      [["wall-a", 74, 81]],
      [["gate-a", 79, 81]],
      ["keep", 152, 112],
    ),
    camp: look(
      "dwarves",
      [["post-a", 51, 106]],
      [
        ["fence-a", 80, 74],
        ["fence-b", 80, 67],
      ],
      [["fence-gate-a", 80, 94]],
      ["camp", 166, 112],
    ),
  },
  dinosaur: {
    fort: look(
      "dinosaur",
      [["tower-a", 72, 111]],
      [["wall-a", 73, 91]],
      [["gate-a", 77, 96]],
      ["keep", 192, 110],
    ),
    camp: look(
      "dinosaur",
      [["post-a", 74, 107]],
      [
        ["fence-a", 79, 70],
        ["fence-b", 79, 82],
      ],
      [["fence-gate-a", 79, 86]],
      ["camp", 163, 112],
    ),
  },
};

/**
 * The look of a family at a stage, else at its other stage, else undefined
 * (the field then shows no town).
 */
export function battleTownLook(
  family: BattleTownFamily,
  stage: BattleTownStage,
): BattleTownLook | undefined {
  const row = BATTLE_TOWNS[family];
  return row?.[stage] ?? row?.[stage === "camp" ? "fort" : "camp"];
}

/** Every file the town battles own, once. */
export const BATTLE_TOWN_ASSETS: readonly ImageAsset[] = (() => {
  const seen = new Map<string, ImageAsset>();
  for (const row of Object.values(BATTLE_TOWNS))
    for (const l of Object.values(row))
      for (const a of [...l.towers, ...l.walls, ...l.gates, l.landmark])
        seen.set(a.key, a);
  return [...seen.values()];
})();
