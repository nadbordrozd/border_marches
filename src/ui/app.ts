/**
 * The game route: main menu with the new-game setup in two columns (bead
 * bzc.66: left the map, random by size and players or a named map with its
 * poster; right the human's faction as three cards; the computer players'
 * difficulty and the seed folded under Options) and Continue when a save
 * exists, then
 * the adventure screen until the game ends or the player quits back to the
 * menu. The menu also opens the gallery (src/ui/gallery.ts; `?gallery=<tab>`
 * opens it at once).
 */
import { newGame } from "../core/game/index.ts";
import {
  applyDifficulty,
  DIFFICULTIES,
  DIFFICULTY_INFO,
  isDifficulty,
  type Difficulty,
} from "../core/ai/difficulty.ts";
import type { GameState, PlayerSetup } from "../core/game/index.ts";
import { humanPlayer } from "../core/game/players.ts";
import { findFaction, playableFactions } from "../data/factions.ts";
import { CREATURES, getCreature } from "../data/creatures.ts";
import { MAX_PLAYERS, MIN_PLAYERS, playerColour } from "../data/players.ts";
import { heroArt, unitArt } from "../assets/unit-art.ts";
import type { CreatureId, FactionId } from "../data/types.ts";
import {
  MAP_SIZES,
  WATER_MODES,
  generateMap,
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
import { magicWheelModel } from "./magic-wheel-model.ts";
import { namedPlayerSetups } from "./named-setup.ts";
import { browserStorage, readSave, saveGame } from "./save.ts";
import type { SaveStorage } from "./save.ts";
import { installUiSounds, soundControl } from "./sound-control.ts";
import { installTooltips, setTip } from "./tooltip.ts";
import { touchDevice } from "./touch.ts";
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
  /** The human's faction (player 0). */
  faction: FactionId;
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

/**
 * The players of a new game: the human first with its faction, then AI
 * players, each on the next playable faction after the human's in turn
 * (so a four-player game has four of the six factions).
 */
export function playerSetups(setup: GameSetup): PlayerSetup[] {
  const named = setup.map === undefined ? undefined : findNamedMap(setup.map);
  if (named !== undefined) return namedPlayerSetups(named, setup.faction);
  const playable = playableFactions().map((f) => f.id);
  const start = Math.max(0, playable.indexOf(setup.faction));
  return Array.from({ length: setup.players }, (_, i) => ({
    kind: i === 0 ? "human" : "ai",
    faction:
      i === 0
        ? setup.faction
        : (playable[(start + i) % playable.length] ?? setup.faction),
  }));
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
      players: namedPlayerSetups(def, setup.faction),
    });
  }
  const players = playersFor(setup.size, setup.players);
  const water = waterFor(setup.size, setup.water ?? DEFAULT_SETUP_WATER);
  const map = generateMap(setup.seed, {
    size: setup.size,
    players,
    activePlayers: players,
    ...(water !== "none" ? { water } : {}),
  });
  return newGame(map, { players: playerSetups(setup) });
}

/**
 * The play style line of each faction card on the setup screen (bead
 * bzc.66): one style word, then what the birthright does in practice. The
 * longer blurb is the card's tooltip and the detail line under the cards.
 */
const PLAY_STYLE: Readonly<Partial<Record<FactionId, string>>> = {
  humans: "Steady: paired stacks share heals and swap places.",
  undead: "Attrition: the fallen rise once; outlast the enemy.",
  goblins: "Swarm: surround one target; every friend by it adds Attack.",
  candy: "Clinging: what you strike stays put; then shoot or run.",
  dwarves: "Siege: Defend to stoke steam; let them come to you.",
  "lost-world": "Charge: keep your distance, then run in and hit hardest.",
};

/**
 * What a faction card shows: the faction's first hero class and three of
 * its creatures (the lowest tier, a middle one and the highest).
 */
export function factionShowcase(faction: FactionId): {
  heroClass: string;
  creatures: CreatureId[];
} {
  const def = findFaction(faction);
  const line = Object.values(CREATURES)
    .filter((c) => c.faction === faction)
    .sort((a, b) => a.tier - b.tier);
  const picks = [
    line[0],
    line[Math.floor((line.length - 1) / 2)],
    line[line.length - 1],
  ];
  const creatures: CreatureId[] = [];
  for (const c of picks) {
    if (c !== undefined && !creatures.includes(c.id)) creatures.push(c.id);
  }
  return { heroClass: def?.heroClasses[0] ?? "knight-errant", creatures };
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
      }),
    );
    seedInput.addEventListener("input", renderSummary);

    // ------------------------------------------------ map column
    const mapRow = el("div.gm-map-row");
    const mapIntro = el("div.gm-map-intro");
    const randomNote = el(
      "p.gm-map-note",
      "A fresh map from the seed (under Options): every player starts with a town and a hero; neutral towns, mines, monsters and treasure lie between.",
    );
    const sizeField = el("div.gm-field", el("label", "Map size"), sizeRow);
    const playersField = el("div.gm-field", el("label", "Players"), playersRow);
    // The row, then what the chosen Water makes under it.
    const waterField = el(
      "div.gm-water",
      el("div.gm-field", el("label", "Water"), waterRow),
      waterBlurb,
    );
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
    const mapButtons = choices.map((c) => {
      const b = button(
        "",
        () => {
          mapId = c.id;
          renderMaps();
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
      sizeField.hidden = !rows.size;
      playersField.hidden = !rows.players;
      waterField.hidden = !rows.water;
      seedField.hidden = !rows.seed;
      const def = mapId === null ? undefined : findNamedMap(mapId);
      mapIntro.hidden = def === undefined;
      randomNote.hidden = def !== undefined;
      mapIntro.replaceChildren();
      if (def !== undefined) {
        mapIntro.append(
          mapPoster(def, "gm-map-poster-big"),
          el("p", def.intro),
          el(
            "p.gm-map-setup",
            `${def.demo === undefined ? "Recommended" : "Demo"}: ${def.setup}`,
          ),
        );
      }
      renderSummary();
      requestAnimationFrame(markMore);
    };
    // On a short screen the map list and a long story scroll in their own
    // boxes (bead bzc.219); each fades at the foot while more lies below.
    const markMore = (): void => {
      for (const box of [mapRow, mapIntro]) {
        const below = box.scrollHeight - box.scrollTop - box.clientHeight;
        box.classList.toggle("gm-more-below", below > 1);
      }
    };
    mapRow.addEventListener("scroll", markMore, { passive: true });
    mapIntro.addEventListener("scroll", markMore, { passive: true });
    const boxWatch =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(markMore);
    boxWatch?.observe(mapRow);
    boxWatch?.observe(mapIntro);
    renderMaps();

    // ------------------------------------------------ faction column
    const wanted = playableFactions().find(
      (f) => f.id === params.get("faction"),
    );
    let faction: FactionId =
      wanted?.id ?? playableFactions()[0]?.id ?? "humans";
    const factionCards = el("div.gm-faction-cards");
    const factionDetail = el("div.gm-faction-detail");
    const cards = playableFactions().map((f) => {
      const show = factionShowcase(f.id);
      const card = button(
        "",
        () => {
          faction = f.id;
          renderFactions();
        },
        "gm-btn gm-faction-card",
      );
      card.style.setProperty("--gm-faction-colour", f.colour ?? "#6b5a3e");
      const army = el("span.gm-faction-army");
      for (const id of show.creatures) {
        const sprite = img(unitArt(id).key, "gm-faction-unit");
        sprite.alt = getCreature(id).name;
        army.append(sprite);
      }
      card.append(
        img(heroArt(show.heroClass).key, "gm-faction-hero"),
        el(
          "span.gm-faction-text",
          el("span.gm-faction-name", f.name),
          el("span.gm-faction-style", PLAY_STYLE[f.id] ?? f.blurb),
        ),
        army,
      );
      factionCards.append(card);
      return { id: f.id, card };
    });
    const wheelModel = magicWheelModel();
    const wheelButton = magicWheelButton(() => ({ faction }));
    const renderFactions = (): void => {
      for (const { id, card } of cards) {
        card.classList.toggle("gm-selected", id === faction);
        card.setAttribute("aria-pressed", String(id === faction));
      }
      const chosen = findFaction(faction);
      factionDetail.replaceChildren(
        el("p", el("b", `${chosen?.name ?? ""}. `), chosen?.blurb ?? ""),
      );
      if (chosen?.birthright !== undefined) {
        factionDetail.append(
          el(
            "p.gm-faction-birthright",
            el("b", `Faction trait, ${chosen.birthright.name}: `),
            chosen.birthright.text,
          ),
        );
      }
      // Its magic in one line and the wheel (bead bzc.100).
      const magic = wheelModel.factions.find((f) => f.id === faction);
      if (magic !== undefined && magic.magical) {
        const row = el(
          "p.gm-faction-magic",
          el("b", "Magic: "),
          magic.schools
            .map(
              (s) =>
                `${wheelModel.schools.find((x) => x.id === s)?.name ?? s} ${magic.weights[s]}`,
            )
            .join(", "),
          `; guild to level ${magic.guildCap}. `,
        );
        row.append(wheelButton);
        factionDetail.append(row);
      }
    };
    renderFactions();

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
        const raw = seedInput.value.trim();
        const seed = /^\d+$/.test(raw) ? Number(raw) >>> 0 : randomSeed();
        void start(faction, 1, () => {
          const state = createGame({
            seed,
            size,
            players,
            faction,
            difficulty,
            water,
            ...(mapId !== null ? { map: mapId } : {}),
          });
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
                saved.players[humanPlayer(saved)]?.faction ?? faction,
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

    const you = el("span.gm-turn-chip");
    you.style.background = playerColour(0).hex;

    // The sound settings sit in the header and the keys in the New game
    // bar, so the six faction cards and the bar fit 768 px (bead bzc.219).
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
            el(
              "div.gm-new-col.gm-new-map",
              el("h2", "Choose a map"),
              mapRow,
              mapIntro,
              sizeField,
              playersField,
              waterField,
              randomNote,
            ),
            el(
              "div.gm-new-col.gm-new-faction",
              el("h2", you, "Choose your faction"),
              factionCards,
            ),
            // Under the map column on a wide screen, so six faction cards
            // and the New game bar fit 768 px (beads bzc.135, bzc.219);
            // after the cards when the columns stack.
            factionDetail,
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
