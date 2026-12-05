/**
 * Day ledger for BALANCE.md section 14 (bead bzc.243; simulation tier by
 * location, never part of `npx vitest run`, but plain arithmetic: no
 * battle, map or AI runs): the day each faction can first afford its tier
 * 4, 5 and 6 dwellings with the current building and creature data.
 *
 *   node tests/sim/run.mjs ./tests/sim/dwelling-ledger.ts [--no-spring]
 *
 * Income is ECONOMY.md 8's start region (the same for every faction):
 * Sawmill flagged day 2, Ore Pit day 4, Essence Spring day 5, a second
 * Sawmill day 8, Gold Mine day 9 (a mine pays from the day after its
 * flag); week 1 pickups as in ECONOMY 8.2; from week 2 two gold piles
 * (500), a chest as gold, a wood pile (7), an ore pile (4) and essence
 * crystals (3) a week. One building a day, in the order Town Hall, tier 2,
 * Fort 1, tier 3, Marketplace, City Hall, tier 4, tier 5, tier 6 (missing
 * requirements first), built before the day's recruiting. Players:
 *
 * - rush: recruits in week 1 only, then saves (one tier 6 to date it);
 * - saver: recruits everything it can every day and builds nothing else;
 * - normal: the saver, plus 3000 gold a week from week 2 for the rest of
 *   the town (guild, fort, silo, Drills, a hero), and buys a missing
 *   resource at the marketplace when it has the gold.
 */
import { CHEST, MARKET_BUY_PRICE, MINES } from "../../src/data/economy.ts";
import { STARTING_RESOURCES } from "../../src/data/economy.ts";
import { rosterOf } from "../../src/data/factionCreatures.ts";
import { townTree } from "../../src/data/factions.ts";
import type {
  ResourceAmounts,
  ResourceId,
  Resources,
} from "../../src/data/types.ts";

const KEYS: readonly ResourceId[] = ["gold", "wood", "ore", "essence"];
const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
] as const;

const WEEK1: Readonly<Record<number, ResourceAmounts>> = {
  1: { wood: 7, gold: 500 },
  2: { gold: 600 },
  3: { essence: 3, wood: 6 },
  4: { ore: 4, gold: CHEST.gold },
  6: { wood: 8 },
  7: { gold: 400 },
};
const LATER: Readonly<Record<number, ResourceAmounts>> = {
  1: { gold: 500 },
  2: { wood: 7 },
  3: { gold: 500, ore: 4 },
  4: { gold: CHEST.gold },
  5: { essence: 3 },
};
const MINE_DAYS: ReadonlyArray<readonly [number, ResourceId]> = [
  [2, "wood"],
  [4, "ore"],
  [5, "essence"],
  [8, "wood"],
  [9, "gold"],
];
/** Gold a week for the rest of the town (the normal player), from week 2. */
const OVERHEAD = 3000;

export type Player = "rush" | "saver" | "normal";

function afford(r: Resources, c: ResourceAmounts, n = 1): boolean {
  return KEYS.every((k) => r[k] >= (c[k] ?? 0) * n);
}

function pay(r: Resources, c: ResourceAmounts, n = 1): void {
  for (const k of KEYS) r[k] -= (c[k] ?? 0) * n;
}

interface Ledger {
  /** Days the tier 4, 5 and 6 dwellings stand (0: not within the days). */
  days: number[];
  /** Creatures recruited, by id. */
  bought: Map<string, number>;
}

/**
 * What `player` of `faction` builds and recruits through `last` days
 * (bead bzc.250: the week N armies of tests/sim/attrition.ts).
 */
export function ledgerRecruits(
  faction: string,
  player: Player,
  last: number,
): Map<string, number> {
  return run(faction, player, false, last).bought;
}

function run(
  faction: string,
  player: Player,
  noSpring: boolean,
  last = 70,
): Ledger {
  const tree = townTree(faction as never);
  if (tree === undefined) throw new Error(`no tree for ${faction}`);
  const roster = rosterOf(faction);
  const dwellingOf = (tier: number): string => {
    const c = roster[tier - 1];
    const id = tree.order.find((x) => tree.buildings[x]?.dwelling === c?.id);
    if (id === undefined) throw new Error(`${faction}: no tier ${tier}`);
    return id;
  };
  const r: Resources = { ...STARTING_RESOURCES };
  const built = new Set(
    tree.order.filter((id) => tree.buildings[id]?.startBuilt === true),
  );
  const stock = new Map<string, number>();
  const grow = (): void => {
    for (const c of roster)
      if (built.has(dwellingOf(c.tier)))
        stock.set(c.id, (stock.get(c.id) ?? 0) + c.growth);
  };
  grow();
  const path: string[] = [];
  const visit = (id: string): void => {
    if (built.has(id) || path.includes(id)) return;
    for (const q of tree.buildings[id]?.requires ?? []) visit(q);
    path.push(id);
  };
  for (const id of [
    "town-hall",
    dwellingOf(2),
    "fort-1",
    dwellingOf(3),
    "marketplace",
    "city-hall",
    dwellingOf(4),
    dwellingOf(5),
    dwellingOf(6),
  ])
    visit(id);
  const when = new Map<string, number>();
  const bought = new Map<string, number>();
  for (let day = 1; day <= last; day++) {
    if (day > 1) {
      r.gold += Math.max(
        ...[...built].map((id) => tree.buildings[id]?.hallIncome ?? 0),
      );
      for (const [flag, res] of MINE_DAYS)
        if (flag < day && !(noSpring && res === "essence"))
          r[res] += MINES[res].income;
      if (day % 7 === 1) {
        grow();
        if (player === "normal") r.gold -= OVERHEAD;
      }
    }
    const pickups = (day <= 7 ? WEEK1[day] : LATER[((day - 1) % 7) + 1]) ?? {};
    for (const k of KEYS) r[k] += pickups[k] ?? 0;
    const next = path.find((id) => !built.has(id));
    const def = next === undefined ? undefined : tree.buildings[next];
    if (next !== undefined && def !== undefined) {
      if (
        !afford(r, def.cost) &&
        player === "normal" &&
        built.has("marketplace")
      )
        buyMissing(r, def.cost);
      if (afford(r, def.cost)) {
        pay(r, def.cost);
        built.add(next);
        when.set(next, day);
        const c = roster.find((x) => x.id === def.dwelling);
        if (c !== undefined) stock.set(c.id, (stock.get(c.id) ?? 0) + c.growth);
      }
    }
    for (const c of [...roster].reverse()) {
      if (player === "rush" && day > 7 && c.tier !== 6) continue;
      const have = stock.get(c.id) ?? 0;
      let n = 0;
      while (n < have && afford(r, c.cost, n + 1)) n++;
      if (player === "rush" && day > 7) n = Math.min(n, 1);
      if (n > 0) {
        pay(r, c.cost, n);
        stock.set(c.id, have - n);
        bought.set(c.id, (bought.get(c.id) ?? 0) + n);
      }
    }
  }
  return {
    days: [4, 5, 6].map((t) => when.get(dwellingOf(t)) ?? 0),
    bought,
  };
}

/** Buys what `cost` lacks at the marketplace when the gold covers it all. */
function buyMissing(r: Resources, cost: ResourceAmounts): void {
  let gold = cost.gold ?? 0;
  for (const k of KEYS)
    if (k !== "gold")
      gold += Math.max(0, (cost[k] ?? 0) - r[k]) * MARKET_BUY_PRICE[k];
  if (r.gold < gold) return;
  for (const k of KEYS) {
    if (k === "gold") continue;
    const missing = Math.max(0, (cost[k] ?? 0) - r[k]);
    r.gold -= missing * MARKET_BUY_PRICE[k];
    r[k] += missing;
  }
}

const cell = (day: number): string =>
  day === 0 ? "-" : `${day} (w${Math.ceil(day / 7)})`;

export function main(args: readonly string[]): number {
  const noSpring = args.includes("--no-spring");
  console.log(
    `Days the tier 4, 5 and 6 dwellings stand${noSpring ? " (no essence spring)" : ""}\n`,
  );
  console.log("| Faction | Player | Tier 4 | Tier 5 | Tier 6 |");
  console.log("| --- | --- | --: | --: | --: |");
  for (const f of FACTIONS)
    for (const p of ["rush", "saver", "normal"] as const) {
      const [t4, t5, t6] = run(f, p, noSpring).days;
      console.log(
        `| ${f} | ${p} | ${cell(t4 ?? 0)} | ${cell(t5 ?? 0)} | ${cell(t6 ?? 0)} |`,
      );
    }
  return 0;
}
