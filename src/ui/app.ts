/**
 * The game route: main menu with the new-game setup in two columns (left
 * the maps; right the row of players, who holds which colour and faction,
 * bead bzc.292, over the chosen map's poster or the random map's size,
 * players and water; the computer players' difficulty and the seed folded
 * under Options) and Continue when a save exists, then the adventure screen
 * until the game ends or the player quits back to the menu. The menu also opens the gallery (src/ui/gallery.ts; `?gallery=<tab>`
 * opens it at once).
 */
import { newGame, resolveFactions } from "../core/game/index.ts";
import {
  applyDifficulty,
  DIFFICULTIES,
  DIFFICULTY_INFO,
  isDifficulty,
  type Difficulty,
} from "../core/ai/difficulty.ts";
import type { GameState, SeatSetup } from "../core/game/index.ts";
import { humanPlayer } from "../core/game/players.ts";
import { findFaction, playableFactions } from "../data/factions.ts";
import { MAX_PLAYERS, MIN_PLAYERS, playerColour } from "../data/players.ts";
import { heroArt } from "../assets/unit-art.ts";
import type { FactionId } from "../data/types.ts";
import {
  MAP_SIZES,
  WATER_MODES,
  waterModeFor,
  waterModesFor,
} from "../core/map/generate.ts";
import type { MapSize, PlayerCount, WaterMode } from "../core/map/generate.ts";
import {
  NAMED_MAPS,
  buildNamedMap,
  findNamedMap,
  type NamedMapDef,
} from "../core/map/named.ts";
import { FilesFailedError } from "../render/map/asset-files.ts";
import {
  ALWAYS_NEEDED,
  COMMONEST_GROUNDS,
  filesForGround,
  filesForMap,
} from "../render/map/packs.ts";
import { button, el, img, kbd } from "./dom.ts";
import { playGame } from "./game.ts";
import { fetchMapFilesAhead, loadGameMapAssets } from "./hero-sprite.ts";
import { openLoadingScreen, painted } from "./loading-screen.ts";
import type { LoadingScreen } from "./loading-screen.ts";
import { installMagicWheel, magicWheelButton } from "./magic-wheel.ts";
import type { PosterStarts } from "./named-setup.ts";
import { randomMap } from "./random-map.ts";
import type { RandomMapChoice, RandomMapPicture } from "./random-map.ts";
import { browserStorage, readSave, saveGame } from "./save.ts";
import type { SaveStorage } from "./save.ts";
import { createSeatRow, factionShowcase } from "./seat-row.ts";
import {
  applyLocks,
  defaultSeating,
  locksFromAddress,
  readSeats,
  resizeSeating,
  seatingFromAddress,
  seatSetups,
  writeSeats,
  type SeatFaction,
  type Seating,
  type SeatLocks,
} from "./seats.ts";
import { installUiSounds, soundControl } from "./sound-control.ts";
import { installTooltips, setTip } from "./tooltip.ts";
import { touchDevice } from "./touch.ts";
import MAP_STARTS from "../assets/posters/starts.json";
import "./game.css";
// The town screen and its dialogs (bead bzc.275), over game.css's dialogs.
import "./town.css";
import "./town-panorama.css";

/**
 * Every map size's name and the players a random map of it takes (bead
 * bzc.147: the Heroes sizes; at most MAX_PLAYERS, which is four). SM is
 * the 48x48 map of The Keepers' Toll, not offered for a random map.
 */
export const MAP_SIZE_INFO: Readonly<
  Record<MapSize, { label: string; players: readonly [number, number] }>
> = {
  S: { label: "Small 36x36", players: [2, 3] },
  SM: { label: "Small+ 48x48", players: [2, 4] },
  M: { label: "Medium 72x72", players: [2, 4] },
  L: { label: "Large 108x108", players: [2, 4] },
  XL: { label: "Extra Large 144x144", players: [2, 4] },
};

/**
 * The sizes the setup screen offers for a random map, smallest first.
 * Extra Large (144x144) is generated (?size=XL in the address) but not
 * offered yet (bead bzc.147, docs/design/MAP_COMPOSITION.md section 9): its
 * save starts at about 2.4 million characters, at the edge of what some
 * browsers keep in localStorage, and a new game takes twice Large's time.
 */
export const SETUP_SIZES: readonly MapSize[] = ["S", "M", "L"];

/** The setup screen's size when the address names none. */
export const DEFAULT_SETUP_SIZE: MapSize = "M";

/** The controls line beside New game on a tablet, which has no keys. */
export const SETUP_TOUCH_HINT =
  "Tap a cell to plan a path, tap it again to walk. Long-press anything for its card.";

/**
 * The setup screen's Water (docs/design/NAVAL.md 8.1, bead bzc.155), after
 * Heroes III's water content. Inland Sea and Islands need Medium or larger.
 */
export const WATER_INFO: Readonly<
  Record<WaterMode, { label: string; blurb: string }>
> = {
  none: {
    label: "None",
    blurb: "Dry land: lakes and coasts are scenery, as on every map before.",
  },
  coast: {
    label: "Coast",
    blurb:
      "A sea along one or two map edges with its own sites and guards; every zone is still reached on foot.",
  },
  inland: {
    label: "Inland Sea",
    blurb:
      "The lands ring a sea in the middle; every start town has a dock, and the Warlord's Hold is an island in it.",
  },
  islands: {
    label: "Islands",
    blurb:
      "Every zone an island: each start begins with its Shipyard built and a boat at the dock.",
  },
};

/**
 * The Water a new random map has unless the player picks another: None,
 * so a default game is the map it always was (a call of bead bzc.155;
 * NAVAL 8.1 names Coast, which changes every map, so the sea is asked
 * for, not given). The last choice is remembered in the browser.
 */
export const DEFAULT_SETUP_WATER: WaterMode = "none";

/** The browser key of the remembered Water choice. */
export const WATER_SETTING_KEY = "border-marches.water";

/** The remembered Water choice (the default when none or unreadable). */
export function readWaterSetting(storage: SaveStorage | null): WaterMode {
  try {
    const v = storage?.getItem(WATER_SETTING_KEY);
    return WATER_MODES.find((m) => m === v) ?? DEFAULT_SETUP_WATER;
  } catch {
    return DEFAULT_SETUP_WATER;
  }
}

/** Remember the Water choice (nothing when storage is unavailable). */
export function writeWaterSetting(
  storage: SaveStorage | null,
  water: WaterMode,
): void {
  try {
    storage?.setItem(WATER_SETTING_KEY, water);
  } catch {
    // Private windows and full storage: the choice is not kept.
  }
}

/** The Water a random map of this size really gets for a choice. */
export function waterFor(size: MapSize, water: WaterMode): WaterMode {
  return waterModeFor(size, water);
}

/** Players a random map of this size takes: `players` within its range. */
export function playersFor(size: MapSize, players: number): PlayerCount {
  const [least, most] = MAP_SIZE_INFO[size].players;
  return Math.min(
    MAX_PLAYERS,
    most,
    Math.max(MIN_PLAYERS, least, Math.round(players) || least),
  ) as PlayerCount;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}

export interface GameSetup {
  seed: number;
  size: MapSize;
  /** Two to four. */
  players: number;
  /** The human's faction, or Random, drawn from the seed. */
  faction: SeatFaction;
  /** The human's seat: its colour and its start on the map (default 0). */
  seat?: number;
  /**
   * Every seat's faction, the human's included (then `faction` is not
   * read); without it the computers take the map's own factions, or those
   * after the human's in turn.
   */
  factions?: readonly SeatFaction[];
  /**
   * A named map's id (src/data/named-maps.ts): the map, its size and its
   * player count come from it, and size and players are ignored; the seed
   * draws the new game's guards and chance.
   */
  map?: string;
  /**
   * Water (bead bzc.155; default None): None, Coast, Inland Sea or Islands.
   * A size too small for the choice makes Coast.
   */
  water?: WaterMode;
  /**
   * The computer players' difficulty (bead bzc.23; default normal): kept
   * in the state; Hard also gives them a small head start.
   */
  difficulty?: Difficulty;
}

/** The seats of a new game: a named map's own number, and its locks. */
export function setupSeating(setup: GameSetup): Seating {
  const named = setup.map === undefined ? undefined : findNamedMap(setup.map);
  const own = named?.factions ?? setup.players;
  const count = typeof own === "number" ? own : own.length;
  const seat = setup.seat ?? 0;
  const seating =
    setup.factions === undefined
      ? defaultSeating(own, seat, setup.faction)
      : resizeSeating({ human: seat, factions: setup.factions }, count);
  return applyLocks(seating, named?.locks ?? []);
}

/**
 * The players of a new game, by seat: the human in its own, a computer
 * player in every other. On a demo map (bead bzc.289) the human is alone.
 */
export function playerSetups(setup: GameSetup): SeatSetup[] {
  const named = setup.map === undefined ? undefined : findNamedMap(setup.map);
  if (named?.demo !== undefined)
    return [{ kind: "human", faction: setup.faction }];
  return seatSetups(setupSeating(setup));
}

/**
 * Generates a map with one start per player (every start active, so each
 * has its town and hero; bead bzc.3) and the initial state for a new game.
 * A named map is built from its seed and edits instead (bead bzc.18).
 */
export function createGame(setup: GameSetup): GameState {
  return applyDifficulty(createMapGame(setup), setup.difficulty ?? "normal");
}

function createMapGame(setup: GameSetup): GameState {
  if (setup.map !== undefined) {
    const def = findNamedMap(setup.map);
    if (def === undefined) throw new Error(`no map called ${setup.map}`);
    // The setup's seed draws this game's guards (bead bzc.184), battles
    // and taverns; the map itself is the definition's.
    return newGame(buildNamedMap(def), {
      seed: setup.seed,
      players: playerSetups(setup),
    });
  }
  const players = playersFor(setup.size, setup.players);
  const water = waterFor(setup.size, setup.water ?? DEFAULT_SETUP_WATER);
  const map = randomMap({ seed: setup.seed, size: setup.size, players, water });
  return newGame(map, { players: playerSetups(setup) });
}

/**
 * The setup rows that only a random map uses: a named map brings its own
 * size, players and seed, so those rows hide when one is chosen.
 */
export function randomMapRows(mapId: string | null): {
  size: boolean;
  players: boolean;
  seed: boolean;
  water: boolean;
} {
  const random = mapId === null || findNamedMap(mapId) === undefined;
  return { size: random, players: random, seed: random, water: random };
}

/**
 * Each named map's poster, its minimap at the start (tools/menu-posters.mjs):
 * building seven maps here held up the menu's clicks (bead bzc.284).
 */
const MAP_POSTERS = import.meta.glob<string>("../assets/posters/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

function mapPoster(def: NamedMapDef, className: string): HTMLImageElement {
  const poster = el("img.gm-map-poster");
  poster.classList.add(className);
  poster.src = MAP_POSTERS[`../assets/posters/${def.id}.png`] ?? "";
  poster.alt = "";
  poster.draggable = false;
  return poster;
}

/** A map's big picture; `mark` shows whose start is whose. */
interface MarkedPoster {
  root: HTMLElement;
  mark: (human: number, lit: number | null) => void;
}

/** A named map's poster with its starts marked. */
function namedPoster(def: NamedMapDef): MarkedPoster {
  return markedPoster(
    mapPoster(def, "gm-map-poster-big"),
    (MAP_STARTS as Record<string, PosterStarts>)[def.id] ?? [],
  );
}

/**
 * A map's big picture with a shield on every start town in its player
 * colour (bead bzc.292), and `mark`, which gilds the human's and raises
 * the one of the seat pointed at.
 */
function markedPoster(
  picture: HTMLImageElement | HTMLCanvasElement,
  starts: PosterStarts,
): MarkedPoster {
  const root = el("div.gm-map-big", picture);
  // A cell is a whole number of pixels (game.css, bead bzc.322.2).
  const sized = (): void =>
    root.style.setProperty(
      "--cells",
      String(
        picture instanceof HTMLImageElement
          ? picture.naturalWidth
          : picture.width,
      ),
    );
  if (picture instanceof HTMLImageElement && !picture.complete)
    picture.addEventListener("load", sized, { once: true });
  else sized();
  const pins = starts.flatMap((towns, seat) =>
    towns.map(([x = 0, y = 0]) => {
      const pin = el("span.gm-start", el("span.gm-start-shield"));
      pin.style.left = `${x}%`;
      pin.style.top = `${y}%`;
      pin.style.setProperty("--seat", playerColour(seat).hex);
      root.append(pin);
      return { pin, seat };
    }),
  );
  return {
    root,
    mark: (human, lit) => {
      for (const { pin, seat } of pins) {
        pin.classList.toggle("gm-start-mine", seat === human);
        pin.classList.toggle("gm-start-lit", seat === lit);
      }
    },
  };
}

/** A random map's picture, one pixel a cell. */
function pictureCanvas(p: RandomMapPicture): HTMLCanvasElement {
  const canvas = el("canvas.gm-map-poster.gm-map-poster-big");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas
    .getContext("2d")
    ?.putImageData(new ImageData(p.pixels, p.width, p.height), 0, 0);
  return canvas;
}

/**
 * The picture of the random map the rows and the seed make (bead bzc.300),
 * drawn in a worker: the menu stays quick while it comes, and the last
 * picture stays, dimmed. Without workers there is none.
 */
class RandomMapView {
  readonly root = el("div.gm-random-picture");
  private worker: Worker | null = null;
  private wanted = "";
  /** The choice the worker draws now, and whether it is the latest. */
  private drawing: string | null = null;

  constructor(private readonly drawn: (poster: MarkedPoster) => void) {}

  show(choice: RandomMapChoice): void {
    const key = JSON.stringify(choice);
    if (key === this.wanted || typeof Worker === "undefined") return;
    this.wanted = key;
    this.root.classList.add("gm-waiting");
    if (this.drawing === null) this.ask();
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  /** One map at a time: what was chosen meanwhile is drawn next. */
  private ask(): void {
    this.worker ??= this.start();
    this.drawing = this.wanted;
    this.worker.postMessage(JSON.parse(this.wanted));
  }

  private start(): Worker {
    const worker = new Worker(
      new URL("./random-map.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.addEventListener("message", (e: MessageEvent<RandomMapPicture>) => {
      const latest = this.drawing === this.wanted;
      this.drawing = null;
      if (!latest) {
        this.ask();
        return;
      }
      const poster = markedPoster(pictureCanvas(e.data), e.data.starts);
      this.root.replaceChildren(poster.root);
      this.root.classList.remove("gm-waiting");
      this.drawn(poster);
    });
    // No picture for this choice (no worker, or no such map): the frame
    // stays empty and the next choice tries again.
    worker.addEventListener("error", () => {
      const latest = this.drawing === this.wanted;
      this.drawing = null;
      if (!latest) {
        this.ask();
        return;
      }
      this.wanted = "";
      this.root.replaceChildren();
      this.root.classList.remove("gm-waiting");
    });
    return worker;
  }
}

/**
 * Fetches the map's art while the player chooses (bead bzc.284): what a
 * saved game needs first, then what every map needs, then the grounds, the
 * commonest first. Not when the player asked to save data.
 */
function fetchArtAhead(saved: GameState | null): void {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  if (connection?.saveData === true) return;
  fetchMapFilesAhead([
    ...(saved === null ? [] : filesForMap(saved.map)),
    ...ALWAYS_NEEDED,
    ...COMMONEST_GROUNDS.flatMap(filesForGround),
  ]);
}

/** A game to play and the screen that covers the page until it shows. */
interface StartedGame {
  readonly state: GameState;
  readonly loading: LoadingScreen;
}

/** The line under a named map's name in the setup list. */
export function namedMapHint(def: NamedMapDef): string {
  return def.demo === undefined
    ? `${def.players} players, ${MAP_SIZE_INFO[def.size].label}`
    : "Demo: a town of every faction, no rivals";
}

/** Shows the main menu until a game is started or continued. */
function mainMenu(params: URLSearchParams): Promise<StartedGame> {
  return new Promise((resolve) => {
    const host = document.getElementById("ui") ?? document.body;
    const root = el("div.gm-menu");
    const autostart = params.get("autostart") === "1";

    // ------------------------------------------------ random map rows
    // Any size by address (SM too, for testing); the buttons offer the
    // Heroes sizes.
    const sizeParam = (params.get("size") ?? "").toUpperCase();
    let size: MapSize =
      MAP_SIZES.find((m) => m === sizeParam) ?? DEFAULT_SETUP_SIZE;
    let players = playersFor(size, Number(params.get("players") ?? 2) || 2);
    const sizeRow = el("div.gm-size-row");
    const playersRow = el("div.gm-size-row");
    const waterRow = el("div.gm-size-row");
    const waterBlurb = el("p.gm-options-blurb");
    // Water (bead bzc.155): from the address, else the remembered choice.
    let water: WaterMode =
      WATER_MODES.find((m) => m === params.get("water")) ??
      readWaterSetting(browserStorage());
    const renderSizes = (): void => {
      sizeRow.replaceChildren();
      for (const id of SETUP_SIZES) {
        const b = button(
          MAP_SIZE_INFO[id].label,
          () => {
            size = id;
            // A size takes its own range of players (Small: two or three).
            players = playersFor(size, players);
            renderSizes();
            renderPlayers();
            renderWater();
            renderSeats();
          },
          "gm-btn gm-size",
        );
        if (id === size) b.classList.add("gm-selected");
        b.setAttribute("aria-pressed", String(id === size));
        sizeRow.append(b);
      }
    };
    const renderPlayers = (): void => {
      playersRow.replaceChildren();
      const [least, most] = MAP_SIZE_INFO[size].players;
      for (let n = least; n <= Math.min(most, MAX_PLAYERS); n++) {
        const b = button(
          `${n} players`,
          () => {
            players = playersFor(size, n);
            renderPlayers();
            renderSeats();
          },
          "gm-btn gm-size",
        );
        if (n === players) b.classList.add("gm-selected");
        b.setAttribute("aria-pressed", String(n === players));
        setTip(
          b,
          `You and ${n - 1} computer ${n === 2 ? "player" : "players"}`,
        );
        playersRow.append(b);
      }
    };
    const renderWater = (): void => {
      waterRow.replaceChildren();
      const now = waterFor(size, water);
      const offered = waterModesFor(size);
      waterBlurb.textContent = WATER_INFO[now].blurb;
      for (const m of WATER_MODES) {
        const b = button(
          WATER_INFO[m].label,
          () => {
            if (!offered.includes(m)) return;
            water = m;
            writeWaterSetting(browserStorage(), m);
            renderWater();
            renderRandom();
          },
          "gm-btn gm-size",
        );
        const open = offered.includes(m);
        b.disabled = !open;
        setTip(
          b,
          open
            ? WATER_INFO[m].blurb
            : `${WATER_INFO[m].label} needs a Medium or larger map.`,
        );
        if (m === now) b.classList.add("gm-selected");
        b.setAttribute("aria-pressed", String(m === now));
        waterRow.append(b);
      }
    };
    renderSizes();
    renderPlayers();
    renderWater();

    // ------------------------------------------------ options (folded)
    const seedInput = el("input.gm-seed");
    seedInput.type = "text";
    seedInput.inputMode = "numeric";
    const seedParam = params.get("seed");
    seedInput.value =
      seedParam !== null && /^\d+$/.test(seedParam)
        ? seedParam
        : String(randomSeed());
    seedInput.setAttribute("aria-label", "Map seed");
    const optionsSummary = el("small.gm-options-now");
    const wantedLevel = params.get("difficulty");
    let difficulty: Difficulty = isDifficulty(wantedLevel)
      ? wantedLevel
      : "normal";
    const difficultyRow = el("div.gm-size-row");
    const difficultyBlurb = el("p.gm-options-blurb");
    let mapId: string | null =
      findNamedMap(params.get("map") ?? "")?.id ?? null;
    // The fold's summary says what the folded options are set to.
    const renderSummary = (): void => {
      const level = DIFFICULTY_INFO[difficulty].name;
      optionsSummary.textContent = randomMapRows(mapId).seed
        ? `${level} computer, seed ${seedInput.value.trim() || "random"}`
        : `${level} computer`;
    };
    const renderDifficulty = (): void => {
      difficultyRow.replaceChildren();
      difficultyBlurb.textContent = DIFFICULTY_INFO[difficulty].blurb;
      for (const d of DIFFICULTIES) {
        const info = DIFFICULTY_INFO[d];
        const b = button(
          info.name,
          () => {
            difficulty = d;
            renderDifficulty();
          },
          "gm-btn gm-size",
        );
        setTip(b, info.blurb);
        if (d === difficulty) b.classList.add("gm-selected");
        b.setAttribute("aria-pressed", String(d === difficulty));
        difficultyRow.append(b);
      }
      renderSummary();
    };
    renderDifficulty();
    const seedRow = el("div.gm-seed-row", seedInput);
    const seedField = el("div.gm-field", el("label", "Seed"), seedRow);
    seedRow.append(
      button("Random", () => {
        seedInput.value = String(randomSeed());
        renderSummary();
        renderRandom();
      }),
    );
    seedInput.addEventListener("input", renderSummary);

    // ------------------------------------------------ map column
    const mapRow = el("div.gm-map-row");
    const mapIntro = el("div.gm-map-intro");
    const mapStory = el("p.gm-map-story");
    const sizeField = el("div.gm-field", el("label", "Map size"), sizeRow);
    const playersField = el("div.gm-field", el("label", "Players"), playersRow);
    // The row, then what the chosen Water makes under it.
    const waterField = el(
      "div.gm-water",
      el("div.gm-field", el("label", "Water"), waterRow),
      waterBlurb,
    );
    // The map those rows make, its starts marked (bead bzc.300).
    let randomPoster: MarkedPoster | null = null;
    const randomView = new RandomMapView((drawn) => {
      randomPoster = drawn;
      if (mapId !== null) return;
      poster = drawn;
      markStarts();
    });
    const randomName = el("span.gm-random-name");
    const randomBox = el(
      "div.gm-map-random-box",
      sizeField,
      playersField,
      waterField,
      el(
        "div.gm-random-see",
        randomView.root,
        el(
          "div.gm-random-side",
          randomName,
          button("Another map", () => {
            seedInput.value = String(randomSeed());
            renderSummary();
            renderRandom();
          }),
        ),
      ),
    );
    /** The seed typed into the Options, or null when it is no number. */
    const typedSeed = (): number | null => {
      const raw = seedInput.value.trim();
      return /^\d+$/.test(raw) ? Number(raw) >>> 0 : null;
    };
    const renderRandom = (): void => {
      const seed = typedSeed();
      randomName.textContent =
        seed === null ? "A new map every game" : `Map ${seed}`;
      randomView.root.hidden = seed === null;
      if (autostart || seed === null || mapId !== null) return;
      randomView.show({ seed, size, players, water: waterFor(size, water) });
    };
    // One row per map: a poster thumbnail, its name and its own details,
    // all visible in the row, so no tooltip repeats them (bead bzc.42).
    const choices: Array<{
      id: string | null;
      label: string;
      hint: string;
      def?: NamedMapDef;
    }> = [
      { id: null, label: "Random map", hint: "Any size, 2 to 4 players" },
      ...NAMED_MAPS.map((m) => ({
        id: m.id,
        label: m.name,
        hint: namedMapHint(m),
        def: m,
      })),
    ];
    let poster: MarkedPoster | null = null;
    const mapButtons = choices.map((c) => {
      const b = button(
        "",
        () => {
          mapId = c.id;
          renderMaps();
          renderSeats();
        },
        "gm-btn gm-map-choice",
      );
      b.append(
        c.def !== undefined
          ? mapPoster(c.def, "gm-map-thumb")
          : el("span.gm-map-thumb.gm-map-random", "?"),
        el(
          "span.gm-map-text",
          el("span.gm-map-name", c.label),
          el("small.gm-map-hint", c.hint),
        ),
      );
      mapRow.append(b);
      return b;
    });
    const renderMaps = (): void => {
      choices.forEach((c, i) => {
        const selected = c.id === mapId;
        mapButtons[i]?.classList.toggle("gm-selected", selected);
        mapButtons[i]?.setAttribute("aria-pressed", String(selected));
      });
      const rows = randomMapRows(mapId);
      randomBox.hidden = !rows.size;
      seedField.hidden = !rows.seed;
      const def = mapId === null ? undefined : findNamedMap(mapId);
      mapIntro.hidden = def === undefined;
      poster = def === undefined ? randomPoster : namedPoster(def);
      mapStory.textContent = def?.intro ?? "";
      mapStory.scrollTop = 0;
      if (def !== undefined && poster !== null)
        mapIntro.replaceChildren(poster.root, mapStory);
      renderSummary();
      requestAnimationFrame(markMore);
    };
    // On a short screen the map list and a long story scroll in their own
    // boxes (bead bzc.219); each fades at the foot while more lies below.
    const markMore = (): void => {
      for (const box of [mapRow, mapStory]) {
        const below = box.scrollHeight - box.scrollTop - box.clientHeight;
        box.classList.toggle("gm-more-below", below > 1);
      }
    };
    mapRow.addEventListener("scroll", markMore, { passive: true });
    mapStory.addEventListener("scroll", markMore, { passive: true });
    const boxWatch =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(markMore);
    boxWatch?.observe(mapRow);
    boxWatch?.observe(mapStory);

    // ------------------------------------------------ seats
    // Every map has its own seats once it was shown; a map shown for the
    // first time gets its own factions, with the human's seat and faction
    // carried over. The random map's are all four, shown up to its number
    // of players, so a seat that goes and comes back keeps its faction.
    const storage = browserStorage();
    const kept = readSeats(storage);
    const wanted =
      playableFactions().find((f) => f.id === params.get("faction"))?.id ??
      (params.get("faction") === "random" ? "random" : undefined);
    const seatings = new Map<string | null, Seating>();
    const fresh = (id: string | null, from: Seating): Seating =>
      defaultSeating(
        (id === null ? undefined : findNamedMap(id))?.factions ?? MAX_PLAYERS,
        from.human,
        from.factions[from.human] ?? "humans",
      );
    {
      const human = Number(params.get("seat") ?? kept?.human ?? 0) || 0;
      const first =
        wanted === undefined && kept !== null
          ? mapId === null
            ? kept
            : fresh(mapId, kept)
          : defaultSeating(
              (mapId === null ? undefined : findNamedMap(mapId))?.factions ??
                MAX_PLAYERS,
              human,
              wanted ?? "humans",
            );
      seatings.set(mapId, seatingFromAddress(first, params));
    }
    const addressLocks = locksFromAddress(params.get("locks"));
    const mapDef = (): NamedMapDef | undefined =>
      mapId === null ? undefined : findNamedMap(mapId);
    const locksNow = (): SeatLocks =>
      addressLocks.length > 0 ? addressLocks : (mapDef()?.locks ?? []);
    /** The seats as they show: the map's number of players, its locks. */
    const seatsNow = (): Seating => {
      const all = seatings.get(mapId);
      if (all === undefined) throw new Error("the map has no seats yet");
      const count = mapDef()?.factions.length ?? players;
      return applyLocks(resizeSeating(all, count), locksNow());
    };
    let lit: number | null = null;
    const markStarts = (): void => poster?.mark(seatsNow().human, lit);
    const seatRow = createSeatRow({
      change: (next) => {
        const rest = seatings.get(mapId)?.factions.slice(next.factions.length);
        const all = {
          human: next.human,
          factions: [...next.factions, ...(rest ?? [])],
        };
        seatings.set(mapId, all);
        writeSeats(storage, all);
        renderSeats();
      },
      light: (seat) => {
        lit = seat;
        markStarts();
      },
    });
    let seatsOf = mapId;
    const renderSeats = (): void => {
      if (!seatings.has(mapId)) {
        const before = seatings.get(seatsOf);
        seatings.set(
          mapId,
          fresh(mapId, before ?? { human: 0, factions: ["humans"] }),
        );
      }
      seatsOf = mapId;
      // On a demo map the player is alone and holds a town of every faction.
      const demo = mapDef()?.demo !== undefined;
      seatRow.root.hidden = demo;
      sideTitle.textContent = demo
        ? (mapDef()?.name ?? "")
        : "Choose your side";
      wheelButton.hidden = demo;
      mapIntro.classList.toggle("gm-map-demo", demo);
      seatRow.show(seatsNow(), locksNow());
      markStarts();
      renderRandom();
    };
    const wheelButton = magicWheelButton(() => {
      const { human, factions } = seatsNow();
      const mine = factions[human];
      return mine === undefined || mine === "random" ? {} : { faction: mine };
    });
    const sideTitle = el("h2");
    renderMaps();
    renderSeats();
    seedInput.addEventListener("input", renderRandom);

    // ------------------------------------------------ status, start
    const status = el("div.gm-menu-status");
    status.setAttribute("role", "status");
    const read = readSave(browserStorage());
    const saved = read.kind === "ok" ? read.state : null;
    if (read.kind === "rejected") {
      status.textContent = `${read.message} Start a new game.`;
    } else if (read.kind === "ok" && read.upgraded) {
      status.textContent = "An older saved game was upgraded.";
    }

    const start = async (
      side: FactionId,
      day: number,
      make: () => GameState,
    ): Promise<void> => {
      if (root.inert) return; // already starting
      status.textContent = "";
      const loading = openLoadingScreen(host, {
        title: `${findFaction(side)?.name ?? "The marches"}, day ${day}`,
        hero: img(heroArt(factionShowcase(side).heroClass).key),
      });
      root.inert = true;
      loading.stage("Raising the land...");
      // The map is not known yet; what every map needs comes meanwhile.
      fetchMapFilesAhead(ALWAYS_NEEDED);
      try {
        await painted();
        const state = make();
        loading.stage("Loading the map's pictures...");
        for (;;) {
          try {
            await loadGameMapAssets(state.map, loading.progress);
            break;
          } catch (error) {
            if (!(error instanceof FilesFailedError)) throw error;
            if ((await loading.failed()) === "retry") {
              loading.stage("Loading the map's pictures...");
              continue;
            }
            loading.close();
            root.inert = false;
            return;
          }
        }
        loading.stage("Painting the map...");
        await painted();
        boxWatch?.disconnect();
        randomView.close();
        root.remove();
        resolve({ state, loading });
      } catch (error) {
        console.error(error);
        loading.close();
        root.inert = false;
        status.textContent = `Could not start: ${String(error)}`;
      }
    };

    // Continue is the first, gold button when a save exists and absent
    // otherwise; then New game is the gold one (UI_V2, UI2-16).
    const newButton = button(
      "New game",
      () => {
        const seed = typedSeed() ?? randomSeed();
        const { human, factions } = seatsNow();
        const setup: GameSetup = {
          seed,
          size,
          players,
          faction: factions[human] ?? "humans",
          seat: human,
          factions,
          difficulty,
          water,
          ...(mapId !== null ? { map: mapId } : {}),
        };
        const me = resolveFactions(playerSetups(setup), seed).find(
          (p) => p.kind === "human",
        );
        void start(me?.faction ?? "humans", 1, () => {
          const state = createGame(setup);
          saveGame(browserStorage(), state);
          return state;
        });
      },
      saved === null
        ? "gm-btn gm-primary gm-menu-main gm-menu-new"
        : "gm-btn gm-menu-main gm-menu-new",
    );
    const continueButton =
      saved === null
        ? null
        : button(
            `Continue (day ${saved.day})`,
            () =>
              void start(
                saved.players[humanPlayer(saved)]?.faction ?? "humans",
                saved.day,
                () => saved,
              ),
            "gm-btn gm-primary gm-menu-main gm-menu-continue",
          );

    // The gallery (bead 3nb): every sprite and card of the game, in tabs.
    const galleryButton = button(
      "Gallery",
      () => void openGalleryFromMenu(),
      "gm-btn gm-menu-gallery",
    );
    setTip(
      galleryButton,
      "Every creature, hero, spell, artifact, skill, map object and building, with its sprites and full card.",
    );
    const openGalleryFromMenu = async (tab?: string | null): Promise<void> => {
      const { openGallery } = await import("./gallery.ts");
      const { isGalleryTab } = await import("./gallery-data.ts");
      root.hidden = true;
      try {
        const wantedTab = tab ?? null;
        await openGallery(
          host,
          isGalleryTab(wantedTab) ? wantedTab : undefined,
        );
      } finally {
        root.hidden = false;
        galleryButton.focus();
      }
    };

    const options = el(
      "details.gm-options",
      el("summary", el("span.gm-options-label", "Options"), optionsSummary),
      el(
        "div.gm-options-body",
        el(
          "div.gm-options-col",
          el("div.gm-field", el("label", "Computer"), difficultyRow),
          difficultyBlurb,
        ),
        el("div.gm-options-col", seedField),
      ),
    );

    // The sound settings sit in the header and the keys in the New game
    // bar, so the columns and the bar fit 768 px (bead bzc.219).
    // A touch-first device reads its gestures there instead (bead bzc.285),
    // and the keys once it has some (bead bzc.286).
    const keyHint = el(
      "div.gm-keys",
      "Click a cell to plan a path, click again or ",
      kbd("Space"),
      " to walk. ",
      kbd("E"),
      " end turn, ",
      kbd("H"),
      " next hero, ",
      kbd("T"),
      " town, ",
      kbd("?"),
      " all keys.",
    );
    const keys = [keyHint];
    if (touchDevice()) {
      keyHint.classList.add("bm-keys-only");
      keys.unshift(el("div.gm-keys.bm-touch-only", SETUP_TOUCH_HINT));
    }
    root.append(
      el(
        "div.gm-menu-box",
        el(
          "header.gm-menu-head",
          el(
            "div.gm-menu-titles",
            el("h1.gm-title", "Border Marches"),
            el(
              "p.gm-subtitle",
              "Raise an army, claim the marches and outlast every rival.",
            ),
          ),
          soundControl(),
          el("div.gm-menu-actions", continueButton, galleryButton),
        ),
        el(
          "section.gm-new",
          el(
            "div.gm-new-cols",
            el("div.gm-new-col.gm-new-map", el("h2", "Choose a map"), mapRow),
            el(
              "div.gm-new-col.gm-new-side",
              el("div.gm-side-head", sideTitle, wheelButton),
              seatRow.root,
              mapIntro,
              randomBox,
            ),
          ),
          el(
            "div.gm-new-bar",
            options,
            el("div.gm-new-bar-mid", status, ...keys),
            newButton,
          ),
        ),
      ),
    );
    host.append(root);
    // The map list scrolls in its own box on a short screen (bead
    // bzc.219): a map chosen by address starts in view.
    mapButtons[choices.findIndex((c) => c.id === mapId)]?.scrollIntoView({
      block: "nearest",
    });
    seedInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") newButton.click();
    });
    if (autostart) {
      newButton.click();
      return;
    }
    if (params.has("gallery")) {
      const tab = params.get("gallery");
      params.delete("gallery"); // once: not again after a game
      void openGalleryFromMenu(tab);
    }
    void picturesHere(root).then(() => {
      if (root.isConnected && !root.inert) fetchArtAhead(saved);
    });
  });
}

/** Resolves once every picture in `root` has come or failed. */
async function picturesHere(root: HTMLElement): Promise<void> {
  await Promise.all(
    [...root.querySelectorAll("img")].map(
      (image) =>
        image.complete ||
        new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        }),
    ),
  );
}

/** Menu, game, menu, ... */
export async function startGameApp(params: URLSearchParams): Promise<void> {
  const canvas = document.getElementById("game");
  if (canvas !== null) canvas.style.display = "none";
  installUiSounds();
  installTooltips();
  installMagicWheel();
  for (;;) {
    const { state, loading } = await mainMenu(params);
    params.delete("autostart");
    try {
      await playGame(state, () => {
        // The view paints on the next frame; the screen goes after it.
        void painted()
          .then(painted)
          .then(() => loading.close());
      });
    } finally {
      loading.close();
    }
  }
}
