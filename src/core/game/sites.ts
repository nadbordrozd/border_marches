/**
 * Visit rules of the adventure-map object catalogue
 * (docs/design/CONTENT_MAP_OBJECTS.md, bead bzc.13).
 *
 * - {@link visitSite}: what stepping onto an object's entrance does, in
 *   place (called by visitAtHero for dwellings, sites, banks, artifacts and
 *   teleports). A visit that needs a choice emits a "site" event with
 *   `options`; the player answers with {@link useSite}.
 * - {@link useSite}: the choice (hire, pick a stat, buy, trade, complete a
 *   quest, take one vault treasure...).
 * - {@link digHere}: digging for buried treasure (section 4).
 * - {@link siteBattleWon}: a bank's, vault's or sealed box's prize after its
 *   guard is beaten (called by the battle seam).
 * - {@link objectValueFor}, {@link objectGuardFv}: what an object is worth
 *   to a player now and how strong its guard is, for the AI.
 * - {@link describeObject}: the hover text.
 *
 * Every seeded content (which spell, artifact, quest, size) was fixed by the
 * generator in `obj.data`; weekly rolls (windmill, orchard, tollhouse
 * stock) derive from the game seed, the object and the week.
 */
import {
  CURSE_LIFT_SITE_COST,
  findArtifact,
  withThe,
  getArtifact,
  isCursed,
  KEYSTONE,
} from "../../data/artifacts.ts";
import { getCreature, isCreatureId } from "../../data/creatures.ts";
import { RESOURCE_IDS } from "../../data/economy.ts";
import { FACTIONS } from "../../data/factions.ts";
import {
  battleSpellsOfTier,
  findMapSpell,
  SCROLL_VALUE,
  spellName,
} from "../../data/map-spells.ts";
import {
  DRILL_YARD_MARKUP,
  EMBER_BRAND,
  FORGE_COST,
  HAG_BLESSING_SIXTHS,
  HUNTERS_LODGE_MP,
  MAX_HEROES,
  OASIS_MP,
  OBJECT_TYPES,
  RESET_TEXT,
  SHOVEL_DIG_MP,
  SPHINX_XP,
  STABLES_MP,
  SUGAR_RUSH_SPEED,
  SUN_TEMPLE_ATTACK,
  WITCH_HUT_PRICE,
  type ObjectTypeId,
  type Prize,
  type Quest,
} from "../../data/objectTypes.ts";
import { findHeroDef } from "../../data/players.ts";
import {
  findSkill,
  MAX_SKILL_RANK,
  MAX_SKILLS,
  SKILL_IDS,
  type SkillDef,
} from "../../data/skills.ts";
import { riddleAt, type Riddle } from "../../data/riddles.ts";
import { SHIP_PRICE } from "../../data/naval.ts";
import { SEA_HOMES } from "../../data/sea.ts";
import {
  CASTAWAY_XP,
  FERRY_MP,
  LIGHTHOUSE_SIGHT,
  SEA_CHEST,
  SEA_DWELLINGS,
  SEA_OBJECT_TYPE_IDS,
  SIRENS_ROCK_LOSS_DIVISOR,
  SIRENS_ROCK_XP,
  WHIRLPOOL_SAFE_RANK,
} from "../../data/sea-objects.ts";
import { STRAY_HOMES } from "../../data/strays.ts";
import type {
  CreatureId,
  ResourceAmounts,
  ResourceId,
} from "../../data/types.ts";
import type { School } from "../battle/types.ts";
import { mysteryArtifactOf } from "../map/mystery.ts";
import { isPassable, type MapObject } from "../map/types.ts";
import { createRng, deriveSeed } from "../rng.ts";
import { canCarry, giveArtifact, giveScroll } from "./artifacts.ts";
import {
  forgeBlock,
  forgeGain,
  forgeOfferAt,
  forgeOffers,
  forgeOptionId,
  forgeWonder,
  reforge,
} from "./forge.ts";
import {
  hireCost,
  hireDiscountReason,
  maxMana,
  schoolRank,
  sellPercent,
  sellPrice,
  sellReason,
  vowRestrictions,
} from "./effects.ts";
import { dockOccupant } from "./harbour.ts";
import { gainXp, skillBarred, vowBarsCreature, xpToLevel } from "./hero.ts";
import {
  addShip,
  isAfloat,
  isSeaCell,
  seafaringRank,
  shipAt,
  shipOfHero,
} from "./naval.ts";
import { addLead, digInVain, digUp, taleArea } from "./leads.ts";
import { compassWord, placeWords, whereIs, type MapArea } from "./places.ts";
import { heroByDef, newHeroState, startingArmy } from "./players.ts";
import { canAfford, subtractResources } from "./resources.ts";
import { watchersAt } from "./pathfinding.ts";
import {
  gateOpen,
  isGone,
  objectTypeOf,
  playerListed,
  siteFor,
  siteOf,
  weekEnd,
  weekOf,
} from "./site-state.ts";
import {
  addToArmy,
  checkTurn,
  cloneState,
  fail,
  findHero,
  findObject,
  findPlayer,
  heroAt,
  heroesOf,
  must,
  revealDisc,
  slotFor,
  success,
} from "./state.ts";
import type {
  CommandResult,
  GameEvent,
  GameState,
  HeroState,
  PendingBattle,
  SiteOption,
} from "./types.ts";

type Stat = "attack" | "defense" | "power" | "lore";
const STATS: readonly Stat[] = ["attack", "defense", "power", "lore"];
const STAT_NAME: Readonly<Record<Stat, string>> = {
  attack: "Attack",
  defense: "Defense",
  power: "Power",
  lore: "Lore",
};

// ---------------------------------------------------------------------------
// Small readers of obj.data

const str = (obj: MapObject, k: string): string => String(obj.data[k] ?? "");
const num = (obj: MapObject, k: string, d = 0): number => {
  const v = obj.data[k];
  return typeof v === "number" && Number.isFinite(v) ? v : d;
};
function prizeOf(obj: MapObject, k = "prize"): Prize {
  const v = obj.data[k];
  return v !== null && typeof v === "object" ? (v as Prize) : {};
}
function questOf(obj: MapObject): Quest | null {
  const v = obj.data["quest"];
  return v !== null && typeof v === "object" ? (v as Quest) : null;
}
function guardData(
  obj: MapObject,
): Array<{ creature: CreatureId; count: number }> {
  const raw = obj.data["guard"];
  if (!Array.isArray(raw)) return [];
  const out: Array<{ creature: CreatureId; count: number }> = [];
  for (const s of raw as Array<Record<string, unknown>>) {
    const c = s["creature"];
    const n = s["count"];
    if (isCreatureId(c) && typeof n === "number" && n > 0) {
      out.push({ creature: c, count: n });
    }
  }
  return out;
}

/** The guard a bank, vault or sealed box fights with now ([] if beaten). */
export function siteGuard(
  state: GameState,
  obj: MapObject,
): Array<{ creature: CreatureId; count: number }> {
  return siteOf(state, obj.id).guard ?? guardData(obj);
}

function fvOf(
  stacks: ReadonlyArray<{ creature: string; count: number }>,
): number {
  return stacks.reduce(
    (n, s) => n + s.count * getCreature(s.creature).fightValue,
    0,
  );
}

// ---------------------------------------------------------------------------
// Prizes

const RES_VALUE: Readonly<Record<ResourceId, number>> = {
  gold: 1,
  wood: 100,
  ore: 150,
  essence: 500,
};

/** The gold-equivalent value of a prize (section 2's scale). */
export function prizeValue(p: Prize): number {
  let v = 0;
  for (const r of RESOURCE_IDS) v += (p[r] ?? 0) * RES_VALUE[r];
  v += Math.round((p.xp ?? 0) * 1.3);
  for (const a of p.artifacts ?? []) v += findArtifact(a)?.value ?? 0;
  for (const s of p.scrolls ?? []) {
    v += SCROLL_VALUE[findMapSpell(s)?.tier ?? 1] ?? 300;
  }
  for (const j of p.joiners ?? []) {
    if (isCreatureId(j.creature)) {
      v += j.count * getCreature(j.creature).fightValue;
    }
  }
  if (p.stat !== undefined) v += 1500 * p.stat.amount;
  if (p.skill !== undefined) v += 2000;
  if (p.spell !== undefined) {
    v += SCROLL_VALUE[findMapSpell(p.spell)?.tier ?? 1] ?? 300;
  }
  return v;
}

/** "1000 gold, 5 wood, a Tin Sabre, 1500 experience". */
export function prizeText(p: Prize): string {
  const parts: string[] = [];
  for (const r of RESOURCE_IDS) {
    if ((p[r] ?? 0) > 0) parts.push(`${p[r] ?? 0} ${r}`);
  }
  if ((p.xp ?? 0) > 0) parts.push(`${p.xp ?? 0} experience`);
  for (const a of p.artifacts ?? []) {
    parts.push(findArtifact(a)?.name ?? a);
  }
  for (const s of p.scrolls ?? []) parts.push(`a scroll of ${spellName(s)}`);
  for (const j of p.joiners ?? []) {
    if (isCreatureId(j.creature)) {
      const d = getCreature(j.creature);
      parts.push(`${j.count} ${j.count === 1 ? d.name : d.plural} join`);
    }
  }
  if (p.stat !== undefined) {
    parts.push(`+${p.stat.amount} ${STAT_NAME[p.stat.stat]}`);
  }
  if (p.skill !== undefined) parts.push(findSkill(p.skill)?.name ?? p.skill);
  if (p.spell !== undefined) parts.push(`the spell ${spellName(p.spell)}`);
  return parts.length === 0 ? "nothing" : parts.join(", ");
}

/** Whether the hero can learn a spell as a page now (RULES_V2 2.2). */
export function canLearnPage(hero: HeroState, spell: string): boolean {
  const def = findMapSpell(spell);
  if (def === undefined || hero.pages.includes(spell)) return false;
  const rank = schoolRank(hero, def.school);
  const maxTier = rank >= 3 ? 5 : rank === 2 ? 4 : rank === 1 ? 2 : 0;
  return def.tier <= maxTier;
}

/** Teaches a spell: a page if it can, else a scroll. Returns what it did. */
function teachSpell(hero: HeroState, spell: string): string {
  if (canLearnPage(hero, spell)) {
    hero.pages.push(spell);
    return `learns ${spellName(spell)}`;
  }
  if (hero.pages.includes(spell)) return `already knows ${spellName(spell)}`;
  if (giveScroll(hero, spell)) return `takes a scroll of ${spellName(spell)}`;
  return `has no room for a scroll of ${spellName(spell)}`;
}

/** Why the hero cannot take this skill (null: it can). */
function skillRefusal(hero: HeroState, skill: string): string | null {
  const have = hero.skills.find((s) => s.id === skill);
  const rank = (have?.rank ?? 0) + 1;
  if (findSkill(skill) === undefined) return "unknown skill";
  if (have !== undefined && rank > MAX_SKILL_RANK) return "already mastered";
  if (have === undefined && hero.skills.length >= MAX_SKILLS) {
    return "no free skill slot";
  }
  if (skillBarred(vowRestrictions(hero), skill as never, rank)) {
    return "a vow bars it";
  }
  return null;
}

function addSkill(hero: HeroState, skill: string, events: GameEvent[]): void {
  const have = hero.skills.find((s) => s.id === skill);
  if (have !== undefined) have.rank++;
  else hero.skills.push({ id: skill, rank: 1 });
  events.push({
    type: "skill-gained",
    heroId: hero.id,
    skill,
    rank: have?.rank ?? 1,
  });
}

function raiseStat(
  hero: HeroState,
  stat: Stat,
  amount: number,
  events: GameEvent[],
): void {
  hero[stat] += amount;
  for (let i = 0; i < amount; i++) {
    events.push({ type: "stat-gained", heroId: hero.id, stat });
  }
}

/** Gives a prize to a hero and its player, in place. Returns its text. */
export function grantPrize(
  state: GameState,
  hero: HeroState,
  p: Prize,
  events: GameEvent[],
): string {
  const player = findPlayer(state, hero.owner);
  const lost: string[] = [];
  const vowed: string[] = [];
  if (player !== undefined) {
    for (const r of RESOURCE_IDS) player.resources[r] += p[r] ?? 0;
  }
  if ((p.xp ?? 0) > 0) gainXp(hero, p.xp ?? 0, events);
  for (const a of p.artifacts ?? []) {
    if (!giveArtifact(hero, a)) lost.push(findArtifact(a)?.name ?? a);
  }
  for (const s of p.scrolls ?? []) {
    if (!giveScroll(hero, s)) lost.push(`a scroll of ${spellName(s)}`);
  }
  for (const j of p.joiners ?? []) {
    if (!isCreatureId(j.creature)) continue;
    // Vow of Flesh and Blood: barred joiners stay behind.
    const barred = vowBarsCreature(hero, j.creature);
    if (barred !== null) vowed.push(barred);
    else if (!addToArmy(hero.army, j.creature, j.count)) {
      lost.push(getCreature(j.creature).plural);
    }
  }
  if (p.stat !== undefined) raiseStat(hero, p.stat.stat, p.stat.amount, events);
  if (p.skill !== undefined && skillRefusal(hero, p.skill) === null) {
    addSkill(hero, p.skill, events);
  }
  let extra = "";
  if (p.spell !== undefined) extra = `; the hero ${teachSpell(hero, p.spell)}`;
  const text =
    prizeText(p) + extra + vowed.map((v) => ` (${v}: left behind)`).join("");
  return lost.length > 0
    ? `${text} (no room for ${lost.join(", ")}: left behind)`
    : text;
}

// ---------------------------------------------------------------------------
// Quests

/** One line describing a quest. */
export function questText(state: GameState, player: number, q: Quest): string {
  switch (q.kind) {
    case "artifact":
      return `Bring ${withThe(findArtifact(q.artifact)?.name ?? q.artifact)}`;
    case "creatures": {
      const d = isCreatureId(q.creature) ? getCreature(q.creature) : null;
      return `Bring ${q.count} ${d?.plural ?? q.creature}`;
    }
    case "resources":
      return `Pay ${prizeText(q.cost)}`;
    case "level":
      return `Arrive with a hero of level ${q.level}`;
    case "guard": {
      const m = state.monsters[q.monster];
      const obj = findObject(state.map, q.monster);
      const name =
        m !== undefined ? getCreature(m.creature).plural : "the marked guard";
      const at = obj === undefined ? "" : ` ${whereIs(state, player, obj)}`;
      return `Defeat ${withThe(name)}${at}`;
    }
    case "visit": {
      const obj = findObject(state.map, q.object);
      const t = obj === undefined ? null : objectTypeOf(obj);
      const name = t === null ? "the named site" : OBJECT_TYPES[t].name;
      const at = obj === undefined ? "" : ` ${whereIs(state, player, obj)}`;
      return `Visit ${withThe(name)}${at}, and come back`;
    }
  }
}

/** The cell a quest sends the hero to, for "Show on map". */
function questSpot(state: GameState, q: Quest): MapArea | undefined {
  const id =
    q.kind === "guard" ? q.monster : q.kind === "visit" ? q.object : null;
  const o = id === null ? undefined : findObject(state.map, id);
  return o === undefined ? undefined : { x: o.x, y: o.y, w: 1, h: 1 };
}

/** Why the hero has not completed the quest yet (null: it has). */
export function questMissing(
  state: GameState,
  hero: HeroState,
  q: Quest,
): string | null {
  switch (q.kind) {
    case "artifact":
      return hero.backpack.includes(q.artifact) ||
        hero.worn.includes(q.artifact)
        ? null
        : "the hero does not carry it";
    case "creatures": {
      const have = hero.army.reduce(
        (n, s) => n + (s?.creature === q.creature ? s.count : 0),
        0,
      );
      return have >= q.count ? null : `the hero has ${have}`;
    }
    case "resources": {
      const p = findPlayer(state, hero.owner);
      return p !== undefined && canAfford(p.resources, q.cost)
        ? null
        : "not enough resources";
    }
    case "level":
      return hero.level >= q.level ? null : `the hero is level ${hero.level}`;
    case "guard":
      return state.monsters[q.monster] === undefined ? null : "it still stands";
    case "visit":
      return (siteOf(state, q.object).seen ?? []).includes(hero.owner)
        ? null
        : "not visited yet";
  }
}

/** Takes what a completed quest asks for, in place. */
function payQuest(state: GameState, hero: HeroState, q: Quest): void {
  if (q.kind === "artifact") {
    const i = hero.backpack.indexOf(q.artifact);
    if (i >= 0) hero.backpack.splice(i, 1);
    else hero.worn = hero.worn.map((a) => (a === q.artifact ? null : a));
  } else if (q.kind === "creatures") {
    let left = q.count;
    hero.army = hero.army.map((s) => {
      if (s === null || s.creature !== q.creature || left <= 0) return s;
      const take = Math.min(left, s.count);
      left -= take;
      return s.count - take > 0 ? { ...s, count: s.count - take } : null;
    });
    const emptied = hero.army.every((s) => s === null);
    if (emptied) {
      // Keep the hero standing: one creature stays (RULES_V2 3.9).
      hero.army[0] = { creature: q.creature as CreatureId, count: 1 };
    }
  } else if (q.kind === "resources") {
    const p = findPlayer(state, hero.owner);
    if (p !== undefined) p.resources = subtractResources(p.resources, q.cost);
  }
}

// ---------------------------------------------------------------------------
// Dwellings

/** The creature a map dwelling recruits, its weekly stock and its cost. */
export function dwellingOffer(
  state: GameState,
  obj: MapObject,
): { creature: CreatureId; weekly: number; cost: ResourceAmounts } | null {
  const t = objectTypeOf(obj);
  // A sea dwelling recruits its own creature (bead bzc.151).
  const c =
    obj.data["creature"] ??
    (t === "pirate-cove" || t === "siren-grotto" ? SEA_DWELLINGS[t] : null);
  if (!isCreatureId(c)) return null;
  const def = getCreature(c);
  // A dwelling with its own terms (a Walrus Rookery, bead bzc.87).
  const hire = obj.data["hire"];
  if (typeof hire === "number") {
    return { creature: c, weekly: num(obj, "weekly", 1), cost: { gold: hire } };
  }
  // Corsairs and Sirens (NAVAL 4.4): their stock and price in SEA_HOMES.
  const sea = SEA_HOMES[c as keyof typeof SEA_HOMES];
  if (sea !== undefined && sea.hire > 0) {
    return { creature: c, weekly: sea.weekly, cost: { gold: sea.hire } };
  }
  const home = STRAY_HOMES[c as keyof typeof STRAY_HOMES];
  if (home !== undefined) {
    return { creature: c, weekly: home.weekly, cost: { gold: home.hire } };
  }
  return { creature: c, weekly: Math.max(1, def.growth), cost: def.cost };
  void state;
}

/** Current stock (refilled to one week's on the first visit of a week). */
export function dwellingStock(state: GameState, obj: MapObject): number {
  const s = siteOf(state, obj.id);
  const offer = dwellingOffer(state, obj);
  if (offer === null) return 0;
  return s.stockWeek === weekOf(state.day) ? (s.stock ?? 0) : offer.weekly;
}

const DWELLING_TYPES: readonly string[] = [
  "faction-outpost",
  "stray-hut",
  "caretaker-lodge",
  "walrus-rookery",
  "pirate-cove",
  "siren-grotto",
];

/** The map dwelling (outpost, stray hut, lodge) whose entrance the hero is on. */
export function dwellingAtHero(
  state: GameState,
  hero: HeroState,
): MapObject | undefined {
  return state.map.objects.find(
    (o) =>
      o.x === hero.x &&
      o.y === hero.y &&
      DWELLING_TYPES.includes(String(o.data["type"])) &&
      !isGone(state, o),
  );
}

/**
 * Why Second Helping cannot feed the dwelling the hero stands on, or null
 * (CONTENT_SPELLS 4: a dwelling flying the caster's flag, once a week).
 */
export function secondHelpingError(
  state: GameState,
  hero: HeroState,
): string | null {
  const obj = dwellingAtHero(state, hero);
  if (obj === undefined || dwellingOffer(state, obj) === null)
    return "stand on a map dwelling, outpost or stray hut";
  const s = siteOf(state, obj.id);
  if (s.owner !== hero.owner) return "the dwelling must fly your flag";
  if (s.helpedWeek === weekOf(state.day))
    return "the dwelling already had a second helping this week";
  return null;
}

/** Creatures Second Helping adds: fight value `fv` of the kind, at least one. */
export function secondHelpingCount(creature: CreatureId, fv: number): number {
  return Math.max(1, Math.floor(fv / getCreature(creature).fightValue));
}

/**
 * Second Helping, in place: the dwelling under the hero gains creatures of
 * its kind worth fight value `fv` (at least one). Returns a refusal or null.
 */
export function secondHelping(
  state: GameState,
  hero: HeroState,
  fv: number,
  events: GameEvent[],
): string | null {
  const err = secondHelpingError(state, hero);
  if (err !== null) return err;
  const obj = must(dwellingAtHero(state, hero), "dwelling");
  const offer = must(dwellingOffer(state, obj), "offer");
  const s = siteFor(state, obj.id);
  const week = weekOf(state.day);
  if (s.stockWeek !== week) {
    s.stock = dwellingStock(state, obj);
    s.stockWeek = week;
  }
  const n = secondHelpingCount(offer.creature, fv);
  s.stock = (s.stock ?? 0) + n;
  s.helpedWeek = week;
  const d = getCreature(offer.creature);
  say(
    events,
    hero,
    obj,
    `Second Helping: ${n} more ${n === 1 ? d.name : d.plural} (${s.stock} available).`,
    siteOptions(state, hero, obj),
  );
  return null;
}

function lodgeOpen(state: GameState, obj: MapObject, player: number): boolean {
  return (
    obj.data["type"] !== "caretaker-lodge" ||
    playerListed(state, obj.id, player)
  );
}

/** A dwelling's offer at this hero's own price (Silver Tongue). */
export function hireOffer(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
): ReturnType<typeof dwellingOffer> {
  const offer = dwellingOffer(state, obj);
  return offer === null ? null : { ...offer, cost: hireCost(hero, offer.cost) };
}

function maxHire(state: GameState, hero: HeroState, obj: MapObject): number {
  const offer = hireOffer(state, hero, obj);
  const p = findPlayer(state, hero.owner);
  if (offer === null || p === undefined) return 0;
  if (slotFor(hero.army, offer.creature) < 0) return 0;
  let n = dwellingStock(state, obj);
  for (const r of RESOURCE_IDS) {
    const c = offer.cost[r] ?? 0;
    if (c > 0) n = Math.min(n, Math.floor(p.resources[r] / c));
  }
  return Math.max(0, n);
}

// ---------------------------------------------------------------------------
// Drill yards (ECONOMY 6.3)

/** A Drill as a drill yard sells it. */
export interface DrillOffer {
  /** The town building that teaches it ("butts"). */
  readonly building: string;
  readonly name: string;
  /** The player flag it sets ("<creature>:<ability>"). */
  readonly flag: string;
  readonly creature: CreatureId;
  /** The town building's gold cost; the yard charges twice this. */
  readonly townGold: number;
  /** What it teaches ("Longbowmen gain Pin Down"). */
  readonly text: string;
}

let drillList: readonly DrillOffer[] | null = null;

/** Every faction's Drills (nine in v0.2), in faction and tree order. */
export function allDrills(): readonly DrillOffer[] {
  if (drillList !== null) return drillList;
  const out: DrillOffer[] = [];
  for (const f of FACTIONS) {
    if (!f.available || f.town === null) continue;
    for (const id of f.town.order) {
      const b = f.town.buildings[id];
      if (b?.drill === undefined) continue;
      out.push({
        building: id,
        name: b.name,
        flag: `${b.drill.creature}:${b.drill.ability}`,
        creature: b.drill.creature,
        townGold: b.cost.gold ?? 0,
        text: b.effect.replace(/^Drill: /, ""),
      });
    }
  }
  drillList = out;
  return out;
}

/** The yard's gold price of a Drill: twice the town building's gold. */
export function drillYardPrice(d: DrillOffer): number {
  return d.townGold * DRILL_YARD_MARKUP;
}

/**
 * The Drills a drill yard offers this hero: those of the creatures in its
 * army that its player does not hold yet.
 */
export function drillYardOffers(
  state: GameState,
  hero: HeroState,
): DrillOffer[] {
  const owned = findPlayer(state, hero.owner)?.drills ?? [];
  const led = new Set(
    hero.army.filter((x) => x !== null).map((x) => x.creature),
  );
  return allDrills().filter(
    (d) => led.has(d.creature) && !owned.includes(d.flag),
  );
}

// ---------------------------------------------------------------------------
// Seeded weekly contents

function weekRng(state: GameState, obj: MapObject, salt: string) {
  return createRng(
    deriveSeed(state.seed, `${salt}:${obj.id}`, weekOf(state.day)),
  );
}

/** This week's take of a weekly producer. */
export function weeklyTake(state: GameState, obj: MapObject): Prize {
  const t = objectTypeOf(obj);
  const rng = weekRng(state, obj, "weekly");
  if (t === "windmill") {
    return rng.chance(0.5) ? { wood: rng.int(3, 6) } : { ore: rng.int(2, 4) };
  }
  if (t === "orchard") {
    return rng.chance(0.5) ? { essence: rng.int(1, 2) } : { gold: 500 };
  }
  return { gold: 1000 };
}

/** The tollhouse's three items this week (artifacts, consumables, scrolls). */
export function tollhouseStock(state: GameState, obj: MapObject): string[] {
  const rng = weekRng(state, obj, "tollhouse");
  const pool = (obj.data["pool"] as string[] | undefined) ?? [];
  const out: string[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) out.push(rng.pick(pool));
  return out;
}

/** "scroll:<spell>" items are scrolls; others are artifact ids. */
function itemName(item: string): string {
  return item.startsWith("scroll:")
    ? `Scroll of ${spellName(item.slice(7))}`
    : (findArtifact(item)?.name ?? item);
}
function itemValue(item: string): number {
  if (item.startsWith("scroll:")) {
    return SCROLL_VALUE[findMapSpell(item.slice(7))?.tier ?? 1] ?? 300;
  }
  return findArtifact(item)?.value ?? 0;
}

// ---------------------------------------------------------------------------
// The Sphinx (bead bzc.88)

/**
 * The riddle a sphinx asks this hero: one of the site's seeded pool
 * (`data.riddles`), by the hero, so two heroes may hear different ones.
 */
export function sphinxRiddle(obj: MapObject, hero: HeroState): Riddle {
  const raw = obj.data["riddles"];
  const pool = Array.isArray(raw)
    ? raw.filter((r): r is number => typeof r === "number")
    : [];
  if (pool.length === 0) return riddleAt(0);
  let h = 0;
  for (let i = 0; i < hero.id.length; i++)
    h = (Math.imul(h, 31) + hero.id.charCodeAt(i)) >>> 0;
  return riddleAt(pool[h % pool.length] ?? 0);
}

/**
 * The skill a sphinx raises: the hero's lowest-ranked skill that may go
 * up a rank (the first gained of equals), or null.
 */
export function sphinxSkill(hero: HeroState): string | null {
  let best: { id: string; rank: number } | null = null;
  for (const s of hero.skills) {
    if (skillRefusal(hero, s.id) !== null) continue;
    if (best === null || s.rank < best.rank) best = s;
  }
  return best?.id ?? null;
}

/** A right answer's gift, given in place; returns what it was. */
function sphinxGift(
  obj: MapObject,
  hero: HeroState,
  events: GameEvent[],
): string {
  const skill = str(obj, "gift") === "skill" ? sphinxSkill(hero) : null;
  if (skill !== null) {
    addSkill(hero, skill, events);
    const rank = hero.skills.find((s) => s.id === skill)?.rank ?? 1;
    return `${findSkill(skill)?.name ?? skill} rises to rank ${rank}`;
  }
  gainXp(hero, SPHINX_XP, events);
  return `+${SPHINX_XP} experience`;
}

// ---------------------------------------------------------------------------
// The swamp (bead bzc.126)

/** The two skills a Witch's Hut teaches (its seeded `data.skills`). */
export function witchSkills(obj: MapObject): string[] {
  const raw = obj.data["skills"];
  return Array.isArray(raw)
    ? raw.filter((s): s is string => typeof s === "string" && !!findSkill(s))
    : [];
}

/** What a Hag's Cauldron brews for one hero: a stat for good, or her curse. */
export type HagBrew = { kind: "blessing"; stat: Stat } | { kind: "curse" };

/**
 * The brew a hero gets from a Hag's Cauldron: fixed by the game seed, the
 * cauldron and the hero, so it cannot be rerolled by reloading; four times
 * in six (HAG_BLESSING_SIXTHS) +1 to a stat, otherwise the curse.
 */
export function hagBrew(
  state: GameState,
  obj: MapObject,
  hero: HeroState,
): HagBrew {
  const rng = createRng(deriveSeed(state.seed, `hag:${obj.id}`, hero.id));
  if (rng.int(0, 5) < HAG_BLESSING_SIXTHS)
    return { kind: "blessing", stat: rng.pick(STATS) };
  return { kind: "curse" };
}

// ---------------------------------------------------------------------------
// The Sweet Shop (bead bzc.124)

/** A Sweet Shop's potions (artifact ids), fixed at generation. */
export function sweetShopStock(obj: MapObject): string[] {
  const raw = obj.data["stock"];
  return Array.isArray(raw)
    ? raw.filter(
        (a): a is string =>
          typeof a === "string" && findArtifact(a)?.kind === "consumable",
      )
    : [];
}

/**
 * A Sweet Shop's choices: one free potion while the hero's weekly treat is
 * unused (`freeTreat`), otherwise each potion for its value in gold.
 */
function sweetShopOptions(
  hero: HeroState,
  obj: MapObject,
  freeTreat: boolean,
  gold: number,
): SiteOption[] {
  return sweetShopStock(obj).map((item, i) => {
    const room = canCarry(hero, item);
    if (freeTreat) {
      return {
        id: `treat:${i}`,
        label: `Take ${itemName(item)} (free this week)`,
        ...(room ? {} : { disabled: "the backpack is full" }),
      };
    }
    const price = itemValue(item);
    return {
      id: `sweet:${i}`,
      label: `Buy ${itemName(item)} for ${price} gold`,
      ...(!room
        ? { disabled: "the backpack is full" }
        : gold < price
          ? { disabled: "not enough gold" }
          : {}),
    };
  });
}

// ---------------------------------------------------------------------------
// The sea (bead bzc.151, docs/design/NAVAL.md 5)

/** Whether a catalogue type is one of the twenty sea and coastal objects. */
export function isSeaObjectType(t: ObjectTypeId | null): boolean {
  return t !== null && (SEA_OBJECT_TYPE_IDS as readonly string[]).includes(t);
}

/** Creatures a stack of the hero's army loses (army slot `slot`). */
export interface StackLoss {
  readonly slot: number;
  readonly creature: CreatureId;
  readonly lost: number;
}

/** "3 Goblins, 1 Wolf". */
export function lossText(losses: readonly StackLoss[]): string {
  return losses
    .map((l) => {
      const d = getCreature(l.creature);
      return `${l.lost} ${l.lost === 1 ? d.name : d.plural}`;
    })
    .join(", ");
}

function applyLosses(hero: HeroState, losses: readonly StackLoss[]): void {
  for (const l of losses) {
    const s = hero.army[l.slot];
    if (s === null || s === undefined) continue;
    const left = s.count - l.lost;
    hero.army[l.slot] = left > 0 ? { ...s, count: left } : null;
  }
}

/**
 * What listening at Sirens' Rock costs (NAVAL 5.4): every stack loses a
 * tenth of its creatures, rounded down (stacks under ten lose none). The
 * card shows these exact numbers before the hero listens.
 */
export function sirensRockLosses(hero: HeroState): StackLoss[] {
  const out: StackLoss[] = [];
  hero.army.forEach((s, slot) => {
    if (s === null) return;
    const lost = Math.floor(s.count / SIRENS_ROCK_LOSS_DIVISOR);
    if (lost > 0) out.push({ slot, creature: s.creature, lost });
  });
  return out;
}

/**
 * What a whirlpool takes from the hero's army (NAVAL 5.6): its weakest
 * stack (the lowest stack fight value, the first slot of equals, RULES_V2
 * 0.2) loses half its creatures, rounded down; nothing with Seafaring rank
 * 2 or more, or when that half rounds to none. The AI reads it as a cost.
 */
export function whirlpoolLoss(hero: HeroState): StackLoss | null {
  if (seafaringRank(hero) >= WHIRLPOOL_SAFE_RANK) return null;
  let pick: { slot: number; fv: number; count: number } | null = null;
  let creature: CreatureId | null = null;
  for (let slot = 0; slot < hero.army.length; slot++) {
    const s = hero.army[slot];
    if (s === null || s === undefined) continue;
    const fv = s.count * getCreature(s.creature).fightValue;
    if (pick === null || fv < pick.fv) {
      pick = { slot, fv, count: s.count };
      creature = s.creature;
    }
  }
  if (pick === null || creature === null) return null;
  const lost = Math.floor(pick.count / 2);
  return lost > 0 ? { slot: pick.slot, creature, lost } : null;
}

/** A fight value lost, for the AI's sums. */
export function lossFv(losses: readonly StackLoss[]): number {
  return losses.reduce(
    (n, l) => n + l.lost * getCreature(l.creature).fightValue,
    0,
  );
}

/**
 * A Shipwright's dock (NAVAL 2.2): the sea cell the generator fixed in
 * `data.dock`, else the lowest-index sea cell next to the building.
 * Null when none is a sea cell.
 */
export function shipwrightDock(
  state: GameState,
  obj: MapObject,
): { x: number; y: number } | null {
  const { map } = state;
  const d = obj.data["dock"];
  if (Array.isArray(d) && typeof d[0] === "number" && typeof d[1] === "number")
    return isSeaCell(map, d[0], d[1]) ? { x: d[0], y: d[1] } : null;
  const cells: Array<[number, number]> = [[obj.x, obj.y], ...obj.blocked];
  let best: number | null = null;
  for (const [cx, cy] of cells)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!isSeaCell(map, x, y)) continue;
        const i = y * map.width + x;
        if (best === null || i < best) best = i;
      }
  return best === null
    ? null
    : { x: best % map.width, y: Math.floor(best / map.width) };
}

/** Why the hero cannot buy a ship at this Shipwright now (null: it can). */
export function shipwrightRefusal(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
): string | null {
  if (siteOf(state, obj.id).owner !== hero.owner)
    return "the Shipwright must fly your flag";
  const dock = shipwrightDock(state, obj);
  if (dock === null) return "no dock";
  // The town Shipyard's rule (bead bzc.150): a ship, hero, sea guard,
  // pickup or entrance keeps a new ship off the dock.
  if (dockOccupant(state, dock) !== null) return "the dock is taken";
  const p = findPlayer(state, hero.owner);
  if (p === undefined || !canAfford(p.resources, SHIP_PRICE))
    return "not enough resources";
  return null;
}

/** The way from a Shipwright to its dock: "south-west". */
function dockWay(obj: MapObject, dock: { x: number; y: number }): string {
  return compassWord(dock.x - obj.x, dock.y - obj.y);
}

/** A Castaway's strays (data.creature and data.count), or null. */
export function castawayStack(
  obj: MapObject,
): { creature: CreatureId; count: number } | null {
  const c = obj.data["creature"];
  const n = num(obj, "count", 0);
  return isCreatureId(c) && n > 0 ? { creature: c, count: n } : null;
}

/** What a rumour costs at a Roadside Inn. */
const RUMOUR_PRICE = 250;
/** Why the innkeeper sells none. */
const NO_NEWS = "no news of buried treasure";

/** Caches still in the ground of which nobody has told `player` yet. */
function untoldCaches(state: GameState, player: number): MapObject[] {
  const told = findPlayer(state, player)?.leads ?? [];
  const marks = state.magic?.marks?.[String(player)] ?? [];
  return state.map.objects.filter(
    (o) =>
      o.data["type"] === "buried-cache" &&
      !isGone(state, o) &&
      !told.some((l) => l.objectId === o.id) &&
      !marks.some(([x, y]) => x === o.x && y === o.y),
  );
}

/** What a Message in a Bottle points at (NAVAL 5.6). */
export type BottleTarget =
  | {
      readonly kind: "cache";
      readonly id: string;
      readonly area: { x: number; y: number; w: number; h: number };
    }
  | { readonly kind: "piece"; readonly id: string; x: number; y: number };

/**
 * What a Message in a Bottle points at, seeded by the game and the bottle
 * (the Roadside Inn's rumour, free): the 5x5 area that holds a buried cache
 * still in the ground; with none left, the cell of a loose Marvel piece
 * still on the map; null when there is neither.
 */
export function bottleTarget(
  state: GameState,
  obj: MapObject,
): BottleTarget | null {
  const rng = createRng(deriveSeed(state.seed, `bottle:${obj.id}`));
  const caches = state.map.objects.filter(
    (o) => o.data["type"] === "buried-cache" && !isGone(state, o),
  );
  if (caches.length > 0) {
    const c = rng.pick(caches);
    return { kind: "cache", id: c.id, area: taleArea(rng, c) };
  }
  const pieces = state.map.objects.filter((o) => {
    if (o.data["type"] !== "loose-artifact" || isGone(state, o)) return false;
    const a = findArtifact(str(o, "artifact"));
    return a !== undefined && "pieceOf" in a && a.pieceOf !== undefined;
  });
  if (pieces.length === 0) return null;
  const p = rng.pick(pieces);
  return { kind: "piece", id: p.id, x: p.x, y: p.y };
}

// ---------------------------------------------------------------------------
// Visiting

function used(state: GameState, obj: MapObject, hero: HeroState): boolean {
  const t = objectTypeOf(obj);
  if (t === null) return false;
  const s = siteOf(state, obj.id);
  switch (OBJECT_TYPES[t].reset) {
    case "per-hero":
      return s.heroes?.includes(hero.id) ?? false;
    case "per-day":
      return s.last?.[hero.id] === state.day;
    case "per-week-hero":
      return s.last?.[hero.id] === weekOf(state.day);
    case "weekly":
      return s.week === weekOf(state.day);
    case "per-player":
      return s.players?.includes(hero.owner) ?? false;
    case "one-time":
      return isGone(state, obj) || s.done === true;
    default:
      return false;
  }
}

function markUsed(state: GameState, obj: MapObject, hero: HeroState): void {
  const t = objectTypeOf(obj);
  if (t === null) return;
  const s = siteFor(state, obj.id);
  switch (OBJECT_TYPES[t].reset) {
    case "per-hero":
      s.heroes = [...(s.heroes ?? []), hero.id];
      break;
    case "per-day":
      s.last = { ...(s.last ?? {}), [hero.id]: state.day };
      break;
    case "per-week-hero":
      s.last = { ...(s.last ?? {}), [hero.id]: weekOf(state.day) };
      break;
    case "weekly":
      s.week = weekOf(state.day);
      break;
    case "per-player":
      if (!(s.players ?? []).includes(hero.owner)) {
        s.players = [...(s.players ?? []), hero.owner];
      }
      break;
    case "one-time":
      if (OBJECT_TYPES[t].vanishes) {
        if (!state.collected.includes(obj.id)) state.collected.push(obj.id);
      } else s.done = true;
      break;
    default:
      break;
  }
}

function say(
  events: GameEvent[],
  hero: HeroState,
  obj: MapObject,
  text: string,
  options?: SiteOption[],
  area?: { x: number; y: number; w: number; h: number },
): void {
  events.push({
    type: "site",
    heroId: hero.id,
    objectId: obj.id,
    text,
    ...(options !== undefined && options.length > 0 ? { options } : {}),
    ...(area !== undefined ? { area } : {}),
  });
}

function addBuff(hero: HeroState, buff: string): boolean {
  if (hero.buffs.includes(buff)) return false;
  hero.buffs.push(buff);
  return true;
}

const because = (reason: string | null): { reason?: string } =>
  reason === null ? {} : { reason };

/** The options a site offers this hero now (empty: no choice). */
export function siteOptions(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
): SiteOption[] {
  const t = objectTypeOf(obj);
  const player = findPlayer(state, hero.owner);
  const gold = player?.resources.gold ?? 0;
  const out: SiteOption[] = [];
  switch (t) {
    case "faction-outpost":
    case "stray-hut":
    case "caretaker-lodge":
    case "walrus-rookery":
    case "pirate-cove":
    case "siren-grotto": {
      const offer = dwellingOffer(state, obj);
      if (offer === null || !lodgeOpen(state, obj, hero.owner)) break;
      if (siteOf(state, obj.id).owner !== hero.owner) break;
      const n = maxHire(state, hero, obj);
      const d = getCreature(offer.creature);
      const why =
        vowBarsCreature(hero, offer.creature) ??
        (n > 0 ? undefined : "none affordable");
      out.push({
        id: `hire:${n}`,
        label: `Hire ${n} ${n === 1 ? d.name : d.plural}`,
        ...because(hireDiscountReason(hero)),
        ...(why !== undefined ? { disabled: why } : {}),
      });
      break;
    }
    case "arena":
      if (used(state, obj, hero)) break;
      out.push({ id: "stat:attack", label: "+2 Attack" });
      out.push({ id: "stat:defense", label: "+2 Defense" });
      break;
    case "academy": {
      if (used(state, obj, hero)) break;
      const pair = (obj.data["stats"] as Stat[] | undefined) ?? [
        "attack",
        "defense",
      ];
      for (const st of pair) {
        out.push({
          id: `stat:${st}`,
          label: `+1 ${STAT_NAME[st]} for 2000 gold`,
          ...(gold < 2000 ? { disabled: "not enough gold" } : {}),
        });
      }
      break;
    }
    case "tree-of-knowledge": {
      if (used(state, obj, hero)) break;
      const price = (obj.data["price"] as ResourceAmounts | undefined) ?? {};
      if (Object.keys(price).length === 0) break;
      const ok = player !== undefined && canAfford(player.resources, price);
      out.push({
        id: "pay",
        label: `Pay ${prizeText(price)} for a level`,
        ...(ok ? {} : { disabled: "not enough resources" }),
      });
      break;
    }
    case "witchs-hut": {
      if (used(state, obj, hero)) break;
      const ok =
        player !== undefined && canAfford(player.resources, WITCH_HUT_PRICE);
      for (const skill of witchSkills(obj)) {
        const have = hero.skills.find((x) => x.id === skill)?.rank ?? 0;
        const why = skillRefusal(hero, skill);
        out.push({
          id: `learn:${skill}`,
          label: `Learn ${findSkill(skill)?.name ?? skill} rank ${have + 1} for ${prizeText(WITCH_HUT_PRICE)}`,
          ...(why !== null
            ? { disabled: why }
            : ok
              ? {}
              : { disabled: "not enough resources" }),
        });
      }
      break;
    }
    case "hags-cauldron":
      if (used(state, obj, hero)) break;
      out.push({ id: "drink", label: "Drink the brew" });
      break;
    // Sea and coastal objects (bead bzc.151).
    case "shipwright": {
      if (siteOf(state, obj.id).owner !== hero.owner) break;
      const why = shipwrightRefusal(state, hero, obj);
      out.push({
        id: "ship",
        label: `Buy a ship for ${prizeText(SHIP_PRICE)}`,
        ...(why !== null ? { disabled: why } : {}),
      });
      break;
    }
    case "sirens-rock": {
      if (used(state, obj, hero)) break;
      const losses = sirensRockLosses(hero);
      out.push({
        id: "listen",
        label: `Listen: +${SIRENS_ROCK_XP} experience${losses.length === 0 ? ", no losses" : `, lose ${lossText(losses)}`}`,
      });
      break;
    }
    case "sphinx":
      if (used(state, obj, hero)) break;
      sphinxRiddle(obj, hero).answers.forEach((a, i) => {
        out.push({ id: `answer:${i}`, label: a });
      });
      break;
    // Candy sites (bead bzc.124).
    case "sweet-shop":
      out.push(...sweetShopOptions(hero, obj, !used(state, obj, hero), gold));
      break;
    // The Infernal Forge (bead bzc.125): one Trinket into its Wonder.
    case "infernal-forge": {
      const wonder = forgeWonder(obj);
      if (wonder === null || used(state, obj, hero)) break;
      const ok =
        player !== undefined && canAfford(player.resources, FORGE_COST);
      const into = getArtifact(wonder).name;
      for (const o of forgeOffers(hero)) {
        const why = !ok ? "not enough resources" : forgeBlock(hero, o, wonder);
        out.push({
          id: forgeOptionId(o),
          label: `Reforge ${getArtifact(o.artifact).name} into ${into} (${FORGE_COST.gold} gold, ${FORGE_COST.essence} essence)`,
          ...(why !== null ? { disabled: why } : {}),
        });
      }
      break;
    }
    case "hermit":
      if (used(state, obj, hero)) break;
      for (const s of hero.skills) {
        out.push({
          id: `forget:${s.id}`,
          label: `Forget ${findSkill(s.id)?.name ?? s.id}`,
        });
      }
      out.push({ id: "redraw", label: "Redraw my next skill offer" });
      break;
    case "keepers-vault": {
      const s = siteOf(state, obj.id);
      if (s.done === true || siteGuard(state, obj).length > 0) break;
      const choices = (obj.data["choices"] as Prize[] | undefined) ?? [];
      choices.forEach((c, i) => {
        out.push({ id: `take:${i}`, label: `Take ${prizeText(c)}` });
      });
      break;
    }
    case "tollhouse": {
      const s = siteOf(state, obj.id);
      const sold = s.soldWeek === weekOf(state.day) ? (s.sold ?? []) : [];
      tollhouseStock(state, obj).forEach((item, i) => {
        const price = itemValue(item);
        out.push({
          id: `buy:${i}`,
          label: `Buy ${itemName(item)} for ${price} gold`,
          ...(sold.includes(i)
            ? { disabled: "sold" }
            : gold < price
              ? { disabled: "not enough gold" }
              : {}),
        });
      });
      hero.backpack.forEach((a, i) => {
        const def = findArtifact(a);
        if (def === undefined || def.kind === "relic") return;
        out.push({
          id: `sell:${i}`,
          label: `Sell ${def.name} for ${sellPrice(hero, def.value)} gold`,
          ...because(sellReason(hero)),
        });
      });
      hero.scrolls.forEach((sp, i) => {
        out.push({
          id: `sell-scroll:${i}`,
          label: `Sell a scroll of ${spellName(sp)} for ${sellPrice(hero, itemValue(`scroll:${sp}`))} gold`,
          ...because(sellReason(hero)),
        });
      });
      break;
    }
    case "curse-lifters-shrine": {
      const ok =
        player !== undefined &&
        canAfford(player.resources, CURSE_LIFT_SITE_COST);
      hero.worn.forEach((a, i) => {
        if (a === null || !isCursed(a)) return;
        out.push({
          id: `lift:${i}`,
          label: `Lift the curse of ${getArtifact(a).name} (1000 gold, 2 essence)`,
          ...(ok ? {} : { disabled: "not enough resources" }),
        });
      });
      break;
    }
    case "roadside-inn": {
      const bought =
        siteOf(state, obj.id).rumours?.[String(weekOf(state.day))] ?? [];
      out.push({
        id: "rumour",
        label: `Buy a rumour for ${RUMOUR_PRICE} gold`,
        ...(bought.includes(hero.owner)
          ? { disabled: "already bought this week" }
          : untoldCaches(state, hero.owner).length === 0
            ? { disabled: NO_NEWS }
            : gold < RUMOUR_PRICE
              ? { disabled: "not enough gold" }
              : {}),
      });
      break;
    }
    case "drill-yard":
      for (const d of drillYardOffers(state, hero)) {
        const price = drillYardPrice(d);
        out.push({
          id: `drill:${d.building}`,
          label: `Buy the ${d.name} drill (${d.text}) for ${price} gold`,
          ...(gold < price ? { disabled: "not enough gold" } : {}),
        });
      }
      break;
    case "altar-of-sacrifice": {
      hero.army.forEach((s, i) => {
        if (s === null) return;
        const others = hero.army.filter((x) => x !== null).length;
        const d = getCreature(s.creature);
        out.push({
          id: `sac:${i}`,
          label: `Sacrifice ${s.count} ${d.plural} for ${s.count * d.hp} experience`,
          ...(others <= 1 ? { disabled: "the hero needs an army" } : {}),
        });
      });
      hero.backpack.forEach((a, i) => {
        const def = findArtifact(a);
        if (def === undefined || def.kind === "relic") return;
        out.push({
          id: `give:${i}`,
          label: `Give ${def.name} for ${Math.floor(def.value / 2)} experience`,
        });
      });
      break;
    }
    default:
      break;
  }
  return out;
}

/** The school skill an Aurora Spire raises (bead bzc.87), by its school. */
export function auroraSkill(obj: MapObject): SkillDef | undefined {
  const school = str(obj, "school");
  return SKILL_IDS.map((id) => findSkill(id)).find(
    (s): s is SkillDef => s?.family === "school" && s.school === school,
  );
}

/**
 * Visits an object at the hero's cell, in place: dwellings, sites, banks,
 * artifacts and teleports. Returns a battle to start, if the visit starts
 * one (a bank's guard, a sealed box's fight).
 */
export function visitSite(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
  events: GameEvent[],
): PendingBattle | null {
  const t = objectTypeOf(obj);
  if (t === null || isGone(state, obj)) return null;
  const def = OBJECT_TYPES[t];
  const s0 = siteFor(state, obj.id);
  if (!(s0.seen ?? []).includes(hero.owner)) {
    s0.seen = [...(s0.seen ?? []), hero.owner];
  }
  const player = findPlayer(state, hero.owner);
  const already = used(state, obj, hero);
  const offer = (text: string): void =>
    say(events, hero, obj, text, siteOptions(state, hero, obj));

  switch (t) {
    // --- Producers -------------------------------------------------------
    case "windmill":
    case "water-wheel":
    case "orchard": {
      if (already) {
        say(events, hero, obj, `${def.name}: already collected this week.`);
        return null;
      }
      const take = weeklyTake(state, obj);
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `${def.name}: ${grantPrize(state, hero, take, events)}.`,
      );
      return null;
    }
    // --- Dwellings -------------------------------------------------------
    case "faction-outpost":
    case "stray-hut":
    case "caretaker-lodge":
    case "walrus-rookery":
    case "pirate-cove":
    case "siren-grotto": {
      if (t === "caretaker-lodge" && !lodgeOpen(state, obj, hero.owner)) {
        const q = questOf(obj);
        const missing = q === null ? null : questMissing(state, hero, q);
        if (q !== null && missing !== null) {
          say(
            events,
            hero,
            obj,
            `The lodge is locked. Errand: ${questText(state, hero.owner, q)} (${missing}).`,
          );
          return null;
        }
        if (q !== null) payQuest(state, hero, q);
        const s = siteFor(state, obj.id);
        s.players = [...(s.players ?? []), hero.owner];
      }
      const s = siteFor(state, obj.id);
      if (s.stockWeek !== weekOf(state.day)) {
        s.stock = dwellingStock(state, obj);
        s.stockWeek = weekOf(state.day);
      }
      const flagged = s.owner !== hero.owner;
      s.owner = hero.owner;
      offer(
        `${def.name}${flagged ? " flagged" : ""}: ${s.stock ?? 0} available.`,
      );
      return null;
    }
    // --- Once-per-hero buildings -----------------------------------------
    case "stat-shrine": {
      if (already) break;
      const st = (str(obj, "stat") || "attack") as Stat;
      markUsed(state, obj, hero);
      raiseStat(hero, st, 1, events);
      say(events, hero, obj, `${def.name}: +1 ${STAT_NAME[st]}.`);
      return null;
    }
    case "learning-stone":
      if (already) break;
      markUsed(state, obj, hero);
      gainXp(hero, 1000, events);
      say(events, hero, obj, "Learning Stone: +1000 experience.");
      return null;
    case "library":
      if (already) break;
      if (hero.level < 8) {
        say(
          events,
          hero,
          obj,
          "Library: the scholars admit heroes of level 8 or more.",
        );
        return null;
      }
      markUsed(state, obj, hero);
      for (const st of STATS) raiseStat(hero, st, 1, events);
      say(events, hero, obj, "Library: +1 to all four stats.");
      return null;
    case "tree-of-knowledge": {
      if (already) break;
      const price = (obj.data["price"] as ResourceAmounts | undefined) ?? {};
      if (Object.keys(price).length > 0) {
        offer(`Tree of Knowledge: a level for ${prizeText(price)}.`);
        return null;
      }
      markUsed(state, obj, hero);
      gainXp(hero, xpToLevel(hero, hero.level + 1), events);
      say(events, hero, obj, "Tree of Knowledge: the hero gains a level.");
      return null;
    }
    case "tutors-hut": {
      if (already) break;
      const skill = str(obj, "skill");
      const why = hero.skills.some((x) => x.id === skill)
        ? "already known"
        : skillRefusal(hero, skill);
      if (why !== null) {
        say(
          events,
          hero,
          obj,
          `Tutor's Hut: ${findSkill(skill)?.name ?? skill} cannot be taught (${why}).`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      addSkill(hero, skill, events);
      say(
        events,
        hero,
        obj,
        `Tutor's Hut: learns ${findSkill(skill)?.name ?? skill}.`,
      );
      return null;
    }
    case "school-shrine": {
      if (already) break;
      const spell = str(obj, "spell");
      if (hero.pages.includes(spell)) {
        say(
          events,
          hero,
          obj,
          `School Shrine: the hero already knows ${spellName(spell)}.`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `School Shrine: the hero ${teachSpell(hero, spell)}.`,
      );
      return null;
    }
    case "arena":
    case "academy":
    case "hermit":
      if (already) break;
      offer(`${def.name}: ${def.text}`);
      return null;
    case "sphinx":
      if (already) break;
      offer(`Sphinx: "${sphinxRiddle(obj, hero).text}"`);
      return null;
    // --- Volcanic sites (bead bzc.125) ---------------------------------
    case "infernal-forge": {
      if (already) break;
      const wonder = forgeWonder(obj);
      if (wonder === null || forgeOffers(hero).length === 0) {
        say(
          events,
          hero,
          obj,
          `Infernal Forge: the smiths need a Trinket to reforge${wonder === null ? "" : ` into ${getArtifact(wonder).name}`}, and ${hero.name} carries none they will take.`,
        );
        return null;
      }
      offer(
        `Infernal Forge: feed a Trinket to the fire and pay ${FORGE_COST.gold} gold and ${FORGE_COST.essence} essence; it comes out as ${getArtifact(wonder).name}.`,
      );
      return null;
    }
    case "shrine-of-embers": {
      const added = addBuff(hero, "shrine-of-embers");
      say(
        events,
        hero,
        obj,
        `Shrine of Embers: ${added ? `Ember Brand: your creatures strike ${EMBER_BRAND.dealt}% harder and are struck ${EMBER_BRAND.taken}% harder` : "already branded"} until the next battle ends.`,
      );
      return null;
    }
    // --- Swamp sites (bead bzc.126) ------------------------------------
    case "witchs-hut": {
      if (already) break;
      const names = witchSkills(obj).map((s) => findSkill(s)?.name ?? s);
      offer(
        `Witch's Hut: "${names.join(" or ")}? One rank, dearie, for ${prizeText(WITCH_HUT_PRICE)}."`,
      );
      return null;
    }
    case "hags-cauldron":
      if (already) break;
      offer(
        "Hag's Cauldron: the hag ladles out a steaming green brew. Two times in three it blesses; otherwise it curses.",
      );
      return null;
    case "sun-temple": {
      const added = addBuff(hero, "sun-temple");
      say(
        events,
        hero,
        obj,
        `Sun Temple: ${added ? `+${SUN_TEMPLE_ATTACK} Attack` : "already blessed"} until the next battle ends.`,
      );
      return null;
    }
    // --- Candy sites (bead bzc.124) ------------------------------------
    case "sugar-fountain": {
      const added = addBuff(hero, "sugar-fountain");
      say(
        events,
        hero,
        obj,
        `Sugar Fountain: ${added ? `sugar rush, +${SUGAR_RUSH_SPEED} Speed for every stack` : "already on a sugar rush"} until the next battle ends.`,
      );
      return null;
    }
    case "sweet-shop":
      offer(
        already
          ? "Sweet Shop: this week's free treat is taken; more cost their value in gold."
          : "Sweet Shop: take one candied potion free (one a week per hero).",
      );
      return null;
    // --- Buffs (the Buoy and Mermaid Rock are the sea.s, bead bzc.151) ---
    case "rally-camp":
    case "wishing-well":
    case "buoy":
    case "mermaid-rock": {
      const added = addBuff(hero, t);
      const what = t === "rally-camp" || t === "buoy" ? "+1 Morale" : "+1 Luck";
      say(
        events,
        hero,
        obj,
        `${def.name}: ${added ? what : "already blessed"} until the next battle ends.`,
      );
      return null;
    }
    case "oasis":
      if (already) break;
      markUsed(state, obj, hero);
      addBuff(hero, "oasis");
      hero.mp += OASIS_MP;
      say(
        events,
        hero,
        obj,
        "Oasis: +1 Morale until the next battle ends, +400 movement today.",
      );
      return null;
    case "school-temple": {
      const school = str(obj, "school") || "bloom";
      const added = addBuff(hero, `school-temple:${school}`);
      say(
        events,
        hero,
        obj,
        `School Temple: ${added ? `+2 Power for ${school} pages` : "already blessed"} until the next battle ends.`,
      );
      return null;
    }
    // --- Winter sites (bead bzc.87) ------------------------------------
    case "aurora-spire": {
      if (already) break;
      const skill = auroraSkill(obj);
      const name = skill?.name ?? "its school";
      const why =
        skill === undefined ? "no school" : skillRefusal(hero, skill.id);
      if (skill === undefined || why !== null) {
        say(
          events,
          hero,
          obj,
          `Aurora Spire: the lights cannot teach ${name} (${why ?? "no school"}).`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      addSkill(hero, skill.id, events);
      hero.mana = Math.max(hero.mana, maxMana(hero));
      const rank = hero.skills.find((x) => x.id === skill.id)?.rank ?? 1;
      say(
        events,
        hero,
        obj,
        `Aurora Spire: learns ${name} rank ${rank}; mana restored.`,
      );
      return null;
    }
    case "hunters-lodge":
      if (already) break;
      markUsed(state, obj, hero);
      addBuff(hero, "hunters-lodge");
      hero.mp += HUNTERS_LODGE_MP;
      say(
        events,
        hero,
        obj,
        `Hunter's Lodge: snowshoes (snow costs as grass until the next battle ends) and +${HUNTERS_LODGE_MP} movement today.`,
      );
      return null;
    case "mana-well":
      if (already) break;
      markUsed(state, obj, hero);
      hero.mana = Math.max(hero.mana, maxMana(hero));
      say(events, hero, obj, "Mana Well: mana restored.");
      return null;
    case "stables":
      if (already) break;
      markUsed(state, obj, hero);
      hero.stablesUntil = weekEnd(state.day);
      hero.mp += STABLES_MP;
      say(
        events,
        hero,
        obj,
        "Stables: +300 movement each day for the rest of this week.",
      );
      return null;
    case "sanctuary":
      say(
        events,
        hero,
        obj,
        "Sanctuary: no enemy may attack this hero while it stands here.",
      );
      return null;
    case "observatory":
      if (player !== undefined)
        revealDisc(state.map, player.explored, obj.x, obj.y, 12);
      say(events, hero, obj, "Observatory: the land around is revealed.");
      return null;
    case "scholar": {
      const gift = prizeOf(obj, "gift");
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `The scholar gives ${grantPrize(state, hero, gift, events)} and leaves.`,
      );
      return null;
    }
    // --- Banks ------------------------------------------------------------
    case "overgrown-greenhouse":
    case "sealed-registry":
    case "stopped-belfry":
    case "quiet-yard":
    case "thunderstruck-pylon-yard":
    case "landfall-wreck":
    case "frost-giants-barrow":
    case "keepers-vault":
    case "pyramid":
    case "sunken-tomb":
    case "gingerbread-cottage":
    case "brimstone-pit":
    case "drowned-temple":
    case "shipwreck":
    case "coral-grotto":
    case "krakens-deep": {
      if (s0.done === true) {
        say(events, hero, obj, `${def.name}: already plundered.`);
        return null;
      }
      if (siteGuard(state, obj).length === 0) {
        // Beaten earlier (a vault whose treasure was not chosen yet).
        return siteBattleWon(state, hero, obj, events);
      }
      return { kind: "site", objectId: obj.id, heroId: hero.id };
    }
    // --- Treasure ---------------------------------------------------------
    case "campfire": {
      const p: Prize = {
        gold: num(obj, "gold", 500),
        [str(obj, "resource") || "wood"]: num(obj, "amount", 5),
      };
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `Campfire: ${grantPrize(state, hero, p, events)}.`,
      );
      return null;
    }
    case "loose-artifact": {
      const a = str(obj, "artifact");
      if (!giveArtifact(hero, a)) {
        say(
          events,
          hero,
          obj,
          `No room in the backpack for ${findArtifact(a)?.name ?? a}.`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      say(events, hero, obj, `Found ${findArtifact(a)?.name ?? a}.`);
      return null;
    }
    case "mystery-bag": {
      // Bead bzc.105: the hidden artifact, chosen from the map seed.
      const a = mysteryArtifactOf(state.map, obj);
      if (!canCarry(hero, a)) {
        // Still a surprise: a full hero leaves it sealed.
        say(events, hero, obj, "No room in the backpack: it stays sealed.");
        return null;
      }
      giveArtifact(hero, a);
      markUsed(state, obj, hero);
      say(events, hero, obj, `Opened the bag: ${findArtifact(a)?.name ?? a}!`);
      return null;
    }
    case "loose-scroll": {
      const sp = str(obj, "spell");
      if (!giveScroll(hero, sp)) {
        say(events, hero, obj, "No room in the scroll case.");
        return null;
      }
      markUsed(state, obj, hero);
      say(events, hero, obj, `Found a scroll of ${spellName(sp)}.`);
      return null;
    }
    case "fallen-adventurer": {
      const a = str(obj, "artifact");
      if (!canCarry(hero, a)) {
        say(events, hero, obj, "No room in the backpack.");
        return null;
      }
      markUsed(state, obj, hero);
      giveArtifact(hero, a);
      addBuff(hero, "fallen-adventurer");
      say(
        events,
        hero,
        obj,
        `You take ${findArtifact(a)?.name ?? a} from the fallen adventurer. -2 Morale until the next battle ends.`,
      );
      return null;
    }
    // --- Hidden: obelisks ----------------------------------------------
    case "obelisk": {
      if (already) break;
      markUsed(state, obj, hero);
      const shares = obeliskCount(state);
      const seen = obelisksVisited(state, hero.owner);
      // The pieces are pictures on a map: they lift the real fog only once
      // the map is whole, or the first one would give the place away.
      if (player !== undefined && seen >= shares) {
        for (const [x, y] of puzzleCells(state, hero.owner)) {
          player.explored[y * state.map.width + x] = true;
        }
      }
      say(
        events,
        hero,
        obj,
        `Obelisk: you find piece ${seen} of ${shares} of the treasure map.`,
      );
      return null;
    }
    // --- Quests, gates, prisons ----------------------------------------
    case "keymasters-tent":
      if (already) break;
      markUsed(state, obj, hero);
      say(events, hero, obj, `You now hold the ${str(obj, "colour")} key.`);
      return null;
    case "seer-hut":
    case "quest-gate": {
      if (t === "seer-hut" && s0.done === true) {
        say(events, hero, obj, "The seer has nothing more to ask.");
        return null;
      }
      if (t === "quest-gate" && gateOpen(state, obj, hero.owner)) return null;
      const q = questOf(obj);
      if (q === null) return null;
      const missing = questMissing(state, hero, q);
      const reward = prizeOf(obj, "reward");
      if (missing !== null) {
        const pay = t === "seer-hut" ? ` Reward: ${prizeText(reward)}.` : "";
        say(
          events,
          hero,
          obj,
          `${def.name}: ${questText(state, hero.owner, q)} (${missing}).${pay}`,
          undefined,
          questSpot(state, q),
        );
        return null;
      }
      payQuest(state, hero, q);
      if (t === "seer-hut") {
        siteFor(state, obj.id).done = true;
        say(
          events,
          hero,
          obj,
          `Quest complete! ${grantPrize(state, hero, reward, events)}.`,
        );
      } else {
        const s = siteFor(state, obj.id);
        s.players = [...(s.players ?? []), hero.owner];
        say(
          events,
          hero,
          obj,
          "Quest complete: the gate opens for your heroes.",
        );
      }
      return null;
    }
    case "prison":
      freePrisoner(state, hero, obj, events);
      return null;
    // --- Services ------------------------------------------------------------
    case "trading-post":
      say(
        events,
        hero,
        obj,
        "Trading Post: trade resources at marketplace rates while your hero stands here.",
      );
      return null;
    case "drill-yard":
      if (drillYardOffers(state, hero).length === 0) {
        say(
          events,
          hero,
          obj,
          "Drill Yard: the drill masters have nothing to teach this army.",
        );
        return null;
      }
      offer(
        "Drill Yard: the drill masters teach your creatures for twice a town's gold.",
      );
      return null;
    case "tollhouse":
    case "curse-lifters-shrine":
    case "roadside-inn":
    case "altar-of-sacrifice":
      offer(`${def.name}: ${def.text}`);
      return null;
    // --- Teleports -----------------------------------------------------------
    case "two-way-waystone":
    case "one-way-waystone":
      teleport(state, hero, obj, events);
      return null;
    case "pylon":
      if (already) break;
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        "Pylon marked: Tow Line can now bring your heroes here.",
      );
      return null;
    // --- Events --------------------------------------------------------------
    case "event-tile":
    case "sealed-box": {
      const guard = siteGuard(state, obj);
      if (guard.length > 0) {
        return { kind: "site", objectId: obj.id, heroId: hero.id };
      }
      markUsed(state, obj, hero);
      const p = prizeOf(obj);
      const text = str(obj, "text");
      say(
        events,
        hero,
        obj,
        `${text !== "" ? `${text} ` : ""}${def.name}: ${grantPrize(state, hero, p, events)}.`,
      );
      return null;
    }
    case "sign":
      say(
        events,
        hero,
        obj,
        str(obj, "text") || "The sign is weathered blank.",
      );
      return null;
    // --- Sea and coastal objects (bead bzc.151, NAVAL.md 5) ----------------
    case "shipwright": {
      const s = siteFor(state, obj.id);
      const flagged = s.owner !== hero.owner;
      s.owner = hero.owner;
      const dock = shipwrightDock(state, obj);
      offer(
        `Shipwright${flagged ? " flagged" : ""}: ${
          dock === null
            ? "it has no dock to build at."
            : `a ship for ${prizeText(SHIP_PRICE)}, built at its dock to the ${dockWay(obj, dock)}.`
        }`,
      );
      return null;
    }
    case "lighthouse": {
      const s = siteFor(state, obj.id);
      const flagged = s.owner !== hero.owner;
      s.owner = hero.owner;
      if (player !== undefined)
        revealDisc(state.map, player.explored, obj.x, obj.y, LIGHTHOUSE_SIGHT);
      say(
        events,
        hero,
        obj,
        flagged
          ? "Lighthouse flagged: the sea around it is revealed, and your heroes afloat sail 200 farther each day (at most three lighthouses count)."
          : "Lighthouse: the keeper trims the lamp; the sea around it is revealed.",
      );
      return null;
    }
    case "sirens-rock": {
      if (already) break;
      const losses = sirensRockLosses(hero);
      offer(
        `Sirens' Rock: the song promises ${SIRENS_ROCK_XP} experience; ${
          losses.length === 0
            ? "no creature of your army would follow it"
            : `${lossText(losses)} would follow it into the sea`
        }. Listen, or sail on for nothing.`,
      );
      return null;
    }
    case "shrine-of-the-tides": {
      if (already) break;
      const spell = str(obj, "spell");
      if (spell === "") {
        say(events, hero, obj, "Shrine of the Tides: the tide is out.");
        return null;
      }
      if (hero.pages.includes(spell)) {
        say(
          events,
          hero,
          obj,
          `Shrine of the Tides: the hero already knows ${spellName(spell)}.`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `Shrine of the Tides: the hero ${teachSpell(hero, spell)}.`,
      );
      return null;
    }
    case "ferry-landing":
    case "whirlpool":
      teleport(state, hero, obj, events);
      return null;
    case "flotsam": {
      const p = prizeOf(obj);
      markUsed(state, obj, hero);
      say(
        events,
        hero,
        obj,
        `Flotsam: ${grantPrize(state, hero, Object.keys(p).length > 0 ? p : { wood: 5 }, events)}.`,
      );
      return null;
    }
    case "sea-chest": {
      const a = str(obj, "artifact");
      if (a === "") {
        // Gold or experience: the player chooses (takeChest).
        events.push({ type: "chest-offer", heroId: hero.id, pickupId: obj.id });
        return null;
      }
      if (!canCarry(hero, a)) {
        say(
          events,
          hero,
          obj,
          `Sea Chest: no room in the backpack for ${findArtifact(a)?.name ?? a}.`,
        );
        return null;
      }
      markUsed(state, obj, hero);
      const gold = num(obj, "gold", SEA_CHEST.richGold);
      say(
        events,
        hero,
        obj,
        `Sea Chest: ${grantPrize(state, hero, { artifacts: [a], gold }, events)}.`,
      );
      return null;
    }
    case "castaway": {
      const stack = castawayStack(obj);
      const barred =
        stack === null ? null : vowBarsCreature(hero, stack.creature);
      markUsed(state, obj, hero);
      if (
        stack !== null &&
        barred === null &&
        addToArmy(hero.army, stack.creature, stack.count)
      ) {
        const d = getCreature(stack.creature);
        say(
          events,
          hero,
          obj,
          `Castaway: ${stack.count} ${stack.count === 1 ? d.name : d.plural} climb aboard and join the army.`,
        );
        return null;
      }
      gainXp(hero, CASTAWAY_XP, events);
      say(
        events,
        hero,
        obj,
        `Castaway: ${barred !== null ? `${barred}, so ` : stack === null ? "" : "no room in the army, so "}the survivors are set ashore; their tales give +${CASTAWAY_XP} experience.`,
      );
      return null;
    }
    case "message-in-a-bottle": {
      markUsed(state, obj, hero);
      const target = bottleTarget(state, obj);
      if (target === null) {
        say(
          events,
          hero,
          obj,
          "Message in a Bottle: the ink has run; nothing can be read.",
        );
        return null;
      }
      if (target.kind === "cache") {
        const a = target.area;
        if (player !== undefined)
          revealDisc(state.map, player.explored, a.x + 2, a.y + 2, 3);
        addLead(state, hero.owner, target.id, a);
        say(
          events,
          hero,
          obj,
          `Message in a Bottle: a cache lies buried ${placeWords(state, hero.owner, a)}.`,
          undefined,
          a,
        );
        return null;
      }
      if (player !== undefined)
        revealDisc(state.map, player.explored, target.x, target.y, 2);
      const spot = { x: target.x, y: target.y, w: 1, h: 1 };
      addLead(state, hero.owner, target.id, spot);
      say(
        events,
        hero,
        obj,
        `Message in a Bottle: a Marvel piece waits ${placeWords(state, hero.owner, spot)}.`,
        undefined,
        spot,
      );
      return null;
    }
    default:
      return null;
  }
  // A once-only site this hero (or player) already used.
  say(
    events,
    hero,
    obj,
    `${def.name}: ${RESET_TEXT[def.reset]} Already visited.`,
  );
  return null;
}

/** The prize after a site's guard is beaten, in place. */
export function siteBattleWon(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
  events: GameEvent[],
): PendingBattle | null {
  const s = siteFor(state, obj.id);
  s.guard = [];
  const t = objectTypeOf(obj);
  if (t === "keepers-vault") {
    say(
      events,
      hero,
      obj,
      "Keepers' Vault: choose one treasure to carry out.",
      siteOptions(state, hero, obj),
    );
    return null;
  }
  const p = prizeOf(obj);
  markUsed(state, obj, hero);
  if (t !== null && !OBJECT_TYPES[t].vanishes) s.done = true;
  say(
    events,
    hero,
    obj,
    `${t === null ? "Prize" : OBJECT_TYPES[t].name}: ${grantPrize(state, hero, p, events)}.`,
  );
  return null;
}

function teleport(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
  events: GameEvent[],
): void {
  const t = objectTypeOf(obj);
  let to: { x: number; y: number } | undefined;
  if (t === "one-way-waystone") {
    const exit = obj.data["exit"] as [number, number] | undefined;
    if (exit !== undefined) to = { x: exit[0], y: exit[1] };
  } else {
    to = twinOf(state, obj) ?? undefined;
  }
  if (to === undefined) return;
  // Sea and coastal crossings (bead bzc.151, NAVAL 5.4 and 5.6).
  const ship = t === "whirlpool" ? shipOfHero(state, hero) : undefined;
  if (t === "whirlpool" && ship === undefined) return;
  if (t === "ferry-landing" && isAfloat(state, hero)) return;
  if (
    heroAt(state, to.x, to.y) !== undefined ||
    (t === "whirlpool" && shipAt(state, to.x, to.y) !== undefined)
  ) {
    say(
      events,
      hero,
      obj,
      t === "whirlpool"
        ? "Whirlpool: its twin is blocked, and the ship spins out where it went in."
        : t === "ferry-landing"
          ? "Ferry Landing: the far landing is occupied."
          : "The waystone's far side is occupied.",
    );
    return;
  }
  if (t === "ferry-landing") {
    if (hero.mp < FERRY_MP) {
      say(
        events,
        hero,
        obj,
        `Ferry Landing: the ferry needs ${FERRY_MP} movement points; come back tomorrow.`,
      );
      return;
    }
    hero.mp -= FERRY_MP;
  }
  hero.x = to.x;
  hero.y = to.y;
  if (ship !== undefined) {
    // The hero comes out aboard: its ship goes with it (NAVAL 16.4).
    ship.x = to.x;
    ship.y = to.y;
  }
  const p = findPlayer(state, hero.owner);
  if (p !== undefined) revealDisc(state.map, p.explored, to.x, to.y, 4);
  events.push({
    type: "teleported",
    heroId: hero.id,
    x: to.x,
    y: to.y,
    // The sea's crossings sound and read as their own (bead bzc.160).
    ...(t === "whirlpool" || t === "ferry-landing" ? { via: t } : {}),
  });
  if (t === "ferry-landing") {
    say(
      events,
      hero,
      obj,
      `Ferry Landing: the ferry carries the army across the water for ${FERRY_MP} movement points.`,
    );
  } else if (t === "whirlpool") {
    const loss = whirlpoolLoss(hero);
    if (loss !== null) applyLosses(hero, [loss]);
    say(
      events,
      hero,
      obj,
      `Whirlpool: the ship is swept to its twin${
        loss !== null
          ? `; ${lossText([loss])} lost overboard`
          : seafaringRank(hero) >= WHIRLPOOL_SAFE_RANK
            ? "; Seafaring keeps every hand aboard"
            : ""
      }.`,
    );
  }
}

/**
 * The twin of a paired teleport (a two-way waystone, a Ferry Landing or a
 * Whirlpool): the other object of its type with the same `data.pair`.
 */
export function twinOf(state: GameState, obj: MapObject): MapObject | null {
  const t = objectTypeOf(obj);
  const pair = str(obj, "pair");
  return (
    state.map.objects.find(
      (o) => o.id !== obj.id && o.data["type"] === t && o.data["pair"] === pair,
    ) ?? null
  );
}

function freePrisoner(
  state: GameState,
  hero: HeroState,
  obj: MapObject,
  events: GameEvent[],
): void {
  if (heroesOf(state, hero.owner).length >= MAX_HEROES) {
    say(events, hero, obj, "Prison: you already lead 8 heroes.");
    return;
  }
  if (state.pool.length === 0) {
    say(events, hero, obj, "Prison: the cell is empty.");
    markUsed(state, obj, hero);
    return;
  }
  // A free cell next to the prison for the freed hero.
  let spot: { x: number; y: number } | undefined;
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const) {
    const x = obj.x + dx;
    const y = obj.y + dy;
    if (x < 0 || y < 0 || x >= state.map.width || y >= state.map.height)
      continue;
    const cell = state.map.cells[y * state.map.width + x];
    if (cell === undefined || !isPassable(cell)) continue;
    if (heroAt(state, x, y) !== undefined) continue;
    if (
      state.map.objects.some(
        (o) =>
          (o.x === x &&
            o.y === y &&
            o.kind !== "buried" &&
            !isGone(state, o)) ||
          o.blocked.some(([bx, by]) => bx === x && by === y),
      )
    )
      continue;
    if (Object.values(state.monsters).some((m) => m.x === x && m.y === y))
      continue;
    spot = { x, y };
    break;
  }
  if (spot === undefined) {
    say(events, hero, obj, "Prison: no room outside for the prisoner.");
    return;
  }
  const rng = createRng(deriveSeed(state.seed, `prison:${obj.id}`));
  const defId = rng.pick(state.pool);
  const def = must(findHeroDef(defId), "prisoner");
  state.pool = state.pool.filter((id) => id !== defId);
  let freed = heroByDef(state, defId);
  if (freed === undefined) {
    freed = newHeroState(`hero-${defId}`, def, hero.owner, spot.x, spot.y);
    state.heroes.push(freed);
  } else {
    freed.owner = hero.owner;
    freed.x = spot.x;
    freed.y = spot.y;
    freed.alive = true;
    freed.army = startingArmy(freed.heroClass);
  }
  const level = num(obj, "level", 3);
  if (freed.level < level) {
    gainXp(freed, xpToLevel(freed, level), events);
  }
  freed.mp = 0;
  markUsed(state, obj, hero);
  events.push({ type: "hero-freed", heroId: freed.id, player: hero.owner });
  say(
    events,
    hero,
    obj,
    `Prison: ${freed.name} (level ${freed.level}) is freed and joins you.`,
  );
}

// ---------------------------------------------------------------------------
// Obelisks and the puzzle

/** A map's obelisks: every state of a game shares its map (cloneState). */
const obelisks = new WeakMap<readonly MapObject[], readonly MapObject[]>();

function obelisksOf(state: GameState): readonly MapObject[] {
  const { objects } = state.map;
  let found = obelisks.get(objects);
  if (found === undefined) {
    found = objects.filter((o) => o.data["type"] === "obelisk");
    obelisks.set(objects, found);
  }
  return found;
}

export function obeliskCount(state: GameState): number {
  return obelisksOf(state).length;
}

export function obelisksVisited(state: GameState, player: number): number {
  return obelisksOf(state).filter((o) => playerListed(state, o.id, player))
    .length;
}

/**
 * The cells of the player's puzzle map uncovered so far: the 7x7 area round
 * the Keystone's cell in shares (one per obelisk), in a seeded order with
 * the Keystone's own cell last (CONTENT_MAP_OBJECTS section 4). `seen`: with
 * so many obelisks visited; a share more adds cells at the end.
 */
export function puzzleCells(
  state: GameState,
  player: number,
  seen: number = obelisksVisited(state, player),
): Array<[number, number]> {
  const key = state.map.objects.find(
    (o) => o.data["type"] === "buried-keystone",
  );
  const total = obeliskCount(state);
  if (key === undefined || total === 0) return [];
  const cells: Array<[number, number]> = [];
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx === 0 && dy === 0) continue;
      const x = key.x + dx;
      const y = key.y + dy;
      if (x >= 0 && y >= 0 && x < state.map.width && y < state.map.height) {
        cells.push([x, y]);
      }
    }
  }
  const rng = createRng(deriveSeed(state.map.seed, "puzzle"));
  const order = rng.shuffle(cells);
  order.push([key.x, key.y]);
  const n =
    seen >= total ? order.length : Math.floor((order.length * seen) / total);
  return order.slice(0, Math.min(n, order.length - (seen >= total ? 0 : 1)));
}

/** The land the puzzle map shows: 7x7 cells round the Keystone's own. */
export function treasureArea(state: GameState): MapArea | null {
  const key = state.map.objects.find(
    (o) => o.data["type"] === "buried-keystone",
  );
  return key === undefined || obeliskCount(state) === 0
    ? null
    : { x: key.x - 3, y: key.y - 3, w: 7, h: 7 };
}

/** Whether somebody has dug the Keystone up. */
export function treasureGone(state: GameState): boolean {
  return state.map.objects.some(
    (o) => o.data["type"] === "buried-keystone" && isGone(state, o),
  );
}

/** Where the Keystone lies, for a player whose puzzle map is whole. */
export function treasureSpot(
  state: GameState,
  player: number,
): [number, number] | null {
  const area = treasureArea(state);
  return area === null ||
    treasureGone(state) ||
    obelisksVisited(state, player) < obeliskCount(state)
    ? null
    : [area.x + 3, area.y + 3];
}

// ---------------------------------------------------------------------------
// Commands

function onEntrance(
  state: GameState,
  heroId: string,
  objectId: string,
): { hero: HeroState; obj: MapObject } | CommandResult {
  const hero = findHero(state, heroId);
  if (hero === undefined || !hero.alive)
    return fail("unknown-hero", `no hero ${heroId}`);
  const blocked = checkTurn(state, hero.owner);
  if (blocked !== null) return blocked;
  const obj = findObject(state.map, objectId);
  if (obj === undefined) return fail("unknown-object", `no object ${objectId}`);
  if (obj.x !== hero.x || obj.y !== hero.y) {
    return fail("not-on-object", "the hero is not on the object's entrance");
  }
  return { hero, obj };
}

/**
 * Answers a site's choice (an option id from its "site" event or
 * {@link siteOptions}): hire at a dwelling, pick a stat, pay the tree, take
 * a vault treasure, forget a skill, buy or sell, lift a curse, buy a
 * rumour, sacrifice.
 */
export function useSite(
  state: GameState,
  heroId: string,
  objectId: string,
  optionId: string,
): CommandResult {
  const got = onEntrance(state, heroId, objectId);
  if ("ok" in got) return got;
  const option = siteOptions(state, got.hero, got.obj).find(
    (o) => o.id === optionId,
  );
  if (option === undefined)
    return fail("bad-choice", `no option ${optionId} here`);
  if (option.disabled !== undefined) return fail("bad-choice", option.disabled);
  const next = cloneState(state);
  const hero = must(findHero(next, heroId), "hero");
  const obj = got.obj;
  const player = must(findPlayer(next, hero.owner), "player");
  const events: GameEvent[] = [];
  const [verb, arg = ""] = optionId.split(":");
  const t = objectTypeOf(obj) as ObjectTypeId;
  const s = siteFor(next, obj.id);
  switch (verb) {
    case "hire": {
      const offer = must(hireOffer(next, hero, obj), "offer");
      const n = Math.min(Number(arg), maxHire(next, hero, obj));
      if (n <= 0) return fail("stock", "nothing to hire");
      for (const r of RESOURCE_IDS)
        player.resources[r] -= (offer.cost[r] ?? 0) * n;
      addToArmy(hero.army, offer.creature, n);
      s.stock = (s.stock ?? 0) - n;
      say(
        events,
        hero,
        obj,
        `Hired ${n} ${getCreature(offer.creature).plural}.`,
      );
      break;
    }
    case "stat": {
      const st = arg as Stat;
      if (t === "academy") player.resources.gold -= 2000;
      markUsed(next, obj, hero);
      raiseStat(hero, st, t === "arena" ? 2 : 1, events);
      say(
        events,
        hero,
        obj,
        `${OBJECT_TYPES[t].name}: +${t === "arena" ? 2 : 1} ${STAT_NAME[st]}.`,
      );
      break;
    }
    case "pay": {
      const price = (obj.data["price"] as ResourceAmounts | undefined) ?? {};
      player.resources = subtractResources(player.resources, price);
      markUsed(next, obj, hero);
      gainXp(hero, xpToLevel(hero, hero.level + 1), events);
      say(events, hero, obj, "Tree of Knowledge: the hero gains a level.");
      break;
    }
    case "forget":
      markUsed(next, obj, hero);
      hero.skills = hero.skills.filter((x) => x.id !== arg);
      say(
        events,
        hero,
        obj,
        `Hermit: ${findSkill(arg)?.name ?? arg} is forgotten.`,
      );
      break;
    case "redraw":
      markUsed(next, obj, hero);
      hero.redraw = true;
      say(events, hero, obj, "Hermit: your next skill offer will be redrawn.");
      break;
    case "take": {
      const choices = (obj.data["choices"] as Prize[] | undefined) ?? [];
      const p = choices[Number(arg)] ?? {};
      s.done = true;
      say(
        events,
        hero,
        obj,
        `Keepers' Vault: ${grantPrize(next, hero, p, events)}.`,
      );
      break;
    }
    case "buy": {
      const i = Number(arg);
      const item = tollhouseStock(next, obj)[i];
      if (item === undefined) return fail("bad-choice", "no such item");
      if (item.startsWith("scroll:")) {
        if (!giveScroll(hero, item.slice(7)))
          return fail("scroll-case-full", "the scroll case is full");
      } else if (!giveArtifact(hero, item)) {
        return fail("backpack-full", "the backpack is full");
      }
      player.resources.gold -= itemValue(item);
      const week = weekOf(next.day);
      s.sold = s.soldWeek === week ? [...(s.sold ?? []), i] : [i];
      s.soldWeek = week;
      say(events, hero, obj, `Bought ${itemName(item)}.`);
      break;
    }
    case "sell": {
      const a = hero.backpack[Number(arg)];
      if (a === undefined) return fail("bad-item", "no such item");
      hero.backpack.splice(Number(arg), 1);
      const gold = sellPrice(hero, itemValue(a));
      player.resources.gold += gold;
      say(events, hero, obj, `Sold ${itemName(a)} for ${gold} gold.`);
      break;
    }
    case "sell-scroll": {
      const sp = hero.scrolls[Number(arg)];
      if (sp === undefined) return fail("bad-item", "no such scroll");
      hero.scrolls.splice(Number(arg), 1);
      const gold = sellPrice(hero, itemValue(`scroll:${sp}`));
      player.resources.gold += gold;
      say(
        events,
        hero,
        obj,
        `Sold a scroll of ${spellName(sp)} for ${gold} gold.`,
      );
      break;
    }
    case "lift": {
      const slot = Number(arg);
      const a = hero.worn[slot];
      if (a === null || a === undefined)
        return fail("bad-item", "nothing there");
      if (!canCarry(hero, a))
        return fail("backpack-full", "the backpack is full");
      player.resources = subtractResources(
        player.resources,
        CURSE_LIFT_SITE_COST,
      );
      hero.worn[slot] = null;
      hero.backpack.push(a);
      events.push({ type: "curse-lifted", heroId: hero.id, artifact: a });
      say(events, hero, obj, `The curse of ${getArtifact(a).name} is lifted.`);
      break;
    }
    case "rumour": {
      const caches = untoldCaches(next, hero.owner);
      if (caches.length === 0) return fail("bad-choice", NO_NEWS);
      player.resources.gold -= RUMOUR_PRICE;
      const week = String(weekOf(next.day));
      s.rumours = {
        ...(s.rumours ?? {}),
        [week]: [...(s.rumours?.[week] ?? []), hero.owner],
      };
      const rng = weekRng(next, obj, "rumour");
      const c = rng.pick(caches);
      const area = taleArea(rng, c);
      // Round the area's middle: round the cache it would give it away.
      revealDisc(next.map, player.explored, area.x + 2, area.y + 2, 3);
      addLead(next, hero.owner, c.id, area);
      say(
        events,
        hero,
        obj,
        `Rumour: a cache lies buried ${placeWords(next, hero.owner, area)}.`,
        undefined,
        area,
      );
      break;
    }
    case "sac": {
      const slot = Number(arg);
      const stack = hero.army[slot];
      if (stack === null || stack === undefined)
        return fail("empty-slot", "empty slot");
      hero.army[slot] = null;
      gainXp(hero, stack.count * getCreature(stack.creature).hp, events);
      say(
        events,
        hero,
        obj,
        `The altar accepts ${stack.count} ${getCreature(stack.creature).plural}.`,
      );
      break;
    }
    case "drill": {
      const d = drillYardOffers(next, hero).find((x) => x.building === arg);
      if (d === undefined) return fail("bad-choice", "no such drill");
      player.resources.gold -= drillYardPrice(d);
      player.drills = [...(player.drills ?? []), d.flag];
      const [creature = "", ability = ""] = d.flag.split(":");
      events.push({ type: "drill", player: player.id, creature, ability });
      say(events, hero, obj, `Drill Yard: ${d.text}.`);
      break;
    }
    case "reforge": {
      const wonder = forgeWonder(obj);
      const o = forgeOfferAt(hero, arg);
      if (wonder === null || o === undefined)
        return fail("bad-item", "nothing to reforge");
      if (!reforge(hero, o, wonder))
        return fail("backpack-full", "the backpack is full");
      player.resources = subtractResources(player.resources, FORGE_COST);
      markUsed(next, obj, hero);
      say(
        events,
        hero,
        obj,
        `Infernal Forge: ${getArtifact(o.artifact).name} goes into the fire and is reforged into ${getArtifact(wonder).name}.`,
      );
      break;
    }
    case "answer": {
      const riddle = sphinxRiddle(obj, hero);
      const said = riddle.answers[Number(arg)] ?? arg;
      markUsed(next, obj, hero);
      if (Number(arg) !== riddle.right) {
        hero.mp = 0;
        say(
          events,
          hero,
          obj,
          `Sphinx: "${said}" is wrong. The sphinx laughs, and ${hero.name} sits out the rest of the day pondering the answer (no movement left today).`,
        );
        break;
      }
      say(
        events,
        hero,
        obj,
        `Sphinx: "${said}" is right! ${sphinxGift(obj, hero, events)}.`,
      );
      break;
    }
    // A Sweet Shop's potion (bead bzc.124): the weekly free treat, or bought.
    case "treat":
    case "sweet": {
      const item = sweetShopStock(obj)[Number(arg)];
      if (item === undefined) return fail("bad-choice", "no such treat");
      if (!giveArtifact(hero, item))
        return fail("backpack-full", "the backpack is full");
      if (verb === "treat") markUsed(next, obj, hero);
      else player.resources.gold -= itemValue(item);
      say(
        events,
        hero,
        obj,
        verb === "treat"
          ? `Sweet Shop: a free treat, ${itemName(item)}.`
          : `Sweet Shop: bought ${itemName(item)}.`,
      );
      break;
    }
    case "learn": {
      player.resources = subtractResources(player.resources, WITCH_HUT_PRICE);
      markUsed(next, obj, hero);
      addSkill(hero, arg, events);
      const rank = hero.skills.find((x) => x.id === arg)?.rank ?? 1;
      say(
        events,
        hero,
        obj,
        `Witch's Hut: learns ${findSkill(arg)?.name ?? arg} rank ${rank}.`,
      );
      break;
    }
    case "drink": {
      const brew = hagBrew(next, obj, hero);
      markUsed(next, obj, hero);
      if (brew.kind === "blessing") {
        raiseStat(hero, brew.stat, 1, events);
        say(
          events,
          hero,
          obj,
          `Hag's Cauldron: a blessing! +1 ${STAT_NAME[brew.stat]}.`,
        );
      } else {
        addBuff(hero, "hags-curse");
        say(
          events,
          hero,
          obj,
          "Hag's Cauldron: a curse! -1 Morale and -1 Luck until the next battle ends.",
        );
      }
      break;
    }
    case "give": {
      const a = hero.backpack[Number(arg)];
      if (a === undefined) return fail("bad-item", "no such item");
      hero.backpack.splice(Number(arg), 1);
      gainXp(hero, Math.floor(itemValue(a) / 2), events);
      say(events, hero, obj, `The altar accepts ${itemName(a)}.`);
      break;
    }
    // A Shipwright's ship (bead bzc.151, NAVAL 2.2): moored at its dock.
    case "ship": {
      const dock = must(shipwrightDock(next, obj), "dock");
      player.resources = subtractResources(player.resources, SHIP_PRICE);
      addShip(next, dock.x, dock.y, hero.owner);
      say(
        events,
        hero,
        obj,
        `Shipwright: a new ship is moored at the dock to the ${dockWay(obj, dock)}.`,
      );
      break;
    }
    // Sirens' Rock (NAVAL 5.4): experience for creatures.
    case "listen": {
      const losses = sirensRockLosses(hero);
      markUsed(next, obj, hero);
      applyLosses(hero, losses);
      gainXp(hero, SIRENS_ROCK_XP, events);
      say(
        events,
        hero,
        obj,
        `Sirens' Rock: +${SIRENS_ROCK_XP} experience${losses.length === 0 ? "" : `; ${lossText(losses)} swam after the song`}.`,
      );
      break;
    }
    default:
      return fail("bad-choice", `unknown option ${optionId}`);
  }
  return success(next, events);
}

/** Whether the hero carries a shovel (digs for 300 movement points). */
function hasShovel(hero: HeroState): boolean {
  return [...hero.backpack, ...hero.worn].includes("collapsible-shovel");
}

/**
 * Digs on the hero's cell (CONTENT_MAP_OBJECTS section 4): needs the full
 * day's movement points (a shovel: 300) and a cell with no object; finds
 * whatever is buried there, or nothing. A hole in vain in the land a tale
 * speaks of tells how near the thing is (leads.ts).
 */
export function digHere(state: GameState, heroId: string): CommandResult {
  const hero = findHero(state, heroId);
  if (hero === undefined || !hero.alive)
    return fail("unknown-hero", `no hero ${heroId}`);
  const blocked = checkTurn(state, hero.owner);
  if (blocked !== null) return blocked;
  const shovel = hasShovel(hero);
  if (shovel ? hero.mp < SHOVEL_DIG_MP : hero.mp < hero.maxMp) {
    return fail(
      "no-dig",
      shovel
        ? "digging needs 300 movement points"
        : "digging needs the whole day's movement",
    );
  }
  const here = state.map.objects.filter(
    (o) => o.x === hero.x && o.y === hero.y && !state.collected.includes(o.id),
  );
  if (here.some((o) => o.kind !== "buried" && o.kind !== "hero-start")) {
    return fail("no-dig", "you cannot dig on an object");
  }
  const buried = here.find((o) => o.kind === "buried");
  if (
    buried !== undefined &&
    buried.data["type"] === "buried-keystone" &&
    !canCarry(hero, KEYSTONE.id)
  ) {
    return fail("backpack-full", "the Keystone needs a free backpack slot");
  }
  const next = cloneState(state);
  const h = must(findHero(next, heroId), "hero");
  h.mp = shovel ? h.mp - SHOVEL_DIG_MP : 0;
  const events: GameEvent[] = [];
  if (buried === undefined) {
    const told = digInVain(next, hero.owner, hero.x, hero.y);
    events.push({
      type: "dug",
      heroId,
      found: null,
      ...(told ?? {}),
    });
    return success(next, events);
  }
  next.collected.push(buried.id);
  digUp(next, hero.owner, buried.id, hero.x, hero.y);
  if (buried.data["type"] === "buried-keystone") {
    giveArtifact(h, KEYSTONE.id);
    events.push({ type: "dug", heroId, found: KEYSTONE.name });
  } else {
    const text = grantPrize(next, h, prizeOf(buried), events);
    events.push({ type: "dug", heroId, found: text });
  }
  return success(next, events);
}

// ---------------------------------------------------------------------------
// For the AI: values and guards

/** Live neutral stacks that guard an object (by the generator's `guards`). */
export function guardsOf(state: GameState, obj: MapObject): string[] {
  const out: string[] = [];
  for (const o of state.map.objects) {
    if (o.kind !== "monster" || state.monsters[o.id] === undefined) continue;
    const g = o.data["guards"];
    if (Array.isArray(g) && g.includes(obj.id)) out.push(o.id);
  }
  return out;
}

/**
 * Fight value standing between a hero and the object's prize: its map
 * guards plus a bank's own guard (0 when unguarded).
 */
export function objectGuardFv(state: GameState, obj: MapObject): number {
  let fv = 0;
  for (const id of guardsOf(state, obj)) {
    const m = state.monsters[id];
    if (m !== undefined) fv += m.count * getCreature(m.creature).fightValue;
  }
  if (obj.kind === "bank" || obj.kind === "site")
    fv += fvOf(siteGuard(state, obj));
  return fv;
}

/**
 * What an Infernal Forge is worth to a player now (bead bzc.125): the best
 * gain (Wonder less Trinket) any of its heroes that has not used it could
 * take, if the player can pay; 0 otherwise, so the AI walks there only with
 * a Trinket to reforge and the price in hand.
 */
function forgeValue(
  state: GameState,
  player: number,
  obj: MapObject,
  heroes: readonly HeroState[],
): number {
  const wonder = forgeWonder(obj);
  const p = findPlayer(state, player);
  if (wonder === null || p === undefined) return 0;
  if (!canAfford(p.resources, FORGE_COST)) return 0;
  let best = 0;
  for (const h of heroes) {
    if (used(state, obj, h)) continue;
    for (const o of forgeOffers(h))
      if (forgeBlock(h, o, wonder) === null)
        best = Math.max(best, forgeGain(o, wonder));
  }
  // The price (gold and essence at ECONOMY values) comes off the gain.
  return Math.max(0, best - FORGE_COST.gold - FORGE_COST.essence * 500);
}

/**
 * What visiting the object is worth to `player` now, in gold equivalents
 * (CONTENT_MAP_OBJECTS section 2's scale; 0 when it would give nothing):
 * spent, collected, already flagged or visited objects are 0. With
 * `heroId`, once-per-hero sites count for that hero; without, for any hero
 * of the player that has not used it. The AI plans with this and
 * {@link objectGuardFv}.
 */
export function objectValueFor(
  state: GameState,
  player: number,
  obj: MapObject,
  heroId?: string,
): number {
  if (state.collected.includes(obj.id)) return 0;
  // A sea object without a generated value counts its catalogue value
  // (bead bzc.151); every other object reads data.value as before.
  const seaType = objectTypeOf(obj);
  const base =
    num(obj, "value", 0) ||
    (seaType !== null && isSeaObjectType(seaType)
      ? OBJECT_TYPES[seaType].value
      : 0);
  switch (obj.kind) {
    case "town": {
      const t = state.towns[obj.id];
      return t === undefined || t.owner === player ? 0 : base || 9000;
    }
    case "mine":
      return state.mines[obj.id]?.owner === player ? 0 : base;
    case "pickup":
    case "artifact":
      return base;
    case "monster":
    case "hero-start":
    case "buried":
      return 0;
    default:
      break;
  }
  const t = objectTypeOf(obj);
  if (t === null) return 0;
  const def = OBJECT_TYPES[t];
  const s = siteOf(state, obj.id);
  const heroes = heroesOf(state, player).filter(
    (h) => heroId === undefined || h.id === heroId,
  );
  if (heroes.length === 0) return 0;
  const anyUnused = heroes.some((h) => !used(state, obj, h));
  if (t === "witchs-hut") {
    // A paid rank (bead bzc.126): half its value is what is left after the
    // price, and only while the treasury can pay and a hero can learn.
    const p = findPlayer(state, player);
    if (p === undefined || !canAfford(p.resources, WITCH_HUT_PRICE)) return 0;
    const can = heroes.some(
      (h) =>
        !used(state, obj, h) &&
        witchSkills(obj).some((s) => skillRefusal(h, s) === null),
    );
    return can ? Math.round(base / 2) : 0;
  }
  switch (def.reset) {
    case "flag": {
      if (s.owner !== player) {
        return lodgeOpen(state, obj, player) || obj.kind !== "dwelling"
          ? base
          : base / 2;
      }
      return dwellingStock(state, obj) > 0 ? Math.round(base / 3) : 0;
    }
    case "weekly":
      return s.week === weekOf(state.day)
        ? 0
        : prizeValue(weeklyTake(state, obj));
    case "per-hero":
    case "per-day":
    case "per-week-hero":
    case "per-player":
      // A Sweet Shop's free treat (bead bzc.124) needs room in the pack.
      if (t === "sweet-shop") {
        const stock = sweetShopStock(obj);
        return heroes.some(
          (h) => !used(state, obj, h) && stock.some((a) => canCarry(h, a)),
        )
          ? base
          : 0;
      }
      if (t === "infernal-forge") return forgeValue(state, player, obj, heroes);
      // Sirens' Rock (bead bzc.151): the experience (at the prize scale's
      // rate) less the creatures it costs, for the best hero yet to listen.
      if (t === "sirens-rock") {
        let best = 0;
        for (const h of heroes) {
          if (used(state, obj, h)) continue;
          const gain = prizeValue({ xp: SIRENS_ROCK_XP });
          best = Math.max(best, gain - lossFv(sirensRockLosses(h)));
        }
        return best;
      }
      return anyUnused ? base : 0;
    case "one-time":
      if (s.done === true) return 0;
      if (t === "seer-hut") return prizeValue(prizeOf(obj, "reward"));
      return base;
    case "each-visit": {
      if (
        t === "rally-camp" ||
        t === "wishing-well" ||
        t === "sun-temple" ||
        t === "sugar-fountain" ||
        t === "shrine-of-embers" ||
        t === "buoy" ||
        t === "mermaid-rock"
      ) {
        return heroes.some((h) => !h.buffs.includes(t)) ? base : 0;
      }
      if (t === "school-temple") {
        const b = `school-temple:${str(obj, "school")}`;
        return heroes.some((h) => !h.buffs.includes(b)) ? base : 0;
      }
      if (t === "drill-yard") {
        // A Drill is worth its town price to the player (the yard asks
        // twice that): the best total any one hero could buy now.
        const gold = findPlayer(state, player)?.resources.gold ?? 0;
        let best = 0;
        for (const h of heroes) {
          let v = 0;
          for (const d of drillYardOffers(state, h)) {
            if (drillYardPrice(d) <= gold) v += d.townGold;
          }
          best = Math.max(best, v);
        }
        return best;
      }
      // Waystones carry a hero; travel is not a prize.
      return base;
    }
    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------
// Hover text

function guardLine(state: GameState, obj: MapObject): string | null {
  const ids = watchersAt(state, obj.x, obj.y);
  const parts: string[] = [];
  let fv = 0;
  for (const id of ids) {
    const m = state.monsters[id];
    if (m === undefined) continue;
    const d = getCreature(m.creature);
    parts.push(`${m.count} ${m.count === 1 ? d.name : d.plural}`);
    fv += m.count * d.fightValue;
  }
  const inside: string[] = [];
  if (obj.kind === "bank") {
    for (const g of siteGuard(state, obj)) {
      const d = getCreature(g.creature);
      inside.push(`${g.count} ${g.count === 1 ? d.name : d.plural}`);
      fv += g.count * d.fightValue;
    }
  }
  if (parts.length === 0 && inside.length === 0) return null;
  const where = [
    parts.length > 0 ? `guarded by ${parts.join(", ")}` : "",
    inside.length > 0 ? `inside: ${inside.join(", ")}` : "",
  ]
    .filter((x) => x !== "")
    .join("; ");
  return `${where.charAt(0).toUpperCase()}${where.slice(1)} (strength about ${fv}).`;
}

/** The object's display name, with its variant ("Stat Shrine (Attack)"). */
export function objectName(state: GameState, obj: MapObject): string {
  const t = objectTypeOf(obj);
  if (t === null) return obj.kind;
  const def = OBJECT_TYPES[t];
  const v = (() => {
    switch (t) {
      case "stat-shrine":
        return STAT_NAME[(str(obj, "stat") || "attack") as Stat];
      case "school-temple":
      case "school-shrine": {
        const sp = findMapSpell(str(obj, "spell"));
        return sp !== undefined ? sp.name : str(obj, "school");
      }
      case "aurora-spire":
        return auroraSkill(obj)?.name ?? "";
      case "faction-outpost":
      case "stray-hut":
      case "caretaker-lodge": {
        const c = obj.data["creature"];
        return isCreatureId(c) ? getCreature(c).plural : "";
      }
      case "keymasters-tent":
      case "border-gate":
      case "two-way-waystone":
        return str(obj, "colour");
      default:
        if (obj.kind === "bank" && t !== "keepers-vault")
          return str(obj, "size");
        return "";
    }
  })();
  void state;
  return v === "" ? def.name : `${def.name} (${v})`;
}

/**
 * An object's hover facts (the map card of UI2-08 draws them; bead
 * bzc.59): its name, what it does (with its seeded contents, except a
 * sealed box's), whether the hero (or player) already used it, its reset
 * and its guard line.
 */
export interface SiteDescription {
  readonly name: string;
  readonly what: string;
  /** Whether the hero (or player) already used it; null when it never runs out. */
  readonly visited: { readonly done: boolean; readonly text: string } | null;
  readonly reset: string;
  readonly guard: string | null;
}

/** The structured hover facts of a catalogue object, or null. */
export function describeSite(
  state: GameState,
  player: number,
  obj: MapObject,
  heroId?: string,
): SiteDescription | null {
  const t = objectTypeOf(obj);
  if (t === null) return null;
  const def = OBJECT_TYPES[t];
  const hero =
    heroId !== undefined ? findHero(state, heroId) : heroesOf(state, player)[0];
  const s = siteOf(state, obj.id);
  let what = def.text;
  switch (t) {
    case "school-shrine":
      what = `Teaches ${spellName(str(obj, "spell"))} (tier ${num(obj, "tier", 1)}) as a page if the hero can learn it, otherwise as a scroll.`;
      break;
    case "tutors-hut":
      what = `Teaches ${findSkill(str(obj, "skill"))?.name ?? str(obj, "skill")} at rank 1.`;
      break;
    case "tree-of-knowledge": {
      const price = (obj.data["price"] as ResourceAmounts | undefined) ?? {};
      what = `A level for ${Object.keys(price).length === 0 ? "free" : prizeText(price)}.`;
      break;
    }
    case "academy": {
      const pair = (obj.data["stats"] as Stat[] | undefined) ?? [
        "attack",
        "defense",
      ];
      what = `Pay 2000 gold for +1 ${pair.map((p) => STAT_NAME[p]).join(" or ")}.`;
      break;
    }
    case "loose-artifact":
    case "fallen-adventurer": {
      const a = findArtifact(str(obj, "artifact"));
      if (a !== undefined) {
        const cursed = isCursed(a.id) ? " CURSED." : "";
        what = `${t === "fallen-adventurer" ? "A fallen adventurer's " : ""}${a.name}: ${a.text}${cursed}${t === "fallen-adventurer" ? " Taking it costs -2 Morale until the next battle ends." : ""}`;
      }
      break;
    }
    case "mystery-bag":
      // The artifact stays a secret until a hero opens it (bead bzc.105).
      what = `Holds an unknown artifact (a ${obj.data["grade"] === "wonder" ? "Wonder" : "Trinket"}). Walk up next to it to open it.`;
      break;
    case "loose-scroll":
      what = `A scroll of ${spellName(str(obj, "spell"))}.`;
      break;
    case "tollhouse": {
      const why = hero === undefined ? null : sellReason(hero);
      if (hero !== undefined && why !== null)
        what = def.text.replace(
          "at half value",
          `at ${sellPercent(hero)}% of their value (${why.split(":")[0]})`,
        );
      break;
    }
    case "campfire":
      what = `${num(obj, "gold")} gold and ${num(obj, "amount")} ${str(obj, "resource")}.`;
      break;
    case "scholar":
      what = `The scholar's gift: ${prizeText(prizeOf(obj, "gift"))}.`;
      break;
    case "faction-outpost":
    case "stray-hut":
    case "caretaker-lodge":
    case "walrus-rookery":
    case "pirate-cove":
    case "siren-grotto": {
      const offer =
        hero === undefined
          ? dwellingOffer(state, obj)
          : hireOffer(state, hero, obj);
      if (offer !== null) {
        const why = hero === undefined ? null : hireDiscountReason(hero);
        what = `${def.text} ${dwellingStock(state, obj)} ${getCreature(offer.creature).plural} for ${prizeText(offer.cost)} each${why === null ? "" : ` (${why})`}.`;
      }
      if (t === "caretaker-lodge" && !lodgeOpen(state, obj, player)) {
        const q = questOf(obj);
        if (q !== null) what += ` Errand: ${questText(state, player, q)}.`;
      }
      if (s.owner !== undefined && s.owner !== null) {
        what +=
          s.owner === player ? " Your flag." : " Flagged by another player.";
      }
      break;
    }
    case "seer-hut":
    case "quest-gate": {
      const q = questOf(obj);
      if (q !== null) {
        what = `Quest: ${questText(state, player, q)}.`;
        if (t === "seer-hut")
          what += ` Reward: ${prizeText(prizeOf(obj, "reward"))}.`;
        else what += " Done: your heroes may pass.";
      }
      break;
    }
    case "keepers-vault":
    case "overgrown-greenhouse":
    case "sealed-registry":
    case "stopped-belfry":
    case "quiet-yard":
    case "thunderstruck-pylon-yard":
    case "landfall-wreck":
    case "frost-giants-barrow":
    case "pyramid":
    case "sunken-tomb":
    case "gingerbread-cottage":
    case "brimstone-pit":
    case "drowned-temple":
    case "shipwreck":
    case "coral-grotto":
    case "krakens-deep":
      what =
        t === "keepers-vault"
          ? `${def.text} Each treasure: a Marvel piece, a Wonder and 5000 gold.`
          : `${def.text} Prize: ${prizeText(prizeOf(obj))}.`;
      if (s.done === true) what = "Plundered.";
      break;
    case "aurora-spire": {
      const skill = auroraSkill(obj);
      if (skill !== undefined)
        what = `The hero gains a rank of ${skill.name} (rank 1 if it lacks it and has a free skill slot) and its mana is refilled.`;
      break;
    }
    case "prison":
      what = `${def.text} The prisoner is level ${num(obj, "level", 3)}.`;
      break;
    case "witchs-hut": {
      const names = witchSkills(obj).map((s) => findSkill(s)?.name ?? s);
      if (names.length > 0)
        what = `For ${prizeText(WITCH_HUT_PRICE)} the witch teaches ${names.join(" or ")} (the hero's choice): one more rank if the hero has the skill, rank 1 if it has a free skill slot.`;
      break;
    }
    case "sphinx":
      what =
        str(obj, "gift") === "skill"
          ? `Answer the sphinx's riddle. Right: a rank in the hero's lowest skill that can rise (${SPHINX_XP} experience without one). Wrong: the hero loses the rest of today's movement. Each hero gets one try.`
          : `Answer the sphinx's riddle. Right: ${SPHINX_XP} experience. Wrong: the hero loses the rest of today's movement. Each hero gets one try.`;
      break;
    case "sweet-shop": {
      const stock = sweetShopStock(obj);
      if (stock.length > 0)
        what = `${def.text} On the shelf: ${stock.map((a) => `${itemName(a)} (${itemValue(a)} gold)`).join(", ")}.`;
      break;
    }
    case "infernal-forge": {
      const wonder = forgeWonder(obj);
      const w = wonder === null ? undefined : findArtifact(wonder);
      if (w !== undefined)
        what = `Feed the forge one of the hero's Trinkets (not a cursed one) and pay ${FORGE_COST.gold} gold and ${FORGE_COST.essence} essence: it comes out as ${w.name} (Wonder: ${w.text}). Each hero once.`;
      break;
    }
    case "obelisk":
      what = `${def.text} You have seen ${obelisksVisited(state, player)} of ${obeliskCount(state)}.`;
      break;
    case "border-gate":
      what = gateOpen(state, obj, player)
        ? `Open to you: you hold the ${str(obj, "colour")} key.`
        : `Closed: find the ${str(obj, "colour")} Keymaster's Tent.`;
      break;
    case "windmill":
    case "orchard":
    case "water-wheel":
      what = `${def.text} This week: ${prizeText(weeklyTake(state, obj))}.`;
      break;
    case "sign":
    case "event-tile":
      if (str(obj, "text") !== "") what = str(obj, "text");
      break;
    case "one-way-waystone": {
      const exit = obj.data["exit"];
      if (Array.isArray(exit))
        what = `${def.text} Its exit is ${placeWords(state, player, { x: Number(exit[0]), y: Number(exit[1]), w: 1, h: 1 })}.`;
      break;
    }
    // Sea and coastal objects (bead bzc.151).
    case "shipwright": {
      const dock = shipwrightDock(state, obj);
      what =
        dock === null
          ? `${def.text} It has no dock.`
          : `${def.text} Its dock is to the ${dockWay(obj, dock)}.`;
      if (s.owner !== undefined && s.owner !== null)
        what +=
          s.owner === player ? " Your flag." : " Flagged by another player.";
      break;
    }
    case "lighthouse":
      if (s.owner !== undefined && s.owner !== null)
        what +=
          s.owner === player ? " Your flag." : " Flagged by another player.";
      break;
    case "sirens-rock":
      if (hero !== undefined) {
        const losses = sirensRockLosses(hero);
        what = `Listen to the sirens: +${SIRENS_ROCK_XP} experience; ${
          losses.length === 0
            ? `${hero.name}'s army would lose nothing`
            : `${hero.name} would lose ${lossText(losses)}`
        }. Sailing on costs nothing.`;
      }
      break;
    case "shrine-of-the-tides": {
      const sp = str(obj, "spell");
      if (sp !== "")
        what = `Teaches ${spellName(sp)} as a page if the hero can learn it, otherwise as a scroll. Each hero once.`;
      break;
    }
    case "ferry-landing":
    case "whirlpool": {
      const twin = twinOf(state, obj);
      what = `${def.text}${twin === null ? "" : ` Its twin is ${whereIs(state, player, twin)}.`}`;
      if (t === "whirlpool" && hero !== undefined) {
        const loss = whirlpoolLoss(hero);
        what +=
          loss === null
            ? ` ${hero.name} would lose nothing.`
            : ` ${hero.name} would lose ${lossText([loss])}.`;
      }
      break;
    }
    case "flotsam": {
      const p = prizeOf(obj);
      if (Object.keys(p).length > 0)
        what = `Afloat: ${prizeText(p)}. The first hero next to it takes it.`;
      break;
    }
    case "sea-chest": {
      const a = findArtifact(str(obj, "artifact"));
      what =
        a !== undefined
          ? `A rich chest: ${a.name} (${a.text}) and ${num(obj, "gold", SEA_CHEST.richGold)} gold. Walk or sail up next to it to take it.`
          : `${num(obj, "gold", SEA_CHEST.gold)} gold or ${num(obj, "xp", SEA_CHEST.xp)} experience, your choice. Walk or sail up next to it to take it.`;
      break;
    }
    case "castaway": {
      const stack = castawayStack(obj);
      if (stack !== null) {
        const d = getCreature(stack.creature);
        what = `${stack.count} ${stack.count === 1 ? d.name : d.plural} on a raft: they join the first hero next to them if the army has room; otherwise ${CASTAWAY_XP} experience.`;
      }
      break;
    }
    case "drill-yard":
      if (hero !== undefined) {
        const offers = drillYardOffers(state, hero);
        what = `${def.text} ${
          offers.length === 0
            ? `Nothing for ${hero.name}'s army.`
            : `For ${hero.name}'s army: ${offers.map((d) => `${d.name} (${drillYardPrice(d)} gold)`).join(", ")}.`
        }`;
      }
      break;
    default:
      break;
  }
  let visited: SiteDescription["visited"] = null;
  if (hero !== undefined && def.reset !== "flag" && def.reset !== "permanent") {
    const u = used(state, obj, hero);
    if (def.reset === "per-player") {
      visited = {
        done: u,
        text: u ? "Already visited by your player." : "Not yet visited.",
      };
    } else if (def.reset === "weekly") {
      visited = {
        done: u,
        text: u ? "Already collected this week." : "Not collected this week.",
      };
    } else if (def.reset !== "each-visit" && def.reset !== "one-time") {
      visited = {
        done: u,
        text: u
          ? `Already visited by ${hero.name}.`
          : `${hero.name} has not used it yet.`,
      };
    }
  }
  return {
    name: objectName(state, obj),
    what,
    visited,
    reset: RESET_TEXT[def.reset],
    guard: guardLine(state, obj),
  };
}

/**
 * Hover text for an object ({@link describeSite} as lines): its name, what
 * it does, whether it was used, its reset and its guard's strength.
 */
export function describeObject(
  state: GameState,
  player: number,
  obj: MapObject,
  heroId?: string,
): string[] {
  const d = describeSite(state, player, obj, heroId);
  if (d === null) return [];
  return [
    d.name,
    d.what,
    ...(d.visited === null ? [] : [d.visited.text]),
    d.reset,
    ...(d.guard === null ? [] : [d.guard]),
  ];
}

/** School of a school temple or shrine, for effects. */
export function siteSchool(obj: MapObject): School | null {
  const s = str(obj, "school");
  return s === "" ? null : (s as School);
}

/** The value a placed object was generated with (data.value). */
export function placedValue(obj: MapObject): number {
  return num(obj, "value", 0);
}

/** For tests and tools: the battle spells a shrine of this tier can teach. */
export function shrineSpells(tier: number): string[] {
  return battleSpellsOfTier(tier).map((s) => s.id);
}
