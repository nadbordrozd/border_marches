/**
 * The row of players on the setup screen (bead bzc.292), after the player
 * icons of Heroes II: one shield per seat in its player colour with the
 * faction's crest. A click on a shield goes to the next faction, a
 * right-click or Shift-click to the one before; the badge at its foot says
 * who plays the seat, and a click on another seat's badge takes that seat.
 * Only the faction's name is written; the rest is in the hover cards. What a
 * map locks has a padlock and stays as it is.
 *
 * The rules are in seats.ts; this draws them and reports what was clicked.
 */
import { heroArt, unitArt, unitPortrait } from "../assets/unit-art.ts";
import { CREATURES } from "../data/creatures.ts";
import { findFaction } from "../data/factions.ts";
import { playerColour } from "../data/players.ts";
import type { CreatureId, FactionId } from "../data/types.ts";
import { el, imageUrl, img } from "./dom.ts";
import { magicWheelModel } from "./magic-wheel-model.ts";
import {
  cycleFaction,
  factionLockLine,
  kindLocked,
  kindLockLine,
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

/** The creature whose head is each faction's crest. */
const CREST: Readonly<Partial<Record<FactionId, CreatureId>>> = {
  humans: "man-at-arms",
  undead: "skeleton",
  goblins: "goblin",
  candy: "gingerbread-man",
  dwarves: "rivet-gunner",
  "lost-world": "raptor",
};

/** One line on how each faction fights: a word, then what it means. */
const PLAY_STYLE: Readonly<Partial<Record<FactionId, string>>> = {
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
  // A computer on its stand, as in Heroes II.
  ai: [
    "...........",
    "###########",
    "#.........#",
    "#.###.....#",
    "#.........#",
    "#.#####...#",
    "#.........#",
    "###########",
    "....###....",
    "..#######..",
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

/** The card of a seat's faction. */
function factionTip(
  seating: Seating,
  seat: number,
  locks: SeatLocks,
): HTMLElement {
  const faction = seating.factions[seat] ?? "random";
  const who = `${colourName(seat)}, ${seat === seating.human ? "you" : "computer"}`;
  const lock = locks[seat];
  const foot = el(
    "div.gm-tip-line.gm-tip-dim",
    lock?.faction !== undefined
      ? factionLockLine(seat, lock)
      : isTouch()
        ? "Tap: next faction."
        : "Click: next faction. Right-click: the one before.",
  );
  if (faction === "random")
    return tipCard(
      "Random",
      ["The faction is drawn when the game starts.", foot],
      { subtitle: who },
    );
  const def = findFaction(faction);
  const show = factionShowcase(faction);
  const army = el(
    "div.seat-tip-army",
    img(heroArt(show.heroClass).key),
    ...show.creatures.map((id) => img(unitArt(id).key)),
  );
  const wheel = magicWheelModel();
  const magic = wheel.factions.find((f) => f.id === faction);
  const schools = (magic?.schools ?? [])
    .map(
      (s) =>
        `${wheel.schools.find((x) => x.id === s)?.name ?? s} ${magic?.weights[s] ?? 0}`,
    )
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
    { subtitle: who, className: "seat-tip gm-tip-plain" },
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
  /** Draws these seats (as many as there are factions). */
  show(seating: Seating, locks: SeatLocks): void;
}

interface SeatNodes {
  readonly root: HTMLElement;
  update(): void;
}

export interface SeatRowEvents {
  /** The player changed the seats. */
  change(next: Seating): void;
  /** The pointer or the focus is on this seat, or on none. */
  light(seat: number | null): void;
}

export function createSeatRow(on: SeatRowEvents): SeatRow {
  const root = el("div.seat-row");
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "Players");
  let seating: Seating = { human: 0, factions: [] };
  let locks: SeatLocks = [];
  let seats: SeatNodes[] = [];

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

    const turn = (step: 1 | -1, e: MouseEvent): void => {
      const next = cycleFaction(seating, seat, step, locks);
      if (next !== seating) {
        on.change(next);
        // The new head drops in.
        head.classList.remove("seat-turned");
        void head.offsetWidth;
        head.classList.add("seat-turned");
      }
      if (isTouch(e)) return;
      if (e.detail === 0 && e.type === "click") retip(crest);
      else retip(crest, e.clientX, e.clientY);
    };
    crest.addEventListener("click", (e) => turn(e.shiftKey ? -1 : 1, e));
    setRightClick(crest, (e) => turn(-1, e));
    setTip(crest, () => factionTip(seating, seat, locks));
    setTipBeside(crest, root);
    badge.addEventListener("click", () => {
      const next = takeSeat(seating, seat, locks);
      if (next !== seating) on.change(next);
    });
    setTip(badge, () => badgeTip(seating, seat, locks));
    setTipBeside(badge, root);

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
        head.src = imageUrl(unitPortrait(CREST[faction] ?? faction).key);
      const full = seatFactionName(faction);
      name.textContent = full.replace(/^The /, "");
      crest.setAttribute(
        "aria-label",
        `${colourName(seat)}, ${mine ? "you" : "computer"}: ${full}. ${fixedFaction ? "Fixed by the map" : "Change faction"}`,
      );
      crest.setAttribute("aria-disabled", String(fixedFaction));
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
    show(next, nextLocks) {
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
      for (const seat of seats) seat.update();
    },
  };
}
