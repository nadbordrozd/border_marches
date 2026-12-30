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
];
