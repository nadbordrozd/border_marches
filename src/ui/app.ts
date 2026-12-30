/**
 * The game route: the painted title (title.ts) and from it the New game
 * screen, a war table (war-table.ts), Continue when a save exists, the
 * Options and the gallery (`?gallery=<tab>` opens it at once); then the
 * adventure screen until the game ends or the player quits back to the
 * title.
 *
 * The title is what the page fetches first: the war table, the game and the
 * map's art come after its pictures (bead border_marches-bzc.322.5). An
 * address that says something about a new game opens the war table with it;
 * `?autostart=1` plays it.
 */
import { heroArt } from "../assets/unit-art.ts";
import type { GameState } from "../core/game/index.ts";
import { humanPlayer } from "../core/game/players.ts";
import { findFaction } from "../data/factions.ts";
import type { FactionId } from "../data/types.ts";
import { FilesFailedError } from "../render/map/asset-files.ts";
import {
  ALWAYS_NEEDED,
  COMMONEST_GROUNDS,
  filesForGround,
  filesForMap,
} from "../render/map/packs.ts";
import { el, img } from "./dom.ts";
import { openLoadingScreen, painted } from "./loading-screen.ts";
import type { LoadingScreen } from "./loading-screen.ts";
import { browserStorage, readSave, saveGame } from "./save.ts";
import type { GameSetup } from "./setup.ts";
import { installUiSounds } from "./sound-control.ts";
import { createTitle, openTitleOptions, type TitleChoice } from "./title.ts";
import { installTooltips } from "./tooltip.ts";
import type { WarTable } from "./war-table.ts";
import "./game.css";
// The town screen and its dialogs (bead bzc.275), over game.css's dialogs.
import "./town.css";
import "./town-panorama.css";

// What the title does not need, each fetched once.
const setupPart = () => import("./setup.ts");
const tablePart = () => import("./war-table.ts");
const gamePart = () => import("./game.ts");
const artPart = () => import("./hero-sprite.ts");

/**
 * Fetches what comes next while the player reads the title (bead bzc.284):
 * the war table and the game's code, then the map's art: what a saved game
 * needs first, then what every map needs, then the grounds, the commonest
 * first. Not when the player asked to save data.
 */
async function fetchAhead(saved: GameState | null): Promise<void> {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  if (connection?.saveData === true) return;
  const [table, art] = await Promise.all([
    tablePart(),
    artPart(),
    setupPart(),
    gamePart(),
  ]);
  table.preloadWarTable();
  art.fetchMapFilesAhead([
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

/** What in the address asks for a certain new game, so its screen opens. */
const SETUP_SWITCHES = [
  "seed",
  "size",
  "players",
  "map",
  "faction",
  "factions",
  "seat",
  "water",
  "difficulty",
  "locks",
] as const;

/** Whether the address says anything about the new game. */
function asksForSetup(params: URLSearchParams): boolean {
  return SETUP_SWITCHES.some((name) => params.has(name));
}

/** Shows the title and its screens until a game is started or continued. */
function mainMenu(params: URLSearchParams): Promise<StartedGame> {
  return new Promise((resolve) => {
    const host = document.getElementById("ui") ?? document.body;
    const root = el("div.gm-menu");
    const storage = browserStorage();
    let table: WarTable | null = null;
    const say = (text: string): void => {
      title.say(table === null ? text : "");
      table?.say(text);
    };

    const start = async (
      side: FactionId,
      day: number,
      make: () => GameState | Promise<GameState>,
    ): Promise<void> => {
      if (root.inert) return; // already starting
      say("");
      const loading = openLoadingScreen(host, {
        title: `${findFaction(side)?.name ?? "The marches"}, day ${day}`,
        hero: img(
          heroArt(findFaction(side)?.heroClasses[0] ?? "knight-errant").key,
        ),
      });
      root.inert = true;
      loading.stage("Raising the land...");
      try {
        const { fetchMapFilesAhead, loadGameMapAssets } = await artPart();
        // The map is not known yet; what every map needs comes meanwhile.
        fetchMapFilesAhead(ALWAYS_NEEDED);
        await painted();
        const state = await make();
        loading.stage("Loading the map's pictures...");
        for (;;) {
          try {
            await loadGameMapAssets(state.map, loading.progress);
            await gamePart();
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
        table?.close();
        title.close();
        root.remove();
        resolve({ state, loading });
      } catch (error) {
        console.error(error);
        loading.close();
        root.inert = false;
        say(`Could not start: ${String(error)}`);
      }
    };
    const startNew = async (setup: GameSetup): Promise<void> => {
      const [{ createGame, playerSetups }, { resolveFactions }] =
        await Promise.all([setupPart(), import("../core/game/index.ts")]);
      const me = resolveFactions(playerSetups(setup), setup.seed).find(
        (p) => p.kind === "human",
      );
      await start(me?.faction ?? "humans", 1, () => {
        const state = createGame(setup);
        saveGame(storage, state);
        return state;
      });
    };

    const openTable = async (): Promise<void> => {
      if (table !== null) return;
      const [{ createWarTable }, { NewGameChoices }] = await Promise.all([
        tablePart(),
        setupPart(),
      ]);
      if (table !== null || !root.isConnected) return;
      const choices = new NewGameChoices(params, storage);
      const opened = createWarTable(choices, {
        start: () => void startNew(choices.setup()),
        back: () => {
          opened.close();
          table = null;
          title.root.hidden = false;
          newBoard()?.focus({ preventScroll: true });
        },
      });
      table = opened;
      title.root.hidden = true;
      root.append(opened.root);
      opened.focus();
    };
    const newBoard = (): HTMLElement | null =>
      root.querySelector<HTMLElement>(".gm-menu-new");
    const failed = (error: unknown): void => {
      console.error(error);
      say("That did not load. Check your connection and try again.");
    };

    const openGalleryFromMenu = async (tab: string | null): Promise<void> => {
      const { openGallery } = await import("./gallery.ts");
      const { isGalleryTab } = await import("./gallery-data.ts");
      root.hidden = true;
      try {
        await openGallery(host, isGalleryTab(tab) ? tab : undefined);
      } finally {
        root.hidden = false;
        root.querySelector<HTMLElement>(".gm-menu-gallery")?.focus();
      }
    };

    // Continue is the first, lit board when a save exists and absent
    // otherwise; then New game is the lit one (UI_V2, UI2-16).
    const read = readSave(storage);
    const saved = read.kind === "ok" ? read.state : null;
    const boards: TitleChoice[] = [
      {
        label: "New game",
        className: `gm-menu-main gm-menu-new${saved === null ? " gm-primary" : ""}`,
        choose: () => void openTable().catch(failed),
      },
      {
        // Every sprite and card of the game, in tabs (bead 3nb).
        label: "Gallery",
        className: "gm-menu-gallery",
        choose: () => void openGalleryFromMenu(null).catch(failed),
      },
      {
        label: "Options",
        className: "gm-menu-options",
        choose: () => void openTitleOptions(),
      },
    ];
    if (saved !== null)
      boards.unshift({
        label: "Continue",
        note: `day ${saved.day}`,
        className: "gm-menu-main gm-menu-continue gm-primary",
        choose: () =>
          void start(
            saved.players[humanPlayer(saved)]?.faction ?? "humans",
            saved.day,
            () => saved,
          ),
      });
    const title = createTitle(boards);
    if (read.kind === "rejected") say(`${read.message} Start a new game.`);
    else if (read.kind === "ok" && read.upgraded)
      say("An older saved game was upgraded.");
    root.append(title.root);
    host.append(root);

    if (params.get("autostart") === "1") {
      void setupPart()
        .then(({ NewGameChoices }) =>
          startNew(new NewGameChoices(params, storage).setup()),
        )
        .catch(failed);
      return;
    }
    title.focus();
    if (params.has("gallery")) {
      const tab = params.get("gallery");
      params.delete("gallery"); // once: not again after a game
      void openGalleryFromMenu(tab).catch(failed);
    } else if (asksForSetup(params)) void openTable().catch(failed);
    void picturesHere(root).then(() => {
      if (root.isConnected && !root.inert)
        void fetchAhead(saved).catch((error: unknown) => console.error(error));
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
  for (;;) {
    const { state, loading } = await mainMenu(params);
    params.delete("autostart");
    try {
      const [{ playGame }, { installMagicWheel }] = await Promise.all([
        gamePart(),
        import("./magic-wheel.ts"),
      ]);
      installMagicWheel();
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
