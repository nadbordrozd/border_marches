// The lights of the painted lands that are not the Realm's gold (beads
// border_marches-bzc.280 and bzc.282): for every kind of surface a colour list
// from dark to light, looked up by a golden picture's own light. Used by
// town-style.mjs and town-collage.mjs.
import { parseColour } from "./png.mjs";

const ramp = (stops) => {
  const at = stops.map(([t, c]) => [t, parseColour(c)]);
  return (v) => {
    const i = Math.max(1, at.findIndex(([t]) => t >= v));
    const [a, ca] = at[i - 1], [b, cb] = at[i];
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return [0, 1, 2].map((n) => Math.round(ca[n] + (cb[n] - ca[n]) * k));
  };
};

export const LIGHTS = {
  // Snow at blue dusk.
  dwarves: {
    grass: ramp([[0, "#101a33"], [0.18, "#22385a"], [0.32, "#48659a"], [0.48, "#89a1cf"], [0.62, "#bfd0ec"], [1, "#f4f8ff"]]),
    earth: ramp([[0, "#1d1a22"], [0.3, "#4d423f"], [0.55, "#85725f"], [0.75, "#b19a80"], [1, "#e9dcc8"]]),
    rock: ramp([[0, "#161d38"], [0.3, "#3c4767"], [0.55, "#7584a8"], [0.8, "#b6c4e0"], [1, "#f4f8ff"]]),
    sky: ramp([[0, "#1c2a55"], [0.4, "#3a4f86"], [0.62, "#6f7db0"], [0.8, "#b793ad"], [0.92, "#eab196"], [1, "#ffdcb0"]]),
  },
  // A churchyard under a full moon.
  undead: {
    grass: ramp([[0, "#0c1428"], [0.2, "#182c40"], [0.37, "#2a4c55"], [0.57, "#47786f"], [0.76, "#7fae98"], [1, "#d8f0dc"]]),
    earth: ramp([[0, "#1b1524"], [0.3, "#4a3c4c"], [0.55, "#83707c"], [0.75, "#b19fa6"], [1, "#e6dcdc"]]),
    rock: ramp([[0, "#15142e"], [0.3, "#38355f"], [0.5, "#66648f"], [0.7, "#a4a4cb"], [1, "#eef0ff"]]),
    sky: ramp([[0, "#14143a"], [0.35, "#30245f"], [0.55, "#5b3f88"], [0.74, "#9667a6"], [0.9, "#cf98bd"], [1, "#f3d6df"]]),
    water: ramp([[0, "#0f1236"], [0.35, "#2b3a78"], [0.6, "#5c74b8"], [1, "#e6ecff"]]),
  },
};
