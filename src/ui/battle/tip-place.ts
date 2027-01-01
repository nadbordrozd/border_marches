/**
 * Where the attack's forecast goes (bead border_marches-bzc.321.6): beside
 * the stack it is about, wherever it hides the least of the others. It used
 * to hang over the target's head, which in a crowd is the next rank. Pure;
 * boxes are in the pixels of the view the tooltip lives in.
 */

export interface TipBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

function shared(a: TipBox, b: TipBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Air between the tooltip and its stack, and to the view's edges. */
const GAP = 6;
const EDGE = 4;
/** Cost of a hidden square pixel of a head and of a body. */
const HEAD = 6;
const BODY = 1;
/** Cost of a pixel between the tooltip and its stack. */
const FAR = 12;

/**
 * The top left corner of a `size` tooltip about the stack in `target`:
 * tried above it, below it and at its sides, close first and then further
 * out, never outside the view nor over its first `top` pixels (the banners
 * of the turn order, bead bzc.321.37).
 */
export function tipSpot(
  size: { readonly w: number; readonly h: number },
  view: { readonly w: number; readonly h: number; readonly top?: number },
  target: TipBox,
  stacks: readonly { readonly head: TipBox; readonly body: TipBox }[],
): { readonly x: number; readonly y: number } {
  const { w, h } = size;
  const midX = target.x + target.w / 2 - w / 2;
  const midY = target.y + target.h / 2 - h / 2;
  let best = { x: midX, y: target.y - GAP - h };
  let least = Infinity;
  const inside = (v: number, most: number, from = 0): number =>
    Math.max(from + EDGE, Math.min(v, Math.max(EDGE, most - EDGE)));
  for (let far = 0; far <= 6; far++) {
    const d = GAP + far * 32;
    const near = [
      [midX, target.y - d - h],
      [midX, target.y + target.h + d],
      [target.x + target.w + d, midY],
      [target.x - d - w, midY],
      [target.x + target.w + d, target.y - d - h],
      [target.x - d - w, target.y - d - h],
      [target.x + target.w + d, target.y + target.h + d],
      [target.x - d - w, target.y + target.h + d],
    ] as const;
    near.forEach(([x0, y0], i) => {
      const x = inside(x0, view.w - w);
      const y = inside(y0, view.h - h, view.top);
      const box = { x, y, w, h };
      // The order of the list breaks near ties; a clamped spot that slid
      // back over its own stack pays for it as for any other.
      let cost = far * 32 * FAR + i * 40;
      for (const s of stacks)
        cost += HEAD * shared(box, s.head) + BODY * shared(box, s.body);
      if (cost < least) {
        least = cost;
        best = { x, y };
      }
    });
  }
  return best;
}
