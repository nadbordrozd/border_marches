/* global setInterval, clearInterval */
// A time limit that counts only the time the computer is awake (bead
// border_marches-bzc.311). A Mac that sleeps in the middle of a check stops
// the browser and the script together, but the clock behind setTimeout runs
// on: at the wake every plain limit has passed at once, before the browser
// can answer, and a healthy page looks hung.

/** How often the clock is read. */
export const TICK_MS = 1000;
/** The most one tick may count, however late it comes. */
export const MOST_PER_TICK_MS = 5000;
/** A tick this late means that the computer slept. */
export const SLEPT_MS = 15000;

/**
 * Calls `onLimit` once `ms` of awake time have passed; returns a function
 * that cancels it. `onSlept` hears of each sleep, with its length in ms.
 */
export function awakeTimeout(ms, onLimit, onSlept = () => {}) {
  let last = Date.now();
  let awake = 0;
  const timer = setInterval(
    () => {
      const now = Date.now();
      const passed = now - last;
      last = now;
      awake += Math.min(passed, MOST_PER_TICK_MS);
      if (passed >= SLEPT_MS) onSlept(passed);
      if (awake < ms) return;
      clearInterval(timer);
      onLimit();
    },
    Math.min(TICK_MS, ms),
  );
  return () => clearInterval(timer);
}
