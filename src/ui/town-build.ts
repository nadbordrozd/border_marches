/**
 * The Build dialog (bead border_marches-bzc.275): over the dimmed town, one
 * card per building family in fixed, labelled groups (town-hall.ts
 * `buildGroups`), each with its picture and a plain line ("Build", "Needs 5
 * more wood", "Built"); beside them the chosen building with its effect,
 * cost, needs and one big button. The button builds, or says why it cannot,
 * or opens what the building is for (Recruit, the Tavern ...). Enter and a
 * double click build; the arrow keys move between the cards.
 *
 * The dialog changes nothing itself: it answers with what the player chose
 * and the town screen does it.
 */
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
import { hideTip, setTip, tipCard } from "./tooltip.ts";
import { guildDialog, guildLevelPane } from "./town-guild.ts";
import {
  buildLine,
  cardEffect,
  cardOf,
  cardStage,
  firstChoice,
  shortfall,
  townBuildGroups,
} from "./town-hall.ts";
import type { BuildCard, BuildLine } from "./town-hall.ts";
import { growthLine } from "./town-dwellings.ts";
import { buildingOnLand } from "./town-panorama.ts";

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
  if (line.tone === "wait")
    return { label: "Built today: come back tomorrow", choice: null };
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
  const sprite = buildingSprite(faction, id);
  const art = sprite ?? buildingArt(faction, id);
  if (art === null) return null;
  return img(
    art.key,
    sprite === null ? "gm-build-img gm-build-img-small" : "gm-build-img",
  );
}

/** The line's words with their mark (a tick on what stands). */
function lineView(line: BuildLine, prefix = ""): HTMLElement {
  return el(
    `span.gm-build-line.gm-build-${line.tone}`,
    `${prefix}${line.text}`,
  );
}

/**
 * One family's card: the level it offers, its level pips, its line and, on
 * a dwelling with a Drill, the Drill's own line under it. A wide card
 * stands its words beside the picture and adds the effect.
 */
function cardView(
  state: GameState,
  town: TownState,
  card: BuildCard,
  wide: boolean,
  pick: (id: BuildingId) => void,
  build: (id: BuildingId) => void,
): HTMLElement {
  const name = (id: BuildingId): string =>
    buildingDef(town.faction, id)?.name ?? id;
  const wire = (b: HTMLButtonElement, id: BuildingId): void => {
    const def = buildingDef(town.faction, id);
    const line = buildLine(state, town.id, id);
    b.type = "button";
    b.dataset["building"] = id;
    b.dataset["tone"] = line.tone;
    b.setAttribute("aria-label", `${name(id)}: ${line.text}`);
    b.setAttribute("aria-pressed", "false");
    if (def !== undefined)
      setTip(b, () => tipCard(def.name, [def.effect, lineView(line)]));
    b.addEventListener("click", () => pick(id));
    // From the keyboard, moving onto a card is choosing it.
    b.addEventListener("focus", () => {
      if (b.matches(":focus-visible")) pick(id);
    });
    b.addEventListener("dblclick", () => build(id));
  };

  const id = cardStage(card, town.buildings);
  const line = buildLine(state, town.id, id);
  const def = buildingDef(town.faction, id);
  const pic = el("span.gm-build-pic", buildingPicture(town.faction, id));
  if (card.creature !== null)
    pic.append(
      img(`portrait-${getCreature(card.creature).sprite}`, "gm-build-creature"),
    );
  if (card.stages.length > 1) {
    const pips = el("span.gm-build-pips");
    for (const s of card.stages)
      pips.append(
        el(`i${town.buildings.includes(s) ? ".gm-build-pip-on" : ""}`),
      );
    pic.append(pips);
  }
  const main = el(
    "button.gm-build-main",
    pic,
    el(
      "span.gm-build-words",
      el("span.gm-build-name", name(id)),
      lineView(line),
      wide
        ? el("span.gm-build-does", def === undefined ? "" : cardEffect(def))
        : null,
    ),
  );
  wire(main, id);
  const box = el(`div.gm-build-card.gm-build-is-${line.tone}`, main);
  if (card.drill !== null) {
    const drill = el(
      "button.gm-build-drill",
      el("span.gm-build-drill-name", name(card.drill)),
      lineView(buildLine(state, town.id, card.drill)),
    );
    wire(drill, card.drill);
    box.append(drill);
  }
  return box;
}

/** What it costs, a line per resource, with what is missing in red. */
function costRows(
  state: GameState,
  town: TownState,
  def: BuildingDef,
): HTMLElement {
  const have = state.players.find((p) => p.id === town.owner)?.resources;
  const lack = have === undefined ? [] : shortfall(def.cost, have);
  const rows = RESOURCE_IDS.filter((r) => (def.cost[r] ?? 0) > 0).map((r) => {
    const short = lack.find((l) => l.resource === r);
    const row = el(
      "div.gm-build-cost",
      resourceIcon(r, "gm-cost-icon"),
      el("b", String(def.cost[r] ?? 0)),
      el(
        "span",
        short === undefined
          ? RESOURCE_NAMES[r].toLowerCase()
          : `${short.amount} short`,
      ),
    );
    if (short !== undefined) row.classList.add("gm-short");
    return row;
  });
  return el(
    "div.gm-build-costs",
    ...(rows.length > 0
      ? rows
      : [el("div", def.needsKeystone === true ? "The Keystone" : "Free")]),
  );
}

/** Two rows of facts share this shape: a small heading and its content. */
function fact(label: string, content: Node): HTMLElement {
  return el("div.gm-build-fact", el("h4", label), content);
}

/** The chosen building: what it is, what it takes, what it opens. */
function detailView(
  state: GameState,
  town: TownState,
  id: BuildingId,
  card: BuildCard | undefined,
  pick: (id: BuildingId) => void,
): HTMLElement {
  const pane = el("div.gm-build-detail-text");
  const def = buildingDef(town.faction, id);
  if (def === undefined) return pane;
  const built = town.buildings.includes(id);
  const name = (b: BuildingId): string =>
    buildingDef(town.faction, b)?.name ?? b;
  const link = (b: BuildingId, cls: string): HTMLButtonElement =>
    button(name(b), () => pick(b), `gm-build-link ${cls}`);
  pane.dataset["building"] = id;
  pane.append(el("h3.gm-build-title", def.name));

  // The family's other levels, or the dwelling and its Drill.
  const family = [
    ...(card?.stages ?? []),
    ...(card !== undefined && card.drill !== null ? [card.drill] : []),
  ];
  if (family.length > 1) {
    const levels = (card?.stages.length ?? 0) > 1;
    const row = el("div.gm-build-levels");
    family.forEach((s, i) => {
      const b = button(
        levels ? `Level ${i + 1}` : i === 0 ? "Dwelling" : "Drill",
        () => pick(s),
        "gm-build-level",
      );
      if (town.buildings.includes(s)) b.classList.add("gm-build-level-built");
      if (s === id) b.classList.add("gm-selected");
      b.setAttribute(
        "aria-label",
        `${name(s)}${town.buildings.includes(s) ? ", built" : ""}`,
      );
      row.append(b);
    });
    pane.append(row);
  }

  const land = buildingOnLand(town.faction, id);
  const view =
    def.guildLevel === undefined
      ? null
      : guildView(state, town, heroInTownOf(state, town));
  if (land !== null && view === null) pane.append(land);
  pane.append(el("p.gm-build-effect", def.effect));
  if (def.fortLevel !== undefined)
    pane.append(el("p.gm-build-note", siegeWorksText(def.fortLevel)));
  if (def.dwelling !== undefined) {
    const c = getCreature(def.dwelling);
    const line = el(
      "p.gm-build-note.gm-build-creature-line",
      img(`portrait-${c.sprite}`),
      `${c.plural}, tier ${c.tier}: ${growthLine(town, c.id)}`,
    );
    setTip(line, () => creatureTip(c.id));
    pane.append(line);
  }
  // A guild level: its spells and where each stands for the hero here
  // (bead bzc.81); the whole guild opens from the link.
  if (view !== null && def.guildLevel !== undefined)
    pane.append(
      guildLevelPane(view, def.guildLevel),
      button(
        "See the whole guild",
        () => void guildDialog(town, view),
        "gm-build-link gm-build-guild",
      ),
    );

  if (!built) {
    pane.append(fact("Cost", costRows(state, town, def)));
    if (def.requires.length > 0)
      pane.append(
        fact(
          "Needs",
          el(
            "div.gm-build-links",
            ...def.requires.map((r) =>
              link(
                r,
                town.buildings.includes(r)
                  ? "gm-build-met"
                  : "gm-build-missing",
              ),
            ),
          ),
        ),
      );
  }
  if (built && def.harbour === "shipyard")
    pane.append(fact("A ship costs", costView(shipPrice(state, town.id))));
  const opens = unlockedBy(town.faction, id).filter(
    (u) =>
      !town.buildings.includes(u) && buildingShown(state.map, town.faction, u),
  );
  if (opens.length > 0)
    pane.append(
      fact("Opens", el("div.gm-build-links", ...opens.map((u) => link(u, "")))),
    );
  return pane;
}

/** The dialog's body, with the hooks the shell wires up (unit-tested). */
export interface BuildBody {
  readonly body: HTMLElement;
  /** Where the big button goes: the foot of the detail pane. */
  readonly foot: HTMLElement;
  chosen(): BuildingId | null;
}

/**
 * The cards beside the chosen building. `onChoose` hears every selection
 * (the big button follows it); `onBuild` a double click on a building that
 * can go up now.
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
  const text = el("div.gm-build-text");
  const foot = el("div.gm-build-foot");
  const buttons: HTMLButtonElement[] = [];
  const cards = new Map<BuildCard, HTMLElement>();

  const pick = (id: BuildingId): void => {
    if (id === chosen) return;
    chosen = id;
    const card = cardOf(groups, id);
    for (const [c, node] of cards) {
      node.classList.toggle("gm-selected", c === card);
      node.classList.toggle(
        "gm-build-drill-chosen",
        c === card && card.drill === id,
      );
    }
    for (const b of buttons) {
      const mine = b.dataset["building"];
      const on =
        mine === id ||
        // A lower or higher level is shown: its card stays the chosen one.
        (card !== undefined &&
          card.drill !== id &&
          mine === cardStage(card, town.buildings));
      b.setAttribute("aria-pressed", String(on));
    }
    text.replaceChildren(detailView(state, town, id, card, pick));
    onChoose(id);
  };
  const build = (id: BuildingId): void => {
    if (buildStatus(state, town.id, id) === "ok") onBuild(id);
  };

  const grid = el("div.gm-build-groups");
  for (const g of groups) {
    const row = el("div.gm-build-row");
    // Inland the special buildings have a row to themselves, twice as wide:
    // room to say what each does.
    const wide =
      g.id === "specials" && !groups.some((other) => other.id === "harbour");
    for (const c of g.cards) {
      const node = cardView(state, town, c, wide, pick, build);
      cards.set(c, node);
      for (const b of node.children)
        if (b.tagName === "BUTTON") buttons.push(b as HTMLButtonElement);
      row.append(node);
    }
    const box = el("section.gm-build-group", el("h4", g.label), row);
    box.dataset["group"] = g.id;
    box.dataset["cards"] = String(g.cards.length);
    if (wide) box.classList.add("gm-build-wide");
    grid.append(box);
  }
  // From the keyboard the focus is the choice, and the detail says all its
  // card would: no card over the neighbours.
  grid.addEventListener("focusin", () => hideTip());
  grid.addEventListener("keydown", (e) => {
    const next = arrowTarget(
      buttons.map((b) => b.getBoundingClientRect()),
      buttons.indexOf(document.activeElement as HTMLButtonElement),
      e.key,
    );
    const to = next === null ? undefined : buttons[next];
    if (to === undefined) return;
    e.preventDefault();
    to.focus();
    const id = to.dataset["building"];
    if (id !== undefined) pick(id);
  });

  const first = start ?? firstChoice(state, town, groups);
  if (first !== null) pick(first);
  return {
    body: el("div.gm-build", grid, el("aside.gm-build-detail", text, foot)),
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
  if (isDemo(state))
    return "A demo map: this town can put up any number of buildings a day.";
  return town.builtToday
    ? "This town has built today. The next building can go up tomorrow."
    : "Each town can raise one building a day.";
}

/**
 * Opens the dialog on building `start` (else on the first one worth
 * building) and answers with what to do next.
 */
export async function openBuildDialog(
  state: GameState,
  town: TownState,
  start: BuildingId | null,
  onOpen: (close: () => void) => void = () => {},
): Promise<BuildChoice | null> {
  /** The big button's value: what it does follows the chosen building. */
  const answer: { choice: BuildChoice | null } = { choice: null };
  let act: HTMLButtonElement | null = null;
  const label = el("span");
  const parts = buildBody(
    state,
    town,
    start,
    (id) => {
      const action = buildAction(state, town, id);
      answer.choice = action.choice;
      label.textContent = action.label;
      if (act !== null) act.disabled = action.choice === null;
    },
    () => act?.click(),
  );
  const result = await modal<{ choice: BuildChoice | null } | null>({
    title: `Build in ${town.name}`,
    className: "gm-build-dialog",
    sentence: buildRule(state, town),
    body: parts.body,
    buttons: [
      { label: "", value: answer, primary: true },
      { label: "Close", value: null },
    ],
    cancel: null,
    onOpen: ([main, close]) => {
      if (main === undefined || close === undefined) return;
      act = main;
      main.prepend(label);
      main.disabled = answer.choice === null;
      main.classList.add("gm-build-act");
      parts.foot.append(main);
      close.classList.add("gm-build-close");
      // The chosen card has the focus: the arrows move on from it.
      const chosen = parts.body.querySelector<HTMLElement>(
        `button[data-building="${parts.chosen() ?? ""}"]`,
      );
      (chosen ?? main).focus();
      onOpen(() => close.click());
    },
  });
  hideTip();
  return result?.choice ?? null;
}
