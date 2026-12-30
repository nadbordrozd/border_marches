# Icons asset contract

Status: draft (2026-11-24, bead `border_marches-bzc.17`; orchestrator call,
the user said "make all the decisions"). Specialises
[`../ART_DIRECTION.md`](../ART_DIRECTION.md) for the small symbols of the
interface: spells, artifacts, secondary skills, feats and vows, battle
conditions and ground, the hero sheet's stats and the five school emblems.

## Inventory

Four studio sets, one per family, derived into `public/assets/icons/<kind>/<id>.png`
and listed in `src/assets/icons.ts` (`ICON_ASSETS`, looked up with
`iconFor(kind, id)`):

| Set | Kinds | Content |
| --- | --- | --- |
| `art/sets/icons-spells` | `spell` | 50 battle and 10 adventure spells ([CONTENT_SPELLS.md](../../design/CONTENT_SPELLS.md)) |
| `art/sets/icons-artifacts` | `artifact` | 30 Trinkets, 20 Wonders, 6 cursed Wonders, 12 Marvel pieces, 4 assembled Marvels, 12 consumables ([CONTENT_ARTIFACTS.md](../../design/CONTENT_ARTIFACTS.md)), the Keystone relic |
| `art/sets/icons-conditions` | `condition`, `ground` | 25 catalogue condition kinds plus Sworn, Challenged and the demo Guarded, 7 ground kinds plus Sweets; 16 px variants for stack overlays; the spellbooks' six in `icons-conditions-books` |
| `art/sets/icons-heroes` | `skill`, `feat`, `vow`, `stat`, `school`, `fallback` | 24 skills, 28 feats, 12 vows ([CONTENT_HEROES.md](../../design/CONTENT_HEROES.md)), the 14 hero-sheet stats (Attack, Defense, Power, Lore; Mana, Movement, Experience, Level, Sight, Morale, Luck, Command, Spellbook, Scroll case), the five school emblems, and one fallback per kind |

Content ids are the catalogue names in kebab case without apostrophes
(`Ringmaster's Whip` -> `ringmasters-whip`, `The Sky Falls` ->
`the-sky-falls`); `contentId(name)` in `src/assets/icons.ts` makes them.

Since bead `border_marches-bzc.233` artifacts, spells and skills (and,
since bead `bzc.237`, feats and vows) are being redrawn at **64 x 64** in
the map-pickup style, sets `art/sets/icons-64` and `icons-64-heroes`,
files under `public/assets/icons/<kind>-64/`: see
[Icons at 64 px](#icons-at-64-px-bead-border_marches-bzc233). Every id of
those five kinds is redrawn, and bead `bzc.241` dropped their 32 px
outputs. The rest of this file describes the 32 px symbols, which stay for
conditions, ground, stats, school emblems, the fallbacks, the shell marker
and War Paint's page take.

## Geometry

- Native size **32 x 32** (spellbook, inventory, skill and feat lists,
  hover cards), shown at 1x or integer multiples. Conditions also have
  **16 x 16** variants made as their own takes at 16 px (stack overlays in
  battle); there is no downscale anywhere. The 64 px redraws have their own
  display rule ([below](#geometry-and-display-rule)).
- The symbol fills most of the square with a margin of a few pixels; the
  frame is not part of the take.
- Never downscaled, never mirrored (the light would come from the wrong
  side).

## Frames (drawn by code)

Frames are a recorded derivation in code, never baked into a take: the
same take can sit in any frame, and a frame colour change needs no new art.
`iconFor` returns the frame; `src/ui/icons.ts` draws it in the interface and
`art/review/icon-sheet.mjs` draws it identically on the review sheets.

The frame of a 32 px icon is a 38 x 38 box: a 2 px border in the frame
colour, then a 1 px bevel between the border and the icon, the light tone
on the left and bottom edges (the sun is at the bottom left) and the shadow
tone on the top and right. The inside is transparent: the panel shows
through, so the icon is readable on light and dark panels alike.

| Frame | Colour | Shadow | Light | Used by |
| --- | --- | --- | --- | --- |
| Bloom | `#4caf50` | `#2e7d32` | `#a5d6a7` | Bloom spells, conditions, ground and Greencraft |
| Accord | `#3f7fd9` | `#24508f` | `#a9c8f5` | Accord ... and Covenant |
| Clock | `#d4a017` | `#8a6508` | `#f5dc7a` | Clock ... and Horology |
| Hush | `#8a63b8` | `#4e3270` | `#cdb4ea` | Hush ... and Quietus |
| Storm | `#d9472b` | `#8e2414` | `#f5a08f` | Storm ... and Stormcalling |
| Trinket | `#b07a45` | `#6e4522` | `#e0b98c` | Trinkets (bronze) |
| Wonder | `#aab4c2` | `#5d6878` | `#e6ebf2` | Wonders (silver) |
| Cursed | `#7d9a2c` | `#3d4d12` | `#c7dd7a` | cursed Wonders and The Upper Bulb (sickly green) |
| Piece | `#e8b923` | `#9a7208` | `#fff0a8` | Marvel pieces (gold) |
| Marvel | `#ff9f1a` | `#a8520a` | `#ffd9a0` | assembled Marvels (orange gold) |
| Consumable | `#c9b38a` | `#7d6a45` | `#efe3c4` | potions, papers and tools (parchment) |
| Skill | `#8c96a6` | `#4a5260` | `#d3d9e2` | army and journey skills (steel) |
| Feat | `#2fa39a` | `#17605a` | `#a3e3dc` | feats (teal) |
| Vow | `#5a6273` | `#2b303b` | `#a9b1c2` | vows (slate) |

School colours stay away from the essence violet (`#a855f7`, Hush is a
duller plum) and from each other on a colour-blind check by value as well
as hue: Clock is the lightest, Hush the darkest. Stats, school emblems and
conditions without a school (Lucky is Bloom; rock, corpse, bones, wreck
have none) are shown unframed, or in the frame their screen chooses.

## Readability

- One concrete object per symbol, a big silhouette, a dark outline, flat
  saturated colours with one shadow tone; a symbol reads at 32 px on both
  a light (`#f2f2f2`) and a dark (`#1e2126`) panel.
- No letters, numbers or text in a symbol: names and numbers are drawn by
  the interface.
- Family members that share an idea (the Thorned condition, the Thornskin
  spell, the Thornmail Vest) use different objects, so the icons are not
  mistaken for one another.

## Recipe

`generate-image-v2`, 32 x 32, no background, layers `style`,
`light-bottom-left`, `class-symbol-32`, subject. One call returns 64
candidates; the subject lists 7 to 12 things ("each image shows exactly
one of these N things, each thing about equally often: (1) ...; (2) ..."),
so one call covers 7 to 12 content ids with 4 to 9 takes each, and the
clearest take of each is accepted. The recipe data is
`art/review/icon-recipes.mjs` (appends, never edits), the picks and
verdicts `art/review/icon-picks.mjs`.

Worked: concrete everyday objects named with their colours ("a shiny gold
hand bell with a wooden handle"); the model lays a list of up to 12 out
evenly. Did not work / watch for: hats grow faces (the thinking cap); a
blank candidate now and then; a part of an object comes back as the
whole object (an hourglass bulb drawn as an hourglass: describe the part's
own shape instead); black subjects (a cat, a crow, an iron ball) nearly
vanish on a dark panel, so ask for charcoal grey with a light chest or
bright eyes; "sleepy" subjects grow Z letters (rejected).

## Coverage (bead `border_marches-bzc.17`)

Every catalogue id has its own icon; `ICON_MISSING` is empty.

| Family | Own icons | Notes |
| --- | --- | --- |
| Spells | 60 / 60 (50 battle, 10 adventure) | school frame |
| Artifacts | 84 / 84 (30 Trinkets, 20 Wonders, 6 cursed, 12 pieces, 4 Marvels, 12 consumables) | grade frame |
| Conditions | 25 / 25 at 32 px, 25 / 25 at 16 px | school frame |
| Ground | 7 / 7 | school frame for fire, brambles, mist |
| Skills | 24 / 24 | school frame for the five school skills, steel otherwise |
| Feats, vows | 28 / 28, 12 / 12 | one icon each, none shared |
| Stats, schools | 14 / 14, 5 / 5 | unframed / school frame |
| Fallbacks | 9 (one per kind) | for ids added later |

31 PixelLab calls (`generate-image-v2`, 64 candidates each, 1,984 takes),
US$2.55 recorded in `art/costs.jsonl`: 3 samples, 21 batch calls, 3 at
16 px, 1 for the fallbacks and 2 re-rolls (the Upper and Lower Bulb drawn
as whole hourglasses; a black Jinxed cat and a dark Leeched leech that
vanished on a dark panel). 283 takes accepted, every other take rejected
with a reason (`verdicts.json`).

Review sheets (not in git): `.orchestration/screens/bzc17/*.png`, rebuilt with

```sh
node art/review/icon-sheet.mjs .orchestration/screens/bzc17/spells.png spells
node art/review/icon-grid.mjs /tmp/bloom-a.png icons-spells bloom-a   # one recipe's 64 takes
```

## Additions outside the content tables (bead `border_marches-9is`)

The gallery found five ids on the fallback icon. They are catalogue entries
by their game id, added in `art/review/icon-catalogue-build.mjs` (not read
from a design table):

| Id | Kind | Frame | Icon (32 px / 16 px) |
| --- | --- | --- | --- |
| `sworn` | condition (Realm, FACTION_HUMANS) | Accord | two crossed swords tied by a blue bow / the same with a ribbon band |
| `challenged` | condition (Realm) | Accord | a thrown steel gauntlet with a blue cuff / the same, tilted |
| `demo-guard` | condition (Guarded, battle grammar demo only) | Accord | a knight's helmet with a blue plume / the same |
| `sweets` | ground (remains, RULES_V2; nothing leaves it in v0.2) | none | a heap of wrapped candies |
| `keystone` | artifact (relic, CONTENT_MAP_OBJECTS 4) | Marvel, as the hero screen colours relics | a wedge of carved sandstone with a gold gem |

Recipes `conditions-e`, `conditions-e-16`, `conditions-f-16` (a re-roll: the
first 16 px gauntlets were all grey, without the 32 px icon's blue cuff) and
`relics-a`; 4 PixelLab calls, US$0.33. The 16 px badges are their own
16 px takes, never a downscale. Rejected: crossed swords without the ribbon
(a battle sign, not an oath), gold-banded keystones (read as a bucket) and
grey slabs with a flame gem (read as a candle or a tombstone).

## The Candy Kingdom (bead `border_marches-bzc.112`)

| Id | Kind | Frame | Icon (32 px / 16 px) |
| --- | --- | --- | --- |
| `stuck` | condition (FACTION_CANDY 3; added by game id in `icon-catalogue-build.mjs` until CONTENT_SPELLS 2.1 lists it) | Clock | a boot lifting off with pink taffy strings pulling it back (`conditions-g#2`) / an upright boot in a big pink taffy puddle (`conditions-g-16#61`) |
| `flypaper-ribbon` | artifact (Wonder, FACTION_CANDY 5.2; data bead bzc.111; added by game id until CONTENT_ARTIFACTS 3 lists it) | Wonder | a curling yellow flypaper strip from a red cap with a grey fly (`wonders-candy-a#4`) |

No yellow in Stuck, so it stands apart from its gold Clock frame; the
Flypaper Ribbon is a paper strip with grey flies, not taffy, so the two are
not mistaken for one another. Rejected: bare boots without taffy (read as
Movement), pink blobs without a boot (read as a gumdrop).

## The Deepforge (bead `border_marches-bzc.131`)

| Id | Kind | Frame | Icon (32 px / 16 px) |
| --- | --- | --- | --- |
| `steam` | condition (FACTION_DWARVES 3; added by game id in `icon-catalogue-build.mjs` until CONTENT_SPELLS 2.1 lists it) | Storm | a big white steam cloud from a brass elbow pipe (`conditions-h#16`) / the same at 16 px (`conditions-h-16#24`) |
| `shell` | marker (the Mortars' lobbed shell on its hex and the battle timeline, FACTION_DWARVES 5; not catalogue content: `MARKER_ICONS` in `src/assets/icons.ts`, files under `markers/` and `markers-16/`) | none | a brass shell with dark fins landing nose down in a red and white target ring (`conditions-h#53`) / the ring with the shell coming down at an angle (`conditions-h-16#53`) |
| `pocket-boiler` | artifact (Wonder, FACTION_DWARVES 5.2) | Wonder | a round copper boiler with brass bands, a glowing firebox door, a brass chimney with a white puff and a leather strap (`wonders-dwarves-a#9`): master accepted, catalogue entry and output wait for its data row (bead bzc.130), as the Flypaper Ribbon did |

The Steam icon is a cloud from a pipe, the Pocket Boiler a whole boiler with
its firebox, so the two are not mistaken for one another; the shell is a
brass shell over a target ring, not the Horde's round black bomb. Rejected:
whistles on a U pipe (a plumbing fitting), diagonal whistles (a horn at
16 px), lone falling shells (a bullet, and a pencil at 16 px), upright shells
in a ring at 16 px (a red potion flask), boilers with loop handles (a bucket)
and boilers without steam (a barrel).

## The Lost World (bead `border_marches-bzc.213`)

| Id | Kind | Frame | Icon (32 px) |
| --- | --- | --- | --- |
| `war-paint` | creature page (the Shamans' War Paint, FACTION_LOST_WORLD 5; not catalogue content: `CREATURE_PAGE_ICONS` in `src/assets/icons.ts`, found by `iconFor("spell", "war-paint")`, file under `pages/`, picked in `art/review/icon-picks.mjs` as kind `page`) | Bloom | a cream bone bowl brimming with crest-orange paint, one drip down its side and three orange strokes rising, the page's effect look (`war-paint-a#0`) |

Unlike Mend, Thunderclap and Last Breath (then `SPELL_ICON_ALIASES`,
borrowed icons), War Paint has its own take. Since bead `bzc.238` all four
pages have 64 px icons ([below](#spells-and-creature-pages-bead-border_marches-bzc238));
this take stays as War Paint's 32 px icon. The three strokes have no black outline
in every candidate of the recipe; they read at 1x on light and dark and are
accepted as paint, not an object. Rejected: horned handles (a helmet-like
pot) and long drips (a leak or a tail at 1x); the other candidates are spares.

## The spellbooks' shared conditions (bead `border_marches-bzc.310`)

Set `art/sets/icons-conditions-books`, the condition recipe with one call at
32 px (`books-a`) and one at 16 px (`books-a-16`): 2 calls, US$0.162. Six
conditions that borrowed icons until then
([MAGIC_V3.md](../../design/MAGIC_V3.md) section 5).

| Id | Frame | Icon | 32 px / 16 px take |
| --- | --- | --- | --- |
| `double-blow` | Accord | two steel swords side by side (Sworn's are crossed and tied) | `books-a#1` / `books-a-16#9` |
| `armoured` | Accord | a steel breastplate with gold trim (Shielded is a round shield) | `books-a#18` / `books-a-16#18` |
| `enraged` | Storm | an angry red bull with white horns (Fired Up is a burning fist) | `books-a#19` / `books-a-16#27` |
| `bloodthirsty` | Hush | a red mouth with two long fangs (Leeched is a leech) | `books-a#21` / `books-a-16#35` |
| `terrified` | Hush | a green screaming face (Shaken is a pale ghost) | `books-a#58` / `books-a-16#51` |
| `dazed` | Clock | a blue spiral with gold stars (Asleep is a cloud) | `books-a#54` / `books-a-16#38` |

Rejected: a hammer with stars (one blow, and a thin handle at 16 px), a pink
face with spiral eyes (the spirals are lost at 16 px), a scared mouse (a
creature, not fear) and a round red angry face (a red ball at 16 px).

## Plague, Long Night and the lowered Defense (bead `border_marches-bzc.312`)

Set `art/sets/icons-conditions-night`, the same recipe: `night-a` at 32 px and
`night-a-16` at 16 px, 2 calls, US$0.163. Plague and Long Night showed the
64 px painting of their spell on the badge until then.

| Id | Frame | Icon | 32 px / 16 px take |
| --- | --- | --- | --- |
| `plague` | Hush | a beaked plague doctor's mask with one green eye | `night-a#0` / `night-a-16#16` |
| `long-night` | Hush | a black bat across a big orange moon | `night-a#5` / `night-a-16#45` |
| `guard-down` | Bloom | a blue shield split in two: a Defense lost as the price of one's own spell (Smash Everything!); not a condition kind, `conditionIconId` picks it over Venomed's drop | `night-a#14` / `night-a-16#22` |

Rejected: the mask from the front (a skull at 16 px), a crimson moon with a
small bat (a red ball), a red crescent with a star (a flag's emblem) and a red
shield (red is Attack's colour).

`art/review/icon-catalogue-build.mjs --check` says whether
`src/assets/icon-catalogue.json` is what the documents make; a test runs it.
A renamed feat keeps its id there (`KEPT_IDS`).

## Naval content (bead `border_marches-bzc.159`)

The naval spells, Seafaring and the sea artifacts
([NAVAL.md](../../design/NAVAL.md) 7), catalogue entries by game id in
`icon-catalogue-build.mjs` until the CONTENT_* tables list them.

| Id | Kind | Frame | Icon (take) |
| --- | --- | --- | --- |
| `call-the-boat` | spell | Accord | a rowing boat with a blue sail and a brass hand bell (`naval-a#2`) |
| `scuttle` | spell | Hush | a pale wooden boat going down nose up with bubbles (`naval-a#11`) |
| `lily-road` | spell | Bloom | lily pads with a pink water lily (`naval-a#27`) |
| `fair-wind` | spell | Storm | a full sail with a blue swirl (`naval-a#32`); not Gust's cloud |
| `tidal-wave` | spell | Storm | a curling blue wave (`naval-a#44`) |
| `seafaring` | skill | Skill | a ship's wheel (`naval-a#57`) |
| `captains-tricorne` | artifact | Trinket | a navy tricorne with a white feather (`sea-a#5`) |
| `brass-sextant` | artifact | Trinket | a brass arc frame with its scope (`sea-a#14`) |
| `mermaids-comb` | artifact | Trinket | a pink shell comb with a pearl (`sea-a#16`) |
| `ship-in-a-bottle` | artifact | Wonder | a corked bottle with a ship inside (`sea-a#20`) |
| `ships-anchor` | artifact | Wonder | a blue-grey anchor wound with rope (`sea-a#37`) |
| `conch-of-the-deep` | artifact | Wonder | a spiral conch with a pink mouth (`sea-a#44`) |
| `the-drowned-mans-locket` | artifact | Cursed | a silver locket wrapped in seaweed (`sea-a#61`) |
| `corsairs-cutlass` | artifact | Wonder | two crossed cutlasses tied with a red knot (`sea-cutlass-b#9`) |

The first cutlasses were near copies of the Tin Sabre (a bandana take had it
skewered on the blade), so the re-roll asked for other shapes and the
crossed pair was taken. Rejected too: dark wheels and black anchors that
sink on a dark panel. 3 calls, US$0.25. Review sheet (not in git):
`node art/review/icon-sheet.mjs <out.png> spells/scuttle artifacts/ships-anchor ...`.

The Lily Road pads on the path preview are drawn in code
(`src/render/map/map-view.ts`), not icons.

## Hero sheet stats (bead `border_marches-bzc.82`)

The Heroes II style hero sheet shows every number as an icon. Recipe
`stats-b` (seed 17409, one call, 64 takes) added ten `stat` icons beside
the bzc.17 four:

| Id | Icon | Take |
| --- | --- | --- |
| `mana` | a tall blue crystal with a white shine | 0 |
| `movement` | a brown boot with a white wing at the heel | 25 |
| `experience` | a gold star with a shine | 42 |
| `level` | a laurel wreath tied with a red ribbon | 27 |
| `sight` | a brass spyglass | 28 |
| `morale` | a red heart with a gold crown | 29 |
| `luck` | a gold horseshoe, open end up | 30 |
| `command` | a red marshal's baton with gold ends | 36 |
| `spellbook` | a purple spellbook with a gold star and clasp | 44 |
| `scroll-case` | a leather scroll tube with a strap | 47 |

Rejected: cyan crystal clusters (read as ice), dark crimson hearts (sink
on a dark panel), a book stood on its spine, upright tubes (read as
bottles), a broken laurel without its ribbon, a star with stray sparkle
pixels; every other take is a spare. The sheet is
`.orchestration/shots/bzc.82/icons-sheet.png`, rebuilt with
`node art/review/icon-sheet.mjs <out.png> stats`.

## Favicon (bead `border_marches-bzc.86`)

The browser-tab icon is a heater shield split crimson and royal blue in a
gold rim: two realms meeting at the march. Set `art/sets/favicon`, recipe
data and verdicts there; the files go to `public/` and `index.html` links
them with root-absolute paths that Vite rewrites to `./` under the relative
`base`, so they resolve under the GitHub Pages sub-path.

| File | From | Derivation |
| --- | --- | --- |
| `public/favicon-16.png` | `crest-a-16#34`, its own 16 px take | 88 recorded pixel edits snap its shades to five flat colours (outline `#160613`, gold `#e8ae1c`, gold shadow `#b8781a`, crimson `#a71238`, blue `#1e569a`) |
| `public/favicon-32.png` | `crest-b#41` | none |
| `public/apple-touch-icon.png` | `crest-b#41` | cropped to the 20 x 27 shield, x5, on an opaque 180 px plate in the theme colour `#1b1712` |
| `public/icon-192.png` | `crest-b#41` | x6, transparent |

Recipe `crest-a` was refused by PixelLab's content policy (no images, no
cost; its subject had a sword and a spear tip); `crest-b` is the same list
without them. The chevron crest was the runner-up (its maroon outline sinks
on a dark tab). 3 calls, 2 billed, US$0.164.

## Spellbook frames (bead `border_marches-bzc.99`)

The spellbook (Spellbook v3, `src/ui/spellbook-spread.ts`) shows each
spell on a parchment medallion inside an ornate frame of its school, gilded
when the hero has rank in that school (the Heroes III mastery frame). The
frame is its own asset, never part of the spell's take: the same 32 px
icon sits in it, and the code-drawn frames above stay for every other
screen.

| File | From | Derivation |
| --- | --- | --- |
| `public/assets/frames/spell-<school>.png` | `spell-frames/frames-c#4` Bloom, `#7` Accord, `#12` Clock, `#16` Hush, `#22` Storm | none |
| `public/assets/frames/spell-<school>-gilded.png` | the same take | recorded pixel edits from `art/review/spell-frames.mjs`: a gold fillet lining the hole (light on the left and bottom) and a gold rim with a dark ink line around the frame |

- 48 x 48, square with ornaments at the corners (a vine with four leaves;
  riveted blue steel; brass with four cogs; plum with silver crescent moons;
  red with orange lightning bolts), shown at 2x around the icon at 2x
  (the icon's top left at 8, 8). The transparent hole is 26 to 29 px; the
  icons' few pixels of margin overlap the inner bar edge a little, by design.
- The parchment is painted by CSS under the frame over the hole's bounding
  box, recorded per school in `src/ui/spell-frames.json` (written by the
  same script), so the hole stays transparent in the file.
- The gilded frame differs in outline and size, not only in colour, so a
  colour-blind player sees it too; on the Clock frame (brass already) the
  fillet and the ink line carry it.
- Recipe: `generate-image-v2`, 48 x 48, layers `style-frame` (the style
  text without the "frame, UI" negatives), `light-bottom-left`,
  `class-frame-48`; one call returns 25 candidates of a five-thing list.
  Worked: square frames "with slim bars" and an ornament per corner
  (`frames-c`). Did not work: round rings (`frames-a`; the square icon's
  corners cover the ring), thick bars (`frames-b`; a 22 px hole), 52 px
  thin frames (`frames-d`; reads as a plain box).
- 4 calls, US$0.33; every take has a verdict with its reason. Review sheets
  (not in git): `.orchestration/shots/bzc.99/spell-frames-sheet.png`
  (`node art/review/spell-frames.mjs --sheet <out.png>`: plain and gilded,
  1x and 3x, light and dark, with a sample icon on the parchment) and
  `spell-frames-outputs.png` (`studio-art.mjs sheet ... --set spell-frames --outputs`).

## Icons at 64 px (bead `border_marches-bzc.233`)

User (round 17): "the artifacts, spells and skills icons are ugly. they'd be
ok but in a different game. Here they are too low resolution and not as
nice as creatures or landscape. just look out of place." Studio call (the
user may overrule): those three families are redrawn at 64 x 64 as little
illustrated things in the style of the map pickups and creatures. This
section specialises the 32 px rules above for them; the shared direction
([ART_DIRECTION.md](../ART_DIRECTION.md)) is unchanged.

### Audit: where the icons show (before)

Measured by the screenshot tour (`node tests/ui/screens-check.mjs --icons
--size=1280x800 --out=.orchestration/icons/before`, which writes each
shot's icons with their file and drawn CSS size to `icons-1280x800.json`)
and read from the code for the canvas.

| Place | Families | Drawn at (CSS px) | Scale of a 32 px symbol |
| --- | --- | --- | --- |
| Spellbook medallions (adventure, battle, hero sheet, magic wheel) | spell | 64 | x2 |
| Level-up skill cards | skill | 64 | x2 |
| Learned-spell results, long-press and right-click inspect cards (`inspect.ts`) | spell, artifact, skill | 64 | x2 |
| Map card of a loose artifact | artifact | 64 | x2 |
| Gallery | all | 32 and 128 | x1, x4 |
| Hero sheet: figure, backpack, scroll case, skills and feats, all unframed 1:1 (bead bzc.322.1, [ui.md](ui.md)) | artifact, spell, skill, feat | 64 | x1 of a 64 px icon |
| Meeting and trade, magic guild and its pane, site dialogs | artifact, spell, skill | 32 | x1 |
| Tooltip heads | all | 32 | x1 |
| Battle action bar, battle spellbook list, cast head | artifact, spell, skill | 32 | x1 |
| Adventure map: a loose artifact on its cushion (canvas) | artifact | 32 world px | x1 of map pixels (the map zooms 0.75 to 2) |

The tavern names a hero's specialty in text, without an icon. The low-res
look comes from two things: every prominent place (the spellbook, the
cards) shows the 32 px symbol at x2, so one art pixel is two CSS pixels
where a creature on the map or in battle at zoom 1 has one; and a 32 px
generation can only be a flat symbol, while the creatures and map pickups
are shaded little illustrations. Before shots: `.orchestration/icons/before/`.

### Geometry and display rule

- Native size **64 x 64**, generated at that size (never an upscale of the
  32 px symbol). One art pixel is one CSS pixel at 64 px, the creatures'
  and map pickups' pixel size.
- The interface keeps its boxes (`src/ui/icons.ts`): scale 1 is a 32 px
  box, scale 2 a 64 px box, whatever the file. A 64 px icon in a 64 px box
  (spellbook, cards, inspect, map card) is drawn 1:1; in a 32 px box (lists,
  slots, action bar, tooltip heads) at exactly half, which a 2x screen shows
  one device pixel per art pixel, full detail and crisp (nearest-neighbour);
  on a screen under 2x the browser smooths it (`.gm-icon-fine`,
  `image-rendering: auto` under `max-resolution: 1.99dppx`) instead of
  dropping every other pixel. Enlargements (the gallery's x2) stay
  nearest-neighbour.
- The adventure map draws a loose artifact's 64 px icon 1:1 on its cushion:
  the size of the other big pickups (the chest, the scroll), rising at most
  16 px into the row above like a tree. It is seated by its lowest opaque
  row, 17 px above the cushion's foot, not by its canvas's bottom edge
  (bead bzc.240), so thin icons with empty rows under them (the Odd
  Cufflink, Reading Glasses, Knuckle-Dusters) rest on the cushion too. The
  rows are measured into `src/assets/artifact-bounds.ts`; a new or redrawn
  artifact icon needs its row there (the artifact pickups test re-measures
  every PNG and prints the table it expects).
- Frames stay code, unchanged: the same frame colours, its border and bevel
  measured in the box's pixels, so a framed 64 px icon in a 32 px box has
  the same frame as a 32 px symbol.
- While a family was part-redrawn, the id's 32 px symbol stayed in the
  manifest and its old set kept its output; `iconFor` picks the 64 px file
  where one exists (`ICONS_64` in `src/assets/icons.ts`). With every
  artifact, spell, skill, feat and vow redrawn, bead `bzc.241` dropped
  their 32 px outputs (225 files): the old sets keep their recipes,
  records, verdicts and masters as history, and `iconFor(kind, id, 32)`
  returns the 64 px file for those kinds.
- Keyword boxes draw icons at 16 px (conditions, ground, schools, stats);
  none of the three families appears there. A 64 px icon must not be put
  in a 16 px box (a 4:1 shrink); ask for `size: 16` instead.

### Visual language

- The same rendering as the map pickups and creatures: one chunky
  illustrated thing seen from the front with the camera slightly above,
  thick black outline, flat saturated colours with one shadow tone and one
  highlight, lit from the bottom left, a few real details; no frame, badge,
  ground patch or text.
- **Artifacts**: the object itself, lying or standing as it would on a
  table; weapons diagonal from the bottom left to the top right. Grade is
  the code frame, not the art.
- **Spells**: the spell's visible effect (a blaze, a sprout in healing
  light, a glowing oath shield), with a hint of the school's colour where
  the effect allows (Storm red tips, Bloom green and gold sparkles, Accord
  blue).
- **Skills**: a little scene or tool (an archery target with its bow,
  boots by a signpost). The five school skills share one pattern: a fat
  spellbook in the school's colour with its element rising out of it
  (Stormcalling: a red book under a storm cloud striking it).

### Recipe

Set `art/sets/icons-64`, prompt layer `class-icon-64` (+ `.negative`), after
`style` and `light-south-west`. `generate-image-v2` at 64 x 64, no
background, the accepted 64 px pickup chest `big-pickups/treasures-a#0` as
style image ("copy only the thick black outline, the pixel size, the chunky
shapes, the flat shading ... not the subject, not the colours"), style
options outline, detail and shading on, palette off. One call returns **16
candidates**; the subject lists up to 4 things ("each image a different one
of these N things, each about equally often: (1) ...") with hex colours,
so each thing gets about 4 takes. One call is about 10 subscription
generations, or about US$0.08 when billed.

Worked: concrete objects with their colours and pose; "a little scene or
tool" for skills; effects anchored on a thing (flames on grass tufts, a
sprout in earth). Did not work: a thin wizard's staff (spindly, lost its
black outline: re-rolled as the school book), a closed plain watch where an
open frosty one was asked for (fine but weaker), tornado and stain-like
blots on the storm book. Watch for dark subjects on a dark panel (dark
brown boots), and sparkles that crowd the edges at half size.

### Samples

4 calls (`artifacts-a`, `spells-a`, `skills-a`, `skills-b`), 64 takes, all
on the subscription (US$0 recorded); every take has a verdict with its
reason. Review sheets (not in git): `.orchestration/icons/sheets/` (one per
recipe, the finalists, and `accepted-64.png`, rebuilt with
`node art/review/icon-sheet.mjs <out.png> artifacts-64 spells-64 skills-64`).

| Id | Kind | Take | Icon |
| --- | --- | --- | --- |
| `tin-sabre` | artifact (Trinket) | `artifacts-a#6` | a chunky dented tin sabre with a plain brass knuckle-bow guard |
| `winters-pocket-watch` | artifact (Wonder) | `artifacts-a#4` | an open silver watch, icy face, frost and icicles |
| `blue-tonic` | artifact (consumable) | `artifacts-a#11` | a round corked bottle of bright blue tonic with bubbles |
| `wildfire` | spell (Storm) | `spells-a#3` | a blazing grass fire with flying embers |
| `second-spring` | spell (Bloom) | `spells-a#6` | a blossoming sprout in fresh earth in green and gold healing sparkles |
| `sanctuary-oath` | spell (Accord) | `spells-a#13` | a raised hand on a blue heater shield with a gold rim |
| `marksmanship` | skill | `skills-a#9` | an archery target with an arrow in the bullseye and a longbow leaning on it |
| `wayfaring` | skill | `skills-a#4` | travel boots beside a two-board signpost |
| `stormcalling` | skill (Storm school) | `skills-b#13` | a red spellbook under a storm cloud striking it with a yellow bolt |

The spell samples are level 2 to 5 on purpose: bead `bzc.235` may rename or
replace level-1 spells.

After shots (not in git): `.orchestration/icons/after/` (the whole tour at
1x with `--icons`, which seeds the rich hero with the redrawn content, and
the artifact showcase map `?view=map&map=artifacts` at zoom 1 and 2, 1x and
2x) and `.orchestration/icons/after-dpr2/` (hero sheet, spellbook and
gallery at 2x, `--dpr=2`). Every 64 px icon is drawn at 32, 64 or 128 CSS
px, never at another scale. In the spellbook the 1:1 icons sit inside the
48 px school frames shown at x2, so the frame's pixels are coarser than the
icon's; redrawing the frames at 96 px is a possible follow-up once the
spells are batched.

### Batch plan (next bead)

Remaining ids, by family, with the stable recipe above (4 things a call,
16 candidates, `class-icon-64`, the chest style image). Pick the clearest
take per id at native size and at half size on light and dark; re-roll a
thing (new id, new seed, changed words) when no take passes. Each family
is one bead and publishes on its own (at most 2-3 hours each); add each id
to `ICONS_64` and an `outputs[]` entry `public/assets/icons/<kind>-64/<id>.png`.

| Family | Remaining | Groups (one call covers up to 4) | Calls (+ about 20% re-rolls) |
| --- | ---: | --- | ---: |
| Artifacts | 92 | 32 Trinkets, 25 Wonders, 8 cursed (sickly-green hints), 11 Marvel pieces, 11 consumables, 5 Marvels and the Keystone | 23 (+5) |
| Skills | 22 | 4 school skills (Greencraft green, Covenant blue, Horology brass, Quietus plum book with its element), 18 army and journey skills | 6 (+1) |
| Spells | 62 now (Bloom 12, Accord 12, Clock 12, Hush 13, Storm 13), plus the War Paint page | follows bead `bzc.235`'s published spell list: **do not batch spells before it publishes** | 16 (+3) |
| Total | 176 | | about 54 calls |

Cost: about 54 calls x about 10 generations = about 540 subscription
generations (443 of 2,000 were left on 2026-12-02); billed calls are about
US$0.08 each, so a budget of US$4.50 covers the whole batch on credit.
Keep ids that share an idea apart (Second Spring's sprout and Sprout's
summoned Seedlings; Wildfire's blaze and Hothead's Burning; Thornskin,
Thornmail Vest and the Thorned condition); the 32 px conditions, feats,
vows, stats and school emblems are not part of the user's request and stay
as they are (a possible later family).

### Skills, feats and vows (bead `border_marches-bzc.237`)

The orchestrator's bead widened the batch plan above to the feats and vows,
which sit beside the skills on the hero sheet: a 64 px skill next to a
32 px feat would look out of place there. So every skill (25, with the
three samples), feat (28) and vow (12) has a 64 px icon now, in its own set
`art/sets/icons-64-heroes` (beside `icons-64`, so the parallel artifact and
spell beads touch other files), files under
`public/assets/icons/{skills,feats,vows}-64/`, listed in `ICONS_64`.

- Recipe: the stable recipe above, unchanged (`style`, `light-south-west`,
  `class-icon-64`, the chest style image, 16 candidates, up to 4 things a
  call). The four school skills use the Stormcalling pattern in one call:
  "a chunky open spellbook ... its element rising out of the pages" with
  the school's colour for the covers.
- Each skill, feat and vow is a little scene or tool that says what it does
  (Bulwark: a tower shield with two arrows stuck in it; Spillover: a tipped
  tankard pouring purple; Vow of Silence: a bell with its mouth tied up in
  red cloth). Ids that share an idea use different objects: Bonfire is a
  log tepee, Vow of the Pyre an iron brazier, Blaze of Glory a flaming
  sword, Wildfire a grass fire; Briar Patch a briar-wound bush, Burr an
  olive spiny ball, Ambush a bush with eyes; Lookout a watchtower, not the
  Sight stat's spyglass; Vow of the Still Air a straight jar, not the Blue
  Tonic's round bottle.
- Rejected, re-rolled once (`reroll-a`): Long Shadow lanterns without the
  asked light rings (a lantern alone does not say "reach"), and Banner red
  flags with one gold star (a national flag, not a war banner; now royal
  blue with a gold crown). Rejected too: a lightning bolt drawn as a letter
  Z, sickles crossed over wheat (an emblem look), black braziers, dark
  pouches and pots that sink on a dark panel, round jars like the potion.
- Hero sheet until bead bzc.322.1 ([ui.md](ui.md) since): the skill tiles and the
  feat and vow tiles draw a 64 px icon 1:1 in a 64 px framed box (the tile
  a little tighter, so the sheet still fits 1280 x 800 without scrolling);
  feats drop to the 32 px box (exact half) once there are more than six (a
  second row would not fit), and every tile does under a 1180 px wide
  window (six 64 px tiles no longer fit the column). Level-up cards and the
  inspect cards already had 64 px boxes; tooltip heads, the gallery's
  small tiles and the battle action bar keep their 32 px boxes (exact
  half).
- The tour's `--icons` seed also gives the rich hero four feats and two
  vows with 64 px icons.

| Id | Kind | Take | Icon |
| --- | --- | --- | --- |
| `greencraft` | skill | `schools-a#0` | a green spellbook open on its back with a curling vine and a pink flower rising out |
| `covenant` | skill | `schools-a#4` | a blue spellbook with two big linked gold chain links rising out, no stray sparkles |
| `horology` | skill | `schools-a#10` | a brass spellbook with a brass clock face and two cogs rising out |
| `quietus` | skill | `schools-a#14` | a plum spellbook with a lilac mist curl and a white crescent moon rising out |
| `onslaught` | skill | `army-a#0` | a red-gripped battle axe chopped into a round wooden shield with splinters flying |
| `bulwark` | skill | `army-a#7` | a tall riveted steel tower shield with two arrows stuck in it |
| `riposte` | skill | `army-a#9` | two crossed rapiers with gold cup guards and a white spark where they meet |
| `long-shadow` | skill | `reroll-a#4` | a brass lantern glowing yellow with golden rays reaching far out on every side (an aura that reaches further) |
| `vanguard` | skill | `army-b#0` | a red wooden chess knight with a small white pawn beside it |
| `banner` | skill | `reroll-a#10` | a swallow-tailed royal blue war banner with a gold crown and fringe on a pole with a gold spear tip |
| `lucky-streak` | skill | `army-b#8` | two white dice tumbling with a green four-leaf clover |
| `drill-sergeant` | skill | `army-b#13` | a shiny brass whistle on a coiled red cord with short blast lines |
| `ambush` | skill | `army-c#0` | a round leafy bush with two yellow eyes and a spear tip peeking out |
| `trailcraft` | skill | `army-c#4` | a steel machete slicing through big jungle leaves |
| `lookout` | skill | `army-c#10` | a chunky wooden watchtower on stilts with a red pennant, no ground |
| `deep-wells` | skill | `army-c#12` | a grey stone well brimming with glowing blue water |
| `quick-study` | skill | `journey-a#2` | a brown owl in round spectacles perched on a red book |
| `stewardship` | skill | `journey-a#6` | a fat sack of gold coins with a ring of brass keys |
| `silver-tongue` | skill | `journey-a#11` | a shiny silver theatre mask with a sly smile and a purple ribbon |
| `packrat` | skill | `journey-a#13` | a plump grey-brown rat carrying a bundle of cream scrolls |
| `wayfinder` | skill | `feats-a#0` | a rolled-out treasure map with a red X, a dotted path and blue magic sparkles |
| `seafaring` | skill | `feats-a#4` | a chunky wooden ship wheel with a brass hub and a curling blue wave |
| `spillover` | feat | `feats-a#9` | a wooden tankard tipped over, glowing purple pouring out over its rim |
| `bonfire` | feat | `feats-a#12` | a tepee of crossed logs with tall orange and yellow flames |
| `long-echo` | feat | `feats-b#0` | a curled brass hunting horn with wide white sound rings |
| `gleaner` | feat | `feats-b#5` | a tied sheaf of golden wheat with a steel sickle behind it |
| `cold-hands` | feat | `feats-b#9` | an icy pale blue fist with frost and icicles |
| `mob-rule` | feat | `feats-b#12` | a pitchfork crossed with a burning torch |
| `double-or-nothing` | feat | `feats-c#3` | a gold coin spinning on its edge with a white whirl and a sparkle |
| `seed-bombs` | feat | `feats-c#6` | a round brown seed-pod bomb with green sprouts and a lit sparking fuse |
| `field-surgeon` | feat | `feats-c#8` | an open brown doctor bag with a white bandage roll and a green bottle, no cross emblem |
| `green-thumb` | feat | `feats-c#12` | a clay pot with a leafy plant watered by a green watering can |
| `briar-patch` | feat | `feats-d#1` | a round bush wound with thorny brown briars, purple berries and a bright green venom drop |
| `burr` | feat | `feats-d#5` | a round olive burr ball covered in spines |
| `harvest` | feat | `feats-d#8` | a woven basket with a handle full of red apples and yellow pears |
| `windfall` | feat | `feats-d#12` | a leafy apple branch with red apples dropping off it |
| `shield-wall` | feat (Return in Kind) | `reroll-b#3` | Return in Kind: a round blue shield with a gold-hilted sword striking out across it, white motion lines |
| `mirror-ward` | feat | `feats-e#4` | an oval gold-framed hand mirror with a pale blue shine |
| `peace-dividend` | feat | `feats-e#11` | a white dove flying with a green olive sprig in its beak |
| `quickstep` | feat | `feats-e#13` | a pair of red dancing shoes with curved motion lines |
| `pile-on` | feat | `feats-f#3` | a big iron-banded wooden mallet smashing down in a yellow impact burst |
| `co-signer` | feat | `feats-f#4` | a parchment contract with two red wax seals and blue ribbons |
| `compound-interest` | feat | `feats-f#8` | stacks of gold coins rising like steps with a green sprout on the tallest |
| `gag-rule` | feat | `feats-f#14` | a heavy grey iron padlock locked on a chain |
| `bloodletting` | feat | `feats-g#3` | a small lancet knife beside a gold bowl catching a big red drop of blood |
| `thicker-than-water` | feat | `feats-g#4` | a big red drop of blood beside a smaller blue drop of water, apart from each other |
| `soaked-powder` | feat | `feats-g#10` | a hooped powder keg spraying water drops, its wet fuse fizzled out in grey smoke |
| `chain-lightning` | feat | `feats-g#12` | a yellow lightning bolt zigzagging between three blue water drops |
| `firewalkers` | feat | `feats-h#1` | a red-orange fire salamander walking unharmed through little flames |
| `blaze-of-glory` | feat | `feats-h#7` | a steel sword with its blade wreathed in orange and yellow flames |
| `vow-of-the-grave` | vow | `feats-h#9` | a grey tombstone with a lit purple candle in front |
| `vow-of-the-still-air` | vow | `feats-h#13` | a straight corked glass jar holding a small calm white cloud |
| `vow-of-the-pyre` | vow | `vows-a#4` | an iron brazier on three legs full of tall flames, a grey rim light so the bowl keeps its shape on a dark panel |
| `vow-of-the-opening` | vow | `vows-a#1` | a red-and-white rooster crowing, beak open |
| `vow-of-the-patient` | vow | `vows-a#6` | a small tortoise with a brown patterned shell walking |
| `vow-of-silence` | vow | `vows-a#7` | a brass bell with its mouth wrapped and tied up in red cloth (muffled) |
| `vow-of-the-borrowed-book` | vow | `vows-b#1` | a rolled cream scroll tied with a red ribbon and a brown luggage tag (a borrowed scroll) |
| `vow-of-the-unlettered` | vow | `vows-b#4` | a tipped-over blue ink pot spilling, a white quill lying snapped beside it |
| `vow-of-empty-pockets` | vow | `vows-b#8` | an empty brown pouch gaping open with a little grey moth flying out |
| `vow-of-the-barefoot-pilgrim` | vow | `vows-b#13` | two bare feet walking beside a pilgrim staff with a scallop shell |
| `vow-of-bare-hands` | vow | `vows-c#0` | two bare fists raised with white tape round the knuckles, no rings |
| `vow-of-flesh-and-blood` | vow | `vows-c#7` | a big red heart in front of a broken grey iron cog (flesh, not machine) |

18 calls (16 batch recipes and 2 re-rolls: `reroll-a` Long Shadow and Banner,
`reroll-b` Return in Kind, whose first shields with an arrow stuck in them
read as the Marksmanship target), 288 takes, all on the subscription
(US$0 recorded); 62 accepted, every other take rejected with its reason in
`verdicts.json`. Review sheets (not in git):
`.orchestration/icons-skills/accepted-64.png` (rebuilt with
`node art/review/icon-sheet.mjs <out.png> skills-64 feats-64 vows-64`) and
`half-size.png` (every icon at half size on the dark, wood and light
panels); screenshots `.orchestration/icons-skills/dpr1/` and `dpr2/`.

#### Scalding (bead `border_marches-bzc.239`)

The Deepforge's twenty-ninth feat (FACTION_DWARVES 5.2) drew the feat
fallback: it had no catalogue entry. It is now a row of CONTENT_HEROES 2's
feat table, in `icon-catalogue.json` and in `ICONS_64`, with the same recipe in the same
set (`scalding-a`, one call, 16 takes, US$0.0817 billed on credit: the
subscription was used up). The subject offered two things: a steel war
hammer with a red-hot head in hissing steam (Steam spent by a Strike leaves
Burning) and black tongs gripping a red-hot horseshoe.

| Id | Kind | Take | Icon |
| --- | --- | --- | --- |
| `scalding` | feat | `scalding-a#4` | a riveted war hammer with a red-hot orange head in a billowing white steam cloud |

Kept apart from Pile-on's wooden mallet with a yellow burst, the Steam
condition's cloud on a brass pipe, the Pocket Boiler and the fire feats.
Rejected: every pair of tongs (black iron sinks on a dark panel, and a
horseshoe in tongs reads as forging or a magnet), heads with runes (one an
R, one an @), a spiked mace head, a cheese-like cube and dull brown heads.
Note: `icon-catalogue-build.mjs` no longer reproduces the checked-in JSON
by itself (later hand edits: Return in Kind keeps the id `shield-wall`, and
the Accord level-1 and level-2 spells moved), so the entry was added to the
JSON by hand rather than by re-running the builder.

### Spells and creature pages (bead `border_marches-bzc.238`)

Every spell has a 64 px icon now: the 62 battle and adventure spells not
yet redrawn, beside the three samples (Wildfire, Second Spring, Sanctuary
Oath stay in `icons-64`), plus the four creature pages, in their own set
`art/sets/icons-64-spells`; files under `public/assets/icons/spells-64/`
and `pages-64/`, listed in `ICONS_64` (spells) and `CREATURE_PAGE_ICONS`
(pages).

- Pictures follow the plain spell texts of bead `bzc.235`
  ([CONTENT_SPELLS.md](../../design/CONTENT_SPELLS.md) 8.2): each is what
  the spell now does, with a hint of the school colour (Bloom green and gold
  sparkles, Accord blue, Clock brass, Hush plum, Storm red). Hothead is a
  red-gloved fist in a burst of fury (+3 Attack), no longer a burning helmet;
  Close Ranks is three shields in a wall (your stacks, +2 Defense); Soft
  Words a sword tied up in a soft blue ribbon (less damage).
- Ids that share an idea use different things: Poultice a bandage roll,
  Regrow a stump growing back, Mend a mortar of herbs, Second Spring a
  flower in earth, Sprout a cracked seed; Jolt one bolt, Thunderclap two
  goblin hands clapping lightning; Gust wind with leaves, Whiteout a snow
  cloud, Downpour a dark rain cloud, Fair Wind a sail; Broadside an
  explosion with cannonballs, Opening Salvo a cannon firing; First Bell a
  ringing gold bell, Late Bell a grey bell in cobwebs; Second Shift one
  ghost with a lantern, Everybody Up a coffin of ghosts; Tow Line a rope
  crackling with lightning, not an anchor (the Ship's Anchor artifact).
- Creature pages: Mend, Thunderclap and Last Breath borrowed Regrow's icon,
  Broadside's and the Hush emblem (`SPELL_ICON_ALIASES`, now empty); they
  and War Paint have their own 64 px icons in `CREATURE_PAGE_ICONS`. War
  Paint's 32 px take (bead `bzc.213`) stays as the page's `small` icon, for
  `iconFor("spell", "war-paint", 32)`.
- Recipe: the stable recipe above, unchanged; the subject opens "the
  visible effect of one magic spell, drawn as one chunky thing". Re-rolled:
  Hush Now (thin bows with a cut string, faint at half size: now a bow and
  arrows tied shut with a plum ribbon, in `mixed-a`), Bramble Row (thorny
  stalks that read as barbed wire), Dowse (bare spindly twigs) and Tow Line
  (anchors) in `reroll-a`. A second Bramble Row re-roll (`reroll-b`, rows
  of canes) came back as letter shapes (m, ?, cursive) and was rejected;
  the kept bramble bush (`reroll-a#2`) is close to the Briar Patch feat's
  bush (bead `bzc.237`) but sits in the green Bloom frame, the feat in the
  teal one, and the two never share a list. Rejected too: a contract with
  a word on it, stage curtains filling the square like a backdrop, a
  crescent leech that read as Lullaby's moon.
- Display: no layout change. The spellbook medallions (adventure, battle,
  hero sheet, magic wheel) and the learned-spell and inspect cards draw
  them 1:1; the guild rows, tooltip heads, the hero sheet's scrolls and
  specialty, the battle book's detail head and the cast strip (bead
  `bzc.234`) at exact half; the gallery at 64 and 128. Measured by the
  tour's `--icons` audit: every spell icon is drawn at 32, 64 or 128 CSS px.
  In the book the icon sits over its school frame (frame, then icon); the
  icons' outer pixels overlap the frame bars, as with the 32 px symbols at
  x2.

| Id | School, tier | Take | Icon |
| --- | --- | --- | --- |
| `poultice` | Bloom 1 | `bloom-a#0` | a half-unrolled linen bandage tied with a big green leaf, green sparkles rising; reads at half size on light and dark |
| `thornskin` | Bloom 1 | `bloom-a#5` | a wooden shield with a green bark rim and big cream thorns all over, clearly a shield, not a ball; reads at half size |
| `nettle` | Bloom 1 | `bloom-a#8` | three jagged dark green nettle leaves with white stinging hairs and a purple sting spark; fills the square |
| `feed` | Bloom 2 | `bloom-b#1` | a tipped burlap sack with a green leaf patch spilling golden plant food, the condition fed |
| `regrow` | Bloom 2 | `bloom-a#12` | a cut tree stump with a fresh green shoot and green healing sparkles; distinct from Second Spring's sprout in earth |
| `sprout` | Bloom 2 | `bloom-b#6` | a big cracked seed with a fat green sprout bursting out and green sparkles, the summoned Seedlings; apart from Second Spring's flower in earth |
| `bramble-row` | Bloom 3 | `reroll-a#2` | a hedge of round bramble bushes with dark red thorny stems and blackberries, the brambles grown in a row; apart from Thornskin's shield |
| `ripen` | Bloom 3 | `bloom-b#12` | a glossy red apple with a leaf glowing in gold sparkles, ripening; apart from Orchard Day's tree |
| `orchard-day` | Bloom 4 | `bloom-c#0` | a round apple tree heavy with red apples in green healing sparkles, the heal every turn |
| `scapegoat` | Accord 1 | `accord-a#0` | a little white goat with a blue collar and a gold bell, standing; outline holds it on the light panel |
| `close-ranks` | Accord 1 | `accord-a#5` | three blue gold-rimmed heater shields overlapping in a tight wall, the +2 Defense page; apart from Sanctuary Oath's one shield and hand |
| `change-places` | Accord 1 | `accord-a#8` | a blue and a red board-game pawn with a white swap arrow arcing between them |
| `share` | Accord 2 | `accord-a#14` | a loaf broken into two halves with blue sparkles between them |
| `sign-here` | Accord 2 | `accord-b#3` | an unrolled contract with grey lines, a signature squiggle, a blue wax seal and a quill; no letters |
| `soft-words` | Accord 2 | `accord-b#6` | a steel sword with a big soft blue ribbon bow round its blade and a pink heart, the blunted attack |
| `take-heart` | Accord 3 | `accord-b#8` | a big red heart with white wings and blue and gold sparkles, the extra turn |
| `change-of-heart` | Accord 4 | `accord-b#12` | a heart cracked down the middle, red half and blue half, the enemy turned to your side |
| `the-long-table` | Accord 5 | `accord-c#2` | a long banquet table with a blue cloth, plates, goblets and bread, the long table of the name |
| `first-bell` | Clock 1 | `clock-a#1` | a gold hand bell ringing with sound arcs and yellow sparkles, acting first |
| `late-bell` | Clock 1 | `clock-a#7` | a dull grey bell on a wooden beam draped in white cobwebs, acting last; apart from First Bell by colour and cobwebs |
| `appointment` | Clock 1 | `clock-a#9` | a brass alarm clock ringing and shaking with red sparks, damage when the round starts |
| `wind` | Clock 2 | `clock-a#13` | a big brass clockwork key with turning motion lines, winding a condition |
| `treacle` | Clock 2 | `clock-b#3` | a tipped glass jar pouring a thick golden-brown blob of treacle, the slowing goo; apart from Stuck's pink taffy |
| `quick-march` | Clock 2 | `clock-b#5` | a red marching drum with gold rims and cords and two crossed drumsticks, +1 Speed |
| `encore` | Clock 3 | `clock-b#9` | red theatre curtains drawn open with gold tassels and a gold star between, the extra turn |
| `forced-march` | Clock 3 | `clock-b#13` | a brass bugle with a red banner blowing gold sound arcs, all your stacks first; apart from Quick March's drum |
| `deadline` | Clock 4 | `clock-c#1` | a brass hourglass with red sand almost all run out, the debt falling due |
| `double-time` | Clock 5 | `clock-c#4` | a wooden metronome with its arm swinging fast in blurred trails, every stack's extra turn |
| `hush-now` | Hush 1 | `mixed-a#14` | a bow and arrows tied shut with a big plum ribbon bow, so they cannot shoot; the plum and the bow apart from Soft Words' blue-ribboned sword |
| `on-credit` | Hush 1 | `hush-a#5` | a stack of gold coins with a plum tag tied on and a red heart (heal now, pay later); reads at half size |
| `bad-omen` | Hush 1 | `hush-a#9` | a charcoal crow with a pale chest, yellow eye and plum sparkles; visible on the dark panel |
| `pass-on` | Hush 2 | `hush-a#13` | a hot potato with plum steam curls, the hot potato passed on |
| `lullaby` | Hush 2 | `hush-b#1` | a pale yellow crescent moon in a plum nightcap with a white pompom and little stars, no Z letters |
| `second-shift` | Hush 2 | `hush-b#4` | a pale ghost holding a glowing lantern, the risen Shades on their shift |
| `leech-line` | Hush 3 | `hush-b#8` | a fat glossy plum leech curled with a pink belly and a red drop at its mouth; visible on the dark panel |
| `curtain-call` | Hush 3 | `hush-b#13` | a white skeleton hand gripping a red rose, the fallen raised for a bow |
| `pea-soup` | Hush 4 | `hush-c#0` | a bowl of green pea soup with a big pale grey-green fog cloud billowing up, the mist |
| `everybody-up` | Hush 5 | `hush-c#5` | an open coffin with three pale ghosts rising in a plum glow, all the fallen raised; apart from Second Shift's one ghost |
| `jolt` | Storm 1 | `storm-a#0` | one big yellow lightning bolt striking with red-tipped sparks bursting at its point; clear at half size |
| `gust` | Storm 1 | `storm-a#6` | grey-blue wind swirls blowing right carrying red autumn leaves; not a cloud, apart from Whiteout and Fair Wind |
| `hothead` | Storm 1 | `storm-a#9` | a red-gloved clenched fist in an orange burst of fury, the +3 Attack page, no burning |
| `set-off` | Storm 2 | `storm-a#13` | a charcoal iron bomb with a white shine and a burning fuse throwing sparks; visible on the dark panel |
| `broadside` | Storm 2 | `storm-b#0` | an orange and red explosion burst with charcoal cannonballs flying out, damage on a hex and the 6 around it |
| `cold-snap` | Storm 2 | `storm-b#4` | a cluster of pale icy blue crystals with icicles and frost sparkles, the freeze; clean at half size |
| `downpour` | Storm 3 | `storm-b#8` | a dark blue-grey cloud pouring bright blue rain, the drenching |
| `whiteout` | Storm 4 | `storm-b#12` | a white snowstorm cloud with snowflakes and icy wind swirls; apart from Downpour's dark rain cloud and Gust's wind |
| `the-sky-falls` | Storm 5 | `storm-c#0` | a big brown meteor falling from the top right in a long orange and red flaming tail |
| `green-road` | Bloom 2 (adventure) | `bloom-c#7` | two leafy trees arching over a dirt path, walking through the forest |
| `second-helping` | Bloom 3 (adventure) | `bloom-c#9` | a wooden bowl of steaming stew with a ladle pouring a second helping, green sparkles |
| `parley` | Accord 3 (adventure) | `accord-c#5` | a firm handshake, blue sleeve and brown sleeve, a small white flag above |
| `read-the-seal` | Accord 1 (adventure) | `accord-c#11` | a brass magnifying glass over a red wax seal on a blue letter |
| `borrowed-day` | Clock 3 (adventure) | `clock-c#9` | a bright sun with a paper tag tied on, the day borrowed |
| `saved-hour` | Clock 1 (adventure) | `clock-c#13` | a pink piggy bank with a brass hourglass going into its slot, movement saved for tomorrow |
| `ask-the-dead` | Hush 1 (adventure) | `hush-c#8` | a bone skull with glowing plum eyes and a brass ear trumpet |
| `dowse` | Hush 2 (adventure) | `reroll-a#6` | a hand holding a forked hazel rod bending down, its tip glowing plum over buried gold coins |
| `tow-line` | Storm 4 (adventure) | `reroll-a#10` | a taut tow rope with a brass ring crackling with red and yellow lightning, the pylon tow; no anchor |
| `opening-salvo` | Storm 2 (adventure) | `storm-c#9` | a charcoal cannon on a wooden carriage firing with an orange flash and a white puff; apart from Broadside's burst |
| `call-the-boat` | Accord 2 (adventure) | `accord-c#13` | a wooden rowing boat with a blue sail and a ringing brass bell |
| `scuttle` | Hush 2 (adventure) | `mixed-a#1` | a pale boat going down nose up in a blue splash with bubbles and plum sparkles |
| `lily-road` | Bloom 3 (adventure) | `bloom-c#14` | green lily pads in a stepping line on blue water with a pink lily, the road over shallow water |
| `fair-wind` | Storm 1 (adventure) | `storm-c#12` | a full cream sail bellied by a blue wind swirl with a red pennant |
| `tidal-wave` | Storm 4 | `mixed-a#6` | a tall curling deep blue wave with a white foam crest |
| `mend` | Bloom creature page | `pages-a#3` | a stone mortar of mashed green herbs with a wooden pestle and green healing sparkles, the Friars' reviving heal; apart from Poultice's bandage and Regrow's stump |
| `thunderclap` | Storm creature page | `pages-a#12` | two green goblin hands clapping with a yellow lightning burst between them, the Boomshamans' area blast; apart from Jolt's single bolt |
| `war-paint` | Bloom creature page | `pages-a#4` | a cream bone bowl of orange paint, a drip down its side and three orange strokes rising, the bzc.213 look at 64 px |
| `last-breath` | Hush creature page | `pages-a#8` | a white candle on a brass holder just blown out, a plum smoke curl rising |

19 calls (17 batch recipes and 2 re-rolls), 304 takes; 13 calls on the
subscription and 6 billed, US$0.497 recorded in `art/costs.jsonl`. 66
accepted, every other take rejected with its reason in `verdicts.json`.
Review sheets (not in git): `.orchestration/icons-spells/grids/` (every
recipe: 64 px, box-filtered half and x2 on light and dark),
`accepted-spells-64.png` (rebuilt with
`node art/review/icon-sheet.mjs <out.png> spells-64 pages-64`) and
`family-32-64.png` (the whole family by school at half size and 1:1 on dark
and light); screenshots `.orchestration/icons-spells/shots-dpr1/` and
`shots-dpr2/` (with `icons-1280x800.json`).

### Faction spells (bead `border_marches-bzc.305`)

Every faction has a spellbook of eight spells of its own. Mend, Last Breath
and War Paint had icons (the creature pages); the other 45 are the set
`art/sets/icons-64-magic`, files `public/assets/icons/spells-64/<id>.png`,
listed in `FACTION_SPELL_ICONS` (`src/assets/icons.ts`) with their school and
faction. `iconFor("spell", name)` finds them like any spell. They stay out of
`icon-catalogue.json`, whose every spell must be one the rules know.

- Same recipe as the spells above. The picture is the plain sentence of the
  spell: a summon shows two of the very creature that comes (the Squire's
  helmet and shield, the Raptor's crest), a blast the thing that goes off, a
  boon or curse one object that says it (a boot stuck in toffee, a kick, a
  snail with a lollipop shell).
- Kept apart: The Big One is a glowing rock over a tiny jungle, because a
  falling meteor is The Sky Falls, which can be a guest in the same guild;
  Cannon Shot is brass with green bands, Opening Salvo charcoal; Big Loud
  Horn a ram's horn, Forced March a bugle; Terror a big ghost with claws,
  Second Shift a small one with a lantern; Nap Time a sleeping bear, Lullaby
  a moon.
- Redone: loose gumballs, a box fort for Iron Wall, the meteor, raptors
  without crests, a gauge with a tiny flame for Overheat. PixelLab draws
  three bolts however many are asked for: Thunderhead strikes four stacks,
  so its bolts are laid out as four by recorded `edits`.
- Review sheets: `node art/review/faction-magic-sheet.mjs <folder>` draws all
  48 spells by faction and level at half size, 1:1 and x2 on light and dark,
  and every guild at its five levels.

| Id | Faction, school | Take | Icon |
| --- | --- | --- | --- |
| `hold-the-line` | Realm, Accord | `realm-a#0` | a blue shield with three spears fanned out behind it, symmetrical and planted: a line that holds; apart from Close Ranks' three shields and Sanctuary Oath's hand |
| `charge` | Realm, Accord | `realm-a#7` | a whole armoured horse at the gallop with a striped lance and speed lines: a charge at a glance |
| `royal-volley` | Realm, Storm | `realm-a#8` | seven red-feathered arrows flying together, steel heads clear on light and dark |
| `royal-pardon` | Realm, Bloom | `realm-a#13` | a gold crown over broken shackles in green healing sparkles: freed and healed |
| `reinforcements` | Realm, Accord | `realm-b#0` | two Squires as the unit looks (round helmet, red tunic, red shield with a gold cross) marching side by side |
| `shining-armour` | Realm, Accord | `sample-a#10` | steel breastplate with big gold shoulders and white sparkles, the brightest of the four |
| `miracle-at-dawn` | Realm, Bloom | `realm-b#7` | a rising sun behind a jewelled goblet overflowing with green light; the fullest overflow of the four |
| `grave-chill` | Restless, Hush | `realm-b#10` | a boot frozen in ice, gripped by a skeleton hand: slowed and cold; the boot stays dark and clear |
| `up-again` | Restless, Hush | `sample-a#14` | a skeleton hauling itself out of a mound with both arms, bone on brown; the raising of Skeletons |
| `blood-thirst` | Restless, Hush | `realm-b#12` | a wide red mouth with four long fangs and a drop of blood, symmetrical and bold |
| `terror` | Restless, Clock | `restless-a#0` | a big lilac ghost with raised claws and a gaping mouth, facing you; apart from Second Shift's little ghost with a lantern |
| `plague` | Restless, Hush | `restless-a#4` | a bone plague mask with green eyes, full face in a thick green cloud; reads at 32 px |
| `deaths-door` | Restless, Hush | `restless-a#10` | a plum door ajar with a skull knocker, green light and a skeleton arm reaching out round it |
| `the-long-night` | Restless, Hush | `restless-a#12` | a blood-red moon with three bats and a plum cloud, the bats clear of each other |
| `big-rock` | Horde, Storm | `horde-a#0` | two green goblin hands heaving up a huge grey boulder, symmetrical: about to be thrown |
| `hurry-up` | Horde, Clock | `horde-a#7` | a boot kicking with a big yellow impact star: the kick that hurries a stack up |
| `stink-bomb` | Horde, Hush | `horde-a#8` | a cracked pot with its cork popping, a green cloud and flies: a bomb that stinks |
| `mob-rule` | Horde, Bloom | `horde-a#14` | goblins shouting shoulder to shoulder with a torch and a fist: a mob; apart from the feat's crossed pitchfork and torch |
| `boom-barrel` | Horde, Storm | `sample-a#6` | a red barrel blown in two by a fireball with a flying hoop: barrel and blast both read at 32 px |
| `big-loud-horn` | Horde, Storm | `horde-b#3` | a fat curled horn with iron bands and big red sound waves: loud; apart from Forced March's brass bugle |
| `smash-everything` | Horde, Storm | `horde-b#4` | a club smashing straight down into rocks in a red shock burst, light wood clear on dark |
| `sugar-rush` | Candy, Clock | `horde-b#8` | a pink candy shooting off with yellow speed streaks: fast and sweet |
| `sticky-toffee` | Candy, Clock | `horde-b#13` | a buckled boot held in a toffee puddle by thick strings; the strings read at half size |
| `slice-of-cake` | Candy, Accord | `candy-a#0` | a wedge of cream cake with jam and a cherry in blue sparkles; the clearest wedge |
| `gingerbread-guard` | Candy, Accord | `sample-a#1` | two smiling gingerbread men with candy-cane spears, overlapping like a squad; a pair even at half size |
| `brain-freeze` | Candy, Clock | `candy-a#4` | a pink brain in an ice cube with icicles: says its name at 32 px |
| `gumball-hail` | Candy, Clock | `reroll-a#0` | a candyfloss cloud raining big coloured gumballs, some still in it; colours clear at 32 px |
| `sugar-crash` | Candy, Clock | `candy-a#13` | a glum half-asleep snail with a lollipop shell, its stick showing: slow and sweet |
| `nap-time` | Candy, Clock | `candy-b#1` | a pink gummy bear asleep under a striped blanket on a big pillow, no letters; apart from Lullaby's moon |
| `chain-spark` | Deepforge, Storm | `candy-b#4` | a yellow spark leaping between two brass balls on coils, level and clear |
| `plate-up` | Deepforge, Hush | `candy-b#8` | a riveted iron shield with a wrench on its brass bolt: plate being fitted; light rim holds it on dark |
| `clockwork-gunners` | Deepforge, Clock | `candy-b#12` | two brass clockwork dwarfs with green caps, keys and guns, both faces and guns clear |
| `overheat` | Deepforge, Storm | `reroll-b#11` | a boiler glowing red with splitting seams, fire on top, steam and a gauge |
| `cannon-shot` | Deepforge, Storm | `forge-a#7` | a green-banded brass cannon firing a black ball in a long flame; the longest shot line; apart from Opening Salvo's charcoal cannon |
| `iron-wall` | Deepforge, Hush | `reroll-a#4` | a long flat wall of riveted steel plates with battlements: a wall at a glance |
| `thunderhead` | Deepforge, Storm | `reroll-a#14` | a dark cloud; its three bolts re-laid as four by recorded edits, one for each of the four stacks it strikes |
| `the-big-red-button` | Deepforge, Storm | `forge-b#1` | a huge red button on a brass box with warning stripes: do not press |
| `hot-rock` | Lost World, Storm | `forge-b#4` | a round black rock glowing with lava cracks and little flames; apart from The Sky Falls' flaming tail |
| `thick-hide` | Lost World, Bloom | `forge-b#11` | an armoured ankylosaurus with two arrows snapping off its back: the hide that takes less |
| `call-the-pack` | Lost World, Bloom | `reroll-b#8` | two crested blue raptors side by side, both heads and jaws clear: the unit's own look |
| `roar` | Lost World, Accord | `lost-a#5` | a T-Rex head with a tall orange crest roaring sound waves, jaws widest |
| `blood-frenzy` | Lost World, Bloom | `lost-a#1` | three red claw slashes ending in cream claws: savage and simple |
| `tar-pit` | Lost World, Accord | `lost-a#7` | a black bubbling pit with a skull and ribs sunk in it; the light mud rim holds it on dark |
| `trample` | Lost World, Bloom | `lost-a#8` | a triceratops charging head on out of a dust cloud, two more at its sides |
| `the-big-one` | Lost World, Storm | `reroll-b#0` | a colossal glowing rock over a tiny jungle hill with palms and a dinosaur looking up: its size is the joke; apart from The Sky Falls' brown meteor |

13 calls, 208 takes, 45 accepted; every other take rejected with its reason in
`verdicts.json`.

### Artifacts (bead `border_marches-bzc.236`)

Every artifact (95: the three samples above and 92 new) has a 64 px icon,
in its own set `art/sets/icons-64-artifacts` (the samples stay in
`icons-64`), files under `public/assets/icons/artifacts-64/`, listed in
`ICONS_64`. The 32 px symbols of `icons-artifacts` were dropped by bead
`bzc.241` (their masters stay as history).

- Recipe: the stable recipe above, unchanged; 23 batch calls of four
  objects each (`artifacts-a` to `-w`), each object with its colours and
  pose, mixed across grades so no call holds two look-alikes. Every
  artifact is the object itself; the weapons lie diagonally; the cursed
  Wonders carry a little sickly green (a stain, rust, smoke or light) where
  it fits, their grade being the code frame.
- Ids that share an idea use different shapes or colours, checked on a
  half-size sheet of the whole family on light and dark: the Pot Lid is a
  shiny tin lid, the Manhole Cover a dark grid with a rusty rim; the
  Parade Sword is straight with a gold guard, the Tin Sabre curved, the
  Corsair's Cutlass two crossed blades with a red knot; the rings are a
  blue-shield signet, a coin ring and a speckled bloodstone in silver; the
  Treaty Ink is a square inkwell, not the round Blue Tonic; the potions
  have their own bottle shapes (round tonic, square fire draught with a
  flame, square apothecary witch-hazel, faceted harvest cordial, swirled
  elixir); the Upper Bulb is a capped bulb with sand trickling out below,
  the Lower Bulb a bowl of sand on a gold foot; the Glove's Lining a red
  silk inner glove, the Second Left Glove a brown leather glove.
- Re-rolled (`artifacts-x`, `-y`, `-z`): the Scholar's Bookmark (a red
  ribbon alone read as a sash or a snake: now hanging from a small green
  book), the Galoshes (green rubber boots were the Seven-Furlong Boots at
  half size: now red), the Thornmail Vest (a green spiky vest read as a
  cactus and matched the green apron: now brown leather in thorny
  brambles), the Glove's Lining (a folded red cloth read as a rag: now a
  glove-shaped lining) and the Collapsible Shovel (twice: a grey shovel
  matched the Sexton's Spade, a folded olive one read as a shield or a
  canteen; now a bright blade on an olive handle with a big brass hinge).
  Rejected too: a valved trumpet for the bugle, sitting white birds (ducks)
  for the Albatross, folded robes (a book or a blanket), carved marks on
  the Keystone (writing), a green halo round the nightcap (a selection
  outline), a smooth paper wedge for the Torn Corner (a cheese).
- Display: the places with a 64 px box (inspect and result cards, the map
  card, the spellbook's item pages) draw the icon 1:1. The hero sheet's
  paper doll draws it 1:1 too, beside the 64 px skill and feat tiles: its
  slots grew from 60 to 66 px (the doll still fits its 212 px column and
  the sheet 1280 x 800), and since a framed 64 px box is 76 px the icon is
  unframed there, its grade colour a 2 px edge inside the slot (with a red
  line for a cursed one), `itemIcon(id, count, big)` in
  `src/ui/hero-screen.ts`. The backpack (48 px cells), meeting and trade
  (whose worn row uses the same `dollSlot` without `big`), tooltip heads,
  the gallery's small tiles and the battle action bar keep their framed
  32 px boxes (exact half). The adventure map draws a loose artifact 1:1 on
  its cushion; a few thin objects (the Odd Cufflink, Reading Glasses,
  Knuckle-Dusters) have up to 13 empty rows below them, so since bead
  `bzc.240` every icon is seated by its lowest opaque row
  (`src/assets/artifact-bounds.ts`) and the thin ones rest on the cushion
  too.
- The tour's `--icons` seed now puts a spread of twelve artifacts, the
  backpack's size, in the rich hero's backpack, every grade among them.

| Id | Grade | Take | Icon |
| --- | --- | --- | --- |
| `parade-sword` | Trinket | `artifacts-a#4` | straight silver blade with a big gold cross guard, gold pommel and a red tassel: a dress sword, plainly not the curved Tin Sabre at half size |
| `ringmasters-whip` | Trinket | `artifacts-b#1` | a red and white striped lash curling in a loop from a gold handle: a circus whip |
| `pot-lid` | Trinket | `artifacts-a#1` | a round grey tin lid with a black knob and a white shine; a cooking-pot lid at half size on light and dark |
| `tollgate-door` | Trinket | `artifacts-b#5` | a square wooden door with black iron bands, rivets, a barred window and a ring handle |
| `manhole-cover` | Trinket | `artifacts-c#0` | a dark iron disc with a raised criss-cross grid and a rusty rim: heavy, unlike the shiny Pot Lid |
| `reading-glasses` | Trinket | `artifacts-a#10` | round gold rims, pale blue lenses with a shine, arms open; fills the square |
| `thinking-cap` | Trinket | `artifacts-b#10` | a blue scholar's cap with a big yellow star and a gold tassel, no head under it |
| `second-best-breastplate` | Trinket | `artifacts-c#5` | a dented steel breastplate with brown leather straps and a riveted patch: second best |
| `star-chart-robe` | Trinket | `artifacts-d#0` | a hooded deep blue robe with gold constellations and a gold hem: clothing, where the folded takes read as a book or a blanket |
| `sprig-pendant` | Trinket | `artifacts-a#3` | a green sprig with a white flower in a gold clasp on a brown cord: a Bloom pendant |
| `sealing-wax-locket` | Trinket | `artifacts-b#13` | a gold heart locket with a red wax seal pressed on it, on a gold chain |
| `fob-chain` | Trinket | `artifacts-c#10` | a gold watch chain with a T-bar and a small gold fob watch: Clock gold, unlike the silver icy Winter's Pocket Watch |
| `mourning-brooch` | Trinket | `artifacts-d#7` | an ornate silver frame round a big plum gem: a brooch, Hush plum |
| `lightning-glass-bead` | Trinket | `artifacts-e#1` | a clear glass bead with a red-orange bolt inside on a grey cord: Storm, readable on dark |
| `four-leaf-buttonhole` | Trinket | `artifacts-f#1` | a green four-leaf clover on a red rosette with ribbon tails and a silver pin |
| `regimental-sash` | Trinket | `artifacts-e#4` | a red sash with gold fringe and gold medals on both ends |
| `clerks-cape` | Trinket | `artifacts-f#5` | a short grey cape with a stiff collar, a brass clasp and a white quill pinned on |
| `oilskin-of-deep-pockets` | Trinket | `artifacts-g#0` | a bright yellow hooded oilskin with big patch pockets and black buttons |
| `knuckle-dusters` | Trinket | `artifacts-d#8` | brass knuckle-dusters, four finger rings and a grip bar, a shine |
| `signet-of-the-minor-office` | Trinket | `artifacts-e#11` | a chunky gold signet ring with a blue shield on its face |
| `moneylenders-ring` | Trinket | `artifacts-f#8` | a gold ring set with a gold coin, sparkles: unlike the blue-shield Signet |
| `seven-furlong-boots` | Trinket | `artifacts-g#4` | tall green boots with turned-up pointed toes, gold buckles and a dust puff: fairy-tale far-striding boots |
| `sensible-shoes` | Trinket | `artifacts-h#3` | plain brown low lace-up shoes with thick soles: shoes, not the boots of Wayfaring or the green Seven-Furlong Boots |
| `galoshes` | Trinket | `artifacts-x#1` | a pair of shiny red rubber galoshes with mud splashes: no longer the green pair of the Seven-Furlong Boots |
| `lucky-penny` | Trinket | `artifacts-c#14` | a copper coin tilted to show its rim and thickness: plainly a coin at half size, not a plate |
| `brass-bugle` | Trinket | `artifacts-d#12` | a brass army bugle with a red cord and tassels |
| `spyglass` | Trinket | `artifacts-e#12` | a brass spyglass pulled out to three sections, diagonal, a blue lens |
| `thermos-of-strong-tea` | Trinket | `artifacts-f#14` | a red tartan thermos with its cup of brown tea steaming |
| `scholars-bookmark` | Trinket | `artifacts-x#9` | a red ribbon bookmark with a gold tassel hanging from a small closed green book: the bookmark reads because of its book |
| `sextons-spade` | Wonder | `artifacts-h#12` | a grey iron spade with a clump of earth and a T grip, diagonal: a gravedigger's tool |
| `the-bellhops-cap` | Wonder | `artifacts-i#5` | a red pillbox cap with a gold band, gold buttons and a chin strap |
| `tinderbox` | Wonder | `artifacts-i#9` | an open tin box with a flint, a C-shaped striker and bright orange sparks |
| `watering-can` | Wonder | `artifacts-i#12` | a green watering can with a long spout sprinkling blue drops |
| `gardeners-apron` | Wonder | `artifacts-j#0` | a green apron with its neck strap and ties, a trowel and a seed packet in the pocket |
| `thornmail-vest` | Wonder | `artifacts-x#2` | a brown leather vest with a collar wrapped in green thorny brambles: a garment, not a cactus, and not the green apron |
| `hedge-clipper-shears` | Wonder | `artifacts-j#1` | long shears open in an X, steel blades, red handles, a green leaf |
| `cider-flask` | Wonder | `artifacts-j#2` | a round brown clay jug with a cork and a red apple on its belly |
| `notarys-seal` | Wonder | `artifacts-j#6` | a blue-handled seal stamp on a brass base with a blob of red wax |
| `umbrella-of-state` | Wonder | `artifacts-k#6` | an open red and gold royal parasol with gold fringe, a gold knob and a curved handle |
| `lightning-rod` | Wonder | `artifacts-k#8` | an iron rod with a copper tip crackling with yellow sparks, diagonal |
| `pressed-olive-branch` | Wonder | `artifacts-k#12` | a silvery green olive branch with dark olives tied with a blue Accord ribbon |
| `drum-majors-baton` | Wonder | `artifacts-l#2` | a silver baton wound with blue cord and a big gold ball, diagonal |
| `metronome-spurs` | Wonder | `artifacts-l#5` | a pair of gold spurs with spiky star wheels on brown straps |
| `bailiffs-greatcoat` | Wonder | `artifacts-l#8` | a long grey-blue double-breasted greatcoat with brass buttons and a high collar |
| `felt-slippers-of-the-night-shift` | Wonder | `artifacts-m#0` | a pair of soft blue felt slippers with yellow crescent moons |
| `bloodstone-ring` | Wonder | `artifacts-l#12` | a silver ring with a big dark red speckled stone: bloodstone, unlike the gold rings |
| `leaky-bucket` | Wonder | `artifacts-m#4` | a hooped wooden bucket with a handle, water squirting from holes on both sides |
| `whetstone-pendant` | Wonder | `artifacts-m#8` | a grey whetstone on a leather cord with a tiny dagger hanging beside it |
| `flypaper-ribbon` | Wonder | `artifacts-m#14` | a curling yellow flypaper strip from a red cap with grey flies stuck on it |
| `pocket-boiler` | Wonder | `artifacts-n#0` | a round copper boiler with brass bands, a glowing firebox, a chimney with a white puff and a strap |
| `the-town-bell` | Wonder (bzc.307) | `artifacts-aa#3` | a brass town bell hanging from an oak beam with a red pull rope |
| `money-tree-in-a-pot` | Wonder (bzc.307) | `artifacts-aa#6` | a round green tree in a terracotta pot, gold coins for fruit, one fallen by the pot |
| `quartermasters-wagon-wheel` | Wonder (bzc.307) | `artifacts-aa#9` | an iron-rimmed wooden wagon wheel with a brass hub and an olive sack leaning on it |
| `bottomless-teapot` | Wonder (bzc.307) | `artifacts-aa#14` | a round blue teapot with white dots and a gold knob, pale blue steam pouring from the spout |
| `recruiting-poster` | Wonder (bzc.307) | `artifacts-ab#13` | a curled parchment with a red pointing hand and a small blue shield, no writing |
| `opera-glasses` | Wonder (bzc.307) | `artifacts-ab#11` | gold and mother-of-pearl opera glasses with blue lenses and a side handle |
| `the-royal-hymnal` | Wonder (bzc.307) | `artifacts-ab#8` | a royal blue hymn book standing upright, gold corners, clasp and sunburst |
| `the-book-of-the-dead-tired` | Wonder (bzc.307) | `artifacts-ab#12` | a plum book with a sleepy skull and a candle burning on it |
| `loud-noises-volume-one` | Wonder (bzc.307) | `artifacts-ac#8` | a stitched green book with a brass war horn strapped to it |
| `grandmothers-cookbook` | Wonder (bzc.307) | `artifacts-ac#9` | a pink cookbook with a lace edge, a candy cane, a gingerbread heart and a wooden spoon |
| `the-owners-manual` | Wonder (bzc.307) | `artifacts-ac#14` | a copper-plated book with a brass cog and a wrench on its side |
| `cave-paintings-portable-edition` | Wonder (bzc.307) | `artifacts-ac#11` | an open stone book with a red ochre dinosaur and hand print |
| `the-albatross` | cursed Wonder | `artifacts-o#6` | a white sea bird with spread wings and an orange beak, a heavy rope round its neck |
| `coat-of-embers` | cursed Wonder | `artifacts-p#2` | a dark red long coat with flames on its hem and sickly green smoke |
| `iou-pad` | cursed Wonder | `artifacts-o#8` | a little notepad with its red cover flipped over, a pencil and a sickly green stain |
| `sleeping-cap-of-the-night-watch` | cursed Wonder | `artifacts-p#7` | a drooping blue and white striped nightcap with a white pompom, no head |
| `ball-and-chain` | cursed Wonder | `artifacts-p#9` | a grey iron ball with sickly green rust on a chain with an open shackle; its shine keeps it on a dark panel |
| `the-thirteenth-chime` | cursed Wonder | `artifacts-p#12` | a dark wooden mantel clock with a brass bell ringing sickly green light, hands at midnight |
| `the-gloves-thumb` | Marvel piece | `artifacts-q#8` | a golden armoured thumb of jointed plates with a red gem |
| `the-gloves-lining` | Marvel piece | `artifacts-y#4` | a flat red silk inner glove with gold seams, fingers spread: the lining of a glove, unlike the brown Second Left Glove |
| `the-odd-cufflink` | Marvel piece | `artifacts-r#4` | one gold cufflink with a square red gem and its swivel bar: unlike the rings |
| `the-upper-bulb` | Marvel piece | `artifacts-q#3` | one hourglass bulb with a gold cap and ring, sand trickling out of its open neck below: half an hourglass, not a potion |
| `the-lower-bulb` | Marvel piece | `artifacts-r#9` | a glass bowl of gold sand on a gold foot: the bottom of an hourglass, unlike the Upper Bulb |
| `a-pinch-of-sand` | Marvel piece | `artifacts-s#0` | a little open pouch spilling a heap of glittering gold sand |
| `the-quill` | Marvel piece | `artifacts-r#12` | a big white quill, diagonal, its tip dipped in blue ink with a drop |
| `the-blotter` | Marvel piece | `artifacts-s#5` | a wooden rocker blotter with a brass knob over pink blotting paper smudged with blue ink |
| `the-unsigned-treaty` | Marvel piece | `artifacts-s#9` | a cream scroll with blank ruled lines, a red wax seal and a blue ribbon |
| `the-torn-corner` | Marvel piece | `artifacts-t#2` | a ragged torn scrap of a page corner with a gold glint |
| `bookbinders-thread` | Marvel piece | `artifacts-t#4` | a wooden spool of red thread with a threaded silver needle |
| `the-missing-page` | Marvel piece | `artifacts-u#3` | an open book with a ragged torn stub glowing gold where the page was |
| `bottled-cheer` | consumable | `artifacts-t#9` | a bottle of pink fizz bubbling over, its cork popping |
| `jar-of-fair-chances` | consumable | `artifacts-t#14` | a corked glass jar of white dice with a green ribbon: luck without the clover |
| `road-cordial` | consumable | `artifacts-u#4` | an orange flask bound with brown leather straps and a carrying strap, a screw cap |
| `fire-eaters-draught` | consumable | `artifacts-u#10` | a square red potion with a flame burning from its neck: unlike the round Blue Tonic |
| `witch-hazel` | consumable | `artifacts-v#0` | a square green apothecary bottle with a twig of yellow witch-hazel flowers |
| `late-harvest-cordial` | consumable | `artifacts-w#2` | a gold faceted bottle of cordial with ears of wheat tied round its neck |
| `elixir-of-hindsight` | consumable | `artifacts-w#6` | a swirled purple bottle with a round stopper and white mist curling back round it |
| `dog-eared-map` | consumable | `artifacts-q#12` | a parchment map with a dotted path and a red X, a corner folded down |
| `letter-of-safe-conduct` | consumable | `artifacts-v#4` | a cream envelope with a big red wax seal and a white ribbon |
| `signal-lantern` | consumable | `artifacts-o#12` | a brass lantern glowing bright yellow with short light rays |
| `collapsible-shovel` | consumable | `artifacts-z#1` | a small bright steel shovel blade on an olive handle with a big brass hinge and a canvas strap: a folding camp tool, unlike the Sexton's Spade |
| `the-second-left-glove` | Marvel | `artifacts-v#8` | a brown leather glove with a gold cuff in gold sparkles; the gold keeps it on a dark panel |
| `the-hourglass-with-no-bottom` | Marvel | `artifacts-v#13` | a gold hourglass with no bottom, its sand pouring out endlessly |
| `treaty-ink` | Marvel | `artifacts-w#10` | a square glass inkwell of deep blue ink with a gold lid and a drip: not the round Blue Tonic |
| `the-unspent-page` | Marvel | `artifacts-w#15` | a single glowing golden page with sparkles |
| `keystone` | relic | `artifacts-u#12` | a wedge of carved sandstone with a big red gem in a gold setting |
| `captains-tricorne` | Trinket | `artifacts-h#4` | a navy tricorne with gold braid and a tall white feather |
| `brass-sextant` | Trinket | `artifacts-g#13` | a brass sextant frame with its arc and a little telescope: unlike the Spyglass tube |
| `mermaids-comb` | Trinket | `artifacts-h#8` | a pink scallop-shell comb with a pearl |
| `ship-in-a-bottle` | Wonder | `artifacts-n#4` | a corked bottle on its side with a white-sailed ship inside |
| `ships-anchor` | Wonder | `artifacts-n#9` | a chunky blue-grey anchor wound with brown rope, tilted; its grey shine keeps it on a dark panel |
| `conch-of-the-deep` | Wonder | `artifacts-n#13` | a striped spiral conch with a glossy pink mouth |
| `corsairs-cutlass` | Wonder | `artifacts-o#1` | two crossed broad cutlasses with gold guards tied by a red knot: pirate steel, not the single Tin Sabre |
| `the-drowned-mans-locket` | cursed Wonder | `artifacts-q#6` | a silver oval locket wrapped in pale green seaweed with water drops: not the gold Sealing-Wax Locket |

26 calls (23 batch recipes and 3 re-rolls), 416 takes; 13 calls on the
subscription and 13 billed, US$1.067 recorded in `art/costs.jsonl`. 92
accepted, every other take rejected with its reason in `verdicts.json`.
Review sheets (not checked in): `.orchestration/icons-artifacts/grids/`
(every recipe: 64 px, box-filtered half and x2 on light and dark),
`accepted-64.png` (rebuilt with
`node art/review/icon-sheet.mjs <out.png> artifacts-64`), `family-half.png`
and `family-64.png` (the whole family at half size and 1:1 on dark and
light); screenshots `.orchestration/icons-artifacts/after/` and
`after-dpr2/` (with `icons-1280x800.json`).

## Acceptance

- Every take reviewed on a 64-candidate grid at 1x and 3x on light and dark
  (`art/review/icon-grid.mjs`), and the accepted family on a contact sheet
  (`art/review/icon-sheet.mjs`, framed and unframed, 1x and 3x, light and
  dark).
- No frame, badge, disc, ground or text in the take; no face on an object
  that has none; lit from the left.
- Every content id resolves through `iconFor`; an id without its own icon
  gets its kind's fallback (`fallback: true`), never a broken image.
