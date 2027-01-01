/**
 * Pure text helpers for the game screens: dates, costs, stack descriptions
 * and hover descriptions of map cells. No DOM here (unit-tested).
 */
import { withThe } from "../data/artifacts.ts";
import { currentAt, isSeaCell } from "../core/game/naval.ts";
import { diagonalCost } from "../core/game/pathfinding.ts";
import { CURRENT_STEP_COST, SEA_STEP_COST } from "../data/naval.ts";
import { calendar } from "../core/game/progression.ts";
import { pickupInfo } from "../core/game/newGame.ts";
import type { GameState } from "../core/game/types.ts";
import { propAt } from "../core/map/types.ts";
import { lakeShoreAt } from "../core/map/lakes.ts";
import { LAVA_FORD_COST, STREAM_WADE_COST } from "../data/movement.ts";
import type { MapObject, Terrain } from "../core/map/types.ts";
import { reefCells } from "../render/map/reefs.ts";
import { decorationKind } from "../data/decorations.ts";
import { describeObject, objectName } from "../core/game/sites.ts";
import { mineIncome, mineName, objectTypeOf } from "../core/game/site-state.ts";
import {
  MONSTER_SPELL_RANGE,
  heroMagic,
  inMonsterSpellRange,
  spellInfo,
  pacified,
} from "../core/magic/index.ts";
import { getCreature } from "../data/creatures.ts";
import { CHEST, RESOURCE_IDS, RESOURCE_NAMES } from "../data/economy.ts";
import { getHeroClass } from "../data/hero.ts";
import { playerColour } from "../data/players.ts";
import type { ResourceAmounts } from "../data/types.ts";

/** "Month 1, Week 2, Day 3". */
export function dateLabel(day: number): string {
  const c = calendar(day);
  return `Month ${c.month}, Week ${c.week}, Day ${c.dayOfWeek}`;
}

/** "2500 gold, 5 wood, 2 ore" (resources in display order; "free" if none). */
export function costLabel(cost: ResourceAmounts): string {
  const parts = RESOURCE_IDS.filter((r) => (cost[r] ?? 0) > 0).map(
    (r) => `${cost[r] ?? 0} ${RESOURCE_NAMES[r].toLowerCase()}`,
  );
  return parts.length === 0 ? "free" : parts.join(", ");
}

/**
 * Heroes-style count words by stack size (H3's thresholds), the one table
 * behind both the map card's word ("Pack of Goblins", `countWord`) and the
 * messages' group word ("a pack of 12 Goblins", `groupWord`), so a stack
 * of 60 is a "Horde" on its card and "a horde of 60 Goblins" in a sentence
 * (bead border_marches-bzc.80). `word` is the card's; `group` is the
 * sentence's, the same word where it can take "of 60 Goblins" ("Few" and
 * "Several" cannot, so a sentence says "a band" and "a group"; "lots of
 * 23 Goblins" is no English, so there the number stands alone).
 */
interface CountBand {
  readonly min: number;
  readonly word: string;
  readonly group: string | null;
}

/** Below 1 (never a real stack) reads as the smallest band. */
const FEW: CountBand = { min: 1, word: "Few", group: "a band" };

const COUNT_WORDS: readonly CountBand[] = [
  { min: 1000, word: "Legion", group: "a legion" },
  { min: 500, word: "Zounds", group: null },
  { min: 250, word: "Swarm", group: "a swarm" },
  { min: 100, word: "Throng", group: "a throng" },
  { min: 50, word: "Horde", group: "a horde" },
  { min: 20, word: "Lots", group: null },
  { min: 10, word: "Pack", group: "a pack" },
  { min: 5, word: "Several", group: "a group" },
  FEW,
];

function countBand(count: number): CountBand {
  return COUNT_WORDS.find((b) => count >= b.min) ?? FEW;
}

/** "Few" (1-4), "Several" (5-9), "Pack" (10-19), "Lots" (20-49), "Horde" ... */
export function countWord(count: number): string {
  return countBand(count).word;
}

/** "a band" (1-4), "a group" (5-9), "a pack" (10-19), none (20-49) ... */
export function groupWord(count: number): string | null {
  return countBand(count).group;
}

/** The creature name for a count ("1 Troll", "23 Goblins"). */
export function creatureCount(creature: string, count: number): string {
  const def = getCreature(creature);
  return `${count} ${count === 1 ? def.name : def.plural}`;
}

/** "4, 3 and 3". */
export function listWords(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** "the Sawmill and 2 Resource Piles": each name once. */
export function guardedWords(names: readonly string[]): string {
  return listWords(
    [...new Set(names)].map((name) => {
      const n = names.filter((x) => x === name).length;
      return n === 1
        ? withThe(name)
        : `${n} ${name}${/s$/.test(name) ? "" : "s"}`;
    }),
  );
}

/** "a pack of 12 Goblins", "23 Goblins", "a lone Troll". */
export function stackPhrase(creature: string, count: number): string {
  if (count === 1) return `a lone ${getCreature(creature).name}`;
  const group = groupWord(count);
  const them = creatureCount(creature, count);
  return group === null ? them : `${group} of ${them}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const TERRAIN_NAMES: Readonly<Record<Terrain, string>> = {
  grass: "Grass",
  jungle: "Jungle",
  steppe: "Steppe",
  badlands: "Badlands",
  wasteland: "Wasteland",
  volcanic: "Volcanic ground",
  snow: "Snow",
  sand: "Sand",
  frosting: "Chocolate",
  swamp: "Swamp",
  water: "Water",
};

/** The object whose entrance or blocked cells cover (x, y). */
export function objectAt(
  objects: readonly MapObject[],
  x: number,
  y: number,
): MapObject | undefined {
  return objects.find(
    (o) =>
      (o.x === x && o.y === y) ||
      o.blocked.some(([bx, by]) => bx === x && by === y),
  );
}

/** The adventure spells that target a neutral stack (RULES_V2 2.8). */
const MONSTER_SPELLS = ["parley", "opening-salvo"] as const;

/**
 * The hover line for a neutral stack when the hero has Parley or Opening
 * Salvo (as a page or a scroll): whether it is in their 2-cell reach, and
 * whether Parley already holds it today. Null when the hero has neither.
 */
export function monsterSpellLine(
  state: GameState,
  hero: GameState["heroes"][number],
  monster: { id: string; x: number; y: number },
): string | null {
  if (pacified(state, hero).has(monster.id))
    return "Parleyed: no zone of control against you today.";
  const m = heroMagic(hero);
  const names = MONSTER_SPELLS.filter(
    (id) => m.knownSpells.includes(id) || m.scrolls.includes(id),
  ).map((id) => spellInfo(id).name);
  if (names.length === 0) return null;
  const spells = names.join(" or ");
  if (inMonsterSpellRange(hero, monster.x, monster.y))
    return `In reach of ${spells} (within ${MONSTER_SPELL_RANGE} cells).`;
  return `Out of reach of ${spells}: come within ${MONSTER_SPELL_RANGE} cells to cast.`;
}

/** "north-east": the way a step (dx, dy) runs on screen. */
export function wayName(dx: number, dy: number): string {
  const ns = dy < 0 ? "north" : dy > 0 ? "south" : "";
  const ew = dx > 0 ? "east" : dx < 0 ? "west" : "";
  return ns !== "" && ew !== "" ? `${ns}-${ew}` : `${ns}${ew}`;
}

/** The hover text of a current's cell (NAVAL 2.4, bead bzc.173). */
export function describeCurrent(flow: {
  dx: number;
  dy: number;
  end: boolean;
}): string {
  const way = wayName(flow.dx, flow.dy);
  return [
    "Current",
    flow.end ? `Runs ${way} and ends here.` : `Runs ${way}. Ships sail here.`,
    `A step along it costs ${CURRENT_STEP_COST} (${diagonalCost(CURRENT_STEP_COST)} diagonally), half the usual.`,
    `Against or across it costs the usual ${SEA_STEP_COST}.`,
  ].join("\n");
}

/**
 * What the player sees when hovering a cell: one or two short lines, or
 * null for unexplored cells.
 */
export function describeCell(
  state: GameState,
  player: number,
  x: number,
  y: number,
  heroId?: string,
): string | null {
  const { map } = state;
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  const p = state.players.find((pl) => pl.id === player);
  if (p !== undefined && p.explored[y * map.width + x] !== true) {
    return "Unexplored";
  }
  const hero = state.heroes.find((h) => h.alive && h.x === x && h.y === y);
  if (hero !== undefined) {
    const cls = getHeroClass(hero.heroClass).name;
    if (hero.owner === player) return `${hero.name}, your ${cls}`;
    const colour = playerColour(hero.owner).name;
    const army = hero.army
      .filter((s) => s !== null)
      .map((s) => creatureCount(s.creature, s.count))
      .join(", ");
    return `${hero.name}, ${colour}'s ${cls} (level ${hero.level}): ${army}`;
  }
  const monster = Object.values(state.monsters).find(
    (m) => m.x === x && m.y === y,
  );
  if (monster !== undefined) {
    const def = getCreature(monster.creature);
    const lines = [
      capitalize(stackPhrase(monster.creature, monster.count)),
      `Strength about ${monster.count * def.fightValue}.`,
    ];
    const mobj = map.objects.find((o) => o.id === monster.id);
    const guards = mobj?.data["guards"];
    if (Array.isArray(guards) && guards.length > 0) {
      const names = guards
        .map((id) => map.objects.find((o) => o.id === id))
        .filter((o): o is MapObject => o !== undefined)
        .map((o) => objectName(state, o));
      lines.push(`Guards ${guardedWords(names)}.`);
    } else if (mobj?.data["pass"] === true) {
      lines.push("Guards a pass.");
    }
    const hero = state.heroes.find(
      (h) => h.id === heroId && h.alive && h.owner === player,
    );
    if (hero !== undefined) {
      const reach = monsterSpellLine(state, hero, monster);
      if (reach !== null) lines.push(reach);
    }
    return lines.join("\n");
  }
  const obj = objectAt(
    map.objects.filter(
      (o) =>
        o.kind !== "monster" &&
        o.kind !== "hero-start" &&
        o.kind !== "buried" &&
        o.kind !== "boat" &&
        !state.collected.includes(o.id),
    ),
    x,
    y,
  );
  if (obj !== undefined) {
    // Catalogue lines (bead bzc.13): what it does, visited, reset, guard.
    const lines =
      objectTypeOf(obj) === null
        ? []
        : describeObject(state, player, obj, heroId);
    const withLines = (head: string): string =>
      [head, ...lines.slice(1)].join("\n");
    switch (obj.kind) {
      case "town": {
        const town = state.towns[obj.id];
        if (town === undefined) break;
        const owner =
          town.owner === player
            ? "yours"
            : town.owner === null
              ? "neutral"
              : playerColour(town.owner).name;
        return `${town.name} (${owner})`;
      }
      case "mine": {
        const mine = state.mines[obj.id];
        if (mine === undefined) break;
        const income = mineIncome(obj, mine.resource);
        const owner =
          mine.owner === player
            ? `yours, +${income} ${mine.resource}/day`
            : mine.owner === null
              ? "unclaimed"
              : `${playerColour(mine.owner).name}'s`;
        return withLines(`${mineName(obj, mine.resource)} (${owner})`);
      }
      case "pickup": {
        const info = pickupInfo(obj);
        if (info.type === "chest") {
          const gold = Number(obj.data["gold"] ?? CHEST.gold);
          const xp = Number(obj.data["xp"] ?? CHEST.xp);
          const art = obj.data["artifact"];
          return withLines(
            typeof art === "string"
              ? `${CHEST.name}: a Trinket`
              : `${CHEST.name}: ${gold} gold or ${xp} experience`,
          );
        }
        return withLines(`${RESOURCE_NAMES[info.resource]}: ${info.amount}`);
      }
      default:
        if (lines.length > 0) return lines.join("\n");
        break;
    }
  }
  const cell = map.cells[y * map.width + x];
  if (cell === undefined) return null;
  // An impassable prop (bead bzc.72): its name, its line, and that it blocks.
  const prop = propAt(map, x, y);
  const kind = prop === undefined ? undefined : decorationKind(prop.id);
  if (kind !== undefined) return `${kind.name}\n${kind.text}\nBlocks the way.`;
  // A naval map's sea reef (bead bzc.176): rocks in the water, not land.
  if (reefCells(map)[y * map.width + x] === 1) return "Reef\nBlocks the way.";
  if (cell.obstacle === "mountain") return "Mountains";
  // A lava lake (bead bzc.183).
  if (cell.obstacle === "lava") return "Lava lake\nMolten rock: no way across.";
  if (cell.obstacle === "forest")
    return `${TERRAIN_NAMES[cell.terrain]} forest`;
  // A current (bead bzc.173): which way it runs and what it saves.
  const flow = cell.terrain === "water" ? currentAt(map, x, y) : null;
  if (flow !== null && isSeaCell(map, x, y)) return describeCurrent(flow);
  // A naval map's sea (bead bzc.149): ships sail it.
  if (cell.terrain === "water" && isSeaCell(map, x, y))
    return `${cell.deep === true ? "Deep sea" : "Sea"}\nShips sail here.`;
  // An inland lake (bead bzc.182), frozen where snow lies round it.
  if (cell.terrain === "water") {
    const bank = lakeShoreAt(map, x, y);
    if (bank === null) return cell.deep === true ? "Deep water" : "Water";
    return bank === "snow"
      ? "Frozen lake\nThin ice and cold water: no way across."
      : "Lake\nNo way across.";
  }
  // A lava stream (bead bzc.183): what crossing it costs, or its bridge.
  if (cell.molten === true) {
    return cell.road
      ? `Stone bridge (${TERRAIN_NAMES[cell.terrain]})\nThe road crosses the lava at no extra cost.`
      : `Lava stream (${TERRAIN_NAMES[cell.terrain]})\nPick a way over the cooling crust, +${LAVA_FORD_COST} movement a step.`;
  }
  // A stream (bead bzc.182): what wading it costs, or its bridge.
  if (cell.stream === true) {
    return cell.road
      ? `Bridge (${TERRAIN_NAMES[cell.terrain]})\nThe road crosses the stream at no extra cost.`
      : `Stream (${TERRAIN_NAMES[cell.terrain]})\nShallow water: wade across, +${STREAM_WADE_COST} movement a step.`;
  }
  return cell.road
    ? `Road (${TERRAIN_NAMES[cell.terrain]})`
    : TERRAIN_NAMES[cell.terrain];
}
