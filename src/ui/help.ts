/**
 * Help (bead bzc.321.37): the painted book open at the first evening, six
 * steps in pictures, three in the town and three on the map. The leaf behind
 * lists the keys, or what a finger does. Opened by `?` and from the menu.
 *
 * The pictures are the game's own: the player's town, hero and creatures on
 * the land of their faction, at their own size.
 */
import { heroArt, unitArt } from "../assets/unit-art.ts";
import {
  armyLand,
  BATTLE_RAIL,
  BOOK_CHART,
  BOOK_CORNERS,
  OPEN_BOOK,
  paintedUrl,
} from "../assets/painted-ui.ts";
import { townArt } from "../assets/town-art.ts";
import type { FactionId } from "../data/types.ts";
import { dialog } from "./dialog.ts";
import { el, img, kbd, resourceIcon } from "./dom.ts";
import { turnLeaf } from "./painted-book.ts";
import { enterScene, painted, type StageSize } from "./painted-scene.ts";
import { factionShowcase } from "./seat-row.ts";
import { isTouch, touchCapable, touchDevice } from "./touch.ts";
import "./help.css";

/** The adventure screen's keys and the mouse: what they do on the map. */
const MAP_KEYS: ReadonlyArray<readonly [string, string]> = [
  ["Click", "Plan a path; click again to walk"],
  ["Right-click", "Keep a card open to read it"],
  ["Space", "Walk the planned path"],
  ["Esc", "Cancel the plan or the aimed spell"],
  ["H", "Next hero with movement left"],
  ["G", "Dig for treasure"],
  ["E", "End the turn"],
  ["Arrows", "Pan the map"],
  ["+ / -", "Zoom"],
];

/** The keys that open something. */
const SCREEN_KEYS: ReadonlyArray<readonly [string, string]> = [
  ["I", "Hero sheet"],
  ["T", "Town"],
  ["M", "Spellbook"],
  ["K", "Kingdom overview"],
  ["P", "Treasure map, once you have a piece"],
  ["L", "Adventure log"],
  ["O", "Menu: save, load, sound, quit"],
  ["?", "Help; again for this list"],
];

/** The touch controls (bead bzc.223). */
const FINGERS: ReadonlyArray<readonly [string, string]> = [
  ["Tap", "Show a cell: its card, the path and what a tap does"],
  ["Tap again", "Do it: walk, attack, visit, cast"],
  ["Long-press", "Keep the card of anything open"],
  ["Double-tap", "Open a town, a hero's sheet"],
  ["Drag", "Pan the map"],
  ["Pinch", "Zoom"],
];

export interface HelpStep {
  readonly id: "build" | "recruit" | "lead" | "mine" | "guard" | "turn";
  readonly name: string;
  readonly text: string;
}

/** The first evening: three steps in the town, three on the map. */
export function helpSteps(touch = false): HelpStep[] {
  return [
    {
      id: "build",
      name: "Build",
      text: "Click your town to open it. It builds one thing a day. The Town Hall first: twice the gold.",
    },
    {
      id: "recruit",
      name: "Recruit",
      text: "Creatures for hire wait in the town, new ones every week. Spend your gold on them.",
    },
    {
      id: "lead",
      name: "Lead them out",
      text: "With a hero in the town, Take all gives the hero every creature that waits there.",
    },
    {
      id: "mine",
      name: "Take a mine",
      text: "Click it to see the way, click again to ride. From then on it pays you every day.",
    },
    {
      id: "guard",
      name: "Weigh the fight",
      text: `${touch ? "Tap" : "Point at"} a guard: its card says who would win and what it would cost you.`,
    },
    {
      id: "turn",
      name: "End the turn",
      text: "All moved and built? The next day brings gold, and heroes can ride again.",
    },
  ];
}

const STAGE: StageSize = { w: 996, h: 612 };

/** Where each picture's strip of land begins: no two show the same bushes. */
const LAND_AT: Readonly<Record<HelpStep["id"], number>> = {
  build: 0,
  recruit: 150,
  lead: 300,
  mine: 450,
  guard: 600,
  turn: 80,
};

/** What stands in a step's picture, from left to right. */
function figures(
  id: HelpStep["id"],
  faction: FactionId,
  heroClass: string,
): HTMLElement[] {
  const [first = "squire", second = first] = factionShowcase(faction).creatures;
  const unit = (creature: string, more = ""): HTMLElement =>
    img(unitArt(creature).key, more);
  const hero = (): HTMLElement => img(heroArt(heroClass).key);
  switch (id) {
    case "build":
      return [img(townArt(faction, 1).key)];
    case "recruit":
      return [unit(first), unit(second), resourceIcon("gold", "hp-coin")];
    case "lead":
      return [unit(first), hero()];
    case "mine":
      return [
        img("map-object-ore-pit-grass"),
        el("span.hp-pays", resourceIcon("ore", "hp-coin"), "+2"),
      ];
    case "guard":
      return [
        el("span.hp-guard", unit("whipping-boy"), el("span.hp-count", "20")),
        el("b.hp-word.gm-odds-easy", "Easy victory"),
      ];
    case "turn":
      return [painted(BATTLE_RAIL.wait), resourceIcon("gold", "hp-coin")];
  }
}

function stepView(
  step: HelpStep,
  n: number,
  faction: FactionId,
  heroClass: string,
): HTMLElement {
  const land = el("div.hp-land", ...figures(step.id, faction, heroClass));
  land.dataset["step"] = step.id;
  // Inline: a stylesheet's url() is relative to the stylesheet (dom.ts).
  land.style.backgroundImage = `url("${paintedUrl(armyLand(faction), import.meta.env.BASE_URL)}")`;
  land.style.backgroundPosition = `-${LAND_AT[step.id]}px 0`;
  return el(
    "li.hp-step",
    land,
    el(
      "div.hp-words",
      el("h4.hp-name", `${n}. ${step.name}`),
      el("p.hp-text", step.text),
    ),
  );
}

function keyList(
  rows: ReadonlyArray<readonly [string, string]>,
  keys = true,
): HTMLElement {
  return el(
    "table.hp-keys",
    ...rows.map(([key, what]) =>
      el("tr", el("td", keys ? kbd(key) : el("b", key)), el("td", what)),
    ),
  );
}

/** One side of the open book: a heading and what stands under it. */
const side = (heading: string, ...under: Node[]): HTMLElement[] => [
  el("h3.hp-heading", heading),
  ...under.filter((n): n is HTMLElement => n instanceof HTMLElement),
];

/** The leaf of the keys: by finger the left page is the finger's. */
function keyPages(): readonly [HTMLElement[], HTMLElement[]] {
  if (!touchCapable())
    return [
      side("On the map", keyList(MAP_KEYS)),
      side("Open", keyList(SCREEN_KEYS)),
    ];
  // A tablet lists its keys once it has some (bead bzc.286).
  const keys = el(
    touchDevice() ? "div.bm-keys-only" : "div",
    ...side("Keyboard", keyList([...MAP_KEYS.slice(2), ...SCREEN_KEYS])),
  );
  const drawing = el("div.bm-touch-only", painted(BOOK_CHART, "hp-chart"));
  return [
    side("By finger", keyList(FINGERS, false)),
    touchDevice() ? [drawing, keys] : [keys],
  ];
}

/** Opens the book; resolves when it is shut. `faction` is the player's. */
export async function openHelp(
  faction: FactionId,
  heroClass: string,
): Promise<void> {
  const left = el("div.sb-page.sb-page-left");
  const right = el("div.sb-page.sb-page-right");
  const corner = (forwards: boolean): HTMLButtonElement => {
    const b = el(
      `button.sb-turn.sb-turn-${forwards ? "next" : "back"}`,
      painted(BOOK_CORNERS[forwards ? "next" : "back"], "sb-corner"),
      el(
        "span.hp-turn",
        forwards
          ? touchDevice()
            ? "What a finger does"
            : "Keys"
          : "The first evening",
      ),
    );
    b.type = "button";
    b.addEventListener("click", () => turn(forwards));
    return b;
  };
  const next = el("div.sb-foot", corner(true));
  const back = el("div.sb-foot", corner(false));
  const book = el(
    "div.sb-book.hp-book",
    painted(OPEN_BOOK.full, "sb-open"),
    left,
    right,
  );
  const fill = (keys: boolean): void => {
    book.dataset["leaf"] = keys ? "keys" : "steps";
    if (keys) {
      const [a, b] = keyPages();
      left.replaceChildren(...a, back);
      right.replaceChildren(...b);
      return;
    }
    const steps = helpSteps(isTouch()).map((s, i) =>
      stepView(s, i + 1, faction, heroClass),
    );
    left.replaceChildren(
      ...side("In your town", el("ol.hp-steps", ...steps.slice(0, 3))),
    );
    right.replaceChildren(
      ...side("On the map", el("ol.hp-steps", ...steps.slice(3))),
      next,
    );
  };
  function turn(forwards: boolean): void {
    if ((book.dataset["leaf"] === "keys") === forwards) return;
    fill(forwards);
    turnLeaf(book, forwards);
    book.querySelector<HTMLElement>(".sb-turn")?.focus();
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "ArrowRight" || e.key === "PageDown") turn(true);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") turn(false);
    else if (e.key === "?") turn(book.dataset["leaf"] !== "keys");
    else return;
    e.preventDefault();
  };
  fill(false);
  let leave = (): void => undefined;
  window.addEventListener("keydown", onKey);
  try {
    await dialog<null>({
      title: "How to play",
      className: "gm-help",
      body: book,
      buttons: [{ label: "Close", value: null }],
      cancel: null,
      onOpen: ([close]) => {
        leave = enterScene(book, close, STAGE, null);
      },
    });
  } finally {
    window.removeEventListener("keydown", onKey);
    leave();
  }
}
