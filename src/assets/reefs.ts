/**
 * The reef rocks of the adventure map (bead border_marches-bzc.176,
 * docs/art/classes/reefs.md): studio set `reef-rocks`, generated at native
 * size, cropped to their opaque box (the waterline is the last row), never
 * scaled or mirrored. `src/render/map/reefs.ts` stands them in the water of
 * the naval maps' strait reefs.
 */
import type { ImageAsset } from "./manifest";

/**
 * "cluster": the rocks of one reef cell; "stub": a small rock in the water
 * between clusters; "stack": a tall sea stack or arch, now and then.
 */
export type ReefKind = "cluster" | "stub" | "stack";

export interface ReefAsset extends ImageAsset {
  readonly category: "reef";
  readonly kind: ReefKind;
}

/** [kind, index, w, h] of every rock (file <kind>-<index>.png). */
const REEF_ROWS: readonly (readonly [ReefKind, number, number, number])[] = [
  ["cluster", 1, 49, 51],
  ["cluster", 2, 56, 42],
  ["cluster", 3, 57, 41],
  ["cluster", 4, 55, 49],
  ["cluster", 5, 57, 43],
  ["cluster", 6, 60, 36],
  ["cluster", 7, 54, 47],
  ["cluster", 8, 53, 50],
  ["cluster", 9, 56, 46],
  ["cluster", 10, 55, 49],
  ["cluster", 11, 56, 38],
  ["cluster", 12, 55, 50],
  ["cluster", 13, 58, 39],
  ["stub", 1, 26, 13],
  ["stub", 2, 28, 19],
  ["stub", 3, 26, 18],
  ["stub", 4, 26, 18],
  ["stub", 5, 26, 18],
  ["stub", 6, 26, 15],
  ["stack", 1, 60, 70],
  ["stack", 2, 72, 49],
  ["stack", 3, 71, 66],
];

export const REEF_ASSETS: readonly ReefAsset[] = REEF_ROWS.map(
  ([kind, index, w, h]) => ({
    key: `reef-${kind}-${index}`,
    path: `assets/reefs/${kind}-${index}.png`,
    w,
    h,
    category: "reef",
    kind,
  }),
);
