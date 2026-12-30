/**
 * New game as a war table (bead border_marches-bzc.322.5,
 * docs/art/classes/ui.md): the players' shields and the six factions on a
 * crimson cloth, small parchment maps to choose from, the chosen one drawn
 * large under a dagger, its story or a random map's size and water on a
 * scroll, chess pieces for the computer's skill, and Start. The seed is
 * behind the quill.
 *
 * setup.ts keeps what is chosen; this shows it and changes it.
 */
import {
  factionPainting,
  paintedUrl,
  SCENE_CLOSE,
  WAR_LEVELS,
  WAR_SIZES,
  WAR_TABLE,
  WAR_TABLE_PICTURES,
  WAR_WATERS,
  type PaintedPicture,
} from "../assets/painted-ui.ts";
import MAP_STARTS from "../assets/posters/starts.json";
import { DIFFICULTIES, DIFFICULTY_INFO } from "../core/ai/difficulty.ts";
import { WATER_MODES, waterModesFor } from "../core/map/generate.ts";
import type { WaterMode } from "../core/map/generate.ts";
import { NAMED_MAPS, type NamedMapDef } from "../core/map/named.ts";
import { playableFactions } from "../data/factions.ts";
import { MAX_PLAYERS, playerColour } from "../data/players.ts";
import type { FactionId } from "../data/types.ts";
import { modalOpen } from "./dialog.ts";
import { el } from "./dom.ts";
import { openMagicWheel } from "./magic-wheel.ts";
import { PAINTED_MAP, paintMap } from "./map-painter.ts";
import type { PosterPixels, PosterStarts } from "./named-setup.ts";
import { painted, preloadPainted, stageScale } from "./painted-scene.ts";
import type { RandomMapChoice, RandomMapPicture } from "./random-map.ts";
import { createSeatRow, factionCard, PLAY_STYLE } from "./seat-row.ts";
import { giveFaction } from "./seats.ts";
import {
  MAP_SIZE_INFO,
  namedMapHint,
  playersFor,
  randomMapRows,
  randomSeed,
  SETUP_SIZES,
  WATER_INFO,
  type NewGameChoices,
} from "./setup.ts";
import { closeTips, setTip, setTipBeside } from "./tooltip.ts";
import { isTouch } from "./touch.ts";
import "./war-table.css";

/** The table's own size: it fits a tablet of 1024x768 whole. */
export const WAR_STAGE = { w: 996, h: 744 } as const;
/** A small map on its scrap: the painted map at a quarter. */
const THUMB = PAINTED_MAP / 4;

/** One word under each size and water. */
const SIZE_WORD = { S: "Small", M: "Medium", L: "Large" } as const;
const WATER_WORD: Readonly<Record<WaterMode, string>> = {
  none: "Dry",
  coast: "Coast",
  inland: "Inland",
  islands: "Islands",
};

/** The posters' URLs by map id. */
const POSTERS = new Map(
  Object.entries(
    import.meta.glob<string>("../assets/posters/*.png", {
      eager: true,
      query: "?url",
      import: "default",
    }),
  ).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ""), url]),
);

/** A named map's cells, one pixel each, once its poster is here. */
const cellsOf = new Map<string, Promise<PosterPixels>>();
function posterCells(def: NamedMapDef): Promise<PosterPixels> {
  const known = cellsOf.get(def.id);
  if (known !== undefined) return known;
  const coming = new Promise<PosterPixels>((resolve, reject) => {
    const image = new Image();
    image.addEventListener("error", () => {
      cellsOf.delete(def.id); // asked for again the next time
      reject(new Error(`the poster of ${def.name} did not load`));
    });
    image.addEventListener("load", () => {
      const canvas = el("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx === null) {
        reject(new Error("no canvas"));
        return;
      }
      ctx.drawImage(image, 0, 0);
      const { width, height } = canvas;
      const { data } = ctx.getImageData(0, 0, width, height);
      resolve({ width, height, pixels: new Uint8ClampedArray(data) });
    });
    image.src = POSTERS.get(def.id) ?? "";
  });
  cellsOf.set(def.id, coming);
  return coming;
}

/** The painted map on a canvas of its own. */
function paintedCanvas(cells: PosterPixels): HTMLCanvasElement {
  const canvas = el("canvas.wt-map-paint");
  canvas.width = PAINTED_MAP;
  canvas.height = PAINTED_MAP;
  canvas
    .getContext("2d")
    ?.putImageData(
      new ImageData(paintMap(cells), PAINTED_MAP, PAINTED_MAP),
      0,
      0,
    );
  return canvas;
}

/** Fetches the table's pictures while the title is still up. */
export function preloadWarTable(): void {
  preloadPainted(WAR_TABLE_PICTURES);
}

/**
 * Draws random maps in a worker (bead bzc.300), the latest choice only;
 * null when there is no picture for it.
 */
class RandomMaps {
  private worker: Worker | null = null;
  private wanted = "";
  /** The choice the worker draws now. */
  private drawing: string | null = null;

  constructor(
    private readonly waiting: () => void,
    private readonly drawn: (picture: RandomMapPicture | null) => void,
  ) {}

  show(choice: RandomMapChoice): void {
    const key = JSON.stringify(choice);
    if (key === this.wanted || typeof Worker === "undefined") return;
    this.wanted = key;
    this.waiting();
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
    const done = (picture: RandomMapPicture | null): void => {
      const latest = this.drawing === this.wanted;
      this.drawing = null;
      if (!latest) {
        this.ask();
        return;
      }
      if (picture === null) this.wanted = ""; // the next choice tries again
      this.drawn(picture);
    };
    worker.addEventListener("message", (e: MessageEvent<RandomMapPicture>) =>
      done(e.data),
    );
    worker.addEventListener("error", () => done(null));
    return worker;
  }
}

export interface WarTable {
  readonly root: HTMLElement;
  say(text: string): void;
  focus(): void;
  close(): void;
}

export interface WarTableEvents {
  /** Start the game that is chosen. */
  start(): void;
  /** Back to the title. */
  back(): void;
}

/** A picture with a word under it, one of several to choose from. */
function token(
  picture: PaintedPicture,
  word: string,
  className: string,
  choose: () => void,
): HTMLButtonElement {
  const b = el("button.wt-token", painted(picture), el("span.wt-word", word));
  b.type = "button";
  b.classList.add(...className.split(" "));
  b.addEventListener("click", choose);
  return b;
}

function select(b: HTMLElement, on: boolean): void {
  b.classList.toggle("wt-on", on);
  b.setAttribute("aria-pressed", String(on));
}

export function createWarTable(
  choices: NewGameChoices,
  on: WarTableEvents,
): WarTable {
  // ------------------------------------------------ the players
  const cloth = painted(WAR_TABLE.cloth, "wt-cloth");
  /** The seat the faction pictures belong to. */
  let picked = choices.seating.human;
  let lit: number | null = null;
  let mark: () => void = () => undefined;
  const seatRow = createSeatRow(
    {
      change: (next) => {
        choices.setSeating(next);
        renderPlayers();
      },
      pick: (seat) => {
        picked = seat;
        renderPlayers();
      },
      resize: (players) => {
        choices.setPlayers(players);
        picked = Math.min(picked, choices.players - 1);
        renderPlayers();
        renderRandom();
      },
      light: (seat) => {
        lit = seat;
        mark();
      },
    },
    cloth,
  );

  // ------------------------------------------------ the six factions
  const line = el("p.wt-line");
  const styleOf = (f: FactionId): string => PLAY_STYLE[f] ?? "";
  let pointed: FactionId | null = null;
  const lands = playableFactions().map((f) => {
    const b = el(
      "button.wt-land",
      painted(factionPainting(f.id)),
      el("span.wt-land-name", f.name.replace(/^The /, "")),
    );
    b.type = "button";
    b.dataset["faction"] = f.id;
    b.setAttribute("aria-label", `${f.name}. ${styleOf(f.id)}`);
    b.addEventListener("click", () => {
      choices.setSeating(
        giveFaction(choices.seating, picked, f.id, choices.locks),
      );
      renderPlayers();
    });
    const point = (id: FactionId | null) => (): void => {
      pointed = id;
      renderLine();
    };
    b.addEventListener("pointerenter", point(f.id));
    b.addEventListener("pointerleave", point(null));
    b.addEventListener("focus", point(f.id));
    b.addEventListener("blur", point(null));
    setTip(b, () =>
      factionCard(
        f.id,
        "",
        el(
          "div.gm-tip-line.gm-tip-dim",
          choices.locks[picked]?.faction !== undefined
            ? `${playerColour(picked).name}'s faction is fixed on this map.`
            : `${isTouch() ? "Tap" : "Click"}: ${playerColour(picked).name} plays it.`,
        ),
      ),
    );
    setTipBeside(b, cloth);
    return { id: f.id, b };
  });
  const landBox = el("div.wt-lands", ...lands.map((l) => l.b));
  landBox.setAttribute("role", "group");
  landBox.setAttribute("aria-label", "Factions");
  const renderLine = (): void => {
    const f = pointed ?? choices.seating.factions[picked] ?? "random";
    line.textContent =
      f === "random" ? "Random: drawn when the game starts." : styleOf(f);
  };
  const demoLine = el("p.wt-demo");
  const renderPlayers = (): void => {
    const demo = choices.map?.demo !== undefined;
    seatRow.root.hidden = demo;
    landBox.hidden = demo;
    line.hidden = demo;
    demoLine.hidden = !demo;
    demoLine.textContent = "A land to wander: every faction, no rivals.";
    const { seating, locks } = choices;
    const range = randomMapRows(choices.mapId).players
      ? MAP_SIZE_INFO[choices.size].players
      : ([choices.players, choices.players] as const);
    seatRow.show(seating, locks, picked, [
      range[0],
      Math.min(range[1], MAX_PLAYERS),
    ]);
    for (const { id, b } of lands) {
      select(b, seating.factions[picked] === id);
      b.setAttribute(
        "aria-disabled",
        String(locks[picked]?.faction !== undefined),
      );
      b.style.setProperty("--seat", playerColour(picked).hex);
    }
    renderLine();
    mark();
  };

  // ------------------------------------------------ the maps
  const mapButtons = [undefined, ...NAMED_MAPS].map((def) => {
    const scrap = el("span.wt-scrap", painted(WAR_TABLE.scrap));
    const b = el(
      "button.wt-map.gm-map-choice",
      scrap,
      el(
        "span.wt-map-name.gm-map-name",
        def?.name.replace(/^The /, "") ?? "Random map",
      ),
    );
    b.type = "button";
    b.dataset["map"] = def?.id ?? "";
    setTip(b, def === undefined ? "A new land every time" : namedMapHint(def));
    b.addEventListener("click", () => {
      choices.setMap(def?.id ?? null);
      picked = choices.seating.human;
      render();
    });
    if (def === undefined) scrap.append(el("span.wt-unknown", "?"));
    else {
      const small = el("canvas.wt-thumb");
      small.width = THUMB;
      small.height = THUMB;
      scrap.append(small);
      void posterCells(def)
        .then((cells) => {
          const ctx = small.getContext("2d");
          if (ctx === null) return;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(paintedCanvas(cells), 0, 0, THUMB, THUMB);
        })
        .catch((error: unknown) => console.error(error));
    }
    return { id: def?.id ?? null, b };
  });
  const maps = el("div.wt-maps", ...mapButtons.map((m) => m.b));
  maps.setAttribute("role", "group");
  maps.setAttribute("aria-label", "Maps");

  // ------------------------------------------------ the chosen map
  const mapBox = el("div.wt-map-box");
  /** Lays a map on the sheet, a shield in its colour on every start. */
  const lay = (cells: PosterPixels, starts: PosterStarts): void => {
    const pins = starts.flatMap((towns, seat) =>
      towns.map(([x = 0, y = 0]) => {
        const pin = el("span.gm-start", el("span.gm-start-shield"));
        pin.style.left = `${x}%`;
        pin.style.top = `${y}%`;
        pin.style.setProperty("--seat", playerColour(seat).hex);
        return { pin, seat };
      }),
    );
    mapBox.replaceChildren(
      paintedCanvas(cells),
      painted(WAR_TABLE.sheetOver, "wt-sheet-over"),
      ...pins.map((p) => p.pin),
    );
    mapBox.classList.remove("wt-waiting");
    mark = () => {
      const { human } = choices.seating;
      for (const { pin, seat } of pins) {
        pin.classList.toggle("gm-start-mine", seat === human);
        pin.classList.toggle("gm-start-lit", seat === lit);
      }
    };
    mark();
  };
  let randomPicture: RandomMapPicture | null = null;
  const randomMaps = new RandomMaps(
    () => mapBox.classList.add("wt-waiting"),
    (picture) => {
      randomPicture = picture;
      if (choices.mapId === null) layRandom();
    },
  );
  const bare = (): void => {
    mapBox.replaceChildren(
      el("span.wt-unknown", "?"),
      painted(WAR_TABLE.sheetOver, "wt-sheet-over"),
    );
    mapBox.classList.remove("wt-waiting");
    mark = () => undefined;
  };
  const layRandom = (): void => {
    if (randomPicture === null || choices.seed === null) bare();
    else lay(randomPicture, randomPicture.starts);
  };
  const renderRandom = (): void => {
    if (choices.mapId !== null) return;
    const { seed, size, water } = choices;
    if (seed === null) {
      layRandom();
      return;
    }
    randomMaps.show({
      seed,
      size,
      players: playersFor(size, choices.players),
      water,
    });
  };

  // ------------------------------------------------ the scroll
  const sizes = SETUP_SIZES.flatMap((id) =>
    id === "S" || id === "M" || id === "L"
      ? [
          {
            id,
            b: token(WAR_SIZES[id], SIZE_WORD[id], "wt-size gm-size", () => {
              choices.setSize(id);
              picked = Math.min(picked, choices.players - 1);
              render();
            }),
          },
        ]
      : [],
  );
  for (const { id, b } of sizes)
    setTip(
      b,
      `${MAP_SIZE_INFO[id].label}, up to ${MAP_SIZE_INFO[id].players[1]} players`,
    );
  const waters = WATER_MODES.map((id) => {
    const b = token(WAR_WATERS[id], WATER_WORD[id], "wt-water", () => {
      if (choices.setWater(id)) render();
    });
    b.dataset["water"] = id;
    b.setAttribute("aria-label", WATER_INFO[id].label);
    setTip(b, () =>
      waterModesFor(choices.size).includes(id)
        ? WATER_INFO[id].blurb
        : `${WATER_INFO[id].label} needs a Medium or larger map.`,
    );
    return { id, b };
  });
  const seed = el("input.wt-seed");
  seed.type = "text";
  seed.inputMode = "numeric";
  seed.value = choices.seedText;
  seed.setAttribute("aria-label", "Map seed");
  seed.addEventListener("input", () => {
    choices.seedText = seed.value;
    renderRandom();
  });
  seed.addEventListener("keydown", (e) => {
    if (e.key === "Enter") on.start();
  });
  const another = token(WAR_TABLE.dice, "Another map", "wt-dice", () => {
    choices.seedText = String(randomSeed());
    seed.value = choices.seedText;
    renderRandom();
  });
  setTip(another, "Draw another land");
  const quill = token(WAR_TABLE.quill, "Seed", "wt-quill", () => {
    seed.hidden = !seed.hidden;
    quill.setAttribute("aria-expanded", String(!seed.hidden));
    if (!seed.hidden) seed.select();
  });
  setTip(
    quill,
    "The number this land is drawn from: the same number, the same land",
  );
  seed.hidden = true;
  quill.setAttribute("aria-expanded", "false");
  const row = (name: string, ...of: HTMLElement[]): HTMLElement => {
    const box = el("div.wt-row", ...of);
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", name);
    return box;
  };
  const waterRow = row("Water", ...waters.map((w) => w.b));
  waterRow.classList.add("gm-water");
  const random = el(
    "div.wt-random",
    row("Map size", ...sizes.map((s) => s.b)),
    waterRow,
    el("div.wt-row.wt-draw", another, quill),
    seed,
  );
  const storyName = el("h2");
  const storyHint = el("p.wt-hint");
  const storyText = el("p.wt-story-text");
  const story = el("div.wt-story", storyName, storyHint, storyText);
  const renderScroll = (): void => {
    const def = choices.map;
    random.hidden = def !== undefined;
    story.hidden = def === undefined;
    storyName.textContent = def?.name ?? "";
    storyHint.textContent = def === undefined ? "" : namedMapHint(def);
    storyText.textContent = def?.intro ?? "";
    for (const { id, b } of sizes) select(b, id === choices.size);
    const offered = waterModesFor(choices.size);
    for (const { id, b } of waters) {
      select(b, id === choices.water);
      b.setAttribute("aria-disabled", String(!offered.includes(id)));
    }
  };

  // ------------------------------------------------ the computer, Start
  const levels = DIFFICULTIES.map((id) => {
    const b = token(
      WAR_LEVELS[id],
      DIFFICULTY_INFO[id].name,
      "wt-level",
      () => {
        choices.difficulty = id;
        renderLevels();
      },
    );
    setTip(b, DIFFICULTY_INFO[id].blurb);
    return { id, b };
  });
  const renderLevels = (): void => {
    for (const { id, b } of levels) select(b, id === choices.difficulty);
  };
  const wheel = token(WAR_TABLE.wheel, "Magic", "wt-wheel mw-open", () => {
    const { human, factions } = choices.seating;
    const mine = factions[human];
    void openMagicWheel(
      mine === undefined || mine === "random" ? {} : { faction: mine },
    );
  });
  setTip(wheel, "The five schools of magic, and which each faction learns");
  const start = el(
    "button.wt-start.gm-primary",
    painted(WAR_TABLE.start),
    el("span", "Start"),
  );
  start.type = "button";
  start.addEventListener("click", () => on.start());
  const back = el("button.gm-btn.ps-close.wt-close", painted(SCENE_CLOSE));
  back.type = "button";
  back.setAttribute("aria-label", "Back to the title");
  back.addEventListener("click", () => on.back());

  const status = el("p.wt-status.gm-menu-status");
  status.setAttribute("role", "status");
  const levelRow = row("Computer players", ...levels.map((l) => l.b));
  levelRow.classList.add("wt-levels");
  const title = el("h1.wt-title", "New game");
  const stage = el(
    "div.wt-stage.ps-stage",
    title,
    cloth,
    seatRow.root,
    landBox,
    line,
    demoLine,
    maps,
    el("div.wt-sheet", painted(WAR_TABLE.sheet), mapBox),
    el("div.wt-scroll", painted(WAR_TABLE.scroll), random, story),
    levelRow,
    wheel,
    start,
    status,
    back,
  );
  const wood = el("div.wt-wood");
  wood.style.backgroundImage = `url("${paintedUrl(WAR_TABLE.wood, import.meta.env.BASE_URL)}")`;
  const root = el("div.wt.ps-backdrop", wood, stage);

  const render = (): void => {
    for (const { id, b } of mapButtons) select(b, id === choices.mapId);
    const def = choices.map;
    renderScroll();
    if (def === undefined) {
      layRandom();
      renderRandom();
    } else {
      mapBox.classList.add("wt-waiting");
      void posterCells(def)
        .then((cells) => {
          if (choices.map !== def) return;
          lay(
            cells,
            (MAP_STARTS as Record<string, PosterStarts>)[def.id] ?? [],
          );
        })
        .catch(() => {
          if (choices.map === def) bare();
        });
    }
    renderPlayers();
  };
  render();
  renderLevels();

  const fit = (): void => {
    const scale = stageScale(
      { w: innerWidth, h: innerHeight },
      WAR_STAGE,
      devicePixelRatio,
    );
    root.style.setProperty("--ps-scale", String(scale));
    root.classList.toggle("ps-shrunk", scale < 1);
  };
  fit();
  window.addEventListener("resize", fit);
  const keys = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || modalOpen() || root.closest("[inert]") !== null)
      return;
    e.preventDefault();
    on.back();
  };
  window.addEventListener("keydown", keys);

  return {
    root,
    say: (text) => {
      status.textContent = text;
    },
    focus: () => start.focus({ preventScroll: true }),
    close: () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", keys);
      randomMaps.close();
      closeTips();
      root.remove();
    },
  };
}
