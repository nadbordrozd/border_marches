/**
 * The animation loops of the battle and the map: a frame that fails to draw
 * is reported and the next one is drawn all the same (bead
 * border_marches-bzc.314).
 */

/** Different errors one loop reports; the rest are most likely the same. */
const REPORTS = 10;

/**
 * A reporter that writes each error once to the console, so a fault in
 * every frame is one line and not sixty a second.
 */
export function reportOnce(what: string): (error: unknown) => void {
  const seen = new Set<string>();
  return (error) => {
    const key = String(error);
    if (seen.has(key) || seen.size >= REPORTS) return;
    seen.add(key);
    console.error(`${what} failed, going on:`, error);
  };
}

/**
 * Calls `step` once an animation frame until the returned function is
 * called. The next frame is booked first: no error in a step ends the loop.
 */
export function frameLoop(
  what: string,
  step: (now: number) => void,
): () => void {
  const report = reportOnce(what);
  let id = 0;
  const tick = (now: number): void => {
    id = requestAnimationFrame(tick);
    try {
      step(now);
    } catch (error) {
      report(error);
    }
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/**
 * Empties a canvas and puts its context back to its first state: a drawing
 * cut short leaves clips, alpha and saved states behind.
 */
export function resetCanvas(canvas: HTMLCanvasElement): void {
  const { width } = canvas;
  canvas.width = width;
}
