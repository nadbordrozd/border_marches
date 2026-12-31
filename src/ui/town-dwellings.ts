/**
 * The town's dwellings and recruiting (beads border_marches-bzc.61 and
 * bzc.275, docs/design/UI_V2.md UI2-10): the pure part, with no DOM, so the
 * unit tier can check it.
 *
 * - {@link dwellingStrip} lists the faction's dwellings in tier order, each
 *   with its creature, whether it is built, the creatures available and
 *   the weekly growth.
 * - {@link recruitSummary} is the line under the town bar's Recruit button,
 *   {@link dwellingBadge} the count on a dwelling in the panorama.
 * - {@link recruitQuote} is a recruit card's numbers: cost each, available,
 *   to recruit and total, with the most the player can recruit and, when
 *   that is none, why.
 * - {@link recruitAllSummary} and {@link RECRUIT_ALL_BLOCKED} are the
 *   "Recruit all" button's toast and disabled tooltip (bead bzc.104).
 */
import {
  builtStock,
  dwellingGrowth,
  growthText,
  maxAffordable,
  posterGrowth,
  scaleResources,
} from "../core/game/index.ts";
import type {
  RecruitAllBlock,
  RecruitAllPlan,
  TownState,
} from "../core/game/index.ts";
import type { ResourceId } from "../core/map/types.ts";
import { getCreature } from "../data/creatures.ts";
import { RESOURCE_IDS, RESOURCE_NAMES } from "../data/economy.ts";
import { buildingDef, townTree } from "../data/factions.ts";
import { DAYS_PER_WEEK } from "../data/hero.ts";
import type {
  BuildingId,
  CreatureId,
  ResourceAmounts,
  Resources,
} from "../data/types.ts";
import { hallLayout } from "./town-hall.ts";

/** One dwelling of the strip. */
export interface DwellingView {
  readonly building: BuildingId;
  /** The dwelling's name ("Squires' Hall"). */
  readonly name: string;
  readonly creature: CreatureId;
  readonly tier: number;
  readonly built: boolean;
  /** Creatures to recruit now (0 until built). */
  readonly available: number;
  /**
   * Creatures added a week, the +50% Keystone included: a rate, so 0.5
   * (one every two weeks) or 1.5 (one, then two); words by growthText.
   */
  readonly growth: number;
  /** Creatures a Recruiting Poster adds to that in a week it grows. */
  readonly poster: number;
}

/**
 * `percent`: what the player's Recruiting Poster adds a week
 * (playerGrowthPercent). The faction's dwellings in tier order; empty for a town with no tree. */
export function dwellingStrip(town: TownState, percent = 0): DwellingView[] {
  const tree = townTree(town.faction);
  if (tree === undefined) return [];
  const bonus = town.buildings.some(
    (b) => buildingDef(town.faction, b)?.growthBonus === true,
  );
  return hallLayout(tree).dwellings.flatMap((column) => {
    const building = column.buildings[0];
    if (building === undefined) return [];
    const built = town.buildings.includes(building);
    const growth = dwellingGrowth(town, column.creature) * (bonus ? 1.5 : 1);
    return [
      {
        building,
        name: buildingDef(town.faction, building)?.name ?? building,
        creature: column.creature,
        tier: column.tier,
        built,
        available: built
          ? (town.dwellings[column.creature]?.available ?? 0)
          : 0,
        growth,
        poster: growth < 1 ? 0 : posterGrowth(growth, percent),
      },
    ];
  });
}

/**
 * What a dwelling brings, for the Build window: its weekly growth, and
 * before it stands that it opens full ("7 at once, then +7 a week").
 */
export function growthLine(town: TownState, creature: CreatureId): string {
  const growth = dwellingGrowth(town, creature);
  if (town.dwellings[creature] !== undefined) return growthText(growth);
  const bonus = town.buildings.some(
    (b) => buildingDef(town.faction, b)?.growthBonus === true,
  );
  return `${builtStock(growth, bonus).added} at once, then ${growthText(growth)}`;
}

/** Is anyone waiting to be recruited? The line under "Recruit". */
export function recruitSummary(strip: readonly DwellingView[]): {
  readonly text: string;
  readonly waiting: number;
} {
  const waiting = strip.reduce((n, d) => n + d.available, 0);
  if (waiting > 0) return { text: `${waiting} waiting`, waiting };
  return {
    text: strip.some((d) => d.built) ? "None left" : "No dwellings",
    waiting,
  };
}

/**
 * The count shown on a dwelling in the panorama (bead bzc.274's `badge`):
 * the creatures waiting there, or null with none or for any other building.
 */
export function dwellingBadge(
  town: TownState,
  building: BuildingId,
): string | null {
  const creature = buildingDef(town.faction, building)?.dwelling;
  if (creature === undefined || !town.buildings.includes(building)) return null;
  const n = town.dwellings[creature]?.available ?? 0;
  return n > 0 ? String(n) : null;
}

/** Days from `day` to the next weekly growth (day 1 of the next week). */
export function daysToGrowth(day: number): number {
  return (
    DAYS_PER_WEEK -
    ((((day - 1) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK)
  );
}

/** When the dwellings next grow. */
export function growthNote(day: number): string {
  const n = daysToGrowth(day);
  return n === 1
    ? "New creatures arrive tomorrow."
    : `New creatures arrive in ${n} days.`;
}

/** A recruit card's numbers for `count` creatures. */
export interface RecruitQuote {
  /** Cost of one creature. */
  readonly each: ResourceAmounts;
  readonly available: number;
  /** The most the player can recruit now (available and affordable). */
  readonly max: number;
  /** The recruit count, clamped to 0..max. */
  readonly count: number;
  readonly total: Resources;
  /** Why `max` is 0, or null. */
  readonly reason: string | null;
}

/** The first resource the player is short of for one creature. */
function shortOf(cost: ResourceAmounts, have: Resources): ResourceId | null {
  return RESOURCE_IDS.find((r) => (cost[r] ?? 0) > have[r]) ?? null;
}

/**
 * What a "Recruit all" plan buys (bead bzc.104), in its order (highest
 * tier first): "1 T-Rex, 3 Raptors and 14 Cavemen"; "" for none.
 */
export function recruitAllList(plan: RecruitAllPlan): string {
  const parts = plan.steps.map((s) => {
    const def = getCreature(s.creature);
    return `${s.count} ${s.count === 1 ? def.name : def.plural}`;
  });
  const last = parts.pop() ?? "";
  return parts.length > 0 ? `${parts.join(", ")} and ${last}` : last;
}

/** The toast after "Recruit all": "Recruited 1 T-Rex and 3 Raptors." */
export function recruitAllSummary(plan: RecruitAllPlan): string {
  return plan.steps.length === 0
    ? "Nothing recruited."
    : `Recruited ${recruitAllList(plan)}.`;
}

/** Why "Recruit all" is disabled: the tooltip of the greyed button. */
export const RECRUIT_ALL_BLOCKED: Readonly<Record<RecruitAllBlock, string>> = {
  "not-owner": "Only the town's owner can recruit here.",
  "no-dwellings": "Nothing to recruit: build a dwelling first.",
  "no-stock":
    "Nothing to recruit: the dwellings are empty until day 1 of next week.",
  resources: "Nothing to recruit: not enough resources for any creature.",
  "army-full":
    "Nothing to recruit: the garrison and the visiting hero have no free slot.",
};

export function recruitQuote(
  creature: CreatureId,
  available: number,
  have: Resources,
  count?: number,
  each: ResourceAmounts = getCreature(creature).cost,
): RecruitQuote {
  const max = Math.max(0, Math.min(available, maxAffordable(have, each)));
  const n = Math.max(0, Math.min(count ?? max, max));
  const short = shortOf(each, have);
  const reason =
    max > 0
      ? null
      : available <= 0
        ? "None left this week: dwellings grow on day 1 of each week."
        : short !== null
          ? `Not enough ${RESOURCE_NAMES[short].toLowerCase()} for one.`
          : null;
  return {
    each,
    available,
    max,
    count: n,
    total: scaleResources(each, n),
    reason,
  };
}
