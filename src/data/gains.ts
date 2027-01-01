/**
 * What a level brings, in one short sentence (bead border_marches-bzc.321.13):
 * the level-up's cards say what the hero gains now, and nothing else. The
 * whole rule, with the skill's other ranks, stays in the card on hover
 * (src/data/skills.ts and feats.ts keep it).
 *
 * A skill has a sentence for each rank. A feat's own rule is used when it is
 * short enough; the longer ones have a shorter one here. The unit test
 * (tests/ui/level-up.test.ts) holds every card to {@link GAIN_WORDS}: a new
 * feat with a long rule needs a line here.
 */
import { findFeat } from "./feats.ts";
import { findSkill, type SkillId } from "./skills.ts";

/** The most words a card's sentence may have. */
export const GAIN_WORDS = 14;
/** The most words for what a vow forbids. */
export const VOW_WORDS = 10;

type Ranks = readonly [string, string, string];

const school = (name: string): Ranks => [
  `Learn ${name} spells of levels 1 and 2.`,
  `Learn ${name} spells up to level 4, and cast them at +2 Power.`,
  `Learn every ${name} spell, and cast them at +4 Power.`,
];

/** One sentence whose number grows by `step`: "20% ..., up from 10%". */
const grows = (step: number, say: (n: string) => string): Ranks => [
  `${say(`${step}%`)}.`,
  `${say(`${2 * step}%`)}, up from ${step}%.`,
  `${say(`${3 * step}%`)}, up from ${2 * step}%.`,
];

const SKILL_GAINS: Readonly<Record<SkillId, Ranks>> = {
  greencraft: school("Bloom"),
  covenant: school("Accord"),
  horology: school("Clock"),
  quietus: school("Hush"),
  stormcalling: school("Storm"),
  onslaught: grows(10, (n) => `Your melee attacks deal ${n} more damage`),
  marksmanship: [
    "Your shots deal 10% more damage.",
    "Your shots deal 20% more damage, up from 10%.",
    "Your shots deal 30% more damage, however far they fly.",
  ],
  bulwark: grows(10, (n) => `Attacks deal ${n} less damage to your army`),
  riposte: [
    "Your strongest stack strikes back twice each round.",
    "Your two strongest stacks strike back twice each round.",
    "Your three strongest stacks strike back twice each round.",
  ],
  "long-shadow": [
    "Your strongest stack's abilities for neighbours reach 2 hexes.",
    "Your two strongest stacks' abilities for neighbours reach 2 hexes.",
    "All your stacks' abilities for neighbours reach 2 hexes.",
  ],
  vanguard: [
    "Arrange your army within its first column before a battle.",
    "Arrange your army within 2 columns before a battle.",
    "Arrange your army within 3 columns before a battle.",
  ],
  banner: [
    "Your army gets +1 Morale.",
    "Your army gets +2 Morale, up from +1.",
    "Your army gets +3 Morale, up from +2.",
  ],
  "lucky-streak": [
    "+1 Luck, and your strongest stack is Lucky again in round 3.",
    "+2 Luck, and two stacks are Lucky again in round 3.",
    "+3 Luck, and three stacks are Lucky again in round 3.",
  ],
  "drill-sergeant": [
    "Stacks you use your Command on hit harder for 2 rounds.",
    "Your Command works as if you were 5 levels higher.",
    "Stacks you use your Command on are also shielded for 2 rounds.",
  ],
  ambush: [
    "Your fastest stack starts each battle Hastened.",
    "Your strongest stack also starts each battle Shielded.",
    "The fastest enemy also starts each battle Delayed.",
  ],
  wayfaring: grows(10, (n) => `Walk ${n} farther each day`),
  trailcraft: [
    "Forest, swamp and other rough land slows you less.",
    "Forest, swamp and other rough land hardly slows you.",
    "Walk on any land as fast as on a road.",
  ],
  lookout: [
    "See 1 cell farther; your first shots deal 15% more.",
    "See 2 cells farther; your first shots deal 30% more.",
    "See 3 cells farther; your first shots deal 45% more.",
  ],
  "deep-wells": [
    "10% more mana, and 1 more comes back each day.",
    "20% more mana, and 2 more come back each day.",
    "30% more mana, and 3 more come back each day.",
  ],
  "quick-study": grows(10, (n) => `Gain ${n} more experience`),
  stewardship: [
    "+125 gold every day.",
    "+250 gold every day, up from 125.",
    "+375 gold every day, up from 250.",
  ],
  "silver-tongue": [
    "Hire creatures on the map 10% cheaper; weak guards let you pass.",
    "Hire creatures on the map 20% cheaper; more guards let you pass.",
    "Hire creatures on the map 30% cheaper; still more guards let you pass.",
  ],
  packrat: [
    "Carry 12 scrolls, and cast scrolls at +1 Power.",
    "Carry 16 things in the backpack, and sell them for more.",
    "Your first scroll each battle leaves you free to cast again.",
  ],
  wayfinder: [
    "Map spells cost 10% less mana and work at +1 Power.",
    "Map spells cost 20% less mana and work at +2 Power.",
    "Cast each map spell twice a day, 30% cheaper, at +3 Power.",
  ],
  seafaring: [
    "Sail 10% farther, and landing no longer ends your day.",
    "Sail 20% farther, and whirlpools take nothing from you.",
    "Sail 30% farther, and fight at full strength when you land.",
  ],
};

/** Feats whose rule is too long for a card. */
const FEAT_GAINS: Readonly<Record<string, string>> = {
  spillover:
    "Your first bane each battle also hits the enemy beside its target.",
  "mob-rule": "Your Heartened stacks also hit harder in their extra turn.",
  "seed-bombs": "Each shooter's first shot leaves brambles under its target.",
  "field-surgeon": "After a victory, a tenth of your losses come back.",
  "briar-patch": "Enemies hurt by your thorns are poisoned too.",
  windfall: "When Ripening ends, the stacks beside it get half of it.",
  "pile-on": "Hit slowed or shaken enemies 25% harder, stuck ones 50%.",
  "co-signer": "The nearest enemy pays the Reckonings on your stacks.",
  "compound-interest": "A Reckoning on an enemy grows by half every turn.",
  bloodletting: "Draining an enemy heals your stacks twice as much.",
  "thicker-than-water": "Draining an enemy also gives your stack 3 Attack.",
  "chain-lightning":
    "A spell that hurts a Drenched enemy also shocks those beside it.",
  "blaze-of-glory": "When Fired Up ends on your stack, enemies beside it burn.",
  scalding: "Enemies struck with the force of Steam also burn.",
  "three-cheers": "In round 3 every one of your stacks may act twice.",
  "one-for-all": "When a Sworn stack attacks, its partner strikes too.",
  "as-i-was-saying":
    "A stack that gets up again strikes every enemy beside it.",
  "joint-and-several": "Enemies beside one that pays a Reckoning pay it too.",
  "room-for-one-more":
    "After a victory, some of the dead join you as Skeletons.",
  "pass-it-on": "Luck is never used up: it goes to your next stack.",
  "one-thing-led-to-another":
    "Every stack that dies blows up and hurts its enemies.",
  "you-cant-catch-me":
    "Your Candy stacks run home after attacking and grow stronger.",
  "one-big-bite":
    "When you Crack! a stack your strongest neighbour strikes all the blows.",
  "over-the-red-line":
    "Your stacks' Steam doubles when they Defend, and striking back keeps it.",
  "everybody-hold-hands":
    "Spells and lightning on a Drenched enemy hurt all enemies huddled up with it.",
  "vow-of-the-grave":
    "Hush pages cast on your own stacks or on remains are not spent.",
  "vow-of-the-pyre":
    "Your Storm spells strengthen your own stacks instead of hurting them.",
  "vow-of-the-borrowed-book":
    "Your scrolls are never used up, but cost mana to cast.",
  "vow-of-the-unlettered":
    "Your army is faster, hits harder and takes half damage from spells.",
  "vow-of-the-barefoot-pilgrim":
    "Walk any land like grass, and farther every day.",
  "vow-of-bare-hands":
    "Your stacks count as twice as tough against enemy conditions.",
  "vow-of-flesh-and-blood":
    "Your stacks keep Heartened after its first use in a battle.",
};

/** What a vow forbids, where its own words are too many. */
const VOW_GAINS: Readonly<Record<string, string>> = {
  "vow-of-flesh-and-blood": "No machines in your army.",
  "vow-of-silence": "No spells in every second round.",
};

/** What rank `rank` of a skill gives now. */
export function skillGain(id: string, rank: number): string {
  const def = findSkill(id);
  if (def === undefined) return id;
  return SKILL_GAINS[def.id][rank - 1] ?? def.ranks[0].text;
}

/** What a feat or vow gives. */
export function featGain(id: string): string {
  return FEAT_GAINS[id] ?? findFeat(id)?.text ?? id;
}

/** What a vow forbids for good, or null for a feat. */
export function vowPrice(id: string): string | null {
  return VOW_GAINS[id] ?? findFeat(id)?.restrictionText ?? null;
}
