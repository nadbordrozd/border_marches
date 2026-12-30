/**
 * Shared parts of creature abilities (docs/design/CREATURES_V3.md 3.8 and
 * "As built"): splash, breath, pierce and adjacent bonus, and the rules two
 * creatures have under their own names (drain, soft first blow, bully).
 * Each returns the hooks to spread into an {@link AbilityDef}:
 *
 *   registerAbility({
 *     id: "wail", name: "Wail", description: "...",
 *     ...splash({ label: "Wail", on: "shot" }),
 *   });
 *
 * The engine primitives (strikes twice, retaliates twice, first strike,
 * strike and return) are plain flags of {@link AbilityDef} instead.
 */

import { isAlive } from "./abilities.ts";
import {
  directionToward,
  hexDistance,
  inBounds,
  isAdjacent,
  neighbors,
  sameHex,
  stepHex,
} from "./hex.ts";
import type { Hex } from "./hex.ts";
import type { AbilityDef, Effects } from "./registry.ts";
import { abilityReach } from "./rules.ts";
import type {
  BattleStack,
  BattleState,
  FlatModifier,
  StackId,
  StrikeKind,
} from "./types.ts";

/** Which of the owner's own attacks an area part goes with. */
export type AttackKind = "melee" | "shot" | "attack";

const goesWith = (on: AttackKind, kind: StrikeKind): boolean =>
  (kind === "melee" || kind === "shot") && (on === "attack" || on === kind);

type AreaParts = Pick<AbilityDef, "onStrike" | "strikeArea" | "aiAreaPercent">;

/**
 * After the owner's attack on a target, a Strike at `percent` on every
 * enemy stack standing on the hexes `area` names (never a friend). A shot's
 * extra Strikes are shots (Bony halves them); a melee attack's are not
 * retaliated. Retaliations and other rules' Strikes do not spread.
 */
function areaStrike(
  label: string,
  on: AttackKind,
  percent: number,
  area: (from: Hex, target: Hex) => Hex[],
): AreaParts {
  return {
    aiAreaPercent: percent,
    strikeArea(from, target, kind) {
      return goesWith(on, kind) ? area(from, target).filter(inBounds) : [];
    },
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || !goesWith(on, ctx.kind)) return null;
      const me = owner.id;
      const target = ctx.defender.id;
      const centre = ctx.defender.hex;
      const hexes = area(ctx.attacker.hex, centre);
      const kind = ctx.kind === "shot" ? "shot" : "special";
      return (fx) => {
        if (!fx.isAlive(me)) return;
        const side = fx.sideOf(me);
        const hit = fx.state.stacks
          .filter(
            (s) =>
              isAlive(s) &&
              s.id !== me &&
              s.id !== target &&
              fx.sideOf(s.id) !== side &&
              hexes.some((h) => sameHex(h, s.hex)),
          )
          .map((s) => s.id);
        for (const other of hit) {
          if (!fx.isAlive(me)) return;
          if (!fx.isAlive(other)) continue;
          fx.strike(me, other, {
            kind,
            percent,
            label,
            area: { centre, side },
          });
        }
      };
    },
  };
}

export interface SplashOptions {
  /** The name shown on the extra Strikes' multiplier. */
  readonly label: string;
  readonly on: AttackKind;
  /** Of the damage a full Strike would do. Default 50. */
  readonly percent?: number;
  /**
   * "target" (default): the enemies next to the stack attacked (Wail,
   * Shellburst). "self": the enemies next to the attacker (Cleave).
   */
  readonly around?: "target" | "self";
}

/** Splash: the attack also strikes the enemies next to the target. */
export function splash(o: SplashOptions): AreaParts {
  const around = o.around ?? "target";
  return areaStrike(o.label, o.on, o.percent ?? 50, (from, target) => {
    const [centre, other] =
      around === "target" ? [target, from] : [from, target];
    return neighbors(centre).filter((h) => !sameHex(h, other));
  });
}

export interface BreathOptions {
  readonly label: string;
  /** Default "melee". */
  readonly on?: AttackKind;
  /** Of the damage a full Strike would do. Default 100. */
  readonly percent?: number;
}

/**
 * Breath: the attack also strikes the enemy on the hex behind the target,
 * in a straight line from the attacker.
 */
export function breath(o: BreathOptions): AreaParts {
  return areaStrike(
    o.label,
    o.on ?? "melee",
    o.percent ?? 100,
    (from, target) => [stepHex(target, directionToward(from, target))],
  );
}

/**
 * Knock back: the owner's attack pushes the stack struck `n` hexes directly
 * away before it can strike back (Gore, Boom Stick). Its attack only: not a
 * retaliation, a Command's or a rule's Strike.
 */
export function knockBack(
  n: number,
): Pick<AbilityDef, "aiAttackPush" | "onStrike"> {
  return {
    aiAttackPush: n,
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || ctx.kind !== "melee") return null;
      if (ctx.run === undefined) return null;
      if (!isAdjacent(ctx.attacker.hex, ctx.defender.hex)) return null;
      const target = ctx.defender.id;
      return (fx) => {
        if (!fx.isAlive(target) || !fx.isAlive(owner.id)) return;
        fx.push(target, fx.stack(owner.id).hex, n);
      };
    },
  };
}

/**
 * Pierce: the owner's Strikes ignore `percent` of the Defense the target
 * would have (rounded down, before Defend). The preview names it after the
 * ability.
 */
export function pierce(percent = 50): Pick<AbilityDef, "ignoresDefense"> {
  return { ignoresDefense: percent };
}

export interface AdjacentBonusOptions {
  /** The ability's id. */
  readonly id: string;
  /** The modifier's name in the preview. */
  readonly label: string;
  /**
   * "attack": when the owner strikes, counted next to its target (Gang
   * Up). "defense": when the owner is struck, counted next to itself
   * (Shield Wall).
   */
  readonly stat: "attack" | "defense";
  /** Added for each counted stack. */
  readonly per: number;
  /** The most it adds. */
  readonly max: number | ((state: BattleState, owner: BattleStack) => number);
  /**
   * Which other stacks of the owner's side count. Default: those with this
   * same ability (a faction trait every native has).
   */
  readonly counts?: (ally: BattleStack, owner: BattleStack) => boolean;
  /** Long Shadow stretches it (creature abilities; not faction traits). */
  readonly longShadow?: boolean;
}

/** A flat Attack or Defense bonus per friendly stack next to a stack. */
export function adjacentBonus(
  o: AdjacentBonusOptions,
): Pick<
  AbilityDef,
  "attackModifier" | "defenseModifier" | "standingDefense" | "aiPileOn"
> {
  const counts =
    o.counts ?? ((ally: BattleStack) => ally.creature.abilities.includes(o.id));
  const bonus = (
    state: BattleState,
    owner: BattleStack,
    centre: BattleStack,
  ): FlatModifier | null => {
    const reach = o.longShadow === true ? abilityReach(state, owner) : 1;
    const n = state.stacks.filter((s) => {
      if (s.id === owner.id || s.side !== owner.side || !isAlive(s))
        return false;
      const d = hexDistance(s.hex, centre.hex);
      return d >= 1 && d <= reach && counts(s, owner);
    }).length;
    const max = typeof o.max === "number" ? o.max : o.max(state, owner);
    const amount = Math.min(max, n * o.per);
    return amount > 0 ? { source: o.id, label: o.label, amount } : null;
  };
  return o.stat === "attack"
    ? {
        ...(typeof o.max === "number"
          ? { aiPileOn: { per: o.per, max: o.max, counts } }
          : {}),
        attackModifier: (ctx, owner) =>
          owner.id === ctx.attacker.id
            ? bonus(ctx.state, owner, ctx.defender)
            : null,
      }
    : {
        standingDefense: true,
        defenseModifier: (ctx, owner) =>
          owner.id === ctx.defender.id
            ? bonus(ctx.state, owner, ctx.defender)
            : null,
      };
}

/**
 * A stack heals `x` HP from an enemy's wounds, reviving: Life Drain, Blood
 * Thirst, the Bloodstone Ring, Leech Line and The Long Night all heal
 * through here, so Bloodletting (twice as much) and Thicker than Water
 * (3 Attack each time, up to 9, for 3 rounds) serve every one of them.
 */
export function healFromWounds(fx: Effects, id: StackId, x: number): number {
  if (x <= 0 || !fx.isAlive(id)) return 0;
  const side = fx.sideOf(id);
  const healed = fx.heal(id, fx.hasRule(side, "bloodletting") ? 2 * x : x, {
    revive: true,
  });
  if (healed > 0 && fx.hasRule(side, "thicker-than-water")) {
    const old = fx.stack(id).conditions.find((c) => c.kind === "fired-up");
    fx.addCondition(id, { kind: "fired-up", size: 3, clock: 3 });
    if (old !== undefined) fx.feedCondition(id, old.uid, 3);
  }
  return healed;
}

/**
 * Drain: the owner heals half the damage its Strikes of these kinds deal,
 * reviving its fallen (Life Drain: every one; Bloodsucker: its attacks).
 */
export function drain(
  kinds: readonly StrikeKind[] = ["melee"],
): Pick<AbilityDef, "onStrike" | "drains"> {
  return {
    drains: (_state, _owner, kind) => kinds.includes(kind),
    onStrike(ctx, owner) {
      if (owner.id !== ctx.attacker.id || !kinds.includes(ctx.kind))
        return null;
      return (fx) => {
        const cause = fx.cause;
        const dealt =
          cause !== null && cause.type === "damage"
            ? cause.redirectedTo === null
              ? cause.hpLost
              : cause.damage
            : 0;
        healFromWounds(fx, owner.id, Math.floor(dealt / 2));
      };
    },
  };
}

/**
 * The first melee Strike on the owner each round, an attack or a
 * retaliation, deals half damage (Chewy, Blubber).
 */
export function softFirstBlow(
  id: string,
  label: string,
): Pick<AbilityDef, "damageMultiplier"> {
  return {
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.defender.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "retaliation") return null;
      return owner.meleeStruckRound === ctx.state.round
        ? null
        : { source: id, label, percent: 50 };
    },
  };
}

/**
 * The owner's Strikes deal `percent` against a stack with fewer creatures
 * than it was deployed with (Blood in the Water, Bully).
 */
export function againstTheHurt(
  id: string,
  label: string,
  percent = 150,
): Pick<AbilityDef, "damageMultiplier"> {
  return {
    damageMultiplier(ctx, owner) {
      if (owner.id !== ctx.attacker.id) return null;
      const d = ctx.defender;
      if (d.count >= d.initialCount) return null;
      return { source: id, label, percent };
    },
  };
}
