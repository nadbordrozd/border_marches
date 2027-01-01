# Painted screens (UI) asset contract

Status: draft (2026-12-30, bead `border_marches-bzc.322.1`; studio call, the
user may overrule). The first screen built on it is the hero screen. The
other screens of epic `border_marches-bzc.322` follow it.

## The idea

**A screen is one painted object in a place, not a window with panels.**
The hero screen is the hero's oak travelling cabinet, standing in a room of
the hero's faction. Everything the player can use is a thing that belongs in
that object: the portrait hangs in a gilded frame, artifacts are on a
tailor's figure, the backpack is a rack, locked shelves have doors, the
spellbook is a book, the army stands on grass.

Before drawing, answer four questions:

1. What object holds all of this in the world of the game? (A guild: a
   lectern and shelves. A tavern: its bar. A market: a stall and scales.)
2. Where does it stand? One place per faction when the screen belongs to a
   faction.
3. What does each number, button and list become? A thing seen at a glance
   needs no caption; a thing that must be read stays text.
4. What does a newcomer click first? That thing is the brightest or the
   largest, and it is the only one that moves by itself.

Do not frame every group in a box, do not put a heading over what its
picture already says, and do not make a button where the thing itself can be
clicked.

## Pixel size and scale

| Rule | Detail |
| --- | --- |
| One pixel size | One picture pixel is one CSS pixel, everywhere on the stage: cabinet, portrait (160 x 192), icons (64 x 64), creatures. Never put an enlarged picture beside one at its own size; where there is no room, a half, a third or a quarter, smoothed ([One pixel size](../ART_DIRECTION.md#one-pixel-size)). `npm run ui:gate` measures each picture against the stage. |
| The stage | A fixed size, **996 x 744** for a full screen: it fits a 1024 x 768 tablet and a 1280 x 800 window at 1:1. |
| Larger windows | The whole stage is scaled at once, room and text included, by a whole number of *screen* pixels per picture pixel (`stageScale`): 2x at 2560 x 1600, 1.5x on a 1728 x 1117 Retina window. |
| Smaller windows | The whole stage shrinks to fit, smoothed (uneven pixels look worse than soft ones). Text shrinks with it. |
| The room | 1080 px tall, never scaled below 1. Its sides keep to the window's edges; past 1920 px they stay near the object. |

## Materials

Read the pictures in `public/assets/ui/hero/` before planning a new object.

| Material | Used for |
| --- | --- |
| Red-brown carved oak | the object itself, shelves, dividers |
| Gilded carving, sparingly | cornice, picture frame, arch, corner mounts |
| Velvet: plum (things to wear and carry), blue (skills), green (feats) | behind things that lie in the object |
| Brass plate with dark engraved letters | names of shelves, the special, buttons on parchment |
| Dark plaque with cream figures | numbers |
| Parchment | explanations that stay open, scrolls |
| A painted strip of land, 768 x 106, per faction | under anything that lives |
| The room, per faction, darker and cooler than the object | behind it |

Light is warm and comes from the upper left, as in the portraits and the
town panoramas. The object is always lighter than its room.

## Painted or drawn by code

- **Painted** (PixelLab, masters in `art/masters/`): every surface, frame,
  emblem and object.
- **Drawn by code**: all text and figures, fill of meters, rank studs, light
  on what is chosen, brass plates (they must be as long as their word),
  shadows, and the empty shape of a slot (the slot's own icon, darkened, with
  a gold edge).
- Never paint letters, numbers, or a state that can change.

## Type

Georgia (the game's face) throughout the stage, so it does not look like a
form. Names 21 px bold gold `#ffdf8e` with a dark shadow; large numbers 21 px
bold cream; engraved labels 14-15 px bold, dark on brass; running text on
parchment 15/19 px in dark brown; a long rule 14/16 px. Nothing that must be
read is under 12 px on a stage at 1:1, except a drawer's longest figures
(11 px). Text is real text, never part of a picture.

## Hover, tap, chosen

| State | Looks like |
| --- | --- |
| Can be used | the thing itself; the pointer, and its shape stands free of the shelf |
| Hover, focus | the thing lifts by 1-2 px and is lit; its card opens after a moment. Focus also has the game's 2 px outline |
| Chosen | a cream edge and light in its compartment; a creature gets a thin gold outline |
| Where it may go | green light on a slot, a slowly breathing ring on the ground |
| Not possible | red light on the slot, and the card says why |
| Locked | a painted door with a keyhole; its card says what opens it |
| Empty | the dark shape of what belongs there, or bare velvet. No "empty" captions |
| Something waits for the player | one gold star or light that moves; only one per screen |

What a thing is and does is in its card (`setTip`, `setInspect`): hover with
a mouse, tap on a tablet. Every such thing also has an `aria-label`, is
reached by the Tab key, and answers Enter. The way out is the round red
button at the top right corner of the object, on every screen; Escape and
Enter work too. Movement is short (about 140 ms) and stops under reduced
motion.

## Small windows

A moment that needs no screen of its own is one painted thing over the map.
The window for a found artifact (bead `border_marches-bzc.321.24`,
`src/ui/find-window.ts`) is the parchment sheet at 2x with the artifact's
64 px icon at 2x on it, so it has one pixel size too: the rods are whole,
the middle repeats (`border-image`, never stretched) as far as the words
need. Picture first, its one sentence, then what to do with it.

The treasure map (bead `border_marches-bzc.325.2`, `src/ui/treasure-map.ts`)
is a wide rolled sheet of 960 x 645 px, words on the left and 7 x 7 map cells
at 80 px on the right. The land is not generated: it is the game's own
drawing of the map (`MapView.drawLand`) turned to ink on parchment pixel by
pixel and torn along its cells (`src/ui/ink-map.ts`). New pieces fall into
place unscaled; the red cross is struck when the map is whole.

## Building one

1. Generate the parts (below), accept them, and write a layout
   `art/ui/<name>.json`: spans cut out of masters and set side by side, 1:1
   (`tools/art/painted-ui.mjs`, its header explains the format). This is how
   a 996 x 744 picture is made of takes of at most 768 px a side, and how
   parts sit on exact pixels. A piece may also be cut out of a flat key
   colour, mirrored, emptied in boxes or run out in a grain at its sides, and
   one layout may be stored in several files (`cuts`).
2. `node tools/art/painted-ui.mjs bake <name>`; `studio-art.mjs validate`
   re-derives the files.
3. List the pictures with their sizes in `src/assets/painted-ui.ts`.
4. Open the screen with `dialog()` and call `enterScene()`
   (`src/ui/painted-scene.ts`) in its `onOpen`: room, scale, red button, Tab
   order.
5. Place everything by picture pixel in the screen's own stylesheet, as
   `src/ui/hero-cabinet.css` does. No flex or grid that moves with its
   content on the painted surface: a list with a varying length needs a
   painted place for its longest state.
6. Try the states first that break it: empty, everything full, the longest
   name, the longest rule.

## Recipe

Set `art/sets/hero-screen` (59 calls, US$0.415). Endpoint
`create-image-pixen`, `outline: lineless`, `detail: highly detailed`, opaque,
no fragments (the bold chibi style layer does not belong here). Each subject
says the material, "seen straight from the front, filling the whole picture
edge to edge", "Warm light from the upper left", and ends with:

> Classic 1990s fantasy strategy game screen, richly detailed painterly
> pixel art, many tones, no people, no text

What worked:

- Asking for one bay of the object at a time, at its final size, then
  joining them. A whole screen in one picture has the right mood and nothing
  in a usable place; use one as the concept to follow.
- Real materials by name (carved oak, gilded moulding, plum velvet).
- Rooms: one wide picture for the middle, and a tall one for each side with
  its own large things (curtain and halberd, candles and angel).
- Repeating a short stretch forth and back (`[a, b, n]`) to make a wall, a
  rail or a floor longer. Keep stretches free of a single large feature.
- Boards, a floor or a whole landscape longer without a mirror:
  `[a, b, n, "evenly"]` doubles every so many lines in place. Up to about a
  quarter longer nobody sees it; a tree beside its own mirror everybody does.
- `tone` to pull parts made by different takes to one wood.

What did not:

- "Exactly 4 across and 7 down": the model does not count. Take one good
  cell and repeat it in the layout.
- Transparent canvases for parts of furniture: they come back with an outline
  and a shadow of their own. Ask for a full picture and cut.
- Flat colours with thick outlines at a large size: they look cheap.
- Colours in a fixed order (the magic wheel): several seeds, or an edit.

## Acceptance

- At 1440 x 900, 1920 x 1080 and 1024 x 768 touch, for at least three
  factions: every part has the same pixel size, and no seam shows.
- With every caption covered, a player still finds the spellbook, the army,
  the backpack and the way out.
- `npm run ui:gate` passes; the screen's longest texts are whole.
- Everything can be done by mouse, touch and key.

## The hero screen

| File in `public/assets/ui/hero/` | Size | What |
| --- | --- | --- |
| `cabinet` | 996 x 744 | the cabinet with all its bays, book and wheel |
| `land-<faction>` | 768 x 106 | under the army |
| `room-<faction>-left`, `-right` | 340 x 1080 | the sides of the room |
| `wall-<faction>` | 228-580 x 1080 | the wall and floor between them, repeated |
| `stat-<stat>` | 64 x 64 | the four emblems |
| `door`, `parchment`, `scroll`, `close` | 60 x 60, 300 x 220, 60 x 60, 48 x 48 | shut shelf, a picked thing's card, a scroll's sheet, the red button |

Two other concepts were tried and rejected: a campaign tent (no place for 28
compartments that looked natural) and a table seen from above (the figure
and the army could not stand on it).

## The title

`src/ui/title.ts`, set `art/sets/title-screen`, layout
`art/ui/title-screen.json`. One evening land with a piece of every faction in
it; the choices are the boards of a signpost, the lit one is the way on
(Continue with a saved game, else New game).

- The scene is a stage of **1920 x 1080** that covers the window and stands
  on its foot; nothing a player needs lies outside x 448-1472, y 312-1080,
  which is what a 1024 x 768 window shows (`titleFit`).
- It is stored in four parts. A 1280 x 800 window fetches only the middle
  one (208 KB). **The first screen may need at most 760 KB in all**
  (`FIRST_KB` in `tests/ui/load-check.mjs`; measured 521, 692 at 1920x1080, the old menu 740):
  the war table, the game's code and the map's art are fetched after the
  title's pictures. Never import `game.ts`, `setup.ts` or `war-table.ts`
  into `app.ts` other than by `import()`.
- The name is text on an arc (SVG), gold with a dark edge.
- What moves: the knight's pennant (columns of its own picture shifted on a
  canvas), one cloud, stars, the lights of windows, fire, crater and lantern,
  a goblin's blink. All of it stops under reduced motion.
- Joining takes into one land: ask for each strip on a flat key colour
  (`key`) and lay it with **`seam`**: within that many pixels of its side it
  begins along the line where it is most like what lies under it, so a join
  runs along clouds and blades of grass. Two paintings of one thing never
  meet in a straight band of dots (`fade`), and grass is never made longer by
  mirroring one strip: lay several short pieces of the plain parts of the
  hills, then flowers and stones over them. `clear` takes a flat sky away
  from round a tree or a spire. Ask for "evening" and never for "sunset" in
  the parts beside the middle one: they come back with a sun of their own.

## New game: the war table

`src/ui/war-table.ts`, set `art/sets/war-table`, layout
`art/ui/war-table.json`. A stage of 996 x 744 on a table that fills the
window.

| Thing | Means |
| --- | --- |
| Shields on the cloth | the players: a press goes to the next faction, the crown under it takes the seat, `+` and the small cross change their number, a padlock is the map's |
| Six small paintings | the factions; a press gives one to the player last touched (underlined; its colour is on the painting's corner). The line below says how it plays |
| Scraps of parchment | the maps, drawn from their real cells |
| The large sheet | the chosen map with every player's start |
| The scroll | the named map's story, or a random map's size, water, dice (another map) and quill (its seed: the one rare option, behind a press) |
| Three chess horses | the computer's skill |
| The plaque | Start, the only thing that breathes |

`src/ui/map-painter.ts` draws a map by hand from the minimap's one pixel a
cell: washes, inked coasts, hills, woods, dotted roads, towns. It is laid
over the sheet by multiplying; the weight, the dagger and the folds lie on
top as a picture of their own (`sheet-over`). A new terrain needs a wash
there.

The meeting of two heroes still has the old look. It uses the same slots and
army band but not the cabinet: two sets of worn things, backpacks and scroll
cases are up to 78 icons, more than fit on one stage at 64 px, so it needs a
layout of its own.

## The open book

One book in four places (bead `border_marches-bzc.322.3`): the map's
spellbook and the Magic Guild, on a lectern of the hero's or the town's
faction, and the battle spellbook, the same book low at the foot of the
field. `src/ui/painted-book.ts` draws it; layout `art/ui/spellbook.json`, set
`art/sets/spellbook-screen` (19 calls, US$0.118). The fourth is Help
(`src/ui/help.ts`, bead `border_marches-bzc.321.37`): the book alone over the
dimmed map, six steps with a 148 x 108 picture each, the keys on the leaf
behind. Its pictures are made from what the game has: the faction's `land`
strip with its own town, hero and creatures standing on it at their own size.

| File in `public/assets/ui/spellbook/` | Size | What |
| --- | --- | --- |
| `open`, `open-low` | 956 x 602, 956 x 326 | the book, from one take of its left half |
| `ledge-<faction>` | 996 x 144 | the foot of the lectern |
| `slip` | 880 x 96 | the strip of paper a spell is read on |
| `ribbon-<school>`, `-all`, `-wheel`, `-tab` | 70 x 34 | bookmarks, one take dyed by `tone` |
| `corner-next`, `corner-back` | 36 x 32 | what turns the page |
| `chart` | 264 x 300 | the drawing on a page without spells |

What later screens can take from it:

- **Half an object, mirrored** (`"flip": true` on a piece): a symmetrical
  thing needs one take of at most 768 px and its halves always match. Keep
  lettering and one-sided light out of it.
- **One place to read.** Pictures carry a name and a number; the whole text
  of the one pointed at stands on a painted strip that never moves or grows.
  Measure it with every text there is (`stripFits` in
  `tests/ui/screens-check.mjs`), at its longest state. No hover card then
  covers the pictures; right-click still pins the full card.
- **By finger the first tap reads, the second does it**, and the strip says
  so ("Tap again to cast").
- **Over a live picture** (the battle) the object is as low as it can be, and
  the picture draws back to make room: nothing the player needs lies under it.
- **Ink stands on clear paper only.** `"page"` in a layout cuts the torn
  border of a sheet down to a few pixels and fills its tears; `stripFits`
  measures in the picture itself that no word or button leaves the paper.

## The tavern

`src/ui/town-tavern.ts`, set `art/sets/tavern-screen`, layout
`art/ui/tavern.json` (bead `border_marches-bzc.322.4`). A stage of 996 x 744
in the room of the town's faction: a hearth between two booths, the right
booth being the left one flipped.

| Thing | Means |
| --- | --- |
| A booth | a hero for hire: the large portrait in the gilded frame, name, class and level on a dark plaque; an empty bench is nobody |
| The contract under it | the special with its rule, and the army that comes along as pictures with numbers |
| The red plaque | Hire and the price, the one act of the room; grey when nobody can be hired |
| The sheet on the chimney | what the innkeeper says: why nobody can be hired (red, first), a rumour the player was told on the map with its places named, when new faces come; the life of the hero whose portrait is pointed at, focused or tapped |
| Faces on the rug | more heroes than booths; a press seats one |
| The plaque on the mantel | the player's gold |

- The innkeeper repeats only what `openLeads` holds: the room gives no
  rumour away that the Roadside Inn sells.
- The fire is the painted one: a canvas shifts its rows by up to 4 px, more
  towards the tips; its light and the lanterns' flicker with it, and the
  innkeeper breathes (`breathing` in `painted-scene.ts`: the upper part of a
  picture sinks one pixel).

## The recruiting yard

`src/ui/town-recruit.ts`, shared parts `src/ui/muster.ts`, set
`art/sets/muster-yard`, layout `art/ui/muster-yard.json`. A stage of 996 x
744 of the cabinet's own oak, open over the yard and over the army.

| Thing | Means |
| --- | --- |
| Six lots on the town's own ground | the panorama's dwelling, and before it the creatures that wait: one figure, two from 4, three from 10; the red seal is their number, the plate the name and the price of one |
| A dark shape | nobody waits; the scroll says when more come |
| A pale ghost of a house with a sign | not built; a press leads to the Build window |
| Light on the ground | the chosen lot, the only one that breathes; left and right go on |
| The scroll and the large plaque | how many (all of them at first), what they cost, Recruit: taking all is one press |
| A green ribbon by the name | a Drill they have learnt |
| Portrait or crest, and the army | who takes them, with a ring round the slot; it changes to the garrison when the hero has no room |
| The drum and its plaque | Recruit all (R) with the whole price |

- Yards are 968 x 340, one take of 768 px per faction made longer in its
  middle; dwellings and creatures stand on them at their own size.
- **A dwelling on the map** (`src/ui/site-hire.ts`) is one lot of the same
  yard, 748 x 500 over the dimmed map (`enterScene` with no faction): the
  map's own picture of it, on the ground it stands on (`groundYard`).
- The pictures of both rooms are fetched when a town is opened
  (`fetchRooms` in `src/ui/town.ts`), none with the first download.
- `node tests/ui/town-check.mjs --part=rooms` looks at all of this in every
  faction's colours; it is part of `npm run ui:gate`.

## The battle

`src/ui/battle/rail.ts` and `rail.css`, set `art/sets/battle-rail`, layout
`art/ui/battle.json` (bead `border_marches-bzc.322.6`). The field fills the
whole window; two things lie over it.

| Thing | Means |
| --- | --- |
| The rail at the foot, a general's carved parapet | everything a player can order |
| A face in a gilded frame at each end | the two heroes, the attacker's at the left; a crystal with the mana left; the frame in the light belongs to the side that acts. An army without a hero hangs its banner there |
| Brass discs | what every turn has: the spellbook, the Command, Wait, Defend |
| Gold-lined compartments, two deep | the stack's abilities and pages, item acts, the catapult, the extra turn, Undo, Retreat (a white flag); at the right Auto, Speed, what happened (the scroll), help |
| The niche in the middle | the stack whose turn it is: face, health of the creature in front, count, shots, effects with the rounds they last; a press opens its full card |
| The dark plaque | the status line: what a click does now, and under it the last thing that happened |
| Parchment over the commands | a spell or an act being aimed: what it does, its choices, Echo and Fuel, the way back and the red way out |
| Banners on a gilded lance over the sky | the turn order in the sides' colours, the first one lower and in the light; a small board starts the next round |

- **No words on the commands.** A picture dark on its brass cannot be used
  now, a black one is spent, a lit one is being aimed or switched on. The
  card on hover, focus or a long press has the name, the key, the rule and
  the reason.
- **A strip, not a stage.** The oak repeats sideways: the rail is as wide as
  a window up to 1300 px and 1248 px in a larger one. `railFit` gives the
  whole rail one scale, the largest that keeps the field at the size it had
  (`tests/ui/battle/rail.test.ts`). Under 1240 px the plaque stands on the
  rail's edge instead of between the commands.
- **Nothing covers the field**: the aim's parchment takes the place of the
  commands, the turn order hangs in the sky, and `stageView` puts the field
  above the rail (`footHeight` in `screen.ts`).
- **A frame of any size at 1:1** is a `border-image` whose border is as wide
  as its slice, with `repeat` (`.bm-status`, `.bm-cast`, `.bm-round`).
- **The canvas drawn every frame ends at the rail.** The ground beside and
  under it is a still canvas of its own (`apron` in `screen.ts`): a canvas of
  the whole window made each frame about a tenth slower on a 4K screen.
- A status of more than two lines gets smaller letters, then the taller
  plaque in the place of the stack's name.
- While the enemy acts the rail keeps the player's own commands (dark), so
  nothing on it jumps.

## The market

`src/ui/town-market.ts`, set `art/sets/market-screen`, layout
`art/ui/market.json` (bead `border_marches-bzc.322.12`). A stage of 996 x 744:
a stall under the awning of the town's people, one take of a compartment
repeated for the eight shelves.

| Thing | Means |
| --- | --- |
| The left shelves, "You give" | what the player has, with the number on the plate; a press puts it on the scales |
| The right shelves, "You get" | what the trader has; the plate is the rate in the thing being given ("1 for 10" and its icon) |
| A lit shelf | what is on the scales; choosing on one side what lies on the other swaps the two |
| The scales | the piles grow with the amount; they hang uneven while the player has too little |
| The scroll | the bargain in one line, the slider, less, more, All; or what is missing |
| The red plaque | Trade (Enter); the window stays open, left and right change the amount |

- The slider counts **whole bargains**, not pieces given: no position of it
  wastes anything (`bargain`, `mostBargains`), and gold that is left over
  comes back and is said.
- The scales are the painted ones: a canvas moves their columns by whole
  pixels on a spring (`scales`). The trader breathes, the lantern glows, a
  trade flies to its shelf and the number there counts. All of it rests with
  the Motion setting off.

## The builder's table

`src/ui/town-build.ts` (the window) and `src/ui/town-board.ts` (the board),
layout `art/ui/builder-table.json`, put together from the masters of the
other screens (bead `border_marches-bzc.322.14`; the sepia plan of the town
that lay here before was the town's picture a second time and named nothing;
its set is in git). The question it
answers in two seconds: what can I raise today, what does it cost, what am I
saving for? Every building has a tile in a fixed place on three rows of
boards: Town (hall, fort, guild) and Economy; the Creatures by tier, each
Drill hanging under its dwelling; Special and Harbour. Nothing is sorted by
state, nothing scrolls, and no pointing is needed for a name, a price or a
state.

| A tile | Means |
| --- | --- |
| A bright slip, a hammer sign, a green plate "Build today" | can go up now; after the day's building the sign is grey and it says "Tomorrow" |
| A duller slip, a red plate with "4300 (gold) 8 (wood) short" | too dear; the same resources are underlined in red in the price |
| A slip in the shade, a grey picture, a padlock with the building's name | needs that one first ("Needs 2 buildings" where two are missing) |
| No slip, the building itself on the boards, a tick, "Built" | stands |
| Small lozenges | the levels of one place, full ones stand; the tile offers the next |

- **The chosen one** has a gold frame and the scroll: what it is for, its
  levels, and, if locked, every building still missing in the order it can go
  up, with the price of all of it together (`roadTo`, `roadCost` in
  `town-hall.ts`). The same numbers stand on red seals on the tiles
  themselves: the mark is on the needed tile, which carries its own name.
- Beside the scroll the price against the treasury and the red plaque:
  Build, or why not, or what a finished building is for.
- The 64 px town sprites stand on the tiles, the picture of the town's
  panorama on the scroll, both at 1:1. A new faction or building needs
  nothing here but fits only three tiles to a half row and six creatures
  (`tests/ui/town-board.test.ts`).
- Without a dock the harbour's places are closed by a carved panel.
- By touch the steps on the scroll are lower than 40 px: the same numbers
  are on the large tiles.

`node tests/ui/town-check.mjs --part=rooms` opens both in every faction's
colours, chooses every building at every level (no word may leave its tile, the
scroll, the plaque or the price) and measures the contrast of every word with
the picture under it (at least 4.5).

## The level-up

`src/ui/level-up.ts`, set `art/sets/level-up`, layout `art/ui/level-up.json`:
the hero's side of the travelling cabinet, 936x594 over the dimmed map, and
three arches of 224x520.

| Thing | Means |
| --- | --- |
| The portrait, its name on brass | who; the life is in the card |
| Six small cells | the skills held; the cell that the arch under the pointer fills or raises is lit |
| Four discs | the stats; what grew with this level is lit, with its `+1` |
| A blue arch, a green one, a plum one | a skill (or a stat), a feat, a vow |
| The studs | the rank after the choice, the newest one in the light |
| The sheet | what the hero gains **now**; a vow also what it forbids, in red |

- **The arch is the button.** One press takes it: 1, 2, 3, or the arrows and
  Enter. Enter alone takes nothing: a level is for good.
- The sentence is `skillGain`, `featGain` and `vowPrice` in
  `src/data/gains.ts`: one sentence of at most 14 words (a vow's price 10),
  no ranks by name, no pattern. A new skill needs three lines there; a new
  feat needs one when its rule is longer than that (`level-up.test.ts` says
  so). The whole rule, with the other ranks, is the card on hover.
- No card opens by itself under a resting mouse: the parts get theirs at the
  first real move (`atFirstMove` in `painted-scene.ts`).
- The upper right corner of the velvet is free, for a mark such as "this
  brings a mighty feat nearer".

`node tests/ui/realm-check.mjs --only=level` opens it, takes an arch by mouse
and keys, and puts every skill, rank, feat and vow on an arch: no word may
leave its sheet, and every word has a contrast of at least 4.5
(`tests/ui/contrast.mjs`).

## The adventure map's side panel and bar

`buildSide` and the `render...` methods of `src/ui/game.ts`, styles
`src/ui/side-panel.css`, set `art/sets/side-panel` (nine small pictures),
layout `art/ui/side-panel.json`. One carved piece of the battle rail's woods
round two sides of the map. It is always in view: dark oak, thin gold, and
one loud thing, the plaque.

| From the top | Means |
| --- | --- |
| The crown (from 960 px of height) | the realm's name and colour |
| The framed map | takes what height is left, 122 to 292 px |
| Eight places for heroes | a face between moves (green) and mana (blue); gold light: chosen; grey: tired; a green `+`: a level waits; a shut door: room for another |
| Six places for towns (nine in a tall window from the seventh town) | the town as it stands, how many wait to be hired, `Build`, the name; shutters: room for more |
| The portrait | a press opens the hero's own screen; the player's colour round it |
| Beside and under it | name, class, the thin gold way to the next level, four stats, moves and mana, the army |
| Six pictures, the treasure map as the seventh | the commands; name, key and use in the card |
| The red plaque | End turn; on another player's turn it rests and says whose |

- **Fixed places.** Every row has its place whether it is full or not, so
  nothing below ever moves; the panel does not scroll from 690 px of height.
- **The panel is 320 px wide at every size** and the bar 44 px high: the map
  has 22 px more than before.
- A gold line round a dark field (`cell`) frames everything, at any size, as a
  `border-image` of 5 px; `dressed` in `painted-scene.ts` lays it on.
- Names stand whole: every named hero's fits its box, on two lines if it must,
  and the bar's own lines name no hero. The check tries them all.
- A frame belongs to the bar, not to what stands in it: a town's header shows
  the same resources without one.

`node tests/ui/realm-check.mjs --only=side` looks at the first day, six heroes
with six towns, another player's turn and a player without a town: no cut
word, no scrolling, every command by its picture, its card, and contrast.
