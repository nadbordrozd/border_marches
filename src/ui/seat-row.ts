/**
 * The row of players on the war table (bead bzc.292), after the player
 * icons of Heroes II: one shield per seat in its player colour with the
 * faction's crest. The first click on another player's shield takes that
 * seat, the next ones change its faction (bead bzc.321.37); a right-click or
 * Shift-click on any shield goes to the faction before. The badge at its
 * foot says who plays the seat and takes it too.
 * Only the faction's name is written; the rest is in the hover cards. What a
 * map locks has a padlock and stays as it is.
 *
 * The rules are in seats.ts; this draws them and reports what was clicked.
 */
import { heroArt, unitArt } from "../assets/unit-art.ts";
import { CREATURES } from "../data/creatures.ts";
import { findFaction } from "../data/factions.ts";
import { playerColour } from "../data/players.ts";
import type { CreatureId, FactionId } from "../data/types.ts";
import { EMBLEM } from "./crest.ts";
import { el, imageUrl, img } from "./dom.ts";
import { magicWheelModel } from "./magic-wheel-model.ts";
import {
  cycleFaction,
  factionLockLine,
  kindLocked,
  kindLockLine,
  pressShield,
  seatFactionName,
  takeSeat,
  type SeatFaction,
  type Seating,
  type SeatLocks,
} from "./seats.ts";
import { pixelGlyph } from "./side-panel.ts";
import {
  retip,
  setRightClick,
  setTip,
  setTipBeside,
  tipCard,
} from "./tooltip.ts";
import { isTouch } from "./touch.ts";
import "./seat-row.css";

/** One line on how each faction fights: a word, then what it means. */
export const PLAY_STYLE: Readonly<Partial<Record<FactionId, string>>> = {
  humans: "Steady: paired stacks share heals and swap places.",
  undead: "Attrition: the fallen rise once; outlast the enemy.",
  goblins: "Swarm: surround one target; every friend by it adds Attack.",
  candy: "Clinging: what you strike stays put; then shoot or run.",
  dwarves: "Siege: Defend to stoke steam; let them come to you.",
  "lost-world": "Charge: keep your distance, then run in and hit hardest.",
};

/**
 * What a faction's card shows: its first hero class and three of its
 * creatures (the lowest tier, a middle one and the highest).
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

/** The badges' marks, 11 pixels square. */
const MARKS = {
  // A crown: you.
  human: [
    "...........",
    ".....#.....",
    "#....#....#",
    "##..###..##",
    "##.#####.##",
    "###########",
    "###########",
    ".#########.",
    "...........",
    ".#########.",
    "...........",
  ],
  // The same crown, empty: anybody's, and a click takes it.
  ai: [
    "...........",
    ".....#.....",
    "#....#....#",
    "##..#.#..##",
    "#.##...##.#",
    "#.........#",
    "#.........#",
    ".#########.",
    "...........",
    ".#########.",
    "...........",
  ],
  lock: [
    "...#####...",
    "..##...##..",
    "..#.....#..",
    "..#.....#..",
    ".#########.",
    ".#########.",
    ".####.####.",
    ".####.####.",
    ".#########.",
    ".#########.",
    "...........",
  ],
} as const;

const SVG_NS = "http://www.w3.org/2000/svg";
/** The shield's edge, 112 x 128 px (seat-row.css cuts the crest to it). */
const SHIELD = "M5 7Q31 11 56 4Q81 11 107 7V72Q106 104 56 123Q6 104 5 72Z";

/** The shield's edge in strokes: dark, metal, a thin line of light. */
function shieldRim(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "seat-rim");
  svg.setAttribute("viewBox", "0 0 112 128");
  svg.setAttribute("aria-hidden", "true");
  for (const part of ["ink", "metal", "light"]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", `seat-rim-${part}`);
    path.setAttribute("d", SHIELD);
    svg.append(path);
  }
  return svg;
}

const colourName = (seat: number): string => playerColour(seat).name;

/** A faction's card: a hero and three creatures, how it plays, its gift. */
export function factionCard(
  faction: SeatFaction,
  subtitle: string,
  foot: Node,
): HTMLElement {
  if (faction === "random")
    return tipCard(
      "Random",
      ["The faction is drawn when the game starts.", foot],
      { subtitle },
    );
  const def = findFaction(faction);
  const show = factionShowcase(faction);
  const army = el(
    "div.seat-tip-army",
    img(heroArt(show.heroClass).key),
    ...show.creatures.map((id) => img(unitArt(id).key)),
  );
  const wheel = magicWheelModel();
  const schools = (wheel.factions.find((f) => f.id === faction)?.schools ?? [])
    .map((s) => wheel.schools.find((x) => x.id === s)?.name ?? s)
    .join(", ");
  const birthright = def?.birthright;
  return tipCard(
    seatFactionName(faction),
    [
      army,
      PLAY_STYLE[faction] ?? def?.blurb,
      birthright === undefined
        ? null
        : el(
            "div.gm-tip-line",
            el("b", `${birthright.name}: `),
            birthright.text,
          ),
      schools === ""
        ? null
        : el("div.gm-tip-line", el("b", "Magic: "), schools),
      foot,
    ],
    { subtitle, className: "seat-tip gm-tip-plain" },
  );
}

/** The card of a seat's faction. */
function factionTip(
  seating: Seating,
  seat: number,
  locks: SeatLocks,
): HTMLElement {
  const lock = locks[seat];
  const mine = seat === seating.human;
  const taken = mine || kindLocked(seating, seat, locks);
  const fixed = lock?.faction !== undefined;
  return factionCard(
    seating.factions[seat] ?? "random",
    `${colourName(seat)}, ${mine ? "you" : "computer"}`,
    el(
      "div.gm-tip-line.gm-tip-dim",
      [
        taken
          ? null
          : `${isTouch() ? "Tap" : "Click"}: play ${colourName(seat)}.`,
        fixed
          ? factionLockLine(seat, lock)
          : isTouch()
            ? `Tap${taken ? "" : " again"}: next faction.`
            : taken
              ? "Click: next faction. Right-click: the one before."
              : "Right-click: change its faction.",
      ]
        .filter((line) => line !== null)
        .join(" "),
    ),
  );
}

/** The card of a seat's badge: who plays it. */
function badgeTip(seating: Seating, seat: number, locks: SeatLocks): string {
  if (kindLocked(seating, seat, locks)) return kindLockLine(seating, seat);
  return seat === seating.human
    ? `You play ${colourName(seat)}. Click another player's badge to change places.`
    : `${colourName(seat)} is a computer player. Click to play ${colourName(seat)} yourself.`;
}

export interface SeatRow {
  readonly root: HTMLElement;
  /**
   * Draws these seats (as many as there are factions). `picked` is the
   * seat the faction pictures belong to; `range` the least and the most
   * players the map takes.
   */
  show(
    seating: Seating,
    locks: SeatLocks,
    picked: number,
    range: readonly [number, number],
  ): void;
}

interface SeatNodes {
  readonly root: HTMLElement;
  update(): void;
}

export interface SeatRowEvents {
  /** The player changed the seats. */
  change(next: Seating): void;
  /** The player touched this seat. */
  pick(seat: number): void;
  /** One player more or fewer. */
  resize(players: number): void;
  /** The pointer or the focus is on this seat, or on none. */
  light(seat: number | null): void;
}

/** `clear` is what the seats' cards leave uncovered (default: the row). */
export function createSeatRow(on: SeatRowEvents, clear?: Element): SeatRow {
  const root = el("div.seat-row");
  const beside = clear ?? root;
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "Players");
  let seating: Seating = { human: 0, factions: [] };
  let locks: SeatLocks = [];
  let seats: SeatNodes[] = [];
  const more = el(
    "button.seat-more",
    el("span.seat-shield", shieldRim(), el("span.seat-plus", "+")),
  );
  more.type = "button";
  more.setAttribute("aria-label", "One more player");
  setTip(more, "One more player");
  more.addEventListener("click", () => on.resize(seats.length + 1));
  const fewer = el("button.seat-fewer", el("span", "\u00d7"));
  fewer.type = "button";
  setTip(fewer, "One player fewer");
  fewer.addEventListener("click", () => on.resize(seats.length - 1));

  const build = (seat: number): SeatNodes => {
    const head = el("img.seat-head");
    head.alt = "";
    head.draggable = false;
    const field = el("span.seat-field", head, el("span.seat-random", "?"));
    const shield = el(
      "span.seat-shield",
      field,
      shieldRim(),
      el("span.seat-lock"),
    );
    shield.lastElementChild?.append(pixelGlyph(MARKS.lock, 1));
    const name = el("span.seat-name");
    const crest = el("button.seat-crest", shield, name);
    crest.type = "button";
    const badge = el(
      "button.seat-badge",
      el(
        "span.seat-plate",
        el("span.seat-mark.seat-mark-human"),
        el("span.seat-mark.seat-mark-ai"),
        el("span.seat-you", "You"),
        el("span.seat-mark.seat-mark-lock"),
      ),
    );
    badge.type = "button";
    for (const kind of ["human", "ai", "lock"] as const)
      badge
        .querySelector(`.seat-mark-${kind}`)
        ?.append(pixelGlyph(MARKS[kind], kind === "lock" ? 1 : 1.5));
    const node = el("div.seat", crest, badge);
    node.dataset["seat"] = String(seat);
    node.style.setProperty("--seat", playerColour(seat).hex);

    const press = (next: Seating, e: MouseEvent): void => {
      on.pick(seat);
      const before = seating.factions[seat];
      if (next !== seating) on.change(next);
      if (seating.factions[seat] !== before) {
        // The new head drops in.
        head.classList.remove("seat-turned");
        void head.offsetWidth;
        head.classList.add("seat-turned");
      }
      if (isTouch(e)) return;
      if (e.detail === 0 && e.type === "click") retip(crest);
      else retip(crest, e.clientX, e.clientY);
    };
    const back = (e: MouseEvent): void =>
      press(cycleFaction(seating, seat, -1, locks), e);
    crest.addEventListener("click", (e) =>
      e.shiftKey ? back(e) : press(pressShield(seating, seat, locks), e),
    );
    setRightClick(crest, back);
    setTip(crest, () => factionTip(seating, seat, locks));
    setTipBeside(crest, beside);
    badge.addEventListener("click", () => {
      on.pick(seat);
      const next = takeSeat(seating, seat, locks);
      if (next !== seating) on.change(next);
    });
    setTip(badge, () => badgeTip(seating, seat, locks));
    setTipBeside(badge, beside);

    node.addEventListener("pointerenter", () => on.light(seat));
    node.addEventListener("pointerleave", (e) => {
      // A lifted finger leaves too: what it tapped stays marked.
      if (e.pointerType !== "touch") on.light(null);
    });
    node.addEventListener("focusin", () => on.light(seat));

    const update = (): void => {
      const faction: SeatFaction = seating.factions[seat] ?? "random";
      const mine = seat === seating.human;
      const fixedFaction = locks[seat]?.faction !== undefined;
      const fixedKind = kindLocked(seating, seat, locks);
      node.classList.toggle("seat-mine", mine);
      node.classList.toggle("seat-fixed", fixedFaction);
      node.classList.toggle("seat-kind-fixed", fixedKind);
      node.classList.toggle("seat-is-random", faction === "random");
      node.dataset["faction"] = faction;
      if (faction !== "random")
        head.src = imageUrl(unitArt(EMBLEM[faction] ?? faction).key);
      const full = seatFactionName(faction);
      name.textContent = full.replace(/^The /, "");
      crest.setAttribute(
        "aria-label",
        `${colourName(seat)}, ${mine ? "you" : "computer"}: ${full}. ${!mine && !fixedKind ? `Play ${colourName(seat)}` : fixedFaction ? "Fixed by the map" : "Change faction"}`,
      );
      crest.setAttribute(
        "aria-disabled",
        String(fixedFaction && (mine || fixedKind)),
      );
      badge.setAttribute(
        "aria-label",
        mine ? `You play ${colourName(seat)}` : `Play ${colourName(seat)}`,
      );
      badge.setAttribute("aria-pressed", String(mine));
      badge.setAttribute("aria-disabled", String(fixedKind || mine));
    };
    return { root: node, update };
  };

  return {
    root,
    show(next, nextLocks, picked, [least, most]) {
      seating = next;
      locks = nextLocks;
      const count = seating.factions.length;
      while (seats.length < count) {
        const seat = build(seats.length);
        seats.push(seat);
        root.append(seat.root);
      }
      for (const gone of seats.slice(count)) gone.root.remove();
      seats = seats.slice(0, count);
      seats.forEach((seat, i) => {
        seat.update();
        seat.root.classList.toggle("seat-picked", i === picked);
      });
      if (count < most) root.append(more);
      else more.remove();
      if (count > least) {
        fewer.setAttribute("aria-label", `Without ${colourName(count - 1)}`);
        seats[count - 1]?.root.append(fewer);
      } else fewer.remove();
    },
  };
}
