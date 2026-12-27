# Towns asset contract

Status: draft (2026-11-24, bead `border_marches-bzc.15`; orchestrator call).
Map towns redrawn cute and chunky on 2026-11-26 (bead `border_marches-bzc.97`,
see [Map town direction](#map-town-direction-bzc97)); town-screen buildings
redrawn in the same style on 2026-11-26 (bead `border_marches-bzc.98`, see
[Town-screen buildings](#town-screen-buildings-bzc98)); the Candy Kingdom's
town art added in the same style on 2026-11-27 (bead `border_marches-bzc.114`,
see [Candy Kingdom town art](#candy-kingdom-town-art-bzc114)); the Horde's
towns and buildings repainted without the yellow on 2026-11-27 (bead
`border_marches-bzc.123`, see
[Horde palette](#horde-palette-without-the-yellow-bzc123)); the Deepforge's
town art added in the same style on 2026-11-27 (bead
`border_marches-bzc.133`, see [Deepforge town art](#deepforge-town-art-bzc133)); the Lost
World's camp stage, backdrop and buildings added in the same style on
2026-11-30 (bead `border_marches-bzc.215`, see
[Lost World town art](#lost-world-town-art-bzc215)). Specialises
[`../ART_DIRECTION.md`](../ART_DIRECTION.md) for the faction towns: their
map sprites and their town-screen art (building sprites and backdrops).

## Map town direction (bzc.97)

The user found the first map towns "primitive and not cute": thin rings of
wall round a transparent yard with a few small flat houses. They liked the
creatures, forests, mountains and the wood pile, chest, well, roadside inn
and toppled statue. The map towns now follow those:

- **A dense, tall cluster, not a ring.** One big central landmark rises
  highest at the back centre (the Realm's blue-coned keep, the Restless'
  crooked cathedral, the Horde's tin boss hall or hide tent, the Lost
  World's thatched longhouse); smaller buildings are packed round it and
  overlap; no empty yard, no thin ring wall. A short, thick front wall or
  fence carries a big gate at the bottom centre, over the entry cell.
- **The liked objects' style.** Thick black outline, big rounded toy-like
  shapes, saturated flat colours with one shadow tone, low detail, the same
  slightly-from-above front view and the sun at the bottom left. The style
  image is the roadside inn (`art/masters/map-objects/inn-a-0.png`).
- **Faction at a glance.** Faction colours on the roofs (blue cones, violet
  slate, moss green since bzc.123 (first hazard yellow), tawny thatch) and
  one signature gate (twin-towered
  gatehouse, iron gate between lantern pillars, horned ox skull, dinosaur
  skull jaws).
- **Two stages read apart.** The camp stage (fort 0-1) is lower and has a
  fence and a smaller landmark (a chapel, a hide tent); the fort stage
  (fort 2-3) has the stone wall and the big keep or hall. A camp take that
  copies its fort's landmark is rejected (realm-camp-a, restless-camp-a).
- **Level towns** (the Lost World and goblin cities 1-3 and the neutral
  village, drawn for towns that are not 3x2 or not grown yet) use the same
  class layer at their own canvas, the family's accepted 3x2 town as style
  image with its palette.

Studio set `art/sets/chunky-towns` (class fragment
`art/fragments/class-map-town.txt`). The sets `faction-towns` and
`towns-3x2` keep their history and masters but no longer derive game files.

## Town-screen buildings (bzc.98)

The first building sprites (set `town-buildings`, bzc.15) were thin
isometric boxes floating small in their 64 px tile with thin outlines: the
same "primitive and not cute" look the user rejected on the map. They are
redrawn in the map towns' style:

- **One chunky toy building per tile.** A single building in three-quarter
  view from slightly above (front, one side, roof), fat and rounded, thick
  dark outline, flat colours with one shadow tone, filling most of the 64 px
  tile; one oversized signature feature (dragon skull, horned skull, giant
  bone, tankard sign, clock tower, glowing windows).
- **The faction's map town as style image.** The accepted chunky fort town
  of the faction (`chunky-towns/{realm,restless,horde}-fort-s1`) gives the
  palette, outline and pixel size, so the hall tiles and the town picture
  above them read as one place.
- **Families grow.** Village, Town and City Hall are one building growing
  (the Realm's half-timbered hall gains a clock tower, then a blue dome; the
  Restless' slate hall gains its clock tower, then spires; the Horde's tin
  shack gains a storey, then a horned dome), and the fort buildings likewise
  (Realm: stake palisade, round blue-coned keep, the same keep inside a small
  castle; Restless: lantern-post railings, a slate wall with a lych-gate, a
  gate between two violet-coned towers; Horde: a stake row, a tin wall
  between stake bundles, a squat skull tower). A bigger stage is generated
  with the accepted smaller one as a reference image ("the same building,
  grown") where they share a body (the halls, the Royal Castle), or in one
  call with the family when they do not (the walls).
- **Taller things are stout.** Towers on legs came out spindly with thin
  brown outlines (`horde-s1` skull towers): describe them as fat, squat, on
  thick stilts.
- **One palette per faction.** A trial with the roadside inn as style image
  (`realm-inn-s1`) gave warmer reds and lit windows, but off the Realm map
  town's red-brown and the accepted hall family; it is recorded as an option
  for a later pass, not used.

Studio set `art/sets/chunky-buildings` (class fragment
`art/fragments/class-screen-building.txt`); `town-buildings` keeps its
history and masters but no longer derives game files. The backdrops
(`town-backdrops`) already match the style (thick outlines, flat colours)
and are kept.

## Candy Kingdom town art (bzc.114)

The fourth faction ([FACTION_CANDY.md](../../design/FACTION_CANDY.md#10-art))
follows the two sections above with no new rule; its calls:

- **Map towns.** Fort stage (`candy-palace-3x2`): a tall iced tiered-cake
  palace with a pink-roofed cuckoo-clock tower and two sugar-glass turrets,
  gingerbread cottages with pink roofs and mint shutters packed round it, a
  thick gingerbread wall with icing battlements and the gate of two crossed
  candy canes between two lollipops. Camp stage (`candy-hamlet-3x2`): a fat
  gingerbread cottage with an icing-dripped pink roof and a gumdrop chimney
  among pink- and mint-roofed sweet-shop cottages behind a candy-cane fence
  with the crossed-cane gate; no clock, no palace (written out with the
  negatives `palace, clock, tower, cake, stone wall`). Both first takes, style
  image the roadside inn as for the other towns.
- **Backdrop.** The native snow drawn as icing: a pale pink sky fading to
  mint, pink and mint gumdrop hills and a tiny sugar-glass castle on the
  horizon, icing-white ground with faint pink shadows and sprinkles, a pink
  frosting path, lollipop trees, candy canes and iced gingerbread mounds at
  the edges; style image the accepted Candy fort town.
  Since bead bzc.193 the floor matches the chocolate ground: an
  `edit-image-pixen` of that take (`candy-backdrop-choc`) made the ground
  milk chocolate with sprinkles and the path a biscuit track.
- **Buildings.** Style image the Candy fort town (`@candy`). The halls are
  one gingerbread layer cake growing (two tiers; three tiers with a
  cuckoo-clock gable; three wide tiers under a pink frosting dome with a
  cherry), the grown stages with the village hall as reference image. A
  pink-and-cream cake village hall (`candy-s1#0`) was accepted first and then
  replaced by the gingerbread one (`candy-s1#1`) because the grown halls came
  out in gingerbread. The fort family grows from a candy-cane fence to a
  crenellated gingerbread wall to a sugar-glass keep inside that wall.
  Re-rolled once (`candy-reroll-a`, negative `slab`): the first fence takes
  were a thin zigzag of canes (asked again as a ring of canes with the
  crossed-cane arch), every first oven and press stood on a gingerbread
  slab, and the first Four O'Clock was a thin grandfather clock. A gummy
  den with teeth was rejected: nothing in the art eats anyone.
  Two buildings must not share a silhouette: cakes (halls), a cottage
  (Gingerbread House), a macaron spire (Magic Guild), a clock tower (the Four
  O'Clock). Negatives `purple, violet`: sugarplum purple stays on the
  creature, so the town never reads as the Restless.
- **Lookups.** The faction id `candy` (and the name `candy-kingdom`) is
  registered in `townArt`, `buildingArt` and `townBackdrop`; its building
  ids are FACTION_CANDY.md section 9 in kebab case, `the-four-oclock` the
  Keystone Hall, `candy-cane-fence`, `gingerbread-wall` and
  `sugar-glass-keep` fort 1-3.

## Horde palette without the yellow (bzc.123)

The user liked the map towns but found the goblins' bright yellow roofs
"slightly offputting" (Candy and Restless "look very good"). The Horde's
hazard yellow `#f2c230` and clean light tin are replaced by a grimier,
earthier palette; the shapes, landmarks and geometry are unchanged:

- **Palette.** Rusty corrugated iron `#8c7d6e` with orange rust streaks
  `#b0582c`, moss green `#6e8b3d` corrugated roofs (the faction colour at a
  glance; it matches the goblins' map accent green), scrap planks `#8a5a32`,
  dull red `#8e3b2e` cloth patches and awnings, sharpened logs `#b8733a`,
  tawny spotted hide, cream ox skull. Negatives `yellow roof, bright yellow,
  gold`. The gold of the Loot Pile and the yellow-and-black hazard stripes of
  the Racing Track and Launch Ramp stay: they are gold and racing markings,
  not roofs.
- **Map towns.** Fort stage (`horde-fort-r1`): the tall boss hall under a
  moss roof, the scrap-wood lookout tower, packed rusty shacks, the spotted
  tent and the horned ox skull gate in a thick stake wall; style image the
  inn as before. A blue-grey rusty tin take (`horde-fort-r3`) had the nicest
  metal but a thin ring round an empty yard and was rejected. Camp stage
  (`horde-camp-r3`): the big spotted hide dome among moss-roofed lean-tos
  behind a low stake fence. The new Hold as style image copied its layout
  into the camp twice (`horde-camp-r1`, `r2`), so the camp was re-rolled
  with the inn, as the bzc.97 camps were. Level towns 1-3 (`goblin-city-*-r1`)
  take the new Hold as style image with its palette; a skull over crossed
  bones at the gate reads pirate or undead and was rejected.
- **Buildings.** Yes, for consistency: every Horde building with a yellow
  roof or arm was redrawn with the new Hold as style image (`@hordeR`), in
  three calls: the halls (a moss-roofed shack with a war horn, grown to two
  storeys, grown to a horned junk palace), Scrap Wall, Skull Tower (a squat
  rusty barrel tower on log legs under an ox skull), Powder Shed, Tavern,
  Marketplace (dull red and cream awning), Resource Silo (moss cone) and
  Great Flinger (scrap-wood arm). The other twelve were already brown, hide,
  log or moss and are kept.

The palette reads darker and earthier than the Candy and Restless towns by
design (a junkyard, not a sweet shop), and the moss roofs and cream skull
carry it on grass, badlands and snow.

## Deepforge town art (bzc.133)

The fifth faction ([FACTION_DWARVES.md](../../design/FACTION_DWARVES.md#10-art))
follows the Candy section as its template, with the palette call of section
10.1: **no yellow roofs** (the user found the Horde's yellow off-putting, see
[Horde palette](#horde-palette-without-the-yellow-bzc123)), so brass `#d9a634` stays on gates, gears, chimneys and trim, and
every roof and cap is verdigris `#3aa38f` / `#226b5d` over warm grey stone
`#9a8f80` / `#6b6258` (a colour this bead chose: the doc names no stone),
copper `#c7683a` domes and boilers and dark iron `#4a4f57` walls. Every
recipe carries the negatives `yellow roofs, gold roofs, black smoke, lava`.

- **Map towns.** Fort stage (`dwarves-forgehall-3x2`, `dwarves-fort-s1`): a
  stepped stone boiler-hall cut into a rock face with a giant brass
  gear-and-clock front and twin copper smokestacks puffing a little steam,
  verdigris-roofed workshops, copper domes and a water tower packed round it,
  a thick riveted iron wall with the round brass vault-door gate in a cog
  frame between two squat cannon towers. Camp stage (`dwarves-hamlet-3x2`,
  `dwarves-camp-a`): a fat riveted copper boiler-house with one brass
  smokestack among verdigris-roofed stone cottages, a water tower and a coal
  heap behind a low riveted iron palisade with the same cog gate; no clock,
  no stepped hall, no cannon (written out as negatives). Both first takes,
  style image the roadside inn. A wider fort re-roll (`dwarves-fort-s2`) was
  rejected: its wall became a flat straight slab, the cannon towers cooking
  pots and the houses smaller and busier. The camp (166 x 153) is wider and,
  with its steam, taller than the compact fort (152 x 143), as the Realm's and
  the Restless' camps are; the stages read apart by the hall, clock and
  cannon towers.
- **Backdrop** (`dwarves-backdrop-a`): the native volcanic ground drawn
  homely: an amber evening sky with white steam clouds, blue-grey mountains
  with a carved dwarf gate and copper smokestacks, calm charcoal basalt
  flagstones, and brass pipes, gears, crates, coal heaps and a copper kettle
  at the edges; no lava. Style image the accepted Deepforge fort town; first
  take.
- **Buildings.** Style image the Deepforge fort town (`@dwarves`). The halls
  are one barrel-vaulted stone hall growing (the village hall with steps and
  a brass chimney; taller on broad steps with a brass gear-and-clock gable
  and two copper chimneys; vaulted wings round a riveted copper dome with a
  brass steam whistle), the grown stages with the village hall as reference
  image. The fort family grows from a ring of riveted iron plates round a
  gate hut, to a stone wall bound with iron bands, to a round iron keep with
  a brass cannon on its verdigris cap inside a stone ring. Takes with brass
  framing every edge were rejected as yellow buildings. Two buildings must
  not share a silhouette: vaulted halls, a copper boiler house (Boiler
  Works), a free-standing brass boiler (the Great Boiler), a coil spire
  (Magic Guild), a round iron keep (Gun Keep); a round-tower tavern was
  rejected so it never reads as the keep.
- **Lookups.** The faction id `dwarves` (and the name `deepforge`) is
  registered in `townArt`, `buildingArt` and `townBackdrop`; its building
  ids are FACTION_DWARVES.md section 9 in kebab case, `the-great-boiler` the
  Keystone Hall, `riveted-palisade`, `ironbound-wall` and `gun-keep` fort
  1-3.

## Lost World town art (bzc.215)

The sixth faction ([FACTION_LOST_WORLD.md](../../design/FACTION_LOST_WORLD.md#10-art),
sections 10.1 and 10.3) follows the Deepforge section as its template. Its
fort stage is reused; the camp stage, the backdrop and the 25 buildings of
the Big Rock are new. Palette of section 10.1: brown thatch `#b4824a` /
`#7a5530` (**no yellow or golden thatch**: every building recipe carries
the negatives `yellow roofs, golden thatch`, the camp and backdrop
`yellow roofs`), leopard-print hide tan `#d9a55b`
with dark brown spots `#5a3a1e`, stone grey `#8b8378` / `#5d574f`, bone
cream `#f1e3c0` / `#c9b48a`, crest orange `#fe7500` as the one hot accent,
logs `#9b6529`, fern green `#3f7f3a` only in small props, dino blue
`#2f5595` only on the eggs and the bathing dinosaur.

- **Map towns.** Fort stage (fort 2-3): the existing `dinosaur-town-3x2`
  (`chunky-towns/lost-world-fort-a`), thatched dome huts behind a log fence
  with the T-Rex skull gate; it stays the fallback town of unknown and
  neutral factions at every fort level. Camp stage (fort 0-1,
  `dinosaur-camp-3x2`, `chunky-towns/lost-world-camp-a`): a big rounded grey
  boulder with a cave mouth glowing with firelight, three leopard-hide cone
  tents, a stone-ringed fire pit and a nest of speckled eggs behind a ring
  of sharpened log stakes, with an arch of two curved cream bones lashed at
  the top as the gate, centred over the entry cell (bone columns 95-144 of
  240). No thatch domes, no skull or jaws (written out as negatives), so the
  camp never reads as the fort. First take, style image the roadside inn.
  The camp (163 x 131) is lower and narrower than the fort (192 x 150); its
  owner flag stands on the right back tent's pole tips.
- **Backdrop** (`lost-world-backdrop-a`): a sunny jungle clearing on the
  native jungle green: a turquoise sky fading to warm orange, a blue-grey
  plateau cliff and a small smoking volcano on the horizon, a patch of
  trampled brown earth with giant three-toed footprints in the middle where
  the town stands, giant ferns and palms at the edges, a nest of eggs and a
  few bones only at the edges. Style image the Lost World fort town; first
  take.
- **Buildings.** Style image the Lost World fort town (`@lostWorld`) for
  its outline, pixel size and chunky rounded huts, but with
  **`color_palette: false`** (`@lwOpts`) and the colours as hex in the
  subject: the reused fort's thatch is golden (`#d39e45`, `#f9c25e`), which
  section 10.1 forbids for roofs, and its palette has no blue or green for
  the Hot Springs' dinosaur, the Acid Pool or the ferns. The takes kept the
  brown thatch. The halls are one building growing: a round thatched hut
  with a leopard-hide door and a bone over it; an oval thatched longhouse
  with a carved raptor head on its ridge beam; the longhouse on thick log
  stilts under a tall thatch cone crowned with orange feathers (the grown
  stages with the village hut as reference image). The first Town Hall
  (`lw-halls-a#4`, 52 x 47) stood smaller in its tile than the hut and was
  re-rolled bigger (`lw-halls-r1#13`, 54 x 51; a wide, low longhouse beside
  a tall round hut). The fort family grows from a ring of sharpened log
  stakes with the bone-arch gate, to a ring of stacked round boulders with
  the same gate, to Thunder Rock, a fat stone tower on a crag under a big
  leopard-hide drum. Two buildings must not share a silhouette: huts and
  longhouses (halls), a log cabin (Tavern), a mossy boulder (Cave), a
  rib-bone arch (Tyrant's Lair; a rib-bone shipyard was rejected for it), a
  totem of dinosaur heads (Magic Guild), a tower on a crag (Thunder Rock; a
  tusked stone lighthouse was rejected for it), a slim cairn with a fire
  (the Signal Fire), a basket on stilts with no door (Resource Silo; a
  silo with a door read as the village hut). Rejected as off-faction: horns
  on a roof (goblin), skulls at a door or painted on a hall (undead; the
  Spirit Lodge's smiling cartoon skull on a pole is the one skull, as the
  design asks), a lone glowing blob of amber (lava), crystals for amber.
  Seeds 215301-215317, 8 calls.
- **Lookups.** The faction id `lost-world` (and the art family name
  `dinosaur`) is registered in `townArt`, `buildingArt` and
  `townBackdrop`; its building ids are FACTION_LOST_WORLD.md section 9 in
  kebab case, `log-palisade`, `boulder-wall` and `thunder-rock` fort 1-3,
  `the-hot-springs` the Keystone Hall, and the harbour's `shipyard`
  (Dugout Yard), `lighthouse` (Signal Fire) and `admiralty` (Canoe
  Council). Until the Big Rock tree replaces the MVP tree in code (bead
  bzc.212), the MVP's `palisade` and `stockade` have no sprite and the
  town screen shows them without a picture; `fort-1` to `fort-3` already
  resolve to the new fort sprites. The map renderer still draws a Lost
  World town with the level towns at levels 1-2 and the fort stage at
  level 3 (`town3x2Asset`); staging it by fort level like the other
  factions is left to the integration bead (bzc.217). The camp stage shows on the
  town screen and in the side panel's town picture at fort 0-1.

10 calls in all (camp 1, backdrop 1, buildings 8), US$0.82.

## Harbour buildings (bzc.159)

The Shipyard, Lighthouse and Admiralty of every tree
([NAVAL.md](../../design/NAVAL.md) 5.7), one call per faction (three
buildings, five takes each) in `chunky-buildings`, style image the faction's
chunky fort town (`@hordeR` for the Horde), seeds 159101-159501. Each
building's signature prop says "sea": a hull or boat at the shipyard, a
light or fire on the lighthouse, a ship's wheel or captain's hat on the
admiralty; no water, flags or quay in a sprite.

| Faction | Shipyard | Lighthouse | Admiralty |
| --- | --- | --- | --- |
| Realm | barrel-roofed blue boatshed, a sailboat on its cradle | banded limestone tower, blue cap | buttressed cream hall, a ship's wheel on the gable, an anchor |
| Restless | crooked violet shed among rib bones, a black rowing boat | slate tower crowned by a candle with a pale green flame | violet-roofed office, glowing porthole, black wheel |
| Horde | moss-roofed shed beside a log raft with a patched red sail | open log scaffold with a roaring fire bowl | spotted hide tent under a giant tricorne |
| Candy | barrel-roofed gingerbread boathouse, a gumdrop sailboat | peppermint-striped tower | icing-white hall, a black licorice wheel and anchor |
| Deepforge | riveted hull in a stone dry dock with a brass crane | stone tower with a giant brass gear lamp | iron-plated office with turret, periscope, wheel and anchor |

Three re-roll calls: a beacon that was a barrel on stilts repeated the
Skull Tower's silhouette (asked again as an open scaffold, "no barrel"); a
black wheel vanished on brown gingerbread (asked on a white iced front); the
first gumdrop boat was too small to read and cast a grey shadow; the first
Ironclad Board repeated the Dry Dock's iron hull (asked again with "No boat,
no hull"). The Dry Dock's stone trough is the dock itself, not a slab under
a building. 8 calls, US$0.66.

## Painted panoramas (bzc.274)

The direction for every town screen since 2026-12-26 (the orchestrator's
diagnosis of the user's "ugly as heck"; the user may overrule): the
panorama is **one painted picture**, a deliberate exception to the bold,
flat chibi style of the map. Many tones and fine pixel clusters, low
golden light from the left, no flat fields, no thick black outline, like a
1990s strategy game's town screen. All six towns are painted: the Realm,
the Horde, the Restless, the Candy Kingdom, the Deepforge and the Lost
World.

What makes it work: the land is painted **from a layout sketch** drawn from
data, so there is a bare earth plot where each building goes; and all
buildings are repainted **together on one sheet**, at their final size, so
they share one light, one palette and one pixel size and are never
resampled.

Realm (set `art/sets/town-painted-humans`, site `art/town-sites/humans.json`):
land 784 x 356, 28 sprites and the hammer sign shared by every faction
(`public/assets/towns/panorama/plot-sign.png`), 5 calls, US$0.75.

Deepforge (bzc.280, set `art/sets/town-painted-dwarves`, site
`art/town-sites/dwarves.json`): land 784 x 354, 28 sprites, 5 calls,
US$0.75. A forge town in deep snow at blue dusk: a rose afterglow behind
craggy peaks, the Gun Keep (at 0.96 of the old sprite, the rest at 0.82) and
the mine on a long icicle-hung rock terrace at the right, the Great Boiler,
the hall and the coil guild under the peaks at the left, the harbour on the
shore of a frozen lake at the front left, lanterns by the roads. Fragment
`town-painted-style-dusk` replaces the golden light. Its style image is the
shared one recoloured to snow at dusk (see step 4 below).

Restless (bzc.277, set `art/sets/town-painted-undead`, site
`art/town-sites/undead.json`): land 784 x 336, 29 sprites, 5 calls, US$0.75.
A churchyard valley at night: a huge moon at the left, the Black Gate and the
Wailing Tower on a broken ridge at the right, a dark river from the back left
to the front left with a bridge to the Magic Guild's bank. Night light comes
from its own fragment, `town-painted-moonlit`, with `color_palette: false` and
every colour as hex. Dark towns read when the lit stone is lighter than the
grass: ask for "lit faces clearly lighter than mid grey". The first take copied
the sketch's flat patches, so the site is `"fine": true`: the sketch draws grass
blades, cracked rock and pebbled earth in many tones, and the take paints them
richer still, everything where the sketch has it. `shapes` draws loose things (a moon with
its `glow`, a bridge) and `bare` woods are leafless trees.
The take also copies the sketch's rock as it is, so the ridge kept its even
columns; a third land with the second as its layout reference and a long
request for new surfaces came back the same: `fine` rock must be irregular in
the sketch, not mended afterwards.

Horde (bead bzc.278, set `art/sets/town-painted-goblins`, site
`art/town-sites/goblins.json`): a war camp in a red mesa canyon at burning
sunset, land 770 x 340 (the sun setting at the left, the fort and the Great
Flinger on two steps of a mesa right of the middle, the creek at the front
left), 27 sprites, 4 calls, US$0.60. The style image lent detail and shading
only (`styleOptions.color_palette: false`). The first land kept the sketch's
plots and brick square as flat colour; a second call with that land as its
only reference and "Change only this: every pale plot ..." painted them and
kept everything else (it came back with a cream margin: `crop`). Hand edits:
the green witch-light and the loot's gold, from the old sprites. The crag's
polygons may hold several rocks joined by zero-width bridges.

Candy Kingdom (bzc.279, set `art/sets/town-painted-candy`, site
`art/town-sites/candy.json`): land 784 x 336 (as painted: no sky rows added)
and 28 sprites, 4 calls, US$0.60. Fresh pastel morning light: a mint
frosting valley with piped swirls and sprinkles, pale biscuit plots and
paths, whipped-cream mountains at the left, candyfloss trees at the edges.
The fort stands on a round jam-and-cream layer cake **right** of the middle
(the sketch draws it with `crag.layers`), the raspberry syrup river and the
harbour are at the front **left**: the Realm's composition turned round.
Its sheets are flat **blue** (`"key": "#0000ff"` in the site, fragment
`class-town-sheet-blue`): magenta lies next to its pinks and violets, while
its sprites hold almost no blue. Name every part's colour in a sheet's
subject: "strawberry-pink roofs" alone turned the Mint Range's mint roof
and the bakery's mint awning pink (take a, re-rolled).

### Repainting a faction

1. **Sources**: point the faction's old outputs (`art/sets/town-panorama-<f>`)
   at `art/refs/town-panorama/<faction>/sprites/<name>.png` instead of
   `public/`, `git mv` the files there, and look for sprites cut off by
   their old canvas: a missing roof peak or foot line is mended with `pad`
   and `edits` steps before the repaint copies the fault.
2. **Site**: copy `art/town-sites/humans.json`: size **784 x 336** (the API's
   limit for this shape is 792 x 336), horizon, ridges, `ground`, `dirt`
   and `paving` colours, crag, square, roads, river, woods (thin, only at
   the far edges), and `plots` (`[slot, x, y, building width]`: x the
   building's centre, y its bottom row). Four staggered rows about 80 px
   apart keep every door visible: back row about y 150, middle about 235,
   front about 315, the fort on its crag. Buildings stand at 0.82 of the old
   sprites. `sheets` lists the sprites on each 512 x 512 sheet (about 15;
   a growing family stays on one sheet).
3. `node tools/art/town-painted.mjs sketch <faction>` and `pack <faction>`
   write the inputs to `art/refs/town-panorama/<faction>/`. Compose the old
   sprites on the sketch and look at it before spending anything.
4. **Land**: `generate-image-v2` with fragments `class-town-land` and
   `town-painted-style`, the sketch as `references` (usage "Exact layout to
   follow: ..."), style image `art/refs/town-panorama/painted-style.png`, and
   the scenery in the subject. US$0.15.
   - The take keeps x positions but paints everything 10-15 px higher at the
     back than the sketch, and the crag about 30 px higher: draw the crag low.
   - Never use a land of the same composition as the style image: the take
     comes back as that land and ignores the sketch.
   - Another light than the Realm's gold: give the land **a style image in the
     faction's own colours**. `tools/art/town-cold-style.mjs` recolours the
     shared style image to snow at dusk, brushwork untouched; with it and
     `color_palette` on, the Deepforge's sky, cliff and ice were painted at
     once, where the golden image with `color_palette` off had given back the
     sketch's flat blocks. Call the sketch "a rough map, not a finished
     picture" in its usage line.
   - Plots still flat: repaint the take once from itself ("change only the
     plots, roads and snow"); two-tone blobs left after that get grain, ruts
     and pebbles from the `earth` output step (`tools/art/lib/town-earth.mjs`).
   - Too little sky for the fort: a `stretchRows` output step repeats sky
     rows (the Realm: 20 rows over rows 0-58) and does not show.
5. **Sheets**: `edit-images-v2` with `"edit": { "file": ".../sheet-1.png" }`,
   fragments `class-town-sheet` and `town-painted-style`, the faction's
   materials in the subject. US$0.15 a sheet; it returns the same image
   twice (reject the second).
6. `accept` the takes, then `node tools/art/town-painted.mjs outputs <faction>
   <take of sheet 1> <take of sheet 2>` prints the outputs (`crop` the cell,
   `key` out the flat colour, `trim`); `bake`, and copy the sizes into the layout.
7. **Layout**: set `size`, the sprite sizes, and move each slot to where its
   plot was really painted; measure the plot into `plot: [cx, cy, rx, ry]`
   (hover and click on empty ground use it). Buildings at least 24 px from
   the bottom, clear of the sides, none more than a third hidden
   (`tests/assets/town-panorama.test.ts` has the Realm's checks). Check with
   `town-panorama-mockup.mjs` (it draws the shadows too), then on the screen.

### The view

`townPanoramaView` (`src/ui/town-panorama.ts`, `town-panorama.css`) covers its
box edge to edge, centred, cutting sky and foreground that do not fit; a box
between 2.2 and 2.4 times as wide as high shows the painted lands best. Cast
shadows are code (`src/assets/panorama-shadow.ts`). Hover draws a gold outline
and a name plate; the card follows once the pointer rests. Options `plots`
with `onPickPlot` make the empty plots live (a hammer sign where the town can
build, the building's ghost on hover) and `badge` pins a count to the
building's own roof. The town's bottom bar keeps the box at 2.2 to 2.4
(`town.css`); `tests/ui/town-check.mjs` checks that nothing is cut.

## Town panorama (bzc.265, bzc.266)

Canonical since bead bzc.266 (the direction approved by the orchestrator
on the user's request; the user may overrule). The town screen of every
faction with a panorama is a Heroes III-style panorama: one empty
landscape per faction with a transparent sprite per building, drawn at
fixed slots back to front by what is built. Since bead bzc.275 it takes
the whole width between the town's two bars, and Build and Recruit are
dialogs over it; the old screen and its `?townpano=0` switch are gone (a
town with no panorama, the Warlord's Hold, shows its map town). Set
`art/sets/town-panorama`; layouts in `src/assets/panoramas/<faction>.ts`,
the scene in `src/assets/town-panorama.ts`, the view in
`src/ui/town-panorama.ts`, mock-ups by
`node tools/art/town-panorama-mockup.mjs [--faction <id>] [--out <dir>]`.

Everything below is the first, flat style, which no town shows any more: it
is where the repainted sprites came from. They are kept in
`art/refs/town-panorama/<faction>/sprites/`.

- **Panorama**: `generate-image-v2`, opaque, 640 x 320 (shown at x2 on
  1280 px, x2.6 on 1920 px), layers `style`, `light-south-west`,
  `class-town-panorama`, style image the faction's map town with
  `color_palette: false` and the colours as hex in the subject: a sky, far
  hills, a flat-topped hill in the back centre for the fort, a road up to
  it, open lawns, trees only at the edges, a stream at the front right for
  the harbour. US$0.15 a take. Pixen (low top-down) drew a village of
  little houses in both takes despite "no buildings": rejected.
- **Buildings**: `generate-image-v2`, transparent, layers `style`,
  `light-south-west`, `class-pano-building`, style image the faction's map
  town (`color_palette: true`); 128 x 128 (96 x 96 for small ones and
  add-ons, 64 x 128 or 64 x 160 for a tower) returns 4 candidates for
  US$0.08, the same pixel size as the panorama. A list in order ("each
  image a different one of these 2 ..., two takes of each in this order:
  A (...); B (...); A; B") gives two buildings a call. The whole prompt
  must stay under 2,000 characters, and `class-pano-building` already
  forbids flags, banners and pennants: do not ask for them. Sprites are
  cropped to their opaque box (a `crop` step); the bottom row stands on
  the slot. Ask for "whole and inside the image with an empty margin all
  round" for wide low things (a tiltyard, a shipyard): the first takes
  were cut by the canvas edges.
- **Growth**: one call with the stages in order ("the same hall at a
  different stage: ...") keeps the body: Village, Town and City Hall,
  Keep and Royal Castle, Magic Guild levels 1-4 asked as a third, half,
  three quarters and all of the image tall. A stage that comes out no
  taller than the one before is re-rolled alone on a taller canvas with
  the previous stage as a `references` take ("draw this same tower ...
  grown one storey taller"): the Realm's guild level 4 (`guild-b`,
  64 x 160, 154 px against level 3's 128).
- **Creatures**: generated into the dwelling ("a small chibi squire ...
  at the door", "a white horse looking out of the door", "a small chibi
  dragonslayer standing on the roof ridge") read well at the building's
  scale. Pasting the 56-88 px unit sprites beside a dwelling made the
  creatures as tall as the buildings: dropped.
- **Drills** are add-ons: their own low sprite (the Realm's Butts a turf
  bank with targets, Guardroom a little guard tower, Tiltyard a striped
  tilt barrier and tent) on a slot anchored to the dwelling's slot
  (`addOnTo`), so it always stands beside it and is hovered and clicked on
  its own.
- **Harbour** buildings stand on the stream at the front right, on
  `coastal` slots drawn only in a town with a dock (`townDock`).
- Buildings without a panorama sprite fall back to their 64 x 64
  `chunky-buildings` sprite, which shares the style but is smaller and
  seen a little more from above: a stop-gap while a faction is drawn.
- **Build dialog** (bzc.273, bzc.275): its cards and detail show the
  same panorama sprites (`buildingSprite(faction, building)`; each level
  of a hall, fort or guild is its own building, an add-on has its own
  sprite). A card shrinks the sprite to fit, never
  enlarges it, so a growing building still grows from level to level. The
  detail pane stands it on the faction's empty landscape at the layout's
  `landCrop` (x, y, w, h in panorama pixels; the foot at the bottom
  centre, on open ground), land and sprite at one scale (`landView`): x1
  at 1280 x 800, x2 at 1920 x 1080 when the sprite fits, smaller only to
  fit a tall sprite.

Realm: the landscape and 26 sprites. bzc.266 drew the Palisade, Round
Table, Chapel of Oaths, Friary (with its friar), Squires' Hall (squire),
Barracks (man-at-arms), Butts, Guardroom, Tiltyard, Tithe Barn, Resource
Silo, Shipyard, Admiralty and Lighthouse and a taller guild level 4 in 9
calls (US$0.73). Every building has a slot and its own sprite; the full
town covers the meadow with buildings overlapping like Heroes III's, each
still readable and hoverable.

Candy Kingdom (bzc.269, set `art/sets/town-panorama-candy`; repainted by
bzc.279, see "Painted panoramas"): the landscape and 28 sprites in 17 calls
(US$1.51), style image the Candy fort town. The ground is **mint frosting**
under a pink sky with pink and mint gumdrop hills, lollipops and candy
canes at the edges and a turquoise syrup stream; a pink frosting take was
as pretty but the pink roofs and cake halls blurred into it. The halls are
the gingerbread layer cake of bzc.114 (two tiers; three with the cuckoo
gable; a cherry dome over the gable), the guild a macaron spire a macaron
taller each level (level 4 re-rolled on 64 x 160 from level 3), the fort a
candy-cane fence, gingerbread wall and sugar-glass keep on one iced
gingerbread board that sits on the hill like a cake board (the first fence
was an empty slab; re-rolled with the wall as reference, a gate of crossed
canes between lollipops and a gumdrop hut). Every dwelling has its
creature: the gingerbread man at his door, the peppermint archer drawing
by the targets, the taffy cowboy lassoing on his corral, the Sugarplum
hovering at her spun-sugar bower (purple on her only), the gummy bear
grinning by his gumdrop den, the rock-candy dragon on top of the crystal
grotto. The Four O'Clock is the tall cuckoo-clock tower at the hill's
left; the Larder was re-rolled at 96 px without its board (the first was
larger than the halls).

Deepforge (bzc.270, set `art/sets/town-panorama-dwarves`; repainted by
bzc.280, these sprites now in `art/refs/town-panorama/dwarves/sprites/`):
the landscape and 28 sprites in 15
calls (US$1.35), style image the Deepforge fort town, the bzc.133 palette
(verdigris roofs over warm grey stone, copper, iron, brass on trim only).
The ground is a stone plateau of flagstones and mossy lawns under an amber
sky and snowy blue-grey mountains, a flat rock shelf with steps for the
fort, a cobbled road and a blue mountain stream; a stonier take was
rejected because its pine forest filled a sixth of the width at each side.
The halls are the barrel-vaulted stone hall of bzc.133 growing to the
clock gable and the copper-domed City Hall, the guild a copper coil spire a
coil taller each level (level 4 re-rolled on 64 x 192 from level 3, which
came out only 7 px shorter), the fort a riveted iron wall, an iron-banded
stone wall and the round iron Gun Keep with its brass cannon. Every
dwelling has its creature: the goggled tinker with his wrench, the rivet
gunner firing at the iron target wall, the gyrocopter hovering over its
domed hangar, the round-eyed clockwork mortar in its sandbag ring, the
steam tank rolling out of the Boiler Works, the walking Ironclad beside the
Great Foundry. The Great Boiler is the giant brass-banded copper boiler at
the shelf's left, the Deep Shaft's headframe on the shelf's right.

Lost World, painted (bzc.281, set `art/sets/town-painted-lost-world`, site
`art/town-sites/lost-world.json`; the method of
[Painted panoramas](#painted-panoramas-bzc274)): land 784 x 350 and 28
sprites, 4 calls, US$0.60. A steaming jungle basin at humid sunrise, teal
sky into peach, a violet volcano smoking over a white mist; the fort on a
vine-hung green cliff at the back right, a waterfall off its left end and
the turquoise river across the picture to the front left, so the camp has
two banks (the Canoe Council on the left one, the Dugout Yard and the beacon
on the right). The waterfall is the site's `river` line begun on the cliff
top. The style image is the Realm's gold, so `color_palette` is false and
every colour is a hex in the subject. The first land had the right places
but flat coral earth; `land-b` repainted **that take** (as the reference,
not the style image) asking only for other earth and paving, and kept
everything else in place: the cheap way to fix one thing in a good land.
The thatch comes back a sunlit tawny brown (about `#c18a49`). A back-row
building with a low door (the Town Hall) needs the tall sprite in front of
it 15 px lower than the plot rows suggest. What the flat style was (its
sprites are in `art/refs/town-panorama/lost-world/sprites/`):

Lost World, flat (bzc.271, set `art/sets/town-panorama-lost-world`): the
landscape and 28 sprites in 14
calls (US$1.20), palette of section 10.1 above (brown thatch, leopard hide,
stone grey, bone cream, crest orange; dino blue on the creatures). The
ground is a sunny jungle valley of grass with trampled earth under a
turquoise sky fading to orange, the blue-grey plateau and a smoking volcano
on the horizon, a flat grey rock for the fort, a dirt track, a turquoise
stream at the front right, palms, giant ferns and boulders at the edges
(first take, style image the fort town). The buildings first took the fort
town as style image too, and the halls came out in its golden thatch
(`#d39e45`, `#f9c25e`) despite `color_palette: false`: every later recipe
uses the **camp** (`lost-world-camp-a`, no thatch) as style image, and the
re-rolled halls are brown (`#b37d41`). The halls are the round hut with the
bone over its door, the longhouse with the orange raptor head on its ridge
and the longhouse on stilts under a tall cone of orange feathers; the guild
a totem pole a carved dinosaur head taller each level (53, 82, 106, 128
px, first take); the fort a ring of log stakes, a ring of boulders and
Thunder Rock, each behind the bone-arch gate. Every dwelling has its
creature: the leopard-skinned caveman waving his club at the Cave, the
spitter in its nest of blue eggs, the raptor leaping out of its pen, the
shaman with his drum at the spiral-painted lodge, the triceratops in its
corral, the T-Rex roaring under the rib-bone arch. The Hot Springs is a
steaming pool with a waterfall and a blue long-necked dinosaur bathing, at
the rock's left; takes with the bone-arch gate were rejected as the fort's.
The Dugout Yard (a canoe on rollers before a boat shed) and the Canoe
Council (a leopard-hide hall built as an upturned canoe) stand on the
stream, the Signal Fire on its far bank. The Tavern's two stray pixels
under the fire ring are cleared by an `edits` step.

### Adding a faction's panorama (data only)

For a new faction's first sprites; then repaint them (above).

1. **Landscape**: in `art/sets/town-panorama/recipes.json` add a recipe
   like `pano-town-a` with the faction's map town as the style image (a
   `shared` entry like `realmTown`) and its colours in the subject; keep
   the flat-topped hill in the back centre, the road, open lawns, trees
   only at the edges and a stream at the front right. Accept one take and
   add the output `public/assets/towns/panorama/<faction>/panorama.png`
   (640 x 320, no steps).
2. **Buildings**: recipes as above (a `shared` style image like
   `realmBuild` from the faction's map town), two buildings a call, for
   every building of the tree (FACTION_*.md section 9): the three fort
   stages, the four guild levels, the Drills and the harbour included.
   Review each on `sheet` contact sheets, `accept` or `reject` it with a
   reason, and add one output per sprite,
   `public/assets/towns/panorama/<faction>/<name>.png`, with a `crop` step
   to the take's opaque box; `bake`.
3. **Layout**: copy `src/assets/panoramas/humans.ts` to
   `src/assets/panoramas/<faction>.ts`. `sprites` lists every derived file
   and its size; `slots` holds each building family once, lowest stage
   first, with the tree's ids (`fort-1` to `fort-3`, `magic-guild-1` to
   `magic-guild-4`, the halls); a Drill gets `addOnTo: "<dwelling slot>"`
   and x, y offsets from it, a harbour building `coastal: true`. x is the
   sprite's centre and y its bottom row, in panorama pixels: the fort on
   the hill (about y 150), the harbour on the stream, an add-on within
   110 px of its dwelling. `landCrop` is the Build screen's window on the
   landscape: about 150 x 105 with its bottom centre on open lawn, the
   hills behind.
4. **Register** it in `PANORAMA_LAYOUTS` in `src/assets/town-panorama.ts`
   (one import, one entry). The town screen and the asset manifest pick it
   up, and `tests/assets/town-panorama.test.ts` checks every layout: each
   tree building slotted once, harbour slots coastal, Drills beside their
   dwelling, families growing, every sprite drawn and in the manifest.
5. **Look**: `node tools/art/town-panorama-mockup.mjs --faction <id>`
   writes the empty, start, mid, full (inland) and coastal mock-ups and
   the growth strips (add the faction's start and mid-game towns to the
   script's `TOWNS` table). Move slots until every building reads, then
   check the town screen in the browser at 1280 x 800 and 1920 x 1080.

## Inventory

| Asset | Size (px) | Studio set | Game file | Lookup |
| --- | --- | --- | --- | --- |
| Map town, camp stage (fort 0-1) | 240 x 184 | `chunky-towns` | `public/assets/towns/{realm-village,restless-graveyard,horde-warcamp,candy-hamlet,dwarves-hamlet,dinosaur-camp}-3x2.png` | `townArt(faction, fortLevel)` |
| Map town, fort stage (fort 2-3) | 240 x 184 | `chunky-towns` | `public/assets/towns/{realm-castle,restless-churchyard,candy-palace,dwarves-forgehall}-3x2.png`, `goblin-hold-3x2.png` | `townArt(faction, fortLevel)` |
| Lost World town, 3x2 (its fort stage; the fallback town) | 240 x 184 | `chunky-towns` | `public/assets/towns/dinosaur-town-3x2.png` | `townArt`, `town3x2Asset(obj)` |
| Level towns (Lost World, goblin; levels 1-3), neutral village | 88 x 96, 96 x 100, 96 x 104; 72 x 72 | `chunky-towns` | `public/assets/towns/{dinosaur,goblin}-city-{1,2,3}.png`, `village.png` | `townAsset(obj)`, the Lost World town screen |
| Building sprite, one per building of each tree (25 x 6) | 64 x 64 | `chunky-buildings` | `public/assets/towns/buildings/<faction>/<building>.png` | `buildingArt(faction, building)` |
| Town-screen backdrop, one per faction | 256 x 224 (shown x2) | `town-backdrops` | `public/assets/towns/backdrops/<faction>.png` | `townBackdrop(faction)` |
| Painted town panorama of the Realm (bzc.274): landscape and one sprite per building; the plot sign | 784 x 356; sprites 29-105 x 48-129; 26 x 22 | `town-painted-humans` | `public/assets/towns/panorama/humans/{panorama,<building>}.png`, `public/assets/towns/panorama/plot-sign.png` | `panoramaLayout("humans")`, `PLOT_SIGN` |
| Painted town panorama of the Deepforge (bzc.280): landscape and one sprite per building | 784 x 354; sprites 34-120 x 51-147 | `town-painted-dwarves` | `public/assets/towns/panorama/dwarves/{panorama,<building>}.png` | `panoramaLayout("dwarves")` |
| Painted town panorama of the Restless (bzc.277): landscape and one sprite per building | 784 x 336; sprites 32-104 x 45-128 | `town-painted-undead` | `public/assets/towns/panorama/undead/{panorama,<building>}.png` | `panoramaLayout("undead")` |
| Painted town panorama of the Horde (bzc.278): landscape and one sprite per building | 770 x 340; sprites 34-105 x 44-105 | `town-painted-goblins` | `public/assets/towns/panorama/goblins/{panorama,<building>}.png` | `panoramaLayout("goblins")` |
| Town panorama of the Candy Kingdom: landscape and one sprite per building (painted, bzc.279) | 784 x 336; sprites cropped, 31-102 x 55-128 | `town-painted-candy` | `public/assets/towns/panorama/candy/{panorama,<building>}.png` | `panoramaLayout("candy")` |
| Painted town panorama of the Lost World (bzc.281): landscape and one sprite per building | 784 x 350; sprites 48-107 x 43-105 | `town-painted-lost-world` | `public/assets/towns/panorama/lost-world/{panorama,<building>}.png` | `panoramaLayout("lost-world")` |

The lookups are in `src/assets/town-art.ts`; the data lists (building ids per
faction, fort and Keystone buildings) are in `src/assets/town-buildings.ts`.
The Horde's fort stage is the Warlord's Hold (`chunky-towns/horde-fort-r1`
since bzc.123): its stake wall stands for the Scrap Wall and its watchtower
for the Skull Tower.

Building ids are the faction documents' names (section 9 of
`docs/design/FACTION_*.md`) in kebab case without apostrophes
("Squires' Hall" is `squires-hall`); the harbour's are `shipyard`,
`lighthouse` and `admiralty` in every faction, whatever it calls them. The Magic Guild levels share one sprite
(`magic-guild`); `fort-1` to `fort-3` and `keystone-hall` are accepted as
role aliases.

## Faction looks

| Faction | Materials and colours | Map town, camp / fort |
| --- | --- | --- |
| Realm (`humans`) | cream limestone `#e6d8b4` / `#b3a07a`, white plaster with dark timbers, tabard blue `#2f6fd0` / `#1f4a8f` and red-brown `#a8492f` roofs | a white chapel with a blue steeple among packed red-roofed cottages behind a plank fence and a little blue-roofed gate / a fat blue-coned keep among packed timber houses behind a thick crenellated wall with a twin-towered gatehouse |
| Restless (`undead`) | slate `#5b5866` / `#3a3842`, shroud violet `#7a4fb5` / `#4e2f7a` roofs, bone white `#d8d0bc`, black iron; spooky-cute, never gory | a little violet-roofed chapel among crypts, a gravedigger's cottage and tombstones behind iron railings / a tall crooked slate cathedral with a manor and a bone-white domed mausoleum behind a slate wall with a black iron gate |
| Horde (`goblins`) | rusty corrugated iron `#8c7d6e` with rust `#b0582c`, moss green `#6e8b3d` roofs, scrap planks `#8a5a32`, dull red `#8e3b2e` cloth, sharpened logs `#b8733a`, tawny spotted hide; no yellow (bzc.123) | a big spotted hide dome among moss-roofed rusty lean-tos behind a low stake fence with a horned-skull gate / the Warlord's Hold: a tall rusty boss hall under a moss roof and a scrap-wood lookout tower behind a thick stake wall |
| Candy Kingdom (`candy`) | gingerbread `#b86b34` / `#7d4420`, royal icing `#fff4ec`, strawberry pink `#e2589b` / `#a8336c` roofs, candy-cane red `#e03a3e` and white stripes, mint `#7fd6b5`, sugar glass `#8fe3e8`; no purple | a fat gingerbread cottage with an icing-dripped pink roof among sweet-shop cottages behind a candy-cane fence with a crossed-cane gate / a tiered-cake palace with a cuckoo-clock tower and sugar-glass turrets behind a gingerbread wall with the crossed-cane gate between lollipops |
| Deepforge (`dwarves`) | warm grey stone `#9a8f80` / `#6b6258`, verdigris `#3aa38f` / `#226b5d` roofs and caps, copper `#c7683a` / `#8a4325` domes and boilers, polished brass `#d9a634` on gates, gears and trim only, dark iron `#4a4f57` walls, a little white steam; no yellow roofs, no black smoke, no lava | a fat copper boiler-house with a brass smokestack among verdigris-roofed stone cottages, a water tower and a coal heap behind a riveted iron palisade with a round brass cog vault-door gate / a stepped stone boiler-hall in a rock face with a brass gear-and-clock front and twin copper smokestacks, copper domes and workshops behind a riveted iron wall with the cog gate between two squat cannon towers |
| Lost World (`lost-world`) | brown thatch `#b4824a` / `#7a5530` (the reused fort's is golden), leopard-print hide tan `#d9a55b` with dark brown spots `#5a3a1e`, stone grey `#8b8378`, bone cream `#f1e3c0`, crest orange `#fe7500`; fern green and dino blue only in small props; no yellow roofs (bzc.215) | a grey boulder with a firelit cave mouth among leopard-hide tents and an egg nest behind a ring of log stakes with a bone-arch gate / a huge thatched longhouse among plump huts behind a log fence with a T-Rex skull gate; levels 1-3 grow from three huts round a totem |

## Geometry

- **Map towns**: generated at 232 x 176, cropped to their opaque rows and
  seated in the 240 x 184 canvas of the 3x2 footprint (bottom 160 rows the
  footprint, 24 rows rising into the row behind), lowest opaque row 4 px
  above the canvas bottom; measured boxes in `TOWN_3X2_ASSETS`. The take is
  kept at its full width (4 px pad each side) so the gate, drawn in the
  image's middle, stays over the entry cell. Gaps between buildings are
  transparent; there is no yard to show.
- **Level towns**: generated at their canvas size and used as generated
  (no crop); the ground line (`TownAsset.ground`) is measured from the
  opaque pixels of the bottom rows.
- **Shadows**: never baked. The renderer gives every town the shared ground
  shadow (`groundShadows` in `src/render/map/scene.ts`).
- **Building sprites**: generated at 64 x 64, cropped to the building (stray
  specks under 8 px dropped as recorded pixel edits), seated bottom-centred
  2 px above the bottom of a 64 x 64 canvas (less when the building fills 63
  or 64 rows), so every building stands on one baseline in a row or a
  composed town picture. Never scaled.
- **Backdrops**: generated opaque at 256 x 232, cropped to rows 4-227 (the
  provider framed two of them with white rows) to 256 x 224, drawn at x2
  (512 x 448) behind the town
  picture; the sky and horizon fill the top quarter, the native ground
  (grass, wasteland, badlands, icing snow, basalt flagstones, jungle) the rest, with scenery only at
  the edges.

## Readability

- Map towns sit between units and map objects in the hierarchy: chunky,
  black-outlined, the faction colour on the roofs; reviewed on their native
  ground next to the Lost World town
  (`.orchestration/screens/bzc15/poster-map-towns.png` in the bead's
  worktree).
- Building sprites must read at 64 px on the dark wood UI and on light:
  each building gets one signature prop (shield and dummy, dragon head,
  coffin, horned skull, starry cone) and the roofs carry the faction colour.
  Two buildings of one faction must not share a silhouette (the Wailing
  Tower is gabled so it does not read as the Magic Guild's cone).
- No flags or banners painted into a town: the owner's flag is a sprite
  of its own, recoloured per player and planted by the renderer on a
  turret or roof right of the landmark (bead bzc.146,
  [map-objects.md](map-objects.md#owner-flags)).

## Recipe

- `generate-image-v2`, no background, a style image from the faction's
  accepted map town ("copy the palette, outline thickness, shading and pixel
  size only"). For the first map towns the Lost World town gave the layout
  ("round walled town with its gate in the middle of the front wall") with
  `color_palette: false`; a faction's second stage copies its first.
- Map towns (bzc.97): layers `style`, `light-south-west`, `class-map-town`,
  subject; style image the roadside inn with `color_palette: false` (colours
  as hex in the subject); a camp stage written without its fort's landmark
  and, when the fort's take as style image copied the layout, the inn
  again. One candidate per call at 232 x 176; four at the level towns'
  sizes. The first map towns (bzc.15) used `camera-three-quarter` and the
  Lost World ring as layout.
- Building sprites (bzc.98, set `chunky-buildings`): layers `style`,
  `light-south-west`, `class-screen-building`, subject "each image a
  different one of these N ..., four takes of each in this order: Name
  (description); ..." and the faction's colours as hex; style image the
  faction's chunky fort town with `color_palette: true`. At 64 x 64 one call
  returns 16 candidates that follow the list in order: 4 buildings per call
  give 4 takes each (2 give 8, 5 give 3). A grown stage (Town and City Hall,
  Royal Castle) adds the accepted smaller stage as a reference image. Each
  accepted take's verdict starts with the building id it shows; `outputs[]`
  maps it to its file. The bzc.15 sprites used `class-town-building`, the
  thin-ring map towns as style image and 6-8 buildings per call.
- Backdrops: layers `style`, `light-south-west`, `class-town-backdrop`,
  subject with the faction's ground hex, sky, horizon and edge scenery.
- Descriptions are capped at 2000 characters: the icon recipes drop the
  camera fragment (the class fragment carries the view) and keep each
  building to about 90 characters.

What did not work: subjects without a forced order give duplicates;
"garden" and "plot" words bring grass plates; a skull as a sign reads as
undead on any faction.

## Acceptance

Beyond the shared checks: map towns keep the gate centred over the entry
cell, a central landmark and a dense cluster (no ring of wall round an
empty yard), and the camp stage must not read as a copy of the fort stage;
building sprites have nothing under them (no
grass plot, skirt or slab), no specks after cropping, and one building per
sprite; every building of every tree has a sprite (`tests/assets/town-art.test.ts`).
