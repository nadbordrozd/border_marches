/**
 * Battle animations (bead bzc.208): every shooter has its projectile, every
 * creature its blow, every activated ability and area attack its look, and
 * buffs rise while debuffs sink. Playback draws them and never changes the
 * battle (schedule.test.ts covers the states).
 */
import { describe, expect, it } from "vitest";
import {
  ability,
  act,
  actIds,
  applyAction,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { BATTLE_SPELLS } from "../../../src/core/magic/index.ts";
import { CREATURES, creatureAbilities } from "../../../src/data/creatures.ts";
import { SHOT_KINDS, soundForFx } from "../../../src/audio/fx.ts";
import { FxField } from "../../../src/render/fx/field.ts";
import type { Fx } from "../../../src/render/fx/field.ts";
import { SHAPES } from "../../../src/render/fx/pixels.ts";
import {
  SHOOTER_SHOTS,
  shotKind,
  shotLook,
} from "../../../src/render/fx/shots.ts";
import { SPELL_FX, spellFx } from "../../../src/render/fx/spell-fx.ts";
import {
  ABILITY_FX,
  AREA_ATTACKS,
  CREATURE_MELEE,
  MELEE_STYLES,
  conditionAura,
} from "../../../src/render/fx/strikes.ts";
import { createScene } from "../../../src/render/battle/scene.ts";
import { Animator } from "../../../src/ui/battle/animate.ts";
import { giveTurn } from "../../../src/ui/battle/scenarios.ts";
import { at, battle, unit } from "../../ui/battle/helpers.ts";

registerSpells();

const shooters = Object.values(CREATURES).filter((c) => c.shots > 0);

describe("projectiles", () => {
  it("maps every shooter to a projectile of its own (no fallback)", () => {
    for (const c of shooters) {
      expect(SHOOTER_SHOTS[c.id], c.id).toBeDefined();
      expect(SHOT_KINDS, c.id).toContain(shotKind(c.id));
    }
    // No entry for a creature that does not exist or does not shoot, but
    // the MVP Shaman's drum orb: an old battle save's Shamans still shoot
    // (FACTION_LOST_WORLD 10.2; the integration bead retires it).
    for (const id of Object.keys(SHOOTER_SHOTS))
      expect(id === "shaman" || shooters.some((c) => c.id === id), id).toBe(
        true,
      );
    expect(shotKind("not-a-shooter")).toBe("rock");
  });

  it("uses every projectile, each with a look, a sound and a short flight", () => {
    const used = new Set(Object.values(SHOOTER_SHOTS));
    for (const k of SHOT_KINDS) {
      if (k !== "rock") expect(used.has(k), k).toBe(true);
      const look = shotLook(k);
      expect(look.flight, k).toBeGreaterThan(0);
      expect(look.flight, k).toBeLessThan(400);
      expect(soundForFx(`battle.shot.${k}`), k).not.toBeNull();
      if (look.shape !== "arrow" && look.shape !== "streak")
        expect(SHAPES[look.shape], k).toBeDefined();
      for (const f of look.frames ?? []) expect(SHAPES[f], k).toBeDefined();
    }
  });
});

describe("blows, areas and abilities", () => {
  it("gives every creature a melee style", () => {
    for (const id of Object.keys(CREATURES)) {
      expect(CREATURE_MELEE[id], id).toBeDefined();
      expect(MELEE_STYLES).toContain(CREATURE_MELEE[id]);
    }
    for (const id of Object.keys(CREATURE_MELEE))
      expect(Object.hasOwn(CREATURES, id), id).toBe(true);
  });

  it("draws the area of every area attack a creature has", () => {
    for (const id of Object.keys(AREA_ATTACKS))
      expect(() => ability(id), id).not.toThrow();
    for (const c of Object.values(CREATURES))
      for (const a of creatureAbilities(c)) {
        const def = ability(a);
        if (def.strikeArea || def.shotArea)
          expect(AREA_ATTACKS[a], `${c.id}: ${a}`).toBeDefined();
      }
  });

  it("gives every activated ability its own look", () => {
    const acts = actIds().filter((id) => act(id).kind === "ability");
    expect(acts.length).toBeGreaterThan(5);
    for (const id of acts) expect(ABILITY_FX[id], id).toBeDefined();
    for (const id of Object.keys(ABILITY_FX)) expect(acts, id).toContain(id);
  });

  it("gives every battle spell an effect", () => {
    for (const s of BATTLE_SPELLS) {
      expect(SPELL_FX[s.id], s.id).toBeDefined();
      expect(spellFx(s.id, s.school).fallback, s.id).toBe(false);
    }
  });
});

describe("buffs and debuffs", () => {
  const motion = (boon: boolean): number[] => {
    const f = new FxField();
    conditionAura(f, { now: 0 }, boon, { x: 100, y: 100 }, { x: 100, y: 124 });
    return f.items
      .filter((x): x is Extract<Fx, { kind: "p" }> => x.kind === "p")
      .map((x) => x.vy ?? 0);
  };

  it("rises for a buff and sinks for a debuff", () => {
    const up = motion(true);
    const down = motion(false);
    expect(up.length).toBeGreaterThan(3);
    expect(down.length).toBeGreaterThan(3);
    for (const v of up) expect(v).toBeLessThan(0);
    for (const v of down) expect(v).toBeGreaterThan(0);
  });
});

/** Plays one action on a manual clock; returns every effect kind drawn. */
async function playKinds(
  before: BattleState,
  pick: (s: BattleState) => ReturnType<typeof legalActions>[number],
  reduced = false,
): Promise<{ kinds: Set<string>; shapes: Set<string>; size: number }> {
  const action = pick(giveTurn(before, "a0"));
  const step = applyAction(giveTurn(before, "a0"), action);
  const scene = createScene(before);
  const animator = new Animator(scene, {
    onTurn() {},
    onRound() {},
    onLog() {},
  });
  animator.reduced = reduced;
  const kinds = new Set<string>();
  const shapes = new Set<string>();
  let done = false;
  const p = animator.play(step.events, before, step.state, action).then(() => {
    done = true;
  });
  for (let t = 0; !done && t < 20000; t += 16) {
    scene.now = t;
    animator.tick(t);
    for (const f of scene.fx.items) {
      kinds.add(f.kind);
      if (f.kind === "missile" || f.kind === "p") shapes.add(f.shape);
    }
    for (let i = 0; i < 6; i++) await Promise.resolve();
  }
  await p;
  return { kinds, shapes, size: scene.fx.size };
}

describe("playback", () => {
  it("fires the shooter's own projectile", async () => {
    const before = battle(
      [unit("mortar", 4, at(1, 5))],
      [unit("orc-brute", 12, at(10, 5)), unit("goblin", 20, at(10, 4))],
    );
    const { kinds, shapes } = await playKinds(before, (s) => {
      const a = legalActions(s).find((x) => x.type === "shoot");
      if (!a) throw new Error("no shot");
      return a;
    });
    expect(kinds.has("missile")).toBe(true);
    expect(shapes.has("shell")).toBe(true);
    // Shellburst: the area's hexes light up.
    expect(kinds.has("hex")).toBe(true);
  });

  it("lands a blow of the striker's style, and its counter", async () => {
    const before = battle(
      [unit("raptor", 7, at(6, 5))],
      [unit("orc-brute", 19, at(7, 5))],
    );
    const { kinds } = await playKinds(before, (s) => {
      const a = legalActions(s).find((x) => x.type === "attack");
      if (!a) throw new Error("no attack");
      return a;
    });
    // The raptor's claws, the brute's club.
    expect(kinds.has("rake")).toBe(true);
    expect(kinds.has("ring")).toBe(true);
  });

  it("draws nothing under reduced motion", async () => {
    const before = battle(
      [unit("longbowman", 8, at(1, 5))],
      [unit("orc-brute", 12, at(10, 5))],
    );
    const { size } = await playKinds(
      before,
      (s) => {
        const a = legalActions(s).find((x) => x.type === "shoot");
        if (!a) throw new Error("no shot");
        return a;
      },
      true,
    );
    expect(size).toBe(0);
  });
});
