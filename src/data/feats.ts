/**
 * Feats and vows (CONTENT_HEROES.md sections 2 and 3, RULES_V2 3.5): all
 * 28 feats and 12 vows of the v0.2 catalogue, the Deepforge's Scalding
 * (FACTION_DWARVES 5.2) and the mighty feats (BUILDS.md), which
 * {@link FeatDef.needs} keeps for a hero with the right skills.
 *
 * A feat is drafted one of three at every level that is a multiple of 3;
 * its offer weight is 1 + 2 x the hero's ranks in its tagged skills. A vow
 * is a feat with a restriction from the fixed list (src/data/effects.ts
 * {@link VowRestriction}); it is offered only to a hero that already
 * satisfies it, and is enforced after.
 *
 * A row is id, name, up to three tag skills, the rule sentence, its
 * effects and, for a vow, the restriction. Rules that bend the battle
 * grammar are `switch` effects (src/data/effects.ts RULE_SWITCH_IDS,
 * implemented where each id's comment says).
 */
import type { HeroEffect, RuleSwitchId, VowRestriction } from "./effects.ts";
import { getSkill, type SkillId } from "./skills.ts";

export interface FeatDef {
  id: string;
  name: string;
  /** Up to three skills; each rank held adds 2 to the offer weight. */
  tags: readonly SkillId[];
  /** The rule, one sentence. */
  text: string;
  effects: readonly HeroEffect[];
  /**
   * A mighty feat (BUILDS.md): offered only to a hero with these ranks, and
   * then in every draft until it is taken.
   */
  needs?: Readonly<Partial<Record<SkillId, number>>>;
  /** Hero classes that can use it at all; every class when absent. */
  classes?: readonly string[];
  /** Present for vows. */
  restriction?: VowRestriction;
  /** The restriction as shown to the player (vows). */
  restrictionText?: string;
}

/**
 * Feats in the catalogue but not yet drafted (nor shown in the gallery).
 * Empty since the Deepforge's integration bead (bzc.135) let Scalding in.
 */
export const HELD_FEATS: ReadonlySet<string> = new Set<string>();

/** Feats are drafted at every level divisible by this (RULES_V2 3.5). */
export const FEAT_EVERY = 3;

/** A feat whose whole rule is one battle rule. */
function rule(
  id: string,
  name: string,
  tags: readonly SkillId[],
  text: string,
  sw: RuleSwitchId = id as RuleSwitchId,
): FeatDef {
  return { id, name, tags, text, effects: [{ kind: "switch", id: sw }] };
}

/** A mighty feat: its tags are the skills it needs (BUILDS.md). */
function mighty(
  id: string,
  name: string,
  needs: Readonly<Partial<Record<SkillId, number>>>,
  text: string,
  effect: HeroEffect = { kind: "switch", id: id as RuleSwitchId },
): FeatDef {
  const tags = Object.keys(needs) as SkillId[];
  return { id, name, tags, text, effects: [effect], needs };
}

/** The classes of a mighty feat only the Restless can use. */
const RESTLESS = ["revenant", "mortician"] as const;
/** The same for the Goblin Horde. */
const HORDE = ["warlord", "weatherwitch"] as const;
/** The same for the Candy Kingdom. */
const KINGDOM = ["nutcracker", "confectioner"] as const;

/** The same for the Deepforge. */
const DEEPFORGE = ["thane", "artificer"] as const;

/** A vow: a restriction and its rule. */
function vow(
  id: string,
  name: string,
  tags: readonly SkillId[],
  restriction: VowRestriction,
  restrictionText: string,
  text: string,
  effects: readonly HeroEffect[],
): FeatDef {
  return { id, name, tags, text, effects, restriction, restrictionText };
}

export const FEAT_LIST: readonly FeatDef[] = [
  // Feats (28), in catalogue order.
  rule(
    "spillover",
    "Spillover",
    ["greencraft", "quietus", "stormcalling"],
    "The first bane your hero's spells or items put on an enemy each battle also lands on the strongest enemy stack next to it.",
  ),
  rule(
    "bonfire",
    "Bonfire",
    ["stormcalling", "quietus"],
    "Your Fuel triples the spell's size instead of doubling it.",
    "fuel-triples",
  ),
  rule(
    "long-echo",
    "Long Echo",
    ["covenant", "horology"],
    "The effects of your spells last 1 round longer.",
  ),
  rule(
    "gleaner",
    "Gleaner",
    ["quietus"],
    "Each time something of yours uses up remains, your hero gets 2 mana back.",
  ),
  rule(
    "cold-hands",
    "Cold Hands",
    ["stormcalling", "onslaught"],
    "When your stack's Strike ends Frozen, it deals triple damage instead of double.",
  ),
  rule(
    "mob-rule",
    "Up in Arms",
    ["banner", "onslaught"],
    "When your stack ends Heartened to take an extra turn, it also gains Fired Up 3 for 2 rounds.",
  ),
  rule(
    "double-or-nothing",
    "Double or Nothing",
    ["lucky-streak"],
    "Your Lucky stacks deal double damage, but each is Jinxed for 2 rounds afterwards.",
  ),
  rule(
    "seed-bombs",
    "Seed Bombs",
    ["greencraft", "marksmanship"],
    "The first shot each battle by each of your shooters leaves brambles 6 on the target's hex for 3 rounds.",
  ),
  {
    id: "field-surgeon",
    name: "Field Surgeon",
    tags: ["bulwark", "greencraft"],
    text: "After a battle you win, each of your stacks gets back a tenth of the creatures it lost (rounded down).",
    effects: [{ kind: "field-surgeon", tenths: 1 }],
  },
  rule(
    "green-thumb",
    "Green Thumb",
    ["greencraft"],
    "Mending on your stacks heals 50% more.",
  ),
  rule(
    "briar-patch",
    "Briar Patch",
    ["greencraft", "bulwark"],
    "When Thorned on your stack deals Harm, the attacker also gains Venomed 2 for 2 rounds.",
  ),
  rule(
    "burr",
    "Burr",
    ["greencraft", "riposte"],
    "Thorned on your stacks also hurts shooters that hit them, not only melee attackers.",
  ),
  rule(
    "harvest",
    "Harvest",
    ["greencraft", "onslaught"],
    "Ripening on your stacks grows by 20 each turn instead of 10.",
  ),
  rule(
    "windfall",
    "Windfall",
    ["greencraft", "covenant"],
    "When Ripening ends on your stack for any reason, every friendly stack next to it gains Ripening of half its size for 2 rounds.",
  ),
  rule(
    "shield-wall",
    "Return in Kind",
    ["covenant", "bulwark", "riposte"],
    "Your stacks that Defend or are Shielded strike back at every attacker.",
  ),
  rule(
    "mirror-ward",
    "Mirror Ward",
    ["covenant", "bulwark"],
    "Your Warded stacks take no Harm from ground such as fire and brambles.",
  ),
  rule(
    "peace-dividend",
    "Peace Dividend",
    ["covenant"],
    "A Mollified stack cannot retaliate against your stacks' Strikes.",
  ),
  rule(
    "quickstep",
    "Quickstep",
    ["horology", "onslaught"],
    "Your Quickened stacks also gain Attack: twice their Quickened size.",
  ),
  {
    id: "pile-on",
    name: "Pile On",
    tags: ["horology", "onslaught"],
    text: "Your stacks deal 25% more damage to Delayed, Slowed or Shaken stacks, and 50% more to Stuck ones.",
    effects: [
      {
        kind: "strike-percent",
        strike: "all",
        direction: "dealt",
        percent: 25,
        targetBears: ["delayed", "slowed", "shaken"],
      },
      // Twice as much for the Candy Kingdom's own (FACTION_CANDY 5.2).
      {
        kind: "strike-percent",
        strike: "all",
        direction: "dealt",
        percent: 50,
        targetBears: ["stuck"],
      },
    ],
  },
  rule(
    "co-signer",
    "Co-signer",
    ["covenant", "quietus"],
    "When a Reckoning falls due on your stack, the nearest enemy stack pays it instead.",
  ),
  rule(
    "compound-interest",
    "Compound Interest",
    ["quietus"],
    "A Reckoning on an enemy stack grows by half at the start of each of its turns.",
  ),
  rule(
    "gag-rule",
    "Gag Rule",
    ["quietus", "marksmanship"],
    "Hushed enemy stacks also cannot retaliate.",
  ),
  rule(
    "bloodletting",
    "Bloodletting",
    ["quietus", "greencraft", "riposte"],
    "Your stacks heal twice as much when they drain an enemy, as with Life Drain.",
  ),
  rule(
    "thicker-than-water",
    "Thicker than Water",
    ["quietus", "onslaught"],
    "Each time your stack heals by draining an enemy, it gains 3 Attack for 3 rounds, up to 9.",
  ),
  rule(
    "soaked-powder",
    "Soaked Powder",
    ["stormcalling", "marksmanship"],
    "Drenched enemy stacks cannot shoot.",
  ),
  rule(
    "chain-lightning",
    "Chain Lightning",
    ["stormcalling"],
    "When your spell or lightning hurts a Drenched enemy, every enemy next to it takes half as much.",
  ),
  rule(
    "firewalkers",
    "Firewalkers",
    ["stormcalling", "bulwark"],
    "Fire and your own blasts do not hurt your stacks.",
  ),
  rule(
    "blaze-of-glory",
    "Blaze of Glory",
    ["stormcalling", "onslaught"],
    "When Fired Up runs out on your stack, every enemy stack next to it gains Burning of ten times its size for 2 rounds.",
  ),
  // FACTION_DWARVES 5.2: a user of Steam, which only the Deepforge makes.
  {
    ...rule(
      "scalding",
      "Scalding",
      ["stormcalling", "bulwark"],
      "What your stacks strike with Steam also burns for 2 rounds, the worse the more Steam it was.",
    ),
    classes: DEEPFORGE,
  },
  // Mighty feats (BUILDS.md): the late pieces of the builds.
  mighty(
    "whos-next",
    "Who's Next?",
    { onslaught: 3, vanguard: 1 },
    "When your stack destroys an enemy stack in melee, it takes an extra turn.",
  ),
  mighty(
    "two-at-a-time",
    "Two at a Time",
    { marksmanship: 3, lookout: 1 },
    "Your strongest shooter shoots twice each turn.",
  ),
  mighty(
    "ask-questions-later",
    "Ask Questions Later",
    { riposte: 3, bulwark: 2 },
    "Your stacks strike back before the attacker's blow lands.",
  ),
  mighty(
    "three-cheers",
    "Three Cheers",
    { banner: 3, "drill-sergeant": 1 },
    "In round 3 of every battle each of your stacks may take an extra turn.",
    { kind: "round-start", rule: { act: "hearten", amount: 3 } },
  ),
  mighty(
    "and-again",
    "And Again!",
    { "drill-sergeant": 3, vanguard: 1 },
    "You may use your Command twice a battle.",
  ),
  // Sworn comes from the Enchanter's Command, Swear In.
  {
    ...mighty(
      "one-for-all",
      "One for All",
      { covenant: 2, greencraft: 2 },
      "When one of your Sworn stacks attacks, the stack it is sworn to strikes the same enemy too, for half damage.",
    ),
    classes: ["enchanter"],
  },
  // Only the dead get up by themselves.
  {
    ...mighty(
      "as-i-was-saying",
      "As I Was Saying",
      { "drill-sergeant": 2, riposte: 2 },
      "When one of your stacks gets up, it strikes every enemy next to it as if none of it had fallen.",
    ),
    classes: RESTLESS,
  },
  // Life Drain, Blood Thirst and the Bloodstone Ring.
  {
    ...mighty(
      "seconds-please",
      "Seconds, Please",
      { onslaught: 3, riposte: 2 },
      "Your stacks that heal from the damage they deal attack twice.",
    ),
    classes: RESTLESS,
  },
  mighty(
    "joint-and-several",
    "Joint and Several",
    { quietus: 2, horology: 2 },
    "When a Reckoning or an Appointment falls due on an enemy stack, every enemy stack next to it pays as much too.",
  ),
  {
    ...mighty(
      "room-for-one-more",
      "Room for One More",
      { quietus: 3, "deep-wells": 2 },
      "After a battle you win, Skeletons worth 15% of the health of everything that died on both sides join your army.",
      { kind: "raise-skeletons", percent: 15 },
    ),
    classes: RESTLESS,
  },
  mighty(
    "pass-it-on",
    "Pass It On",
    { "lucky-streak": 3, onslaught: 1 },
    "Luck is never used up: after a Lucky attack it goes to your next stack to act.",
  ),
  // Thrown: by Heave-Ho, or by their own blasts with the Launch Ramp.
  {
    ...mighty(
      "incoming",
      "Incoming!",
      { "drill-sergeant": 2, vanguard: 1 },
      "Your goblin stacks strike what they are thrown at, harder the farther they flew.",
    ),
    classes: HORDE,
  },
  mighty(
    "one-thing-led-to-another",
    "One Thing Led to Another",
    { stormcalling: 3, marksmanship: 1 },
    "Every stack that dies, yours or theirs, blows up: enemies next to it take a quarter of the health it started with.",
  ),
  {
    ...mighty(
      "you-cant-catch-me",
      "You Can't Catch Me",
      { vanguard: 3, onslaught: 2 },
      "All your Candy stacks run home after they attack, and gain 4 Attack each time until something hurts them.",
    ),
    classes: KINGDOM,
  },
  // Crack! is the Nutcracker's Command.
  {
    ...mighty(
      "one-big-bite",
      "One Big Bite",
      { onslaught: 3, "drill-sergeant": 2 },
      "When you Crack! a stack, your strongest stack next to it strikes every one of the blows.",
    ),
    classes: ["nutcracker"],
  },
  // Nap Time, Brain Freeze and the Sugarplums put them there.
  {
    ...mighty(
      "while-you-were-sleeping",
      "While You Were Sleeping",
      { horology: 3, ambush: 1 },
      "Your stacks deal double damage to enemies that are asleep, Dazed or Frozen.",
      {
        kind: "strike-percent",
        strike: "all",
        direction: "dealt",
        percent: 100,
        targetBears: ["asleep", "napping", "dazed", "frozen"],
      },
    ),
    classes: KINGDOM,
  },
  // Steam comes from the natives' Stoke.
  {
    ...mighty(
      "over-the-red-line",
      "Over the Red Line",
      { bulwark: 3, riposte: 2 },
      "Your stacks' Steam doubles each time they Defend, up to 10, and striking back does not use it up.",
    ),
    classes: DEEPFORGE,
  },
  // Thunderhead drenches.
  {
    ...mighty(
      "everybody-hold-hands",
      "Everybody Hold Hands",
      { stormcalling: 3, "deep-wells": 1 },
      "When your spell or lightning hurts a Drenched enemy, every enemy huddled up with it takes as much.",
    ),
    classes: DEEPFORGE,
  },
  // Vows (12).
  vow(
    "vow-of-the-grave",
    "Vow of the Grave",
    ["quietus"],
    { kind: "never-cast", school: "bloom" },
    "You can never cast Bloom.",
    "Your Hush pages are not spent when you cast them on your own stacks or on remains.",
    [{ kind: "switch", id: "hush-unspent-own" }],
  ),
  vow(
    "vow-of-the-still-air",
    "Vow of the Still Air",
    ["covenant"],
    { kind: "never-cast", school: "storm" },
    "You can never cast Storm.",
    "Links your side makes last the whole battle.",
    [{ kind: "switch", id: "links-clockless" }],
  ),
  vow(
    "vow-of-the-pyre",
    "Vow of the Pyre",
    ["stormcalling"],
    { kind: "never-cast", school: "accord" },
    "You can never cast Accord.",
    "Your Storm spells do not hurt your own stacks: each one they hit gains 5 Attack for 2 rounds instead.",
    [{ kind: "switch", id: "storm-spares-own" }],
  ),
  vow(
    "vow-of-the-opening",
    "Vow of the Opening",
    ["horology", "ambush"],
    { kind: "no-cast-rounds", rounds: "after-3" },
    "You cannot cast spells after round 3.",
    "You may cast two spells in round 1.",
    [{ kind: "switch", id: "second-cast-round-1" }],
  ),
  vow(
    "vow-of-the-patient",
    "Vow of the Patient",
    ["deep-wells", "bulwark"],
    { kind: "no-cast-rounds", rounds: "1-2" },
    "You cannot cast spells in rounds 1 and 2.",
    "Your pages are cast at +3 Power.",
    [{ kind: "page-power", amount: 3 }],
  ),
  vow(
    "vow-of-silence",
    "Vow of Silence",
    ["deep-wells", "wayfinder"],
    { kind: "no-cast-rounds", rounds: "even" },
    "You cannot cast spells in rounds 2, 4, 6 and so on.",
    "Your pages cost half their mana, rounded up.",
    [{ kind: "mana-cost-percent", percent: -50 }],
  ),
  vow(
    "vow-of-the-borrowed-book",
    "Vow of the Borrowed Book",
    ["packrat"],
    { kind: "max-school-rank", rank: 1 },
    "None of your school skills can go above rank 1.",
    "Your scrolls are never used up. Casting one costs its mana, like a page, and it is spent until the battle ends.",
    [{ kind: "switch", id: "scrolls-kept" }],
  ),
  vow(
    "vow-of-the-unlettered",
    "Vow of the Unlettered",
    ["onslaught", "bulwark", "banner"],
    { kind: "max-school-rank", rank: 0 },
    "You can never have a school skill.",
    "Your stacks move 1 hex further, deal 20% more damage and take half damage from spells.",
    [
      { kind: "stack-stats", speed: 1 },
      {
        kind: "strike-percent",
        strike: "all",
        direction: "dealt",
        percent: 20,
      },
      {
        kind: "battle-start",
        rule: {
          side: "own",
          selector: "all",
          condition: "warded",
          size: 50,
          clock: null,
        },
      },
    ],
  ),
  vow(
    "vow-of-empty-pockets",
    "Vow of Empty Pockets",
    ["stormcalling", "quietus"],
    { kind: "empty-slot", slot: "pocket" },
    "You cannot wear anything in your two Pocket slots.",
    "You may Fuel twice a battle.",
    [{ kind: "switch", id: "fuel-uses-plus-1" }],
  ),
  vow(
    "vow-of-the-barefoot-pilgrim",
    "Vow of the Barefoot Pilgrim",
    ["wayfaring", "trailcraft"],
    { kind: "empty-slot", slot: "feet" },
    "You cannot wear anything in your Feet slot.",
    "Every land terrain costs the hero 100 movement points a step, like grass, and it has 200 more movement points each day.",
    [
      { kind: "terrain-cost", reduce: 1000 },
      { kind: "movement-flat", amount: 200 },
    ],
  ),
  vow(
    "vow-of-bare-hands",
    "Vow of Bare Hands",
    ["bulwark", "covenant"],
    { kind: "empty-slot", slot: "ring" },
    "You cannot wear anything in your two Ring slots.",
    "Conditions with a gate count your stacks' HP twice, so your stacks refuse them more easily.",
    [{ kind: "switch", id: "gates-double-hp" }],
  ),
  vow(
    "vow-of-flesh-and-blood",
    "Vow of Flesh and Blood",
    ["banner", "lucky-streak"],
    { kind: "barred-tag", tag: "wreck" },
    "Your army can have no creatures that leave a wreck when they die (machines).",
    "Each of your stacks keeps Heartened the first time it uses it in a battle.",
    [{ kind: "switch", id: "heartened-survives-once" }],
  ),
];

export const FEATS: Readonly<Record<string, FeatDef>> = Object.fromEntries(
  FEAT_LIST.map((f) => [f.id, f]),
);

export function findFeat(id: string): FeatDef | undefined {
  return Object.hasOwn(FEATS, id) ? FEATS[id] : undefined;
}

export function getFeat(id: string): FeatDef {
  const def = findFeat(id);
  if (def === undefined) throw new Error(`unknown feat "${id}"`);
  return def;
}

/** What a mighty feat asks for: "Onslaught 3 and Vanguard 1"; "" for others. */
export function featNeeds(def: FeatDef): string {
  return Object.entries(def.needs ?? {})
    .map(([id, rank]) => `${getSkill(id).name} ${rank}`)
    .join(" and ");
}

/** The mighty feats a skill helps to open. */
export function featsNeeding(skill: SkillId): FeatDef[] {
  return FEAT_LIST.filter((f) => f.needs?.[skill] !== undefined);
}

export function isVow(def: FeatDef): boolean {
  return def.restriction !== undefined;
}
