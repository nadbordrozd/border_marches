/**
 * The named heroes' specials (RULES_V2 3.7, bead bzc.296): the 48 bios and
 * names, and one rules check for each special of the knack form, on the map
 * or in the battle where it acts. Hand-built states only.
 */
import { describe, expect, it } from "vitest";
import {
  activeStack,
  applyAction,
  computeBreakdown,
  createBattle,
  engineSetupFromGame,
  type BattleState,
} from "../../../src/core/battle/index.ts";
import {
  applyBattleResult,
  armyMorale,
  battleSetup,
  cloneState,
  findPath,
  manaRegen,
  moveHeroAlong,
  movementPoints,
  newHeroState,
  regeneratedMana,
  specialtyEffects,
  specialtyText,
  stepCost,
  terrainProfile,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { spellInfo } from "../../../src/core/magic/catalog.ts";
import {
  battlePageMana,
  battlePagePower,
  isBattleSpell,
  registerSpells,
  spellDef,
} from "../../../src/core/magic/index.ts";
import { parleyPercent } from "../../../src/core/game/effects.ts";
import {
  NAMED_HEROES,
  getHeroClass,
  type NamedHeroDef,
} from "../../../src/data/classes.ts";
import { HERO_LORE } from "../../../src/data/hero-lore.ts";
import { buildMap, field, gameOn, monster, ok } from "./helpers.ts";

registerSpells(); // Hushed and Fired Up are magic's condition kinds

const def = (id: string): NamedHeroDef =>
  NAMED_HEROES.find((h) => h.id === id)!;

type Army = Array<{ creature: string; count: number }>;

/** A new game's hero for `id`; `plain` is the same hero without a special. */
function heroOf(id: string, plain = false): HeroState {
  const h = newHeroState("h", def(id), 0, 0, 0);
  if (plain) h.defId = "nobody";
  return h;
}

/** The hero `id` about to fight one neutral stack, with this army. */
function intoFight(
  id: string,
  army: Army,
  foe: { creature: string; count: number },
): GameState {
  const s = cloneState(
    gameOn(field(8, 3), [monster("m", 4, 1, foe.creature, foe.count)], 1, 1),
  );
  const h = s.heroes[0]!;
  h.defId = id;
  h.heroClass = id === "nobody" ? "knight-errant" : def(id).heroClass;
  h.skills = [];
  h.army = [...army, ...Array(7).fill(null)].slice(0, 7) as HeroState["army"];
  const path = findPath(s, "hero-0", 4, 1, { ignoreFog: true })!;
  return ok(moveHeroAlong(s, "hero-0", path.steps)).state;
}

const battleOf = (s: GameState): BattleState =>
  createBattle(engineSetupFromGame(battleSetup(s)!)).state;

/** The condition `kind` on each of a side's stacks, as [creature, size, clock]. */
const bearers = (b: BattleState, side: string, kind: string) =>
  b.stacks
    .filter((s) => s.side === side)
    .flatMap((s) =>
      s.conditions
        .filter((c) => c.kind === kind)
        .map((c) => [s.creature.id, c.size, c.clock]),
    );

/** Every stack defends until `round` begins. */
function defendTo(b: BattleState, round: number): BattleState {
  let s = b;
  for (let i = 0; i < 60 && s.round < round; i++)
    s = applyAction(s, { type: "defend", stackId: activeStack(s)!.id }).state;
  expect(s.round).toBe(round);
  return s;
}

describe("bios and names of the 48", () => {
  it("every hero has a one-paragraph bio of 45 to 75 words", () => {
    expect(Object.keys(HERO_LORE).sort()).toEqual(
      NAMED_HEROES.map((h) => h.id).sort(),
    );
    for (const h of NAMED_HEROES) {
      const words = h.bio.split(/\s+/).length;
      expect(words, h.id).toBeGreaterThanOrEqual(45);
      expect(words, h.id).toBeLessThanOrEqual(75);
      expect(h.bio, h.id).not.toMatch(/[\n\u2013\u2014]| {2}/);
      expect(h.bio, h.id).toMatch(/^\S.*[.]$/);
    }
    // No two begin alike.
    const openings = NAMED_HEROES.map((h) =>
      h.bio.split(/\s+/).slice(0, 2).join(" "),
    );
    expect(new Set(openings).size).toBe(48);
  });

  it("every special has its own short name, none a hero's own name", () => {
    const names = NAMED_HEROES.map((h) => h.special);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(48);
    for (const n of names) {
      expect(n.split(" ").length, n).toBeLessThanOrEqual(4);
      expect(n.length, n).toBeLessThanOrEqual(20);
    }
  });

  it("no two heroes of a faction share a special's rules", () => {
    for (const faction of new Set(NAMED_HEROES.map((h) => h.faction))) {
      const texts = NAMED_HEROES.filter((h) => h.faction === faction).map((h) =>
        specialtyText(h.specialty),
      );
      expect(new Set(texts).size, faction).toBe(8);
    }
  });

  it("every Spell special gives its hero something, and its rules say what", () => {
    let count = 0;
    for (const h of NAMED_HEROES) {
      if (h.specialty.kind !== "spell") continue;
      count++;
      const id = h.specialty.spell;
      const own = heroOf(h.id);
      const plain = heroOf(h.id, true);
      const page = spellInfo(id);
      const learns = getHeroClass(h.heroClass).startingPage !== id;
      const power = (x: HeroState) => battlePagePower(x, id, false);
      const more = power(own) - power(plain);
      const cheaper = battlePageMana(own, id) < battlePageMana(plain, id);
      const words = (p: number) =>
        page.text(p) +
        (isBattleSpell(id) ? (spellDef(id).more?.(p) ?? "") : "");

      expect(own.pages, h.id).toContain(id);
      // The page is never the whole special, and is never claimed twice.
      expect(more > 0 || cheaper, h.id).toBe(true);
      // Extra Power counts only if the spell does more with it.
      if (more > 0)
        expect(words(power(own)), h.id).not.toBe(words(power(plain)));

      const parts = learns
        ? `Starts knowing ${page.name} and casts it`
        : `Casts ${page.name}`;
      expect(specialtyText(h.specialty), h.id).toBe(
        cheaper
          ? `${parts} for half the mana.`
          : `${parts} at +${more} Power, plus 1 more every 5 hero levels.`,
      );
      if (cheaper)
        expect(battlePageMana(own, id), h.id).toBe(Math.ceil(page.mana / 2));
      own.level = plain.level = 5;
      expect(power(own) - power(plain), h.id).toBe(cheaper ? 0 : more + 1);
    }
    expect(count).toBeGreaterThan(0);
  });

  it("every hero starts with its class's two skills at rank 1", () => {
    for (const h of NAMED_HEROES)
      expect(heroOf(h.id).skills, h.id).toEqual(
        getHeroClass(h.heroClass).startingSkills.map((id) => ({ id, rank: 1 })),
      );
  });
});

describe("knacks on the map", () => {
  it("seven heroes have one, each with effects of its own", () => {
    const knacks = NAMED_HEROES.filter((h) => h.specialty.kind === "knack");
    expect(knacks.map((h) => h.id)).toEqual([
      "aldous",
      "rosamund",
      "ignatius",
      "snagga",
      "fondant",
      "valvina",
      "orla",
    ]);
    for (const h of knacks)
      expect(specialtyEffects(h.specialty).length, h.id).toBeGreaterThan(0);
  });

  it("Roll Call: a fifth of each stack's losses comes back after a win", () => {
    const army = [
      { creature: "squire", count: 30 },
      { creature: "longbowman", count: 9 },
      { creature: "knight", count: 5 },
    ];
    const counts = (id: string): number[] => {
      const s = intoFight(id, army, { creature: "troll", count: 1 });
      const setup = battleSetup(s)!;
      const next = ok(
        applyBattleResult(s, {
          winner: "attacker",
          attacker: [18, 5, 0],
          defender: setup.defender.stacks.map(() => 0),
        }),
      ).state;
      return next.heroes[0]!.army.map((a) => a?.count ?? 0).slice(0, 3);
    };
    expect(counts("nobody")).toEqual([18, 5, 0]);
    // Lost 12, 4 and 5: 2.4, 0.8 and 1, rounded down.
    expect(counts("aldous")).toEqual([20, 5, 1]);
  });

  it("Still Waters: 2 more mana a day, and swamp at the cost of grass", () => {
    const lady = heroOf("rosamund");
    const plain = heroOf("rosamund", true);
    expect(manaRegen(lady)).toBe(manaRegen(plain) + 2);
    lady.mana = 0;
    expect(regeneratedMana(lady)).toBe(manaRegen(lady));
    const map = buildMap(field(4, 1), []);
    map.cells[1] = { terrain: "swamp", obstacle: "none", road: false };
    map.cells[2] = { terrain: "snow", obstacle: "none", road: false };
    const cost = (h: HeroState, x: number): number | null =>
      stepCost(map, terrainProfile(h), x - 1, 0, x, 0);
    expect(cost(plain, 1)).toBe(175);
    expect(cost(lady, 1)).toBe(100);
    // Other rough ground is as rough as ever.
    expect(cost(lady, 2)).toBe(cost(plain, 2));
  });

  it("Five More Minutes: 200 more movement points a day", () => {
    const fondant = heroOf("fondant");
    expect(movementPoints(fondant)).toBe(
      movementPoints(heroOf("fondant", true)) + 200,
    );
    expect(fondant.mp).toBe(fondant.maxMp);
    expect(fondant.maxMp).toBe(movementPoints(fondant));
  });

  it("Sing Along: +1 Morale, and weak guards let Orla by", () => {
    const orla = heroOf("orla");
    expect(armyMorale(orla)).toBe(armyMorale(heroOf("orla", true)) + 1);
    expect(parleyPercent(orla)).toBe(20);
    // 100 Cavemen (7000) beside 10 Goblins (600, under a fifth), then
    // beside 40 (2400, over it).
    const steps = (id: string, goblins: number): number | undefined => {
      const s = cloneState(
        gameOn(field(7, 2), [monster("m", 3, 0, "goblin", goblins)], 0, 1),
      );
      const h = s.heroes[0]!;
      h.defId = id;
      h.skills = [];
      h.army[0] = { creature: "caveman", count: 100 };
      return findPath(s, "hero-0", 6, 1, { ignoreFog: true })?.steps.length;
    };
    const free = steps("orla", 10);
    expect(free).toBe(6);
    expect(steps("nobody", 10)).not.toBe(free);
    expect(steps("orla", 40)).not.toBe(free);
  });
});

describe("knacks in battle", () => {
  it("Quiet, Please: the best enemy shooters are Hushed for rounds 1 and 2", () => {
    const army = [{ creature: "skeleton", count: 200 }];
    const shooters = { creature: "longbowman", count: 20 };
    const b = battleOf(intoFight("ignatius", army, shooters));
    const hushed = bearers(b, "defender", "hushed");
    expect(hushed).toHaveLength(1);
    expect(hushed[0]?.[2]).toBe(2);
    expect(bearers(b, "attacker", "hushed")).toEqual([]);
    expect(bearers(defendTo(b, 2), "defender", "hushed")).toHaveLength(1);
    expect(bearers(defendTo(b, 3), "defender", "hushed")).toEqual([]);
    // Without him, or against an army that does not shoot: nothing.
    expect(
      bearers(
        battleOf(intoFight("nobody", army, shooters)),
        "defender",
        "hushed",
      ),
    ).toEqual([]);
    const walkers = { creature: "goblin", count: 20 };
    expect(
      bearers(
        battleOf(intoFight("ignatius", army, walkers)),
        "defender",
        "hushed",
      ),
    ).toEqual([]);
  });

  it("Strong Tea: the three weakest stacks start Fired Up 3 for 3 rounds", () => {
    const b = battleOf(
      intoFight(
        "snagga",
        [
          { creature: "ogre", count: 4 },
          { creature: "goblin", count: 10 },
          { creature: "bomb-chucker", count: 2 },
          { creature: "wolf-rider", count: 3 },
        ],
        { creature: "troll", count: 4 },
      ),
    );
    expect(bearers(b, "attacker", "fired-up")).toEqual([
      ["goblin", 3, 3],
      ["bomb-chucker", 3, 3],
      ["wolf-rider", 3, 3],
    ]);
    const goblins = b.stacks.find((s) => s.creature.id === "goblin")!;
    const strike = computeBreakdown({
      state: b,
      attacker: goblins,
      defender: b.stacks.find((s) => s.side === "defender")!,
      kind: "melee",
      hexesMoved: 0,
    });
    expect(strike.attackModifiers).toContainEqual(
      expect.objectContaining({ label: "Fired Up", amount: 3 }),
    );
    expect(bearers(defendTo(b, 4), "attacker", "fired-up")).toEqual([]);
  });

  it("Warm Boilers: the two strongest stacks start with Steam 1, which Stoke grows", () => {
    const b = battleOf(
      intoFight(
        "valvina",
        [
          { creature: "tinker", count: 5 },
          { creature: "steam-tank", count: 3 },
          { creature: "mortar", count: 3 },
        ],
        { creature: "troll", count: 4 },
      ),
    );
    expect(bearers(b, "attacker", "steam")).toEqual([
      ["steam-tank", 1, null],
      ["mortar", 1, null],
    ]);
    const tank = b.stacks.find((s) => s.creature.id === "steam-tank")!;
    const strike = computeBreakdown({
      state: b,
      attacker: tank,
      defender: b.stacks.find((s) => s.side === "defender")!,
      kind: "melee",
      hexesMoved: 0,
    });
    expect(
      strike.abilityMultipliers
        .filter((m) => m.label.startsWith("Steam"))
        .map((m) => m.percent),
    ).toEqual([150]);
    // Deepforge natives stoke when they Defend: it grows to 3 and no more.
    const later = bearers(defendTo(b, 5), "attacker", "steam");
    expect(later).toContainEqual(["steam-tank", 3, null]);
  });
});
