/**
 * The condition and ground kinds of CONTENT_SPELLS.md section 2 that are
 * not engine-standard, and the two summoned creatures (Seedling, Shade) of
 * CONTENT_CREATURES.md section 4 with their death abilities.
 *
 * {@link registerMagicKinds} registers them once; it is idempotent.
 */

import {
  hasAbility,
  hasConditionKind,
  hasGroundKind,
  registerAbility,
  registerConditionKind,
  registerGroundKind,
} from "../battle/index.ts";
import type {
  BattleCreatureStats,
  ConditionKindDef,
  Effects,
  GroundKindDef,
  StackId,
} from "../battle/index.ts";
import { healFromWounds } from "../battle/creature-abilities.ts";
import {
  adjacentStacks,
  hasRule,
  nearestStack,
  otherSide,
} from "../battle/rules.ts";
import { STRAY_ABILITY_TEXT } from "../../data/strays.ts";

function clockText(clock: number | null): string {
  return clock === null
    ? "until the battle ends"
    : `for ${clock} round${clock === 1 ? "" : "s"}`;
}

/**
 * A debt (Reckoning, Appointment) falls due on a stack. Joint and Several:
 * the stacks of its side next to it each pay as much.
 */
export function fallDue(
  fx: Effects,
  id: StackId,
  harm: number,
  options: Parameters<Effects["harm"]>[2] = {},
): void {
  if (!fx.isAlive(id)) return;
  const side = fx.sideOf(id);
  const payers = [id];
  if (fx.hasRule(otherSide(side), "joint-and-several"))
    for (const s of adjacentStacks(
      fx.state.stacks,
      fx.stack(id).hex,
      (x) => x.side === side,
    ))
      payers.push(s.id);
  for (const p of payers) fx.harm(p, harm, options);
}

/** The fourteen new condition kinds (CONTENT_SPELLS 2.1). */
export const MAGIC_CONDITION_KINDS: readonly ConditionKindDef[] = [
  {
    id: "mending",
    name: "Mending",
    school: "bloom",
    polarity: "boon",
    defaultClock: 3,
    text: (c) =>
      `Heals ${c.size} HP at its turn start, reviving, ${clockText(c.clock)}.`,
    onTurnStart(fx, holder, c) {
      const side = fx.sideOf(holder);
      // Green Thumb: Mending heals half again as much.
      const x = fx.hasRule(side, "green-thumb")
        ? Math.floor((c.size * 3) / 2)
        : c.size;
      fx.heal(holder, x, { revive: true });
    },
  },
  {
    id: "thorned",
    name: "Thorned",
    school: "bloom",
    polarity: "boon",
    defaultClock: 3,
    text: (c) =>
      `A stack striking it in melee takes ${c.size} Harm, ${clockText(c.clock)}.`,
    onStruck(ctx, holder, c) {
      if (holder.id !== ctx.defender.id) return null;
      const side = holder.side;
      // Burr: Thorned also answers shots.
      const answers =
        ctx.kind === "melee" ||
        ctx.kind === "retaliation" ||
        (ctx.kind === "shot" && hasRule(ctx.state, side, "burr"));
      if (!answers) return null;
      const striker = ctx.attacker.id;
      return (fx) => {
        const dealt = fx.harm(striker, c.size);
        if (dealt <= 0 || !fx.isAlive(striker)) return;
        // Briar Patch: the striker is Venomed.
        if (fx.hasRule(side, "briar-patch"))
          fx.addCondition(striker, {
            kind: "venomed",
            size: 2,
            clock: 2,
          });
      };
    },
  },
  {
    id: "ripening",
    name: "Ripening",
    school: "bloom",
    polarity: "boon",
    defaultClock: 3,
    text: (c) =>
      `Its Strikes deal ${c.size}% more damage, rising by 10% at each of its turn starts (up to ${c.maxSize}%), ${clockText(c.clock)}.`,
    strikeMultiplier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id) return null;
      return { source: "ripening", label: "Ripening", percent: 100 + c.size };
    },
    onTurnStart(fx, holder, c) {
      // Harvest: Ripening grows by 20 instead of 10.
      const grow = fx.hasRule(fx.sideOf(holder), "harvest") ? 20 : 10;
      fx.feedCondition(holder, c.uid, grow);
    },
  },
  {
    id: "scapegoat",
    name: "Scapegoat",
    school: "accord",
    polarity: "boon",
    link: "redirect",
    defaultClock: 3,
    text: (c) =>
      `Damage to this stack goes to the far end as Harm, ${clockText(c.clock)}.`,
  },
  {
    id: "shielded",
    name: "Shielded",
    school: "accord",
    polarity: "boon",
    defaultClock: 3,
    text: (c) => `+${c.size} Defense ${clockText(c.clock)}.`,
    defenseModifier(ctx, holder, c) {
      if (holder.id !== ctx.defender.id || c.size === 0) return null;
      // The Gumshoes' Dead to Rights: their shots ignore Shielded.
      if (
        ctx.kind === "shot" &&
        ctx.attacker.creature.abilities.includes("dead-to-rights")
      )
        return null;
      return { source: "shielded", label: "Shielded", amount: c.size };
    },
  },
  {
    id: "warded",
    name: "Warded",
    school: "accord",
    polarity: "boon",
    defaultClock: 3,
    text: (c) =>
      `It takes ${Math.min(75, c.size)}% less Harm ${clockText(c.clock)}.`,
    harmTakenPercent: (_h, c) => 100 - Math.min(75, c.size),
  },
  {
    id: "mollified",
    name: "Mollified",
    school: "accord",
    polarity: "bane",
    defaultClock: 3,
    text: (c) =>
      `Its Strikes deal ${Math.min(75, c.size)}% less damage ${clockText(c.clock)}.`,
    strikeMultiplier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id) return null;
      return {
        source: "mollified",
        label: "Mollified",
        percent: 100 - Math.min(75, c.size),
      };
    },
  },
  {
    id: "quickened",
    name: "Quickened",
    school: "clock",
    polarity: "boon",
    defaultClock: 2,
    text: (c) => `+${c.size} Speed ${clockText(c.clock)}.`,
    speedModifier: (_h, c) => c.size,
    // Quickstep: also Attack equal to twice the size.
    attackModifier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id || c.size === 0) return null;
      if (!hasRule(ctx.state, holder.side, "quickstep")) return null;
      return { source: "quickstep", label: "Quickstep", amount: 2 * c.size };
    },
  },
  {
    id: "slowed",
    name: "Slowed",
    school: "clock",
    polarity: "bane",
    defaultClock: 2,
    text: (c) => `-${c.size} Speed (never below 1) ${clockText(c.clock)}.`,
    speedModifier: (_h, c) => -c.size,
  },
  {
    id: "reckoning",
    name: "Reckoning",
    school: "hush",
    polarity: "bane",
    defaultClock: 3,
    text: (c) =>
      `A debt: takes ${c.size} Harm when the clock runs out (${clockText(c.clock)}).`,
    onTurnStart(fx, holder, c) {
      // Compound Interest: a Reckoning on an enemy of the rule's side grows
      // by half (at most to three times its size, as every condition).
      const foes = otherSide(fx.sideOf(holder));
      if (fx.hasRule(foes, "compound-interest"))
        fx.feedCondition(holder, c.uid);
    },
    onExpire(fx, holder, c) {
      const side = fx.sideOf(holder);
      const hex = fx.stack(holder).hex;
      // Co-signer: the nearest enemy stack pays it instead.
      const payer = fx.hasRule(side, "co-signer")
        ? nearestStack(fx.state.stacks, hex, (s) => s.side !== side)
        : null;
      fallDue(fx, payer?.id ?? holder, c.size);
    },
  },
  {
    id: "hushed",
    name: "Hushed",
    school: "hush",
    polarity: "bane",
    cannotShoot: true,
    defaultClock: 2,
    text: (c) => `Cannot shoot ${clockText(c.clock)}.`,
  },
  {
    id: "leeched",
    name: "Leeched",
    school: "hush",
    polarity: "bane",
    link: "other",
    defaultClock: 3,
    text: (c) =>
      `Takes ${c.size} Harm at its turn start and the far end heals that much, reviving, ${clockText(c.clock)}.`,
    onTurnStart(fx, holder, c) {
      const dealt = fx.harm(holder, c.size);
      if (c.link !== null) healFromWounds(fx, c.link, dealt);
    },
  },
  {
    id: "drenched",
    name: "Drenched",
    school: "storm",
    polarity: "bane",
    defaultClock: 3,
    text: (c) =>
      `It takes ${Math.min(100, c.size)}% more Harm ${clockText(c.clock)}.`,
    harmTakenPercent: (_h, c) => 100 + Math.min(100, c.size),
  },
  {
    id: "fired-up",
    name: "Fired Up",
    school: "storm",
    polarity: "boon",
    defaultClock: 3,
    text: (c) => `+${c.size} Attack ${clockText(c.clock)}.`,
    attackModifier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id || c.size === 0) return null;
      return { source: "fired-up", label: "Fired Up", amount: c.size };
    },
    // Blaze of Glory: on expiry, adjacent enemies gain Burning of ten
    // times its size for 2 rounds.
    onExpire(fx, holder, c) {
      const side = fx.sideOf(holder);
      if (!fx.hasRule(side, "blaze-of-glory")) return;
      for (const foe of adjacentStacks(
        fx.state.stacks,
        fx.stack(holder).hex,
        (s) => s.side !== side,
      ))
        fx.addCondition(foe.id, {
          kind: "burning",
          size: 10 * c.size,
          clock: 2,
        });
    },
  },
];

/**
 * The kinds the faction books share (docs/design/MAGIC_V3.md, bead
 * bzc.303). Only what no kind above, no engine kind and no faction kind
 * (Stuck) already does.
 */
export const BOOK_CONDITION_KINDS: readonly ConditionKindDef[] = [
  {
    id: "double-blow",
    name: "Double Blow",
    school: "accord",
    polarity: "boon",
    defaultClock: null,
    text: () => "Its next attack or shot deals double damage; then this ends.",
    strikeMultiplier(ctx, holder) {
      if (holder.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "shot") return null;
      return { source: "double-blow", label: "Double Blow", percent: 200 };
    },
    onStrike(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id) return null;
      if (ctx.kind !== "melee" && ctx.kind !== "shot") return null;
      return (fx) => {
        fx.endCondition(holder.id, c.uid);
      };
    },
  },
  {
    id: "armoured",
    name: "Armoured",
    school: "accord",
    polarity: "boon",
    defaultClock: 2,
    text: (c) =>
      `Attacks deal ${Math.min(75, c.size)}% less damage to it ${clockText(c.clock)}.`,
    strikeMultiplier(ctx, holder, c) {
      if (holder.id !== ctx.defender.id) return null;
      return {
        source: "armoured",
        label: "Armoured",
        percent: 100 - Math.min(75, c.size),
      };
    },
  },
  {
    id: "enraged",
    name: "Enraged",
    school: "storm",
    polarity: "boon",
    defaultClock: 2,
    text: (c) =>
      `Its attacks deal ${c.size}% more damage ${clockText(c.clock)}.`,
    strikeMultiplier(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id) return null;
      return { source: "enraged", label: "Enraged", percent: 100 + c.size };
    },
  },
  {
    id: "bloodthirsty",
    name: "Bloodthirsty",
    drains: true,
    school: "hush",
    polarity: "boon",
    defaultClock: 3,
    text: (c) =>
      `It heals ${Math.min(100, c.size)}% of the damage its attacks deal, bringing back its dead, ${clockText(c.clock)}.`,
    onStrike(ctx, holder, c) {
      if (holder.id !== ctx.attacker.id) return null;
      const me = holder.id;
      return (fx) => {
        const x = Math.floor((damageDealt(fx) * Math.min(100, c.size)) / 100);
        healFromWounds(fx, me, x);
      };
    },
  },
  {
    id: "terrified",
    name: "Terrified",
    school: "hush",
    polarity: "bane",
    cannotRetaliate: true,
    defaultClock: 2,
    text: (c) => `It cannot strike back ${clockText(c.clock)}.`,
  },
  {
    id: "dazed",
    name: "Dazed",
    school: "clock",
    polarity: "bane",
    hold: true,
    cannotAct: true,
    defaultClock: 2,
    text: () => "It misses its next turn, but still strikes back.",
  },
];

/** The HP a Strike took, read from the Strike that caused this reaction. */
function damageDealt(fx: Effects): number {
  const cause = fx.cause;
  if (cause === null || cause.type !== "damage") return 0;
  return cause.redirectedTo === null ? cause.hpLost : cause.damage;
}

/** Fixed maximum sizes (CONTENT_SPELLS 2.1); others are 3 x the size. */
export const MAX_SIZE: Readonly<Record<string, number>> = {
  warded: 75,
  mollified: 75,
  drenched: 100,
  armoured: 75,
  bloodthirsty: 100,
};

/** The three ground kinds (CONTENT_SPELLS 2.2). */
export const MAGIC_GROUND_KINDS: readonly GroundKindDef[] = [
  {
    id: "fire",
    name: "Fire",
    class: "hazard",
    school: "storm",
    defaultClock: 3,
    text: (f) =>
      `Fire: ${f.size} Harm to a stack that enters or starts its turn here.`,
    onEnter: (fx, id, f) => void fx.harm(id, f.size),
    onTurnStart: (fx, id, f) => void fx.harm(id, f.size),
  },
  {
    id: "brambles",
    name: "Brambles",
    class: "hazard",
    school: "bloom",
    defaultClock: 3,
    text: (f) =>
      `Brambles: ${f.size} Harm and Slowed 1 to a stack that enters or starts its turn here.`,
    onEnter: (fx, id, f) => {
      fx.harm(id, f.size);
      fx.addCondition(id, { kind: "slowed", size: 1, clock: 2 });
    },
    onTurnStart: (fx, id, f) => {
      fx.harm(id, f.size);
      fx.addCondition(id, { kind: "slowed", size: 1, clock: 2 });
    },
  },
  {
    id: "mist",
    name: "Mist",
    class: "surface",
    school: "hush",
    defaultClock: 3,
    cannotShoot: true,
    text: () =>
      "Mist: a stack standing here cannot shoot; shots against it deal half damage.",
    strikeMultiplier(ctx, _f, standing) {
      if (standing.id !== ctx.defender.id || ctx.kind !== "shot") return null;
      return { source: "mist", label: "Mist", percent: 50 };
    },
  },
];

/** Summoned creatures (CONTENT_CREATURES 4). */
export const SEEDLING: BattleCreatureStats = {
  id: "seedling",
  name: "Seedling",
  tier: 1,
  hp: 6,
  attack: 3,
  defense: 3,
  damage: 2,
  speed: 4,
  abilities: ["gone-to-seed"],
  tags: { remains: "nothing", cannotBear: [] },
};

export const SHADE: BattleCreatureStats = {
  id: "shade",
  name: "Shade",
  tier: 1,
  hp: 8,
  attack: 5,
  defense: 3,
  damage: 3,
  speed: 6,
  abilities: ["fade"],
  tags: { remains: "nothing", cannotBear: ["heartened", "shaken"] },
};

/**
 * The Hermit Crab (NAVAL.md 4.3): summoned by the Conch of the Deep, a
 * Swimmer with the Giant Crab's Carapace (src/core/battle/sea-abilities.ts).
 * FV 72 by GAME_DESIGN 8.2; a summon has no remains, no XP and is gone when
 * the battle ends.
 */
export const HERMIT_CRAB: BattleCreatureStats = {
  id: "hermit-crab",
  name: "Hermit Crab",
  tier: 1,
  hp: 10,
  attack: 4,
  defense: 8,
  damage: 2,
  speed: 4,
  abilities: ["carapace", "swimmer"],
  tags: { remains: "nothing", cannotBear: [] },
};

export const SUMMONED_CREATURES: Readonly<Record<string, BattleCreatureStats>> =
  { seedling: SEEDLING, shade: SHADE, "hermit-crab": HERMIT_CRAB };

/** Registers the kinds and the summoned creatures' abilities once. */
export function registerMagicKinds(): void {
  if (hasConditionKind("mending")) return;
  for (const k of [...MAGIC_CONDITION_KINDS, ...BOOK_CONDITION_KINDS]) {
    // Test or debug content may already have registered a kind of this id.
    if (!hasConditionKind(k.id)) registerConditionKind(k);
  }
  for (const g of MAGIC_GROUND_KINDS) {
    if (!hasGroundKind(g.id)) registerGroundKind(g);
  }
  if (hasAbility("gone-to-seed")) return;
  // One text for the battle registry and the gallery (src/ui/info-tips.ts
  // reads STRAY_ABILITY_TEXT when magic has not registered yet).
  registerAbility({
    id: "gone-to-seed",
    name: STRAY_ABILITY_TEXT["gone-to-seed"].name,
    description: STRAY_ABILITY_TEXT["gone-to-seed"].text,
    onDeath(deadId, owner) {
      if (deadId !== owner.id) return null;
      const hex = owner.hex;
      return (fx) => {
        fx.addGround({ hex, kind: "brambles", size: 4, clock: 3 });
      };
    },
  });
  registerAbility({
    id: "fade",
    name: STRAY_ABILITY_TEXT.fade.name,
    description: STRAY_ABILITY_TEXT.fade.text,
    onDeath(deadId, owner) {
      if (deadId !== owner.id) return null;
      const hex = owner.hex;
      return (fx) => {
        fx.addGround({ hex, kind: "mist", clock: 2 });
      };
    },
  });
}
