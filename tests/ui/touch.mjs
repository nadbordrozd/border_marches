// A finger for the browser checks (bead border_marches-bzc.325.3). `send` is
// the check's own DevTools call: send(method, params) => Promise.

/** One touch event with these fingers down, [x, y] each. */
export const touchEvent = (send, type, points) =>
  send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(([x, y], i) => ({
      x: Math.round(x),
      y: Math.round(y),
      id: i + 1,
      radiusX: 4,
      radiusY: 4,
      force: 1,
    })),
  });

/**
 * A tap. Both events are sent at once: waiting in between, on a busy
 * computer, holds the finger down until the game takes it for a long press.
 */
export const tapAt = (send, x, y) =>
  Promise.all([
    touchEvent(send, "touchStart", [[x, y]]),
    touchEvent(send, "touchEnd", []),
  ]);
