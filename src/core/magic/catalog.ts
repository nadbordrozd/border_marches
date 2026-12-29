/**
 * The adventure spells as data (CONTENT_SPELLS.md section 4) and one index
 * over every spell, battle and adventure, for books, guilds and the UI.
 * Their effects are in adventure.ts.
 */

import type { School } from "../battle/index.ts";
import { BATTLE_SPELLS } from "./spells.ts";

export type AdventureTargetKind =
  /** No choice. */
  | "none"
  /** A neutral stack within MONSTER_SPELL_RANGE cells of the hero. */
  | "nearbyMonster"
  /** An explored cell within 15 cells. */
  | "exploredCell"
  /** An enemy hero, a sealed box or a mystery bag within range. */
  | "sealed"
  /** A number of movement points. */
  | "amount"
  /** A pylon the player has visited. */
  | "pylon"
  /** A moored ship within the spell's reach (Scuttle, NAVAL 7.1). */
  | "ship";

export interface AdventureSpellDef {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly mana: number;
  /** Movement points it costs besides mana ("all" for Tow Line). */
  readonly moveCost?: number | "all";
  readonly target: AdventureTargetKind;
  /** The scaling number, or null. */
  readonly scale: { readonly base: number; readonly per: number } | null;
  /** Scales as base + floor(P / 2) (Ask the Dead). */
  readonly halfPower?: boolean;
  /** v0.2 maps have no site this spell needs: it always refuses. */
  readonly deferred?: string;
  /**
   * A naval spell (NAVAL 7, bead bzc.154): drawn by guilds, shrines and
   * scholars only on a naval map (7.5).
   */
  readonly naval?: boolean;
  /** One short plain sentence with the numbers at Power `p` (bzc.235). */
  text(p: number): string;
  /** The details for the full card, if any (bzc.235). */
  more?(p: number): string;
}

export function adventureScale(s: AdventureSpellDef, p: number): number {
  if (!s.scale) return 0;
  return s.halfPower
    ? s.scale.base + Math.floor(p / 2)
    : s.scale.base + s.scale.per * p;
}

const A = (d: AdventureSpellDef): AdventureSpellDef => d;

export const ADVENTURE_SPELLS: readonly AdventureSpellDef[] = [
  A({
    id: "green-road",
    name: "Green Road",
    school: "bloom",
    tier: 2,
    mana: 7,
    target: "none",
    scale: null,
    text: () => "This hero can walk through forest today.",
    more: () =>
      "Forest costs 200 movement a cell; a hero still in forest when the day ends goes back to its last clear cell.",
  }),
  A({
    id: "second-helping",
    name: "Second Helping",
    school: "bloom",
    tier: 3,
    mana: 10,
    target: "none",
    scale: { base: 100, per: 40 },
    text: (p) =>
      `The dwelling this hero stands on gains creatures worth ${100 + 40 * p} fight value.`,
    more: () =>
      "The dwelling must fly your flag; each dwelling accepts it once a week.",
  }),
  A({
    id: "parley",
    name: "Parley",
    school: "accord",
    tier: 3,
    mana: 10,
    target: "nearbyMonster",
    scale: { base: 300, per: 150 },
    text: (p) =>
      `A neutral stack within 2 cells, of fight value up to ${300 + 150 * p}, lets you pass today.`,
    more: () => "It has no zone of control against you until the day ends.",
  }),
  A({
    id: "read-the-seal",
    name: "Read the Seal",
    school: "accord",
    tier: 1,
    mana: 4,
    target: "sealed",
    scale: { base: 6, per: 1 },
    text: (p) =>
      `Shows what an enemy hero carries, or what is inside a Sealed Box or Mystery Bag, within ${6 + p} cells.`,
    more: () => "For a hero: its spells, scrolls, mana and artifacts.",
  }),
  A({
    id: "borrowed-day",
    name: "Borrowed Day",
    school: "clock",
    tier: 3,
    mana: 10,
    target: "none",
    scale: { base: 300, per: 50 },
    text: (p) =>
      `Gain ${Math.min(1000, 300 + 50 * p)} movement now and start tomorrow with that much less.`,
  }),
  A({
    id: "saved-hour",
    name: "Saved Hour",
    school: "clock",
    tier: 1,
    mana: 4,
    moveCost: 0,
    target: "amount",
    scale: { base: 200, per: 50 },
    text: (p) => `Save up to ${200 + 50 * p} of today's movement for tomorrow.`,
    more: () => "Tomorrow's movement is still capped at 3000.",
  }),
  A({
    id: "ask-the-dead",
    name: "Ask the Dead",
    school: "hush",
    tier: 1,
    mana: 4,
    target: "exploredCell",
    scale: { base: 4, per: 0 },
    halfPower: true,
    text: (p) =>
      `Reveals the map ${4 + Math.floor(p / 2)} cells around an explored cell up to 15 cells away.`,
  }),
  A({
    id: "dowse",
    name: "Dowse",
    school: "hush",
    tier: 2,
    mana: 7,
    target: "none",
    scale: { base: 5, per: 1 },
    text: (p) =>
      `Marks every buried cache and the buried Keystone within ${5 + p} cells.`,
  }),
  A({
    id: "tow-line",
    name: "Tow Line",
    school: "storm",
    tier: 4,
    mana: 14,
    moveCost: "all",
    target: "pylon",
    scale: null,
    text: () => "Travel from a pylon to any pylon you have visited.",
    more: () => "It uses all remaining movement, at least 300.",
  }),
  A({
    id: "opening-salvo",
    name: "Opening Salvo",
    school: "storm",
    tier: 2,
    mana: 7,
    moveCost: 100,
    target: "nearbyMonster",
    scale: { base: 30, per: 15 },
    text: (p) =>
      `Deals ${30 + 15 * p} damage to a neutral stack within 2 cells before you fight it.`,
    more: () => "It costs 100 movement, and the damage gives no experience.",
  }),
  // ------------------------------------------- naval (NAVAL 7.1, bzc.154)
  A({
    id: "call-the-boat",
    name: "Call the Boat",
    school: "accord",
    tier: 2,
    mana: 7,
    target: "none",
    scale: { base: 10, per: 5 },
    naval: true,
    text: (p) =>
      `Calls your nearest empty ship within ${10 + 5 * p} cells to the shore beside this hero.`,
    more: () =>
      "The hero must stand ashore by the sea. With no ship in reach a new one is built there for 1000 gold and 10 wood.",
  }),
  A({
    id: "scuttle",
    name: "Scuttle",
    school: "hush",
    tier: 2,
    mana: 7,
    target: "ship",
    scale: { base: 6, per: 1 },
    naval: true,
    text: (p) => `Sinks an empty ship within ${6 + p} cells of this hero.`,
    more: () => "Anyone's ship.",
  }),
  A({
    id: "lily-road",
    name: "Lily Road",
    school: "bloom",
    tier: 3,
    mana: 10,
    target: "none",
    scale: null,
    naval: true,
    text: () => "This hero can cross shallow water today.",
    more: () =>
      "Lily pads cost 200 movement a cell; the hero cannot stop on water or cross it next to a sea guard.",
  }),
  A({
    id: "fair-wind",
    name: "Fair Wind",
    school: "storm",
    tier: 1,
    mana: 4,
    target: "none",
    scale: { base: 200, per: 50 },
    naval: true,
    text: (p) =>
      `This hero's ship gains ${Math.min(700, 200 + 50 * p)} movement now.`,
    more: () => "Only while the hero is afloat.",
  }),
];

const ADV = new Map(ADVENTURE_SPELLS.map((s) => [s.id, s]));

export function adventureSpell(id: string): AdventureSpellDef {
  const s = ADV.get(id);
  if (!s) throw new Error(`unknown adventure spell ${id}`);
  return s;
}

export function isAdventureSpell(id: string): boolean {
  return ADV.has(id);
}

/** What books, guilds and the UI need to know about any spell. */
export interface SpellInfo {
  readonly id: string;
  readonly name: string;
  readonly school: School;
  readonly tier: number;
  readonly mana: number;
  readonly kind: "battle" | "adventure";
  readonly tool: boolean;
  /** Drawn by guilds and shrines. */
  readonly pool: boolean;
  /** The faction whose own spell it is (MAGIC_V3.md); null: shared. */
  readonly faction: string | null;
  /** Drawn only on naval maps (NAVAL 7.5, bead bzc.154). */
  readonly naval: boolean;
  text(p: number): string;
  /** The details line of the full card, or "" (bead bzc.235). */
  more(p: number): string;
}

const INFO = new Map<string, SpellInfo>([
  ...BATTLE_SPELLS.map((s): [string, SpellInfo] => [
    s.id,
    {
      id: s.id,
      name: s.name,
      school: s.school,
      tier: s.tier,
      mana: s.mana,
      kind: "battle",
      tool: s.tool === true,
      pool: s.pool !== false,
      faction: s.faction ?? null,
      naval: s.naval === true,
      text: (p) => s.text(p),
      more: (p) => s.more?.(p) ?? "",
    },
  ]),
  ...ADVENTURE_SPELLS.map((s): [string, SpellInfo] => [
    s.id,
    {
      id: s.id,
      name: s.name,
      school: s.school,
      tier: s.tier,
      mana: s.mana,
      kind: "adventure",
      tool: false,
      pool: true,
      faction: null,
      naval: s.naval === true,
      text: (p) => s.text(p),
      more: (p) => s.more?.(p) ?? "",
    },
  ]),
]);

export function spellInfo(id: string): SpellInfo {
  const s = INFO.get(id);
  if (!s) throw new Error(`unknown spell ${id}`);
  return s;
}

export function isSpell(id: string): boolean {
  return INFO.has(id);
}

/** Every spell, battle then adventure. */
export function allSpells(): SpellInfo[] {
  return [...INFO.values()];
}

/** Scroll value in gold by tier (CONTENT_SPELLS 1). */
export const SCROLL_VALUE: readonly number[] = [0, 300, 600, 1000, 1500, 2500];
