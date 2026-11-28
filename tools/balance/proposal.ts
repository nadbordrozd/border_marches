/**
 * The roster docs/design/CREATURES_V3.md proposes, as a PROTOTYPE for the
 * duel tool (bead border_marches-bzc.180). Nothing here changes the game:
 * the abilities are registered with "v3:" ids only inside the tool's own
 * process, through the engine's registry hooks.
 *
 * Approximations where the design needs an engine primitive that does not
 * exist yet:
 *
 * - Retaliates twice: emulated as unlimited retaliation (slightly strong).
 * - Strikes twice: the second Strike is a reaction, so both land before the
 *   retaliation (slightly strong).
 * - First Strike (Notary, Lagoon Lurker): not emulated; neither is in a
 *   guard set.
 * - Drills are not prototyped.
 * - Rise Again with a third of the health: patched onto the state after the
 *   engine's own get-up (fight.ts, `getUpByHealth`).
 */
import {
  ability,
  hexDistance,
  isAdjacent,
  registerAbility,
  stepHex,
  sameHex,
} from "../../src/core/battle/index.ts";
import type {
  AbilityDef,
  BattleCreatureStats,
  BattleStack,
  BattleState,
  Effects,
} from "../../src/core/battle/index.ts";
import { CREATURES } from "../../src/data/creatures.ts";
import type { Faction, Rules, Unit } from "./units.ts";

// ---------------------------------------------------------------------------
// Prototype abilities

const alive = (s: BattleStack): boolean => s.count > 0;

const has = (s: BattleStack, id: string): boolean =>
  s.creature.abilities.includes(id);

function define(
  id: string,
  rest: Omit<AbilityDef, "id" | "name" | "description">,
): void {
  registerAbility({ id, name: id, description: id, ...rest });
}

/** Living enemies of `owner` next to `hex`, except `skip`. */
function enemiesNear(
  state: BattleState,
  owner: BattleStack,
  centre: BattleStack,
  skip: string,
): string[] {
  return state.stacks
    .filter(
      (s) =>
        alive(s) &&
        s.id !== skip &&
        s.side !== owner.side &&
        isAdjacent(s.hex, centre.hex),
    )
    .map((s) => s.id);
}

function both(fx: Effects, a: string, b: string): boolean {
  return fx.isAlive(a) && fx.isAlive(b);
}

let registered = false;

function register(): void {
  if (registered) return;
  registered = true;

  // --- Faction traits ------------------------------------------------------
  // Realm, Shield Wall.
  define("v3:shield-wall", {
    defenseModifier(ctx, owner) {
      if (owner.id !== ctx.defender.id) return null;
      const n = ctx.state.stacks.filter(
        (s) =>
          alive(s) &&
          s.id !== owner.id &&
          s.side === owner.side &&
          has(s, "v3:shield-wall") &&
          isAdjacent(s.hex, owner.hex),
      ).length;
      const amount = Math.min(6, 3 * n);
      return amount > 0
        ? { source: "v3:shield-wall", label: "Shield Wall", amount }
        : null;
    },
  });
  // Horde, Gang Up.
  define("v3:gang-up", {
    attackModifier(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      const n = ctx.state.stacks.filter(
        (s) =>
          alive(s) &&
          s.id !== owner.id &&
          s.side === owner.side &&
          has(s, "v3:gang-up") &&
          isAdjacent(s.hex, ctx.defender.hex),
      ).length;
      const amount = Math.min(9, 3 * n);
      return amount > 0
        ? { source: "v3:gang-up", label: "Gang Up", amount }
        : null;
    },
  });

  // --- Creature abilities --------------------------------------------------
  define("v3:shield-bearer", {
    damageMultiplier(ctx, owner) {
      const d = ctx.defender;
      if (ctx.kind !== "shot" || owner.id === d.id || owner.side !== d.side)
        return null;
      return isAdjacent(owner.hex, d.hex)
        ? {
            source: "v3:shield-bearer",
            label: "Shield Bearer",
            percent: 50,
            stackKey: "v3:shield-bearer",
          }
        : null;
    },
  });
  define("v3:twice", {
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "shot") return null;
      const target = ctx.defender.id;
      const kind = ctx.kind;
      return (fx) => {
        if (!both(fx, owner.id, target)) return;
        if (kind === "shot" && !fx.spendShot(owner.id)) return;
        fx.strike(owner.id, target, { kind, label: "Second strike" });
      };
    },
  });
  define("v3:retaliates-twice", { unlimitedRetaliation: true });
  define("v3:return", { walkAfterAttack: 12 });
  define("v3:splash", {
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "shot") return null;
      const others = enemiesNear(
        ctx.state,
        owner,
        ctx.defender,
        ctx.defender.id,
      );
      return (fx) => {
        for (const id of others)
          if (both(fx, owner.id, id))
            fx.strike(owner.id, id, { percent: 50, label: "Splash" });
      };
    },
  });
  define("v3:breath", {
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      const from = ctx.attacker.hex;
      const to = ctx.defender.hex;
      let behind = null;
      for (let dir = 0; dir < 6; dir++)
        if (sameHex(stepHex(from, dir), to)) behind = stepHex(to, dir);
      if (behind === null) return null;
      const hit = ctx.state.stacks.find(
        (s) => alive(s) && s.side !== owner.side && sameHex(s.hex, behind),
      );
      if (hit === undefined) return null;
      return (fx) => {
        if (both(fx, owner.id, hit.id))
          fx.strike(owner.id, hit.id, { label: "Breath" });
      };
    },
  });
  define("v3:covering-fire", {
    onStrike(ctx, owner) {
      if (ctx.kind !== "melee") return null;
      const a = ctx.attacker;
      const d = ctx.defender;
      if (d.id === owner.id || d.side !== owner.side || a.side === owner.side)
        return null;
      if (hexDistance(owner.hex, d.hex) !== 1 || owner.shotsLeft <= 0)
        return null;
      return (fx) => {
        if (!both(fx, owner.id, a.id) || !fx.spendShot(owner.id)) return;
        fx.strike(owner.id, a.id, {
          kind: "shot",
          percent: 50,
          label: "Covering Fire",
        });
      };
    },
  });
  define("v3:dirty-fighting", {
    preventsRetaliation(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return false;
      return ctx.state.stacks.some(
        (s) =>
          alive(s) &&
          s.id !== owner.id &&
          s.side === owner.side &&
          has(s, "v3:gang-up") &&
          isAdjacent(s.hex, ctx.defender.hex),
      );
    },
  });
  define("v3:smash", {
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      return ctx.defender.retaliatedThisRound
        ? { source: "v3:smash", label: "Smash", percent: 150 }
        : null;
    },
  });
  define("v3:pierce", {
    defenseModifier(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      const amount = -Math.floor(ctx.defender.creature.defense / 2);
      return amount < 0
        ? { source: "v3:pierce", label: "Pierce", amount }
        : null;
    },
  });
  define("v3:alight", {
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind === "retaliation")
        return null;
      const target = ctx.defender.id;
      return (fx) => {
        if (fx.isAlive(target))
          fx.addCondition(target, {
            kind: "burning",
            size: Math.min(15, ctx.attacker.count),
            clock: 2,
            source: owner.id,
          });
      };
    },
  });
  // Fail early on a misspelt engine ability.
  for (const id of Object.values(ROWS).flatMap((r) => r.flatMap((x) => x.a)))
    ability(id);
}

// ---------------------------------------------------------------------------
// The proposed numbers

interface Row {
  readonly id: string;
  readonly hp: number;
  /** Attack, Defense, damage, Speed, shots. */
  readonly s: readonly [number, number, number, number, number];
  readonly growth: number;
  /** Gold, then wood, ore, essence. */
  readonly cost: readonly [number, number, number, number];
  readonly a: readonly string[];
}

const row = (
  id: string,
  hp: number,
  s: Row["s"],
  growth: number,
  cost: Row["cost"],
  a: readonly string[],
): Row => ({ id, hp, s, growth, cost, a });

export const TRAITS: Readonly<Record<Faction, string>> = {
  humans: "v3:shield-wall",
  undead: "not-done-yet",
  goblins: "v3:gang-up",
  candy: "sticky",
  dwarves: "stoke",
};

export const ROWS: Readonly<Record<Faction, readonly Row[]>> = {
  humans: [
    row("squire", 11, [4, 5, 2, 5, 0], 14, [45, 0, 0, 0], ["v3:shield-bearer"]),
    row(
      "longbowman",
      14,
      [7, 4, 3, 4, 12],
      9,
      [115, 0, 0, 0],
      ["v3:covering-fire"],
    ),
    row(
      "man-at-arms",
      24,
      [8, 9, 5, 5, 0],
      7,
      [220, 0, 0, 0],
      ["v3:retaliates-twice"],
    ),
    row("friar", 45, [11, 10, 9, 5, 0], 4, [400, 0, 0, 0], []),
    row("knight", 85, [15, 14, 15, 8, 0], 2, [1100, 0, 0, 0], ["charge"]),
    row(
      "dragonslayer",
      180,
      [19, 19, 30, 6, 0],
      1,
      [2600, 0, 0, 1],
      ["stand-fast"],
    ),
  ],
  undead: [
    row("skeleton", 10, [5, 4, 2, 4, 0], 15, [42, 0, 0, 0], ["bony"]),
    row("ghoul", 18, [6, 5, 2, 6, 0], 9, [115, 0, 0, 0], ["v3:twice"]),
    row("banshee", 20, [8, 5, 5, 5, 8], 7, [220, 0, 0, 0], ["v3:splash"]),
    row("gravecaller", 46, [11, 10, 9, 5, 0], 4, [400, 0, 0, 0], []),
    row(
      "vampire",
      80,
      [14, 13, 14, 8, 0],
      2,
      [1150, 0, 0, 0],
      ["drain", "mist"],
    ),
    row("late-king", 150, [19, 18, 30, 6, 0], 1, [2600, 0, 0, 1], ["terror"]),
  ],
  goblins: [
    row("goblin", 7, [4, 2, 2, 5, 0], 20, [30, 0, 0, 0], ["v3:dirty-fighting"]),
    row("bomb-chucker", 13, [6, 3, 3, 4, 8], 10, [100, 0, 0, 0], ["v3:splash"]),
    row("wolf-rider", 21, [7, 5, 4, 8, 0], 8, [200, 0, 0, 0], ["worry"]),
    row("boomshaman", 42, [10, 8, 9, 5, 0], 4, [380, 0, 0, 0], []),
    row("ogre", 100, [14, 13, 17, 5, 0], 2, [1100, 0, 0, 0], ["v3:smash"]),
    row(
      "orc-warboss",
      185,
      [18, 16, 31, 6, 0],
      1,
      [2600, 0, 2, 0],
      ["many-arms"],
    ),
  ],
  candy: [
    row(
      "gingerbread-man",
      10,
      [4, 3, 2, 6, 0],
      15,
      [42, 0, 0, 0],
      ["v3:return"],
    ),
    row(
      "peppermint-archer",
      11,
      [7, 3, 3, 5, 10],
      9,
      [115, 0, 0, 0],
      ["sitting-ducks"],
    ),
    row("taffy-wrangler", 19, [8, 6, 5, 6, 0], 7, [210, 0, 0, 0], ["terror"]),
    row("sugarplum", 54, [11, 10, 10, 6, 0], 4, [400, 0, 0, 0], []),
    row("gummy-bear", 85, [13, 14, 14, 4, 0], 2, [1100, 0, 0, 0], ["chewy"]),
    row(
      "rock-candy-dragon",
      170,
      [19, 17, 30, 7, 0],
      1,
      [2700, 0, 0, 1],
      ["rotors", "v3:breath"],
    ),
  ],
  dwarves: [
    row("tinker", 10, [4, 5, 2, 4, 0], 14, [44, 0, 0, 0], ["patch-up"]),
    row("rivet-gunner", 12, [6, 4, 3, 4, 8], 9, [115, 0, 0, 0], ["hot-rivets"]),
    row(
      "gyrocopter",
      20,
      [8, 5, 5, 7, 0],
      7,
      [220, 0, 0, 0],
      ["rotors", "spotter"],
    ),
    row("mortar", 36, [10, 9, 8, 4, 6], 4, [420, 0, 0, 0], ["v3:splash"]),
    row("steam-tank", 105, [14, 16, 15, 4, 0], 2, [1100, 0, 1, 0], ["ram"]),
    row("ironclad", 135, [17, 17, 24, 4, 8], 1, [2500, 0, 2, 1], ["turret"]),
  ],
};

/** The casters' single page (activated abilities stay the minority). */
const PAGE: Readonly<Record<string, string>> = {
  friar: "mend",
  gravecaller: "second-shift",
  boomshaman: "thunderclap",
  sugarplum: "late-bell",
};

/** Proposed: a neutral shooter carries this many shots at most. */
export const NEUTRAL_SHOTS = 4;

/** Proposed: the generator places this share of a shooting guard's count. */
export const SHOOTER_GUARD_SCALE = 0.75;

/** Neutral guards: today's numbers, the proposed abilities. */
export const NEUTRAL_ABILITIES: Readonly<Record<string, readonly string[]>> = {
  bellhop: ["v3:retaliates-twice"],
  "whipping-boy": ["v3:retaliates-twice"],
  gremlin: ["v3:return"],
  lamplighter: ["v3:alight"],
  newsie: ["v3:twice"],
  notary: [],
  crooner: ["croon"],
  "bog-leech": ["drain"],
  "loan-shark": ["v3:twice"],
  winder: ["dead-weight"],
  groundskeeper: ["tend"],
  rigger: ["turret"],
  gumshoe: ["venom"],
  "deep-sea-diver": ["bony"],
  sexton: ["night-shift"],
  "lagoon-lurker": [],
  "fire-eater": ["v3:breath"],
  "rime-walrus": ["chewy"],
  "tin-titan": ["shield-wall"],
  "prize-pumpkin": ["regenerate"],
  "beanstalk-giant": ["giant-stomp"],
};

const RESOURCE = [1, 150, 150, 400] as const;

function unitOf(faction: Faction, r: Row): Unit {
  const def = CREATURES[r.id as keyof typeof CREATURES];
  if (def === undefined) throw new Error(`no creature ${r.id}`);
  const [attack, defense, damage, speed, shots] = r.s;
  const page = PAGE[r.id];
  const stats: BattleCreatureStats = {
    id: r.id,
    name: def.name,
    tier: def.tier,
    hp: r.hp,
    attack,
    defense,
    damage,
    speed,
    ...(shots > 0 ? { shots } : {}),
    abilities: [...r.a, TRAITS[faction]],
    tags: {
      // Every Restless creature can rise, so the Banshee leaves remains.
      remains: r.id === "banshee" ? "corpse" : (def.tags?.remains ?? "corpse"),
      cannotBear: [...(def.tags?.cannotBear ?? [])],
    },
    ...(page !== undefined
      ? {
          caster: {
            pages: [page],
            castPower: 1,
            castDivisor: 2,
            castCap: 8,
          },
        }
      : {}),
  };
  return {
    stats,
    growth: r.growth,
    price: r.cost.reduce((t, n, i) => t + n * (RESOURCE[i] as number), 0),
    native: true,
  };
}

export function proposedRules(
  rows: Readonly<Record<Faction, readonly Row[]>> = ROWS,
): Rules {
  register();
  return {
    id: "proposed",
    roster: (f) => rows[f].map((r) => unitOf(f, r)),
    neutral(id) {
      const def = CREATURES[id as keyof typeof CREATURES];
      const abilities = NEUTRAL_ABILITIES[id];
      if (def === undefined || abilities === undefined)
        throw new Error(`no neutral ${id}`);
      return {
        stats: {
          id,
          name: def.name,
          tier: def.tier,
          hp: def.hp,
          attack: def.attack,
          defense: def.defense,
          damage: def.damage,
          speed: def.speed,
          ...(def.shots > 0
            ? { shots: Math.min(NEUTRAL_SHOTS, def.shots) }
            : {}),
          abilities: [...abilities],
          ...(def.tags
            ? {
                tags: {
                  remains: def.tags.remains,
                  cannotBear: [...def.tags.cannotBear],
                },
              }
            : {}),
          ...(def.caster
            ? { caster: { ...def.caster, pages: [...def.caster.pages] } }
            : {}),
        },
        growth: 0,
        price: 0,
        native: false,
      };
    },
    startRules: () => [],
    risenStay: true,
    shooterGuardScale: SHOOTER_GUARD_SCALE,
  };
}
