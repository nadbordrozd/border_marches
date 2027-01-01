/**
 * The battle screen: an interactive, animated front end for the
 * deterministic engine in src/core/battle.
 *
 * Entry point for the game: {@link openBattleScreen} takes the adventure
 * layer's BattleSetup (src/core/game/battle.ts), lets the player fight the
 * attacker's side while the AI plays the other, and resolves with the
 * game-level BattleResult that applyBattleResult takes. `autoResolve`
 * fights both sides with the AI at once and only shows the result dialog.
 */

import {
  DEFAULT_MAX_ROUNDS,
  fightValueLeft,
  activeStack,
  applyAction,
  autoDeploy,
  battleResult,
  DECK_GUN_EFFECT,
  LAYOUT_NAMES,
  autoPlayTurns,
  chooseAiAction,
  createBattle,
  deployingSides,
  enemyIntents,
  enemySide,
  holdsScrolls,
  engineSetupFromGame,
  gameResultFromEngine,
  getStack,
  hexIndex,
  isAlive,
  legalActions,
  reachableHexes,
  takeBackIndex,
} from "../../core/battle/index.ts";
import type {
  BattleAction,
  HistoryEntry,
  BattleEvent,
  BattleResult as EngineBattleResult,
  BattleSetup as EngineBattleSetup,
  BattleSide,
  BattleStack,
  BattleState,
  StackId,
} from "../../core/battle/index.ts";
import { MARKER_ICONS } from "../../assets/icons.ts";
import { assetUrl } from "../../assets/manifest.ts";
import type {
  BattleResult as GameBattleResult,
  BattleSetup as GameBattleSetup,
} from "../../core/game/battle.ts";
import { battleCue, victoryCue } from "../../audio/cues.ts";
import { playSound } from "../../audio/sound.ts";
import {
  battleGround,
  creaturePortraitUrl,
  loadBattleArt,
} from "../../render/battle/assets.ts";
import type { BattleArt } from "../../render/battle/assets.ts";
import {
  canvasBacking,
  hexToStage,
  stageToView,
  stageView,
  viewToStage,
} from "../../render/battle/geometry.ts";
import type { Point, StageView } from "../../render/battle/geometry.ts";
import {
  deckGunSides,
  drawnObstacles,
  navalArtFor,
} from "../../render/battle/naval.ts";
import { frameLoop, resetCanvas } from "../../render/frames.ts";
import { paintBackground, renderBattle } from "../../render/battle/renderer.ts";
import { drawSceneryView } from "../../render/battle/scenery.ts";
import { battleHeroLooks } from "./hero-looks.ts";
import {
  EMPTY_OVERLAY,
  createScene,
  pruneEffects,
  syncScene,
} from "../../render/battle/scene.ts";
import type {
  HexLabel,
  HexMark,
  Overlay,
  Scene,
  TargetFocus,
} from "../../render/battle/scene.ts";
import { Animator, nextSpeed, speedLabel } from "./animate.ts";
import {
  battleSpeedPref,
  onMotionChange,
  reducedMotion,
  setBattleSpeedPref,
} from "../motion.ts";
import { flipChildren } from "../anim.ts";
import type { Speed } from "./animate.ts";
import { badgeAt, intentMarkers, sizedName } from "./grammar.ts";
import { figureOf } from "../../render/battle/figure.ts";
import { headBox, sceneTags } from "../../render/battle/tags.ts";
import { tipSpot } from "./tip-place.ts";
import type { TagBox } from "../../render/battle/tags.ts";
import type { TipBox } from "./tip-place.ts";
import { conditionCard } from "./condition-card.ts";
import {
  bookSwitchOff,
  spellSwitchOff,
  switchIdle,
  switchPlan,
  switchRule,
} from "./switches.ts";
import type { SwitchKind } from "./switches.ts";
import { roundLimitInfo, stackInfo } from "./info.ts";
import { queueCount, queueLap, queueSlots, turnQueue } from "./queue.ts";
import { drawnIcon } from "./bar-icons.ts";
import { dress, heroEnd, railFit, renderActive } from "./rail.ts";
import type { HeroEnd, RailFit } from "./rail.ts";
import type { QueueEntry } from "./queue.ts";
import { mouseRests, pinTipAt, setTip, tipCard } from "../tooltip.ts";
import { hoverIntent, indexLegalActions, pointAtField } from "./intent.ts";
import type { HoverIntent, LegalIndex } from "./intent.ts";
import { conjugate, creatureName, summarizePreview } from "./preview.ts";
import { effectLogLine } from "./effect-log.ts";
import type { CreatureCount } from "./losses.ts";
import { showResult } from "./result-window.ts";
import { resultModel, type TimeUp } from "./result.ts";
import {
  castAction,
  castPreview,
  castSteps,
  creatureBook,
  echoOptions,
  fuelOptions,
  heroBook,
  heroSideNow,
  isOwnLoss,
  nextStep,
  spellAreaHexes,
  stepPrompt,
} from "./magic.ts";
import type { BookEntry, CastPreview, ConditionOption } from "./magic.ts";
import { BOOK_STAGE, manaLeft } from "../painted-book.ts";
import { preloadPainted, stageScale } from "../painted-scene.ts";
import { BATTLE_RAIL } from "../../assets/painted-ui.ts";
import { renderBook, renderCastStrip, switchButton } from "./spellbook.ts";
import type { StripSwitch } from "./spellbook.ts";
import {
  SWITCH_OFF,
  bookPick,
  castOptions,
  cycleSwitch,
  fieldInput,
  optionInput,
  switchChoice,
  toggleSwitch,
} from "./cast-flow.ts";
import type {
  CastContext,
  CastInput,
  CastOption,
  CastSwitch,
} from "./cast-flow.ts";
import {
  bookSummons,
  isAdventureSpell,
  isBattleSpell,
  registerSpells,
  spellDef,
  spellInfo,
} from "../../core/magic/index.ts";
import {
  ANYWHERE,
  castChoices,
  castChoicesAt,
  choiceStacks,
  effectiveChoices,
  lineEnd,
  withTargetStatus,
} from "./spell-targets.ts";
import type { CastChoice } from "./spell-targets.ts";
import {
  ability as abilityDef,
  act,
  conditionName,
  findPath,
  hasAct,
  sameHex,
} from "../../core/battle/index.ts";
import type {
  ActTarget,
  AttackAction,
  ConditionRef,
  Hex,
} from "../../core/battle/index.ts";
import { actionBar, actionForKey } from "./actions.ts";
import {
  aimAction,
  catapultChoices,
  overTheWalls,
  siegeHexLines,
  siegeLogLine,
  siegeStackLines,
} from "./siege-ui.ts";
import type { CatapultChoice } from "./siege-ui.ts";
import { isLegalAction, isStanding, pieceAt } from "../../core/battle/index.ts";
import type { SiegePieceId } from "../../core/battle/index.ts";
import { DeployPhase } from "./deploy.ts";
import type { ActionIcon, BarAction, BarContext } from "./actions.ts";
import {
  renderActPanel,
  renderActionBar,
  slipButton,
  slipIcon,
} from "./actionbar.ts";
import {
  BATTLE_TOUCH,
  BATTLE_TOUCH_BUTTONS,
  battleKeys,
  statusLine,
} from "./status.ts";
import type { ActHover, ActStatus, StatusLine, StatusMode } from "./status.ts";
import { noTargetReason as spellNoTarget } from "./spell-targets.ts";
import { iconElement } from "../icons.ts";
import { rulesText } from "../keywords.ts";
import { cursorStyle } from "../cursors.ts";
import { longShot, longShotLine } from "./long-shot.ts";
import {
  addTarget,
  afterChoices,
  areaHexes,
  backStep,
  choices,
  choicesAt,
  isComplete,
  isFull,
  modeAction,
  modeName,
  modePrompt,
  pickFrom,
  pickStack,
  shotAreaHexes,
  strikeAreaHexes,
  startMode,
  stepKind,
  walkAfterRange,
  withAfter,
  withHearten,
} from "./targeting.ts";
import type { ActMode, AfterChoice, Choice, ModeKind } from "./targeting.ts";
import {
  fromLongPress,
  isTouch,
  keysShown,
  touchCapable,
  touchDevice,
  words,
} from "../touch.ts";
import { TapConfirm, touchWords } from "../touch-input.ts";
import "./battle.css";

function actName(id: string): string {
  return hasAct(id) ? act(id).name : id;
}

function actKindOf(id: string): string | null {
  return hasAct(id) ? act(id).kind : null;
}

/** An act being aimed from the action bar (targeting.ts). */
interface Aiming {
  /** The bar action that started it (its icon and rule text). */
  readonly bar: BarAction;
  mode: ActMode;
  choices: Choice[];
  /** The walk-first hex of the completing target, once chosen. */
  from: Hex | null;
  /** The valid target under the pointer, with its exact rehearsal. */
  hover: {
    readonly key: string;
    readonly choice: Choice;
    readonly from: Hex | null;
    readonly preview: CastPreview | null;
  } | null;
}

/** Hit and Run: the attack is chosen, the step after it is being picked. */
interface AfterStep {
  readonly attack: AttackAction;
  readonly choices: readonly AfterChoice[];
  hover: AfterChoice | null;
  preview: CastPreview;
}

/**
 * A cast being aimed (RULES_V2 2.4, bead bzc.234): the page and its
 * targets; the click that completes them casts (cast-flow.ts).
 */
interface Casting {
  readonly entry: BookEntry;
  targets: ActTarget[];
  /** A condition step: the stack whose conditions are offered. */
  pickFor: StackId | null;
  /** The strip's chips (a condition, +2 or -2), when the step has them. */
  options: CastOption[];
  /** The chip pointed at, or tapped once by finger, or null. */
  optionOn: number | null;
  /** The valid target under the pointer; the rehearsal when it is the last. */
  hover: {
    target: ActTarget;
    /** The complete targets when this one is the last, else null. */
    full: readonly ActTarget[] | null;
    preview: CastPreview | null;
  } | null;
  /** Every valid target of the next step (spell-targets.ts). */
  choices: CastChoice[];
  /** The targets the choices were computed for. */
  choicesFor: string;
  /** Why Echo and Fuel can do nothing from here on (null: they can). */
  off: Record<SwitchKind, string | null>;
  /** Why the last click was refused (a target that would change nothing). */
  notice: string | null;
}

export interface BattleScreenOptions {
  /** Sides the player controls (default: the attacker, i.e. the hero). */
  readonly playerSides?: readonly BattleSide[];
  /** Fight both sides with the AI instantly; only the result dialog shows. */
  readonly autoResolve?: boolean;
  /** Show the result dialog (default true). */
  readonly showResult?: boolean;
  /**
   * Shows the window after the battle in place of the screen's own, which
   * knows only the battle: the game says what became of the hero. `time`
   * is set when the round limit ended it.
   */
  readonly onResult?: (
    result: GameBattleResult,
    time: TimeUp | null,
  ) => Promise<void>;
  /** Initial animation speed (default: the player's last choice). */
  readonly speed?: Speed;
  /**
   * A harness: stop after this many rounds with no winner (default
   * DEFAULT_MAX_ROUNDS, the engine's limit, where the engine itself ends
   * the battle with a verdict).
   */
  readonly maxRounds?: number;
  /**
   * Start from this engine state (built from `engineSetupFromGame(setup)`)
   * instead of a fresh battle. Debug views and tests.
   */
  readonly startState?: BattleState;
  /**
   * Asks whether to retreat, naming what is left of the army (bead
   * bzc.321.32); without it Retreat ends the battle at once (debug views).
   */
  readonly askRetreat?: (
    left: readonly CreatureCount[],
    side: BattleSide,
  ) => Promise<boolean>;
  /** Called once the art is loaded and the field is on screen. */
  readonly onReady?: () => void;
  /**
   * The players' colours by side, for the heroes' banners (bead bzc.224);
   * a side left out takes its owner's default player colour.
   */
  readonly sideColours?: Partial<Record<BattleSide, string>>;
}

export interface BattleOutcome {
  /** For applyBattleResult. */
  readonly result: GameBattleResult;
  /** The engine's view: rounds, survivors per stack, HP killed per side. */
  readonly engine: EngineBattleResult;
}

/**
 * Runs a battle in `container` and resolves with the game-level result once
 * the player closes the result dialog. The screen removes itself.
 */
export async function openBattleScreen(
  container: HTMLElement,
  setup: GameBattleSetup,
  options: BattleScreenOptions = {},
): Promise<GameBattleResult> {
  return (await runBattleScreen(container, setup, options)).result;
}

/** Like {@link openBattleScreen}, also returning the engine's result. */
export function runBattleScreen(
  container: HTMLElement,
  setup: GameBattleSetup,
  options: BattleScreenOptions = {},
): Promise<BattleOutcome> {
  return new BattleScreen(container, setup, options).run();
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = words(text);
  return e;
}

/** Lines of a cast's forecast in its field tip, besides the own losses. */
const TIP_SUMMARY = 4;

/**
 * A cast's forecast for its field tip: what it costs your own stacks, each
 * in red and none left out (Cannon Shot), then the first few others.
 */
function summaryLines(summary: readonly string[]): HTMLElement[] {
  const own = summary.filter(isOwnLoss);
  const rest = summary.filter((s) => !isOwnLoss(s));
  const more = rest.length - TIP_SUMMARY;
  return [
    ...own.map((s) => el("div", "bm-tip-loss", s)),
    ...rest.slice(0, TIP_SUMMARY).map((s) => el("div", "bm-tip-act", s)),
    ...(more > 0 ? [el("div", "bm-tip-cond", `and ${more} more`)] : []),
  ];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** How long a clicked queue portrait's stack blinks on the field. */
const QUEUE_FLASH_MS = 1300;
/** Clicks this soon after one that skipped an animation do nothing. */
const SKIP_GRACE_MS = 400;

/** The key of a rail button on its card, when there are keys. */
function keyLine(key: string): string | null {
  return keysShown() ? `Key: ${key}` : null;
}

/** The page hook the scripted touch check reads (window.__bmBattle). */
export interface BattleHook {
  state(): BattleState;
  /** The target a first tap previewed (TapConfirm), or null. */
  armed(): string | null;
  /** What the pointer or the last tap means on the field. */
  intent(): HoverIntent["kind"];
  /** The hex a stage point stands for, by the figures as drawn. */
  pointAt(p: Point): { hex: Hex | null; pointer: Point };
  /** Whether an animation plays. */
  animating(): boolean;
  /** The cast being aimed: its page, chosen targets and next step. */
  cast(): {
    readonly spell: string;
    readonly targets: readonly ActTarget[];
    readonly step: string | null;
    readonly pickFor: StackId | null;
  } | null;
  /**
   * Every stack on the field: the middle of its hex, its head and the marks
   * drawn on it, in page pixels; `scale` is page pixels per stage pixel.
   */
  marks(): {
    readonly scale: number;
    readonly stacks: readonly {
      readonly id: StackId;
      readonly hex: { readonly x: number; readonly y: number };
      readonly head: TipBox;
      readonly marks: readonly (TipBox & { readonly kind: string })[];
    }[];
  };
}

declare global {
  interface Window {
    __bmBattle?: BattleHook;
  }
}

class BattleScreen {
  private readonly root = el("div", "bm-battle");
  private readonly top = el("div", "bm-top");
  private readonly stageWrap = el("div", "bm-stage-wrap");
  private readonly canvas = el("canvas", "bm-canvas");
  /** The ground beside and under the rail: still, drawn once a layout. */
  private readonly apron = el("canvas", "bm-canvas bm-apron");
  private readonly tip = el("div", "bm-tip");
  /** The status line (UI2-05): what a click does now, and the last event. */
  private readonly status = el("div", "bm-status");
  private readonly statusText = el("span", "bm-status-text");
  private readonly statusLog = el("span", "bm-status-log");
  private statusLook = "";
  /** Auto, Speed and the Keys help: a small cluster at the bar's right. */
  private readonly sys = el("div", "bm-sys");
  private readonly autoBtn = el("button", "bm-sys-btn bm-sys-auto");
  private readonly speedBtn = el("button", "bm-sys-btn bm-sys-speed");
  private readonly speedText = el("span", "bm-act-badge");
  private readonly logBtn = el("button", "bm-sys-btn bm-sys-log");
  private readonly helpBtn = el("button", "bm-sys-btn bm-sys-help", "?");
  private readonly help = el("div", "bm-help");
  /** The bar row: hero portraits at its ends, the actions, the cluster. */
  private readonly barRow = el("div", "bm-actionbar");
  private readonly actionBarEl = el("div", "bm-actbar-main");
  private readonly book = el("div", "bm-book");
  private readonly castBox = el("div", "bm-cast");
  /** The stack whose turn it is, on the rail. */
  private readonly active = el("button", "bm-active");
  private activeLook = "";
  private readonly logBox = el("div", "bm-log");
  private readonly heroes: Partial<Record<BattleSide, HeroEnd>> = {};
  /** How the rail lies in the window (rail.ts). */
  private rail: RailFit = railFit(1280, 800);
  private casting: Casting | null = null;
  /** Echo and Fuel, armed for the next cast (E and F; bead bzc.234). */
  private switches: { echo: CastSwitch; fuel: CastSwitch } = {
    echo: SWITCH_OFF,
    fuel: SWITCH_OFF,
  };
  /** The open book's handle: redraws its detail when a switch changes. */
  private bookView: { refresh(): void } | null = null;
  /** The places of Echo and Fuel in the book's head, redrawn on a press. */
  private bookSwitches: HTMLElement[] = [];
  /** Why Echo and Fuel can do nothing for the open book, or null. */
  private bookOff: Record<SwitchKind, string | null> = {
    echo: null,
    fuel: null,
  };
  /** The action bar as last computed, and what it was computed for. */
  private bar: BarAction[] = [];
  private barFor: { state: BattleState; ctx: string } | null = null;
  private barLook = "";
  private aiming: Aiming | null = null;
  /**
   * The catapult's aim mode (bead bzc.256): the keyboard's place in the
   * choices (standing pieces, then automatic), or null.
   */
  private catapultAim: { cursor: number } | null = null;
  private afterStep: AfterStep | null = null;
  /**
   * The extra turn of a Heartened stack: taken after this action only when
   * the player asked for it (bead bzc.321.6).
   */
  private heartenSpend = false;
  private heartenFor = "";
  /** Applied actions this battle, for take-back (RULES_V2 1.13). */
  private history: HistoryEntry[] = [];
  private readonly info = el("div", "bm-info");
  private readonly playerSides: ReadonlySet<BattleSide>;
  private readonly maxRounds: number;

  private state: BattleState;
  private startEvents: readonly BattleEvent[];
  /** The deployment phase before round 1 (Vanguard), while it lasts. */
  private deploying: DeployPhase | null = null;
  private deployDone: ((setup: EngineBattleSetup) => void) | null = null;
  /** Where a drag started during deployment. */
  private dragFrom: Hex | null = null;
  /** A drag just ended: the click that follows it is not a pick. */
  private suppressClick = false;
  /**
   * By finger (bead bzc.223): the target a first tap previewed; a second
   * tap on the same one (same action, same attack side) does it.
   */
  private readonly tapConfirm = new TapConfirm();
  private scene: Scene;
  private animator: Animator;
  private art: BattleArt | null = null;
  private background: HTMLCanvasElement | null = null;
  /** Where the stage sits on the canvas, which fills the stage wrapper. */
  private view: StageView = { zoom: 1, x: 0, y: 0 };
  /** Canvas pixels per CSS pixel (canvasBacking). */
  private backing = 1;
  /** The ground pattern of each canvas, for beyond the stage. */
  private readonly grounds = new WeakMap<
    CanvasRenderingContext2D,
    CanvasPattern
  >();
  /** Ends the frame loop. */
  private stopFrames: () => void = () => undefined;
  /** The last frame was cut short by an error. */
  private frameBroke = false;
  private legal: LegalIndex = indexLegalActions([]);
  private pointer: Point | null = null;
  private intent: HoverIntent = { kind: "none" };
  private auto: boolean;
  private animating = false;
  /** The press under way began while an animation played: it skips it. */
  private pressSkips = false;
  /** When a click last skipped an animation. */
  private skippedAt = -Infinity;
  private pendingAction: ((a: BattleAction | "undo" | "auto") => void) | null =
    null;
  /** The fight as the computer plays it out for the player (Auto). */
  private script: BattleAction[] | null = null;
  /** The question whether to retreat is open. */
  private asking = false;
  private infoFor: StackId | null = null;
  /** The stack whose queue portrait is under the pointer (UI2-03). */
  private queueHover: StackId | null = null;
  /** A queue portrait was clicked: that stack blinks from `t0`. */
  private beacon: { id: StackId; t0: number } | null = null;
  private log: string[] = [];
  private readonly cleanup: (() => void)[] = [];

  constructor(
    private readonly container: HTMLElement,
    private readonly setup: GameBattleSetup,
    private readonly options: BattleScreenOptions,
  ) {
    registerSpells();
    this.playerSides = new Set(options.playerSides ?? ["attacker"]);
    this.maxRounds = options.maxRounds ?? DEFAULT_MAX_ROUNDS;
    this.auto = options.autoResolve === true;
    if (options.startState) {
      this.state = options.startState;
      this.startEvents = [];
    } else {
      // Deployment (Vanguard): the AI places the sides it plays; the
      // player's deploying side gets the phase, unless auto-resolving.
      const engineSetup = engineSetupFromGame(setup);
      const sides = deployingSides(engineSetup);
      const mine = this.auto
        ? undefined
        : sides.find((s) => this.playerSides.has(s));
      const placed = autoDeploy(
        engineSetup,
        sides.filter((s) => s !== mine),
      );
      if (mine !== undefined) {
        this.deploying = new DeployPhase(placed, mine, {
          changed: (state) => {
            this.state = state;
            syncScene(this.scene, state);
            this.refreshHud();
            this.updateOverlay();
          },
          done: (s) => this.deployDone?.(s),
        });
        this.state = this.deploying.state();
        this.startEvents = [];
      } else {
        const start = createBattle(placed);
        this.state = start.state;
        this.startEvents = start.events;
      }
    }
    this.scene = createScene(this.state);
    this.animator = new Animator(this.scene, {
      onTurn: () => this.refreshHud(),
      onRound: (round) => {
        this.scene.round = round;
        this.refreshHud();
      },
      onLog: (e, before) => {
        this.logEvent(e, before);
        if (this.animator.speed !== Infinity) {
          const cue = battleCue(e, before);
          // A little pitch spread keeps a run of blows from sounding canned.
          if (cue !== null) playSound(cue, { jitter: 0.06 });
        }
      },
    });
    this.animator.speed = options.autoResolve
      ? Infinity
      : (options.speed ?? battleSpeedPref());
    this.animator.reduced = reducedMotion();
    this.scene.reduced = this.animator.reduced;
    this.cleanup.push(
      onMotionChange((reduced) => {
        this.animator.reduced = reduced;
        this.scene.reduced = reduced;
      }),
    );
    this.buildDom();
  }

  // ------------------------------------------------------------------ DOM

  private buildDom(): void {
    const { root } = this;
    this.stageWrap.append(this.canvas, this.apron, this.tip);
    preloadPainted(Object.values(BATTLE_RAIL));
    dress(this.barRow, BATTLE_RAIL.rail);
    dress(this.status, BATTLE_RAIL.plaque, "round");
    dress(this.castBox, BATTLE_RAIL.slip, "round");
    for (const b of [this.autoBtn, this.speedBtn, this.logBtn, this.helpBtn])
      dress(b, BATTLE_RAIL.cell);
    for (const b of [
      this.autoBtn,
      this.speedBtn,
      this.logBtn,
      this.helpBtn,
      this.active,
    ])
      b.type = "button";
    this.autoBtn.append(drawnIcon("auto"));
    this.speedBtn.append(drawnIcon("speed"), this.speedText);
    this.logBtn.append(drawnIcon("log"));
    this.sys.append(this.autoBtn, this.speedBtn, this.logBtn, this.helpBtn);
    const centre = el("div", "bm-centre");
    centre.append(this.active, this.status);
    this.barRow.append(this.castBox, this.actionBarEl, centre, this.sys);
    this.barRow.setAttribute("role", "group");
    this.barRow.setAttribute("aria-label", "Commands");
    this.renderHeroes();
    this.status.append(this.statusText, this.statusLog);
    this.status.setAttribute("role", "status");
    this.info.hidden = true;
    this.book.hidden = true;
    this.castBox.hidden = true;
    this.help.hidden = true;
    this.logBox.hidden = true;
    this.stageWrap.append(this.book);
    root.append(
      this.stageWrap,
      this.top,
      this.barRow,
      this.info,
      this.logBox,
      this.help,
    );
    this.container.append(root);

    setTip(this.autoBtn, () =>
      tipCard(this.auto ? "Auto-combat: on" : "Auto-combat", [
        this.auto
          ? "The AI plays your side; press to take over."
          : "The AI plays your side.",
        keyLine("A"),
      ]),
    );
    setTip(this.speedBtn, () =>
      tipCard(speedLabel(this.animator.speed), [
        "How fast the animations run. A click on the field or Space skips one.",
        keyLine("S"),
      ]),
    );
    setTip(this.logBtn, () =>
      tipCard("What happened", [
        ...(this.log.length === 0 ? ["Nothing yet."] : this.log.slice(-6)),
        keyLine("L"),
      ]),
    );
    setTip(this.helpBtn, () =>
      tipCard("Keys and how to play a battle", [keyLine("?")]),
    );
    this.helpBtn.setAttribute("aria-label", "Keys and controls (?)");
    this.logBtn.setAttribute("aria-label", "What happened (L)");

    this.on(this.autoBtn, "click", () => this.toggleAuto());
    this.on(this.speedBtn, "click", () => this.cycleSpeed());
    this.on(this.helpBtn, "click", () => this.toggleHelp());
    this.on(this.help, "click", () => this.toggleHelp(false));
    this.on(this.logBtn, "click", () => this.toggleLog());
    this.on(this.logBox, "click", () => this.toggleLog(false));
    // The stack on the rail: its full card, also for a finger.
    this.on(this.active, "click", () => {
      const a = activeStack(this.state);
      if (a === null) return;
      if (this.infoFor === a.id) this.closeInfo();
      else this.openInfo(a.id);
    });
    setTip(this.active, () => this.activeCard());
    this.on<PointerEvent>(this.canvas, "pointermove", (e) =>
      this.onPointerMove(e),
    );
    this.on<PointerEvent>(this.canvas, "pointerleave", (e) => {
      // A lifted finger leaves the canvas: what its tap previewed stays
      // for the second tap (bead bzc.223).
      if (e.pointerType === "touch") return;
      this.pointer = null;
      this.updateHover();
    });
    this.on<MouseEvent>(this.canvas, "click", (e) => this.onClick(e));
    this.on<PointerEvent>(this.canvas, "pointerdown", (e) =>
      this.onPointerDown(e),
    );
    this.on<PointerEvent>(this.canvas, "pointerup", (e) => this.onPointerUp(e));
    this.on<MouseEvent>(this.canvas, "contextmenu", (e) =>
      this.onContextMenu(e),
    );
    // Beside the rail there is ground to press too, off every hex.
    this.on<MouseEvent>(this.apron, "click", (e) => this.onClick(e));
    this.on<MouseEvent>(this.apron, "contextmenu", (e) =>
      this.onContextMenu(e),
    );
    this.on(this.info, "click", () => this.closeInfo());
    this.on<KeyboardEvent>(window, "keydown", (e) => this.onKey(e));
    const ro = new ResizeObserver(() => this.layout());
    ro.observe(this.stageWrap);
    this.cleanup.push(() => ro.disconnect());
    // Hook for the scripted touch check (tools and evidence only).
    window.__bmBattle = {
      state: () => this.state,
      armed: () => this.tapConfirm.current(),
      intent: () => this.intent.kind,
      pointAt: (p) => this.pointAt(p),
      animating: () => this.animating,
      cast: () => {
        const c = this.casting;
        return c === null
          ? null
          : {
              spell: c.entry.id,
              targets: [...c.targets],
              step: nextStep(c.entry.id, c.targets),
              pickFor: c.pickFor,
            };
      },
      marks: () => this.pageMarks(),
    };
    this.cleanup.push(() => {
      delete window.__bmBattle;
    });
  }

  private on<E extends Event>(
    target: EventTarget,
    type: string,
    fn: (e: E) => void,
  ): void {
    const handler = fn as EventListener;
    target.addEventListener(type, handler);
    this.cleanup.push(() => target.removeEventListener(type, handler));
  }

  /**
   * The canvas fills the stage wrapper down to the rail; the stage is zoomed
   * in quarter steps to fit the field (bead UI2-02) and the ground runs on to
   * the edges, under the rail on a canvas of its own (`apron`): the one that
   * is drawn every frame stays as small as it can be.
   */
  private layout(): void {
    const w = this.stageWrap.clientWidth;
    const h = this.stageWrap.clientHeight;
    if (w === 0 || h === 0) return;
    const dpr = window.devicePixelRatio || 1;
    this.rail = railFit(w, h, dpr);
    const { style } = this.root;
    style.setProperty("--rail-scale", String(this.rail.scale));
    style.setProperty("--rail-w", `${this.rail.width}px`);
    style.setProperty("--rail-h", `${this.rail.height}px`);
    this.root.classList.toggle("bm-wide", this.rail.wide);
    this.root.classList.toggle("ps-shrunk", this.rail.scale < 1);
    // The ground runs on under the rail; the field stands above it. An open
    // book takes the rail's place and the field draws back.
    this.view = stageView(w, h - this.footHeight(), dpr);
    this.backing = canvasBacking(this.view.zoom, dpr);
    const field = h - this.rail.height;
    for (const [canvas, top, height] of [
      [this.canvas, 0, field],
      [this.apron, field, h - field],
    ] as const) {
      canvas.style.top = `${top}px`;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${height}px`;
      canvas.style.imageRendering = this.backing === dpr ? "" : "auto";
      canvas.width = Math.round(w * this.backing);
      canvas.height = Math.round(height * this.backing);
    }
    const under = this.apron.getContext("2d");
    if (under !== null) this.drawGround(under, field);
    // For the debug routes' pointer helper (debug.ts).
    this.canvas.dataset.zoom = String(this.view.zoom);
    this.canvas.dataset.x = String(this.view.x);
    this.canvas.dataset.y = String(this.view.y);
    this.placeTip();
    // The queue shows as many portraits as the new width holds.
    this.renderTop(false);
    this.refreshBar();
  }

  /** How much of the stage the rail, or the open book, covers from below. */
  private footHeight(): number {
    if (this.book.hidden) return this.rail.height;
    const scale = stageScale(
      { w: innerWidth, h: innerHeight },
      BOOK_STAGE.full,
      window.devicePixelRatio || 1,
    );
    this.book.style.setProperty("--ps-scale", String(scale));
    this.book.classList.toggle("ps-shrunk", scale < 1);
    return BOOK_STAGE.low.h * scale;
  }

  /**
   * The book lies down at the foot of the field, over the action bar, or is
   * taken away. The field draws back to make room, both armies in view, and
   * comes near again; the short glide between the two is for the eye only.
   */
  private showBook(open: boolean): void {
    if (this.book.hidden !== open) return;
    const from = this.view;
    this.book.hidden = !open;
    this.root.classList.toggle("bm-reading", open);
    this.layout();
    if (reducedMotion() || typeof this.canvas.animate !== "function") return;
    const k = from.zoom / this.view.zoom;
    this.canvas.animate(
      [
        {
          transform: `translate(${from.x - this.view.x * k}px, ${from.y - this.view.y * k}px) scale(${k})`,
        },
        { transform: "none" },
      ],
      { duration: 180, easing: "ease-out" },
    );
  }

  /** The height of the window above the rail, in CSS pixels. */
  private fieldRoom(): number {
    return this.stageWrap.clientHeight - this.footHeight();
  }

  /** Where the banners of the turn order end, over the field (px). */
  private bannerFoot(): number {
    return (
      this.top.getBoundingClientRect().bottom -
      this.stageWrap.getBoundingClientRect().top
    );
  }

  /** CSS pixel position of a stage point, relative to the stage wrapper. */
  private toWrap(p: Point): Point {
    const rect = this.canvas.getBoundingClientRect();
    const wrap = this.stageWrap.getBoundingClientRect();
    const v = stageToView(p, this.view);
    return { x: rect.left - wrap.left + v.x, y: rect.top - wrap.top + v.y };
  }

  /** What a stage point is on: a stack to choose by its drawn figure. */
  private pointAt(p: Point): { hex: Hex | null; pointer: Point } {
    return pointAtField(this.state, p, (s) => {
      const u = this.scene.units.get(s.id);
      return this.art === null || u === undefined || !this.choosable(s)
        ? null
        : figureOf(this.art.units, u);
    });
  }

  /** Whether a click on the stack does something now. */
  private choosable(s: BattleStack): boolean {
    if (this.deploying !== null || this.afterStep || this.catapultAim)
      return false;
    if (this.casting) return this.castValidAt(s.hex);
    if (this.aiming) return choicesAt(this.aiming.choices, s.hex).length > 0;
    const { attacks, shots, swapShots } = this.legal;
    return [attacks, shots, swapShots].some((of) => of.has(s.id));
  }

  private toStage(e: MouseEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return viewToStage(
      { x: e.clientX - rect.left, y: e.clientY - rect.top },
      this.view,
    );
  }

  // ----------------------------------------------------------- main loop

  async run(): Promise<BattleOutcome> {
    const engineStacks = this.state.stacks;
    // A sea layout's look (NAVAL.md 3.8): deck, water, masts, deck guns.
    const guns = deckGunSides(this.state, DECK_GUN_EFFECT);
    for (const side of ["attacker", "defender"] as const)
      if ((this.setup[side].deckGun ?? 0) > 0 && !guns.includes(side))
        guns.push(side);
    const naval = navalArtFor(this.state, guns);
    const land = this.setup.attackerTerrain;
    this.art = await loadBattleArt(
      battleGround(this.setup.terrain),
      this.state.seed,
      [...engineStacks.map((s) => s.creature.id), ...bookSummons(this.state)],
      drawnObstacles(this.state),
      naval
        ? {
            art: naval,
            ...(land !== undefined && naval.kinds[0] === "land"
              ? { land: battleGround(land) }
              : {}),
          }
        : undefined,
      battleHeroLooks(this.setup, this.options.sideColours),
      // A town battle shows the defending town (bead bzc.228).
      this.setup.town,
    );
    this.background = paintBackground(this.art);
    this.layout();
    this.startFrames();
    this.refreshHud();
    this.options.onReady?.();
    // The field's name for a naval battle (NAVAL.md 3.8, Battle UI).
    const layout = this.state.layout;
    if (layout !== undefined && layout !== "land") {
      this.scene.banners.push({
        text: LAYOUT_NAMES[layout],
        sub: "Naval battle",
        side: "attacker",
        color: "#9fd8e8",
        t0: performance.now(),
        life: 2600,
      });
    }

    let reason: EngineBattleResult["reason"] = "eliminated";
    if (this.deploying !== null) await this.runDeployment();
    if (this.startEvents.length > 0) {
      await this.animate(this.startEvents, this.state, this.state);
    }
    while (this.state.winner === null) {
      if (this.state.round > this.maxRounds) {
        reason = "roundLimit";
        break;
      }
      const action = await this.nextAction();
      // The computer takes over, or hands back: whose turn it is now.
      if (action === "auto") continue;
      if (action === "undo") {
        const i = this.takeBackPoint();
        const entry = i === null ? undefined : this.history[i];
        if (i === null || entry === undefined) continue;
        this.history = this.history.slice(0, i);
        this.state = entry.before;
        this.log.push("Taken back.");
        syncScene(this.scene, this.state);
        continue;
      }
      const before = this.state;
      const step = applyAction(before, action);
      const actor = activeStack(before);
      this.history.push({
        before,
        action,
        side: actor ? actor.side : "attacker",
      });
      this.state = step.state;
      this.scene.intents = [];
      this.legal = indexLegalActions([]);
      this.intent = { kind: "none" };
      this.updateOverlay();
      await this.animate(step.events, before, step.state, action);
    }
    const engine = battleResult(this.state, this.state.endReason ?? reason);
    const result = gameResultFromEngine(this.setup, engine);
    this.refreshHud();
    if (this.options.showResult !== false)
      await this.showResult(engine, result);
    this.destroy();
    return { result, engine };
  }

  /**
   * The deployment phase: waits for the player's "Start battle", then
   * creates the battle on the deployed field (battle-start rules run
   * here, after deployment, as RULES_V2 4.6 orders them).
   */
  private async runDeployment(): Promise<void> {
    const setup = await new Promise<EngineBattleSetup>((resolve) => {
      this.deployDone = resolve;
      this.refreshHud();
      this.updateOverlay();
    });
    this.deployDone = null;
    this.deploying = null;
    this.dragFrom = null;
    const start = createBattle(setup);
    this.state = start.state;
    this.startEvents = start.events;
    syncScene(this.scene, this.state);
    this.canvas.style.cursor = "default";
    this.refreshHud();
    this.updateOverlay();
  }

  private async animate(
    events: readonly BattleEvent[],
    before: BattleState,
    after: BattleState,
    action: BattleAction | null = null,
  ): Promise<void> {
    this.animating = true;
    this.refreshButtons();
    // At once, not at the first logged blow: the action's forecast goes
    // (bead bzc.299) and the status line says how to skip (bzc.288).
    this.updateHover();
    await this.animator.play(events, before, after, action);
    this.animating = false;
    syncScene(this.scene, after);
  }

  private isPlayerTurn(): boolean {
    const a = activeStack(this.state);
    return a !== null && this.playerSides.has(a.side) && !this.auto;
  }

  /** The side the player fights for (its first controlled side). */
  private playerSide(): BattleSide {
    return this.playerSides.has("attacker") ? "attacker" : "defender";
  }

  /** History index take-back would return to, or null. */
  private takeBackPoint(): number | null {
    const me = this.playerSide();
    const enemyHero = this.state.sides[enemySide(me)].hero !== null;
    return takeBackIndex(this.history, this.state, me, enemyHero);
  }

  private takeBack(): void {
    if (!this.pendingAction || this.animating) return;
    if (this.takeBackPoint() === null) return;
    // Whatever was being aimed belongs to the board being taken back.
    this.aiming = null;
    this.clearCatapult();
    this.afterStep = null;
    this.casting = null;
    this.castBox.hidden = true;
    this.pendingAction("undo");
  }

  private async nextAction(): Promise<BattleAction | "undo" | "auto"> {
    if (!this.isPlayerTurn()) {
      this.refreshHud();
      if (this.animator.speed !== Infinity) {
        await delay(220 / this.animator.speed);
      }
      return this.computerAction();
    }
    this.legal = indexLegalActions(legalActions(this.state));
    this.tapConfirm.reset();
    this.scene.intents = intentMarkers(
      this.state,
      enemyIntents(this.state, this.playerSide()),
    );
    const action = new Promise<BattleAction | "undo" | "auto">((resolve) => {
      this.pendingAction = (a) => {
        this.pendingAction = null;
        resolve(a);
      };
    });
    this.refreshHud();
    this.updateHover();
    return action;
  }

  /**
   * What the computer does now. Playing for the player (Quick combat, Auto)
   * it leaves their scrolls alone unless the fight is lost without them:
   * it thinks the fight through once and then plays it as thought.
   */
  private async computerAction(): Promise<BattleAction | "auto"> {
    // Handed back in the meantime: the player's own turn again.
    if (this.isPlayerTurn()) return "auto";
    if (!this.auto) return chooseAiAction(this.state);
    const side = this.playerSide();
    if (this.script === null && holdsScrolls(this.state, side)) {
      const turns = autoPlayTurns(this.state, { thrifty: side });
      let awake = performance.now();
      for (;;) {
        const turn = turns.next();
        if (turn.done === true) {
          this.script = [...turn.value.actions];
          break;
        }
        // The page breathes while a long siege is thought through, and the
        // player may take the battle back.
        if (performance.now() - awake < 40) continue;
        await delay(0);
        if (!this.auto) return "auto";
        awake = performance.now();
      }
    }
    return this.script?.shift() ?? chooseAiAction(this.state);
  }

  private commit(action: BattleAction | "auto"): void {
    this.tapConfirm.reset();
    // A finger is not resting there: its tap's preview goes with the action.
    if (isTouch()) this.pointer = null;
    this.aiming = null;
    this.clearCatapult();
    this.afterStep = null;
    this.castBox.hidden = true;
    if (this.pendingAction) this.pendingAction(action);
  }

  /** A player's action, with their choice about the extra turn. */
  private commitPlayer(action: BattleAction): void {
    this.commit(withHearten(action, this.heartenSpend));
  }

  private startFrames(): void {
    this.stopFrames = frameLoop("Drawing the battle", (now) => {
      this.scene.now = now;
      if (this.frameBroke) resetCanvas(this.canvas);
      this.frameBroke = true;
      try {
        this.animator.tick(now);
      } finally {
        pruneEffects(this.scene);
        this.draw();
      }
      this.frameBroke = false;
    });
  }

  /**
   * The ground and the scene, `top` CSS pixels down the window, on a canvas
   * that starts there; leaves it in the stage's own pixels.
   */
  private drawGround(ctx: CanvasRenderingContext2D, top: number): void {
    if (!this.art) return;
    const { canvas } = ctx;
    const { zoom, x } = this.view;
    const y = this.view.y - top;
    const k = zoom * this.backing;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(
      k,
      0,
      0,
      k,
      Math.round(x * this.backing),
      Math.round(y * this.backing),
    );
    // The ground beyond the stage, in step with the stage's own pattern.
    let fill = this.grounds.get(ctx) ?? null;
    if (fill === null) {
      fill = ctx.createPattern(this.art.ground, "repeat");
      if (fill !== null) this.grounds.set(ctx, fill);
    }
    const room = [
      -x / zoom,
      -y / zoom,
      canvas.width / k,
      canvas.height / k,
    ] as const;
    if (this.art.scenery) {
      // The terrain's scene runs on past the stage (bead bzc.224).
      drawSceneryView(ctx, this.art.scenery, fill, ...room);
    } else if (fill !== null) {
      ctx.fillStyle = fill;
      ctx.fillRect(...room);
    }
  }

  private draw(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx || !this.art || !this.background) return;
    this.drawGround(ctx, 0);
    const { zoom, y } = this.view;
    const overlay = this.scene.overlay;
    const queued = this.queueOverlay();
    if (queued) this.scene.overlay = queued;
    try {
      renderBattle(ctx, {
        scene: this.scene,
        art: this.art,
        background: this.background,
        obstacles: drawnObstacles(this.state),
        activeId: this.animating ? null : this.state.activeStackId,
        viewTop: -y / zoom,
        hoverId: this.animating ? null : this.hoveredStackId(),
      });
    } finally {
      this.scene.overlay = overlay;
    }
    this.drawBeacon(ctx);
  }

  private destroy(): void {
    this.stopFrames();
    for (const fn of this.cleanup) fn();
    this.root.remove();
  }

  // --------------------------------------------------------------- input

  private onPointerMove(e: PointerEvent): void {
    // The field opened under a mouse at rest: nobody points at it yet.
    if (this.pointer === null && mouseRests() && !isTouch(e)) return;
    this.pointer = this.toStage(e);
    this.updateHover();
  }

  /** The hex under a pointer event (deployment's drag and click). */
  private hexOf(e: MouseEvent): Hex | null {
    return this.pointAt(this.toStage(e)).hex;
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button === 0)
      this.pressSkips =
        this.animating || performance.now() - this.skippedAt < SKIP_GRACE_MS;
    if (this.deploying === null || e.button !== 0) return;
    const h = this.hexOf(e);
    this.dragFrom = this.deploying.canDrag(h) ? h : null;
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.deploying === null || this.dragFrom === null) return;
    const from = this.dragFrom;
    const to = this.hexOf(e);
    this.dragFrom = null;
    // A press and release on one hex is a click (handled by onClick).
    if (to === null || sameHex(from, to)) return;
    this.deploying.drag(from, to);
    this.suppressClick = true;
    this.updateHover();
  }

  /**
   * A click on the field while an animation plays skips it, as Space does
   * (bead bzc.288), and does nothing else: a press that began during the
   * animation gives no order even when the animation ended under it, and
   * neither do the quick clicks after a skip. True when the click is spent.
   */
  private skipClick(e: MouseEvent): boolean {
    const spent = this.animating || this.pressSkips;
    this.pressSkips = false;
    if (!spent || this.deploying !== null) return false;
    this.skippedAt = performance.now();
    // A finger does not rest there: no hover comes of it.
    if (isTouch(e)) this.pointer = null;
    if (this.animating) this.animator.skip();
    return true;
  }

  private onClick(e: MouseEvent): void {
    if (!this.info.hidden) {
      this.closeInfo();
      return;
    }
    // The docked book leaves the field visible (bead bzc.63): a click on
    // the field closes it rather than moving or attacking behind it.
    if (!this.book.hidden) {
      this.closeBook();
      return;
    }
    if (this.skipClick(e)) return;
    if (this.deploying !== null) {
      if (this.suppressClick) this.suppressClick = false;
      else this.deploying.click(this.hexOf(e));
      this.pointer = this.toStage(e);
      this.updateHover();
      return;
    }
    this.pointer = this.toStage(e);
    this.updateHover();
    if (!this.pendingAction || this.animating) return;
    // By finger, the first tap on a target previews what a hover shows
    // (path, attack side, forecast); a second tap on it does it.
    if (isTouch(e)) {
      const key = this.tapKey();
      if (key !== "direct" && this.tapConfirm.tap(key) !== "confirm") {
        this.renderPanel();
        // Again, now that the forecast can say what the second tap does.
        this.placeTip();
        return;
      }
    }
    if (this.catapultAim) {
      const piece = this.pointedPiece();
      if (piece !== null) this.pickCatapult(piece);
      return;
    }
    if (this.aiming) {
      this.aimClick();
      return;
    }
    if (this.afterStep) {
      this.afterClick();
      return;
    }
    if (this.casting) {
      this.castClick(isTouch(e));
      return;
    }
    const it = this.intent;
    if (it.kind === "attack" && it.action.type === "attack") {
      const active = activeStack(this.state);
      if (active && walkAfterRange(active) > 0) {
        this.startAfter(it.action);
        return;
      }
    }
    if (it.kind === "move" || it.kind === "attack" || it.kind === "swap")
      this.commitPlayer(it.action);
  }

  /**
   * What a tap at the pointer would do, as a TapConfirm key (bead
   * bzc.223): the exact action (so a tap on another side of an enemy, an
   * attack from elsewhere, previews again); null when a tap does nothing
   * there; "direct" while a spell is aimed: its own rules (cast-flow.ts)
   * preview the tap that would cast and act on the others at once.
   */
  private tapKey(): string | null {
    if (this.casting || this.catapultAim) return "direct";
    if (this.aiming) {
      const a = this.aiming;
      return a.hover === null
        ? null
        : `aim:${a.mode.targets.length}:${a.hover.key}`;
    }
    if (this.afterStep) {
      const h = this.afterStep.hover;
      return h === null ? null : `after:${h.hex.col},${h.hex.row}`;
    }
    const it = this.intent;
    if (it.kind === "move" || it.kind === "attack" || it.kind === "swap")
      return `${it.kind}:${JSON.stringify(it.action)}`;
    return null;
  }

  private onContextMenu(e: MouseEvent): void {
    e.preventDefault();
    // Right-click leaves targeting (as Esc does). A long press only looks
    // (bead bzc.223): a finger has the Cancel button for that.
    const look = fromLongPress(e);
    if (this.casting && !look) {
      this.cancelCast();
      return;
    }
    if (this.aiming && !look) {
      this.cancelAim();
      return;
    }
    if (this.catapultAim && !look) {
      this.cancelCatapult();
      return;
    }
    const h = this.pointAt(this.toStage(e)).hex;
    const stack =
      h === null
        ? undefined
        : this.state.stacks.find(
            (s) => isAlive(s) && s.hex.col === h.col && s.hex.row === h.row,
          );
    if (stack) this.openInfo(stack.id);
    else {
      this.closeInfo();
      // The card of the ground stays, for its words.
      if (h !== null)
        pinTipAt(e.clientX, e.clientY, () => this.hexCard(h, null));
    }
  }

  private onKey(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // The question over the field has the keyboard.
    if (this.asking) return;
    if (e.key === "?") {
      this.toggleHelp();
      return;
    }
    if (!this.help.hidden && e.key === "Escape") {
      this.toggleHelp(false);
      return;
    }
    if (e.key === "l" || e.key === "L") {
      this.toggleLog();
      return;
    }
    if (!this.logBox.hidden && e.key === "Escape") {
      this.toggleLog(false);
      return;
    }
    if (this.deploying !== null) {
      // Deployment: Enter starts the battle, Escape puts a stack back.
      if (e.key === "Enter") this.deploying.start();
      else if (e.key === "Escape") {
        if (!this.info.hidden) this.closeInfo();
        else this.deploying.cancelSelection();
        this.updateHover();
      } else if (e.key === "s" || e.key === "S") this.cycleSpeed();
      return;
    }
    if (this.catapultAim && this.catapultKey(e)) return;
    if (e.key === "Escape") {
      if (this.aiming) this.cancelAim();
      else if (this.afterStep) this.cancelAfter();
      else if (this.casting) this.cancelCast();
      else if (!this.book.hidden) this.closeBook();
      else this.closeInfo();
    } else if (e.key === "Backspace") {
      e.preventDefault();
      if (this.aiming) this.aimBack();
      else if (this.afterStep) this.cancelAfter();
      else if (this.casting) this.castBack();
    } else if (e.key === "Enter") {
      if (this.aiming) this.aimUse();
      else if (this.afterStep) this.commitPlayer(this.afterStep.attack);
      else if (this.casting) {
        // As a click on the pointed chip or target (bead bzc.234).
        const c = this.casting;
        if (c.optionOn !== null) this.castOption(c.optionOn, false);
        else this.castClick(false);
      }
    } else if (
      (e.key === "e" || e.key === "E" || e.key === "f" || e.key === "F") &&
      (this.casting !== null || !this.book.hidden)
    ) {
      this.pressSwitch(e.key.toLowerCase() === "e" ? "echo" : "fuel", true);
    } else if (/^[1-9cChHtT]$/.test(e.key)) {
      const a = actionForKey(this.bar, e.key);
      if (a) this.onBarPress(a);
    } else if (e.key === "b" || e.key === "B") this.toggleBook();
    else if (e.key === " ") {
      e.preventDefault();
      this.animator.skip();
    } else if (e.key === "w" || e.key === "W") this.playerSimple("wait");
    else if (e.key === "d" || e.key === "D") this.playerSimple("defend");
    else if (e.key === "a" || e.key === "A") this.toggleAuto();
    else if (e.key === "s" || e.key === "S") this.cycleSpeed();
    else if (e.key === "u" || e.key === "U") this.takeBack();
    else if (e.key === "r" || e.key === "R") void this.retreat();
  }

  private playerSimple(type: "wait" | "defend"): void {
    if (!this.pendingAction || this.animating) return;
    const id = this.state.activeStackId;
    if (id === null) return;
    if (type === "wait" && !this.legal.canWait) return;
    this.commitPlayer({ type, stackId: id });
  }

  /** Retreat (RULES_V2 1.12): asked once, then the battle is lost. */
  private async retreat(): Promise<void> {
    if (!this.pendingAction || this.animating || this.asking) return;
    const a = activeStack(this.state);
    if (a === null || this.whyNoRetreat(a.side) !== null) return;
    this.cancelAim();
    this.cancelAfter();
    this.cancelCatapult();
    this.cancelCast();
    this.closeBook();
    const army = this.setup[a.side].stacks;
    const prefix = a.side === "attacker" ? "a" : "d";
    const left = army.map((s, i) => ({
      creature: s.creature,
      count:
        this.state.stacks.find((x) => x.id === `${prefix}${i}`)?.count ?? 0,
    }));
    this.asking = true;
    const go = (await this.options.askRetreat?.(left, a.side)) ?? true;
    this.asking = false;
    if (go) this.commit({ type: "retreat", stackId: a.id });
  }

  /** Why this side's hero cannot leave, or null when it can. */
  private whyNoRetreat(side: BattleSide): string | null {
    const s = this.state.sides[side];
    if (s.hero === null) return "No hero leads this army";
    if (s.canRetreat) return null;
    const { battle } = this.setup;
    return side === "defender" &&
      (battle.kind === "town" || battle.townId !== undefined)
      ? "The hero is inside the besieged town"
      : "You own no town to go back to";
  }

  private toggleAuto(): void {
    this.auto = !this.auto;
    this.script = null;
    if (this.auto && this.pendingAction) this.commit("auto");
    this.refreshHud();
    this.updateHover();
  }

  private cycleSpeed(): void {
    this.animator.speed = nextSpeed(this.animator.speed);
    setBattleSpeedPref(this.animator.speed);
    if (this.animator.speed === Infinity) this.animator.skip();
    this.refreshButtons();
  }

  // --------------------------------------------------------------- hover

  private updateHover(): void {
    const at = this.pointer ? this.pointAt(this.pointer) : null;
    if (this.deploying !== null) {
      this.deploying.point(at?.hex ?? null);
      this.intent = { kind: "none" };
      this.canvas.style.cursor = this.deploying.cursor();
      this.updateOverlay();
      this.renderPanel();
      this.placeTip();
      return;
    }
    const modal =
      this.casting !== null ||
      this.aiming !== null ||
      this.afterStep !== null ||
      this.catapultAim !== null;
    this.intent =
      at === null || this.animating || modal
        ? { kind: "none" }
        : hoverIntent(
            this.state,
            this.legal,
            at.hex,
            at.pointer,
            this.pendingAction !== null && this.isPlayerTurn(),
          );
    const it = this.intent;
    this.canvas.style.cursor =
      it.kind === "attack"
        ? it.action.type === "shoot"
          ? cursorStyle(
              longShot(it.preview.strike?.breakdown) ? "shoot-far" : "shoot",
            )
          : "crosshair"
        : it.kind === "move"
          ? "pointer"
          : it.kind === "out-of-reach"
            ? "not-allowed"
            : "default";
    if (this.casting) this.castHover(at?.hex ?? null);
    if (this.aiming) this.aimHover(at?.hex ?? null, at?.pointer ?? null);
    if (this.afterStep) this.afterHover(at?.hex ?? null);
    if (this.casting) {
      // Targeting: a crosshair on what may be chosen, "no" elsewhere.
      const h = at?.hex ?? null;
      const waiting = nextStep(this.casting.entry.id, this.casting.targets);
      this.canvas.style.cursor =
        waiting === null || waiting === "choice" || h === null
          ? "default"
          : this.castValidAt(h)
            ? "crosshair"
            : "not-allowed";
    } else if (this.catapultAim) {
      this.refreshCatapult();
      this.canvas.style.cursor =
        this.pointedPiece() !== null ? "crosshair" : "default";
    } else if (this.aiming) {
      const v = this.aiming.hover !== null;
      this.canvas.style.cursor = v ? "crosshair" : "default";
    } else if (this.afterStep) {
      this.canvas.style.cursor = this.afterStep.hover ? "pointer" : "default";
    } else if (it.kind === "swap") this.canvas.style.cursor = "pointer";
    this.updateOverlay();
    this.renderPanel();
    this.placeTip();
  }

  private updateOverlay(): void {
    if (this.deploying !== null) {
      this.scene.overlay = this.deploying.overlay();
      return;
    }
    const marks = new Map<number, HexMark>();
    const playerTurn = this.pendingAction !== null && this.isPlayerTurn();
    const active = activeStack(this.state);
    if (playerTurn && active) {
      for (const [i, d] of reachableHexes(this.state, active.id)) {
        if (d > 0) marks.set(i, "reachable");
      }
    }
    const it = this.intent;
    let strike: {
      from: BattleStack["hex"];
      target: BattleStack["hex"];
    } | null = null;
    let area: Hex[] = [];
    let labels: { hex: Hex; text: string }[] = [];
    switch (it.kind) {
      case "move":
        for (const h of it.path) marks.set(hexIndex(h), "path");
        marks.set(hexIndex(it.action.to), "move-target");
        break;
      case "swap":
        marks.set(hexIndex(it.partner.hex), "swap");
        if (active) marks.set(hexIndex(active.hex), "swap");
        break;
      case "attack": {
        const target = getStack(this.state, it.action.targetId);
        for (const h of it.path) marks.set(hexIndex(h), "path");
        if (it.action.type === "attack") {
          marks.set(hexIndex(it.action.from), "attack-from");
          // No strike arrow when the attacker never gets to strike.
          if (it.preview.strike !== null)
            strike = { from: it.action.from, target: target.hex };
        } else if (active) {
          area = shotAreaHexes(this.state, active, target.hex) ?? [];
        }
        // Splash and breath: outline what else the blow hits.
        if (active)
          area = [
            ...area,
            ...strikeAreaHexes(
              active,
              it.action.type === "attack" ? it.action.from : active.hex,
              target.hex,
              it.action.type === "attack" ? "melee" : "shot",
            ),
          ];
        if (it.action.swapWith !== undefined) {
          const p = getStack(this.state, it.action.swapWith);
          marks.set(hexIndex(p.hex), "swap");
          if (active) marks.set(hexIndex(active.hex), "swap");
        }
        marks.set(hexIndex(target.hex), "target");
        break;
      }
      case "out-of-reach":
        marks.set(hexIndex(it.stack.hex), "target-blocked");
        break;
      case "inspect":
        marks.set(hexIndex(it.stack.hex), "inspect");
        break;
      case "none":
        break;
    }
    let focus: TargetFocus | null = null;
    if (this.casting) {
      const r = this.castMarks(marks);
      area = r.area;
      labels = r.labels;
      focus = r.focus;
    }
    if (this.aiming) {
      const r = this.aimMarks(marks);
      area = r.area;
      labels = r.labels;
      focus = r.focus;
    }
    if (this.afterStep) strike = this.afterMarks(marks);
    // Swap badges on linked partners whenever the swap is legal.
    const swaps =
      playerTurn && !this.aiming && !this.afterStep && !this.casting
        ? [...this.legal.swaps.keys()].map((id) => getStack(this.state, id).hex)
        : [];
    this.scene.overlay =
      active === null && marks.size === 0
        ? EMPTY_OVERLAY
        : {
            marks,
            active: !this.animating && active ? active.hex : null,
            strike,
            area,
            swaps,
            labels,
            ...(focus && !this.animating ? { focus } : {}),
          };
  }

  /** The floating damage tooltip above the hovered target. */
  private placeTip(): void {
    const it = this.intent;
    this.tip.classList.remove("bm-tip-kw", "bm-tip-free", "bm-below");
    const modeTip = this.modeTip();
    if (modeTip !== null) {
      this.tip.replaceChildren(...modeTip.lines);
      this.tip.hidden = false;
      // Above the head; below the feet when the top bar would clip it (a
      // stack in row 0, bzc.53).
      const c = hexToStage(modeTip.hex);
      const above = this.toWrap({ x: c.x, y: c.y - 62 });
      const below = this.toWrap({ x: c.x, y: c.y + 40 });
      // Never past the sides (bead bzc.310): a forecast is read whole.
      const half = this.tip.offsetWidth / 2;
      const room = this.stageWrap.clientWidth;
      const x = Math.max(half + 4, Math.min(above.x, room - half - 4));
      const under = above.y - this.tip.offsetHeight < this.bannerFoot();
      this.tip.classList.toggle("bm-below", under);
      this.tip.style.left = `${Math.round(x)}px`;
      this.tip.style.top = `${Math.round(under ? below.y : above.y)}px`;
      return;
    }
    if (it.kind !== "attack") {
      this.placeInfoTip();
      return;
    }
    const s = summarizePreview(this.state, it.preview);
    const target = getStack(this.state, it.action.targetId);
    this.tip.replaceChildren();
    const struck = s.strike;
    const back = s.retaliation;
    const backLine =
      back === null
        ? null
        : el(
            "div",
            "bm-tip-ret",
            `${s.firstStrike ? "first " : ""}↩ −${back.damage}, ${back.after === 0 ? "all" : back.kills === 0 ? "none" : back.kills} of yours slain`,
          );
    // A first striker's reply comes above the blow it precedes.
    if (s.firstStrike && backLine !== null) this.tip.append(backLine);
    if (struck === null) {
      // The attacker dies on the way (fire ground, say): no strike lands.
      this.tip.append(
        el("div", "bm-tip-ret", s.noStrike ?? "The attack never lands"),
      );
    } else {
      const dealt = el("div", "bm-tip-deal");
      dealt.append(
        el("span", "bm-tip-big", `\u2212${struck.damage}`),
        el(
          "span",
          "bm-tip-kills",
          struck.after === 0
            ? ` all ${struck.before} slain`
            : struck.kills === 0
              ? " none slain"
              : ` ${struck.kills} slain`,
        ),
      );
      this.tip.append(dealt);
    }
    if (backLine !== null) {
      if (!s.firstStrike) this.tip.append(backLine);
    } else if (struck !== null) {
      this.tip.append(el("div", "bm-tip-none", "no retaliation"));
    }
    // A shot from outside the walls at a stack inside (SIEGE.md 7).
    if (overTheWalls(it.preview.strike?.breakdown))
      this.tip.append(el("div", "bm-tip-walls", "Over the walls: half damage"));
    if (longShot(it.preview.strike?.breakdown)) this.tip.append(longShotLine());
    // Splash, breath and the like: what else the blow hits.
    for (const line of s.others)
      this.tip.append(el("div", "bm-tip-other", line));
    if (s.returns)
      this.tip.append(el("div", "bm-tip-other", "↺ then runs back"));
    // The why, small (UI2-05: the bottom panel that carried it is now the
    // status line, which names the conditions the attack leaves).
    if (struck !== null)
      this.tip.append(
        el(
          "div",
          "bm-tip-why",
          [struck.attackLine, ...struck.bonuses].join(" · "),
        ),
      );
    const plan = this.planOf(target.id);
    if (plan !== null) this.tip.append(el("div", "bm-tip-plan", plan));
    // The status line says it too, but a narrow one may cut its end off.
    if (this.tapConfirm.current() !== null)
      this.tip.append(el("div", "bm-tip-again", "Tap again to attack"));
    this.tip.hidden = false;
    // Beside the target, wherever it hides the fewest stacks.
    this.tip.classList.add("bm-tip-free");
    const stacks = this.standing();
    const p = tipSpot(
      { w: this.tip.offsetWidth, h: this.tip.offsetHeight },
      {
        w: this.stageWrap.clientWidth,
        h: this.fieldRoom(),
        top: this.bannerFoot(),
      },
      stacks.find((x) => x.id === target.id)?.body ?? {
        ...this.toWrap(hexToStage(target.hex)),
        w: 0,
        h: 0,
      },
      stacks,
    );
    this.tip.style.left = `${Math.round(p.x)}px`;
    this.tip.style.top = `${Math.round(p.y)}px`;
  }

  /** The tooltip of an aimed act or a Hit and Run step, at the hovered hex. */
  private modeTip(): { hex: Hex; lines: HTMLElement[] } | null {
    if (this.animating) return null;
    const it = this.intent;
    if (it.kind === "swap") {
      const a = getStack(this.state, it.action.stackId);
      return {
        hex: it.partner.hex,
        lines: [
          el(
            "div",
            "bm-tip-act",
            `⇄ Swap: ${creatureName(a.creature, a.count)} ↔ ${creatureName(it.partner.creature, it.partner.count)}`,
          ),
          el("div", "bm-tip-cond", "In place of the walk; ends the turn"),
        ],
      };
    }
    const cast = this.castTip();
    if (cast !== null) return cast;
    const a = this.aiming;
    if (a?.hover) {
      const p = a.hover.preview;
      const lines: HTMLElement[] = [];
      if (stepKind(a.mode, a.mode.targets.length) === "condition") {
        lines.push(el("div", "bm-tip-act", "Click, then choose one:"));
        for (const c of choicesAt(a.choices, a.hover.choice.hex)) {
          const t = c.target as ConditionRef;
          const cd = getStack(this.state, t.stack).conditions.find(
            (x) => x.uid === t.condition,
          );
          if (cd)
            lines.push(
              el(
                "div",
                "bm-tip-cond",
                `${conditionName(cd)}${cd.clock === null ? "" : `, ${cd.clock} round${cd.clock === 1 ? "" : "s"} left`}`,
              ),
            );
        }
      } else if (p === null) {
        lines.push(el("div", "bm-tip-cond", "Then choose the next target"));
      } else if (!p.legal) {
        lines.push(el("div", "bm-tip-ret", `Cannot: ${p.message ?? ""}`));
      } else if (p.summary.length === 0) {
        const rest = p.lines.slice(1, 4);
        for (const s of rest) lines.push(el("div", "bm-tip-act", s));
        if (rest.length === 0)
          lines.push(el("div", "bm-tip-cond", "No visible change"));
      } else {
        for (const s of p.summary.slice(0, 4))
          lines.push(el("div", "bm-tip-act", s));
      }
      return { hex: a.hover.choice.hex, lines };
    }
    const s = this.afterStep;
    if (s?.hover) {
      const n = s.hover.path.length;
      return {
        hex: s.hover.hex,
        lines: [
          el(
            "div",
            "bm-tip-none",
            `Then step here: ${n} hex${n === 1 ? "" : "es"}`,
          ),
        ],
      };
    }
    return null;
  }

  /** The tooltip of a cast's valid target under the pointer: the rehearsal. */
  private castTip(): { hex: Hex; lines: HTMLElement[] } | null {
    const c = this.casting;
    if (!c) return null;
    const at = this.pointer ? this.pointAt(this.pointer).hex : null;
    const none = this.noEffectAt(at);
    if (at !== null && none !== null)
      return {
        hex: at,
        // "No effect", then the refusal and its numbers on their own lines.
        lines: [
          el("div", "bm-tip-ret", "No effect: the click does nothing"),
          ...none
            .replace(/ \(/, "\n(")
            .split("\n")
            .map((t) => el("div", "bm-tip-cond", t)),
        ],
      };
    if (at === null || !this.castValidAt(at)) return null;
    const step = nextStep(c.entry.id, c.targets);
    const lines: HTMLElement[] = [];
    if (step === "condition") {
      lines.push(el("div", "bm-tip-act", "Click, then choose one:"));
      for (const x of effectiveChoices(castChoicesAt(c.choices, at))) {
        const t = x.target as ConditionRef;
        const cd = getStack(this.state, t.stack).conditions.find(
          (y) => y.uid === t.condition,
        );
        if (cd)
          lines.push(
            el(
              "div",
              "bm-tip-cond",
              `${conditionName(cd)}${cd.clock === null ? "" : `, ${cd.clock} round${cd.clock === 1 ? "" : "s"} left`}`,
            ),
          );
      }
      return { hex: at, lines };
    }
    const p = c.hover?.preview ?? null;
    if (p === null) {
      lines.push(el("div", "bm-tip-cond", "Then choose the next target"));
    } else if (!p.legal) {
      lines.push(el("div", "bm-tip-ret", `Cannot: ${p.message ?? ""}`));
    } else if (p.summary.length === 0) {
      const rest = p.lines.slice(1, 4);
      for (const s of rest) lines.push(el("div", "bm-tip-act", s));
      if (rest.length === 0)
        lines.push(el("div", "bm-tip-cond", "No visible change"));
    } else lines.push(...summaryLines(p.summary));
    // Echo and Fuel on this target: what the armed ones do, or that the
    // key would arm one (bead bzc.234).
    const full = c.hover?.full ?? null;
    if (p !== null && p.legal && full !== null) {
      for (const s of this.switchLines(c.entry, full))
        lines.push(el("div", "bm-tip-switch", s));
      const x = this.castExtras(c.entry, full);
      for (const kind of ["echo", "fuel"] as const) {
        const can = this.switches[kind].on ? undefined : x[kind][0];
        if (can === undefined) continue;
        const key = kind === "echo" ? "E" : "F";
        lines.push(
          el(
            "div",
            "bm-tip-none",
            isTouch()
              ? `${can.effect} (its button above)`
              : `${key} for ${can.effect}`,
          ),
        );
      }
      lines.push(
        el(
          "div",
          "bm-tip-none",
          isTouch() ? "Tap again to cast" : "Click to cast",
        ),
      );
    }
    return { hex: at, lines };
  }

  /** The stack whose condition badges are under a stage point, if any. */
  private badgeUnder(p: Point): StackId | null {
    return badgeAt(this.scene.units.values(), sceneTags(this.scene), p);
  }

  /** What an enemy means to do on its turn, in words, when it has a mark. */
  private planOf(id: StackId): string | null {
    const plan = this.scene.intents.find((x) => x.stackId === id);
    return plan === undefined || plan.mark === null
      ? null
      : `Its plan: ${plan.text}`;
  }

  /** The page hook's view of the stacks and their marks. */
  private pageMarks(): ReturnType<BattleHook["marks"]> {
    const r = this.stageWrap.getBoundingClientRect();
    const page = (b: TipBox): TipBox => {
      const p = this.toWrap(b);
      const q = this.toWrap({ x: b.x + b.w, y: b.y + b.h });
      return { x: r.x + p.x, y: r.y + p.y, w: q.x - p.x, h: q.y - p.y };
    };
    const tags = sceneTags(this.scene);
    return {
      scale: page({ x: 0, y: 0, w: 100, h: 0 }).w / 100,
      stacks: [...this.scene.units.values()]
        .filter((u) => u.visible)
        .map((u) => {
          const c = page({ ...hexToStage(u.home), w: 0, h: 0 });
          return {
            id: u.id,
            hex: { x: c.x, y: c.y },
            head: page(headBox(u.creatureId, u.facing, u.x, u.y)),
            marks: Object.entries(tags.get(u.id) ?? {}).flatMap(
              ([kind, b]: [string, TagBox | null]) =>
                b === null
                  ? []
                  : [
                      {
                        kind,
                        ...page({ ...b, x: u.x + b.x, y: u.y + b.y }),
                      },
                    ],
            ),
          };
        }),
    };
  }

  /**
   * The stacks as the tooltip's placing sees them, in the stage wrapper's
   * pixels: heads must stay in view, bodies should.
   */
  private standing(): { id: StackId; head: TipBox; body: TipBox }[] {
    const toWrap = (x: number, y: number, w: number, h: number): TipBox => {
      const a = this.toWrap({ x, y });
      const b = this.toWrap({ x: x + w, y: y + h });
      return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
    };
    return [...this.scene.units.values()]
      .filter((u) => u.visible)
      .map((u) => {
        const b = headBox(u.creatureId, u.facing, u.x, u.y);
        return {
          id: u.id,
          head: toWrap(b.x, b.y, b.w, b.h),
          body: toWrap(u.x - 24, b.y, 48, u.y + 18 - b.y),
        };
      });
  }

  /**
   * The stack under the pointer: one whose condition badges are pointed at,
   * else the one standing on the pointed hex (UI2-04: its links show).
   */
  private hoveredStackId(): StackId | null {
    if (this.pointer === null) return null;
    const badge = this.badgeUnder(this.pointer);
    if (badge !== null) return badge;
    const h = this.pointAt(this.pointer).hex;
    if (h === null) return null;
    return (
      this.state.stacks.find((s) => isAlive(s) && sameHex(s.hex, h))?.id ?? null
    );
  }

  /**
   * Hover card: a stack's conditions with their icons (pointing at its body
   * or its badges), or the ground under the pointer.
   */
  private placeInfoTip(): void {
    this.tip.hidden = true;
    if (this.pointer === null || this.animating) return;
    // While a target is chosen only the target's own forecast shows: the
    // remains or the conditions under the pointer would cover the field
    // the choice is made on (bead bzc.321.6).
    if (this.casting || this.aiming || this.afterStep || this.catapultAim)
      return;
    const badge = this.badgeUnder(this.pointer);
    const h =
      badge !== null
        ? getStack(this.state, badge).hex
        : this.pointAt(this.pointer).hex;
    const card = h === null ? null : this.hexCard(h, badge);
    if (h === null || card === null) return;
    const frame = el("div", "gm-kw-main");
    frame.append(card);
    this.tip.replaceChildren(frame);
    this.tip.classList.add("bm-tip-kw");
    this.tip.hidden = false;
    // Beside the stack (right, else left), level with its body and kept
    // inside the stage, so the stack and its badges stay in view.
    this.tip.classList.remove("bm-below");
    const c = hexToStage(h);
    const w = this.tip.offsetWidth;
    const tall = this.tip.offsetHeight;
    const right = this.toWrap({ x: c.x + 34, y: c.y - 16 });
    const left = this.toWrap({ x: c.x - 34, y: c.y - 16 });
    const roomW = this.stageWrap.clientWidth;
    const roomH = this.fieldRoom();
    const x = right.x + w <= roomW - 4 || left.x - w < 4 ? right.x : left.x - w;
    const top = this.bannerFoot() + 4; // clear of the turn order, if it fits
    const y = Math.min(Math.max(top, right.y - tall / 2), roomH - tall - 4);
    this.tip.style.left = `${Math.round(Math.max(4, x))}px`;
    this.tip.style.top = `${Math.round(Math.max(4, y))}px`;
  }

  /** The card of hex `h`; `badge` when a stack's badges are pointed at. */
  private hexCard(h: Hex, badge: StackId | null): HTMLElement | null {
    const stack =
      this.state.stacks.find((s) => isAlive(s) && sameHex(s.hex, h)) ?? null;
    const ground =
      badge !== null
        ? null
        : (this.state.ground.find((x) => sameHex(x.hex, h)) ?? null);
    // Remains harm nobody who walks over them: no card on a move.
    const g =
      ground?.class === "remains" && this.intent.kind === "move"
        ? null
        : ground;
    // A siege (bead bzc.256): the wall, gate, rubble, moat or causeway
    // under the pointer, and a shooter's half damage over the walls.
    const siege = [
      ...siegeHexLines(this.state, h),
      ...(stack ? siegeStackLines(this.state, stack) : []),
    ];
    const plan = stack === null ? null : this.planOf(stack.id);
    if (plan !== null) siege.push(plan);
    return conditionCard(this.state, stack, g, h, siege);
  }

  // ----------------------------------------------------------------- HUD

  private refreshHud(): void {
    this.renderTop();
    this.renderPanel();
    this.refreshButtons();
    if (this.infoFor !== null) this.openInfo(this.infoFor);
  }

  private refreshButtons(): void {
    this.refreshBar();
    this.autoBtn.disabled = this.state.winner !== null;
    this.autoBtn.classList.toggle("bm-on", this.auto);
    this.autoBtn.setAttribute("aria-pressed", String(this.auto));
    this.autoBtn.setAttribute("aria-label", "Auto-combat (A)");
    const speed = speedLabel(this.animator.speed);
    this.speedText.textContent =
      this.animator.speed === Infinity ? "»" : `×${this.animator.speed}`;
    this.speedText.hidden = this.animator.speed === 1;
    this.speedBtn.setAttribute("aria-label", `${speed} (S)`);
    this.refreshRail();
  }

  // ---------------------------------------------------------- action bar

  /** The Extra turn switch belongs to one turn: reset it for a new one. */
  private syncHearten(): void {
    const a = activeStack(this.state);
    const k = a ? `${this.state.round}:${a.id}:${a.extraTurnRound}` : "";
    if (k !== this.heartenFor) {
      this.heartenFor = k;
      this.heartenSpend = false;
    }
  }

  private barContext(): BarContext {
    const playerTurn =
      this.pendingAction !== null && this.isPlayerTurn() && !this.animating;
    const a = activeStack(this.state);
    const notTurnReason =
      this.state.winner !== null
        ? "The battle is over"
        : this.animating
          ? "Wait for the animation"
          : this.auto
            ? "Auto-combat is on"
            : a && !this.playerSides.has(a.side)
              ? "The enemy's turn"
              : "Not your turn yet";
    // The rail is the player's; two players at one screen take turns at it.
    const side =
      this.playerSides.size === 1 ? this.playerSide() : (a?.side ?? "attacker");
    const heroName = this.setup[side]?.hero?.name;
    return {
      side,
      playerTurn,
      notTurnReason,
      canUndo: this.takeBackPoint() !== null,
      noRetreat: this.whyNoRetreat(side),
      heartenSpend: this.heartenSpend,
      ...(heroName ? { heroName } : {}),
    };
  }

  private refreshBar(): void {
    // No turn during deployment: the bar holds the phase's buttons.
    this.barRow.classList.toggle("bm-deploying", this.deploying !== null);
    if (this.deploying) {
      if (this.barLook !== "deploy") {
        this.barLook = "deploy";
        this.actionBarEl.replaceChildren(this.deploying.buttons());
      }
      return;
    }
    this.syncHearten();
    const ctx = this.barContext();
    const key = JSON.stringify(ctx);
    if (
      this.barFor === null ||
      this.barFor.state !== this.state ||
      this.barFor.ctx !== key
    ) {
      this.bar = actionBar(this.state, ctx);
      this.barFor = { state: this.state, ctx: key };
    }
    const on = new Set<string>();
    if (this.aiming) on.add(this.aiming.bar.key);
    if (this.catapultAim) on.add("catapult");
    if (this.afterStep) on.add("after");
    if (
      !this.book.hidden ||
      (this.casting && this.casting.entry.source !== "creature")
    )
      on.add("spells");
    if (this.casting?.entry.source === "creature")
      on.add(`page:${this.casting.entry.id}`);
    // Rebuild the buttons only when something on them changed.
    const look = JSON.stringify([this.bar, [...on], this.rail.wide]);
    if (look === this.barLook) return;
    this.barLook = look;
    renderActionBar(
      this.actionBarEl,
      this.bar,
      on,
      {
        onPress: (a) => this.onBarPress(a),
      },
      this.rail.wide,
    );
  }

  private onBarPress(a: BarAction): void {
    if (a.state !== "ready") return;
    if (!this.pendingAction || this.animating || !this.isPlayerTurn()) return;
    switch (a.key) {
      case "spells":
        this.cancelAim();
        this.cancelAfter();
        this.toggleBook();
        return;
      case "wait":
      case "defend":
        this.playerSimple(a.key);
        return;
      case "undo":
        this.takeBack();
        return;
      case "retreat":
        void this.retreat();
        return;
      case "hearten":
        this.heartenSpend = !this.heartenSpend;
        this.refreshButtons();
        return;
      case "catapult":
        if (this.catapultAim) this.cancelCatapult();
        else this.startCatapult();
        return;
    }
    if (a.page !== undefined) {
      const entry = creatureBook(this.state).find((e) => e.id === a.page);
      if (!entry || entry.status !== "ready") return;
      this.cancelAim();
      this.cancelAfter();
      this.closeBook();
      if (this.casting?.entry.id === entry.id) {
        this.cancelCast();
        return;
      }
      this.startCast(entry);
      return;
    }
    if (a.mode) {
      if (this.aiming?.bar.key === a.key) {
        this.cancelAim();
        return;
      }
      this.startAim(a, a.mode.kind, a.mode.id);
    }
  }

  // ------------------------------------------------------------ aiming

  private startAim(bar: BarAction, kind: ModeKind, id: string): void {
    this.cancelCatapult();
    this.closeBook();
    this.casting = null;
    this.afterStep = null;
    const mode = startMode(this.state, kind, id);
    // An act with no target is used on the press (bead
    // bzc.234): there is nothing to aim, so nothing to confirm.
    if (isFull(this.state, mode) && isComplete(this.state, mode)) {
      const action = modeAction(this.state, mode, mode.targets, null);
      if (castPreview(this.state, action).legal) {
        this.commitPlayer(action);
        return;
      }
    }
    this.aiming = {
      bar,
      mode,
      choices: choices(this.state, mode),
      from: null,
      hover: null,
    };
    this.castBox.hidden = false;
    this.updateHover();
    this.refreshAim();
  }

  // ---------------------------------------------------------- catapult

  /** The standing piece under the pointer (a siege's wall column), or null. */
  private pointedPiece(): SiegePieceId | null {
    const s = this.state.siege;
    if (s === undefined || this.pointer === null) return null;
    const h = this.pointAt(this.pointer).hex;
    const p = h === null ? null : pieceAt(s, h);
    return p !== null && isStanding(p) ? p.id : null;
  }

  /** Opens the catapult's aim (bead bzc.256): pick a piece or automatic. */
  private startCatapult(): void {
    const list = catapultChoices(this.state);
    if (list.length === 0) return;
    this.cancelAim();
    this.cancelAfter();
    if (this.casting) this.cancelCast();
    this.closeBook();
    const cur = list.findIndex((c) => c.current);
    this.catapultAim = { cursor: Math.max(0, cur) };
    this.castBox.hidden = false;
    this.updateHover();
    this.refreshButtons();
  }

  /** Leaves the aim mode without a word (commit, take-back). */
  private clearCatapult(): void {
    this.catapultAim = null;
    if (this.scene.siege) this.scene.siege.pick = null;
  }

  private cancelCatapult(): void {
    if (!this.catapultAim) return;
    this.clearCatapult();
    this.castBox.hidden = true;
    this.updateHover();
    this.refreshButtons();
  }

  /** Aims the catapult (a free action: the stack's turn goes on). */
  private pickCatapult(target: SiegePieceId | null): void {
    if (!this.pendingAction || this.animating) return;
    const a = aimAction(this.state, target);
    if (a === null || !isLegalAction(this.state, a)) return;
    this.castBox.hidden = true;
    this.commit(a);
  }

  /** The aim mode's keys; true when the key was its. */
  private catapultKey(e: KeyboardEvent): boolean {
    const c = this.catapultAim;
    if (!c) return false;
    const list = catapultChoices(this.state);
    if (e.key === "Escape" || e.key === "t" || e.key === "T") {
      this.cancelCatapult();
      return true;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const n = Math.max(1, list.length);
      c.cursor = (c.cursor + (e.key === "ArrowUp" ? n - 1 : 1)) % n;
      this.refreshCatapult();
      return true;
    }
    if (e.key === "Enter") {
      const pick = list[c.cursor];
      if (pick) this.pickCatapult(pick.target);
      return true;
    }
    if (e.key === "0") {
      this.pickCatapult(null);
      return true;
    }
    if (/^[1-5]$/.test(e.key)) {
      const pick = list[Number(e.key) - 1];
      if (pick && pick.target !== null) this.pickCatapult(pick.target);
      return true;
    }
    return false;
  }

  /** The aim panel and the field's marks of the aim mode. */
  private refreshCatapult(): void {
    const c = this.catapultAim;
    if (!c) return;
    const list = catapultChoices(this.state);
    if (list.length === 0) {
      this.cancelCatapult();
      return;
    }
    c.cursor = Math.min(c.cursor, list.length - 1);
    const pointed = this.pointedPiece();
    const keyed = list[c.cursor]?.target ?? null;
    if (this.scene.siege)
      this.scene.siege.pick = {
        pieces: list.flatMap((x) => (x.target === null ? [] : [x.target])),
        hover: pointed ?? keyed,
      };
    this.renderCatapultPanel(list, pointed);
    this.refreshButtons();
  }

  private renderCatapultPanel(
    list: readonly CatapultChoice[],
    pointed: SiegePieceId | null,
  ): void {
    const box = this.castBox;
    box.classList.remove("bm-cast-strip");
    box.classList.add("bm-many");
    box.replaceChildren();
    const head = el("div", "bm-slip-head");
    head.append(
      el("span", "bm-cast-name", "Catapult"),
      el("span", "bm-strip-cost", "one stone a round, 75% to hit"),
    );
    const rule =
      "At every round start your catapult throws one stone at a standing wall piece: 75% to hit, 1 HP a hit. Pick where its next throws go; the aim holds until that piece falls. Click a piece on the field, or ↑ ↓ and Enter.";
    setTip(head, () => tipCard("Catapult", [rule]));
    const rows = el("div", "bm-slip-more");
    list.forEach((choice, i) => {
      const b = el("button", "bm-toggle", choice.label);
      b.type = "button";
      const on =
        (pointed !== null && choice.target === pointed) ||
        (pointed === null && i === this.catapultAim?.cursor);
      b.classList.toggle("bm-on", on);
      b.addEventListener("click", () => this.pickCatapult(choice.target));
      b.addEventListener("pointerenter", () => {
        if (this.catapultAim && this.catapultAim.cursor !== i) {
          this.catapultAim.cursor = i;
          this.refreshCatapult();
        }
      });
      if (choice.next) b.append(el("span", "bm-act-cond-effect", "next"));
      setTip(b, choice.target === null ? "Key 0" : `Key ${i + 1}`);
      rows.append(b);
    });
    const buttons = el("div", "bm-slip-buttons");
    buttons.append(slipButton("cancel", () => this.cancelCatapult()));
    box.append(
      slipIcon({ drawn: "catapult" }, "Catapult", rule),
      head,
      rows,
      buttons,
    );
  }

  private cancelAim(): void {
    if (!this.aiming) return;
    this.aiming = null;
    this.castBox.hidden = true;
    this.updateHover();
    this.refreshButtons();
  }

  private aimSet(mode: ActMode): void {
    const a = this.aiming;
    if (!a) return;
    a.mode = mode;
    a.choices = choices(this.state, mode);
    a.hover = null;
    this.updateHover();
    this.refreshAim();
  }

  private aimBack(): void {
    const a = this.aiming;
    if (!a) return;
    const m = backStep(a.mode);
    if (m === null) this.cancelAim();
    else this.aimSet(m);
  }

  private aimHover(
    h: Hex | null,
    pointer: { x: number; y: number } | null,
  ): void {
    const a = this.aiming;
    if (!a) return;
    const choice = h === null ? undefined : choicesAt(a.choices, h)[0];
    if (!choice) {
      if (a.hover !== null) {
        a.hover = null;
        this.refreshAim();
      }
      return;
    }
    const targets = [...a.mode.targets, choice.target];
    const kind = stepKind(a.mode, a.mode.targets.length);
    const complete =
      kind !== "condition" && isComplete(this.state, a.mode, targets);
    const from = complete ? pickFrom(choice.froms, pointer) : null;
    const key = JSON.stringify([choice.target, from]);
    if (a.hover?.key === key) return;
    const preview = complete
      ? castPreview(this.state, modeAction(this.state, a.mode, targets, from))
      : null;
    a.hover = { key, choice, from, preview };
    this.refreshAim();
  }

  private aimClick(): void {
    const a = this.aiming;
    if (!a?.hover) return;
    const { choice, from } = a.hover;
    if (stepKind(a.mode, a.mode.targets.length) === "condition") {
      if ("stack" in choice.target)
        this.aimSet(pickStack(a.mode, choice.target.stack));
      return;
    }
    this.aimAdd(choice.target, from);
  }

  private aimAdd(t: ActTarget, from: Hex | null): void {
    const a = this.aiming;
    if (!a) return;
    const mode = addTarget(a.mode, t);
    if (isComplete(this.state, mode)) a.from = from;
    if (isFull(this.state, mode)) {
      const action = modeAction(this.state, mode, mode.targets, a.from);
      if (castPreview(this.state, action).legal) {
        this.commitPlayer(action);
        return;
      }
    }
    this.aimSet(mode);
  }

  private aimUse(): void {
    const a = this.aiming;
    if (!a || !this.pendingAction || this.animating) return;
    if (!isComplete(this.state, a.mode)) return;
    const action = modeAction(this.state, a.mode, a.mode.targets, a.from);
    if (!castPreview(this.state, action).legal) return;
    this.commitPlayer(action);
  }

  private aimMarks(marks: Map<number, HexMark>): {
    area: Hex[];
    labels: { hex: Hex; text: string }[];
    focus: TargetFocus | null;
  } {
    const a = this.aiming;
    if (!a) return { area: [], labels: [], focus: null };
    const s = this.state;
    const me = getStack(s, a.mode.actorId);
    marks.clear();
    // When nearly every hex is valid (a shot at any hex), shading them all
    // is noise: only the hovered hex and its area are drawn.
    if (a.choices.length < ANYWHERE)
      for (const c of a.choices) marks.set(hexIndex(c.hex), "act-valid");
    const labels: { hex: Hex; text: string }[] = [];
    a.mode.targets.forEach((t, i) => {
      const h =
        "hex" in t ? t.hex : "stack" in t ? getStack(s, t.stack).hex : null;
      if (h === null) return;
      marks.set(hexIndex(h), "chosen");
      labels.push({ hex: h, text: String(i + 1) });
    });
    if (a.mode.pickFor !== null)
      marks.set(hexIndex(getStack(s, a.mode.pickFor).hex), "chosen");
    let targets: readonly ActTarget[] = a.mode.targets;
    const hv = a.hover;
    if (hv) {
      marks.set(hexIndex(hv.choice.hex), "act-hover");
      targets = [...targets, hv.choice.target];
      if (hv.from && !sameHex(hv.from, me.hex)) {
        for (const p of findPath(s, me.id, hv.from) ?? [])
          marks.set(hexIndex(p), "path");
        marks.set(hexIndex(hv.from), "attack-from");
      }
    }
    // Valid targets lit and ringed, the rest dimmed, as for a cast.
    const kind = stepKind(a.mode, a.mode.targets.length);
    const many = a.choices.length >= ANYWHERE;
    const hexes = new Set<number>(marks.keys());
    for (const c of a.choices) hexes.add(hexIndex(c.hex));
    const ringed = new Set<StackId>();
    if (kind === "stack" || kind === "condition")
      for (const c of a.choices)
        if ("stack" in c.target) ringed.add(c.target.stack);
    const stacks = new Set<StackId>([me.id, ...ringed]);
    for (const st of s.stacks)
      if (isAlive(st) && hexes.has(hexIndex(st.hex))) stacks.add(st.id);
    const focus: TargetFocus | null =
      a.choices.length === 0 && a.mode.targets.length === 0
        ? null
        : { hexes, stacks, ringed, dim: a.choices.length > 0 && !many };
    return { area: areaHexes(s, a.mode, targets), labels, focus };
  }

  private refreshAim(): void {
    const a = this.aiming;
    if (!a) return;
    const s = this.state;
    const mode = a.mode;
    const n = mode.targets.length;
    const kind = stepKind(mode, n);
    const complete = isComplete(s, mode);
    const name = (id: StackId): string => {
      const st = getStack(s, id);
      return creatureName(st.creature, Math.max(1, st.count));
    };
    const named = (t: ConditionRef): string => {
      const c = getStack(s, t.stack).conditions.find(
        (x) => x.uid === t.condition,
      );
      return c ? conditionName(c) : "?";
    };
    const chosen = mode.targets.map((t, i) => {
      const what =
        "condition" in t
          ? `${named(t)} on ${name(t.stack)}`
          : "stack" in t
            ? name(t.stack)
            : "hex" in t
              ? `hex ${t.hex.col},${t.hex.row}`
              : t.choice;
      return `${i + 1} ${what}`;
    });
    let conditions: ConditionOption[] | null = null;
    if (kind === "condition" && mode.pickFor !== null) {
      conditions = a.choices
        .filter((c) => "condition" in c.target)
        .map((c) => {
          const t = c.target as ConditionRef;
          const cd = getStack(s, t.stack).conditions.find(
            (x) => x.uid === t.condition,
          );
          const pv = castPreview(
            s,
            modeAction(s, mode, [...mode.targets, t], null),
          );
          return {
            ref: t,
            label: cd
              ? `${sizedName(cd)}${cd.clock === null ? "" : ` (${cd.clock})`}`
              : "?",
            effect: !pv.legal
              ? `Cannot: ${pv.message ?? ""}`
              : (pv.summary.length > 0 ? pv.summary : pv.lines).join("; "),
          };
        });
    }
    const preview = complete
      ? castPreview(s, modeAction(s, mode, mode.targets, a.from))
      : null;
    const who = creatureName(
      getStack(s, mode.actorId).creature,
      getStack(s, mode.actorId).count,
    );
    const kindLine =
      mode.kind === "command"
        ? "· the hero's Command"
        : mode.kind === "item"
          ? "· item act"
          : mode.kind === "shootHex"
            ? `· ${who}' shot`
            : `· ${who}' ability${abilityDef(mode.id).everyTurn ? ", every turn" : ", once per battle"}`;
    const usePreview = a.hover?.preview ?? preview;
    this.castBox.classList.remove("bm-cast-strip");
    renderActPanel(
      this.castBox,
      {
        icon: a.bar.icon,
        name: modeName(mode),
        kind: kindLine,
        rule: a.bar.rule,
        conditions,
        preview: usePreview,
        hovered: (a.hover?.preview ?? null) !== null,
        chosen,
        // An act with no targets is used on the bar press
        // (startAim); the box's Use stays for a press that could not.
        canUse:
          complete &&
          (preview?.legal ?? false) &&
          (!isFull(s, mode) || mode.targets.length === 0),
        useLabel: "Use ⏎",
        canBack: mode.targets.length > 0 || mode.pickFor !== null,
      },
      {
        onCondition: (o) => this.aimAdd(o.ref, null),
        onUse: () => this.aimUse(),
        onBack: () => this.aimBack(),
        onCancel: () => this.cancelAim(),
      },
    );
    this.updateOverlay();
    this.refreshButtons();
    this.renderPanel();
  }

  // ------------------------------------------------------- Hit and Run

  private startAfter(attack: AttackAction): void {
    const list = afterChoices(this.state, attack);
    if (list.length === 0) {
      this.commitPlayer(attack);
      return;
    }
    this.afterStep = {
      attack,
      choices: list,
      hover: null,
      preview: castPreview(this.state, attack),
    };
    this.castBox.hidden = false;
    this.updateHover();
    this.refreshAfter();
  }

  private cancelAfter(): void {
    if (!this.afterStep) return;
    this.afterStep = null;
    this.castBox.hidden = true;
    this.updateHover();
    this.refreshButtons();
  }

  private afterHover(h: Hex | null): void {
    const s = this.afterStep;
    if (!s) return;
    const c = h === null ? undefined : s.choices.find((x) => sameHex(x.hex, h));
    const next = c ?? null;
    if (next === s.hover) return;
    s.hover = next;
    s.preview = castPreview(
      this.state,
      withAfter(s.attack, next === null ? null : next.hex),
    );
    this.refreshAfter();
  }

  private afterClick(): void {
    const s = this.afterStep;
    if (!s?.hover) return;
    this.commitPlayer(withAfter(s.attack, s.hover.hex));
  }

  private afterMarks(marks: Map<number, HexMark>): {
    from: Hex;
    target: Hex;
  } | null {
    const s = this.afterStep;
    if (!s || s.attack.type !== "attack") return null;
    marks.clear();
    for (const c of s.choices) marks.set(hexIndex(c.hex), "after");
    const me = getStack(this.state, s.attack.stackId);
    for (const p of findPath(this.state, me.id, s.attack.from) ?? [])
      marks.set(hexIndex(p), "path");
    marks.set(hexIndex(s.attack.from), "attack-from");
    const target = getStack(this.state, s.attack.targetId);
    marks.set(hexIndex(target.hex), "target");
    if (s.hover) {
      for (const p of s.hover.path) marks.set(hexIndex(p), "path");
      marks.set(hexIndex(s.hover.hex), "move-target");
    }
    return { from: s.attack.from, target: target.hex };
  }

  private refreshAfter(): void {
    const s = this.afterStep;
    if (!s) return;
    const me = getStack(this.state, s.attack.stackId);
    const id = me.creature.abilities.find(
      (x) => (abilityDef(x).walkAfterAttack ?? 0) > 0,
    );
    const def = id ? abilityDef(id) : null;
    const icon: ActionIcon = { icon: "stat", id: "movement" };
    this.castBox.classList.remove("bm-cast-strip");
    renderActPanel(
      this.castBox,
      {
        icon,
        name: def?.name ?? "Hit and Run",
        kind: `· ${creatureName(me.creature, me.count)}, after the attack`,
        rule: def?.description ?? "",
        conditions: null,
        preview: s.preview,
        hovered: s.hover !== null,
        chosen: [],
        canUse: true,
        useLabel: "Stay ⏎",
        canBack: false,
      },
      {
        onCondition: () => {},
        onUse: () => this.commitPlayer(s.attack),
        onBack: () => this.cancelAfter(),
        onCancel: () => this.cancelAfter(),
      },
    );
    this.updateOverlay();
    this.renderPanel();
  }

  /**
   * The heroes leading the two sides at the ends of the rail, the
   * attacker's at the left (as the armies stand).
   */
  private renderHeroes(): void {
    for (const side of ["attacker", "defender"] as const) {
      const hero = this.setup[side].hero;
      const first = this.state.stacks.find((s) => s.owner === side);
      const end = heroEnd(
        side,
        hero === null
          ? null
          : {
              name: hero.name ?? "Hero",
              defId: hero.defId ?? "",
              ...(hero.heroClass === undefined
                ? {}
                : { heroClass: hero.heroClass }),
              attack: hero.attack,
              defense: hero.defense,
            },
        first?.creature.id ?? null,
        this.playerSides.has(side),
      );
      this.heroes[side] = end;
      if (side === "attacker") this.barRow.prepend(end.node);
      else this.barRow.append(end.node);
    }
  }

  /** The heroes' mana, whose turn it is, and the stack that has it. */
  private refreshRail(): void {
    const a = this.deploying === null ? activeStack(this.state) : null;
    for (const side of ["attacker", "defender"] as const)
      this.heroes[side]?.refresh(
        this.state.sides[side].magic?.mana ?? null,
        a?.side === side,
      );
    const look = a === null ? "" : JSON.stringify([a, this.state.round]);
    if (look === this.activeLook) return;
    this.activeLook = look;
    renderActive(this.active, a, a !== null && this.playerSides.has(a.side));
  }

  /** The card of the stack on the rail: its stats, then its conditions. */
  private activeCard(): HTMLElement | null {
    const a = activeStack(this.state);
    if (a === null) return null;
    const info = stackInfo(this.state, a);
    const stats = el("div", "gm-tip-stats");
    for (const st of info.stats) {
      const cell = el("span", "", `${st.label} `);
      cell.append(el("b", "", st.value));
      stats.append(cell);
    }
    return tipCard(
      `${info.title} \u00d7${info.count}`,
      [
        stats,
        conditionCard(this.state, a, null),
        el("div", "gm-tip-line bm-dim", "Click for its full card."),
      ],
      {
        subtitle: `${this.playerSides.has(a.side) ? "Your army" : "Enemy"} \u00b7 acting now`,
      },
    );
  }

  /** What happened: the last blows and spells, the newest at the foot. */
  private toggleLog(open = this.logBox.hidden): void {
    this.logBox.hidden = !open;
    if (open) this.renderLog();
  }

  private renderLog(): void {
    if (this.logBox.hidden) return;
    const list = el("ol", "bm-log-list");
    for (const line of this.log) list.append(el("li", "", line));
    this.logBox.replaceChildren(
      el("div", "bm-help-title", "What happened"),
      this.log.length === 0 ? el("div", "bm-dim", "Nothing yet.") : list,
    );
    list.scrollTop = list.scrollHeight;
  }

  /** The Keys help (?): the controls and the battle's click rules. */
  private toggleHelp(open = this.help.hidden): void {
    if (!open) {
      this.help.hidden = true;
      return;
    }
    const box = this.help;
    const helpTable = (
      rows: ReadonlyArray<readonly [string, string]>,
    ): HTMLElement => {
      const table = el("table", "bm-help-table");
      for (const [k, what] of rows) {
        const tr = el("tr");
        const key = el("td", "bm-help-key");
        const chip = el("kbd");
        chip.textContent = k;
        key.append(chip);
        // The key list keeps its keys: it only shows once there are some.
        const text = el("td");
        text.textContent = isTouch() ? touchWords(what) : what;
        tr.append(key, text);
        table.append(tr);
      }
      return table;
    };
    const part = (
      title: string,
      rows: ReadonlyArray<readonly [string, string]>,
      only = "",
    ): HTMLElement => {
      const node = el("div", only);
      node.append(el("div", "bm-help-title", title), helpTable(rows));
      return node;
    };
    // A touch screen lists its controls first (bead bzc.223); a touch-first
    // device then its buttons, or the keys once it has some (bzc.286).
    const touch = touchCapable();
    const tablet = touchDevice();
    box.replaceChildren();
    if (touch) box.append(part("Touch", BATTLE_TOUCH));
    if (tablet)
      box.append(part("Buttons", BATTLE_TOUCH_BUTTONS, "bm-touch-only"));
    box.append(
      part("Battle keys", battleKeys(tablet), tablet ? "bm-keys-only" : ""),
      el(
        "div",
        "bm-dim bm-help-close",
        touch ? "Tap or Esc to close" : "Click or Esc to close",
      ),
    );
    box.hidden = false;
  }

  /**
   * The top bar (UI2-03): the round chip ("Round 3 / 15" with an hourglass;
   * the limit's verdict in its hover card, and beside it in the last three
   * rounds) and the turn queue as creature
   * portraits, as many as fit. Hover a portrait for its stack card; click
   * it to flash the stack on the field.
   */
  private renderTop(animate = true): void {
    const s = this.state;
    // The queue slides: tiles keep their place by key (FLIP).
    const flip = flipChildren(
      this.top.querySelector<HTMLElement>(".bm-queue"),
      animate && !this.animator.reduced && this.animator.speed !== Infinity,
    );
    this.top.replaceChildren();
    // The hovered tile is gone (its pointerleave will not come).
    this.queueHover = null;
    const player = this.playerSides.size === 1 ? this.playerSide() : null;
    const limit = roundLimitInfo(
      { ...s, round: this.scene.round || s.round },
      player,
    );
    const warning = this.deploying ? null : limit.warning;
    const near = warning !== null;
    const round = el(
      "span",
      `bm-round${near ? " bm-round-near" : ""}${
        near && player !== null
          ? limit.winner === player
            ? " bm-round-ours"
            : " bm-round-theirs"
          : ""
      }`,
    );
    dress(round, BATTLE_RAIL.cell, "round");
    round.append(drawnIcon("wait"));
    if (!this.deploying)
      round.append(
        el("b", "", limit.label.replace(/^Round /, "").replaceAll(" ", "")),
      );
    round.setAttribute(
      "aria-label",
      this.deploying ? "Deployment" : limit.label.replace("/", "of"),
    );
    setTip(round, () =>
      this.deploying
        ? tipCard("Deployment", [
            "Before round 1: rearrange your stacks (Vanguard).",
          ])
        : tipCard(limit.title, [
            limit.left,
            el("div", "gm-tip-line bm-q-verdict", limit.verdict),
            limit.score,
            el("div", "gm-tip-line bm-dim", limit.rule),
          ]),
    );
    // The last rounds say under the plaque who wins if time runs out.
    const order = el("div", "bm-order");
    order.append(
      dress(el("span", "bm-lance"), BATTLE_RAIL.lance, "round"),
      round,
    );
    if (warning !== null) order.append(el("span", "bm-round-warning", warning));
    const queue = el("div", "bm-queue");
    order.append(queue);
    this.top.append(order);
    // What the round's plaque and the ends of the lance leave (a screen not
    // laid out yet gets the full queue).
    const width = this.top.clientWidth;
    const room = width - 150;
    const entries = turnQueue(s, width > 0 ? queueSlots(room) : undefined);
    for (const e of entries) queue.append(this.queueTile(e));
    const tiles = entries.filter((e) => e.kind !== "divider").length;
    const lap = width > 0 ? queueLap(tiles, room) : 0;
    queue.style.setProperty("--lap", `${-lap}px`);
    flip(queue);
  }

  /** One tile of the turn queue: a portrait, an event or the divider. */
  private queueTile(e: QueueEntry): HTMLElement {
    if (e.kind === "divider") {
      const d = el("span", "bm-q-div", String(e.round));
      dress(d, BATTLE_RAIL.cell, "round");
      d.setAttribute("aria-label", `Round ${e.round}`);
      setTip(d, `Round ${e.round} begins`);
      d.dataset["flip"] = e.key;
      return d;
    }
    if (e.kind === "event") {
      const t = el(
        "span",
        `bm-q bm-q-event bm-${e.side}${e.shell ? " bm-q-shell" : ""}${
          e.deckGun ? " bm-q-deckgun" : ""
        }`,
      );
      dress(t, BATTLE_RAIL[e.side]);
      t.dataset["flip"] = e.key;
      if (e.shell) {
        const shell = e.shell;
        const img = el("img", "bm-q-shell-img");
        img.src = assetUrl(MARKER_ICONS.shell[32], import.meta.env.BASE_URL);
        img.alt = "";
        img.draggable = false;
        t.append(img);
        t.setAttribute("aria-label", e.label);
        setTip(t, () => this.shellCard(e.label, e.side, shell));
        t.addEventListener("click", () => {
          const on = this.state.stacks.find(
            (x) => isAlive(x) && sameHex(x.hex, shell.hex),
          );
          if (on) this.flashStack(on.id);
        });
      } else if (e.deckGun) {
        // A ship's deck gun (NAVAL.md 3.3): a cannonball tile.
        const gun = e.deckGun;
        t.append(iconElement("spell", "broadside", { framed: false }));
        t.setAttribute("aria-label", e.label);
        const whose = this.playerSides.has(e.side) ? "Your ship" : "Enemy ship";
        setTip(t, () =>
          tipCard(
            "Deck gun",
            [
              `Fires at the start of round ${gun.round}, before any stack acts: ${gun.harm} Harm to the strongest enemy stack. It fires every round while its side holds a living stack.`,
            ],
            { subtitle: `${whose} \u00b7 round ${gun.round}` },
          ),
        );
      } else {
        // An Appointment, a stack that gets up (due.ts).
        const due = e.due;
        const picture = due?.picture ?? null;
        if (picture?.kind === "creature") {
          const img = el("img", "bm-q-img");
          img.src = creaturePortraitUrl(picture.id);
          img.alt = "";
          img.draggable = false;
          t.append(img);
        } else
          t.append(
            picture === null
              ? drawnIcon("wait")
              : iconElement("spell", picture.id, { framed: false }),
          );
        t.setAttribute("aria-label", due?.text ?? e.label);
        setTip(t, () => tipCard(e.label, [due?.text ?? null]));
        const on = due?.stackId ?? null;
        if (on !== null) {
          t.addEventListener("pointerenter", () => {
            this.queueHover = on;
          });
          t.addEventListener("pointerleave", () => {
            if (this.queueHover === on) this.queueHover = null;
          });
          t.addEventListener("click", () => this.flashStack(on));
        }
      }
      return t;
    }
    const t = el(
      "span",
      `bm-q bm-${e.side}${e.now ? " bm-q-now" : ""}${
        e.round > this.state.round ? " bm-q-next" : ""
      }${e.afters || e.extra === true ? " bm-q-afters" : ""}`,
    );
    dress(t, BATTLE_RAIL[e.side]);
    t.dataset["flip"] = e.key;
    t.setAttribute("aria-label", `${e.name} ${e.count}`);
    const img = el("img", "bm-q-img");
    img.src = creaturePortraitUrl(e.creatureId);
    img.alt = "";
    img.draggable = false;
    t.append(img);
    t.append(el("span", "bm-q-count", queueCount(e.count)));
    setTip(t, () => this.queueCard(e));
    t.addEventListener("pointerenter", () => {
      this.queueHover = e.id;
    });
    t.addEventListener("pointerleave", () => {
      if (this.queueHover === e.id) this.queueHover = null;
    });
    t.addEventListener("click", () => {
      this.flashStack(e.id);
    });
    return t;
  }

  /** The hover card of a shell's timeline tile (FACTION_DWARVES 5, Lob). */
  private shellCard(
    label: string,
    side: BattleSide,
    shell: { readonly hex: Hex; readonly round: number },
  ): HTMLElement {
    const whose = this.playerSides.has(side) ? "Your Mortars" : "Enemy Mortars";
    const on = this.state.stacks.find(
      (x) => isAlive(x) && sameHex(x.hex, shell.hex),
    );
    const icon = el("img", "bm-q-card-img bm-q-card-shell");
    icon.src = assetUrl(MARKER_ICONS.shell[32], import.meta.env.BASE_URL);
    icon.alt = "";
    return tipCard(
      label,
      [
        `Lands at the start of round ${shell.round}, before any stack acts: a shot on whatever stands on the marked hex, friend or foe, and half a shot on every stack next to it.`,
        on
          ? `On the hex now: ${creatureName(on.creature, on.count)} \u00d7${on.count}. A stack that has not acted this round can still step off.`
          : "The hex is empty now: only the splash lands, unless a stack walks in.",
      ],
      { subtitle: `${whose} \u00b7 round ${shell.round}`, icon },
    );
  }

  /** The hover card of a queue portrait: who, whose and when, the stats. */
  private queueCard(e: QueueEntry & { kind: "stack" }): HTMLElement | null {
    const stack = this.state.stacks.find((x) => x.id === e.id);
    if (!stack || !isAlive(stack)) return null;
    const info = stackInfo(this.state, stack);
    const whose = this.playerSides.has(info.side) ? "Your army" : "Enemy";
    const when = e.now
      ? "acting now"
      : e.round > this.state.round
        ? `round ${e.round}`
        : e.afters
          ? "Afters, at the end of this round"
          : "later this round";
    const stats = el("div", "gm-tip-stats");
    for (const st of info.stats) {
      const cell = el("span", "", `${st.label} `);
      cell.append(el("b", "", st.value));
      stats.append(cell);
    }
    const icon = el("img", "bm-q-card-img");
    icon.src = creaturePortraitUrl(stack.creature.id);
    icon.alt = "";
    return tipCard(
      `${info.title} \u00d7${info.count}`,
      [
        stats,
        e.afters
          ? "Afters: a second turn once every other turn is done, without walking."
          : e.note
            ? `In the order: ${e.note}.`
            : null,
        el(
          "div",
          "gm-tip-line bm-dim",
          "Click to find it on the field; right-click it there for the full card.",
        ),
      ],
      { subtitle: `${whose} \u00b7 ${when}`, icon },
    );
  }

  /** Click on a queue portrait: the stack's hex blinks gold for a moment. */
  private flashStack(id: StackId): void {
    this.beacon = { id, t0: performance.now() };
  }

  /**
   * While a clicked queue stack blinks: a gold arrow bobbing over its head
   * (in stage pixels, over everything; still under reduced motion).
   */
  private drawBeacon(ctx: CanvasRenderingContext2D): void {
    if (this.beacon === null) return;
    const u = this.scene.units.get(this.beacon.id);
    if (!u || !u.visible) return;
    const t = performance.now() - this.beacon.t0;
    const tall = this.art?.units.get(u.creatureId)?.asset.feet.contactY ?? 48;
    const bob = this.animator.reduced
      ? 0
      : ([0, 2, 4, 2][Math.floor(t / 110) % 4] ?? 0);
    const x = Math.round(u.x);
    const y = Math.round(u.y - u.lift - tall - 10 + bob);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 12);
    ctx.lineTo(x + 9, y - 12);
    ctx.lineTo(x + 9, y - 6);
    ctx.lineTo(x, y + 3);
    ctx.lineTo(x - 9, y - 6);
    ctx.closePath();
    ctx.fillStyle = "#ffd65c";
    ctx.strokeStyle = "#2a1d08";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  /**
   * The overlay with the queue's marks added: the hovered portrait's stack
   * outlined, the clicked one blinking gold (steady under reduced motion).
   * Null when there is nothing to add.
   */
  private queueOverlay(): Overlay | null {
    const add: [StackId, HexMark][] = [];
    if (this.queueHover !== null) add.push([this.queueHover, "inspect"]);
    if (this.beacon !== null) {
      const t = performance.now() - this.beacon.t0;
      if (t > QUEUE_FLASH_MS) this.beacon = null;
      else if (this.animator.reduced || Math.floor(t / 160) % 2 === 0)
        add.push([this.beacon.id, "chosen"]);
    }
    if (add.length === 0) return null;
    const marks = new Map(this.scene.overlay.marks);
    for (const [id, mark] of add) {
      const st = this.state.stacks.find((x) => x.id === id);
      if (st && isAlive(st)) marks.set(hexIndex(st.hex), mark);
    }
    return { ...this.scene.overlay, marks };
  }

  /** What the screen is doing, for the status line (status.ts). */
  private statusMode(): StatusMode {
    const a = activeStack(this.state);
    if (this.state.winner !== null || a === null) return { kind: "over" };
    if (!this.playerSides.has(a.side)) return { kind: "enemy" };
    if (this.auto) return { kind: "auto" };
    if (this.animating || !this.pendingAction) return { kind: "busy" };
    if (this.casting) return { kind: "act", act: this.castStatus() };
    if (this.aiming) return { kind: "act", act: this.aimStatus() };
    if (this.afterStep)
      return {
        kind: "after",
        hexes: this.afterStep.hover?.path.length ?? null,
      };
    return {
      kind: "turn",
      intent: this.intent,
      swaps: this.legal.swaps.size > 0,
      stepAfter: walkAfterRange(a),
    };
  }

  /** A stack target by name ("the Goblins"). */
  private targetName(id: StackId): string {
    const s = getStack(this.state, id);
    return `the ${creatureName(s.creature, Math.max(1, s.count))}`;
  }

  /** The cast being aimed, for the status line. */
  private castStatus(): ActStatus {
    const c = this.casting as Casting;
    const step = nextStep(c.entry.id, c.targets);
    const at = this.pointer ? this.pointAt(this.pointer).hex : null;
    const stackOn = (h: Hex): BattleStack | undefined =>
      this.state.stacks.find((s) => isAlive(s) && sameHex(s.hex, h));
    const what = (h: Hex): string => {
      const s = stackOn(h);
      return s ? this.targetName(s.id) : "this hex";
    };
    const live = effectiveChoices(c.choices);
    let hover: ActHover = { kind: "none" };
    const none = this.noEffectAt(at);
    if (at !== null && none !== null)
      hover = { kind: "no-effect", what: what(at), reason: none };
    else if (at !== null && step !== null && this.castValidAt(at)) {
      const t = c.hover?.target;
      hover = {
        kind: "target",
        what: t && "stack" in t ? this.targetName(t.stack) : what(at),
        preview: c.hover?.preview ?? null,
        ...(step === "condition" ? { thenCondition: true } : {}),
      };
    } else if (at !== null && step !== null) hover = { kind: "invalid" };
    const panel =
      step === "choice" || (step === "condition" && c.pickFor !== null);
    return {
      name: c.entry.name,
      verb: c.entry.source === "item" ? "Use" : "Cast",
      prompt:
        step === null
          ? null
          : step === "condition" && c.pickFor !== null
            ? `Choose an effect on ${this.targetName(c.pickFor)}`
            : step === "choice"
              ? "Choose +2 or −2"
              : stepPrompt(c.entry.id, c.targets),
      pickIn: panel ? "strip" : "field",
      valid:
        step === "stack" || step === "hex"
          ? live.length
          : step === "condition"
            ? choiceStacks(this.state, live).length
            : null,
      noTarget:
        c.entry.source === "item" || !isBattleSpell(c.entry.id)
          ? null
          : spellNoTarget(spellDef(c.entry.id).target),
      hover,
    };
  }

  /** The act being aimed from the bar, for the status line. */
  private aimStatus(): ActStatus {
    const a = this.aiming as Aiming;
    const mode = a.mode;
    const s = this.state;
    const kind = stepKind(mode, mode.targets.length);
    const full = isFull(s, mode);
    const at = this.pointer ? this.pointAt(this.pointer).hex : null;
    let hover: ActHover = { kind: "none" };
    const hv = a.hover;
    if (hv) {
      const t = hv.choice.target;
      hover = {
        kind: "target",
        what: "stack" in t ? this.targetName(t.stack) : "this hex",
        preview: hv.preview,
        ...(kind === "condition" ? { thenCondition: true } : {}),
      };
    } else if (at !== null && !full) hover = { kind: "invalid" };
    return {
      name: modeName(mode),
      verb: "Use",
      prompt: full ? null : modePrompt(s, mode),
      pickIn: kind === "condition" && mode.pickFor !== null ? "box" : "field",
      valid: full ? null : a.choices.length,
      noTarget: a.bar.reason,
      hover,
    };
  }

  /** The status line (UI2-05): what a click does now, and the last event. */
  private renderPanel(): void {
    let line: StatusLine;
    if (this.deploying !== null) line = this.deploying.status();
    else if (this.catapultAim && !this.animating)
      line = {
        text: "Catapult: click a wall piece or the gate to aim the next throws (↑ ↓ and Enter; 0 automatic; Esc cancels)",
        tone: "go",
      };
    else line = statusLine(this.state, this.statusMode());
    const log =
      this.deploying !== null ? "" : (this.log[this.log.length - 1] ?? "");
    // By finger (bead bzc.223): "tap" for "click", and a previewed target
    // says that a second tap does it.
    let text = words(line.text);
    if (isTouch() && this.tapConfirm.current() !== null)
      text += " · tap again to do it";
    const look = JSON.stringify([line, text, log]);
    if (look === this.statusLook) return;
    this.statusLook = look;
    this.status.className = `bm-status bm-tone-${line.tone}`;
    this.statusText.textContent = text;
    this.statusText.title = text;
    this.statusLog.textContent = log;
    // More than two lines: smaller letters, then the taller plaque.
    this.status.classList.remove("bm-tight", "bm-long");
    for (const step of ["bm-tight", "bm-long"]) {
      const { scrollHeight, clientHeight } = this.statusText;
      if (scrollHeight <= clientHeight + 1) break;
      this.status.classList.add(step);
    }
    const long = this.status.classList.contains("bm-long");
    dress(
      this.status,
      long ? BATTLE_RAIL.plaqueTall : BATTLE_RAIL.plaque,
      "round",
    );
    this.statusLog.title = this.log.slice(-6).join("\n");
    this.renderLog();
  }

  private logEvent(e: BattleEvent, before: BattleState): void {
    const name = (id: StackId): string => {
      const st = getStack(before, id);
      return creatureName(st.creature, st.count);
    };
    const does = (id: StackId, v: string): string =>
      `${name(id)} ${conjugate(v, getStack(before, id).count)}`;
    let line: string | null;
    if (e.type === "damage") {
      const v =
        e.kind === "retaliation"
          ? "retaliate on"
          : e.kind === "shot"
            ? "shoot"
            : "hit";
      const killed =
        e.countAfter === 0
          ? "all killed"
          : e.kills === 0
            ? "none killed"
            : `${e.kills} killed`;
      line = `${does(e.sourceId, v)} ${name(e.targetId)}: ${e.damage} damage, ${killed}`;
    } else if (e.type === "wait") line = does(e.stackId, "wait");
    else if (e.type === "defend") line = does(e.stackId, "defend");
    else if (e.type === "heroAct" && e.cast) {
      const name = this.setup[e.side]?.hero?.name ?? "The hero";
      line = `${name} casts ${actName(e.act)} (Power ${e.cast.power}${e.cast.scroll ? ", scroll" : `, ${e.cast.mana} mana`}${e.cast.fuelled ? ", Fuelled" : ""}${e.cast.echoed ? ", Echo" : ""})`;
    } else if (e.type === "heroAct" && actKindOf(e.act) === "item")
      line = `${this.setup[e.side]?.hero?.name ?? "The hero"} uses ${actName(e.act)}`;
    else if (e.type === "creatureCast")
      line = `${does(e.stackId, "cast")} ${actName(e.spell)} (Power ${e.power})`;
    else if (e.type === "heal" || e.type === "harm" || e.type === "turnSkipped")
      line = effectLogLine(e, before);
    else line = siegeLogLine(e, before);
    if (line !== null) {
      this.log.push(line);
      if (this.log.length > 20) this.log.shift();
      this.renderPanel();
    }
  }

  // --------------------------------------------------------------- magic

  private toggleBook(): void {
    if (!this.book.hidden) {
      this.closeBook();
      return;
    }
    if (!this.pendingAction || this.animating || !this.isPlayerTurn()) return;
    // The lit button of a spell being aimed only puts it out (bzc.288).
    if (this.casting !== null && this.casting.entry.source !== "creature") {
      this.cancelCast();
      return;
    }
    this.cancelCast();
    this.cancelAim();
    this.cancelAfter();
    // One mode at a time: B while the catapult is aimed (bead bzc.299).
    this.cancelCatapult();
    const side = heroSideNow(this.state, this.playerSides);
    // Pages with nothing to aim at are greyed with the reason (bzc.47).
    const pages = side
      ? withTargetStatus(this.state, heroBook(this.state, side))
      : [];
    const magic = side ? this.state.sides[side].magic : undefined;
    const active = activeStack(this.state);
    const own = withTargetStatus(this.state, creatureBook(this.state));
    const head: HTMLElement[] = [];
    this.bookOff = { echo: null, fuel: null };
    if (magic && side)
      for (const kind of ["echo", "fuel"] as const) {
        this.bookOff[kind] = bookSwitchOff(this.state, side, kind, pages);
        head.push(el("span", "bm-book-switch"));
      }
    this.bookSwitches = head;
    this.bookView = renderBook(
      this.book,
      {
        title: `${(side && this.setup[side]?.hero?.name) || "Hero"}'s spellbook`,
        status: magic
          ? manaLeft(
              magic.mana,
              undefined,
              this.state.sides[side as BattleSide].castRound ===
                this.state.round
                ? "already cast"
                : "one cast left",
            )
          : el("span", "sb-mana", "No book."),
        pages: pages.filter((p) => p.source === "page"),
        scrolls: pages.filter((p) => p.source === "scroll"),
        // Item acts are used from the action bar (one flow), not the book.
        creature:
          active && own.length > 0
            ? { name: creatureName(active.creature, active.count), pages: own }
            : null,
        // Bead bzc.99: rank gilds a school's frames; the hero's adventure
        // pages are listed (dimmed) on the book's Adventure tab.
        ...(magic ? { ranks: magic.schoolRanks } : {}),
        adventure: magic
          ? [
              ...magic.pages.map((id) => [id, false] as const),
              ...[...new Set(magic.scrolls)].map((id) => [id, true] as const),
            ]
              .filter(([id]) => isAdventureSpell(id))
              .map(([id, scroll]) => {
                const s = spellInfo(id);
                return {
                  id,
                  name: s.name,
                  school: s.school,
                  tier: s.tier,
                  mana: Math.max(
                    1,
                    Math.ceil((s.mana * magic.costPercent) / 100),
                  ),
                  scroll,
                };
              })
          : [],
      },
      (entry) => this.startCast(entry),
      () => this.closeBook(),
      {
        // A page with no target casts on the click: say what it will do.
        forecast: (e) =>
          bookPick(castSteps(e.id)) === "cast"
            ? this.castForecast(e, [])
            : null,
        armed: (e) => this.armedLines(e),
        head,
      },
    );
    this.syncBookSwitches();
    this.showBook(true);
    this.refreshButtons();
  }

  /**
   * Closes the book. Echo and Fuel armed in it are dropped unless a cast
   * follows (`keep`).
   */
  private closeBook(keep = false): void {
    this.showBook(false);
    this.bookView = null;
    if (!keep && this.casting === null) this.resetSwitches();
    this.refreshButtons();
  }

  private resetSwitches(): void {
    this.switches = { echo: SWITCH_OFF, fuel: SWITCH_OFF };
  }

  /** The book's Echo and Fuel buttons show the switches. */
  private syncBookSwitches(): void {
    const side = activeStack(this.state)?.side;
    if (side === undefined) return;
    (["echo", "fuel"] as const).forEach((kind, i) =>
      this.bookSwitches[i]?.replaceChildren(
        switchButton(
          kind,
          {
            on: this.switches[kind].on,
            off: this.bookOff[kind],
            rule: switchRule(this.state, side, kind),
          },
          () => this.pressSwitch(kind, false),
        ),
      ),
    );
  }

  /** What the lit Echo and Fuel will do to a page of the open book. */
  private armedLines(e: BookEntry): string[] {
    const side = activeStack(this.state)?.side;
    if (side === undefined || !this.isHeroSpell(e)) return [];
    // A page with no target: exactly what its click does.
    if (bookPick(castSteps(e.id)) === "cast") return this.switchLines(e, []);
    return (["echo", "fuel"] as const)
      .filter((kind) => this.switches[kind].on)
      .map(
        (kind) =>
          spellSwitchOff(this.state, side, kind, e) ??
          switchPlan(this.state, side, kind, e),
      );
  }

  private isHeroSpell(e: BookEntry): boolean {
    return e.source === "page" || e.source === "scroll";
  }

  /** The hero may still Fuel a cast this battle. */
  private fuelLeft(): boolean {
    const side = activeStack(this.state)?.side;
    const magic = side ? this.state.sides[side].magic : undefined;
    return magic ? magic.fuelUsed < magic.fuelMax : false;
  }

  /** The Echo and Fuel options of a cast through `targets` (hero spells). */
  private castExtras(
    entry: BookEntry,
    targets: readonly ActTarget[],
  ): { echo: ConditionOption[]; fuel: ConditionOption[] } {
    if (!this.isHeroSpell(entry) || this.state.activeStackId === null)
      return { echo: [], fuel: [] };
    return {
      echo: echoOptions(this.state, entry.id, targets),
      fuel:
        entry.fuel !== null && this.fuelLeft()
          ? fuelOptions(
              this.state,
              entry.id,
              targets,
              entry.source === "scroll",
            )
          : [],
    };
  }

  /** The cast through `targets`, with the armed Echo and Fuel options. */
  private castActionFor(
    entry: BookEntry,
    targets: readonly ActTarget[],
  ): BattleAction {
    const x = this.castExtras(entry, targets);
    return castAction(this.state, entry, targets, {
      echo: switchChoice(this.switches.echo, x.echo)?.ref ?? null,
      fuel: switchChoice(this.switches.fuel, x.fuel)?.ref ?? null,
    });
  }

  /** What the cast through `targets` would do, in short lines. */
  private castForecast(
    entry: BookEntry,
    targets: readonly ActTarget[],
  ): string[] {
    const p = castPreview(this.state, this.castActionFor(entry, targets));
    if (!p.legal) return [`Cannot: ${p.message ?? "refused"}`];
    return p.summary.length > 0 ? [...p.summary] : p.lines.slice(1, 3);
  }

  /** What the armed Echo and Fuel do on the cast through `targets`. */
  private switchLines(
    entry: BookEntry,
    targets: readonly ActTarget[],
  ): string[] {
    const x = this.castExtras(entry, targets);
    const out: string[] = [];
    for (const kind of ["echo", "fuel"] as const) {
      if (!this.switches[kind].on) continue;
      out.push(
        switchChoice(this.switches[kind], x[kind])?.effect ?? switchIdle(kind),
      );
    }
    return out;
  }

  /**
   * E or F, or the strip's or book's toggle (bead bzc.234): arms Echo or
   * Fuel for the cast. The key over a target with several options steps
   * through them, then off.
   */
  private pressSwitch(kind: "echo" | "fuel", byKey: boolean): void {
    const c = this.casting;
    if (c && !this.isHeroSpell(c.entry)) return;
    const off = c ? c.off[kind] : this.bookOff[kind];
    if (off !== null) {
      // The greyed button's reason, for the key (bead bzc.313).
      if (c) {
        c.notice = off;
        this.refreshCast();
      }
      return;
    }
    const now = this.switches[kind];
    let count = 0;
    const full = c ? this.pointedFull(c) : null;
    if (c && full !== null) count = this.castExtras(c.entry, full)[kind].length;
    const next = byKey ? cycleSwitch(now, count) : toggleSwitch(now);
    this.switches = { ...this.switches, [kind]: next };
    if (c) {
      // Re-rehearse the pointed target with the new switch.
      c.hover = null;
      this.updateHover();
      this.refreshCast();
    }
    this.bookView?.refresh();
    this.syncBookSwitches();
  }

  private startCast(entry: BookEntry): void {
    this.closeBook(true);
    this.aiming = null;
    this.clearCatapult();
    this.afterStep = null;
    this.tapConfirm.reset();
    // A spell with no target casts on the pick (bead bzc.234).
    if (bookPick(castSteps(entry.id)) === "cast") {
      if (!this.castWith(entry, [])) this.resetSwitches();
      return;
    }
    this.casting = {
      entry,
      targets: [],
      pickFor: null,
      options: [],
      optionOn: null,
      hover: null,
      choices: [],
      choicesFor: "",
      off: { echo: null, fuel: null },
      notice: null,
    };
    this.castBox.hidden = false;
    this.refreshCast();
    this.updateHover();
  }

  private cancelCast(): void {
    this.casting = null;
    this.castBox.hidden = true;
    this.resetSwitches();
    this.tapConfirm.reset();
    this.updateHover();
    this.refreshButtons();
  }

  /** Back one step of a cast: a condition stack, else the last target. */
  private castBack(): void {
    const c = this.casting;
    if (!c) return;
    if (c.pickFor !== null) c.pickFor = null;
    else {
      c.targets.pop();
      // A line's third hex follows from the second: drop both.
      if (this.isLine(c) && c.targets.length === 2) c.targets.pop();
    }
    c.optionOn = null;
    c.hover = null;
    c.notice = null;
    this.tapConfirm.reset();
    this.refreshCast();
    this.updateHover();
  }

  /**
   * Casts through `targets` now, with the armed Echo and Fuel (bead
   * bzc.234: the click on the last target, or the pick of a page with no
   * target, casts). False when the engine refuses it.
   */
  private castWith(entry: BookEntry, targets: readonly ActTarget[]): boolean {
    if (!this.pendingAction || this.animating) return false;
    const action = this.castActionFor(entry, targets);
    const pv = castPreview(this.state, action);
    if (!pv.legal) {
      const c = this.casting;
      if (c) {
        c.notice = `Cannot cast: ${pv.message ?? "refused"}`;
        this.refreshCast();
      }
      return false;
    }
    this.casting = null;
    this.castBox.hidden = true;
    this.resetSwitches();
    this.tapConfirm.reset();
    this.commitPlayer(action);
    return true;
  }

  /** The cast aims a straight line (its third hex follows the second). */
  private isLine(c: Casting): boolean {
    return c.entry.source !== "item" && spellDef(c.entry.id).target === "line3";
  }

  /** Recomputes the valid targets when the chosen ones changed. */
  private syncCastChoices(c: Casting): void {
    const key = JSON.stringify(c.targets);
    if (key === c.choicesFor) return;
    c.choicesFor = key;
    c.choices = castChoices(this.state, c.entry, c.targets);
    const side = activeStack(this.state)?.side;
    if (side === undefined || !this.isHeroSpell(c.entry)) return;
    for (const kind of ["echo", "fuel"] as const)
      c.off[kind] = spellSwitchOff(this.state, side, kind, c.entry, c.targets);
  }

  /** The valid target a click or hover on `h` would add, or null. */
  private targetAt(h: Hex | null): ActTarget | null {
    const c = this.casting;
    if (!c || h === null) return null;
    const step = nextStep(c.entry.id, c.targets);
    if (step !== "stack" && step !== "hex") return null;
    return castChoicesAt(c.choices, h)[0]?.target ?? null;
  }

  /** The legal choice of a stack or hex step on hex `h`, or null. */
  private choiceAt(h: Hex | null): CastChoice | null {
    const c = this.casting;
    if (!c || h === null) return null;
    const step = nextStep(c.entry.id, c.targets);
    if (step !== "stack" && step !== "hex") return null;
    return castChoicesAt(c.choices, h)[0] ?? null;
  }

  /**
   * Whether hex `h` holds something the next step may take that changes
   * something (a legal target with no effect is not valid here).
   */
  private castValidAt(h: Hex | null): boolean {
    const c = this.casting;
    if (!c || h === null) return false;
    const step = nextStep(c.entry.id, c.targets);
    if (step === "condition")
      return effectiveChoices(castChoicesAt(c.choices, h)).length > 0;
    const ch = this.choiceAt(h);
    return ch !== null && ch.noEffect === null;
  }

  /** Why the legal targets on hex `h` would change nothing, or null. */
  private noEffectAt(h: Hex | null): string | null {
    const c = this.casting;
    if (!c || h === null || this.castValidAt(h)) return null;
    return (
      castChoicesAt(c.choices, h).find((x) => x.noEffect !== null)?.noEffect ??
      null
    );
  }

  /** The cast as cast-flow.ts sees it. */
  private castContext(c: Casting, touch: boolean): CastContext {
    return {
      spell: c.entry.id,
      steps: castSteps(c.entry.id),
      targets: c.targets,
      follow: (t) => this.followTargets(c, t),
      touch,
      armed: this.tapConfirm.current(),
    };
  }

  /** The targets that follow by themselves: a line's third hex. */
  private followTargets(c: Casting, t: readonly ActTarget[]): ActTarget[] {
    if (!this.isLine(c) || t.length !== 2) return [];
    const next = castChoices(this.state, c.entry, t);
    const only = next[0];
    return next.length === 1 && only ? [only.target] : [];
  }

  /** A click or tap on the field while a spell is aimed. */
  private castClick(touch: boolean): void {
    const c = this.casting;
    if (!c) return;
    this.syncCastChoices(c);
    const at = this.pointer ? this.pointAt(this.pointer).hex : null;
    const here = at === null ? [] : castChoicesAt(c.choices, at);
    this.applyCastInput(c, fieldInput(this.castContext(c, touch), here), null);
  }

  /** A click or tap on chip `i` of the strip. */
  private castOption(i: number, touch: boolean): void {
    const c = this.casting;
    const o = c?.options[i];
    if (!c || !o) return;
    this.applyCastInput(c, optionInput(this.castContext(c, touch), o), i);
  }

  private applyCastInput(
    c: Casting,
    r: CastInput,
    option: number | null,
  ): void {
    c.notice = null;
    switch (r.kind) {
      case "nothing":
        this.tapConfirm.reset();
        break;
      case "refused":
        // A legal target that would change nothing is refused with the
        // reason (bzc.47 review: it must not look or act like a target).
        this.tapConfirm.reset();
        c.notice = `No effect: ${r.reason}`;
        break;
      case "preview":
        // By finger: this tap shows the forecast; the next one casts.
        this.tapConfirm.tap(r.key);
        c.optionOn = option;
        break;
      case "options":
        this.tapConfirm.reset();
        c.pickFor = r.stack;
        c.hover = null;
        c.optionOn = null;
        break;
      case "next":
        this.tapConfirm.reset();
        c.targets = [...r.targets];
        c.pickFor = null;
        c.hover = null;
        c.optionOn = null;
        break;
      case "cast":
        this.castWith(c.entry, r.targets);
        return;
    }
    this.refreshCast();
    this.updateHover();
  }

  /**
   * The complete targets of what is pointed at now (a chip, else the
   * hovered target when it is the last), or null.
   */
  private pointedFull(c: Casting): readonly ActTarget[] | null {
    const steps = castSteps(c.entry.id);
    const o = c.optionOn === null ? undefined : c.options[c.optionOn];
    const full = o ? o.targets : (c.hover?.full ?? null);
    return full !== null && full.length >= steps.length ? full : null;
  }

  private castHover(h: Hex | null): void {
    const c = this.casting;
    if (!c) return;
    const t = this.targetAt(h);
    const same =
      c.hover !== null &&
      t !== null &&
      JSON.stringify(c.hover.target) === JSON.stringify(t);
    if (same) return;
    if (t === null) {
      if (c.hover !== null) {
        c.hover = null;
        this.refreshCast();
      }
      return;
    }
    // The rehearsal when this target completes the cast (a line's second
    // hex completes it too: its third follows), with Echo and Fuel.
    const picked = [...c.targets, t];
    const full = [...picked, ...this.followTargets(c, picked)];
    const last = full.length >= castSteps(c.entry.id).length;
    c.hover = {
      target: t,
      full: last ? full : null,
      preview: last
        ? castPreview(this.state, this.castActionFor(c.entry, full))
        : null,
    };
    this.refreshCast();
  }

  /**
   * The targeting overlay of a cast (bead bzc.47): valid targets glow and
   * pulse, everything else dims; chosen targets are numbered; an area
   * spell shows its footprint under the pointer.
   */
  private castMarks(marks: Map<number, HexMark>): {
    area: Hex[];
    labels: HexLabel[];
    focus: TargetFocus | null;
  } {
    const c = this.casting;
    if (!c) return { area: [], labels: [], focus: null };
    const s = this.state;
    marks.clear();
    const step = nextStep(c.entry.id, c.targets);
    const hexes = new Set<number>();
    const stacks = new Set<StackId>();
    let shown = step === null ? [] : c.choices.filter((x) => x.hex !== null);
    if (step === "condition" && c.pickFor !== null)
      shown = shown.filter(
        (x) => "stack" in x.target && x.target.stack === c.pickFor,
      );
    // Targets that would change nothing get a muted outline, no ring and
    // stay dimmed; the rest glow.
    const live = effectiveChoices(shown);
    const dull = shown.filter((x) => x.noEffect !== null);
    // When nearly every hex is valid (an area anywhere), shading them all
    // is noise: only the hovered hex and its footprint are drawn.
    const many = live.length >= ANYWHERE;
    const lit = new Set<number>();
    for (const x of live) {
      const i = hexIndex(x.hex as Hex);
      hexes.add(i);
      lit.add(i);
      if (!many) marks.set(i, "act-valid");
    }
    if (!many)
      for (const x of dull) {
        const i = hexIndex(x.hex as Hex);
        if (lit.has(i)) continue;
        hexes.add(i);
        marks.set(i, "act-noeffect");
      }
    const ringed = new Set<StackId>(
      step === "stack" || step === "condition" ? choiceStacks(s, live) : [],
    );
    for (const id of ringed) stacks.add(id);
    const labels: HexLabel[] = [];
    c.targets.forEach((t, i) => {
      const h =
        "hex" in t ? t.hex : "stack" in t ? getStack(s, t.stack).hex : null;
      if (h === null) return;
      marks.set(hexIndex(h), "chosen");
      hexes.add(hexIndex(h));
      lit.add(hexIndex(h));
      if ("stack" in t) stacks.add(t.stack);
      if (!labels.some((l) => sameHex(l.hex, h)))
        labels.push({ hex: h, text: String(i + 1) });
    });
    if (c.pickFor !== null) {
      const h = getStack(s, c.pickFor).hex;
      marks.set(hexIndex(h), "chosen");
      hexes.add(hexIndex(h));
      stacks.add(c.pickFor);
    }
    let area: Hex[] = [];
    const at = this.pointer ? this.pointAt(this.pointer).hex : null;
    if (at !== null && step !== null && this.castValidAt(at))
      marks.set(hexIndex(at), "act-hover");
    if (at !== null && step === "hex" && this.choiceAt(at) !== null)
      area = spellAreaHexes(c.entry.id, at);
    // A complete area cast keeps its footprint on the chosen hex.
    const first = c.targets[0];
    if (step === null && first !== undefined && "hex" in first)
      area = spellAreaHexes(c.entry.id, first.hex);
    // A line of 3 (Iron Wall): all of it, from its second hex on.
    if (at !== null && this.isLine(c) && step === "hex" && first !== undefined)
      if ("hex" in first && this.choiceAt(at) !== null) {
        const end = lineEnd(first.hex, at);
        if (end !== null) area = [first.hex, at, end];
      }
    if (area.length <= 1) area = [];
    // Stacks standing on lit hexes stay lit too.
    for (const st of s.stacks)
      if (isAlive(st) && lit.has(hexIndex(st.hex))) stacks.add(st.id);
    return {
      area,
      labels,
      focus: { hexes, stacks, ringed, dim: step !== null && !many },
    };
  }

  /** A chip's words: the condition and the wind it adds ("Lucky (3) +2"). */
  private optionLabel(c: Casting, o: CastOption): string {
    return o.targets
      .slice(c.targets.length)
      .map((t) => {
        if ("choice" in t) return t.choice.replace("-", "−");
        if ("condition" in t) {
          const x = getStack(this.state, t.stack).conditions.find(
            (y) => y.uid === t.condition,
          );
          return x
            ? `${sizedName(x)}${x.clock === null ? "" : ` (${x.clock})`}`
            : "?";
        }
        return "";
      })
      .filter((s) => s !== "")
      .join(" ");
  }

  /**
   * The cast strip (bead bzc.234): the spell, what to click, the chips of
   * a choice the field cannot show, Echo and Fuel, Back and Cancel.
   */
  private refreshCast(): void {
    const c = this.casting;
    if (!c) return;
    const id = c.entry.id;
    this.syncCastChoices(c);
    const steps = castSteps(id);
    const step = steps[c.targets.length] ?? null;
    c.options = castOptions(steps, c.targets, c.pickFor, (prefix) =>
      castChoices(this.state, c.entry, prefix),
    );
    const chips =
      step === "choice" || (step === "condition" && c.pickFor !== null);
    if (c.optionOn !== null && (!chips || c.optionOn >= c.options.length))
      c.optionOn = null;
    const full = this.pointedFull(c);
    const extras = full === null ? null : this.castExtras(c.entry, full);
    const side = activeStack(this.state)?.side;
    const sw = (kind: SwitchKind): StripSwitch | null =>
      side === undefined || !this.isHeroSpell(c.entry)
        ? null
        : {
            on: this.switches[kind].on,
            rule: switchRule(this.state, side, kind),
            off: c.off[kind],
            effect:
              extras === null
                ? switchPlan(this.state, side, kind, c.entry)
                : (switchChoice(this.switches[kind], extras[kind])?.effect ??
                  switchIdle(kind)),
          };
    renderCastStrip(
      this.castBox,
      {
        entry: c.entry,
        notice: c.notice,
        options: chips
          ? c.options.map((o) => ({
              label: this.optionLabel(c, o),
              why: o.noEffect === null ? null : `No effect: ${o.noEffect}`,
            }))
          : null,
        optionOn: c.optionOn,
        // A chip's forecast here; a field target's is in its tooltip.
        forecast:
          c.optionOn !== null && full !== null
            ? this.castForecast(c.entry, full)
            : null,
        echo: sw("echo"),
        fuel: sw("fuel"),
        canBack: c.targets.length > 0 || c.pickFor !== null,
      },
      {
        onOption: (i, touch) => this.castOption(i, touch),
        onOptionHover: (i) => {
          if (c.optionOn === i) return;
          c.optionOn = i;
          this.refreshCast();
        },
        onEcho: () => this.pressSwitch("echo", false),
        onFuel: () => this.pressSwitch("fuel", false),
        onBack: () => this.castBack(),
        onCancel: () => this.cancelCast(),
      },
    );
    this.castBox.classList.add("bm-cast-strip");
    this.updateOverlay();
    this.refreshButtons();
    this.renderPanel();
  }

  // ---------------------------------------------------------------- info

  private openInfo(id: StackId): void {
    this.infoFor = id;
    const stack = getStack(this.state, id);
    const info = stackInfo(this.state, stack);
    const box = this.info;
    box.replaceChildren();
    box.className = `bm-info bm-${info.side}`;
    box.dataset["tipCard"] = "";
    const head = el("div", "bm-info-head");
    const img = el("img", "bm-portrait");
    img.src = creaturePortraitUrl(stack.creature.id);
    img.alt = "";
    head.append(img);
    const title = el("div", "");
    title.append(
      el("div", "bm-info-title", `${info.title} ×${info.count}`),
      el(
        "div",
        "bm-dim",
        this.playerSides.has(info.side)
          ? "Your army"
          : info.side === "defender"
            ? "Enemy"
            : "Attacker",
      ),
    );
    head.append(title);
    box.append(head);
    const table = el("table", "bm-info-stats");
    for (const s of info.stats) {
      const tr = el("tr");
      tr.append(
        el("td", "", s.label),
        el("td", "bm-num", s.value),
        el("td", "bm-dim", s.note),
      );
      table.append(tr);
    }
    box.append(table);
    const section = (title: string): void => {
      box.append(el("div", "bm-info-section", title));
    };
    const TAG = {
      ability: null,
      drill: "Drill",
      birthright: "Trait",
      other: "Granted",
    } as const;
    if (info.abilities.length > 0) section("Abilities");
    for (const a of info.abilities) {
      const ab = el("div", "bm-info-ability");
      const head = el("div", "bm-info-ab-head");
      head.append(el("b", "", a.name));
      const tag = TAG[a.source];
      if (tag) head.append(el("span", `bm-tag bm-tag-${a.source}`, tag));
      ab.append(head);
      // When it may be used, in plain words, under the name.
      if (a.activated) ab.append(el("div", "bm-info-ab-use", a.activated));
      ab.append(
        rulesText(a.text, {
          tag: "div",
          className: "bm-info-ab-text",
          hover: true,
        }),
      );
      box.append(ab);
    }
    if (
      info.birthright &&
      !info.abilities.some((a) => a.source === "birthright")
    ) {
      const ab = el("div", "bm-info-ability");
      const head = el("div", "bm-info-ab-head");
      head.append(
        el("b", "", info.birthright.name),
        el("span", "bm-tag bm-tag-birthright", "Trait"),
      );
      ab.append(
        head,
        rulesText(info.birthright.text, {
          tag: "div",
          className: "bm-info-ab-text",
          hover: true,
        }),
      );
      box.append(ab);
    }
    if (info.drills.length > 0)
      box.append(
        el("div", "bm-dim", `Drilled at the ${info.drills.join(", the ")}.`),
      );
    if (info.pages.length > 0) {
      section(`Pages (Power ${info.castPower ?? 0}, once each per battle)`);
      for (const pg of info.pages) {
        const row = el("div", `bm-info-page${pg.spent ? " bm-spent" : ""}`);
        row.append(
          iconElement("spell", pg.id, { className: "bm-info-page-icon" }),
          el("b", "", pg.name),
          rulesText(` ${pg.text}`, { hover: true }),
        );
        if (pg.spent) row.append(el("span", "bm-tag", "spent"));
        box.append(row);
      }
    }
    if (info.statuses.length > 0) section("Conditions and state");
    for (const st of info.statuses)
      box.append(
        rulesText(st, { tag: "div", className: "bm-info-status", hover: true }),
      );
    box.append(el("div", "bm-dim bm-info-close", "Click or Esc to close"));
    box.hidden = false;
  }

  private closeInfo(): void {
    this.infoFor = null;
    this.info.hidden = true;
  }

  // -------------------------------------------------------------- result

  /**
   * The window after the battle (result.ts, result-window.ts): the game's
   * own when the host shows it, else what the battle alone knows.
   */
  private async showResult(
    engine: EngineBattleResult,
    result: GameBattleResult,
  ): Promise<void> {
    const side: BattleSide =
      this.playerSides.has("defender") && !this.playerSides.has("attacker")
        ? "defender"
        : "attacker";
    const enemy: BattleSide = side === "attacker" ? "defender" : "attacker";
    const own = fightValueLeft(this.state, side);
    const theirs = fightValueLeft(this.state, enemy);
    // A last stack that falls in the last round is no matter of time.
    const time: TimeUp | null =
      engine.reason === "roundLimit" && own > 0 && theirs > 0
        ? { own, enemy: theirs }
        : null;
    if (this.options.onResult !== undefined) {
      await this.options.onResult(result, time);
      return;
    }
    playSound(
      result.winner === side ? victoryCue(this.setup[side].faction) : "defeat",
    );
    await showResult(resultModel({ setup: this.setup, result, side, time }));
  }
}
