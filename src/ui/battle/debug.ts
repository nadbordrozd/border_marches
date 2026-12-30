/**
 * The standalone battle view: `?view=battle&seed=N` fights a sample battle,
 * a Lost World army against a seeded mix of neutral stacks, on the seed's
 * terrain. Extra parameters set up hand-built states for screenshots:
 *
 *   steps=N        start after N AI actions (both sides), at the player's turn,
 *                  without the opening animation (steps=0: the opening state)
 *   hover=d0       point at stack d0 (or hover=col,row, or hover=melee|shoot:
 *                  the first enemy the active stack can attack); dir=W|NW|NE|E|SE|SW
 *                  nudges the pointer to that side of the hex (attack side)
 *   info=d1        open the info panel of stack d1
 *   grammar=1      decorate the start with conditions, a link, ground and a
 *                  scheduled event (battle grammar UI check, RULES_V2 1)
 *   magic=1        the hero brings a spellbook (pages of every school,
 *                  scrolls, 60 mana) and Shamans cast Mend and Thunderclap;
 *                  magic=humans (any faction) that faction's own eight
 *                  spells instead (MAGIC_V3.md), magic=shared every
 *                  shared spell
 *   power=N        that hero's Power (3), before the school ranks add theirs
 *   hurt=a0:60,a1:999   those stacks start with that much damage taken (a
 *                  fallen one leaves its remains)
 *   at=a1:7-5,d0:8-5   those stacks stand on these hexes (col-row)
 *   cond=a1:armoured:40:2   conditions on stacks: kind, then size, then
 *                  clock (both optional)
 *   book=1         open the spellbook once the field is on screen
 *   items=1        the hero wears every item-act artifact (Cider Flask, The
 *                  Bellhop's Cap, A Pinch of Sand, the Conch)
 *   auto=1         auto-resolve: AI on both sides, straight to the result
 *   speed=1|2|4    animation speed
 *   terrain=jungle battle ground
 *   scenario=realm|horde|restless  a hand-built v0.2 faction battle with a
 *                  hero's Command and item act (scenarios.ts);
 *                  scenario=touch|last-blow with steps=0&active=a0 is the
 *                  tablet check's (tests/ui/tablet-check.mjs)
 *                  scenario=joined shows every creature that can join a
 *                  battle and every ground kind; terrain= sets its ground
 *   active=a2      hand the turn to that stack
 *   do=steps       a screenshot script, e.g. do=key:1;hover:d0 (runScript)
 *   armies=humans,undead   a faction battle with heroes (debug-armies.ts);
 *                  lean=magic gives both heroes the magic classes;
 *                  vanguard=1|2|3 opens with the deployment phase
 *   naval=deck|open-water|pier-deck|pier-water|beach   a naval sample
 *                  battle on that layout (debug-naval.ts, NAVAL.md 3.2);
 *                  with armies=a,b those heroes lead it, terrain= sets a
 *                  pier's land half
 *   town=realm|restless|horde|candy|deepforge|lost-world|hold   fight at that
 *                  town family's town (its wall and landmark, bead bzc.228);
 *                  fort=0..3 its fort level (0-1 camp, 2-3 fort; default 3);
 *                  fort 1+ is a siege (walls, gate; 2+ moat; 3 towers,
 *                  towers=N their dwellings, default 3; bead bzc.256)
 *   round=N        the battle is in round N (13: the round limit's warning)
 *   walls=gate:0,wall-1:1   a siege's pieces at those HP (0: rubble)
 */

import { GROUND_TERRAINS } from "../../assets/manifest.ts";
import { battleGround } from "../../render/battle/assets.ts";
import {
  applyAction,
  chooseAiAction,
  createBattle,
  engineSetupFromGame,
  getStack,
  hasConditionKind,
  legalActions,
  registerConditionKind,
  registerEffect,
  registerGroundKind,
} from "../../core/battle/index.ts";
import { Draft, Resolver } from "../../core/battle/resolve.ts";
import type {
  BattleSetup as EngineBattleSetup,
  BattleState,
  Hex,
  MagicSetup,
} from "../../core/battle/index.ts";
import { casterOf, registerCreatureCaster } from "../../core/battle/index.ts";
import {
  factionSpells,
  poolBattleSpells,
  registerSpells,
} from "../../core/magic/index.ts";
import { ITEM_ACT_IDS } from "../../core/battle/hero-effects.ts";

const CREATURE_STUB = {
  id: "",
  tier: 1,
  hp: 1,
  attack: 0,
  defense: 0,
  damage: 1,
  speed: 1,
  abilities: [],
};
import type {
  BattleSetup as GameBattleSetup,
  BattleStack as GameBattleStack,
  BattleTown,
} from "../../core/game/battle.ts";
import type { FactionId } from "../../data/types.ts";
import type { Terrain } from "../../core/map/types.ts";
import { createRng } from "../../core/rng.ts";
import { CREATURES } from "../../data/creatures.ts";
import type { NeutralCreatureId } from "../../data/types.ts";
import type { Route } from "../../router.ts";
import {
  HEX_SIZE,
  STAGE_W,
  hexToStage,
  stageToView,
} from "../../render/battle/geometry.ts";
import { factionBattleSetup } from "./debug-armies.ts";
import { navalSampleBattle } from "./debug-naval.ts";
import { runBattleScreen } from "./screen.ts";
import "../game.css";
import { installTooltips } from "../tooltip.ts";
import { installMagicWheel } from "../magic-wheel.ts";
import { decorateScenario, giveTurn, scenarioSetup } from "./scenarios.ts";
import type { Speed } from "./animate.ts";

const NEUTRALS: readonly NeutralCreatureId[] = [
  "goblin",
  "skeleton",
  "bomb-chucker",
  "wolf-rider",
  "orc-brute",
  "troll",
  "ogre",
  "orc-warboss",
];

/** `town=` names (the town families) to the faction they stand for. */
const DEBUG_TOWNS: Readonly<Record<string, FactionId>> = {
  realm: "humans",
  humans: "humans",
  restless: "undead",
  undead: "undead",
  horde: "goblins",
  goblins: "goblins",
  candy: "candy",
  deepforge: "dwarves",
  dwarves: "dwarves",
  "lost-world": "lost-world",
  hold: "neutral",
  neutral: "neutral",
};

/**
 * The town of `?town=<family>&fort=<level>` (bead bzc.228), or null: the
 * battle is then fought in the field. The fort level defaults to 3.
 */
export function debugTown(
  name: string | null,
  fort: string | null,
): BattleTown | null {
  if (name === null) return null;
  const faction = DEBUG_TOWNS[name.toLowerCase()];
  if (faction === undefined) return null;
  const level = Number(fort ?? "3");
  return {
    faction,
    fortLevel: Number.isInteger(level) ? Math.min(3, Math.max(0, level)) : 3,
    isHold: faction === "neutral",
  };
}

/**
 * The siege a debug town is fought at (bead bzc.256, SIEGE.md): its fort
 * level's walls (none at 0), the towers at fort 3 with `towers=N`
 * dwellings' Harm (20 + 10 x N, default 3).
 */
export function debugSiege(
  town: BattleTown,
  towers: string | null,
): { siege?: NonNullable<GameBattleSetup["siege"]> } {
  if (town.fortLevel <= 0) return {};
  const n = Number(towers ?? "3");
  const dwellings = Number.isInteger(n) ? Math.max(0, Math.min(7, n)) : 3;
  return {
    siege: {
      fortLevel: town.fortLevel,
      towerHarm: town.fortLevel >= 3 ? 20 + 10 * dwellings : null,
    },
  };
}

/** Damage already taken by some stacks (`hurt=a0:60,a1:999`). */
export function debugHurt(state: BattleState, spec: string): BattleState {
  const d = new Draft(state);
  const fx = new Resolver(d, () => false);
  d.beginStep();
  for (const part of spec.split(",")) {
    const [id = "", n = ""] = part.split(":");
    if (Number(n) > 0 && state.stacks.some((s) => s.id === id))
      d.within(null, "debug", () => void fx.harm(id, Number(n)));
  }
  return d.toState();
}

/** Stacks put on other hexes (`at=a1:7-5,d0:8-5`). */
export function debugPlaces(state: BattleState, spec: string): BattleState {
  const to = new Map<string, { col: number; row: number }>();
  for (const part of spec.split(",")) {
    const m = /^(\w+):(\d+)-(\d+)$/.exec(part);
    if (m) to.set(m[1] as string, { col: Number(m[2]), row: Number(m[3]) });
  }
  return {
    ...state,
    stacks: state.stacks.map((s) => ({ ...s, hex: to.get(s.id) ?? s.hex })),
  };
}

/** Conditions put on stacks (`cond=a1:armoured:40:2,d0:dazed`). */
export function debugConditions(state: BattleState, spec: string): BattleState {
  const d = new Draft(state);
  const fx = new Resolver(d, () => false);
  d.beginStep();
  for (const part of spec.split(",")) {
    const [id = "", kind = "", size, clock] = part.split(":");
    if (hasConditionKind(kind) && state.stacks.some((s) => s.id === id))
      d.within(
        null,
        "debug",
        () =>
          void fx.addCondition(id, {
            kind,
            ...(size ? { size: Number(size) } : {}),
            ...(clock ? { clock: Number(clock) } : {}),
          }),
      );
  }
  return d.toState();
}

/**
 * A siege's wall pieces set by hand (`walls=gate:0,wall-1:1`, bead
 * bzc.256): each named piece at that HP (0: down, rubble), for
 * screenshots of a breach without playing the rounds that make it.
 */
export function debugWalls(state: BattleState, spec: string): BattleState {
  const siege = state.siege;
  if (siege === undefined) return state;
  const hp = new Map<string, number>();
  for (const part of spec.split(",")) {
    const [id = "", n = ""] = part.split(":");
    const v = Number(n);
    if (Number.isInteger(v)) hp.set(id, v);
  }
  const pieces = siege.pieces.map((piece) => {
    const v = hp.get(piece.id);
    return v === undefined
      ? piece
      : { ...piece, hp: Math.max(0, Math.min(piece.maxHp, v)) };
  });
  const aimUp = pieces.some((x) => x.id === siege.aim && x.hp > 0);
  return {
    ...state,
    siege: { ...siege, pieces, aim: aimUp ? siege.aim : null },
  };
}

/** A debug battle moved into the defender's town (a garrison's fight). */
function townBattle(setup: GameBattleSetup): GameBattleSetup["battle"] {
  return setup.defender.hero === null
    ? { ...setup.battle, kind: "town", objectId: "debug-town" }
    : { ...setup.battle, kind: "hero", townId: "debug-town" };
}

/** The sample battle for a seed. */
export function sampleBattle(seed: number, terrain?: Terrain): GameBattleSetup {
  const rng = createRng(seed);
  const ground =
    terrain ?? (GROUND_TERRAINS[seed % GROUND_TERRAINS.length] as Terrain);
  const pool = [...NEUTRALS];
  const defenders: GameBattleStack[] = [];
  const n = rng.int(3, 4);
  for (let i = 0; i < n; i++) {
    const id = pool.splice(
      rng.int(0, pool.length - 1),
      1,
    )[0] as NeutralCreatureId;
    const budget = rng.int(700, 1500);
    defenders.push({
      creature: id,
      count: Math.max(1, Math.round(budget / CREATURES[id].fightValue)),
    });
  }
  return {
    seed,
    terrain: ground,
    attacker: {
      owner: 0,
      // A Lost World army, led by a Chieftain (his figure stands top left).
      hero: { id: "debug-hero", attack: 2, defense: 1, heroClass: "chieftain" },
      stacks: [
        { creature: "caveman", count: 24 },
        { creature: "spitter", count: 10 },
        { creature: "raptor", count: 7 },
        { creature: "shaman", count: 3 },
        { creature: "triceratops", count: 2 },
      ],
      defenseBonus: 0,
    },
    defender: { owner: null, hero: null, stacks: defenders, defenseBonus: 0 },
    battle: {
      kind: "monster",
      objectId: "debug-monster",
      heroId: "debug-hero",
    },
  };
}

const DIRS: Readonly<Record<string, readonly [number, number]>> = {
  E: [1, 0],
  W: [-1, 0],
  NE: [0.5, -0.87],
  NW: [-0.5, -0.87],
  SE: [0.5, 0.87],
  SW: [-0.5, 0.87],
};

function hoverHex(state: BattleState, spec: string): Hex | null {
  if (spec === "melee" || spec === "shoot") {
    const type = spec === "melee" ? "attack" : "shoot";
    const a = legalActions(state).find((x) => x.type === type);
    return a && "targetId" in a ? getStack(state, a.targetId).hex : null;
  }
  const m = /^(\d+),(\d+)$/.exec(spec);
  if (m) return { col: Number(m[1]), row: Number(m[2]) };
  try {
    return getStack(state, spec).hex;
  } catch {
    return null;
  }
}

function pointAt(
  canvas: HTMLCanvasElement,
  h: Hex,
  dir: string | null,
): {
  clientX: number;
  clientY: number;
} {
  const c = hexToStage(h);
  const d = dir ? DIRS[dir] : undefined;
  const sx = c.x + (d ? d[0] * HEX_SIZE * 0.6 : 0);
  const sy = c.y + (d ? d[1] * HEX_SIZE * 0.6 : 0);
  const rect = canvas.getBoundingClientRect();
  // The screen's stage view (layout() in screen.ts): zoom and stage origin.
  const view = canvas.dataset;
  const v = stageToView(
    { x: sx, y: sy },
    {
      zoom: Number(view.zoom ?? rect.width / STAGE_W),
      x: Number(view.x ?? 0),
      y: Number(view.y ?? 0),
    },
  );
  return { clientX: rect.left + v.x, clientY: rect.top + v.y };
}

/** The debug hero's book (magic=1): a few pages of each school. */
const DEBUG_BOOK: MagicSetup = {
  power: 3,
  mana: 60,
  schoolRanks: { bloom: 2, accord: 1, clock: 1, hush: 2, storm: 3 },
  pages: [
    "regrow",
    "nettle",
    "orchard-day",
    "scapegoat",
    "sign-here",
    "soft-words",
    "late-bell",
    "wind",
    "encore",
    "lullaby",
    "pass-on",
    "deadline",
    "jolt",
    "broadside",
    "cold-snap",
    "the-sky-falls",
  ],
  scrolls: ["set-off", "set-off", "change-places"],
};

const CAVE_SHAMAN = { ...CREATURE_STUB, id: "shaman" };

/** Demo-only content kinds for the grammar view (real content comes later). */
function registerDemoContent(): void {
  if (hasConditionKind("demo-guard")) return;
  registerConditionKind({
    id: "demo-guard",
    name: "Guarded",
    school: "accord",
    polarity: "boon",
    link: "redirect",
    defaultClock: 3,
    text: () => "Damage to this stack is carried to the far end as Harm.",
  });
  registerGroundKind({
    id: "demo-embers",
    name: "Embers",
    class: "hazard",
    school: "storm",
    defaultClock: 2,
    text: (f) => `Harm ${f.size} on entry and at turn start.`,
    onEnter: (fx, id, f) => void fx.harm(id, f.size),
    onTurnStart: (fx, id, f) => void fx.harm(id, f.size),
  });
  registerEffect("demo-shell", () => {});
}

/** Conditions, a link, ground and an event on a fresh battle (UI check). */
function decorate(state: BattleState): BattleState {
  registerDemoContent();
  const d = new Draft(state);
  const fx = new Resolver(d, () => false);
  d.beginStep();
  d.within(null, "debug", () => {
    const ids = state.stacks.map((s) => s.id);
    const has = (id: string): boolean => ids.includes(id);
    if (has("a0"))
      fx.addCondition("a0", { kind: "burning", size: 4, clock: 3 });
    if (has("a1")) fx.delay("a1", 2);
    if (has("a2")) {
      fx.addCondition("a2", { kind: "lucky" });
      fx.addCondition("a2", { kind: "heartened" });
    }
    if (has("a4") && has("a0"))
      fx.link("a4", "a0", { kind: "demo-guard", clock: 3 });
    if (has("d0")) {
      fx.addCondition("d0", {
        kind: "frozen",
        clock: 2,
        gate: { measure: "hp", max: 2000 },
      });
      fx.addCondition("d0", { kind: "jinxed", size: 25, clock: 3 });
    }
    if (has("d1")) {
      fx.addCondition("d1", { kind: "venomed", size: 3, clock: 2 });
      // Four conditions: three badges and a "+1" (UI2-04).
      fx.addCondition("d1", { kind: "shaken", clock: 2 });
      fx.addCondition("d1", { kind: "burning", size: 2, clock: 2 });
      fx.addCondition("d1", { kind: "lucky" });
    }
    fx.addGround({ hex: { col: 6, row: 5 }, kind: "demo-embers", size: 5 });
    fx.addGround({ hex: { col: 7, row: 4 }, kind: "demo-embers", size: 5 });
    fx.addGround({ hex: { col: 5, row: 8 }, kind: "corpse" });
    fx.schedule({
      round: 2,
      phase: "start",
      effect: { id: "demo-shell" },
      side: "attacker",
    });
  });
  return d.toState();
}

/**
 * A screenshot script (`do=`): steps separated by ";", each one of
 * key:<key>, hover:<at>, click:<at>, rclick:<at>, bar:<action key> (point
 * at a bar button for its tooltip), cast:<spell id> (open the book and pick
 * that page) or wait:<ms>. <at> is a stack id or
 * "col.row", optionally "@W" (a side of the hex, as `dir`).
 */
async function runScript(
  container: HTMLElement,
  canvas: HTMLCanvasElement,
  state: BattleState,
  script: string,
): Promise<void> {
  const pause = (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms));
  for (const step of script.split(";")) {
    const i = step.indexOf(":");
    const verb = i < 0 ? step : step.slice(0, i);
    const arg = i < 0 ? "" : step.slice(i + 1);
    const [where = "", dir = null] = arg.split("@");
    const h = hoverHex(state, where.replace(".", ","));
    const at = h ? pointAt(canvas, h, dir) : null;
    switch (verb) {
      case "key":
        window.dispatchEvent(new KeyboardEvent("keydown", { key: arg }));
        break;
      case "hover":
        if (at)
          canvas.dispatchEvent(
            new PointerEvent("pointermove", { bubbles: true, ...at }),
          );
        break;
      case "click":
        if (at) {
          canvas.dispatchEvent(
            new PointerEvent("pointermove", { bubbles: true, ...at }),
          );
          canvas.dispatchEvent(
            new MouseEvent("click", { bubbles: true, ...at }),
          );
        }
        break;
      case "rclick":
        if (at)
          canvas.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              ...at,
            }),
          );
        break;
      case "bar": {
        const b = container.querySelector(
          `.bm-act[data-key="${CSS.escape(arg)}"]`,
        );
        b?.parentElement?.dispatchEvent(new PointerEvent("pointerenter"));
        break;
      }
      case "cast": {
        // Open the book and pick the page (bead bzc.47 screenshots).
        if (!container.querySelector(".bm-book:not([hidden])"))
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "b" }));
        await pause(120);
        container
          .querySelector<HTMLButtonElement>(
            `.bm-spell[data-spell="${CSS.escape(arg)}"]`,
          )
          ?.click();
        break;
      }
      case "wait":
        await pause(Number(arg) || 200);
        break;
    }
    await pause(120);
  }
}

export function startBattleDebug(route: Route): void {
  installTooltips();
  installMagicWheel();
  const container = document.getElementById("ui") ?? document.body;
  const p = route.params;
  const seed = route.seed ?? 1;
  const terrainParam = p.get("terrain");
  const terrain = (GROUND_TERRAINS as readonly string[]).includes(
    terrainParam ?? "",
  )
    ? (terrainParam as Terrain)
    : undefined;
  const scenario = p.get("scenario");
  const sc = scenario === null ? null : scenarioSetup(scenario, seed);
  const navalName = p.get("naval");
  // With armies=a,b the naval sample is led by those heroes (bead bzc.229);
  // terrain= is a pier's land half.
  const naval =
    navalName === null
      ? null
      : navalSampleBattle(
          navalName,
          seed,
          factionBattleSetup(p, seed, "water"),
          terrain === undefined ? undefined : battleGround(terrain),
        );
  const base =
    (sc !== null && terrain !== undefined
      ? { ...sc.game, terrain }
      : sc?.game) ??
    naval ??
    factionBattleSetup(
      p,
      seed,
      terrain ?? (GROUND_TERRAINS[seed % GROUND_TERRAINS.length] as Terrain),
    ) ??
    sampleBattle(seed, terrain);
  const town = debugTown(p.get("town"), p.get("fort"));
  const setup: GameBattleSetup =
    town === null
      ? base
      : {
          ...base,
          town,
          battle: townBattle(base),
          ...debugSiege(town, p.get("towers")),
        };
  if (p.has("armies") || naval !== null) registerSpells();
  const own = (
    p.get("magic") === "shared"
      ? poolBattleSpells()
      : factionSpells(p.get("magic") ?? "")
  ).map((s) => s.id);
  const magic = p.get("magic") === "1" || own.length > 0 || sc !== null;
  if (magic) {
    registerSpells();
    if (!casterOf({ ...CAVE_SHAMAN }))
      registerCreatureCaster("shaman", {
        pages: ["mend", "thunderclap"],
        castPower: 1,
        castDivisor: 2,
        castCap: 8,
      });
  }
  const power = Number(p.get("power") ?? DEBUG_BOOK.power);
  const book: MagicSetup = {
    ...DEBUG_BOOK,
    power: Number.isInteger(power) && power >= 0 ? power : DEBUG_BOOK.power,
    ...(own.length > 0 ? { pages: own, scrolls: [] } : {}),
  };
  const items = p.get("items") === "1";
  if (items) registerSpells();
  const withItems = (base: EngineBattleSetup): EngineBattleSetup =>
    items && base.attacker.hero !== null
      ? {
          ...base,
          attacker: {
            ...base.attacker,
            hero: { ...base.attacker.hero, itemActs: ITEM_ACT_IDS },
          },
        }
      : base;
  const engineSetup = (): EngineBattleSetup => {
    const base = withItems(sc?.engine ?? engineSetupFromGame(setup));
    return magic
      ? { ...base, attacker: { ...base.attacker, magic: book } }
      : base;
  };
  let state: BattleState | undefined =
    magic || items ? createBattle(engineSetup()).state : undefined;
  const steps = Number(p.get("steps") ?? "0");
  if (p.has("steps")) {
    let s = createBattle(engineSetup()).state;
    for (let i = 0; i < steps && s.winner === null; i++) {
      s = applyAction(s, chooseAiAction(s)).state;
    }
    // Then on to the player's next turn, so the screen opens waiting for input.
    while (s.winner === null && s.activeStackId?.startsWith("d")) {
      s = applyAction(s, chooseAiAction(s)).state;
    }
    state = s;
  }
  if (p.get("grammar") === "1") {
    state = decorate(state ?? createBattle(engineSetup()).state);
  }
  if (scenario !== null && sc !== null) {
    state = decorateScenario(
      scenario,
      state ?? createBattle(engineSetup()).state,
    );
  }
  const round = Number(p.get("round") ?? "0");
  if (Number.isInteger(round) && round > 0)
    state = { ...(state ?? createBattle(engineSetup()).state), round };
  const walls = p.get("walls");
  if (walls !== null)
    state = debugWalls(state ?? createBattle(engineSetup()).state, walls);
  const places = p.get("at");
  if (places !== null)
    state = debugPlaces(state ?? createBattle(engineSetup()).state, places);
  const conds = p.get("cond");
  if (conds !== null)
    state = debugConditions(state ?? createBattle(engineSetup()).state, conds);
  const hurt = p.get("hurt");
  if (hurt !== null)
    state = debugHurt(state ?? createBattle(engineSetup()).state, hurt);
  const activeParam = p.get("active");
  if (activeParam !== null) {
    try {
      state = giveTurn(state ?? createBattle(engineSetup()).state, activeParam);
    } catch {
      // Unknown stack id: leave the turn order alone.
    }
  }
  if (p.has("strip")) {
    const start = state ?? createBattle(engineSetup()).state;
    void import("./fx-strip.ts").then((m) =>
      m.startFxStrip(container, setup, start, p),
    );
    return;
  }
  const speed = Number(p.get("speed") ?? "1");
  const hover = p.get("hover");
  const info = p.get("info");
  const run = (): void => {
    void runBattleScreen(container, setup, {
      autoResolve: p.get("auto") === "1",
      speed: ([1, 2, 4].includes(speed) ? speed : 1) as Speed,
      ...(state ? { startState: state } : {}),
      onReady: () => {
        // Scripted pointer for screenshots, once the opening has played.
        setTimeout(() => {
          const canvas = container.querySelector("canvas");
          if (!canvas) return;
          const cur = state ?? createBattle(engineSetup()).state;
          if (hover) {
            const h = hoverHex(cur, hover);
            if (h) {
              canvas.dispatchEvent(
                new PointerEvent("pointermove", {
                  bubbles: true,
                  ...pointAt(canvas, h, p.get("dir")),
                }),
              );
            }
          }
          if (p.get("book") === "1")
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "b" }));
          if (info) {
            const h = hoverHex(cur, info);
            if (h) {
              canvas.dispatchEvent(
                new MouseEvent("contextmenu", {
                  bubbles: true,
                  cancelable: true,
                  ...pointAt(canvas, h, null),
                }),
              );
            }
          }
          const script = p.get("do");
          if (script) void runScript(container, canvas, cur, script);
        }, 700);
      },
    }).then(({ result, engine }) => {
      const out = document.createElement("pre");
      out.className = "bm-debug-result";
      out.style.cssText =
        "position:fixed;inset:0;margin:0;padding:24px;color:#f0e6c8;background:#1b1712;font:13px monospace;pointer-events:auto";
      out.textContent = `Battle over (seed ${seed}). Reload to fight again.\n\n${JSON.stringify({ result, engine }, null, 2)}`;
      container.append(out);
    });
  };
  run();
}
