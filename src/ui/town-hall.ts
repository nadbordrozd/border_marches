/**
 * What a town can build (bead border_marches-bzc.60; one card per building
 * family since bzc.275): the pure part of the Build dialog and of the town
 * bar's Build button, with no DOM, so the unit tier can check it.
 *
 * - {@link hallLayout} sorts a faction's buildings into rows and dwelling
 *   columns; {@link buildGroups} folds them into cards: the halls, the
 *   forts and the Magic Guild are one card each with their levels, a Drill
 *   sits on its dwelling's card.
 * - {@link tileState} turns a building's {@link BuildStatus} into its
 *   lasting state, {@link buildLine} into the plain words on its card
 *   ("Build", "Needs 5 more wood", "Needs Keep", "Built").
 * - {@link buildSummary} is the Build button's line: is there something to
 *   build today? {@link buildPlots} is the same for the panorama's signs.
 */
import { buildStatus, buildingShown, canAfford } from "../core/game/index.ts";
import type { BuildStatus, GameState, TownState } from "../core/game/index.ts";
import type { ResourceId } from "../core/map/types.ts";
import { getCreature } from "../data/creatures.ts";
import { RESOURCE_IDS, RESOURCE_NAMES } from "../data/economy.ts";
import { buildingDef, townTree } from "../data/factions.ts";
import type { TownTreeDef } from "../data/factions.ts";
import type {
  BuildingDef,
  BuildingId,
  CreatureId,
  ResourceAmounts,
  Resources,
} from "../data/types.ts";

export type HallGroupId =
  "hall" | "fort" | "economy" | "magic" | "specials" | "harbour";

export const HALL_GROUP_LABEL: Readonly<Record<HallGroupId, string>> = {
  hall: "Hall",
  fort: "Fort",
  economy: "Economy",
  magic: "Magic",
  specials: "Specials",
  harbour: "Harbour",
};

export const HALL_GROUP_ORDER: readonly HallGroupId[] = [
  "hall",
  "fort",
  "economy",
  "magic",
  "specials",
  "harbour",
];

export interface HallGroup {
  readonly id: HallGroupId;
  readonly label: string;
  readonly buildings: readonly BuildingId[];
}

/** One tier column: the dwelling first, then the Drills of its creature. */
export interface DwellingColumn {
  readonly tier: number;
  readonly creature: CreatureId;
  readonly buildings: readonly BuildingId[];
}

export interface HallLayout {
  /** The five rows in {@link HALL_GROUP_ORDER}, empty ones included. */
  readonly groups: readonly HallGroup[];
  /** The dwellings in tier order. */
  readonly dwellings: readonly DwellingColumn[];
}

/**
 * The row of a building that is not a dwelling or a Drill. The Keystone
 * building is a Special (the faction's Keystone power), although it also
 * pays gold; a town special that pays (Tithe Barn, Essence Still) is a
 * Special too. Anything unrecognised falls into Specials.
 */
export function hallGroupOf(def: BuildingDef): HallGroupId {
  if (def.harbour !== undefined) return "harbour";
  if (def.needsKeystone === true || def.special !== undefined)
    return "specials";
  if (def.hallIncome !== undefined) return "hall";
  if (def.fortLevel !== undefined) return "fort";
  if (def.guildLevel !== undefined) return "magic";
  if (
    def.marketplace === true ||
    def.tavern === true ||
    def.income !== undefined ||
    def.evenDayIncome !== undefined ||
    def.growthBonus === true
  )
    return "economy";
  return "specials";
}

/**
 * The town tree as this game's town screen shows it: the harbour
 * buildings (NAVAL 5.7) only on a naval map, so a dry map's hall looks
 * exactly as it always did.
 */
export function shownTree(
  state: GameState,
  faction: string,
  tree: Pick<TownTreeDef, "buildings" | "order">,
): Pick<TownTreeDef, "buildings" | "order"> {
  const order = tree.order.filter((id) =>
    buildingShown(state.map, faction, id),
  );
  return order.length === tree.order.length
    ? tree
    : { buildings: tree.buildings, order };
}

/** Sorts a town tree into the hall's rows and tier columns. */
export function hallLayout(
  tree: Pick<TownTreeDef, "buildings" | "order">,
): HallLayout {
  const rows = new Map<HallGroupId, BuildingId[]>(
    HALL_GROUP_ORDER.map((g) => [g, []]),
  );
  const columns: Array<{
    tier: number;
    creature: CreatureId;
    buildings: BuildingId[];
  }> = [];
  const drills: BuildingDef[] = [];
  for (const id of tree.order) {
    const def = tree.buildings[id];
    if (def === undefined) continue;
    if (def.dwelling !== undefined) {
      columns.push({
        tier: getCreature(def.dwelling).tier,
        creature: def.dwelling,
        buildings: [id],
      });
    } else if (def.drill !== undefined) {
      drills.push(def);
    } else {
      rows.get(hallGroupOf(def))?.push(id);
    }
  }
  // Stable sort: two dwellings of one tier keep their tree order.
  columns.sort((a, b) => a.tier - b.tier);
  for (const d of drills) {
    const column = columns.find((c) => c.creature === d.drill?.creature);
    if (column !== undefined) column.buildings.push(d.id);
    else rows.get("specials")?.push(d.id);
  }
  return {
    groups: HALL_GROUP_ORDER.map((id) => ({
      id,
      label: HALL_GROUP_LABEL[id],
      buildings: rows.get(id) ?? [],
    })),
    dwellings: columns,
  };
}

/** Every building of a layout, rows first, then the columns. */
export function hallBuildings(layout: HallLayout): BuildingId[] {
  return [
    ...layout.groups.flatMap((g) => g.buildings),
    ...layout.dwellings.flatMap((c) => c.buildings),
  ];
}

/**
 * A building's lasting state, whatever the day's build: can be built,
 * short of resources, another building first, built, or no sea ("landlocked",
 * NAVAL 5.7).
 */
export type TileState =
  "can" | "resources" | "requirements" | "built" | "landlocked";

/**
 * The lasting state behind a build status. "built-today" has none of its
 * own: requirements first, then resources, and a building that would
 * otherwise be ready is "can" (its card says "Tomorrow"). A start-only
 * building that is missing, a Keystone
 * building without the Keystone, someone else's town and another
 * faction's building all count as missing requirements.
 */
export function tileStateOf(
  status: BuildStatus,
  lasting: { requirementsMet: boolean; affordable: boolean },
): TileState {
  switch (status) {
    case "built":
      return "built";
    case "ok":
      return "can";
    case "resources":
      return "resources";
    case "landlocked":
      return "landlocked";
    case "built-today":
      if (!lasting.requirementsMet) return "requirements";
      if (!lasting.affordable) return "resources";
      return "can";
    case "requirements":
    case "keystone":
    case "start-only":
    case "not-owner":
    case "wrong-faction":
    case "not-naval":
      return "requirements";
  }
}

/** A building's tile state in a town, with the status it came from. */
export function tileState(
  state: GameState,
  townId: string,
  id: BuildingId,
): { state: TileState; status: BuildStatus } {
  const status = buildStatus(state, townId, id);
  const town = state.towns[townId];
  const def = town === undefined ? undefined : buildingDef(town.faction, id);
  const have = state.players.find((p) => p.id === town?.owner)?.resources;
  const requirementsMet =
    def !== undefined &&
    town !== undefined &&
    def.requires.every((r) => town.buildings.includes(r));
  const affordable =
    def !== undefined && have !== undefined && canAfford(have, def.cost);
  return {
    state: tileStateOf(status, { requirementsMet, affordable }),
    status,
  };
}

// ------------------------------------------------------- the build cards

export type BuildGroupId =
  "town" | "economy" | "dwellings" | "specials" | "harbour";

export const BUILD_GROUP_LABEL: Readonly<Record<BuildGroupId, string>> = {
  town: "Town",
  economy: "Economy",
  dwellings: "Creatures",
  specials: "Special",
  harbour: "Harbour",
};

/** One card of the Build dialog: a building family. */
export interface BuildCard {
  /** The building or its levels, lowest first (halls, forts, guild). */
  readonly stages: readonly BuildingId[];
  /** The Drill of a dwelling, a second line on its card. */
  readonly drill: BuildingId | null;
  /** The creature of a dwelling. */
  readonly creature: CreatureId | null;
}

export interface BuildGroup {
  readonly id: BuildGroupId;
  readonly label: string;
  readonly cards: readonly BuildCard[];
}

/**
 * The Build dialog's groups in their fixed places, empty ones left out:
 * nothing is sorted by state, so a building is always where it was. The
 * town's levelled buildings beside the economy, then the creatures (six
 * across, by tier), then the specials beside the harbour.
 */
export function buildGroups(
  tree: Pick<TownTreeDef, "buildings" | "order">,
): BuildGroup[] {
  const layout = hallLayout(tree);
  const row = (id: HallGroupId): readonly BuildingId[] =>
    layout.groups.find((g) => g.id === id)?.buildings ?? [];
  const single = (id: BuildingId): BuildCard => ({
    stages: [id],
    drill: null,
    creature: null,
  });
  const family = (ids: readonly BuildingId[]): BuildCard[] =>
    ids.length === 0 ? [] : [{ stages: ids, drill: null, creature: null }];
  const cards: Record<BuildGroupId, BuildCard[]> = {
    dwellings: layout.dwellings.flatMap(({ creature, buildings }) => {
      const [first, drill, ...more] = buildings;
      if (first === undefined) return [];
      return [
        { stages: [first], drill: drill ?? null, creature },
        ...more.map(single),
      ];
    }),
    town: [
      ...family(row("hall")),
      ...family(row("fort")),
      ...family(row("magic")),
    ],
    economy: row("economy").map(single),
    specials: row("specials").map(single),
    harbour: row("harbour").map(single),
  };
  const order: BuildGroupId[] = [
    "town",
    "economy",
    "dwellings",
    "specials",
    "harbour",
  ];
  return order
    .map((id) => ({ id, label: BUILD_GROUP_LABEL[id], cards: cards[id] }))
    .filter((g) => g.cards.length > 0);
}

/** The groups of one town on its map; none for a town with no tree. */
export function townBuildGroups(
  state: GameState,
  town: TownState,
): BuildGroup[] {
  const tree = townTree(town.faction);
  return tree === undefined
    ? []
    : buildGroups(shownTree(state, town.faction, tree));
}

/** The level a card offers: the first not built, else the highest. */
export function cardStage(
  card: BuildCard,
  built: readonly BuildingId[],
): BuildingId {
  const next = card.stages.find((id) => !built.includes(id));
  return next ?? (card.stages.at(-1) as BuildingId);
}

/** The card that holds a building (a level, or a dwelling's Drill). */
export function cardOf(
  groups: readonly BuildGroup[],
  id: BuildingId,
): BuildCard | undefined {
  return groups
    .flatMap((g) => g.cards)
    .find((c) => c.stages.includes(id) || c.drill === id);
}

/** Every building a town could still raise next: one per card, then Drills. */
function nextBuildings(
  groups: readonly BuildGroup[],
  built: readonly BuildingId[],
): BuildingId[] {
  const cards = groups.flatMap((g) => g.cards);
  return [
    ...cards.flatMap((c) =>
      c.stages.filter((id) => !built.includes(id)).slice(0, 1),
    ),
    ...cards.flatMap((c) =>
      c.drill !== null && !built.includes(c.drill) ? [c.drill] : [],
    ),
  ];
}

/**
 * The building the dialog opens on: the first that can go up today, else
 * the first waiting for resources, else the first not built.
 */
export function firstChoice(
  state: GameState,
  town: TownState,
  groups: readonly BuildGroup[] = townBuildGroups(state, town),
): BuildingId | null {
  const next = nextBuildings(groups, town.buildings);
  const look = (id: BuildingId): TileState =>
    tileState(state, town.id, id).state;
  return (
    next.find((id) => look(id) === "can") ??
    next.find((id) => look(id) === "resources") ??
    next[0] ??
    groups[0]?.cards[0]?.stages[0] ??
    null
  );
}

// ------------------------------------------------------- plain words

/** What each Keystone building gives beside its gold and growth, in short. */
const KEYSTONE_GIFT: Readonly<Record<string, string>> = {
  // A no-break space: the number stays with its word.
  "round-table": "+2\u00a0Morale",
  "hall-of-ancestors": "troops rise twice",
  "great-flinger": "Cannonball for all",
  "the-four-oclock": "a Hastened start",
  "the-great-boiler": "a start with Steam",
  "the-hot-springs": "a Mending start",
};

/** The special buildings whose effect is too long for a card, in short. */
const CARD_EFFECT: Readonly<Record<string, string>> = {
  "family-crypt": "Fallen natives get up with half their health, not a third",
  "loot-pile": "Each battle won pays gold equal to its experience",
  "launch-ramp": "Your own blasts throw natives clear, unhurt and Lucky",
  larder: "Natives who eat sweets in battle are Hastened and healed",
  "repair-yard": "After a win, a third of the machines lost come back",
};

/** A building's effect on its card, whole: the detail has the full rule. */
export function cardEffect(def: BuildingDef): string {
  const gift = KEYSTONE_GIFT[def.id];
  if (def.needsKeystone === true && gift !== undefined)
    return `+${def.income?.gold ?? 0} gold a day, +50% growth, ${gift}`;
  return CARD_EFFECT[def.id] ?? def.effect;
}

/** What a cost lacks of each resource, in display order. */
export function shortfall(
  cost: ResourceAmounts,
  have: Resources,
): Array<{ readonly resource: ResourceId; readonly amount: number }> {
  return RESOURCE_IDS.flatMap((r) => {
    const amount = (cost[r] ?? 0) - have[r];
    return amount > 0 ? [{ resource: r, amount }] : [];
  });
}

/** "a", "a and b", "a, b and c". */
function listed(words: readonly string[]): string {
  const last = words.at(-1) ?? "";
  return words.length < 2
    ? last
    : `${words.slice(0, -1).join(", ")} and ${last}`;
}

/** How a card's line reads: its colour and weight follow. */
export type BuildTone = "can" | "wait" | "short" | "locked" | "built";

export interface BuildLine {
  readonly text: string;
  readonly tone: BuildTone;
}

/**
 * A building's state in a few plain words (bead bzc.275): "Build" today,
 * "Tomorrow" when only the day's build stands in the way, "Needs 5 more
 * wood", "Needs Keep", "Built".
 */
export function buildLine(
  state: GameState,
  townId: string,
  id: BuildingId,
): BuildLine {
  const { state: look, status } = tileState(state, townId, id);
  const town = state.towns[townId];
  const def = town === undefined ? undefined : buildingDef(town.faction, id);
  if (look === "built") return { text: "Built", tone: "built" };
  if (look === "landlocked") return { text: "No sea here", tone: "locked" };
  if (look === "can")
    return status === "ok"
      ? { text: "Build", tone: "can" }
      : { text: "Tomorrow", tone: "wait" };
  if (status === "not-owner") return { text: "Not your town", tone: "locked" };
  if (look === "resources" && def !== undefined) {
    const have = state.players.find((p) => p.id === town?.owner)?.resources;
    const lack = have === undefined ? [] : shortfall(def.cost, have);
    const [first, ...others] = lack;
    if (first !== undefined) {
      const name = (r: ResourceId): string => RESOURCE_NAMES[r].toLowerCase();
      return {
        text:
          others.length === 0
            ? `Needs ${first.amount} more ${name(first.resource)}`
            : `Needs more ${listed(lack.map((l) => name(l.resource)))}`,
        tone: "short",
      };
    }
  }
  const missing = (def?.requires ?? [])
    .filter((r) => !(town?.buildings.includes(r) ?? false))
    .map((r) => buildingDef(town?.faction ?? "", r)?.name ?? r);
  const [first, second, ...more] = missing;
  if (first !== undefined)
    return {
      text:
        more.length > 0
          ? `Needs ${first} and ${more.length + 1} more`
          : `Needs ${listed(second === undefined ? [first] : [first, second])}`,
      tone: "locked",
    };
  return {
    text: def?.needsKeystone === true ? "Needs the Keystone" : "Not possible",
    tone: "locked",
  };
}

// ------------------------------------------------------- the town at a glance

export interface BuildSummary {
  /** The line under "Build" on the town bar. */
  readonly text: string;
  /** What can be built right now. */
  readonly ready: readonly BuildingId[];
}

/** Is there something to build today? One short line and the list. */
export function buildSummary(
  state: GameState,
  town: TownState,
  groups: readonly BuildGroup[] = townBuildGroups(state, town),
): BuildSummary {
  const none = (text: string): BuildSummary => ({ text, ready: [] });
  if (groups.length === 0) return none("Nothing to build");
  if (town.owner === null) return none("Not your town");
  const next = nextBuildings(groups, town.buildings).map((id) => ({
    id,
    ...tileState(state, town.id, id),
  }));
  if (next.every((n) => n.state === "landlocked")) return none("All built");
  if (town.builtToday) return none("Built today");
  const ready = next.filter((n) => n.status === "ok").map((n) => n.id);
  if (ready.length > 0) return { text: "Pick a building", ready };
  return none(
    next.some((n) => n.status === "resources")
      ? "Nothing affordable"
      : "Nothing to build now",
  );
}

/** A building site of the panorama: what could stand there, and when. */
export interface BuildPlot {
  readonly building: BuildingId;
  /** "can": today; "short": resources or the day's build; "locked". */
  readonly state: "can" | "short" | "locked";
  /** When it can go up, or what it needs. */
  readonly tip: string;
}

/**
 * The panorama's building sites (bead bzc.274's `plots`): every building
 * not built yet (the view shows the lowest level of a site); none in a town
 * that is not the player's, and no harbour where there is no sea.
 */
export function buildPlots(state: GameState, town: TownState): BuildPlot[] {
  if (town.owner === null) return [];
  const groups = townBuildGroups(state, town);
  const all = groups
    .flatMap((g) => g.cards)
    .flatMap((c) => [...c.stages, ...(c.drill === null ? [] : [c.drill])]);
  return all.flatMap((id) => {
    if (town.buildings.includes(id)) return [];
    const line = buildLine(state, town.id, id);
    if (tileState(state, town.id, id).state === "landlocked") return [];
    return [
      {
        building: id,
        state:
          line.tone === "can"
            ? ("can" as const)
            : line.tone === "locked"
              ? ("locked" as const)
              : ("short" as const),
        tip:
          line.tone === "can"
            ? "Can be built today"
            : line.tone === "wait"
              ? "Can be built tomorrow"
              : line.text,
      },
    ];
  });
}
