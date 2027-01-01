/**
 * Secondary skills (CONTENT_HEROES.md section 1, RULES_V2 3.4): three
 * ranks, six held at most.
 *
 * {@link SKILL_IDS} names all 24 catalogue skills and the naval layer's
 * Seafaring (NAVAL 7.3, bead bzc.154: offered and drawn only on naval
 * maps, see {@link drawableSkillIds}) so class weights can list them;
 * {@link SKILLS} holds the rows implemented so far. Offers only draw
 * skills that have a row. To add one (bead bzc.12): add a row with its
 * three ranks' text and effects (src/data/effects.ts kinds). Each rank
 * lists its whole effect, not the difference from the rank before.
 */
import type { HeroEffect, RuleSwitchId, School } from "./effects.ts";

export type SkillId =
  // School
  | "greencraft"
  | "covenant"
  | "horology"
  | "quietus"
  | "stormcalling"
  // Army
  | "onslaught"
  | "marksmanship"
  | "bulwark"
  | "riposte"
  | "long-shadow"
  | "vanguard"
  | "banner"
  | "lucky-streak"
  | "drill-sergeant"
  | "ambush"
  // Journey
  | "wayfaring"
  | "trailcraft"
  | "lookout"
  | "deep-wells"
  | "quick-study"
  | "stewardship"
  | "silver-tongue"
  | "packrat"
  | "wayfinder"
  // Journey, offered only on naval maps (NAVAL 7.3, bead bzc.154)
  | "seafaring";

export const SKILL_IDS: readonly SkillId[] = [
  "greencraft",
  "covenant",
  "horology",
  "quietus",
  "stormcalling",
  "onslaught",
  "marksmanship",
  "bulwark",
  "riposte",
  "long-shadow",
  "vanguard",
  "banner",
  "lucky-streak",
  "drill-sergeant",
  "ambush",
  "wayfaring",
  "trailcraft",
  "lookout",
  "deep-wells",
  "quick-study",
  "stewardship",
  "silver-tongue",
  "packrat",
  "wayfinder",
  "seafaring",
];

export type SkillFamily = "school" | "army" | "journey";

export interface SkillRank {
  /** One sentence, as in CONTENT_HEROES. */
  text: string;
  effects: HeroEffect[];
}

export interface SkillDef {
  id: SkillId;
  name: string;
  family: SkillFamily;
  /** School skills only. */
  school?: School;
  /** Ranks 1, 2 and 3. */
  ranks: readonly [SkillRank, SkillRank, SkillRank];
}

export const MAX_SKILLS = 6;
export const MAX_SKILL_RANK = 3;

/**
 * The skill of a magic school bears the school's name ("Bloom Magic"); each
 * once had a second one of its own, its id (bead bzc.321.37).
 */
function schoolSkill(id: SkillId, school: School): SkillDef {
  const label = `${school[0]?.toUpperCase()}${school.slice(1)}`;
  const rank = (r: number, tiers: string, power: number): SkillRank => ({
    text:
      power === 0
        ? `The hero can learn ${label} spells of levels ${tiers}.`
        : `The hero can learn ${label} spells of levels ${tiers} and casts ${label} pages at +${power} Power.`,
    effects: [{ kind: "school-rank", school, rank: r }],
  });
  return {
    id,
    name: `${label} Magic`,
    family: "school",
    school,
    ranks: [rank(1, "1 and 2", 0), rank(2, "1 to 4", 2), rank(3, "1 to 5", 4)],
  };
}

/** Three ranks of one percentage or flat effect. */
function steps(
  texts: readonly [string, string, string],
  make: (rank: number) => HeroEffect[],
): readonly [SkillRank, SkillRank, SkillRank] {
  return [
    { text: texts[0], effects: make(1) },
    { text: texts[1], effects: make(2) },
    { text: texts[2], effects: make(3) },
  ];
}

const RIPOSTE = ["riposte-1", "riposte-2", "riposte-3"] as const;
const LONG_SHADOW = [
  "long-shadow-1",
  "long-shadow-2",
  "long-shadow-3",
] as const;
const VANGUARD = ["vanguard-1", "vanguard-2", "vanguard-3"] as const;

const ROWS: SkillDef[] = [
  schoolSkill("greencraft", "bloom"),
  schoolSkill("covenant", "accord"),
  schoolSkill("horology", "clock"),
  schoolSkill("quietus", "hush"),
  schoolSkill("stormcalling", "storm"),
  {
    id: "onslaught",
    name: "Onslaught",
    family: "army",
    ranks: steps(
      [
        "Your stacks' melee Strikes deal 10% more damage.",
        "Your stacks' melee Strikes deal 20% more damage.",
        "Your stacks' melee Strikes deal 30% more damage.",
      ],
      (r) => [
        {
          kind: "strike-percent",
          strike: "melee",
          direction: "dealt",
          percent: 10 * r,
        },
      ],
    ),
  },
  {
    id: "marksmanship",
    name: "Marksmanship",
    family: "army",
    ranks: steps(
      [
        "Your stacks' shots deal 10% more damage.",
        "Your stacks' shots deal 20% more damage.",
        "Your stacks' shots deal 30% more damage, and are as strong from any distance.",
      ],
      (r) => [
        {
          kind: "strike-percent",
          strike: "shot",
          direction: "dealt",
          percent: 10 * r,
        },
        ...(r === 3 ? [{ kind: "switch", id: "sure-shot" } as const] : []),
      ],
    ),
  },
  {
    id: "bulwark",
    name: "Bulwark",
    family: "army",
    ranks: steps(
      [
        "Strikes against your stacks deal 10% less damage.",
        "Strikes against your stacks deal 20% less damage.",
        "Strikes against your stacks deal 30% less damage.",
      ],
      (r) => [
        {
          kind: "strike-percent",
          strike: "all",
          direction: "taken",
          percent: -10 * r,
        },
      ],
    ),
  },
  {
    // The extra retaliation is a battle rule (core/battle/rules.ts).
    id: "riposte",
    name: "Riposte",
    family: "army",
    ranks: steps(
      [
        "Your strongest stack can retaliate twice each round.",
        "Your two strongest stacks can retaliate twice each round.",
        "Your three strongest stacks can retaliate twice each round.",
      ],
      (r) => [{ kind: "switch", id: RIPOSTE[r - 1] as RuleSwitchId }],
    ),
  },
  {
    // Reach of "next to" abilities (core/battle/abilities.ts withinReach).
    id: "long-shadow",
    name: "Long Shadow",
    family: "army",
    ranks: steps(
      [
        "Abilities of your strongest stack that work on what is next to it reach 2 hexes.",
        "Abilities of your two strongest stacks that work on what is next to them reach 2 hexes.",
        "Abilities of all your stacks that work on what is next to them reach 2 hexes.",
      ],
      (r) => [{ kind: "switch", id: LONG_SHADOW[r - 1] as RuleSwitchId }],
    ),
  },
  {
    // The deployment phase before round 1 (core/battle/deploy.ts).
    id: "vanguard",
    name: "Vanguard",
    family: "army",
    ranks: steps(
      [
        "Before round 1 you may move your stacks around within your starting column.",
        "Before round 1 you may move your stacks around within your first 2 columns.",
        "Before round 1 you may move your stacks around within your first 3 columns.",
      ],
      (r) => [{ kind: "switch", id: VANGUARD[r - 1] as RuleSwitchId }],
    ),
  },
  {
    id: "drill-sergeant",
    name: "Drill Sergeant",
    family: "army",
    ranks: [
      {
        text: "Each of your own stacks that your Command picks, moves or makes Strike gains Fired Up 2 for 2 rounds.",
        effects: [{ kind: "switch", id: "drill-sergeant-1" }],
      },
      {
        text: "Each of your own stacks that your Command picks, moves or makes Strike gains Fired Up 2 for 2 rounds. Your Command is as strong as 5 more hero levels would make it.",
        effects: [
          { kind: "switch", id: "drill-sergeant-1" },
          { kind: "command-bonus", amount: 1 },
        ],
      },
      {
        text: "Each of your own stacks that your Command picks, moves or makes Strike gains Fired Up 2 and Shielded 3 for 2 rounds. Your Command is as strong as 5 more hero levels would make it.",
        effects: [
          { kind: "switch", id: "drill-sergeant-3" },
          { kind: "command-bonus", amount: 1 },
        ],
      },
    ],
  },
  {
    id: "silver-tongue",
    name: "Silver Tongue",
    family: "journey",
    ranks: steps(
      [
        "Hiring at outposts, stray huts and lodges costs 10% less gold. Neutral stacks with at most 10% of this army's fight value have no zone of control against this hero.",
        "Hiring at outposts, stray huts and lodges costs 20% less gold. Neutral stacks with at most 20% of this army's fight value have no zone of control against this hero.",
        "Hiring at outposts, stray huts and lodges costs 30% less gold. Neutral stacks with at most 30% of this army's fight value have no zone of control against this hero.",
      ],
      (r) => [
        { kind: "hire-discount", percent: 10 * r },
        { kind: "parley", percent: 10 * r },
      ],
    ),
  },
  {
    id: "wayfinder",
    name: "Wayfinder",
    family: "journey",
    ranks: steps(
      [
        "Adventure spells cost 10% less mana and work as if the hero had 1 more Power.",
        "Adventure spells cost 20% less mana and work as if the hero had 2 more Power.",
        "Adventure spells cost 30% less mana, work as if the hero had 3 more Power, and can each be cast twice a day.",
      ],
      (r) => [
        {
          kind: "adventure-magic",
          costPercent: -10 * r,
          power: r,
          perDay: r === 3 ? 2 : 1,
        },
      ],
    ),
  },
  {
    id: "banner",
    name: "Banner",
    family: "army",
    ranks: steps(["+1 Morale.", "+2 Morale.", "+3 Morale."], (r) => [
      { kind: "morale", amount: r },
    ]),
  },
  {
    id: "lucky-streak",
    name: "Lucky Streak",
    family: "army",
    ranks: steps(
      [
        "+1 Luck, and your strongest stack is Lucky again in round 3.",
        "+2 Luck, and your 2 strongest stacks are Lucky again in round 3.",
        "+3 Luck, and your 3 strongest stacks are Lucky again in round 3.",
      ],
      (r) => [
        { kind: "luck", amount: r },
        { kind: "round-start", rule: { act: "luck", amount: r } },
      ],
    ),
  },
  {
    id: "ambush",
    name: "Ambush",
    family: "army",
    ranks: [
      {
        text: "Your fastest stack starts each battle Hastened for 1 round.",
        effects: [AMBUSH_1()],
      },
      {
        text: "Each battle, your fastest stack starts Hastened for 1 round and your strongest stack Shielded 3 for 3 rounds.",
        effects: [AMBUSH_1(), AMBUSH_2()],
      },
      {
        text: "Each battle, your fastest stack starts Hastened for 1 round, your strongest Shielded 3 for 3 rounds, and the fastest enemy Delayed for 1 round.",
        effects: [AMBUSH_1(), AMBUSH_2(), AMBUSH_3()],
      },
    ],
  },
  {
    id: "wayfaring",
    name: "Wayfaring",
    family: "journey",
    ranks: steps(
      [
        "The hero has 10% more movement points each day.",
        "The hero has 20% more movement points each day.",
        "The hero has 30% more movement points each day.",
      ],
      (r) => [{ kind: "movement-percent", percent: 10 * r }],
    ),
  },
  {
    id: "trailcraft",
    name: "Trailcraft",
    family: "journey",
    ranks: [
      {
        text: "Land that is harder to cross than grass costs 25 fewer movement points a step, but never less than grass (100).",
        effects: [{ kind: "terrain-cost", reduce: 25 }],
      },
      {
        text: "Land that is harder to cross than grass costs 50 fewer movement points a step, but never less than grass (100).",
        effects: [{ kind: "terrain-cost", reduce: 50 }],
      },
      {
        text: "All land costs this hero only 70 movement points a step, like a road.",
        effects: [{ kind: "terrain-cost", reduce: 1000, asRoad: true }],
      },
    ],
  },
  {
    id: "lookout",
    name: "Lookout",
    family: "journey",
    ranks: steps(
      [
        "The hero sees 1 cell farther, and your shots deal 15% more damage in the first 2 rounds.",
        "The hero sees 2 cells farther, and your shots deal 30% more damage in the first 2 rounds.",
        "The hero sees 3 cells farther, and your shots deal 45% more damage in the first 2 rounds.",
      ],
      (r) => [
        { kind: "sight", amount: r },
        {
          kind: "strike-percent",
          strike: "shot",
          direction: "dealt",
          percent: 15 * r,
          rounds: 2,
        },
      ],
    ),
  },
  {
    id: "deep-wells",
    name: "Deep Wells",
    family: "journey",
    ranks: steps(
      [
        "10% more maximum mana, and 1 more mana back each day.",
        "20% more maximum mana, and 2 more mana back each day.",
        "30% more maximum mana, and 3 more mana back each day.",
      ],
      (r) => [
        { kind: "max-mana-percent", percent: 10 * r },
        { kind: "mana-regen", amount: r },
      ],
    ),
  },
  {
    id: "quick-study",
    name: "Quick Study",
    family: "journey",
    ranks: steps(
      [
        "The hero earns 10% more experience.",
        "The hero earns 20% more experience.",
        "The hero earns 30% more experience.",
      ],
      (r) => [{ kind: "xp-percent", percent: 10 * r }],
    ),
  },
  {
    id: "stewardship",
    name: "Stewardship",
    family: "journey",
    ranks: steps(
      [
        "+125 gold each day while the hero is on the map.",
        "+250 gold each day while the hero is on the map.",
        "+375 gold each day while the hero is on the map.",
      ],
      (r) => [{ kind: "income", resources: { gold: 125 * r } }],
    ),
  },
  {
    id: "packrat",
    name: "Packrat",
    family: "journey",
    ranks: [
      {
        text: "The scroll case holds 12 scrolls, and your scrolls are cast at +1 Power.",
        effects: [
          { kind: "scroll-case-size", size: 12 },
          { kind: "scroll-power", amount: 1 },
        ],
      },
      {
        text: "The scroll case holds 12 and the backpack 16; scrolls are cast at +1 Power; sites buy your artifacts and scrolls at 75% of their value.",
        effects: [
          { kind: "scroll-case-size", size: 12 },
          { kind: "scroll-power", amount: 1 },
          { kind: "backpack-size", size: 16 },
          { kind: "sell-percent", percent: 75 },
        ],
      },
      {
        text: "As rank 2, plus: the first scroll you cast each battle does not use up the round's cast.",
        effects: [
          { kind: "scroll-case-size", size: 12 },
          { kind: "scroll-power", amount: 1 },
          { kind: "backpack-size", size: 16 },
          { kind: "sell-percent", percent: 75 },
          { kind: "switch", id: "first-scroll-free" },
        ],
      },
    ],
  },
  // NAVAL 7.3 (bead bzc.154). Landing (rank 1), whirlpools (rank 2), the
  // deck gun's +15 a rank and Wet Landing (rank 3) read the rank itself
  // (core/game/naval.ts seafaringRank); sea movement and sight afloat are
  // effects, inert ashore and on maps that are not naval.
  {
    id: "seafaring",
    name: "Seafaring",
    family: "journey",
    ranks: [
      {
        text: "10% more sea movement; landing is an ordinary step, not the end of the day; your deck gun deals 15 more Harm.",
        effects: [{ kind: "sea-movement-percent", percent: 10 }],
      },
      {
        text: "20% more sea movement and 2 more sight afloat; landing is an ordinary step; whirlpools take nothing; your deck gun deals 30 more Harm.",
        effects: [
          { kind: "sea-movement-percent", percent: 20 },
          { kind: "sea-sight", amount: 2 },
        ],
      },
      {
        text: "As rank 2 with 30% more sea movement and 45 more deck gun Harm, and your army never makes a Wet Landing.",
        effects: [
          { kind: "sea-movement-percent", percent: 30 },
          { kind: "sea-sight", amount: 2 },
        ],
      },
    ],
  },
];

/**
 * Catalogue skills without a row yet, with the reason (the coverage test,
 * tests/data/catalogue-coverage.test.ts, reads this). Offers never draw
 * them.
 */
export const DEFERRED_SKILLS: Readonly<Partial<Record<SkillId, string>>> = {};

function AMBUSH_1(): HeroEffect {
  return {
    kind: "battle-start",
    rule: { side: "own", selector: "fastest", condition: "hastened", clock: 1 },
  };
}
function AMBUSH_2(): HeroEffect {
  return {
    kind: "battle-start",
    rule: {
      side: "own",
      selector: "strongest",
      condition: "shielded",
      size: 3,
      clock: 3,
    },
  };
}
function AMBUSH_3(): HeroEffect {
  return {
    kind: "battle-start",
    rule: {
      side: "enemy",
      selector: "fastest",
      condition: "delayed",
      clock: 1,
    },
  };
}

/** Implemented skills by id (a subset of SKILL_IDS until bead bzc.12). */
export const SKILLS: Readonly<Partial<Record<SkillId, SkillDef>>> =
  Object.fromEntries(ROWS.map((s) => [s.id, s]));

export function findSkill(id: string): SkillDef | undefined {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id as SkillId] : undefined;
}

/** The skill row; throws on an unknown or unimplemented id. */
export function getSkill(id: string): SkillDef {
  const def = findSkill(id);
  if (def === undefined) throw new Error(`unknown skill "${id}"`);
  return def;
}

/** The school skill of a school. */
export function schoolSkillOf(school: School): SkillDef {
  const def = ROWS.find((s) => s.school === school);
  if (def === undefined) throw new Error(`no skill for school ${school}`);
  return def;
}

/**
 * The skills a map's seeded draws may hold (tutors, scholars, witches):
 * every implemented skill in SKILL_IDS order, Seafaring only on a naval
 * map (NAVAL 7.5). Off a naval map the list is the one drawn before
 * Seafaring existed, so those draws keep their fingerprints.
 */
export function drawableSkillIds(naval: boolean): SkillId[] {
  return SKILL_IDS.filter(
    (id) => SKILLS[id] !== undefined && (naval || id !== "seafaring"),
  );
}
