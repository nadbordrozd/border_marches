/**
 * The seam between the adventure layer and the battle engine.
 *
 * This module does not fight battles. When a move or visit starts a fight,
 * `state.pendingBattle` is set and every other command (except
 * chooseLevelUp) is refused until the battle is resolved:
 *
 * ```ts
 * const setup = battleSetup(state)!;      // who fights, where, which seed
 * const result = resolver(setup);         // the battle engine (another module)
 * const next = applyBattleResult(state, result);
 * // or, in one call: fightPendingBattle(state, resolver)
 * ```
 *
 * The battle engine supplies a {@link BattleResolver}. It must be a pure,
 * deterministic function of the setup (the setup carries the battle seed for
 * obstacles). The UI can instead run an interactive battle from the same
 * setup and hand its final outcome to applyBattleResult.
 *
 * Battles (RULES_V2 5.2, 5.5): a hero against neutrals, against a town's
 * garrison, or against another player's hero. The mover is always the
 * attacker (left). A hero defending its own town fights first behind the
 * town's walls (a siege, docs/design/SIEGE.md); if it loses, the attacker
 * moves into the town and fights the garrison (a second, chained siege)
 * or captures it.
 */
import { getCreature, isSwimmer } from "../../data/creatures.ts";
import {
  DECK_GUN_BASE_HARM,
  DECK_GUN_HARM_PER_RANK,
  PIRATE_DECK_GUN_HARM,
  WET_LANDING_SEAFARING_IMMUNE,
} from "../../data/naval.ts";
import type { BattleLayout } from "../battle/types.ts";
import { getHeroClass } from "../../data/hero.ts";
import { REPAIR_YARD_SHARE, SPECIALS } from "../../data/factionTowns.ts";
import type { CreatureId, FactionId } from "../../data/types.ts";
import type { Terrain } from "../map/types.ts";
import { deriveSeed } from "../rng.ts";
import {
  captureTown,
  guardsAt,
  takePickupAfterFight,
  visitAtHero,
} from "./adventure.ts";
import { heroArtifacts, spoilsEvent, takeSpoils } from "./artifacts.ts";
import { heroBattleProfile, type HeroBattleProfile } from "./battle-profile.ts";
import { effectsOf, heroStats } from "./effects.ts";
import { deckGunBonus } from "./harbour.ts";
import { gainXp } from "./hero.ts";
import {
  isAfloat,
  isNavalMap,
  isSeaCell,
  seafaringRank,
  shipAfterDefeat,
} from "./naval.ts";
import { applyBattleMagic } from "../magic/adventure.ts";
import type { MagicOutcome } from "../battle/auto.ts";
import { checkEliminations, sendToPool, sendToTavern } from "./players.ts";
import { splitNeutralStack, splitSiteGuard } from "./progression.ts";
import { siteFor } from "./site-state.ts";
import { siteBattleWon, siteGuard } from "./sites.ts";
import {
  cloneState,
  must,
  fail,
  findHero,
  findObject,
  findPlayer,
  fortLevel,
  playerDrills,
  playerSpecials,
  siegeLevel,
  success,
  townsOf,
  towerHarm,
} from "./state.ts";
import type {
  ArmySlots,
  CommandError,
  CommandResult,
  GameEvent,
  GameState,
  HeroState,
  Owner,
  PendingBattle,
  TownState,
} from "./types.ts";

/** One stack entering battle. All units occupy one hex in the MVP. */
export interface BattleStack {
  creature: CreatureId;
  /** >= 1 */
  count: number;
}

/** The hero leading a side; its Attack and Defense add to every stack. */
export interface BattleHero {
  id: string;
  /** Effective Attack and Defense (skills and artifacts included). */
  attack: number;
  defense: number;
  /** Display name. */
  name?: string;
  /** Named hero definition id and class, for the portrait (display only). */
  defId?: string;
  heroClass?: string;
  /**
   * Everything else the hero brings (RULES_V2 2 to 4, 6): Strike and stack
   * modifiers, battle-start rules, item acts, Morale, Luck, Power, mana,
   * pages, switches, Command. Absent in old hand-built setups.
   */
  profile?: HeroBattleProfile;
}

export interface BattleSide {
  owner: Owner;
  /** null for neutral stacks and garrisons without a hero. */
  hero: BattleHero | null;
  /**
   * Stacks in deployment order (GAME_DESIGN.md section 9.1 rows by count).
   * At most 7. Turn-order ties also break by this order.
   */
  stacks: BattleStack[];
  /**
   * Flat Defense bonus for every stack of this side. 0 in every game
   * battle since sieges (docs/design/SIEGE.md 2): a town's fort gives
   * walls instead (BattleSetup.siege). Hand-built setups may set it.
   */
  defenseBonus: number;
  /**
   * Whether this side's hero may retreat (RULES_V2 1.12): a hero whose
   * player owns a town and who is not defending inside a town.
   */
  canRetreat?: boolean;
  /**
   * The army's faction (RULES_V2 3.8): its hero's class faction, or the
   * town's for a garrison without a hero; null for neutral guards (no
   * birthright). Creatures of this faction are native.
   */
  faction?: FactionId | null;
  /** The owning player's Drill flags ("<creature>:<ability>"). */
  drills?: string[];
  /** The owning player's town specials and Keystone powers. */
  specials?: string[];
  /**
   * The side fights from a ship (NAVAL.md 3.3): its deck gun's Harm at
   * every round start from round 2. Absent: no deck gun.
   */
  deckGun?: number;
  /** Wet Landing (NAVAL.md 3.4): a beach landing's attacker. */
  wetLanding?: boolean;
}

/**
 * The town a battle is fought at, for the battlefield's look only
 * (docs/design/BATTLE_SCENE.md 6 (c)): its walls, towers and landmark stand
 * beside the defender's edge. No rule reads it.
 */
export interface BattleTown {
  /** The town's faction ("neutral" for the Warlord's Hold). */
  faction: FactionId;
  /** Its fort level, 0 to 3 (the camp stage at 0-1, the fort at 2-3). */
  fortLevel: number;
  /** The Warlord's Hold (a fortress with no building tree). */
  isHold: boolean;
}

export interface BattleSetup {
  /** Seed for the battlefield (obstacles); differs per battle. */
  seed: number;
  /** Ground terrain of the defender's cell (for the battlefield look). */
  terrain: Terrain;
  /**
   * The naval layout (NAVAL.md 3.2), chosen from who is afloat and the
   * defender's cell. Absent: an ordinary land battle.
   */
  layout?: BattleLayout;
  /** A pier's land half: the attacker's cell's terrain (NAVAL.md 3.2). */
  attackerTerrain?: Terrain;
  /** The moving hero's side: always the attacker (left, column 0). */
  attacker: BattleSide;
  /** Neutral stack, town garrison or the attacked hero (right). */
  defender: BattleSide;
  /** What is being fought, for the UI. */
  battle: PendingBattle;
  /**
   * The defending town when the battle is fought at one (a garrison, or a
   * hero standing in its town): the battlefield's look only. Absent in
   * the field.
   */
  town?: BattleTown;
  /**
   * A siege (docs/design/SIEGE.md): the defender holds a town with walls
   * (fort level 1+, or the Hold). Absent: an open field.
   */
  siege?: BattleSiege;
}

/** The walls a siege is fought at (docs/design/SIEGE.md 2). */
export interface BattleSiege {
  /** 1 to 3: walls and gate; 2+ a moat; 3 two towers. */
  fortLevel: number;
  /** Harm of each tower's shot (fort level 3), else null. */
  towerHarm: number | null;
}

/** The siege at a town, or undefined when its battles are open-field. */
export function townSiege(town: TownState): BattleSiege | undefined {
  const level = siegeLevel(town);
  if (level <= 0) return undefined;
  return { fortLevel: level, towerHarm: towerHarm(town) };
}

export interface BattleResult {
  winner: "attacker" | "defender";
  /**
   * Survivors per input stack, same order and length as setup.attacker.stacks
   * (0 = the stack died). Each value is 0..count.
   */
  attacker: number[];
  /** Survivors per input stack of setup.defender.stacks. */
  defender: number[];
  /**
   * The side whose hero retreated (RULES_V2 1.12), if any: it loses (its
   * army is lost, its survivors only count for the other side's XP) and
   * the other side, which must have survivors, wins.
   */
  retreat?: "attacker" | "defender";
  /** Mana spent and scrolls used per side with a hero (RULES_V2 1.12). */
  magic?: { attacker?: MagicOutcome; defender?: MagicOutcome };
}

/**
 * The battle engine's entry point: a pure, deterministic function from the
 * setup to the outcome. Without a retreat the losing side must have no
 * survivors. A winner with none (both sides fell in the same step, RULES_V2
 * 1.12) is given its last stand by applyBattleResult.
 */
export type BattleResolver = (setup: BattleSetup) => BattleResult;

interface SetupWithSlots {
  setup: BattleSetup;
  /** Hero army slot of each attacker stack. */
  attackerSlots: number[];
  /** Garrison or defending hero army slot of each defender stack. */
  defenderSlots: number[];
}

function stacksOf(army: ArmySlots): { stacks: BattleStack[]; slots: number[] } {
  const stacks: BattleStack[] = [];
  const slots: number[] = [];
  army.forEach((s, i) => {
    if (s !== null) {
      slots.push(i);
      stacks.push({ creature: s.creature, count: s.count });
    }
  });
  return { stacks, slots };
}

function battleHero(hero: HeroState): BattleHero {
  const stats = heroStats(hero);
  return {
    id: hero.id,
    attack: stats.attack,
    defense: stats.defense,
    name: hero.name,
    defId: hero.defId,
    heroClass: hero.heroClass,
    profile: heroBattleProfile(hero),
  };
}

function heroFaction(hero: HeroState): FactionId | null {
  try {
    return getHeroClass(hero.heroClass).faction;
  } catch {
    return null;
  }
}

/** Drill flags and specials of a player (none for neutrals). */
function playerFlags(
  state: GameState,
  owner: Owner,
): { drills: string[]; specials: string[] } {
  if (owner === null) return { drills: [], specials: [] };
  return {
    drills: playerDrills(state, owner),
    specials: playerSpecials(state, owner),
  };
}

function siegeAt(town: TownState | undefined): { siege?: BattleSiege } {
  const siege = town === undefined ? undefined : townSiege(town);
  return siege === undefined ? {} : { siege };
}

/** A town's look on the battlefield: faction, fort level, the Hold. */
function battleTown(town: TownState): BattleTown {
  return {
    faction: town.faction,
    fortLevel: fortLevel(town),
    isHold: town.isHold,
  };
}

function ownsTown(state: GameState, player: number): boolean {
  return townsOf(state, player).length > 0;
}

function buildSetup(state: GameState): SetupWithSlots | null {
  const battle = state.pendingBattle;
  if (battle === null) return null;
  const hero = findHero(state, battle.heroId);
  if (hero === undefined) return null;
  const own = stacksOf(hero.army);
  let defenderSlots: number[] = [];
  let defender: BattleSide;
  // The defending town, for the battlefield's look (BATTLE_SCENE.md 6 (c)).
  let atTown: TownState | undefined;
  let cellX = hero.x;
  let cellY = hero.y;
  if (battle.kind === "monster") {
    const monster = state.monsters[battle.objectId];
    if (monster === undefined) return null;
    defender = {
      owner: null,
      hero: null,
      stacks: splitNeutralStack(monster.count).map((count) => ({
        creature: monster.creature,
        count,
      })),
      defenseBonus: 0,
      canRetreat: false,
      faction: null,
      drills: [],
      specials: [],
    };
  } else if (battle.kind === "site") {
    // A bank's, vault's or sealed box's own guard (bead bzc.13).
    const obj = findObject(state.map, battle.objectId);
    if (obj === undefined) return null;
    const guard = siteGuard(state, obj);
    if (guard.length === 0) return null;
    // Five stacks at least (bead bzc.252); the slots name the guard stack
    // each deployed stack came from, for its survivors.
    const deployed = splitSiteGuard(
      guard.map((s) => ({ creature: s.creature, count: s.count })),
    );
    defenderSlots = deployed.origin;
    defender = {
      owner: null,
      hero: null,
      stacks: deployed.stacks,
      defenseBonus: 0,
      canRetreat: false,
    };
  } else if (battle.kind === "town") {
    const town = state.towns[battle.objectId];
    if (town === undefined) return null;
    atTown = town;
    const g = stacksOf(town.garrison);
    defenderSlots = g.slots;
    defender = {
      owner: town.owner,
      hero: null,
      stacks: g.stacks,
      // The walls replace the fort's flat Defense bonus (SIEGE.md 2).
      defenseBonus: 0,
      canRetreat: false,
      faction: town.isHold ? null : town.faction,
      ...playerFlags(state, town.owner),
    };
  } else {
    const foe = findHero(state, battle.objectId);
    if (foe === undefined || !foe.alive) return null;
    const town =
      battle.townId === undefined ? undefined : state.towns[battle.townId];
    atTown = town;
    const g = stacksOf(foe.army);
    defenderSlots = g.slots;
    defender = {
      owner: foe.owner,
      hero: battleHero(foe),
      stacks: g.stacks,
      defenseBonus: 0,
      canRetreat: town === undefined && ownsTown(state, foe.owner),
      faction: heroFaction(foe),
      ...playerFlags(state, foe.owner),
    };
    cellX = foe.x;
    cellY = foe.y;
  }
  const cell = state.map.cells[cellY * state.map.width + cellX];
  const attacker: BattleSide = {
    owner: hero.owner,
    hero: battleHero(hero),
    stacks: own.stacks,
    defenseBonus: 0,
    canRetreat: ownsTown(state, hero.owner),
    faction: heroFaction(hero),
    ...playerFlags(state, hero.owner),
  };
  const naval = navalSetup(state, hero, battle, attacker, defender);
  if (naval !== null) {
    if (naval.attackerGun !== undefined) attacker.deckGun = naval.attackerGun;
    if (naval.wetLanding) attacker.wetLanding = true;
    if (naval.defenderGun !== undefined) defender.deckGun = naval.defenderGun;
  }
  return {
    setup: {
      seed: deriveSeed(state.seed, "battle", state.battles),
      terrain: naval?.terrain ?? cell?.terrain ?? "grass",
      ...(naval !== null
        ? {
            layout: naval.layout,
            ...(naval.attackerTerrain !== undefined
              ? { attackerTerrain: naval.attackerTerrain }
              : {}),
          }
        : {}),
      attacker,
      defender,
      battle: { ...battle },
      ...(atTown !== undefined ? { town: battleTown(atTown) } : {}),
      ...siegeAt(atTown),
    },
    attackerSlots: own.slots,
    defenderSlots,
  };
}

interface NavalSetup {
  layout: BattleLayout;
  attackerGun?: number;
  defenderGun?: number;
  wetLanding: boolean;
  /** The field's terrain (the land half's, or the defender's land). */
  terrain?: Terrain;
  attackerTerrain?: Terrain;
}

/**
 * The deck gun of a hero's ship (3.3): 20 + 15 per Seafaring rank, +20
 * when its side's specials hold an Admiralty (5.7).
 */
function heroDeckGun(hero: HeroState, side: BattleSide): number {
  return (
    DECK_GUN_BASE_HARM +
    DECK_GUN_HARM_PER_RANK * seafaringRank(hero) +
    deckGunBonus(side.specials ?? [])
  );
}

function terrainAt(
  state: GameState,
  x: number,
  y: number,
): Terrain | undefined {
  return state.map.cells[y * state.map.width + x]?.terrain;
}

/**
 * The naval layout of a battle (NAVAL.md 3.2), or null on a dry map and
 * for two sides ashore. The defender's cell decides, with who is afloat:
 *
 * | Attacker | Defender                                 | Layout          |
 * | -------- | ---------------------------------------- | --------------- |
 * | afloat   | a hero afloat, or a sea stack not all swimmers | deck      |
 * | afloat   | a sea stack of swimmers only             | open-water      |
 * | ashore   | afloat, or any sea stack                 | pier-deck/water |
 * | afloat   | ashore (a hero, a land stack, a garrison) | beach          |
 *
 * Deck guns: the attacker's ship on deck and open water; the defender's
 * ship (a hero afloat) or pirate crew (Harm 40) on a deck. Wet Landing
 * on the beach unless the hero has Seafaring 3.
 */
function navalSetup(
  state: GameState,
  hero: HeroState,
  battle: PendingBattle,
  attacker: BattleSide,
  defender: BattleSide,
): NavalSetup | null {
  if (!isNavalMap(state.map)) return null;
  const afloat = isAfloat(state, hero);
  let defenderSea = false;
  let defenderHero: HeroState | undefined;
  let defX = hero.x;
  let defY = hero.y;
  if (battle.kind === "hero") {
    defenderHero = findHero(state, battle.objectId);
    if (defenderHero !== undefined) {
      defenderSea = isAfloat(state, defenderHero);
      defX = defenderHero.x;
      defY = defenderHero.y;
    }
  } else if (battle.kind === "monster") {
    const m = state.monsters[battle.objectId];
    if (m !== undefined) {
      defenderSea = isSeaCell(state.map, m.x, m.y);
      defX = m.x;
      defY = m.y;
    }
  } else if (battle.kind === "site") {
    // A site's guard fights where the hero visits it: its entrance.
    defenderSea = isSeaCell(state.map, hero.x, hero.y);
  }
  if (!afloat && !defenderSea) return null;
  const swimmersOnly =
    defenderHero === undefined &&
    defender.stacks.length > 0 &&
    defender.stacks.every((s) => isSwimmer(getCreature(s.creature)));
  const crewGun = (): number | undefined =>
    defenderHero !== undefined
      ? heroDeckGun(defenderHero, defender)
      : swimmersOnly
        ? undefined
        : PIRATE_DECK_GUN_HARM;
  if (afloat && defenderSea) {
    return swimmersOnly
      ? {
          layout: "open-water",
          attackerGun: heroDeckGun(hero, attacker),
          wetLanding: false,
        }
      : {
          layout: "deck",
          attackerGun: heroDeckGun(hero, attacker),
          ...optional("defenderGun", crewGun()),
          wetLanding: false,
        };
  }
  if (defenderSea) {
    const land = terrainAt(state, hero.x, hero.y);
    return {
      layout: swimmersOnly ? "pier-water" : "pier-deck",
      ...(swimmersOnly ? {} : optional("defenderGun", crewGun())),
      wetLanding: false,
      ...(land !== undefined ? { attackerTerrain: land } : {}),
    };
  }
  // Afloat against a defender ashore: a beach landing on its land.
  const land = terrainAt(state, defX, defY);
  return {
    layout: "beach",
    wetLanding: seafaringRank(hero) < WET_LANDING_SEAFARING_IMMUNE,
    ...(land !== undefined && land !== "water" ? { terrain: land } : {}),
  };
}

function optional<K extends string>(
  key: K,
  value: number | undefined,
): Partial<Record<K, number>> {
  return value === undefined ? {} : ({ [key]: value } as Record<K, number>);
}

/** The setup of the pending battle, or null when none is pending. */
export function battleSetup(state: GameState): BattleSetup | null {
  return buildSetup(state)?.setup ?? null;
}

function validSurvivors(
  survivors: unknown,
  stacks: readonly BattleStack[],
): survivors is number[] {
  return (
    Array.isArray(survivors) &&
    survivors.length === stacks.length &&
    survivors.every(
      (n, i) => Number.isInteger(n) && n >= 0 && n <= (stacks[i]?.count ?? 0),
    )
  );
}

const total = (ns: readonly number[]): number => ns.reduce((a, b) => a + b, 0);

/**
 * The last stand (RULES_V2 1.12): a winner left with no creatures keeps
 * one creature of its weakest stack, the one with the lowest fight value
 * per creature (the first in deployment order on a tie). Null when the
 * side brought no stacks.
 */
function lastStand(
  stacks: readonly BattleStack[],
): { survivors: number[]; index: number } | null {
  let index = -1;
  let best = Infinity;
  stacks.forEach((s, i) => {
    const fv = getCreature(s.creature).fightValue;
    if (fv < best) {
      best = fv;
      index = i;
    }
  });
  if (index < 0) return null;
  return { survivors: stacks.map((_, i) => (i === index ? 1 : 0)), index };
}

/** XP for killing: total HP of the creatures of `stacks` that died. */
function killedHp(stacks: readonly BattleStack[], survivors: number[]): number {
  let xp = 0;
  stacks.forEach((s, i) => {
    xp += (s.count - (survivors[i] ?? 0)) * getCreature(s.creature).hp;
  });
  return xp;
}

/** Writes survivors back into army slots, in place. */
function applySurvivors(
  army: ArmySlots,
  slots: readonly number[],
  survivors: readonly number[],
): void {
  slots.forEach((slot, i) => {
    const s = army[slot];
    const n = survivors[i] ?? 0;
    if (s !== null && s !== undefined) {
      army[slot] = n > 0 ? { creature: s.creature, count: n } : null;
    }
  });
}

/**
 * The loser's artifacts and scrolls move to the winner's backpack and
 * case, in slot order while there is room; the rest are destroyed
 * (RULES_V2 4.4). In place.
 */
function takeArtifacts(
  winner: HeroState,
  loser: HeroState,
  events: GameEvent[],
): void {
  if (heroArtifacts(loser).length === 0 && loser.scrolls.length === 0) return;
  const moved = takeSpoils(winner, loser);
  events.push(spoilsEvent(winner, loser, moved));
}

/** A machine leaves a wreck (FACTION_DWARVES 1). */
function isMachineCreature(creature: CreatureId): boolean {
  return getCreature(creature).tags?.remains === "wreck";
}

/**
 * Field Surgeon (CONTENT_HEROES 2), in place: after a won battle each
 * stack regains tenths of the creatures it lost, rounded down. The
 * Repair Yard (FACTION_DWARVES 9), when the hero's owner holds one, adds
 * a third for each machine stack: the two shares add before rounding.
 */
function fieldSurgeon(
  state: GameState,
  hero: HeroState,
  stacks: readonly BattleStack[],
  slots: readonly number[],
  survivors: readonly number[],
): void {
  const tenths = effectsOf(hero, "field-surgeon").reduce(
    (n, e) => n + e.effect.tenths,
    0,
  );
  const yard = playerSpecials(state, hero.owner).includes(SPECIALS.repairYard);
  if (tenths <= 0 && !yard) return;
  const { num, den } = REPAIR_YARD_SHARE;
  slots.forEach((slot, i) => {
    const creature = stacks[i]?.creature;
    if (creature === undefined) return;
    const before = stacks[i]?.count ?? 0;
    const lost = before - (survivors[i] ?? 0);
    // tenths / 10 + (machine ? num / den : 0), over 10 x den.
    const share =
      tenths * den + (yard && isMachineCreature(creature) ? 10 * num : 0);
    const back = Math.floor((lost * share) / (10 * den));
    if (back <= 0) return;
    const s = hero.army[slot];
    hero.army[slot] = { creature, count: (s?.count ?? 0) + back };
  });
}

/**
 * A hero leaves the map after losing, in place: to its owner's tavern on
 * a retreat, else to the pool; a winner hero takes its artifacts.
 */
function heroLost(
  state: GameState,
  loser: HeroState,
  winner: HeroState | undefined,
  retreated: boolean,
  events: GameEvent[],
): void {
  // Its ship (NAVAL 2.5, 3.7): the winning hero's player takes it; it
  // sinks after a retreat or a defeat by neutrals.
  shipAfterDefeat(state, loser, winner?.owner ?? null, retreated, events);
  if (retreated) {
    sendToTavern(state, loser);
    events.push({ type: "hero-retreated", heroId: loser.id });
    return;
  }
  if (winner !== undefined) takeArtifacts(winner, loser, events);
  sendToPool(state, loser);
  events.push({ type: "hero-defeated", heroId: loser.id });
}

/**
 * Applies a battle outcome to the pending battle:
 * - casualties on both sides; a winner with no survivors (both sides fell
 *   in the same step) keeps one creature of its weakest stack, its last
 *   stand (RULES_V2 1.12), so no hero, guard or garrison wins with nothing;
 * - the winning hero gains XP = total HP of the enemy creatures killed
 *   (pending level-ups added); a hero beaten by a hero loses its
 *   artifacts to it; a beaten hero leaves the map (pool, or its tavern
 *   after a retreat);
 * - attacker wins: the neutral stack is removed, the town captured, or
 *   the defending hero removed; a hero beaten in its town lets the
 *   attacker into the town (garrison battle chained, or capture); then the
 *   next adjacent neutral stack attacks (chained), or the object under the
 *   hero is visited;
 * - eliminations and the end of the game are settled (RULES_V2 5.9).
 *
 * A result that cannot be applied is refused ("bad-result" and others) and
 * the battle stays pending: the caller must surface the refusal and settle
 * the battle with voidPendingBattle rather than wait on it.
 */
export function applyBattleResult(
  state: GameState,
  result: BattleResult,
): CommandResult {
  if (state.status !== "playing") return fail("game-over", "the game is over");
  const built = buildSetup(state);
  if (built === null) return fail("no-battle", "no battle is pending");
  const { setup, attackerSlots, defenderSlots } = built;
  if (
    !validSurvivors(result.attacker, setup.attacker.stacks) ||
    !validSurvivors(result.defender, setup.defender.stacks)
  ) {
    return fail("bad-result", "survivor lists do not match the setup");
  }
  if (result.winner !== "attacker" && result.winner !== "defender") {
    return fail("bad-result", "the result names no winner");
  }
  let attackerSurvivors = result.attacker;
  let defenderSurvivors = result.defender;
  const attackerLeft = total(attackerSurvivors);
  const defenderLeft = total(defenderSurvivors);
  const retreat = result.retreat;
  let attackerWon: boolean;
  let stand: { side: "attacker" | "defender"; creature: CreatureId } | null =
    null;
  if (retreat !== undefined) {
    const side = retreat === "attacker" ? setup.attacker : setup.defender;
    if (side.canRetreat !== true) {
      return fail("cannot-retreat", `the ${retreat} cannot retreat`);
    }
    attackerWon = retreat === "defender";
    const winnerLeft = attackerWon ? attackerLeft : defenderLeft;
    if (result.winner === retreat || winnerLeft === 0) {
      return fail("bad-result", "the side that stays must win with survivors");
    }
  } else {
    attackerWon = result.winner === "attacker";
    if ((attackerWon ? defenderLeft : attackerLeft) > 0) {
      return fail("bad-result", "the loser must have no survivors");
    }
    // Both sides fell in the same step (the engine names the defender,
    // RULES_V2 1.12): the winner keeps one creature of its weakest stack.
    if ((attackerWon ? attackerLeft : defenderLeft) === 0) {
      const side = attackerWon ? setup.attacker : setup.defender;
      const last = lastStand(side.stacks);
      if (last === null) {
        return fail("bad-result", "the winner has no stacks");
      }
      if (attackerWon) attackerSurvivors = last.survivors;
      else defenderSurvivors = last.survivors;
      stand = {
        side: result.winner,
        creature: must(side.stacks[last.index], "stack").creature,
      };
    }
  }

  const next = cloneState(state);
  const battle = must(next.pendingBattle, "battle");
  next.pendingBattle = null;
  next.battles++;
  const hero = must(findHero(next, battle.heroId), "hero");
  const foe =
    battle.kind === "hero" ? findHero(next, battle.objectId) : undefined;
  const events: GameEvent[] = [];
  if (stand !== null) events.push({ type: "last-stand", battle, ...stand });

  applySurvivors(hero.army, attackerSlots, attackerSurvivors);
  // One-battle consumables and site buffs end with the battle (6.1).
  hero.nextBattle = [];
  hero.buffs = [];
  // Mana spent and scrolls cast stay spent (RULES_V2 1.12).
  applyBattleMagic(hero, result.magic?.attacker);
  if (foe !== undefined) applyBattleMagic(foe, result.magic?.defender);
  if (foe !== undefined) {
    foe.nextBattle = [];
    foe.buffs = [];
  }
  if (battle.kind === "town") {
    const town = next.towns[battle.objectId];
    if (town !== undefined) {
      applySurvivors(town.garrison, defenderSlots, defenderSurvivors);
    }
  } else if (foe !== undefined) {
    applySurvivors(foe.army, defenderSlots, defenderSurvivors);
  }

  if (!attackerWon) {
    if (battle.kind === "monster") {
      const monster = next.monsters[battle.objectId];
      if (monster !== undefined) monster.count = total(defenderSurvivors);
    }
    if (battle.kind === "site") {
      // Guards killed stay dead; split stacks join their guard stack again.
      const kept: Array<{ creature: CreatureId; count: number }> = [];
      setup.defender.stacks.forEach((s, i) => {
        const slot = defenderSlots[i] ?? i;
        const left = kept[slot] ?? { creature: s.creature, count: 0 };
        left.count += defenderSurvivors[i] ?? 0;
        kept[slot] = left;
      });
      siteFor(next, battle.objectId).guard = kept.filter(
        (s): s is { creature: CreatureId; count: number } =>
          s !== undefined && s.count > 0,
      );
    }
    if (foe !== undefined) {
      if (retreat === undefined) {
        fieldSurgeon(
          next,
          foe,
          setup.defender.stacks,
          defenderSlots,
          defenderSurvivors,
        );
      }
      gainXp(foe, killedHp(setup.attacker.stacks, attackerSurvivors), events);
    }
    heroLost(next, hero, foe, retreat === "attacker", events);
    checkEliminations(next, events);
    return success(next, events);
  }

  if (retreat === undefined) {
    fieldSurgeon(
      next,
      hero,
      setup.attacker.stacks,
      attackerSlots,
      attackerSurvivors,
    );
  }
  const xp = killedHp(setup.defender.stacks, defenderSurvivors);
  gainXp(hero, xp, events);
  // Loot Pile (FACTION_GOBLINS 9): gold equal to the battle's XP, once.
  if (xp > 0 && playerSpecials(next, hero.owner).includes(SPECIALS.lootPile)) {
    const p = findPlayer(next, hero.owner);
    if (p !== undefined) {
      p.resources.gold += xp;
      events.push({ type: "loot", player: p.id, gold: xp });
    }
  }
  if (battle.kind === "monster") {
    next.monsters = Object.fromEntries(
      Object.entries(next.monsters).filter(([id]) => id !== battle.objectId),
    );
    events.push({ type: "monster-defeated", monsterId: battle.objectId });
  } else if (battle.kind === "site") {
    const obj = findObject(next.map, battle.objectId);
    if (obj !== undefined) siteBattleWon(next, hero, obj, events);
  } else if (battle.kind === "town") {
    const town = next.towns[battle.objectId];
    if (town !== undefined) {
      captureTown(next, town, hero.owner, events);
      events.push({ type: "visit-town", heroId: hero.id, townId: town.id });
    }
  } else if (foe !== undefined) {
    heroLost(next, foe, hero, retreat === "defender", events);
    checkEliminations(next, events);
  }
  if (next.status !== "playing") return success(next, events);

  let chained: PendingBattle | null = null;
  if (battle.kind === "hero" && battle.townId !== undefined) {
    // RULES_V2 5.5: on into the town (garrison battle, or capture).
    const obj = findObject(next.map, battle.townId);
    if (obj !== undefined) {
      hero.x = obj.x;
      hero.y = obj.y;
      chained = visitAtHero(next, hero, events);
    }
  } else {
    const guards = battle.kind === "hero" ? [] : guardsAt(next, hero);
    if (guards.length > 0) {
      chained = {
        kind: "monster",
        objectId: must(guards[0], "guard"),
        heroId: hero.id,
        ...(battle.pickupId !== undefined ? { pickupId: battle.pickupId } : {}),
      };
    } else if (battle.pickupId !== undefined) {
      chained = takePickupAfterFight(next, hero, battle.pickupId, events);
    } else if (battle.kind === "monster") {
      chained = visitAtHero(next, hero, events);
    }
  }
  if (next.status !== "playing") return success(next, events);
  if (chained !== null) {
    next.pendingBattle = chained;
    events.push({ type: "battle", battle: chained });
  }
  return success(next, events);
}

/**
 * The guard against a stalled game: settles a pending battle whose result
 * could not be applied (a resolver bug) as void. Nothing changes but the
 * battle count (so a new fight gets a new seed); the hero stays where the
 * fight started. Emits a "battle-error" event with the refusal, so the
 * error is surfaced rather than leaving the game waiting on the battle.
 */
export function voidPendingBattle(
  state: GameState,
  error: CommandError,
  message: string,
): CommandResult {
  if (state.pendingBattle === null) {
    return fail("no-battle", "no battle is pending");
  }
  const next = cloneState(state);
  const battle = must(next.pendingBattle, "battle");
  next.pendingBattle = null;
  next.battles++;
  return success(next, [{ type: "battle-error", battle, error, message }]);
}

/** battleSetup + resolver + applyBattleResult in one call. */
export function fightPendingBattle(
  state: GameState,
  resolver: BattleResolver,
): CommandResult {
  const setup = battleSetup(state);
  if (setup === null) return fail("no-battle", "no battle is pending");
  return applyBattleResult(state, resolver(setup));
}

/**
 * Which players a battle involves: the attacker's owner and the
 * defender's (null for neutrals and neutral towns).
 */
export function battlePlayers(
  state: GameState,
  battle: PendingBattle,
): { attacker: number | null; defender: number | null } {
  const attacker = findHero(state, battle.heroId)?.owner ?? null;
  let defender: number | null = null;
  if (battle.kind === "hero") {
    defender = findHero(state, battle.objectId)?.owner ?? null;
  } else if (battle.kind === "town") {
    defender = state.towns[battle.objectId]?.owner ?? null;
  }
  return { attacker, defender };
}
