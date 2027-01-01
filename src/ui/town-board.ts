/**
 * The board on the builder's table (bead border_marches-bzc.322.14,
 * docs/art/classes/ui.md): every building the town can have, as a tile in
 * its fixed place: the town's levelled buildings beside the economy, the
 * creatures by tier with their Drills under them, the specials beside the
 * harbour. A tile says without pointing what it is, what it costs and how
 * it stands: a hammer sign and "Build today", what is short, what it needs,
 * or a tick. What the chosen building waits for is numbered on the board in
 * the order it has to go up.
 *
 * {@link boardGroups} is the pure part.
 */
import { buildingArt } from "../assets/town-art.ts";
import { PLOT_SIGN } from "../assets/town-panorama.ts";
import { BUILDER } from "../assets/painted-ui.ts";
import { townDock } from "../core/game/index.ts";
import type { GameState, TownState } from "../core/game/index.ts";
import { RESOURCE_IDS } from "../data/economy.ts";
import { buildingDef } from "../data/factions.ts";
import type { BuildingDef, BuildingId } from "../data/types.ts";
import { el, img, resourceIcon } from "./dom.ts";
import { painted } from "./painted-scene.ts";
import { hideTip, setTip, type TipBody } from "./tooltip.ts";
import {
  buildLine,
  cardStage,
  roadTo,
  shortfall,
  townBuildGroups,
  type BuildGroupId,
  type BuildLine,
} from "./town-hall.ts";

/** One tile: a building, or the levels of one. */
export interface BoardTile {
  /** What the tile offers: the next level, else what stands. */
  readonly building: BuildingId;
  /** Its levels in this game, lowest first; one for most. */
  readonly stages: readonly BuildingId[];
  /** The highest level that stands, or null. */
  readonly stands: BuildingId | null;
  readonly line: BuildLine;
  /** How many buildings it waits for directly. */
  readonly needs: number;
  /** What `building` is short of, when that alone is in the way. */
  readonly short: ReturnType<typeof shortfall>;
}

/** A place on the board: a tile, and the Drill that hangs under it. */
export interface BoardPlace {
  readonly tile: BoardTile;
  readonly drill: BoardTile | null;
}

export interface BoardGroup {
  readonly id: BuildGroupId;
  readonly label: string;
  readonly places: readonly BoardPlace[];
}

/** The board of a town; no harbour where the town has no dock. */
export function boardGroups(state: GameState, town: TownState): BoardGroup[] {
  const have = state.players.find((p) => p.id === town.owner)?.resources;
  const tile = (stages: readonly BuildingId[], id: BuildingId): BoardTile => {
    const line = buildLine(state, town.id, id);
    const def = buildingDef(town.faction, id);
    return {
      building: id,
      stages,
      stands: stages.filter((s) => town.buildings.includes(s)).at(-1) ?? null,
      line,
      needs: (def?.requires ?? []).filter((r) => !town.buildings.includes(r))
        .length,
      short:
        line.tone === "short" && def !== undefined && have !== undefined
          ? shortfall(def.cost, have)
          : [],
    };
  };
  return townBuildGroups(state, town)
    .filter((g) => g.id !== "harbour" || townDock(state.map, town.id) !== null)
    .map(({ id, label, cards }) => ({
      id,
      label,
      places: cards.map((c) => ({
        tile: tile(c.stages, cardStage(c, town.buildings)),
        drill: c.drill === null ? null : tile([c.drill], c.drill),
      })),
    }));
}

/** Every tile of the board, in reading order, each Drill after its dwelling. */
export function boardTiles(groups: readonly BoardGroup[]): BoardTile[] {
  return groups
    .flatMap((g) => g.places)
    .flatMap((p) => (p.drill === null ? [p.tile] : [p.tile, p.drill]));
}

// ------------------------------------------------------------- the signs

/** A padlock and a tick, drawn a pixel to a dot. */
const SIGNS = {
  lock: [
    "....#####....",
    "...#ooooo#...",
    "..#oo###oo#..",
    "..#o#...#o#..",
    "..#o#...#o#..",
    ".###########.",
    "#oooooooooo+#",
    "#oooo###ooo+#",
    "#oooo###ooo+#",
    "#ooooo#oooo+#",
    "#ooooo#oooo+#",
    "#+++++++++++#",
    ".###########.",
  ],
  tick: [
    "...........##.",
    "..........#oo#",
    ".........#oo+#",
    "........#oo+#.",
    ".##....#oo+#..",
    "#oo#..#oo+#...",
    "#ooo##oo+#....",
    ".#ooooo+#.....",
    "..#ooo+#......",
    "...#o+#.......",
    "....##........",
  ],
} as const;

const SIGN_INK: Readonly<Record<string, string>> = {
  "#": "#1c0f08",
  o: "#ffcf5c",
  "+": "#b9822f",
};

function sign(name: keyof typeof SIGNS): HTMLElement {
  const rows = SIGNS[name];
  const canvas = el(`canvas.bb-${name}`);
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx =
    typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  if (ctx !== null)
    rows.forEach((row, y) =>
      [...row].forEach((dot, x) => {
        if (dot === ".") return;
        ctx.fillStyle = SIGN_INK[dot] ?? "";
        ctx.fillRect(x, y, 1, 1);
      }),
    );
  return canvas;
}

// -------------------------------------------------------------- the tiles

/** The longest line of words that fits a tile beside its sign. */
const LONGEST = 19;
/** A longer name is written smaller. */
const LONG_NAME = 18;

/** What a tile says of its state; what is short goes in as icons instead. */
export function tileWords({
  line,
  needs,
}: Pick<BoardTile, "line" | "needs">): string {
  if (line.tone === "can") return "Build today";
  if (line.text.length <= LONGEST) return line.text;
  // "Needs Corpse-Candle Tower": the padlock before it says "needs".
  const bare = line.text.replace(/^Needs /, "");
  return needs > 1 || bare.length > LONGEST ? `Needs ${needs} buildings` : bare;
}

function icon(r: (typeof RESOURCE_IDS)[number]): HTMLElement {
  const image = resourceIcon(r, "gm-cost-icon");
  // The tile's own card tells it.
  image.removeAttribute("title");
  return image;
}

/** The price, a resource to a line; what there is too little of in red. */
function priceSlip(def: BuildingDef, tile: BoardTile): HTMLElement {
  const slip = el("span.bb-price");
  for (const r of RESOURCE_IDS) {
    const n = def.cost[r] ?? 0;
    if (n === 0) continue;
    const part = el("span.bb-cost", icon(r), el("b", String(n)));
    if (tile.short.some((s) => s.resource === r)) part.classList.add("bb-lack");
    slip.append(part);
  }
  if (slip.childElementCount === 0)
    slip.append(el("b", def.needsKeystone === true ? "Keystone" : "Free"));
  return slip;
}

function stateLine(tile: BoardTile): HTMLElement {
  const { tone } = tile.line;
  const line = el("span.bb-state");
  if (tone === "short")
    line.append(
      ...tile.short.map((s) =>
        el("span.bb-cost", icon(s.resource), String(s.amount)),
      ),
      // Four of them fill the line.
      ...(tile.short.length < 4 ? ["short"] : []),
    );
  else {
    if (tone === "locked") line.append(sign("lock"));
    if (tone === "built") line.append(sign("tick"));
    line.append(el("span", tileWords(tile)));
  }
  return line;
}

function tileButton(
  town: TownState,
  tile: BoardTile,
  drill: boolean,
): HTMLButtonElement {
  const { tone, text } = tile.line;
  const def = buildingDef(town.faction, tile.building);
  const name = def?.name ?? tile.building;
  const card = el("span.bb-card");
  if (tone !== "built") card.append(painted(BUILDER.card));
  const art = drill ? null : buildingArt(town.faction, tile.building);
  if (art !== null) card.append(img(art.key, "bb-picture"));
  if (tone !== "built" && def !== undefined) card.append(priceSlip(def, tile));
  if (tone === "can" || tone === "wait")
    card.append(img(PLOT_SIGN.key, "bb-hammer"));
  if (tile.stages.length > 1)
    card.append(
      el(
        "span.bb-pips",
        ...tile.stages.map((s) =>
          el(`i${town.buildings.includes(s) ? ".bb-pip-on" : ""}`),
        ),
      ),
    );
  const label = el("b.bb-name", name);
  label.classList.toggle("bb-long", name.length > LONG_NAME);
  const button = el(
    "button.gm-build-main.bb-tile",
    card,
    el("span.bb-plate", label, stateLine(tile)),
    el("span.bb-seals"),
  );
  button.type = "button";
  if (drill) button.classList.add("bb-drill");
  button.dataset["building"] = tile.building;
  button.dataset["tone"] = tone;
  if (tile.stands !== null) button.dataset["stands"] = tile.stands;
  button.setAttribute("aria-label", `${name}: ${text}`);
  button.setAttribute("aria-pressed", "false");
  return button;
}

export interface BoardView {
  readonly root: HTMLElement;
  /** The tiles' buttons, in reading order. */
  readonly buttons: readonly HTMLButtonElement[];
  /** Marks the tile of `id` and numbers what has to go up before it. */
  choose(id: BuildingId): void;
}

export interface BoardOptions {
  readonly tip: (id: BuildingId) => TipBody;
  readonly onPick: (id: BuildingId) => void;
  readonly onBuild: (id: BuildingId) => void;
}

/** The board with its tiles as buttons. */
export function boardView(
  state: GameState,
  town: TownState,
  { tip, onPick, onBuild }: BoardOptions,
): BoardView {
  const groups = boardGroups(state, town);
  const tiles: Array<{ tile: BoardTile; button: HTMLButtonElement }> = [];
  const place = (tile: BoardTile, drill: boolean): HTMLButtonElement => {
    const button = tileButton(town, tile, drill);
    const id = tile.building;
    setTip(button, () => tip(id));
    button.addEventListener("click", () => onPick(id));
    // From the keyboard, moving onto a tile is choosing it.
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) onPick(id);
    });
    button.addEventListener("dblclick", () => onBuild(id));
    tiles.push({ tile, button });
    return button;
  };
  const root = el(
    "div.bb",
    painted(BUILDER.board),
    ...groups.map((g) => {
      const box = el(
        `section.bb-group.bb-${g.id}`,
        el("h4", g.label),
        ...g.places.map((p) =>
          el(
            "div.bb-place",
            place(p.tile, false),
            p.drill === null ? null : place(p.drill, true),
          ),
        ),
      );
      box.setAttribute("aria-label", g.label);
      return box;
    }),
    // No sea here: the harbour's places are closed.
    groups.some((g) => g.id === "harbour")
      ? null
      : painted(BUILDER.panel, "bb-panel"),
  );
  // From the keyboard the focus is the choice, and the scroll says all the
  // card would: no card over the board.
  root.addEventListener("focusin", () => hideTip());
  return {
    root,
    buttons: tiles.map((t) => t.button),
    choose: (id) => {
      const before = roadTo(town, id).slice(0, -1);
      for (const { tile, button } of tiles) {
        const chosen = tile.stages.includes(id);
        button.setAttribute("aria-pressed", String(chosen));
        button.classList.toggle("gm-selected", chosen);
        const steps = before.flatMap((b, i) =>
          tile.stages.includes(b) ? [i + 1] : [],
        );
        button.classList.toggle("bb-needed", steps.length > 0);
        button
          .querySelector(".bb-seals")
          ?.replaceChildren(...steps.map((n) => el("i.bb-seal", String(n))));
      }
    },
  };
}
