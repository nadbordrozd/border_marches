/**
 * The Build window (beads border_marches-bzc.275, bzc.322.14): the builder's
 * table, a painted scene (docs/art/classes/ui.md). On it stands the board
 * (town-board.ts) with a tile for every building of the town, in groups:
 * its name, its price and whether it can go up today. Under it a scroll
 * tells the chosen building: what it does, all that has to be built before
 * it with the price of the whole, and what it opens; beside it stand its
 * price against the treasury and the one red plaque. The plaque builds, or
 * says why it cannot, or opens what the building is for (Recruit, the
 * Tavern ...). Enter and a double click build; the arrow keys move over the
 * board.
 *
 * The window changes nothing itself: it answers with what the player chose
 * and the town screen does it.
 */
import { BUILDER, WAR_TABLE } from "../assets/painted-ui.ts";
import { buildingArt } from "../assets/town-art.ts";
import { buildingSprite } from "../assets/town-panorama.ts";
import {
  buildingShown,
  buildStatus,
  heroInTownOf,
  isDemo,
  shipBuyReason,
  shipBuyStatus,
  shipPrice,
} from "../core/game/index.ts";
import type { GameState, TownState } from "../core/game/index.ts";
import { getCreature } from "../data/creatures.ts";
import { RESOURCE_IDS, RESOURCE_NAMES } from "../data/economy.ts";
import { buildingDef } from "../data/factions.ts";
import type { BuildingDef, BuildingId, CreatureId } from "../data/types.ts";
import { siegeWorksText } from "../core/battle/siege.ts";
import { button, costView, el, img, modal, resourceIcon } from "./dom.ts";
import { guildView } from "./guild-learning.ts";
import { creatureTip, unlockedBy } from "./info-tips.ts";
import { fitTitle } from "./painted-book.ts";
import { enterScene, painted } from "./painted-scene.ts";
import { hideTip, setTip, tipCard } from "./tooltip.ts";
import { growthLine } from "./town-dwellings.ts";
import { boardView } from "./town-board.ts";
import { guildDialog, guildLevelPane } from "./town-guild.ts";
import {
  buildLine,
  cardOf,
  firstChoice,
  roadCost,
  roadTo,
  shortfall,
  townBuildGroups,
} from "./town-hall.ts";
import type { BuildCard } from "./town-hall.ts";
import "./muster.css";
import "./town-build.css";

/** What the player left the dialog to do; null: just closed it. */
export type BuildChoice =
  | { readonly kind: "build"; readonly id: BuildingId }
  | { readonly kind: "recruit"; readonly creature: CreatureId }
  | { readonly kind: "guild" | "tavern" | "market" | "ship" };

/** The big button for a building: its words, and what it does if enabled. */
export interface BuildAction {
  readonly label: string;
  readonly choice: BuildChoice | null;
}

/** What the big button does for building `id` now (pure, unit-tested). */
export function buildAction(
  state: GameState,
  town: TownState,
  id: BuildingId,
): BuildAction {
  const def = buildingDef(town.faction, id);
  const line = buildLine(state, town.id, id);
  if (line.tone === "can")
    return { label: "Build", choice: { kind: "build", id } };
  if (line.tone === "wait") return { label: "Tomorrow", choice: null };
  if (line.tone !== "built" || def === undefined)
    return { label: line.text, choice: null };
  if (def.dwelling !== undefined) {
    const n = town.dwellings[def.dwelling]?.available ?? 0;
    return n > 0
      ? {
          label: `Recruit ${getCreature(def.dwelling).plural} (${n})`,
          choice: { kind: "recruit", creature: def.dwelling },
        }
      : { label: "None left this week", choice: null };
  }
  if (def.guildLevel !== undefined)
    return { label: "Open the Magic Guild", choice: { kind: "guild" } };
  if (def.tavern === true)
    return { label: "Visit the Tavern", choice: { kind: "tavern" } };
  if (def.marketplace === true)
    return { label: "Trade resources", choice: { kind: "market" } };
  if (def.harbour === "shipyard") {
    const why = shipBuyReason(state, town.id, shipBuyStatus(state, town.id));
    return why === null
      ? { label: "Buy a ship", choice: { kind: "ship" } }
      : { label: why, choice: null };
  }
  return { label: "Already built", choice: null };
}

/** A building's picture: its panorama sprite, else the 64 px one. */
function buildingPicture(faction: string, id: BuildingId): HTMLElement | null {
  const art = buildingSprite(faction, id) ?? buildingArt(faction, id);
  return art === null ? null : img(art.key, "tb-picture");
}

/**
 * The price against the treasury: for each resource what the building costs
 * and, under it, what the player has or, in red, how much is short.
 */
function priceView(
  state: GameState,
  town: TownState,
  def: BuildingDef,
): HTMLElement {
  const have = state.players.find((p) => p.id === town.owner)?.resources;
  const cost = town.buildings.includes(def.id)
    ? def.harbour === "shipyard"
      ? shipPrice(state, town.id)
      : {}
    : def.cost;
  const lack = have === undefined ? [] : shortfall(cost, have);
  const box = el("div.tb-price");
  for (const r of RESOURCE_IDS) {
    const n = cost[r] ?? 0;
    const short = lack.find((l) => l.resource === r);
    const cell = el(
      "span.gm-build-cost",
      resourceIcon(r),
      el("b", n > 0 ? String(n) : "–"),
      el(
        "small",
        short === undefined ? `of ${have?.[r] ?? 0}` : `${short.amount} short`,
      ),
    );
    if (n === 0) cell.classList.add("tb-unasked");
    if (short !== undefined) cell.classList.add("gm-short");
    cell.setAttribute(
      "aria-label",
      `${RESOURCE_NAMES[r]}: costs ${n}, you have ${have?.[r] ?? 0}`,
    );
    box.append(cell);
  }
  return box;
}

/** A line of the scroll: a word and the buildings it names. */
function links(label: string, ...names: HTMLElement[]): HTMLElement {
  return el("p.tb-links", el("b", label), ...names);
}

/**
 * What a building still waits for: every step in the order it can go up,
 * with the numbers the board shows; null when nothing is in the way.
 */
function roadLine(
  before: readonly BuildingId[],
  def: BuildingDef,
  link: (b: BuildingId, cls: string) => HTMLButtonElement,
): HTMLElement | null {
  const key = def.needsKeystone === true;
  if (before.length === 0 && !key) return null;
  const line = links(
    "Needs",
    ...before.map((b, i) => {
      const step = link(b, "gm-build-missing");
      step.prepend(el("i.bb-seal", String(i + 1)));
      return step;
    }),
    ...(key ? [el("span.tb-key", "the Keystone")] : []),
  );
  line.classList.add("tb-road");
  return line;
}

/** The chosen building on the scroll: what it is, needs and opens. */
function detailView(
  state: GameState,
  town: TownState,
  id: BuildingId,
  card: BuildCard | undefined,
  pick: (id: BuildingId) => void,
): HTMLElement {
  const pane = el("div.tb-told");
  const def = buildingDef(town.faction, id);
  if (def === undefined) return pane;
  const built = town.buildings.includes(id);
  const name = (b: BuildingId): string =>
    buildingDef(town.faction, b)?.name ?? b;
  const link = (b: BuildingId, cls: string): HTMLButtonElement => {
    const node = button(name(b), () => pick(b), `gm-build-link ${cls}`);
    node.setAttribute("aria-label", `Show ${name(b)}`);
    return node;
  };
  pane.dataset["building"] = id;
  const head = el("header.tb-head", el("h3.gm-build-title", def.name));
  pane.append(head);

  const stages = card?.stages ?? [];
  if (stages.length > 1 && stages.includes(id)) {
    const row = el(
      "div.gm-build-levels",
      // The guild's name has its number.
      def.guildLevel === undefined ? el("span", "Level") : null,
    );
    stages.forEach((s, i) => {
      const up = town.buildings.includes(s);
      const b = button(String(i + 1), () => pick(s), "gm-build-level");
      if (up) b.classList.add("gm-build-level-built");
      if (s === id) b.classList.add("gm-selected");
      b.setAttribute("aria-label", `${name(s)}${up ? ", built" : ""}`);
      setTip(b, up ? `${name(s)}: built` : name(s));
      row.append(b);
    });
    head.append(row);
  }

  const view =
    def.guildLevel === undefined
      ? null
      : guildView(state, town, heroInTownOf(state, town));
  const picture = view === null ? buildingPicture(town.faction, id) : null;
  if (picture !== null) pane.append(el("div.tb-art", picture));
  else pane.classList.add("tb-wide");
  const words = el(
    "div.tb-words",
    el(
      "p.gm-build-effect",
      // The Keystone is named among the needs.
      def.effect.replace(/^Needs the Keystone\. /, ""),
      // A guild teaches the hero in the town.
      ...(view === null || view.hero === null
        ? []
        : [` · for ${view.hero.name}`]),
    ),
  );
  // How its walls work in a siege is a card of its own.
  if (def.fortLevel !== undefined) {
    const effect = words.querySelector<HTMLElement>(".gm-build-effect");
    effect?.classList.add("tb-more");
    if (effect !== null) setTip(effect, siegeWorksText(def.fortLevel));
  }
  if (def.dwelling !== undefined) {
    const c = getCreature(def.dwelling);
    // "Recruits Squires": their line says that and more.
    if (def.effect === `Recruits ${c.plural}`) words.replaceChildren();
    const line = el(
      "p.gm-build-note.gm-build-creature-line",
      img(`portrait-${c.sprite}`),
      el(
        "span",
        el("b", c.plural),
        `, tier ${c.tier}`,
        el("br"),
        growthLine(town, c.id),
      ),
    );
    setTip(line, () => creatureTip(c.id));
    words.append(line);
  }
  // A guild level: its spells and where each stands for the hero here
  // (bead bzc.81); the whole guild opens from the link.
  if (view !== null && def.guildLevel !== undefined) {
    const spells = guildLevelPane(view, def.guildLevel);
    // The sentence over them says it.
    spells.querySelector(".gm-guild-pane-head")?.remove();
    words.append(spells);
    words
      .querySelector(".gm-build-effect")
      ?.append(
        button(
          "See the whole guild",
          () => void guildDialog(town, view),
          "gm-build-link gm-build-guild",
        ),
      );
  }
  pane.append(words);
  const road = roadTo(town, id);
  const needs = built ? null : roadLine(road.slice(0, -1), def, link);
  if (needs !== null) words.append(needs);
  // The whole road's price, beside the name.
  if (road.length > 1)
    head.append(
      el(
        "span.tb-total",
        // Beside the levels there is room for the short words only.
        el("b", `All ${road.length}${stages.length > 1 ? "" : " together"}:`),
        costView(
          roadCost(town.faction, road),
          state.players.find((p) => p.id === town.owner)?.resources,
        ),
      ),
    );
  // Further off than the next step, what it opens can wait.
  const opens =
    needs !== null
      ? []
      : unlockedBy(town.faction, id).filter(
          (u) =>
            !stages.includes(u) &&
            !town.buildings.includes(u) &&
            buildingShown(state.map, town.faction, u),
        );
  if (opens.length > 0)
    words.append(links("Opens", ...opens.map((u) => link(u, ""))));
  return pane;
}

/** The window's body, with the hooks the shell wires up (unit-tested). */
export interface BuildBody {
  readonly body: HTMLElement;
  /** Where the red plaque goes. */
  readonly foot: HTMLElement;
  chosen(): BuildingId | null;
}

/**
 * The board over the chosen building. `onChoose` hears every selection (the
 * plaque follows it); `onBuild` a double click on a building that can go up
 * now.
 */
export function buildBody(
  state: GameState,
  town: TownState,
  start: BuildingId | null,
  onChoose: (id: BuildingId) => void,
  onBuild: (id: BuildingId) => void,
): BuildBody {
  const groups = townBuildGroups(state, town);
  let chosen: BuildingId | null = null;
  const told = el("section.tb-sheet", painted(BUILDER.sheet));
  told.setAttribute("aria-live", "polite");
  const price = el("div.tb-till");
  const foot = el("div.tb-act");

  const pick = (id: BuildingId): void => {
    if (id === chosen) return;
    chosen = id;
    board.choose(id);
    const def = buildingDef(town.faction, id);
    told.replaceChildren(
      painted(BUILDER.sheet),
      detailView(state, town, id, cardOf(groups, id), pick),
    );
    price.replaceChildren(
      ...(def === undefined ? [] : [priceView(state, town, def)]),
    );
    onChoose(id);
  };
  const board = boardView(state, town, {
    tip: (id) => {
      const def = buildingDef(town.faction, id);
      return def === undefined
        ? id
        : tipCard(def.name, [
            def.effect,
            el("div.gm-tip-line", buildLine(state, town.id, id).text),
          ]);
    },
    onPick: pick,
    onBuild: (id) => {
      if (buildStatus(state, town.id, id) === "ok") onBuild(id);
    },
  });
  board.root.addEventListener("keydown", (e) => {
    const next = arrowTarget(
      board.buttons.map((b) => b.getBoundingClientRect()),
      board.buttons.indexOf(document.activeElement as HTMLButtonElement),
      e.key,
    );
    const to = next === null ? undefined : board.buttons[next];
    if (to === undefined) return;
    e.preventDefault();
    to.focus();
    const id = to.dataset["building"];
    if (id !== undefined) pick(id);
  });

  const first = start ?? firstChoice(state, town, groups);
  if (first !== null) pick(first);
  return {
    body: el(
      "div.gm-build.tb",
      painted(BUILDER.desk, "tb-desk"),
      board.root,
      told,
      price,
      foot,
      el("p.tb-rule", buildRule(state, town)),
    ),
    foot,
    chosen: () => chosen,
  };
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The card an arrow key goes to from `from`: the nearest one lying that
 * way, straight ahead before sideways. Null for another key or none there.
 */
export function arrowTarget(
  boxes: readonly Box[],
  from: number,
  key: string,
): number | null {
  const dir = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[key];
  const here = boxes[from];
  if (dir === undefined || here === undefined) return null;
  const [dx = 0, dy = 0] = dir;
  const mid = (b: Box): [number, number] => [
    b.left + b.width / 2,
    b.top + b.height / 2,
  ];
  const [x, y] = mid(here);
  let best: { i: number; d: number } | null = null;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const [bx, by] = mid(b);
    const along = (bx - x) * dx + (by - y) * dy;
    const aside = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx);
    // Ahead by more than it is aside: a step that way, not a drift.
    if (along <= 1 || aside > along * 2) return;
    const d = along + 3 * aside;
    if (best === null || d < best.d) best = { i, d };
  });
  return (best as { i: number; d: number } | null)?.i ?? null;
}

/** How much this town can still build today, in one sentence. */
export function buildRule(state: GameState, town: TownState): string {
  if (isDemo(state)) return "A demo map: build as much as you like.";
  return town.builtToday
    ? "Built today. The next one tomorrow."
    : "Each town can raise one building a day.";
}

/**
 * Opens the window on building `start` (else on the first one worth
 * building) and answers with what to do next.
 */
export async function openBuildDialog(
  state: GameState,
  town: TownState,
  start: BuildingId | null,
  onOpen: (close: () => void) => void = () => {},
): Promise<BuildChoice | null> {
  /** The plaque's value: what it does follows the chosen building. */
  const answer: { choice: BuildChoice | null } = { choice: null };
  let act: HTMLButtonElement | null = null;
  const label = el("b");
  const parts = buildBody(
    state,
    town,
    start,
    (id) => {
      const action = buildAction(state, town, id);
      answer.choice = action.choice;
      label.textContent = action.label;
      label.classList.toggle("tb-long", action.label.length > 22);
      if (act !== null) act.disabled = action.choice === null;
    },
    () => act?.click(),
  );
  let leave: () => void = () => undefined;
  const result = await modal<{ choice: BuildChoice | null } | null>({
    title: `Build in ${town.name}`,
    className: "gm-build-dialog",
    body: parts.body,
    buttons: [
      { label: "", value: answer, primary: true },
      { label: "Close", value: null },
    ],
    cancel: null,
    onOpen: ([main, close]) => {
      if (main === undefined || close === undefined) return;
      act = main;
      main.className = "mu-act gm-build-act";
      main.replaceChildren(
        painted(WAR_TABLE.start),
        el("span.mu-act-word", label),
      );
      parts.foot.append(main);
      leave = enterScene(parts.body, close, BUILDER.desk, town.faction);
      fitTitle(parts.body.closest(".ps-stage"));
      main.disabled = answer.choice === null;
      // The chosen tile has the focus: the arrows move on from it.
      const chosen = parts.body.querySelector<HTMLElement>(
        ".gm-build-main.gm-selected",
      );
      (chosen ?? main).focus();
      onOpen(() => close.click());
    },
  });
  leave();
  hideTip();
  return result?.choice ?? null;
}
