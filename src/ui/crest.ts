/**
 * A town's crest (bead border_marches-bzc.321.11): a shield in its owner's
 * colour, as the flag on the map, with the head of the faction's creature
 * on it, as on the setup screen. Whose town it is shows by the colour, what
 * town it is by the emblem.
 */
import { unitPortrait } from "../assets/unit-art.ts";
import { playerColour } from "../data/players.ts";
import type { CreatureId, FactionId } from "../data/types.ts";
import { el, img } from "./dom.ts";
import "./crest.css";

/** The creature whose head is each faction's emblem. */
export const EMBLEM: Readonly<Partial<Record<FactionId, CreatureId>>> = {
  humans: "man-at-arms",
  undead: "skeleton",
  goblins: "goblin",
  candy: "gingerbread-man",
  dwarves: "rivet-gunner",
  "lost-world": "raptor",
};

/** The colour of what nobody owns. */
const UNOWNED = "#6b5a3e";

/** An owner's colour, as its flags on the map have it. */
export const ownerHex = (owner: number | null): string =>
  owner === null ? UNOWNED : playerColour(owner).hex;

/** Whose town it is and what it is: all a crest shows. */
export interface CrestOf {
  readonly faction: string;
  readonly owner: number | null;
}

/** The crest, 40 x 46 px; a town of no faction has a plain shield. */
export function townCrest(town: CrestOf): HTMLElement {
  const emblem = EMBLEM[town.faction as FactionId];
  const crest = el(
    "span.gm-crest",
    el(
      "span.gm-crest-field",
      emblem === undefined ? null : img(unitPortrait(emblem).key),
    ),
  );
  crest.style.setProperty("--crest", ownerHex(town.owner));
  crest.setAttribute("aria-hidden", "true");
  return crest;
}
