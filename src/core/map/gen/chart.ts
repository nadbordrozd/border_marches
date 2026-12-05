/**
 * A drawn layout (bead bzc.196): the zone stage of a map with a
 * {@link MapChart}. Instead of seeding zones at random, the mainland is cut
 * from the chart's outline (its coast wandering by noise), the isles and
 * inland lakes are ragged ellipses (an isle may hold a neutral town, bead
 * bzc.246), and each mainland cell joins the nearest of the chart's zone
 * seeds after the same domain warp as any map's zones, so the borders
 * meander. Each zone is all one ground. The sea goes in here, so the passes
 * (chosen as on any map) only join zones across land; isles are reached by
 * ship (gen/state.ts `seaPass`).
 *
 * Only a named map has a chart (named.ts); no other map runs any of this.
 */
import type { ChartLake, MapChart } from "./config.ts";
import { components, fbm, N4, N8 } from "./grid.ts";
import { T, stageSalt } from "./state.ts";
import type { GenState, ZoneInfo } from "./state.ts";
import {
  assignTiers,
  chooseConnections,
  smoothZones,
  warpField,
  zoneAdjacency,
} from "./zones.ts";

/** Smallest piece of land or enclosed water the noisy coast may leave. */
const SPECK = 30;
/** An isle's zone counts as this deep: its finds are the richest. */
const ISLE_TIER = 3;

/** Whether (x, y) lies inside a polygon of points in cells. */
function inside(
  points: ReadonlyArray<readonly [number, number]>,
  x: number,
  y: number,
): boolean {
  let odd = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i] ?? [0, 0];
    const [bx, by] = points[j] ?? [0, 0];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax))
      odd = !odd;
  }
  return odd;
}

/** The cells of a ragged ellipse (an isle or a lake). */
function blob(st: GenState, shape: ChartLake, salt: number): number[] {
  const { g } = st;
  const cx = shape.at[0] * g.w;
  const cy = shape.at[1] * g.h;
  const [rx, ry] = shape.radius;
  const out: number[] = [];
  for (let i = 0; i < g.n; i++) {
    const x = g.x(i);
    const y = g.y(i);
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d + (fbm(x, y, 4, salt, 2) - 0.5) * 1.1 < 1) out.push(i);
  }
  return out;
}

/** 1 on the mainland, 2 + k on isle k, 0 on the sea. */
function landMask(st: GenState, chart: MapChart): Int32Array {
  const { g } = st;
  const outline = chart.land.map(
    ([x, y]) => [x * g.w, y * g.h] as [number, number],
  );
  const broadX = stageSalt(st, "chart-coast-x");
  const broadY = stageSalt(st, "chart-coast-y");
  const fineX = stageSalt(st, "chart-fine-x");
  const fineY = stageSalt(st, "chart-fine-y");
  const amp = chart.wobble;
  const shift = (x: number, y: number, broad: number, fine: number): number =>
    (fbm(x, y, 9, broad, 3) - 0.5) * 2 * amp +
    (fbm(x, y, 3, fine, 2) - 0.5) * amp * 0.7;
  const mask = new Int32Array(g.n);
  for (let i = 0; i < g.n; i++) {
    const x = g.x(i);
    const y = g.y(i);
    const px = x + 0.5 + shift(x, y, broadX, fineX);
    const py = y + 0.5 + shift(x, y, broadY, fineY);
    if (inside(outline, px, py)) mask[i] = 1;
  }
  chart.isles.forEach((isle, k) => {
    for (const i of blob(st, isle, stageSalt(st, `chart-isle-${k}`)))
      mask[i] = 2 + k;
  });
  // The mainland and each isle in one piece: other specks are sea.
  for (let code = 1; code < 2 + chart.isles.length; code++) {
    const parts = components(g, (i) => mask[i] === code, 4);
    const most = Math.max(...parts.sizes);
    parts.cells.forEach((cells) => {
      if (cells.length < most) for (const i of cells) mask[i] = 0;
    });
  }
  // A puddle the noise shut inside the land is land.
  components(g, (i) => mask[i] === 0, 4).cells.forEach((cells) => {
    if (cells.length >= SPECK) return;
    const near = cells
      .flatMap((i) => g.around(i, N4))
      .map((j) => mask[j] ?? 0)
      .find((m) => m !== 0);
    for (const i of cells) mask[i] = near ?? 0;
  });
  return mask;
}

/**
 * Zones, sea, lakes, connections and tiers from the chart. Zone ids run:
 * the starts (player order), the mainland's other zones, the isles, the
 * Hold last (as the random layout orders them).
 */
export function layoutChart(st: GenState, chart: MapChart): void {
  const { g } = st;
  const starts = chart.zones
    .filter((z) => z.role === "start")
    .sort((a, b) => (a.player ?? 0) - (b.player ?? 0));
  const holds = chart.zones.filter((z) => z.role === "hold");
  if (starts.length !== st.players || holds.length !== 1) {
    throw new Error("mapgen: a chart wants a start per player and one Hold");
  }
  const wild = chart.zones.filter(
    (z) => z.role === "middle" || z.role === "town",
  );
  const mainland = [...starts, ...wild, ...holds];
  const outer = mainland.length - 1;
  const isleIds = chart.isles.map((_, k) => outer + k);
  const holdId = outer + chart.isles.length;
  const idOf = (m: number): number => (m < outer ? m : holdId);

  const mask = landMask(st, chart);
  const warp = warpField(st, mainland.length);
  const label = new Int32Array(g.n).fill(-1);
  for (let i = 0; i < g.n; i++) {
    if (mask[i] !== 1) continue;
    let best = 0;
    let bestD = Infinity;
    mainland.forEach((z, k) => {
      const dx = z.at[0] * g.w - (warp.px[i] ?? 0);
      const dy = z.at[1] * g.h - (warp.py[i] ?? 0);
      // A heavier seed counts its distances shorter.
      const d = (dx * dx + dy * dy) / (z.weight ?? 1);
      if (d < bestD) {
        best = k;
        bestD = d;
      }
    });
    label[i] = idOf(best);
  }
  for (let i = 0; i < g.n; i++) {
    const m = mask[i] ?? 0;
    if (m >= 2) label[i] = isleIds[m - 2] ?? 0;
  }
  // The sea takes the zone of the nearest land, so a zone line meets the
  // water only where two lands do and no coast is walled off from its sea.
  const queue: number[] = [];
  for (let i = 0; i < g.n; i++) if ((label[i] ?? -1) >= 0) queue.push(i);
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k] ?? 0;
    for (const j of g.around(i, N8)) {
      if (label[j] !== -1) continue;
      label[j] = label[i] ?? 0;
      queue.push(j);
    }
  }
  st.zone.set(label);
  smoothZones(st, holdId + 1);

  const zone = (
    id: number,
    role: ZoneInfo["role"],
    at: readonly [number, number],
    ground: ZoneInfo["main"],
    player?: number,
  ): ZoneInfo => ({
    id,
    role,
    ...(player !== undefined ? { player } : {}),
    tier: 0,
    sx: at[0] * g.w,
    sy: at[1] * g.h,
    main: ground,
    secondary: ground,
    area: 0,
  });
  st.zones = [
    ...[...starts, ...wild].map((z, id) =>
      zone(id, z.role, z.at, z.ground, z.player),
    ),
    ...chart.isles.map((z, k) =>
      zone(isleIds[k] ?? 0, z.town ? "town" : "middle", z.at, z.ground),
    ),
    ...holds.map((z) => zone(holdId, "hold", z.at, z.ground)),
  ];
  for (let i = 0; i < g.n; i++) {
    const z = st.zones[st.zone[i] ?? 0];
    if (z) z.area++;
  }
  for (const z of chart.zones) {
    const info = st.zones[idOf(mainland.indexOf(z))];
    if (info && z.town) info.townAt = [z.town[0] * g.w, z.town[1] * g.h];
  }
  chart.isles.forEach((z, k) => {
    const info = st.zones[isleIds[k] ?? 0];
    if (info && z.town) info.townAt = [z.town[0] * g.w, z.town[1] * g.h];
  });

  // The sea, then the inland lakes (two cells or more from the sea).
  for (let i = 0; i < g.n; i++) if (mask[i] === 0) st.terrain[i] = T.water;
  const coast = (i: number): boolean =>
    mask[i] === 0 || g.around(i, N8).some((j) => mask[j] === 0);
  chart.lakes.forEach((lake, k) => {
    for (const i of blob(st, lake, stageSalt(st, `chart-lake-${k}`))) {
      if (!coast(i) && !g.around(i, N8).some(coast)) st.terrain[i] = T.water;
    }
  });

  // The chart's ways between zones (each wants a land border), else the
  // random layout's own choice.
  const at = (k: number): number => {
    const z = chart.zones[k];
    const n = z === undefined ? -1 : mainland.indexOf(z);
    if (n < 0) throw new Error(`mapgen: chart link to zone ${k}`);
    return idOf(n);
  };
  if (chart.links === undefined) st.connections = chooseConnections(st);
  else {
    const borders = zoneAdjacency(st);
    st.connections = chart.links.map(([p, q]) => {
      const a = Math.min(at(p), at(q));
      const b = Math.max(at(p), at(q));
      const border = borders.get(`${a}-${b}`) ?? 0;
      if (border === 0) {
        throw new Error(`mapgen: chart zones ${p} and ${q} share no border`);
      }
      return { a, b, border };
    });
  }
  assignTiers(st);
  for (const id of isleIds) {
    const z = st.zones[id];
    if (z) z.tier = ISLE_TIER;
  }
}
