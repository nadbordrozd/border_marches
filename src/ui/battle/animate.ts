/**
 * Plays a batch of engine events (one applyAction) on the scene, beat by
 * beat as the scheduler (schedule.ts) orders them: walks, lunges and
 * impacts, shots per shooter, Harm numbers and kill counts, deaths that
 * collapse into remains, get-ups, pushes and Launched arcs, swaps and
 * teleports, condition icons landing and fading, a cast effect per school,
 * the Command's banner and item acts (bead bzc.26).
 *
 * The animator only changes the scene: never the battle state, and the
 * engine never waits on it. The speed toggle divides every duration;
 * "instant" (and quick battles) skip to the end state; reduced motion
 * snaps units and draws no particles, holding only beats with news.
 */

import { harmCause } from "./grammar.ts";
import {
  conditionKind,
  conditionName,
  hexIndex,
} from "../../core/battle/index.ts";
import type {
  ActTarget,
  BattleAction,
  BattleEvent,
  BattleSide,
  BattleState,
  Hex,
  StackId,
} from "../../core/battle/index.ts";
import {
  ability,
  act,
  hasAct,
  hexDistance,
  inBounds,
  neighbors,
  sameHex,
} from "../../core/battle/index.ts";
import { fxCues } from "../../audio/fx.ts";
import {
  discHexes,
  isBattleSpell,
  rowHexes,
  spellDef,
  spellRadius,
} from "../../core/magic/index.ts";
import type { ShotKind } from "../../audio/fx.ts";
import {
  STAGE_TOP,
  STAGE_W,
  feetPoint,
  hexToStage,
} from "../../render/battle/geometry.ts";
import type { Point } from "../../render/battle/geometry.ts";
import { heroCastPoint } from "../../render/battle/heroes.ts";
import {
  SCHOOL_COLORS,
  groundMarks,
  pipOf,
} from "../../render/battle/grammar-view.ts";
import {
  ensureUnit,
  faceToward,
  syncScene,
} from "../../render/battle/scene.ts";
import type { Scene, UnitView } from "../../render/battle/scene.ts";
import {
  blink,
  castFlourish,
  deathPuff,
  dust,
  getUpSwirl,
  groundSpawn,
  impact,
  schoolImpact,
  schoolPalette,
  sparkle,
  spellBeam,
  spellBolt,
  spellBurst,
  spellTouch,
  summonRise,
} from "../../render/fx/emit.ts";
import type { Pt } from "../../render/fx/emit.ts";
import type { FxClock } from "../../render/fx/field.ts";
import { PALETTES, SCHOOL_PALETTES } from "../../render/fx/pixels.ts";
import {
  launchShot,
  shotKind,
  shotLook,
  shotMuzzle,
  shotSplash,
} from "../../render/fx/shots.ts";
import {
  AREA_ATTACKS,
  SPEAR_FLIGHT,
  abilityAct,
  abilityLook,
  areaAttack,
  blindSwirl,
  conditionAura,
  gangUp,
  healRise,
  meleeBlow,
  meleeStyle,
  roarRings,
  runDust,
  shieldWall,
  spearVolley,
  steamPuffs,
  stickyGoo,
  warPaint,
} from "../../render/fx/strikes.ts";
import type { AreaStyle } from "../../render/fx/strikes.ts";
import type { ResolvedSpellFx } from "../../render/fx/spell-fx.ts";
import {
  CRUMBLE_MS,
  archerMuzzle,
  catapultCup,
  hitPoint,
  missPoint,
  pieceMiddle,
  viewPiece,
} from "../../render/battle/siege.ts";
import { siegePieceName } from "./siege-ui.ts";
import { DURATIONS, hopDuration, planBatch } from "./schedule.ts";
import type { Beat } from "./schedule.ts";

export { DURATIONS, batchDuration, hopDuration } from "./schedule.ts";

/** Playback speeds: animation time is divided by the factor. */
export const SPEEDS = [1, 2, 4, Infinity] as const;
export type Speed = (typeof SPEEDS)[number];

export function speedLabel(speed: Speed): string {
  return speed === Infinity ? "Instant" : `Speed ×${speed}`;
}

export function nextSpeed(speed: Speed): Speed {
  const i = SPEEDS.indexOf(speed);
  return SPEEDS[(i + 1) % SPEEDS.length] as Speed;
}

interface Tween {
  readonly start: number;
  readonly dur: number;
  readonly step: (t: number) => void;
  readonly done: () => void;
}

export interface AnimatorHooks {
  /** A new stack's turn starts (for the active highlight). */
  onTurn(stackId: StackId): void;
  onRound(round: number): void;
  /** A one-line log message, e.g. "Raptors attack Orc Brutes". */
  onLog(event: BattleEvent, before: BattleState): void;
}

const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const easeInOut = (k: number): number =>
  k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);

/**
 * Where a side's hero casts from: above its figure at its top corner of
 * the field (bead bzc.224).
 */
export function heroPoint(side: BattleSide): Point {
  return heroCastPoint(side);
}

/** A point above a hex, for a label over a wall piece. */
function hexToStageUp(h: Hex): Point {
  const c = hexToStage(h);
  return { x: c.x, y: c.y - 70 };
}

export class Animator {
  private tweens: Tween[] = [];
  private skipping = false;
  speed: Speed = 1;
  /** Reduced motion (the screen keeps it in step with the setting). */
  reduced = false;
  /** The shot in flight, for its splash on landing. */
  private lastShot: ShotKind = "arrow";
  /** An attack's area, drawn when its blow lands (bzc.208). */
  private pendingArea: {
    readonly targetId: StackId | null;
    readonly style: AreaStyle;
    readonly centre: Pt;
    readonly hexes: readonly Pt[];
    readonly from: Pt;
  } | null = null;
  /** The beat being played. */
  private currentBeat: Beat | null = null;
  /** The batch being played (casts look ahead to their consequences). */
  private batch: {
    beats: readonly Beat[];
    before: BattleState;
    after: BattleState;
    action: BattleAction | null;
  } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly hooks: AnimatorHooks,
  ) {}

  /**
   * Advances the running tweens to the scene clock. One that throws is over
   * (the battle waits for its end) and the others go on; then its error is
   * thrown.
   */
  tick(now: number): void {
    const running = this.tweens;
    this.tweens = [];
    const failed: unknown[] = [];
    for (const tw of running) {
      const t = tw.dur <= 0 ? 1 : (now - tw.start) / tw.dur;
      try {
        tw.step(Math.min(1, Math.max(0, t)));
      } catch (error) {
        failed.push(error);
        tw.done();
        continue;
      }
      if (t >= 1) tw.done();
      else this.tweens.push(tw);
    }
    if (failed.length > 0) throw failed[0];
  }

  /** Finishes the current batch at once. */
  skip(): void {
    this.skipping = true;
    this.scene.fx.clear();
    const running = this.tweens;
    this.tweens = [];
    for (const tw of running) {
      tw.step(1);
      tw.done();
    }
  }

  get busy(): boolean {
    return this.tweens.length > 0;
  }

  private fast(): boolean {
    // A hidden page gets no animation frames: finish instead of stalling.
    const hidden = typeof document !== "undefined" && document.hidden;
    return this.skipping || this.speed === Infinity || hidden;
  }

  /** Decoration allowed now (particles, banners, badges). */
  private deco(beat: Beat): boolean {
    return beat.decorate && !this.fast() && !this.reduced;
  }

  /** Units may move smoothly now. */
  private moving(beat: Beat): boolean {
    return beat.motion && !this.fast() && !this.reduced;
  }

  private get clock(): FxClock {
    return {
      now: this.scene.now,
      rate: this.speed === Infinity ? 1 : this.speed,
    };
  }

  /** A tween of `ms` at speed 1. */
  private tween(ms: number, step: (t: number) => void): Promise<void> {
    if (this.fast() || ms <= 0) {
      step(1);
      return Promise.resolve();
    }
    const dur = ms / this.speed;
    return new Promise((resolve) => {
      this.tweens.push({ start: this.scene.now, dur, step, done: resolve });
    });
  }

  private hold(ms: number): Promise<void> {
    return this.tween(ms, () => {});
  }

  private text(
    text: string,
    color: string,
    at: Point,
    big = false,
    delay = 0,
  ): void {
    if (this.fast()) return;
    // Stack above texts still rising near the same spot, never over them.
    let y = at.y;
    const now = this.scene.now;
    for (const t of this.scene.texts) {
      const k = (now - t.t0) / t.life;
      if (k > 0.85 || Math.abs(t.x - at.x) > 40) continue;
      const ty = t.still ? t.y : t.y - Math.max(0, k) * 22;
      if (Math.abs(ty - y) < 17) y = Math.min(y, ty - 17);
    }
    this.scene.texts.push({
      text,
      color,
      x: at.x,
      y,
      t0: this.scene.now + delay / this.speed,
      life: DURATIONS.textLife / Math.min(this.speed, 2),
      big,
      still: this.reduced,
    });
  }

  private unit(id: StackId): UnitView | undefined {
    return this.scene.units.get(id);
  }

  private body(u: UnitView): Pt {
    return { x: u.x, y: u.y - 24 - u.lift };
  }

  private async lunge(
    beat: Beat,
    id: StackId,
    targetId: StackId,
  ): Promise<void> {
    const u = this.unit(id);
    const t = this.unit(targetId);
    if (!u || !t) return;
    // A stack turns to the one it strikes (a counter too).
    faceToward(u, t.x);
    if (!this.moving(beat)) {
      await this.hold(beat.base);
      return;
    }
    const x0 = u.x;
    const y0 = u.y;
    const dx = (t.x - x0) * 0.38;
    const dy = (t.y - y0) * 0.38;
    // Wind up a little and thrust: the blow lands at the peak (the next
    // beat, its damage), while the striker steps back on its own.
    const out = DURATIONS.lunge * 0.6;
    await this.tween(out, (k) => {
      const s =
        k < 0.4
          ? -0.12 * Math.sin((k / 0.4) * Math.PI)
          : Math.sin(((k - 0.4) / 0.6) * (Math.PI / 2));
      u.x = Math.round(x0 + dx * s);
      u.y = Math.round(y0 + dy * s);
    });
    void this.tween(DURATIONS.lunge - out, (k) => {
      const s = Math.cos(k * (Math.PI / 2));
      u.x = Math.round(x0 + dx * s);
      u.y = Math.round(y0 + dy * s);
    }).then(() => {
      u.x = x0;
      u.y = y0;
    });
  }

  /** A glow over a stack that swells and fades (buff, debuff, cast). */
  private glow(beat: Beat, u: UnitView, color: string, ms: number): void {
    if (!this.moving(beat)) return;
    u.glow = color;
    void this.tween(ms, (k) => {
      u.glowK = Math.sin(Math.PI * k);
    }).then(() => {
      u.glowK = 0;
    });
  }

  /** Where a stack stands at this point of the batch (after its walks). */
  private hexNow(id: StackId, beat: Beat): Hex | null {
    const b = this.batch;
    if (!b) return null;
    let hex: Hex | null = b.before.stacks.find((s) => s.id === id)?.hex ?? null;
    for (const x of b.beats) {
      if (x.order >= beat.order) break;
      if (x.event.type === "move" && x.event.stackId === id) hex = x.event.to;
    }
    return hex;
  }

  /**
   * The area an attack or shot also strikes (splash, breath, cleave,
   * stomp), to be drawn when its blow lands on the target.
   */
  private planArea(
    beat: Beat,
    id: StackId,
    targetId: StackId | null,
    targetHex: Hex | null,
    kind: "melee" | "shot",
  ): void {
    this.pendingArea = null;
    const b = this.batch;
    const stack = b?.before.stacks.find((s) => s.id === id);
    const from = this.hexNow(id, beat);
    const target =
      targetHex ?? (targetId === null ? null : this.hexNow(targetId, beat));
    if (!b || !stack || !from || !target) return;
    for (const a of stack.creature.abilities) {
      const look = AREA_ATTACKS[a];
      if (!look) continue;
      let hexes: Hex[] = [];
      try {
        const def = ability(a);
        if (targetHex !== null && def.shotArea)
          hexes = def.shotArea(b.before, targetHex);
        else if (def.strikeArea) hexes = def.strikeArea(from, target, kind);
        else if (kind === "melee")
          hexes = (
            look.around === "self" ? neighbors(from) : neighbors(target)
          ).filter((h) => !sameHex(h, target));
      } catch {
        hexes = [];
      }
      hexes = hexes.filter(inBounds);
      if (hexes.length === 0) continue;
      const u = this.unit(id);
      const centreHex = look.around === "self" ? from : target;
      const c = hexToStage(centreHex);
      // The attacker turns to its target first, so a breath leaves the
      // mouth on the side it faces.
      if (u) faceToward(u, hexToStage(target).x);
      const mouth = u?.facing === "left" ? -12 : 12;
      this.pendingArea = {
        targetId,
        style: look.style,
        centre: { x: c.x, y: c.y + 6 },
        hexes: hexes.map((h) => {
          const p = hexToStage(h);
          return { x: p.x, y: p.y + 6 };
        }),
        from: u ? { x: u.x + mouth, y: u.y - 30 } : { x: c.x, y: c.y },
      };
      return;
    }
  }

  /** Draws the planned area, once, as its blow lands. */
  private landArea(targetId: StackId | null): void {
    const a = this.pendingArea;
    if (!a || a.targetId !== targetId) return;
    this.pendingArea = null;
    areaAttack(this.scene.fx, this.clock, a.style, a.centre, a.hexes, a.from);
  }

  /** Friends of `ownerSide` next to `hex` that have the ability `id`. */
  private nextTo(hex: Hex, side: BattleSide, id: string, not: StackId): Pt[] {
    const b = this.batch;
    if (!b) return [];
    const out: Pt[] = [];
    for (const s of b.before.stacks) {
      if (s.id === not || s.side !== side || s.count <= 0) continue;
      if (!s.creature.abilities.includes(id)) continue;
      const u = this.unit(s.id);
      if (!u || !u.visible) continue;
      const h = this.hexNow(s.id, this.currentBeat as Beat);
      if (h && hexDistance(h, hex) === 1) out.push(this.body(u));
    }
    return out;
  }

  /** Shield Wall and Gang Up, read off the strike's breakdown. */
  private traits(
    e: Extract<BattleEvent, { type: "damage" }>,
    t: UnitView,
    at: Pt,
  ): void {
    const b = this.batch;
    const beat = this.currentBeat;
    if (!b || !beat) return;
    const hex = this.hexNow(e.targetId, beat);
    if (!hex) return;
    const fx = this.scene.fx;
    if (e.breakdown.defenseModifiers.some((m) => m.source === "shield-wall"))
      shieldWall(
        fx,
        this.clock,
        at,
        this.nextTo(hex, t.side, "shield-wall", e.targetId),
      );
    // Running Start (bead bzc.217): the trait's name on the first blow of
    // the run, over the charging stack.
    const run = e.breakdown.attackModifiers.find(
      (m) => m.source === "running-start",
    );
    if (run !== undefined) {
      const first = b.beats.find(
        (x) =>
          x.event.type === "damage" &&
          x.event.sourceId === e.sourceId &&
          x.event.breakdown.attackModifiers.some(
            (m) => m.source === "running-start",
          ),
      );
      const src = this.unit(e.sourceId);
      if (first?.event === e && src)
        this.text(`Running Start +${run.amount}`, "#ffb060", {
          x: src.x,
          y: src.y - 86,
        });
    }
    if (e.breakdown.attackModifiers.some((m) => m.source === "gang-up")) {
      const src = b.before.stacks.find((s) => s.id === e.sourceId);
      if (src)
        gangUp(
          fx,
          this.clock,
          at,
          this.nextTo(hex, src.side, "gang-up", e.sourceId),
        );
    }
  }

  /**
   * Animates `events` (produced by applying `action` to `before`), then
   * puts the scene exactly on `after`.
   */
  async play(
    events: readonly BattleEvent[],
    before: BattleState,
    after: BattleState,
    action: BattleAction | null = null,
  ): Promise<void> {
    this.skipping = false;
    this.scene.reduced = this.reduced;
    const beats = planBatch(events, before, {
      speed: this.speed,
      reduced: this.reduced,
    });
    this.batch = { beats, before, after, action };
    this.pendingArea = null;
    for (const beat of beats) {
      this.currentBeat = beat;
      this.hooks.onLog(beat.event, before);
      if (!this.fast()) fxCues(beat.cues, { speed: this.speed });
      await this.playBeat(beat);
    }
    this.batch = null;
    this.currentBeat = null;
    this.pendingArea = null;
    this.skipping = false;
    syncScene(this.scene, after);
  }

  private async playBeat(beat: Beat): Promise<void> {
    const e = beat.event;
    const deco = this.deco(beat);
    const c = this.clock;
    switch (e.type) {
      case "roundStart":
        this.hooks.onRound(e.round);
        this.scene.round = e.round;
        await this.hold(beat.base);
        return;
      case "turnStart":
        this.hooks.onTurn(e.stackId);
        return;
      case "move":
        await this.move(beat, e);
        return;
      case "attack":
        if (deco) {
          this.planArea(beat, e.stackId, e.targetId, null, "melee");
          this.lostWorldAttack(beat, e.stackId, e.targetId);
        }
        await this.lunge(beat, e.stackId, e.targetId);
        return;
      case "retaliation": {
        const u = this.unit(e.stackId);
        const label = e.rule === "first-strike" ? "First strike" : "Counter";
        if (u && deco) this.text(label, "#ffe0a0", { x: u.x, y: u.y - 70 });
        await this.lunge(beat, e.stackId, e.targetId);
        return;
      }
      case "shoot":
      case "shootHex": {
        const u = this.unit(e.stackId);
        if (!u) return;
        const to =
          e.type === "shoot"
            ? (() => {
                const t = this.unit(e.targetId);
                return t ? this.body(t) : null;
              })()
            : (() => {
                const p = hexToStage(e.at);
                return { x: p.x, y: p.y - 6 };
              })();
        if (!to) return;
        faceToward(u, to.x);
        this.lastShot = shotKind(u.creatureId);
        if (deco)
          this.planArea(
            beat,
            e.stackId,
            e.type === "shoot" ? e.targetId : null,
            e.type === "shootHex" ? e.at : null,
            "shot",
          );
        if (this.moving(beat)) {
          // Out of the side the shooter faces (it has turned to the target),
          // with a small kick back.
          const dir = u.facing === "right" ? 1 : -1;
          const lob = shotLook(this.lastShot).arc > 60;
          const muzzle = { x: u.x + dir * 12, y: u.y - (lob ? 44 : 34) };
          launchShot(this.scene.fx, c, this.lastShot, muzzle, to, beat.base);
          if (deco) shotMuzzle(this.scene.fx, c, this.lastShot, muzzle, dir);
          const x0 = u.x;
          void this.tween(120, (k) => {
            u.x = Math.round(x0 - dir * 3 * Math.sin(Math.PI * k));
          }).then(() => {
            u.x = x0;
          });
        }
        await this.hold(beat.base);
        if (e.type === "shootHex" && deco) {
          shotSplash(this.scene.fx, this.clock, this.lastShot, to);
          this.landArea(null);
        }
        return;
      }
      case "damage": {
        const t = this.unit(e.targetId);
        if (!t) return;
        // Spear Toss (bead bzc.217): the battle-start volley lands first.
        const spears = e.rule === "ability:spear-toss";
        if (spears && deco) {
          const src = this.unit(e.sourceId);
          if (src) {
            faceToward(src, t.x);
            this.text("Spear Toss", "#ffb060", { x: src.x, y: src.y - 70 });
            spearVolley(
              this.scene.fx,
              c,
              { x: src.x, y: src.y - 34 },
              this.body(t),
            );
            await this.hold(SPEAR_FLIGHT);
          }
        }
        if (e.redirectedTo === null) t.count = e.countAfter;
        const at = this.body(t);
        // The numbers follow the blow a moment later, so it reads first.
        const late = deco ? 110 : 0;
        this.text(
          `−${e.damage}`,
          "#ff5a40",
          { x: t.x, y: t.y - 58 },
          true,
          late,
        );
        if (e.kills > 0)
          this.text(
            `${e.kills} slain`,
            "#ffffff",
            { x: t.x, y: t.y - 40 },
            false,
            late + 60,
          );
        const src = this.unit(e.sourceId);
        if (deco) {
          // Pounce strikes with the heavy claw, both blows (bzc.217).
          const heavy =
            beat.cues.includes("battle.impact.heavy") ||
            (e.kind === "melee" && this.pounced(e.sourceId));
          if (spears) {
            // The spears' dust star is their splash.
          } else if (e.kind === "shot")
            shotSplash(this.scene.fx, c, this.lastShot, at);
          else {
            impact(this.scene.fx, c, { x: at.x, y: at.y - 4 }, heavy);
            // The blow swings the way the striker faces (it turned to t).
            const dir = src?.facing === "left" ? -1 : 1;
            meleeBlow(
              this.scene.fx,
              c,
              meleeStyle(src?.creatureId ?? ""),
              at,
              dir,
              heavy,
            );
          }
          this.landArea(e.targetId);
          this.traits(e, t, at);
        }
        // A recoil away from the blow.
        const x0 = t.x;
        const y0 = t.y;
        const away =
          src && this.moving(beat) ? (src.facing === "left" ? -1 : 1) : 0;
        await this.tween(beat.base, (k) => {
          t.flash = 1 - k;
          if (away !== 0)
            t.x = Math.round(
              x0 + away * 3 * Math.sin(Math.PI * Math.min(1, k * 1.6)),
            );
        });
        t.x = x0;
        t.y = y0;
        t.flash = 0;
        return;
      }
      case "harm": {
        const t = this.unit(e.targetId);
        if (!t || e.harm === 0) return;
        if (e.redirectedTo === null) t.count = e.countAfter;
        this.text(`−${e.harm}`, "#ff9a40", { x: t.x, y: t.y - 58 }, true);
        // Lost to a condition in a later round (Plague, The Long Night,
        // Burning): its name says why (bead bzc.304).
        const why = harmCause(e);
        if (why !== null)
          this.text(why.name, SCHOOL_COLORS[why.school], {
            x: t.x,
            y: t.y - 74,
          });
        if (e.kills > 0)
          this.text(
            `${e.kills} slain`,
            "#ffffff",
            { x: t.x, y: t.y - 40 },
            false,
            60,
          );
        await this.tween(beat.base, (k) => {
          t.flash = 1 - k;
        });
        t.flash = 0;
        return;
      }
      case "death":
        await this.death(beat, e.stackId);
        return;
      case "getUp": {
        const u =
          this.unit(e.stackId) ??
          ensureUnit(
            this.scene,
            this.batch?.after ?? this.batchBefore(),
            e.stackId,
          );
        if (!u) return;
        const p = feetPoint(e.hex);
        u.x = p.x;
        u.y = p.y;
        u.count = e.count;
        u.visible = true;
        const key = hexIndex(e.hex);
        this.scene.ground = this.scene.ground.filter(
          (g) => hexIndex(g.hex) !== key,
        );
        if (deco) getUpSwirl(this.scene.fx, c, p);
        this.text("Gets up!", "#d8d0e8", { x: p.x, y: p.y - 70 });
        if (!this.moving(beat)) {
          u.alpha = 1;
          u.squash = 1;
          await this.hold(beat.base);
          return;
        }
        await this.tween(beat.base, (k) => {
          u.alpha = Math.min(1, k * 2);
          u.squash = 0.25 + 0.75 * easeOut(k);
        });
        u.alpha = 1;
        u.squash = 1;
        return;
      }
      case "summon": {
        const u = ensureUnit(
          this.scene,
          this.batch?.after ?? this.batchBefore(),
          e.stackId,
        );
        if (!u) return;
        const school = this.batchSchool() ?? "hush";
        if (deco) summonRise(this.scene.fx, c, school, { x: u.x, y: u.y });
        u.visible = true;
        if (!this.moving(beat)) {
          u.alpha = 1;
          await this.hold(beat.base);
          return;
        }
        await this.tween(beat.base, (k) => {
          u.alpha = k;
          u.squash = 0.4 + 0.6 * easeOut(k);
        });
        u.alpha = 1;
        u.squash = 1;
        return;
      }
      case "condition":
        await this.condition(beat, e);
        return;
      case "linkTransfer": {
        const near = this.unit(e.nearId);
        const u = this.unit(e.farId);
        if (!u) return;
        if (near && deco) {
          const pal = SCHOOL_PALETTES.accord;
          this.scene.fx.add(
            c,
            {
              kind: "beam",
              x0: near.x,
              y0: near.y - 24,
              x1: u.x,
              y1: u.y - 24,
              pal,
            },
            260,
          );
        }
        this.text("link", SCHOOL_COLORS.accord, { x: u.x, y: u.y - 80 });
        await this.hold(beat.base);
        return;
      }
      case "turnSkipped": {
        const u = this.unit(e.stackId);
        if (!u) return;
        this.text(
          e.condition === null
            ? "Misses its turn"
            : `${conditionKind(e.condition).name}: skips`,
          "#cfe6ff",
          { x: u.x, y: u.y - 64 },
        );
        if (deco && (e.condition === "asleep" || e.condition === "napping"))
          sparkle(
            this.scene.fx,
            c,
            { x: u.x + 10, y: u.y - 56 },
            "z",
            SCHOOL_PALETTES.hush,
            3,
            8,
          );
        await this.hold(beat.base);
        return;
      }
      case "ground": {
        if (e.change !== "added") return;
        const centre = hexToStage(e.feature.hex);
        {
          const key = hexIndex(e.feature.hex);
          const mark = groundMarks({
            ...this.batchBefore(),
            ground: [e.feature],
          })[0];
          if (
            mark &&
            !this.scene.ground.some(
              (g) => hexIndex(g.hex) === key && g.kind === mark.kind,
            )
          ) {
            this.scene.ground = [...this.scene.ground, mark];
            // Its icon grows up out of the ground (renderer).
            if (deco) this.scene.groundGrow.set(key, this.scene.now);
          }
        }
        if (deco)
          groundSpawn(
            this.scene.fx,
            c,
            e.feature.kind,
            centre,
            e.feature.school,
          );
        await this.hold(beat.base);
        return;
      }
      case "heal": {
        const u = this.unit(e.stackId);
        if (!u) return;
        u.count = e.countAfter;
        this.text(`+${e.amount} HP`, "#8cf05a", { x: u.x, y: u.y - 60 });
        if (deco) {
          healRise(this.scene.fx, c, this.body(u), { x: u.x, y: u.y });
          this.glow(beat, u, "#8cf05a", 320);
        }
        await this.hold(beat.base);
        return;
      }
      case "wait":
      case "defend": {
        const u = this.unit(e.stackId);
        if (!u) return;
        if (e.type === "defend") {
          u.defending = true;
          if (deco)
            this.scene.fx.add(
              c,
              {
                kind: "ring",
                x: u.x,
                y: u.y,
                r0: 18,
                r1: 12,
                pal: SCHOOL_PALETTES.clock,
                flat: 0.45,
              },
              260,
            );
        }
        this.text(
          e.type === "wait" ? "Wait" : "Defend",
          e.type === "wait" ? "#f0e6c8" : "#8cc4ff",
          { x: u.x, y: u.y - 64 },
        );
        await this.hold(beat.base);
        return;
      }
      case "heroAct":
      case "creatureCast":
      case "ability":
        await this.playAct(beat, e);
        return;
      case "catapult":
        await this.catapultThrow(beat, e);
        return;
      case "wallDown":
        await this.wallDown(beat, e);
        return;
      case "towerShot":
        await this.towerShot(beat, e);
        return;
      case "catapultAim": {
        const v = this.scene.siege;
        if (v)
          v.next =
            e.target === null ? v.next : { target: e.target, aimed: true };
        return;
      }
      default:
        return;
    }
  }

  /**
   * The catapult's throw (bead bzc.256): the arm swings, the stone flies
   * in a high arc to the piece (or short of it, a miss), then the hit
   * shakes the piece and takes its HP, or the miss throws up dust (or
   * water, in the moat).
   */
  private async catapultThrow(
    beat: Beat,
    e: Extract<BattleEvent, { type: "catapult" }>,
  ): Promise<void> {
    const v = this.scene.siege;
    const p = v ? viewPiece(v, e.target) : null;
    if (!v || !p) return;
    const to = e.hit ? hitPoint(p) : missPoint(p, this.scene.round);
    if (this.moving(beat)) {
      const from = catapultCup(1);
      v.boulder = null;
      await this.tween(beat.base, (k) => {
        v.arm = Math.min(1, k / 0.25);
        if (k >= 0.18) v.boulder = { from, to, t: (k - 0.18) / 0.82 };
      });
      v.boulder = null;
      // The arm winds back down for the next round's stone.
      void this.tween(600, (k) => {
        v.arm = 1 - k;
      });
    } else await this.hold(beat.base);
    const deco = this.deco(beat);
    const c = this.clock;
    const name = siegePieceName(e.target);
    if (e.hit) {
      p.hp = e.hpAfter;
      p.hitT0 = this.scene.now;
      if (deco) {
        impact(this.scene.fx, c, to, true);
        shotSplash(this.scene.fx, c, "rock", to);
        dust(this.scene.fx, c, { x: to.x, y: to.y + 30 }, 6);
      }
      this.text(
        e.hpAfter > 0 ? `Hit! ${name} ${e.hpAfter}/${p.maxHp}` : "Hit!",
        "#ffb060",
        { x: to.x, y: to.y - 34 },
      );
    } else {
      const wet = v.moat.some(
        (h) => h.col === pieceMiddle(p).col - 1 && h.row === pieceMiddle(p).row,
      );
      if (deco) {
        if (wet)
          for (let i = 0; i < 3; i++)
            this.scene.fx.add(
              c,
              {
                kind: "ring",
                x: to.x,
                y: to.y,
                r0: 4,
                r1: 20,
                pal: PALETTES.rain,
                flat: 0.5,
              },
              300,
              i * 80,
            );
        else dust(this.scene.fx, c, to, 8);
      }
      this.text("Miss", "#d8d0c0", { x: to.x, y: to.y - 34 });
    }
  }

  /** A piece falls (bead bzc.256): it sinks into its rubble in dust. */
  private async wallDown(
    beat: Beat,
    e: Extract<BattleEvent, { type: "wallDown" }>,
  ): Promise<void> {
    const v = this.scene.siege;
    const p = v ? viewPiece(v, e.piece) : null;
    if (!v || !p) return;
    p.hp = 0;
    const deco = this.deco(beat);
    if (deco) {
      p.downT0 = this.scene.now;
      for (const h of e.hexes)
        deathPuff(this.scene.fx, this.clock, feetPoint(h), false);
    }
    const at = hitPoint(p);
    this.text(
      e.piece === "gate" ? "The gate falls!" : "Breach!",
      "#ffd65c",
      { x: at.x, y: at.y - 52 },
      true,
    );
    if (e.towers.length > 0)
      this.text("Tower down", "#ffb09c", { x: at.x, y: at.y - 30 }, false, 120);
    await this.hold(deco ? Math.max(beat.base, CRUMBLE_MS * 0.6) : beat.base);
  }

  /** A tower's archer draws and looses an arrow at its target. */
  private async towerShot(
    beat: Beat,
    e: Extract<BattleEvent, { type: "towerShot" }>,
  ): Promise<void> {
    const v = this.scene.siege;
    const tower = v?.towers.find((t) => t.id === e.tower);
    const t = this.unit(e.targetId);
    if (!v || !tower || !t) return;
    this.lastShot = "arrow";
    tower.shotT0 = this.scene.now;
    if (this.moving(beat)) {
      launchShot(
        this.scene.fx,
        this.clock,
        "arrow",
        tower.muzzle ?? archerMuzzle(tower.hex, 100),
        this.body(t),
        beat.base,
      );
    }
    if (this.deco(beat)) this.text("Tower", "#ffb09c", hexToStageUp(tower.hex));
    await this.hold(beat.base);
    if (this.deco(beat))
      shotSplash(this.scene.fx, this.clock, "arrow", this.body(t));
  }

  /** Whether stack `id` has the ability `ability` (before the batch). */
  private hasAbility(id: StackId, ability: string): boolean {
    return (
      this.batch?.before.stacks
        .find((s) => s.id === id)
        ?.creature.abilities.includes(ability) ?? false
    );
  }

  /**
   * Pounce (bead bzc.217): a stack with Pounce that attacks twice in this
   * batch (its run was long enough).
   */
  private pounced(id: StackId): boolean {
    if (!this.hasAbility(id, "pounce")) return false;
    const blows = (this.batch?.beats ?? []).filter(
      (b) => b.event.type === "attack" && b.event.stackId === id,
    );
    return blows.length >= 2;
  }

  /** A native running at its target: the walk of its own attack. */
  private charging(id: StackId): boolean {
    const a = this.batch?.action;
    return (
      a?.type === "attack" &&
      a.stackId === id &&
      this.hasAbility(id, "running-start")
    );
  }

  /**
   * The Lost World at an attack's blow (bead bzc.217): the T-Rex roars,
   * and a Raptor's second blow is its Pounce.
   */
  private lostWorldAttack(beat: Beat, id: StackId, targetId: StackId): void {
    const u = this.unit(id);
    const t = this.unit(targetId);
    if (!u || !t) return;
    const dir = t.x >= u.x ? 1 : -1;
    if (this.hasAbility(id, "roar"))
      roarRings(
        this.scene.fx,
        this.clock,
        this.body(u),
        { x: u.x, y: u.y },
        dir,
      );
    if (this.pounced(id)) {
      const first = this.batch?.beats.find(
        (b) => b.event.type === "attack" && b.event.stackId === id,
      );
      if (first !== beat)
        this.text("Pounce", "#ffb060", { x: u.x, y: u.y - 86 });
    }
  }

  private batchBefore(): BattleState {
    return this.batch?.before as BattleState;
  }

  /** The school of the batch's cast, if any (for summons). */
  private batchSchool(): ResolvedSpellFx["school"] | null {
    const cast = this.batch?.beats.find((b) => b.look !== undefined);
    return cast?.look?.school ?? null;
  }

  private async move(
    beat: Beat,
    e: Extract<BattleEvent, { type: "move" }>,
  ): Promise<void> {
    const u = this.unit(e.stackId);
    if (!u) return;
    const end = feetPoint(e.to);
    const c = this.clock;
    const deco = this.deco(beat);
    // A stack turns the way it goes; a push or pull does not turn it.
    const forced = e.mode === "push" || e.mode === "pull";
    if (!forced) faceToward(u, end.x);
    // Gore (bead bzc.217): the Triceratops tosses the stack it struck.
    if (deco && e.rule === "ability:gore")
      this.text("Gore", "#ffb060", { x: u.x, y: u.y - 70 });
    if (!this.moving(beat)) {
      u.x = end.x;
      u.y = end.y;
      await this.hold(beat.base);
      return;
    }
    const start = { x: u.x, y: u.y };
    if (e.mode === "walk") {
      const hop = hopDuration(e.path.length);
      const charge = this.charging(e.stackId);
      for (const [i, h] of e.path.entries()) {
        const from = { x: u.x, y: u.y };
        const to = feetPoint(h);
        faceToward(u, to.x);
        await this.tween(hop, (k) => {
          u.x = Math.round(from.x + (to.x - from.x) * k);
          u.y = Math.round(
            from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * 5,
          );
        });
        u.x = to.x;
        u.y = to.y;
        // A charging native leaves a dust trail (Running Start, bzc.217).
        if (deco && charge)
          runDust(this.scene.fx, this.clock, to, to.x >= from.x ? 1 : -1);
        else if (deco && i % 2 === 1) dust(this.scene.fx, this.clock, to, 2);
      }
      return;
    }
    if (e.mode === "teleport") {
      if (deco) blink(this.scene.fx, c, start);
      await this.tween(beat.base / 2, (k) => {
        u.alpha = 1 - k;
      });
      u.x = end.x;
      u.y = end.y;
      if (deco) blink(this.scene.fx, this.clock, end);
      await this.tween(beat.base / 2, (k) => {
        u.alpha = k;
      });
      u.alpha = 1;
      return;
    }
    if (e.mode === "swap") {
      await this.tween(beat.base, (k) => {
        const q = easeInOut(k);
        u.x = Math.round(start.x + (end.x - start.x) * q);
        u.y = Math.round(start.y + (end.y - start.y) * q);
        u.lift = Math.round(Math.sin(Math.PI * k) * 14);
      });
      u.lift = 0;
      if (deco) dust(this.scene.fx, this.clock, end, 3);
      return;
    }
    if (e.rule === "launched") {
      // Launched: a high arc with a squash on landing.
      await this.tween(beat.base, (k) => {
        u.x = Math.round(start.x + (end.x - start.x) * k);
        u.y = Math.round(start.y + (end.y - start.y) * k);
        u.lift = Math.round(Math.sin(Math.PI * k) * 34);
        u.squash = k < 0.15 ? 1 - k : k > 0.9 ? 0.9 : 1;
      });
      u.lift = 0;
      u.squash = 1;
      u.x = end.x;
      u.y = end.y;
      if (deco) {
        dust(this.scene.fx, this.clock, end, 6);
        this.scene.fx.add(
          this.clock,
          {
            kind: "ring",
            x: end.x,
            y: end.y,
            r0: 6,
            r1: 22,
            pal: PALETTES.dust,
            flat: 0.45,
          },
          260,
        );
      }
      return;
    }
    // A push or pull: a fast slide along the path, no bob.
    const pts = [start, ...e.path.map(feetPoint)];
    await this.tween(beat.base, (k) => {
      const q = easeOut(k) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(q));
      const a = pts[i] as Point;
      const b = pts[i + 1] as Point;
      const f = q - i;
      u.x = Math.round(a.x + (b.x - a.x) * f);
      u.y = Math.round(a.y + (b.y - a.y) * f);
    });
    u.x = end.x;
    u.y = end.y;
    if (deco) dust(this.scene.fx, this.clock, end, 5);
  }

  private async death(beat: Beat, id: StackId): Promise<void> {
    const u = this.unit(id);
    if (!u) return;
    const after = this.batch?.after;
    const stack = this.batch?.before.stacks.find((s) => s.id === id);
    const hex = stack?.hex;
    // Remains left on the hex (they appear as the stack collapses).
    const remains =
      after && hex
        ? groundMarks(after).filter(
            (g) =>
              hexIndex(g.hex) === hexIndex(hex) &&
              after.ground.some(
                (f) => f.remains !== null && hexIndex(f.hex) === hexIndex(hex),
              ),
          )
        : [];
    if (this.deco(beat))
      deathPuff(
        this.scene.fx,
        this.clock,
        { x: u.x, y: u.y },
        remains.length > 0,
      );
    if (this.moving(beat)) {
      await this.tween(beat.base, (k) => {
        u.squash = 1 - 0.7 * easeInOut(Math.min(1, k * 1.3));
        u.alpha = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
        u.flash = k < 0.2 ? 1 - k * 5 : 0;
      });
    } else {
      await this.hold(beat.base);
    }
    u.visible = false;
    u.squash = 1;
    u.alpha = 1;
    u.flash = 0;
    for (const m of remains)
      if (
        !this.scene.ground.some(
          (g) => hexIndex(g.hex) === hexIndex(m.hex) && g.kind === m.kind,
        )
      ) {
        this.scene.ground = [...this.scene.ground, m];
        if (this.deco(beat))
          this.scene.groundGrow.set(hexIndex(m.hex), this.scene.now);
      }
  }

  private async condition(
    beat: Beat,
    e: Extract<BattleEvent, { type: "condition" }>,
  ): Promise<void> {
    const u = this.unit(e.stackId);
    if (!u) return;
    const c = e.condition;
    const pip = pipOf(c);
    const name = conditionName(c);
    const deco = this.deco(beat);
    const fx = this.scene.fx;
    if (
      e.change === "landed" ||
      e.change === "moved" ||
      e.change === "copied"
    ) {
      u.pips = [...u.pips.filter((p) => p.uid !== c.uid), pip];
      if (e.change === "moved" && e.otherId !== undefined) {
        const from = this.unit(e.otherId);
        if (from) from.pips = from.pips.filter((p) => p.uid !== c.uid);
      }
      this.text(name, pip.color, { x: u.x, y: u.y - 74 });
      if (deco) {
        this.scene.badges.push({
          stackId: u.id,
          kind: pip.kind,
          bane: pip.bane,
          mode: "land",
          t0: this.scene.now,
          life: 520 / this.speed,
        });
        const head = { x: u.x, y: u.y - 50 };
        // Every buff rises in gold, every debuff sinks in violet (bzc.208).
        conditionAura(fx, this.clock, !pip.bane, this.body(u), {
          x: u.x,
          y: u.y,
        });
        this.glow(beat, u, pip.bane ? "#8c6cff" : "#ffd65c", 340);
        if (c.kind === "stuck") stickyGoo(fx, this.clock, { x: u.x, y: u.y });
        // Blinding Spit (bead bzc.217): a green swirl before its eyes.
        if (e.rule === "ability:blinding-spit")
          blindSwirl(fx, this.clock, { x: u.x, y: u.y - 46 });
        if (c.kind === "steam") steamPuffs(fx, this.clock, this.body(u));
        if (c.kind === "heartened")
          sparkle(fx, this.clock, head, "heart", PALETTES.gold, 6, 16);
        else if (c.kind === "lucky")
          sparkle(fx, this.clock, head, "clover", SCHOOL_PALETTES.bloom, 6, 16);
        else if (c.kind === "frozen") {
          for (let i = 0; i < 6; i++)
            fx.add(
              this.clock,
              {
                kind: "p",
                shape: "shard",
                pal: PALETTES.frost,
                x: u.x + (i - 2.5) * 6,
                y: u.y - 8,
                vy: -30,
                fade: "out",
              },
              320,
              i * 30,
            );
        } else if (c.kind === "asleep" || c.kind === "napping")
          sparkle(
            fx,
            this.clock,
            { x: u.x + 10, y: u.y - 56 },
            "z",
            SCHOOL_PALETTES.hush,
            3,
            8,
          );
      }
      await this.hold(beat.base);
    } else if (
      e.change === "merged" ||
      e.change === "fed" ||
      e.change === "wound"
    ) {
      u.pips = u.pips.map((p) => (p.uid === c.uid ? pip : p));
      // Stoke: the Steam grows, and blows off the stack.
      if (deco && c.kind === "steam" && e.change === "fed")
        steamPuffs(fx, this.clock, this.body(u));
      // A condition topped up lands again, with the same rise or sink.
      else if (deco && e.change === "merged")
        conditionAura(fx, this.clock, !pip.bane, this.body(u), {
          x: u.x,
          y: u.y,
        });
    } else if (e.change === "refused") {
      this.text(`${name} refused`, "#d8d0c0", { x: u.x, y: u.y - 74 });
      if (deco)
        fx.add(
          this.clock,
          {
            kind: "ring",
            x: u.x,
            y: u.y - 24,
            r0: 22,
            r1: 26,
            pal: PALETTES.white,
          },
          260,
        );
      await this.hold(beat.base);
    } else {
      u.pips = u.pips.filter((p) => p.uid !== c.uid);
      if (deco) {
        this.scene.badges.push({
          stackId: u.id,
          kind: pip.kind,
          bane: pip.bane,
          mode: "expire",
          t0: this.scene.now,
          life: 480 / this.speed,
        });
        this.text(`${name} ends`, "#c8c0b0", { x: u.x, y: u.y - 74 });
      }
      await this.hold(beat.base);
    }
  }

  /** The targets of the batch's act as points, with the area's hexes. */
  private actTargets(beat: Beat): {
    points: Pt[];
    feet: Pt[];
    area: Pt[];
    hexes: Hex[];
  } {
    const b = this.batch;
    const points: Pt[] = [];
    const feet: Pt[] = [];
    const hexes: Hex[] = [];
    const addStack = (id: StackId): void => {
      const u = this.unit(id);
      if (!u || !u.visible) return;
      points.push(this.body(u));
      feet.push({ x: u.x, y: u.y });
    };
    const addHex = (h: Hex): void => {
      const p = hexToStage(h);
      points.push({ x: p.x, y: p.y - 8 });
      feet.push({ x: p.x, y: p.y + 14 });
      hexes.push(h);
    };
    const a = b?.action;
    const targets: readonly ActTarget[] =
      a &&
      (a.type === "heroAct" ||
        a.type === "creatureCast" ||
        a.type === "ability")
        ? a.targets
        : [];
    for (const t of targets) {
      if ("stack" in t) addStack(t.stack);
      else if ("hex" in t) addHex(t.hex);
    }
    if (points.length === 0 && b) {
      // No action (an opening rule): the stacks the act touched.
      const seen = new Set<string>();
      for (const x of b.beats) {
        const ev = x.event;
        if (ev.cause !== beat.index) continue;
        const id =
          ev.type === "harm"
            ? ev.targetId
            : ev.type === "condition" ||
                ev.type === "heal" ||
                ev.type === "summon"
              ? ev.stackId
              : null;
        if (id !== null && !seen.has(id)) {
          seen.add(id);
          addStack(id);
        }
        if (ev.type === "ground" && ev.change === "added")
          addHex(ev.feature.hex);
      }
    }
    // The area outline the act declares, if any.
    let area: Pt[] = [];
    const id =
      beat.event.type === "heroAct"
        ? beat.event.act
        : beat.event.type === "creatureCast"
          ? beat.event.spell
          : null;
    if (id !== null && b && a && hasAct(id)) {
      const def = act(id);
      const actor = "stackId" in a ? a.stackId : null;
      if (def.area && actor !== null) {
        try {
          area = def.area(b.before, actor, targets).map((h) => {
            const p = hexToStage(h);
            return { x: p.x, y: p.y + 6 };
          });
        } catch {
          area = [];
        }
      }
      const centre = hexes[0];
      if (area.length === 0 && centre && isBattleSpell(id)) {
        const r = spellRadius(spellDef(id));
        if (r !== null)
          area = discHexes(centre, r).map((h) => {
            const p = hexToStage(h);
            return { x: p.x, y: p.y + 6 };
          });
        // Cannon Shot: the whole row lights up.
        else if (spellDef(id).target === "row")
          area = rowHexes(centre.row).map((h) => {
            const p = hexToStage(h);
            return { x: p.x, y: p.y + 6 };
          });
      }
    }
    return { points, feet, area, hexes };
  }

  private async playAct(
    beat: Beat,
    e: Extract<BattleEvent, { type: "heroAct" | "creatureCast" | "ability" }>,
  ): Promise<void> {
    const deco = this.deco(beat);
    const fx = this.scene.fx;
    const before = this.batch?.before;
    if (e.type === "ability") {
      const u = this.unit(e.stackId);
      if (u && deco) {
        // The ability's own look (bzc.208): from the actor to its targets.
        let actId = e.ability;
        try {
          actId = ability(e.ability).act ?? e.ability;
        } catch {
          // An unregistered ability: its own id.
        }
        const look = abilityLook(actId);
        const { points, feet } = this.actTargets(beat);
        abilityAct(
          fx,
          this.clock,
          look,
          this.body(u),
          { x: u.x, y: u.y },
          points,
          feet,
        );
        this.glow(beat, u, look.pal[1], 300);
      }
      await this.hold(beat.base);
      return;
    }
    const side: BattleSide =
      e.type === "heroAct"
        ? e.side
        : (before?.stacks.find((s) => s.id === e.stackId)?.side ?? "attacker");
    const casterUnit =
      e.type === "creatureCast" ? this.unit(e.stackId) : undefined;
    const from: Pt = casterUnit
      ? { x: casterUnit.x, y: casterUnit.y - 40 }
      : heroPoint(side);
    const name = hasAct(e.type === "heroAct" ? e.act : e.spell)
      ? act(e.type === "heroAct" ? e.act : e.spell).name
      : "";
    if (beat.actKind === "command" || beat.actKind === "item") {
      const { points } = this.actTargets(beat);
      if (deco) {
        const command = beat.actKind === "command";
        this.scene.banners.push({
          text: name,
          sub: command ? "Command" : "Item",
          side,
          color: command ? "#ffd65c" : "#c8e6ff",
          t0: this.scene.now,
          life: (command ? 1100 : 900) / Math.min(this.speed, 2),
        });
        for (const p of points)
          sparkle(
            fx,
            this.clock,
            p,
            command ? "spark" : "px2",
            command ? PALETTES.gold : PALETTES.frost,
            6,
            16,
          );
        castFlourish(fx, this.clock, "accord", from);
      } else if (!this.fast()) {
        this.text(name, "#ffd65c", { x: STAGE_W / 2, y: STAGE_TOP + 4 }, true);
      }
      await this.hold(beat.base);
      return;
    }
    // A spell.
    const look = beat.look;
    if (!look) {
      await this.hold(beat.base);
      return;
    }
    if (!deco) {
      if (!this.fast())
        this.text(
          name,
          SCHOOL_COLORS[look.school],
          casterUnit
            ? { x: from.x, y: from.y - 30 }
            : { x: STAGE_W / 2, y: STAGE_TOP + 4 },
          true,
        );
      await this.hold(beat.base);
      return;
    }
    const { points, feet, area, hexes } = this.actTargets(beat);
    // A casting stack turns to its spell's first target.
    const aim = points.find(
      (p) => casterUnit && Math.abs(p.x - casterUnit.x) > 1,
    );
    if (casterUnit && aim) faceToward(casterUnit, aim.x);
    const s = look.school;
    const el = look.element;
    castFlourish(
      fx,
      this.clock,
      s,
      casterUnit
        ? { x: casterUnit.x, y: casterUnit.y }
        : { x: from.x, y: from.y + 30 },
      el,
    );
    if (casterUnit) {
      this.text(name, SCHOOL_COLORS[s], { x: from.x, y: from.y - 34 });
      this.glow(beat, casterUnit, SCHOOL_COLORS[s], 420);
    }
    await this.hold(110);
    let travel = 0;
    switch (look.shape) {
      case "bolt":
        for (const p of points)
          travel = Math.max(travel, spellBolt(fx, this.clock, s, from, p, el));
        break;
      case "touch":
      case "tool":
        for (const p of points)
          travel = Math.max(
            travel,
            look.shape === "touch" ? spellTouch(fx, this.clock, s, p, el) : 80,
          );
        break;
      case "beam": {
        const [p0, p1] = points;
        if (p0 && p1 && (p0.x !== p1.x || p0.y !== p1.y))
          travel = spellBeam(fx, this.clock, s, p0, p1);
        else if (p0) travel = spellBolt(fx, this.clock, s, from, p0, el);
        break;
      }
      case "burst": {
        const centre = points[0];
        if (centre && el !== "lightning")
          travel = spellBolt(fx, this.clock, s, from, centre, el);
        else travel = 60;
        break;
      }
      case "ground":
      case "summon":
        travel = 60;
        break;
      case "wave": {
        const friends = (this.batch?.before.stacks ?? []).filter(
          (x) => x.side === side && x.count > 0,
        );
        friends.forEach((x, i) => {
          const u = this.unit(x.id);
          if (u && u.visible)
            spellTouch(
              fx,
              {
                now: this.scene.now + (i * 40) / this.speed,
                rate: this.clock.rate,
              },
              s,
              this.body(u),
              el,
            );
        });
        travel = 200;
        break;
      }
    }
    await this.hold(Math.min(260, travel));
    const c = this.clock;
    switch (look.shape) {
      case "burst":
        spellBurst(
          fx,
          c,
          s,
          points[0] ?? from,
          area.length > 0 ? area : points,
          el,
        );
        // The area's hexes light up in the spell's colours (bzc.208).
        for (const p of area) {
          const o = points[0] ?? p;
          fx.add(
            c,
            {
              kind: "hex",
              x: p.x,
              y: p.y - 6,
              r: 28,
              pal: schoolPalette(s, el),
            },
            420,
            Math.hypot(p.x - o.x, p.y - o.y) * 0.8,
          );
        }
        break;
      case "ground":
        // The hexes spawn as their ground events play; mark the line now.
        for (const h of hexes) {
          const p = hexToStage(h);
          fx.add(
            c,
            {
              kind: "ring",
              x: p.x,
              y: p.y + 6,
              r0: 4,
              r1: 16,
              pal: SCHOOL_PALETTES[s],
              flat: 0.5,
            },
            280,
          );
        }
        break;
      case "summon":
        for (const p of feet) summonRise(fx, c, s, p);
        break;
      case "wave": {
        const friends = (this.batch?.before.stacks ?? []).filter(
          (x) => x.side === side && x.count > 0,
        );
        for (const x of friends) {
          const u = this.unit(x.id);
          if (u && u.visible)
            schoolImpact(fx, c, s, this.body(u), { x: u.x, y: u.y }, el, true);
        }
        break;
      }
      case "beam":
        break;
      default:
        points.forEach((p, i) =>
          schoolImpact(fx, c, s, p, feet[i] ?? p, el, look.shape !== "bolt"),
        );
        // War Paint (bead bzc.217): orange streaks rise on the painted.
        if (e.type === "creatureCast" && e.spell === "war-paint")
          points.forEach((p, i) => warPaint(fx, c, p, feet[i] ?? p));
    }
    await this.hold(Math.max(0, DURATIONS.cast - 110 - Math.min(260, travel)));
  }
}
