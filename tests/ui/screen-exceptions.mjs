// What the screen audit (screen-audit.mjs) lets pass, and why (bead
// border_marches-bzc.321.2). Each entry excuses one kind of fault on the
// elements inside `selector`, on the screens whose name matches `screen` (all
// without it); two buttons over one another are excused only inside one such
// element. Add one only for something drawn that way on purpose; a fault
// that is merely known belongs in a bead.
export const EXCEPTIONS = [
  {
    kind: "overlap",
    selector: ".seat",
    why: "A seat's badge lies on the foot of its shield (bead bzc.292): the shield changes the faction, the badge takes the seat; tablet-check.mjs presses both.",
  },
  {
    kind: "cut",
    selector: ".sb-line",
    why: "A cell of the spellbook shows the start of its spell in two lines (bead bzc.234); the pane beside the book has every word.",
  },
  {
    kind: "scale",
    selector: ".gm-map-poster",
    why: "A map's poster is a diagram, one pixel a cell: large by whole multiples (game.css), smoothed in the list's thumbnails.",
  },
  {
    kind: "scale",
    selector: ".bm-canvas, .gm-pano",
    why: "The battlefield and the town's panorama fill the window: drawn at the next whole multiple and smoothed down once (canvasBacking, town-panorama.ts).",
  },
  {
    kind: "scale",
    selector: ".gm-build-img",
    why: "A painted building is shrunk to its Build card, smoothed, as the panorama it stands in is to the window; the pane beside it has it at a whole size.",
  },
  {
    kind: "scale",
    selector: ".gx-pics",
    why: "The gallery's magnifier: each picture at its own size, and enlarged up to four times beside it.",
  },
];
