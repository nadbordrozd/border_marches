/**
 * Artifacts and consumables (CONTENT_ARTIFACTS.md, RULES_V2 section 4):
 * all 80 catalogue kinds (30 Trinkets, 20 Wonders, 6 cursed Wonders, 12
 * Marvel pieces, 12 consumables) and the 4 assembled Marvels, the two
 * faction Wonders, the six Wonders of the map (bead bzc.307), and the
 * naval layer's eight sea artifacts (NAVAL.md 7.4, `naval: true`: drawn
 * only on naval maps).
 *
 * A Wonder's or piece's text is one plain sentence with its numbers and no
 * condition name, and it does something strong found alone (bzc.307).
 *
 * Ids are the catalogue names in kebab case (src/assets/icons.ts
 * `contentId`), and each row carries its gold value: map placement and
 * guards (CONTENT_MAP_OBJECTS) read both.
 *
 * A worn artifact's `effects` apply to its hero (src/data/effects.ts
 * kinds): stat modifiers (form 1), battle-start rules (form 2), reactions
 * and rule switches (forms 3 and 5, as `switch` ids the grammar reads),
 * rules of every battle round and of a battle won. An
 * item act (form 4) names a battle act of kind "item" registered in
 * src/core/battle/hero-effects.ts. Consumables have no slot and a `use`.
 *
 * To add a row: copy a row of the same grade and form. A Marvel lists its
 * three pieces; each piece names its Marvel.
 */
import type {
  BattleStartRule,
  HeroEffect,
  PrimaryStat,
  RuleSwitchId,
  School,
  StackSelector,
} from "./effects.ts";

/** The slot kinds (RULES_V2 4.1). "pocket" is anything not worn on the body. */
export type SlotKind =
  | "head"
  | "neck"
  | "torso"
  | "cloak"
  | "weapon"
  | "shield"
  | "ring"
  | "feet"
  | "pocket";

/** The eleven worn slots, in slot order (paper doll and 4.4 "slot order"). */
export const WORN_SLOTS: readonly SlotKind[] = [
  "head",
  "neck",
  "torso",
  "cloak",
  "weapon",
  "shield",
  "ring",
  "ring",
  "feet",
  "pocket",
  "pocket",
];

export const SLOT_NAMES: Readonly<Record<SlotKind, string>> = {
  head: "Head",
  neck: "Neck",
  torso: "Torso",
  cloak: "Cloak",
  weapon: "Weapon",
  shield: "Shield",
  ring: "Ring",
  feet: "Feet",
  pocket: "Pocket",
};

export const BACKPACK_SIZE = 12;
export const SCROLL_CASE_SIZE = 8;
/** Consumables of one kind share a backpack slot, three at most. */
export const CONSUMABLES_PER_SLOT = 3;

export type Grade = "trinket" | "wonder" | "marvel";

/** Grade values (RULES_V2 4.2): guards, trade and the AI. */
export const GRADE_VALUES: Readonly<Record<Grade, number>> = {
  trinket: 2000,
  wonder: 5000,
  marvel: 20000,
};
export const PIECE_VALUE = 6000;

/** Lifting a curse (RULES_V2 4.3): at a site, or in a guild-3 town. */
export const CURSE_LIFT_SITE_COST = { gold: 1000, essence: 2 } as const;
export const CURSE_LIFT_TOWN_COST = { gold: 2000 } as const;

export interface WornArtifactDef {
  id: string;
  name: string;
  kind: "worn";
  slot: SlotKind;
  /** A Marvel piece is a Wonder by grade (4.5). */
  grade: Grade;
  value: number;
  /** The rule as shown (bonus first, then any drawback). */
  text: string;
  effects: readonly HeroEffect[];
  /** Cursed: once worn, stuck until lifted (4.3). */
  cursed?: boolean;
  /** Item act ids (form 4), once per battle each. */
  itemActs?: readonly string[];
  /** A Marvel's three pieces. */
  pieces?: readonly [string, string, string];
  /** A piece's Marvel. */
  pieceOf?: string;
  /**
   * A sea artifact (NAVAL 7.4, bead bzc.154): drawn into loot only on a
   * naval map (7.5); every other map's loot never sees it.
   */
  naval?: boolean;
}

/** What using a consumable does (CONTENT_ARTIFACTS 6.1, adopted). */
export type ConsumableUse =
  /** Recorded on the hero; its effects apply in the next battle only. */
  | { kind: "next-battle"; effects: readonly HeroEffect[] }
  /** Mana now, which may go above the maximum once. */
  | { kind: "mana"; amount: number }
  /** Movement points today. */
  | { kind: "movement"; amount: number }
  /** Reveal a disc around the hero. */
  | { kind: "reveal"; radius: number }
  /** The next skill offer or feat draft is redrawn once. */
  | { kind: "redraw" }
  /** Marks the nearest buried cache for the player (Dog-Eared Map). */
  | { kind: "mark-cache" }
  /**
   * An adjacent neutral stack of FV at most `maxFightValue` has no zone of
   * control against the player's heroes until the day ends (Letter of Safe
   * Conduct).
   */
  | { kind: "safe-conduct"; maxFightValue: number }
  /** Dig now for `movement` points (Collapsible Shovel). */
  | { kind: "dig"; movement: number };

export interface ConsumableDef {
  id: string;
  name: string;
  kind: "consumable";
  /** Potion, paper or tool (flavour). */
  form: "potion" | "paper" | "tool";
  value: number;
  text: string;
  use: ConsumableUse;
}

/**
 * A relic: carried in the backpack, no slot and no effect, never sold or
 * destroyed (the Keystone of CONTENT_MAP_OBJECTS section 4).
 */
export interface RelicDef {
  id: string;
  name: string;
  kind: "relic";
  value: number;
  text: string;
}

export type ArtifactDef = WornArtifactDef | ConsumableDef | RelicDef;

/** The Keystone: dug up on the map, built into a Keystone Hall. */
export const KEYSTONE: RelicDef = {
  id: "keystone",
  name: "The Keystone",
  kind: "relic",
  value: 30000,
  text: "Carried, not worn. Bring it to one of your towns to build the Keystone Hall.",
};

/** A Trinket: stat modifiers only (CONTENT_ARTIFACTS 2). */
function trinket(
  id: string,
  name: string,
  slot: SlotKind,
  value: number,
  text: string,
  effects: HeroEffect[],
  extra: Partial<WornArtifactDef> = {},
): WornArtifactDef {
  return {
    id,
    name,
    kind: "worn",
    slot,
    grade: "trinket",
    value,
    text,
    effects,
    ...extra,
  };
}

/** A Wonder (CONTENT_ARTIFACTS 3, 4) or a Marvel piece (5). */
function wonder(
  id: string,
  name: string,
  slot: SlotKind,
  value: number,
  text: string,
  effects: HeroEffect[],
  extra: Partial<WornArtifactDef> = {},
): WornArtifactDef {
  return {
    id,
    name,
    kind: "worn",
    slot,
    grade: "wonder",
    value,
    text,
    effects,
    ...extra,
  };
}

/** A battle-start rule (form 2) of a Wonder, tier 3 unless given. */
function start(
  side: "own" | "enemy",
  selector: StackSelector,
  condition: string,
  clock: number | null,
  more: Partial<BattleStartRule> = {},
): HeroEffect {
  return {
    kind: "battle-start",
    rule: { side, selector, condition, clock, ...more },
  };
}

const sw = (id: RuleSwitchId): HeroEffect => ({ kind: "switch", id });
const stat = (s: PrimaryStat, amount: number): HeroEffect => ({
  kind: "stat",
  stat: s,
  amount,
});
const schoolPower = (school: School): HeroEffect => ({
  kind: "school-power",
  school,
  amount: 2,
});

/** A consumable (CONTENT_ARTIFACTS 6). */
function consumable(
  id: string,
  name: string,
  form: ConsumableDef["form"],
  value: number,
  text: string,
  use: ConsumableUse,
): ConsumableDef {
  return { id, name, kind: "consumable", form, value, text, use };
}

const ROWS: ArtifactDef[] = [
  // ------------------------------------------------ Trinkets (30)
  trinket("tin-sabre", "Tin Sabre", "weapon", 1000, "+1 Attack.", [
    stat("attack", 1),
  ]),
  trinket("parade-sword", "Parade Sword", "weapon", 2000, "+2 Attack.", [
    stat("attack", 2),
  ]),
  trinket(
    "ringmasters-whip",
    "Ringmaster's Whip",
    "weapon",
    3000,
    "+3 Attack.",
    [stat("attack", 3)],
  ),
  trinket("pot-lid", "Pot Lid", "shield", 1000, "+1 Defense.", [
    stat("defense", 1),
  ]),
  trinket("tollgate-door", "Tollgate Door", "shield", 2000, "+2 Defense.", [
    stat("defense", 2),
  ]),
  trinket("manhole-cover", "Manhole Cover", "shield", 3000, "+3 Defense.", [
    stat("defense", 3),
  ]),
  trinket("reading-glasses", "Reading Glasses", "head", 2000, "+2 Lore.", [
    stat("lore", 2),
  ]),
  trinket("thinking-cap", "Thinking Cap", "head", 2000, "+2 Power.", [
    stat("power", 2),
  ]),
  trinket(
    "second-best-breastplate",
    "Second-Best Breastplate",
    "torso",
    3000,
    "+1 Attack and +2 Defense.",
    [stat("attack", 1), stat("defense", 2)],
  ),
  trinket(
    "star-chart-robe",
    "Star-Chart Robe",
    "torso",
    3000,
    "+2 Power and +1 Lore.",
    [stat("power", 2), stat("lore", 1)],
  ),
  trinket(
    "sprig-pendant",
    "Sprig Pendant",
    "neck",
    2000,
    "Your Bloom pages are cast at +2 Power.",
    [schoolPower("bloom")],
  ),
  trinket(
    "sealing-wax-locket",
    "Sealing-Wax Locket",
    "neck",
    2000,
    "Your Accord pages are cast at +2 Power.",
    [schoolPower("accord")],
  ),
  trinket(
    "fob-chain",
    "Fob Chain",
    "neck",
    2000,
    "Your Clock pages are cast at +2 Power.",
    [schoolPower("clock")],
  ),
  trinket(
    "mourning-brooch",
    "Mourning Brooch",
    "neck",
    2000,
    "Your Hush pages are cast at +2 Power.",
    [schoolPower("hush")],
  ),
  trinket(
    "lightning-glass-bead",
    "Lightning-Glass Bead",
    "neck",
    2000,
    "Your Storm pages are cast at +2 Power.",
    [schoolPower("storm")],
  ),
  trinket(
    "four-leaf-buttonhole",
    "Four-Leaf Buttonhole",
    "neck",
    2000,
    "+1 Luck.",
    [{ kind: "luck", amount: 1 }],
  ),
  trinket("regimental-sash", "Regimental Sash", "cloak", 2000, "+1 Morale.", [
    { kind: "morale", amount: 1 },
  ]),
  trinket(
    "clerks-cape",
    "Clerk's Cape",
    "cloak",
    2000,
    "Your pages cost 10% less mana.",
    [{ kind: "mana-cost-percent", percent: -10 }],
  ),
  trinket(
    "oilskin-of-deep-pockets",
    "Oilskin of Deep Pockets",
    "cloak",
    2000,
    "The hero's maximum mana is 15% higher.",
    [{ kind: "max-mana-percent", percent: 15 }],
  ),
  trinket(
    "knuckle-dusters",
    "Knuckle-Dusters",
    "ring",
    2000,
    "+1 Attack and +1 Defense.",
    [stat("attack", 1), stat("defense", 1)],
  ),
  trinket(
    "signet-of-the-minor-office",
    "Signet of the Minor Office",
    "ring",
    2000,
    "+1 Power and +1 Lore.",
    [stat("power", 1), stat("lore", 1)],
  ),
  trinket(
    "moneylenders-ring",
    "Moneylender's Ring",
    "ring",
    2000,
    "+125 gold each day while the hero is on the map.",
    [{ kind: "income", resources: { gold: 125 } }],
  ),
  trinket(
    "seven-furlong-boots",
    "Seven-Furlong Boots",
    "feet",
    2500,
    "The hero has 10% more movement points each day.",
    [{ kind: "movement-percent", percent: 10 }],
  ),
  trinket(
    "sensible-shoes",
    "Sensible Shoes",
    "feet",
    2000,
    "The hero has 200 more movement points each day.",
    [{ kind: "movement-flat", amount: 200 }],
  ),
  trinket(
    "galoshes",
    "Galoshes",
    "feet",
    1500,
    "Wasteland costs the hero only 100 movement points a step, like grass.",
    [{ kind: "terrain-cost", reduce: 1000, terrain: "wasteland" }],
  ),
  trinket("lucky-penny", "Lucky Penny", "pocket", 2000, "+1 Luck.", [
    { kind: "luck", amount: 1 },
  ]),
  trinket("brass-bugle", "Brass Bugle", "pocket", 2000, "+1 Morale.", [
    { kind: "morale", amount: 1 },
  ]),
  trinket(
    "spyglass",
    "Spyglass",
    "pocket",
    1500,
    "The hero sees 1 cell farther.",
    [{ kind: "sight", amount: 1 }],
  ),
  trinket(
    "thermos-of-strong-tea",
    "Thermos of Strong Tea",
    "pocket",
    1500,
    "The hero gets 2 more mana back each day.",
    [{ kind: "mana-regen", amount: 2 }],
  ),
  trinket(
    "scholars-bookmark",
    "Scholar's Bookmark",
    "pocket",
    1500,
    "The hero earns 10% more experience.",
    [{ kind: "xp-percent", percent: 10 }],
  ),

  // ------------------------------------------------ Wonders (20)
  wonder(
    "winters-pocket-watch",
    "Winter's Pocket Watch",
    "pocket",
    6000,
    "The fastest enemy stack misses its turn in the first round of every battle.",
    [{ kind: "fastest-enemy-late" }],
  ),
  wonder(
    "sextons-spade",
    "Sexton's Spade",
    "weapon",
    5000,
    "After a battle you win, Skeletons worth a tenth of the health of everything that died on both sides join your army.",
    [{ kind: "raise-skeletons", percent: 10 }],
  ),
  wonder(
    "the-bellhops-cap",
    "The Bellhop's Cap",
    "head",
    6000,
    "Once a battle, move one of your stacks to any free hex.",
    [],
    { itemActs: ["the-bellhops-cap"] },
  ),
  wonder(
    "tinderbox",
    "Tinderbox",
    "pocket",
    5000,
    "Once a battle, your hero may cast a second spell in the same round.",
    [sw("second-cast-once")],
  ),
  wonder(
    "watering-can",
    "Watering Can",
    "pocket",
    4000,
    "At the start of every battle round your most wounded stack heals 25 HP, and 5 more per hero level, bringing back its dead.",
    [{ kind: "round-start", rule: { act: "heal", amount: 25, perLevel: 5 } }],
  ),
  wonder(
    "gardeners-apron",
    "Gardener's Apron",
    "torso",
    4000,
    "After a battle you win, a quarter of the creatures you lost come back.",
    [{ kind: "losses-return", percent: 25 }],
  ),
  wonder(
    "thornmail-vest",
    "Thornmail Vest",
    "torso",
    5000,
    "An enemy that hits any of your stacks in melee takes 10 damage, and 5 more per hero level.",
    [start("own", "all", "thorned", null, { size: 10, perLevel: 5 })],
  ),
  wonder(
    "hedge-clipper-shears",
    "Hedge-Clipper Shears",
    "weapon",
    4000,
    "Every enemy stack moves 1 hex less in battle.",
    [{ kind: "stack-stats", speed: -1, side: "enemy" }],
  ),
  wonder(
    "cider-flask",
    "Cider Flask",
    "pocket",
    4000,
    "Once a battle, one of your stacks heals 150 HP, bringing back its dead.",
    [],
    { itemActs: ["cider-flask"] },
  ),
  wonder(
    "notarys-seal",
    "Notary's Seal",
    "ring",
    5000,
    "Your strongest stack takes half damage from attacks in the first 2 rounds of every battle.",
    [
      {
        kind: "strike-percent",
        strike: "all",
        direction: "taken",
        percent: -50,
        strongest: true,
        rounds: 2,
      },
    ],
  ),
  wonder(
    "umbrella-of-state",
    "Umbrella of State",
    "shield",
    5000,
    "All your stacks take 30% less damage from spells, all battle.",
    [start("own", "all", "warded", null, { size: 30 })],
  ),
  wonder(
    "lightning-rod",
    "Lightning Rod",
    "weapon",
    5000,
    "At the start of every battle round lightning deals 20 damage, and 5 more per hero level, to the strongest enemy stack.",
    [{ kind: "round-start", rule: { act: "strike", amount: 20, perLevel: 5 } }],
  ),
  wonder(
    "pressed-olive-branch",
    "Pressed Olive Branch",
    "neck",
    4000,
    "The strongest enemy stack deals 30% less damage, all battle.",
    [start("enemy", "strongest", "mollified", null, { size: 30 })],
  ),
  wonder(
    "drum-majors-baton",
    "Drum Major's Baton",
    "weapon",
    4000,
    "All your stacks move 1 hex further in battle.",
    [{ kind: "stack-stats", speed: 1 }],
  ),
  wonder(
    "metronome-spurs",
    "Metronome Spurs",
    "feet",
    4000,
    "All your stacks act before the enemy in the first round of every battle.",
    [start("own", "all", "hastened", 1)],
  ),
  wonder(
    "bailiffs-greatcoat",
    "Bailiff's Greatcoat",
    "cloak",
    5000,
    "After every battle you win you collect 500 gold, and 100 more per hero level.",
    [{ kind: "battle-gold", amount: 500, perLevel: 100 }],
  ),
  wonder(
    "felt-slippers-of-the-night-shift",
    "Felt Slippers of the Night Shift",
    "feet",
    4000,
    "The strongest enemy shooter cannot shoot in the first 2 rounds of every battle.",
    [start("enemy", "strongest-shooter", "hushed", 2)],
  ),
  wonder(
    "bloodstone-ring",
    "Bloodstone Ring",
    "ring",
    5000,
    "Your strongest stack heals a quarter of the damage it deals, bringing back its dead.",
    [{ kind: "strongest-drains", percent: 25 }],
  ),
  wonder(
    "leaky-bucket",
    "Leaky Bucket",
    "head",
    4000,
    "Your damage spells deal 30% more damage.",
    [sw("spell-damage-30")],
  ),
  wonder(
    "whetstone-pendant",
    "Whetstone Pendant",
    "neck",
    6000,
    "Your strongest stack deals 25% more damage.",
    [
      {
        kind: "strike-percent",
        strike: "all",
        direction: "dealt",
        percent: 25,
        strongest: true,
      },
    ],
  ),
  // FACTION_CANDY 5.2: a maker of Stuck outside the Candy Kingdom.
  wonder(
    "flypaper-ribbon",
    "Flypaper Ribbon",
    "pocket",
    4000,
    "An enemy that attacks one of your stacks, from near or far, cannot walk until the end of the next round.",
    [sw("flypaper-ribbon")],
  ),
  // FACTION_DWARVES 5.2 (it made Steam until bead bzc.307).
  wonder(
    "pocket-boiler",
    "Pocket Boiler",
    "pocket",
    4000,
    "Your stacks that Defend take half damage from attacks until their next turn.",
    [
      {
        kind: "strike-percent",
        strike: "all",
        direction: "taken",
        percent: -50,
        defending: true,
      },
    ],
  ),

  // ------------------------------------------------ Wonders of the map (6)
  // Bead bzc.307: what they do shows on the adventure map.
  wonder(
    "the-town-bell",
    "The Town Bell",
    "pocket",
    5000,
    "Once a day, ring it to bring this hero to your nearest town; it takes all the movement the hero has left.",
    [{ kind: "town-bell" }],
  ),
  wonder(
    "money-tree-in-a-pot",
    "Money Tree in a Pot",
    "pocket",
    8000,
    "+500 gold each day while the hero is on the map.",
    [{ kind: "income", resources: { gold: 500 } }],
  ),
  wonder(
    "quartermasters-wagon-wheel",
    "Quartermaster's Wagon Wheel",
    "shield",
    5000,
    "+1 wood and +1 ore each day, and +1 essence every second day, while the hero is on the map.",
    [
      { kind: "income", resources: { wood: 1, ore: 1 } },
      { kind: "income", resources: { essence: 1 }, everyDays: 2 },
    ],
  ),
  wonder(
    "bottomless-teapot",
    "Bottomless Teapot",
    "pocket",
    5000,
    "This hero starts every day with full mana.",
    [{ kind: "full-mana" }],
  ),
  wonder(
    "recruiting-poster",
    "Recruiting Poster",
    "cloak",
    5000,
    "Each new week, every dwelling in your towns grows 10% more creatures, at least 1 more.",
    [{ kind: "growth-percent", percent: 10 }],
  ),
  wonder(
    "opera-glasses",
    "Opera Glasses",
    "head",
    5000,
    "This hero sees 5 cells farther, and sees the stats, mana and artifacts of every enemy hero in its sight.",
    [{ kind: "sight", amount: 5 }, { kind: "reads-heroes" }],
  ),

  // --------------------------------------------------------- Tomes (6)
  // Bead bzc.307: one a faction, lending its own spells (MAGIC_V3.md).
  wonder(
    "the-royal-hymnal",
    "The Royal Hymnal",
    "pocket",
    5000,
    "This hero can cast the Realm's own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "humans", maxTier: 3 }],
  ),
  wonder(
    "the-book-of-the-dead-tired",
    "The Book of the Dead Tired",
    "pocket",
    5000,
    "This hero can cast the Restless' own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "undead", maxTier: 3 }],
  ),
  wonder(
    "loud-noises-volume-one",
    "Loud Noises, Volume One",
    "pocket",
    5000,
    "This hero can cast the Goblin Horde's own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "goblins", maxTier: 3 }],
  ),
  wonder(
    "grandmothers-cookbook",
    "Grandmother's Cookbook",
    "pocket",
    5000,
    "This hero can cast the Candy Kingdom's own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "candy", maxTier: 3 }],
  ),
  wonder(
    "the-owners-manual",
    "The Owner's Manual",
    "pocket",
    5000,
    "This hero can cast the Deepforge's own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "dwarves", maxTier: 3 }],
  ),
  wonder(
    "cave-paintings-portable-edition",
    "Cave Paintings, Portable Edition",
    "pocket",
    5000,
    "This hero can cast the Lost World's own spells of levels 1 to 3, whatever its own faction.",
    [{ kind: "knows-faction-spells", faction: "lost-world", maxTier: 3 }],
  ),

  // ------------------------------------------------ Cursed Wonders (6)
  wonder(
    "the-albatross",
    "The Albatross",
    "neck",
    4000,
    "+4 Attack and +4 Defense. Drawback: your strongest stack takes 30% more damage from attacks and cannot strike back.",
    [
      stat("attack", 4),
      stat("defense", 4),
      start("own", "strongest", "jinxed", null, { size: 30 }),
    ],
    { cursed: true },
  ),
  wonder(
    "coat-of-embers",
    "Coat of Embers",
    "cloak",
    4000,
    "All your stacks have +4 Attack in the first 3 rounds of every battle. Drawback: each of them takes 8 damage a round in those rounds.",
    [
      start("own", "all", "fired-up", 3, { size: 4 }),
      start("own", "all", "burning", 3, { size: 8 }),
    ],
    { cursed: true },
  ),
  wonder(
    "iou-pad",
    "IOU Pad",
    "pocket",
    4000,
    "+3 Power. Drawback: your strongest stack takes 80 damage at the end of round 3 of every battle.",
    [stat("power", 3), start("own", "strongest", "reckoning", 3, { size: 80 })],
    { cursed: true },
  ),
  wonder(
    "sleeping-cap-of-the-night-watch",
    "Sleeping Cap of the Night Watch",
    "head",
    4000,
    "+4 Lore and 2 more mana back each day. Drawback: your fastest stack sleeps through the first 2 rounds of every battle, unless something damages it.",
    [
      stat("lore", 4),
      { kind: "mana-regen", amount: 2 },
      start("own", "fastest", "asleep", 2, { gate: false }),
    ],
    { cursed: true },
  ),
  wonder(
    "ball-and-chain",
    "Ball and Chain",
    "feet",
    4000,
    "+5 Defense. Drawback: all your stacks act after the enemy and cannot wait in the first 2 rounds of every battle.",
    [stat("defense", 5), start("own", "all", "delayed", 2)],
    { cursed: true },
  ),
  wonder(
    "the-thirteenth-chime",
    "The Thirteenth Chime",
    "ring",
    4000,
    "+3 Power and +3 Lore. Drawback: your 2 strongest stacks act last and cannot wait in the first 3 rounds of every battle.",
    [
      stat("power", 3),
      stat("lore", 3),
      start("own", "strongest", "shaken", 3, { count: 2 }),
    ],
    { cursed: true },
  ),

  // ------------------------------------------------ Marvels (4) and pieces (12)
  marvel(
    "the-second-left-glove",
    "The Second Left Glove",
    "ring",
    "+4 Power and +4 Lore, and your hero may cast two spells every round if they are of different schools.",
    [stat("power", 4), stat("lore", 4), sw("second-cast-other-school")],
    ["the-gloves-thumb", "the-gloves-lining", "the-odd-cufflink"],
  ),
  piece(
    "the-gloves-thumb",
    "The Glove's Thumb",
    "ring",
    "the-second-left-glove",
    "In round 1 of every battle your hero may cast two spells.",
    [sw("second-cast-round-1")],
  ),
  piece(
    "the-gloves-lining",
    "The Glove's Lining",
    "cloak",
    "the-second-left-glove",
    "Your spells cost 25% less mana.",
    [{ kind: "mana-cost-percent", percent: -25 }],
  ),
  piece(
    "the-odd-cufflink",
    "The Odd Cufflink",
    "ring",
    "the-second-left-glove",
    "Whenever your hero casts a spell, your strongest stack gets +3 Attack for 2 rounds.",
    [sw("cast-fires-up")],
  ),
  marvel(
    "the-hourglass-with-no-bottom",
    "The Hourglass with No Bottom",
    "pocket",
    "All your stacks move 2 hexes further and act before the enemy all battle, and no effect on your stacks, good or bad, wears off, except those that stop a stack from acting.",
    [
      { kind: "stack-stats", speed: 2 },
      start("own", "all", "hastened", null),
      sw("own-clocks-frozen"),
    ],
    ["the-upper-bulb", "the-lower-bulb", "a-pinch-of-sand"],
    { cursed: true },
  ),
  piece(
    "the-upper-bulb",
    "The Upper Bulb",
    "pocket",
    "the-hourglass-with-no-bottom",
    "Harmful effects on your stacks end 1 round sooner.",
    [sw("banes-1-shorter")],
  ),
  piece(
    "the-lower-bulb",
    "The Lower Bulb",
    "neck",
    "the-hourglass-with-no-bottom",
    "Helpful effects on your stacks last 1 round longer.",
    [sw("boons-1-longer")],
  ),
  piece(
    "a-pinch-of-sand",
    "A Pinch of Sand",
    "pocket",
    "the-hourglass-with-no-bottom",
    "Once a battle, one of your stacks takes an extra turn.",
    [],
    { itemActs: ["a-pinch-of-sand"] },
  ),
  marvel(
    "treaty-ink",
    "Treaty Ink",
    "pocket",
    "+3 Power and +3 Lore, and all battle the damage done to your strongest stack hits the strongest enemy stack instead; when either dies, the nearest stack takes its place.",
    [
      stat("power", 3),
      stat("lore", 3),
      start("own", "strongest", "scapegoat", null, {
        linkTo: { side: "enemy", selector: "strongest" },
      }),
      sw("link-passes"),
    ],
    ["the-quill", "the-blotter", "the-unsigned-treaty"],
  ),
  piece(
    "the-quill",
    "The Quill",
    "weapon",
    "treaty-ink",
    "+2 Power and +2 Lore.",
    [stat("power", 2), stat("lore", 2)],
  ),
  piece(
    "the-blotter",
    "The Blotter",
    "shield",
    "treaty-ink",
    "Your strongest stack takes 25% less damage from attacks, all battle.",
    [
      {
        kind: "strike-percent",
        strike: "all",
        direction: "taken",
        percent: -25,
        strongest: true,
      },
    ],
  ),
  piece(
    "the-unsigned-treaty",
    "The Unsigned Treaty",
    "torso",
    "treaty-ink",
    "In the first round of every battle, damage to your strongest stack hits the strongest enemy stack instead.",
    [
      start("own", "strongest", "scapegoat", 1, {
        linkTo: { side: "enemy", selector: "strongest" },
      }),
    ],
  ),
  marvel(
    "the-unspent-page",
    "The Unspent Page",
    "neck",
    "+5 Power and +5 Lore, and one spell you pick when you put this on can be cast again and again in a battle.",
    [stat("power", 5), stat("lore", 5), sw("unspent-page")],
    ["the-torn-corner", "bookbinders-thread", "the-missing-page"],
  ),
  piece(
    "the-torn-corner",
    "The Torn Corner",
    "pocket",
    "the-unspent-page",
    "Each of your level 1 spells can be cast twice a battle.",
    [sw("tier1-twice")],
  ),
  piece(
    "bookbinders-thread",
    "Bookbinder's Thread",
    "ring",
    "the-unspent-page",
    "The first scroll you cast each battle is not used up.",
    [sw("first-scroll-kept")],
  ),
  piece(
    "the-missing-page",
    "The Missing Page",
    "head",
    "the-unspent-page",
    "+4 Power, but your hero cannot cast its highest-level spell in battle.",
    [stat("power", 4), { kind: "missing-page" }],
  ),

  // ------------------------------------------------ Consumables (12)
  consumable(
    "bottled-cheer",
    "Bottled Cheer",
    "potion",
    400,
    "+1 Morale until the end of the hero's next battle.",
    { kind: "next-battle", effects: [{ kind: "morale", amount: 1 }] },
  ),
  consumable(
    "jar-of-fair-chances",
    "Jar of Fair Chances",
    "potion",
    400,
    "+1 Luck until the end of the hero's next battle.",
    { kind: "next-battle", effects: [{ kind: "luck", amount: 1 }] },
  ),
  consumable(
    "blue-tonic",
    "Blue Tonic",
    "potion",
    500,
    "The hero gains 20 mana, even above its maximum.",
    { kind: "mana", amount: 20 },
  ),
  consumable(
    "road-cordial",
    "Road Cordial",
    "potion",
    500,
    "+400 movement points today.",
    { kind: "movement", amount: 400 },
  ),
  consumable(
    "fire-eaters-draught",
    "Fire-Eater's Draught",
    "potion",
    600,
    "In the hero's next battle, its strongest stack starts Fired Up 4 for 3 rounds.",
    {
      kind: "next-battle",
      effects: [start("own", "strongest", "fired-up", 3, { size: 4 })],
    },
  ),
  consumable(
    "witch-hazel",
    "Witch-Hazel",
    "potion",
    600,
    "In the hero's next battle, its weakest stack starts Mending 10 for 4 rounds.",
    {
      kind: "next-battle",
      effects: [start("own", "weakest", "mending", 4, { size: 10 })],
    },
  ),
  consumable(
    "late-harvest-cordial",
    "Late-Harvest Cordial",
    "potion",
    600,
    "In the hero's next battle, its strongest stack starts Ripening 20 for 4 rounds.",
    {
      kind: "next-battle",
      effects: [start("own", "strongest", "ripening", 4, { size: 20 })],
    },
  ),
  consumable(
    "elixir-of-hindsight",
    "Elixir of Hindsight",
    "potion",
    1000,
    "The hero's next skill offer or feat draft is drawn again, once.",
    { kind: "redraw" },
  ),
  consumable(
    "dog-eared-map",
    "Dog-Eared Map",
    "paper",
    800,
    "Marks the exact cell of the nearest buried cache on the map.",
    { kind: "mark-cache" },
  ),
  consumable(
    "letter-of-safe-conduct",
    "Letter of Safe Conduct",
    "paper",
    1200,
    "Until the day ends, a neutral stack next to the hero with a fight value of 3000 or less loses its zone of control against your heroes.",
    { kind: "safe-conduct", maxFightValue: 3000 },
  ),
  consumable(
    "signal-lantern",
    "Signal Lantern",
    "tool",
    500,
    "Reveals every cell within 8 cells of the hero.",
    { kind: "reveal", radius: 8 },
  ),
  consumable(
    "collapsible-shovel",
    "Collapsible Shovel",
    "tool",
    500,
    "The hero digs here at once for 300 movement points, even if it has already moved today.",
    { kind: "dig", movement: 300 },
  ),

  // ------------------------------------------------ Sea artifacts (8)
  // NAVAL 7.4 (bead bzc.154): drawn only on naval maps (`naval: true`;
  // src/core/map/gen/contents.ts and mystery.ts filter them out of every
  // other map's loot before drawing).
  trinket(
    "captains-tricorne",
    "Captain's Tricorne",
    "head",
    2000,
    "+15% sea movement.",
    [{ kind: "sea-movement-percent", percent: 15 }],
    { naval: true },
  ),
  trinket(
    "brass-sextant",
    "Brass Sextant",
    "pocket",
    2000,
    "+2 sight while afloat.",
    [{ kind: "sea-sight", amount: 2 }],
    { naval: true },
  ),
  trinket(
    "mermaids-comb",
    "Mermaid's Comb",
    "pocket",
    2000,
    "+1 Luck.",
    [{ kind: "luck", amount: 1 }],
    { naval: true },
  ),
  wonder(
    "ship-in-a-bottle",
    "Ship in a Bottle",
    "pocket",
    4500,
    "Once a day the hero may cast Call the Boat for free, without knowing it.",
    [{ kind: "free-adventure-spell", spell: "call-the-boat", minPower: 2 }],
    { naval: true },
  ),
  wonder(
    "ships-anchor",
    "Ship's Anchor",
    "shield",
    4500,
    "Your slowest stack has +4 Defense in the first 3 rounds of every battle, but cannot walk in the first 2.",
    [
      start("own", "slowest", "shielded", 3, { size: 4 }),
      start("own", "slowest", "stuck", 2),
    ],
    { naval: true },
  ),
  wonder(
    "conch-of-the-deep",
    "Conch of the Deep",
    "pocket",
    5000,
    "Once a battle, 12 Hermit Crabs join your side on a free hex, on land or at sea.",
    [],
    { itemActs: ["conch-of-the-deep"], naval: true },
  ),
  wonder(
    "corsairs-cutlass",
    "Corsair's Cutlass",
    "weapon",
    5000,
    "Your fastest stack has +3 Attack and acts before the enemy in the first 2 rounds of every battle.",
    [
      start("own", "fastest", "fired-up", 2, { size: 3 }),
      start("own", "fastest", "hastened", 2),
    ],
    { naval: true },
  ),
  wonder(
    "the-drowned-mans-locket",
    "The Drowned Man's Locket",
    "neck",
    4000,
    "+15% sea movement and +2 Defense. Drawback: your strongest stack takes 50% more damage from spells, all battle.",
    [
      { kind: "sea-movement-percent", percent: 15 },
      stat("defense", 2),
      start("own", "strongest", "drenched", null, { size: 50 }),
    ],
    { cursed: true, naval: true },
  ),
];

/** A Marvel (RULES_V2 4.5): assembled from three pieces, worth 20000. */
function marvel(
  id: string,
  name: string,
  slot: SlotKind,
  text: string,
  effects: HeroEffect[],
  pieces: readonly [string, string, string],
  extra: Partial<WornArtifactDef> = {},
): WornArtifactDef {
  return {
    id,
    name,
    kind: "worn",
    slot,
    grade: "marvel",
    value: GRADE_VALUES.marvel,
    text,
    effects,
    pieces,
    ...extra,
  };
}

/** A Marvel piece: a Wonder by grade, worth 6000 (RULES_V2 4.5). */
function piece(
  id: string,
  name: string,
  slot: SlotKind,
  of: string,
  text: string,
  effects: HeroEffect[],
  extra: Partial<WornArtifactDef> = {},
): WornArtifactDef {
  return wonder(id, name, slot, PIECE_VALUE, text, effects, {
    pieceOf: of,
    ...extra,
  });
}

/**
 * Catalogue artifacts whose row exists but whose use waits for another
 * bead, with the reason (tests/data/catalogue-coverage.test.ts reads it).
 * None now: the Collapsible Shovel digs through the map objects' Dig
 * (src/core/game/sites.ts digHere).
 */
export const DEFERRED_ARTIFACTS: Readonly<Record<string, string>> = {};

/**
 * Artifacts in the catalogue but kept out of the game's loot for now: no
 * generated map, Mystery Bag or gallery page holds them. None now: bead
 * bzc.312 released the five tomes that waited for their factions' books.
 */
export const HELD_ARTIFACTS: ReadonlySet<string> = new Set<string>();

/**
 * The five tomes that joined the loot after the named maps were drawn (bead
 * bzc.312). A named map rolls none of them (src/core/map/named.ts), so none
 * changed; an edit may still place one.
 */
export const LATE_TOMES: ReadonlySet<string> = new Set<string>([
  "the-book-of-the-dead-tired",
  "loud-noises-volume-one",
  "grandmothers-cookbook",
  "the-owners-manual",
  "cave-paintings-portable-edition",
]);

ROWS.push(KEYSTONE);

// ------------------------------------------------ Tiers (bead bzc.202)

/**
 * The artifact tiers (CONTENT_ARTIFACTS 9, bead bzc.202), weakest first.
 * The user: "You should have a tier ranking of artifacts and should have
 * the most powerful ones guarded by the strongest guardian." A tier sets
 * where an artifact may lie and how strong its guard must be
 * (src/data/guardClasses.ts TIER_GUARD_CLASS).
 */
export type ArtifactTier = 1 | 2 | 3 | 4;

export const ARTIFACT_TIERS: readonly ArtifactTier[] = [1, 2, 3, 4];

export const TIER_NAMES: Readonly<Record<ArtifactTier, string>> = {
  1: "Minor",
  2: "Major",
  3: "Grand",
  4: "Legendary",
};

/**
 * Power points of the stat modifiers (form 1), per unit of the effect: one
 * point is +1 Attack. A Trinket's value is its points times 1000
 * (tests/data/artifact-tiers.test.ts checks it), so the catalogue's
 * values are its stat totals.
 */
export const STAT_POINTS: Readonly<
  Partial<Record<HeroEffect["kind"], number>>
> = {
  stat: 1,
  luck: 2,
  morale: 2,
  "school-power": 1,
  "mana-cost-percent": 0.2,
  "max-mana-percent": 2 / 15,
  "mana-regen": 0.75,
  income: 0.016,
  "movement-percent": 0.25,
  "movement-flat": 0.01,
  "terrain-cost": 1.5,
  sight: 1.5,
  "xp-percent": 0.15,
  "sea-movement-percent": 2 / 15,
  "sea-sight": 1,
};

/** One form-1 effect's power points, or undefined for any other form. */
function effectPoints(e: HeroEffect): number | undefined {
  const per = STAT_POINTS[e.kind];
  if (per === undefined) return undefined;
  switch (e.kind) {
    case "stat":
    case "luck":
    case "morale":
    case "school-power":
    case "mana-regen":
    case "movement-flat":
    case "sight":
    case "sea-sight":
      return per * e.amount;
    case "mana-cost-percent":
      return per * -e.percent;
    case "max-mana-percent":
    case "movement-percent":
    case "xp-percent":
    case "sea-movement-percent":
      return per * e.percent;
    case "income":
      // Other resources than gold have no formula.
      return Object.keys(e.resources).some((r) => r !== "gold")
        ? undefined
        : per * (e.resources.gold ?? 0);
    case "terrain-cost":
      return per;
    default:
      return undefined;
  }
}

/**
 * The stat total of a worn artifact (power points of its form-1 effects),
 * or undefined when it also has a battle rule, reaction, rule switch or
 * item act (forms 2-5), which no formula rates, and for a Marvel piece.
 */
export function statPoints(def: ArtifactDef): number | undefined {
  if (def.kind !== "worn") return undefined;
  if ((def.itemActs?.length ?? 0) > 0) return undefined;
  // A Marvel piece counts what it is worth towards its Marvel too.
  if (def.pieceOf !== undefined) return undefined;
  let total = 0;
  for (const e of def.effects) {
    const p = effectPoints(e);
    if (p === undefined) return undefined;
    total += p;
  }
  return Math.round(total * 100) / 100;
}

/**
 * An artifact's power in points (one point: +1 Attack): a stat-only
 * artifact's stat total; any other artifact at the rating the catalogue
 * gives it, its value in thousands (CONTENT_ARTIFACTS 1: values are set by
 * power, "a +1 and a +3 item should not draw the same guard"), its battle
 * rule's worth and any drawback included. A consumable counts its one use.
 */
export function artifactPower(def: ArtifactDef): number {
  return statPoints(def) ?? def.value / 1000;
}

/**
 * The ranking (bead bzc.202), by power: every artifact of a tier is
 * stronger than every artifact of the tiers below (the test checks it).
 * Minor: one small bonus and the consumables (power 1.5 or less). Major:
 * the other Trinkets (2-3). Grand: the Wonders and cursed Wonders (4-5).
 * Legendary: the strongest Wonders, the Marvel pieces and Marvels (6 and
 * up), and the Keystone.
 */
const TIER_OF: Readonly<Record<string, ArtifactTier>> = (() => {
  const lists: Record<ArtifactTier, readonly string[]> = {
    1: [
      "tin-sabre",
      "pot-lid",
      "galoshes",
      "spyglass",
      "thermos-of-strong-tea",
      "scholars-bookmark",
      "bottled-cheer",
      "jar-of-fair-chances",
      "blue-tonic",
      "road-cordial",
      "fire-eaters-draught",
      "witch-hazel",
      "late-harvest-cordial",
      "elixir-of-hindsight",
      "dog-eared-map",
      "letter-of-safe-conduct",
      "signal-lantern",
      "collapsible-shovel",
    ],
    2: [
      "parade-sword",
      "ringmasters-whip",
      "tollgate-door",
      "manhole-cover",
      "reading-glasses",
      "thinking-cap",
      "second-best-breastplate",
      "star-chart-robe",
      "sprig-pendant",
      "sealing-wax-locket",
      "fob-chain",
      "mourning-brooch",
      "lightning-glass-bead",
      "four-leaf-buttonhole",
      "regimental-sash",
      "clerks-cape",
      "oilskin-of-deep-pockets",
      "knuckle-dusters",
      "signet-of-the-minor-office",
      "moneylenders-ring",
      "seven-furlong-boots",
      "sensible-shoes",
      "lucky-penny",
      "brass-bugle",
      "captains-tricorne",
      "brass-sextant",
      "mermaids-comb",
    ],
    3: [
      "sextons-spade",
      "tinderbox",
      "watering-can",
      "gardeners-apron",
      "thornmail-vest",
      "hedge-clipper-shears",
      "cider-flask",
      "notarys-seal",
      "umbrella-of-state",
      "lightning-rod",
      "pressed-olive-branch",
      "drum-majors-baton",
      "metronome-spurs",
      "bailiffs-greatcoat",
      "felt-slippers-of-the-night-shift",
      "bloodstone-ring",
      "leaky-bucket",
      "flypaper-ribbon",
      "pocket-boiler",
      "the-town-bell",
      "quartermasters-wagon-wheel",
      "bottomless-teapot",
      "recruiting-poster",
      "opera-glasses",
      "the-royal-hymnal",
      "the-book-of-the-dead-tired",
      "loud-noises-volume-one",
      "grandmothers-cookbook",
      "the-owners-manual",
      "cave-paintings-portable-edition",
      "the-albatross",
      "coat-of-embers",
      "iou-pad",
      "sleeping-cap-of-the-night-watch",
      "ball-and-chain",
      "the-thirteenth-chime",
      "ship-in-a-bottle",
      "ships-anchor",
      "conch-of-the-deep",
      "corsairs-cutlass",
      "the-drowned-mans-locket",
    ],
    4: [
      "winters-pocket-watch",
      "the-bellhops-cap",
      "whetstone-pendant",
      "money-tree-in-a-pot",
      "the-second-left-glove",
      "the-gloves-thumb",
      "the-gloves-lining",
      "the-odd-cufflink",
      "the-hourglass-with-no-bottom",
      "the-upper-bulb",
      "the-lower-bulb",
      "a-pinch-of-sand",
      "treaty-ink",
      "the-quill",
      "the-blotter",
      "the-unsigned-treaty",
      "the-unspent-page",
      "the-torn-corner",
      "bookbinders-thread",
      "the-missing-page",
      "keystone",
    ],
  };
  const out: Record<string, ArtifactTier> = {};
  for (const t of ARTIFACT_TIERS) for (const id of lists[t]) out[id] = t;
  return out;
})();

/** Every artifact's tier, by id (the ranking as a table). */
export const ARTIFACT_TIER: Readonly<Record<string, ArtifactTier>> = TIER_OF;

/**
 * The tier of an artifact id (Minor for an unknown id, which no map
 * holds).
 */
export function artifactTier(id: string): ArtifactTier {
  return Object.hasOwn(TIER_OF, id) ? (TIER_OF[id] as ArtifactTier) : 1;
}

export const ARTIFACTS: Readonly<Record<string, ArtifactDef>> =
  Object.fromEntries(ROWS.map((a) => [a.id, a]));

export const ARTIFACT_LIST: readonly ArtifactDef[] = ROWS;

/** "the Galoshes", "the Keystone": a name that has its own The keeps one. */
export function withThe(name: string): string {
  return `the ${name.replace(/^the /i, "")}`;
}

export function findArtifact(id: string): ArtifactDef | undefined {
  return Object.hasOwn(ARTIFACTS, id) ? ARTIFACTS[id] : undefined;
}

export function getArtifact(id: string): ArtifactDef {
  const def = findArtifact(id);
  if (def === undefined) throw new Error(`unknown artifact "${id}"`);
  return def;
}

/** The worn-artifact row, or undefined for consumables and unknown ids. */
export function wornDef(id: string): WornArtifactDef | undefined {
  const def = findArtifact(id);
  return def?.kind === "worn" ? def : undefined;
}

export function isCursed(id: string): boolean {
  return wornDef(id)?.cursed === true;
}

/** A sea artifact, drawn only on naval maps (NAVAL 7.5, bead bzc.154). */
export function isNavalArtifact(id: string): boolean {
  return wornDef(id)?.naval === true;
}

/** Grade label for the UI: "Marvel piece" for pieces. */
export function gradeLabel(def: ArtifactDef): string {
  if (def.kind === "consumable") return "Consumable";
  if (def.kind === "relic") return "Relic";
  if (def.pieceOf !== undefined) return "Marvel piece";
  return def.grade[0]?.toUpperCase() + def.grade.slice(1);
}
