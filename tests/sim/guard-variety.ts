/**
 * Guard variety (bead bzc.261, MAP_COMPOSITION.md section 12.3): how many
 * different creatures guard a map. Map generation only, no battles or
 * games: every named map (its preview roll) and random maps of every size.
 *
 *   node tests/sim/run.mjs ./tests/sim/guard-variety.ts [options]
 *
 *   --seeds 5            random maps per size (seeds 1..n)
 *   --sizes S,SM,M,L,XL  random map sizes
 *   --named false        leave the named maps out
 *   --water coast        random maps' water
 *   --tiers              print each tier's roster coverage per map
 *
 * A map's guards are its monsters (every stack a hero meets on the map, a
 * site's watch and the starts' own included). Per map: the guards, the
 * distinct creatures, the most common creature and its share, and per tier
 * how many of the creatures that may guard it (land or sea, outside start
 * areas: guardPool.ts guardCandidates) stand on the map.
 */
import { generateMap } from "../../src/core/map/generate.ts";
import { buildNamedMap } from "../../src/core/map/named.ts";
import type { MapSize } from "../../src/core/map/gen/config.ts";
import type { GameMap } from "../../src/core/map/types.ts";
import { getCreature } from "../../src/data/creatures.ts";
import { guardCandidates } from "../../src/data/guardPool.ts";
import { NAMED_MAPS } from "../../src/data/named-maps.ts";

const TIERS = [1, 2, 3, 4, 5, 6];

/** The creatures that may guard each tier, on land or at sea. */
const eligible = new Map(
  TIERS.map((t) => [
    t,
    new Set([
      ...guardCandidates(t).map((c) => c.id),
      ...guardCandidates(t, { sea: true }).map((c) => c.id),
    ]),
  ]),
);

interface Row {
  label: string;
  guards: number;
  distinct: number;
  top: string;
  topShare: number;
  /** Per tier: guards, distinct creatures, eligible creatures. */
  tiers: Array<{ tier: number; guards: number; seen: number; of: number }>;
}

function measure(label: string, map: GameMap): Row {
  const list = map.objects
    .filter((o) => o.kind === "monster")
    .map((o) => String(o.data["creature"]));
  const counts = new Map<string, number>();
  for (const c of list) counts.set(c, (counts.get(c) ?? 0) + 1);
  let top = "-";
  let most = 0;
  for (const [c, n] of counts) {
    if (n > most) {
      most = n;
      top = c;
    }
  }
  return {
    label,
    guards: list.length,
    distinct: counts.size,
    top,
    topShare: list.length === 0 ? 0 : most / list.length,
    tiers: TIERS.map((t) => {
      const here = list.filter((c) => getCreature(c).tier === t);
      return {
        tier: t,
        guards: here.length,
        seen: new Set(here).size,
        of: eligible.get(t)?.size ?? 0,
      };
    }),
  };
}

function parseArgs(args: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? "";
    if (a.startsWith("--")) {
      const next = args[i + 1];
      out.set(
        a.slice(2),
        next === undefined || next.startsWith("--") ? "true" : next,
      );
    }
  }
  return out;
}

const pct = (x: number): string => `${Math.round(100 * x)}%`.padStart(4);

function print(rows: readonly Row[], tiers: boolean): void {
  for (const r of rows) {
    const cover = r.tiers
      .map((t) => `t${t.tier} ${t.seen}/${t.of} (${t.guards})`)
      .join("  ");
    console.log(
      `${r.label.padEnd(26)} guards ${String(r.guards).padStart(4)}  distinct ${String(r.distinct).padStart(3)}  top ${pct(r.topShare)} ${r.top}${tiers ? `\n${"".padEnd(27)}${cover}` : ""}`,
    );
  }
}

export function main(args: readonly string[]): number {
  const opt = parseArgs(args);
  const seeds = Number(opt.get("seeds") ?? 5);
  const sizes = (opt.get("sizes") ?? "S,SM,M,L,XL").split(",") as MapSize[];
  const water = (opt.get("water") ?? "coast") as "none" | "coast";
  const tiers = opt.has("tiers");
  const rows: Row[] = [];
  if (opt.get("named") !== "false") {
    for (const def of NAMED_MAPS) {
      rows.push(measure(`named ${def.id}`, buildNamedMap(def.id)));
    }
    print(rows, tiers);
  }
  for (const size of sizes) {
    const sized: Row[] = [];
    for (let seed = 1; seed <= seeds; seed++) {
      sized.push(
        measure(`${size} seed ${seed}`, generateMap(seed, { size, water })),
      );
    }
    print(sized, tiers);
    const mean = (f: (r: Row) => number): number =>
      sized.reduce((t, r) => t + f(r), 0) / sized.length;
    const cover = TIERS.map(
      (t, i) =>
        `t${t} ${mean((r) => r.tiers[i]?.seen ?? 0).toFixed(1)}/${eligible.get(t)?.size ?? 0}`,
    ).join("  ");
    console.log(
      `${`${size} mean`.padEnd(26)} guards ${mean((r) => r.guards)
        .toFixed(0)
        .padStart(
          4,
        )}  distinct ${mean((r) => r.distinct).toFixed(1)}  top ${pct(mean((r) => r.topShare))} (max ${pct(Math.max(...sized.map((r) => r.topShare)))})  ${cover}`,
    );
    rows.push(...sized);
  }
  return 0;
}
