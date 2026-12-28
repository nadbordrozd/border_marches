# Turned heroes asset contract

Status: in use (bead border_marches-bzc.290). The user asked that "heroes on
the adventure map face where they are riding", and whether PixelLab can make
"a set of 8 consistent pictures per hero facing in each direction". It can:
`generate-8-rotations-v3` (see [PIPELINE.md](../PIPELINE.md#turning-a-sprite)).

## Inventory

- The twelve hero sprites (`HERO_ASSETS`, 72 x 88) look **south-east**. They
  are untouched and stay the picture of the battle, the hero sheet, the
  gallery and the town.
- Seven turned sprites for each, `public/assets/units/turned/<key>-<facing>.png`,
  and seven each for the sailing and the moored ship,
  `public/assets/objects/map/turned/ship-<look>-<facing>.png`: set
  `hero-turns`, 98 files, on the canvas of the sprite they turn. Only the
  adventure map draws them; they travel in its `common` sheet.
- Code: `src/assets/hero-turns.ts` (facings, feet), `shipArt` in
  `src/assets/map-objects.ts` (waterline and mast of each ship),
  `src/ui/hero-facing.ts` (who looks where).

## Behaviour

- A hero turns to every step it walks, diagonals too, and at the end to what
  it attacks, takes, meets or visits (the middle of a building whose entrance
  it stands on, so it usually looks up at it). It keeps that facing.
- Its ship turns with it, and keeps its heading when it is left moored.
- Computer heroes do the same, also where the player cannot see them.
- A new or loaded game starts with everyone looking south-east. Saves hold
  nothing of this.

## Geometry

- The feet of every facing stand on one ground line: `turnedHeroes` moves the
  anchor by the difference of the measured `contactY`, so a turn neither lifts
  nor sinks the hero. The figure is centred on the canvas in every facing, so
  the anchor's column stays.
- On the map the feet of every hero and land monster stand on row 42 of the
  cell (`UNIT_GROUND_Y` in `src/render/map/scene.ts`, bead bzc.291), so hooves
  are on the middle of a road, and the line is the same off the road. On a
  building's entrance and on a ship's deck a hero keeps its anchored seat.
  Beside the fog a unit is shown whole, its head over the fog of the cell
  above, once its own cell is explored.
- Feet are measured, not typed: `node art/review/hero-turns.mjs measure`.
- A ship's flag is planted on the mast's own columns, as high over the
  waterline as on the south-east ship.
- `tests/assets/hero-turns.test.ts` re-measures all of it from the PNGs.

## Acceptance

Look at `node art/review/hero-turns.mjs takes <out.png>` (native and x3 on
map ground, feet on one line), then at the walk in the game. For each facing:

- Rider and mount both face that way. North and north-west are the pair most
  easily alike: in north-west the mount's head must show at the left.
- The face is not hidden by a prop held up in front of it.
- Same rider, mount and size as the neighbours; one of each prop.
- No loose pixels: a prop that passes behind a head can leave its tip on the
  other side. These, and stray sparks, are removed with a recorded `edits`
  step.

## What worked and what did not

- The first call needs no prompt: seed 11 gave most facings of most heroes
  and all of both ships.
- Bad facings are redone with the good ones sent along. Asking for the one
  missing facing in words ("the mount's head is in plain sight on the left")
  worked at the first try for five heroes, and gave the Nutcracker so clear a
  west that north-west was asked for again beside it.
- A rider drawn looking aside from the mount (the Beastcaller) keeps that
  angle through the turn and ends up riding backwards. A subject that says
  rider and mount face the same way helped, but east kept the horn over her
  eyes: her east and west are the neighbouring frames of `beastcaller-b`,
  where rider and mount are in profile. The file a frame is used for is what
  the outputs say, not its number.
- When a hero's sprite is redrawn, redo its turns: `validate` fails until
  then.
