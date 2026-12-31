# Art Direction

**Status: inherited direction, adopted 2026-11-15** (bead
`border_marches-xaj.1`). border_marches takes over the art direction the
user approved for Pulp Wars (Bold chibi, 2026-09-29; sun at the bottom left,
2026-10-05), because the user asked this game to reuse Pulp Wars sprites and
its map lessons. The adventure-map goals in [section 4](#4-the-adventure-map)
are new here; their terrain pieces start as exploration sets until a sample
passes review.

This file is the single shared direction for every visual asset. Class files
under [`classes/`](classes/) add constraints for one class (units, tiles, UI,
...) and may specialise, never contradict, this file. How assets are made is
in [PIPELINE.md](PIPELINE.md).

**The rulebook** is the Pulp Wars digest
`/Users/nadbor/projects/pulp_wars/docs/art/LESSONS_MAP_AND_FACTION_SPRITES.md`.
Read it before planning any set. This file summarises it and adds what is
different here; where the two disagree, this file wins for border_marches.

## 1. The style in one paragraph

Bold chibi pixel art: chunky, cute figures with big heads (about half the
figure's height), short sturdy bodies and one oversized signature weapon,
tool or feature; a thick single-colour black outline; flat colours with one
shadow tone; low detail; every figure readable from its silhouette alone.
Three-quarter view looking slightly down, subjects facing south-east, lit by
a low sun at the bottom left (south-west). Pieces are fully saturated and
black-outlined; the ground under them is calm, lineless and textured, like
the adventure map of Heroes of Might and Magic II: clearly jungle or steppe
or ash, but always background. Charming, pulpy and silly; a board game come
to life, never gritty.

In prompts this paragraph is split into the Pulp Wars layers that produced
the imported sprites (bead `border_marches-xaj.9`): `art/fragments/style.txt`
holds the Pulp Wars style layer verbatim, and the camera, light and class
fragments carry the view, the sun and the outline rules; see
[MVP_NEW_ART.md](MVP_NEW_ART.md#prompt-layers).

## 2. Shared rules for every asset

The Pulp Wars TL;DR, condensed:

| Rule | Detail |
| --- | --- |
| Generate at display size | 80 x 80 px map cells; never generate big and downscale. How large a screen may draw it: [one pixel size](#one-pixel-size). Sprites of 32 px or less get their own takes. |
| Strict hierarchy | Units (heroes, creature stacks) > towns > map objects (mines, pickups, dwellings) > trees and rocks > ground. Created by contrast, lightness and black outlines, not saturation alone. |
| Outlines | Units: single-colour black. Towns and buildings: a thin outline in a darker tone of each colour. Terrain pieces: black outer silhouette, inner outlines softened. Ground: none. |
| One light | Sun at the bottom left, stated in every prompt. **Never mirror a sprite** for a variant: it would be lit from the wrong side. The one exception is battle facing (section 8, 2026-11-30): a stack facing left is drawn mirrored. |
| Nothing under a piece | No pedestal, disc, slab or ground plate. PixelLab adds an isometric slab under buildings, trees and rocks: plan a "remove all ground" edit, and list plate words in the exclusions. |
| Ground is background | Painterly but quiet: fine detail of 2-6 px (blades, grain, ripples, cracks) in the ground's own identity colour, luma spread about 5-16% as baked (bead bzc.138; was under 3%), scaled on the map by the ground intensity knob (`GROUND_INTENSITY`, bead bzc.164: now three quarters of the baked contrast and drift), no single large feature, no visible period; units, towns and sites still read first. Tall tufts 16-24 px clear of the cell centre where pieces stand. |
| Colours as hex | Give every faction colour as hex with a shadow tone; colour words drift. Faction fragments name era, materials, colours and motifs only, never figures or buildings. |
| Faction readability | A light or saturated dominant material, one signature accent, a full value range; roles differ by body mass, mount, posture and headgear, never a thin prop. Silhouette test at the smallest zoom. |
| Edits over re-rolls | Restyle an accepted sprite with `edit-image-pixen`; one named part per edit; edits cannot move or enlarge. |
| No blur | No gradients or blur anywhere on the map; transitions are hard pixel steps drawn in code. |
| Chrome only with news | Stack counts and HP only where they carry information; no glows or always-on badges. |
| Reproducible, reviewed | Every request a recipe; every take kept; sample 3, review at native size and enlarged on light and dark, then batch ([PIPELINE.md](PIPELINE.md)). |

## 3. Geometry and resolution

| Class | Canvas (px, zoom 1) | Placement |
| --- | --- | --- |
| Map cell | 80 x 80 | Square grid; zoom steps 0.75, 1, 1.5, 2 |
| Ground | 80 x 80 per cell, from a periodic texture of 12 cells (960 px) baked from PixelLab takes ([classes/grounds.md](classes/grounds.md)) | Drawn at map coordinates modulo the period, under a run-time colour drift |
| Standard creature / hero | 56 x 80 | Bottom-centred |
| Large (mounted hero, Triceratops) | up to 72 x 88 | Bottom-centred, at most 4 px side overflow |
| Giant (T-Rex) | up to 88 x 104 | Bottom-centred, upward overflow allowed |
| Town | 80 x 80 to 96 x 88 per cell of its footprint | Bottom-centred; multi-cell towns are a design follow-up |
| Mine, dwelling | 64-72 px wide | Seated 3 px above the cell bottom |
| Pickup (resource, chest) | 40 x 40 to 48 x 48 | Centred; smaller and calmer than any creature |
| Mountain piece | 2 or 3 cells wide, sandstone tablelands 4 or 5 (1x1 only as decoration); 1 to 3 rows; low up to 13 px, tall up to 48 px above its footprint | Bricked rows, ragged foot; the smallest mountain is 2x2 |
| Peak (mountain crowd, current default; replaces the mountain pieces on the map) | foothills from 56 x 44, peaks from 80 x 64, summits from 120 x 88, massifs (two or three joined summits, laid first) from 160 x 112, generated at that size | Bottom-centred on its foot; rises at most 40 px above the range's northern cells ([classes/mountains.md](classes/mountains.md)) |
| Tree (forest canopy) | about 14-43 x 25-44, generated at that size | Bottom-centred on its trunk; a crown rises at most 40 px above the wood's northern cells ([classes/trees.md](classes/trees.md)) |
| Resource icon (UI) | 32 x 32, and 16 x 16 for prices, each generated at that size | HUD; 16 px in lines of text |
| School emblem, spell frame (UI) | emblem 64, 32 and 16; frame 96 x 96 around a 64 px picture | Spellbook, wheel of magic ([classes/icons.md](classes/icons.md#spellbook-frames-beads-border_marches-bzc99-bzc3222)) |
| Painted screen (UI) | a stage of 996 x 744, drawn 1:1 or scaled whole ([classes/ui.md](classes/ui.md)) | The hero screen |
| Content icon (UI): artifact, spell, skill, feat, vow | 64 x 64, generated at that size (beads bzc.233, bzc.237; the 32 px symbols stay until each id is redrawn) | 1:1 in 64 px boxes, exactly half in 32 px boxes ([classes/icons.md](classes/icons.md#icons-at-64-px-bead-border_marches-bzc233)); 1:1 on the map's artifact cushion |

### One pixel size

On a screen every picture is drawn (bead `border_marches-bzc.322.2`)

- at its own size, one art pixel to a CSS pixel, or at exactly twice it,
  sharp (`image-rendering: pixelated`);
- or, where there is no room, at a half, a third or a quarter of its size,
  smoothed (`auto`); a slot of 16 px gets a take of its own;
- never in between, never stretched, never over twice its size, and beside
  a picture at its own size never at twice it: a small sharp picture is
  better than a large coarse one. No take is large enough? Make one at the
  size it is shown.

A [painted screen](classes/ui.md#pixel-size-and-scale) keeps this rule on
its stage: every picture on it is measured in the stage's own pixels, at its
own size or a whole fraction of it, never at twice it. Only the whole stage
grows, by whole screen pixels, or shrinks, smoothed, with the window.

A canvas that must fit a window (the battle) is drawn at the next whole
multiple and smoothed down once. `npm run ui:gate` measures every picture on
every screen (`scale` in `tests/ui/screen-audit.mjs`); what is drawn
otherwise on purpose is in `tests/ui/screen-exceptions.mjs` with its reason.

PixelLab Pixen sizes are multiples of 4; descriptions are capped at 2000
characters including all fragments.

Battle screen: the same creature sprites on a hex field whose ground is the
battle's terrain texture, under a landscape backdrop band with each side's
hero at its top corner, the terrain's own obstacles and flat ground decals
(class [battle-scenes](classes/battle-scenes.md), bead bzc.224).

## 4. The adventure map

The target is the Heroes of Might and Magic II adventure map: one continuous
natural landscape. The square grid exists for rules only.

Goals (each is a review check on a captured map at zoom 0.75 and 1):

1. **No visible grid.** No grid lines; cell outlines appear only for the
   hover cell and the planned path.
2. **No straight terrain borders.** Every boundary between two grounds is
   cut by a brush (bead bzc.138): the smooth field's meandering contour
   plus a baked ink-blot mask and a slow noise, so the higher-ranked ground
   interlocks with the lower in lobes, bites and droplets both ways (about
   +-13 px), with a 1 px dark line and a 4-5 px dithered rim on the lower
   ground; hard pixel steps only. Rank, lowest first: Grass, Steppe, Jungle,
   Badlands, Wasteland, Snow, Volcanic, Sand, Frosting, Swamp (`GROUND_RANK`).
3. **Every mountain range looks unique.** Ranges are composed from pieces two and
   three cells wide (the smallest mountain is 2x2), bricked row by row, low on the top row and tall under
   other mountains, with a ragged foot showing the cell's own ground. Beyond
   Pulp Wars: a larger piece set, and **no two neighbouring pieces share a
   variant** (horizontal or vertical). The generator gives ranges organic
   outlines (ridges, spurs, passes), never rectangles or round blobs.
4. **Forests look grown, not stamped.** A wood is one dense canopy of small
   single trees (bead xaj.26, `src/render/map/canopy.ts`): blue-noise trunks
   sampled at world coordinates, y-sorted so crowns overlap, an outline
   wobbled off the grid, a darker tint under the trees, a few decorative
   trees spilling onto free ground (never roads, objects or entrances), and
   a species mix per ground (see the mapping below). The same trees stand
   alone on open ground.
5. **Coasts and water as code.** A thin, uneven sand line where land meets
   water; shallow against deep as a wandering edge plus a half-depth shelf.
6. **Roads are dirt tracks drawn in code**, passing under trees and rocks;
   diagonal runs read as smooth curves, not staircases.
7. **Large-scale variation.** Grounds use soft drifts (two scales of a
   smooth noise field, about six and one and a half cells, cut into three
   palettes with an ordered-dither edge; bead bzc.138) so a big region is
   not one flat colour and the texture's period never shows; buildings
   stand in a patch of trodden earth with a frayed edge; decorations
   (flowers, bones, puddles, small rocks) are strewn by a seeded roll and
   kept away from cell centres.
8. **Deterministic and local.** Every choice is a hash of coordinates and
   the map seed; changing one cell re-picks at most its own block or run.
   Multi-cell art at the fog's edge is packed for the whole map and clipped
   to explored cells, so nothing changes shape as the player explores.
9. **Draw order**: ground (texture, trodden patch, border rim, drift),
   coast, road, then tall pieces and pieces
   row by row (the front row's overflow covers the feet of the row behind),
   then fog.

## 5. Terrain mapping (MVP)

Grounds reuse the Pulp Wars textured grounds; their faction associations
carry over as the neutral meaning of each terrain here.

| Terrain | Look | Pulp Wars source ground | Base colour | Forest trees on it | Move cost |
| --- | --- | --- | --- | --- | ---: |
| Grass | Neutral grass, faint mottle and tufts | default Grass (Humans) | `#8ab85c` | conifers, deep green broadleaf, autumn orange and yellow | 100 |
| Jungle | Lost World ground: darker bluer green, moss, litter | Dinosaurs | `#63a35b` | broadleaf, palms, banana | 150 (100 native) |
| Steppe | Goblin dry grass: straw drifts, tufts, seed heads | Goblins | `#d3c176` | olive oaks, birches, wind-bent elms | 100 |
| Badlands | Martian red regolith with shaded rocks | Martians | `#b56c46` | junipers, mesquite, gnarled scrub | 125 |
| Wasteland | A burn scar the morning after a wildfire: blackened grass stubble on charred grey earth, pale ash drifts, a few singed straw tufts ([classes/grounds.md](classes/grounds.md#wasteland-and-swamp-bead-bzc199), bead bzc.199) | none: studio set `grounds-ash` (was Undead) | `#625d57` | dead oaks, burnt pines, snags | 150 |
| Volcanic | Dark cinder rubble in warm soil, lava glowing in fields of fissures (pulsing), black dead fissures; warm basalt volcanoes, a scorched fringe on its neighbours ([classes/grounds.md](classes/grounds.md), bead bzc.177) | none: studio set `grounds-lava` | `#433836` | its own charred, ash-pale and ember-leaved dead trees | 150 |
| Sand (desert) | Calm golden dunes with soft diagonal wind ripples ([classes/grounds.md](classes/grounds.md)) | none: studio set `grounds-sand` | `#dcb46c` | its own (bead bzc.88): date and fan palms, saguaros, column, prickly pear and barrel cacti; its peaks are golden sandstone mesas and spires | 125 |
| Chocolate (candy, `frosting`) | Milk-chocolate cake soil with crumbs, cracks and scattered rainbow sprinkles; white sugar sparkles twinkle on it ([classes/grounds.md](classes/grounds.md)) | none: baked from the `badlands-b` and `dirt-s` takes with drawn crumbs and sprinkles | `#7d4b33` | its own (beads bzc.115, bzc.193): frosted trees on gingerbread trunks, cotton candy, lollipops, gumdrop bushes, candy canes in drifts; its mountains are ridged chocolate ranges under cream and strawberry icing ([classes/mountains.md](classes/mountains.md)); roads are a pale biscuit track | 125 (100 native) |
| Swamp | A reed-mat bog: flattened olive and tan reed blades matted over dark wet gaps; bog bubbles swell and pop on it ([classes/grounds.md](classes/grounds.md#wasteland-and-swamp-bead-bzc199), bead bzc.199; murky mud until then) | none: studio set `grounds-mire` | `#545236` | its own (bead bzc.126): bald cypresses and gnarled oaks hung with moss, mangroves on stilt roots, mossy bushes, pale weeping willows in drifts; its peaks are mossy peat hummocks and crags | 175 |
| Shallow water | Light turquoise, faint wave crests ([classes/grounds.md](classes/grounds.md#water-bead-bzc206), bead bzc.206) | Shallow water | about `#8fd3dc` | - | impassable |
| Deep water | Deep blue with a soft depth drift and broken wave crests in irregular rows, light running along them; lakes calmer ([classes/grounds.md](classes/grounds.md#water-bead-bzc206)) | Deep water | about `#3f74a3` | - | impassable |
| Mountains | A crowd of front-view peaks, one family per ground ([classes/mountains.md](classes/mountains.md)) | New `peaks` set (the imported massif pieces only as battle rocks) | per ground | - | impassable |
| Forest | A canopy of small trees over the cell's ground | New `trees` set | per ground | - | impassable |
| Road | Code-painted dirt track | Dirt road | - | - | 75 |

Move costs are canonical in
[GAME_DESIGN.md](../design/GAME_DESIGN.md#71-grid-and-movement).

## 6. Reused Pulp Wars sprites

The user allowed reusing Pulp Wars sprites. The current-direction creature
sprites are in `/Users/nadbor/projects/pulp_wars/public/assets/chibi/units/`
(files `chibi-direction-<faction>-<unit>.png`).

| border_marches creature | Pulp Wars sprite |
| --- | --- |
| Caveman, Spitter, Raptor, Shaman, Triceratops, T-Rex | `chibi-direction-dinosaur-{caveman,spitter,raptor,shaman,triceratops,t-rex}.png` |
| Goblin, Bomb Chucker, Wolf Rider, Orc Brute, Troll, Ogre, Orc Warboss | `chibi-direction-goblin-{goblin,bomb-chucker,wolf-rider,orc-brute,troll,ogre,orc-warboss}.png` |
| Skeleton | `chibi-direction-undead-skeleton.png` |
| v0.2 Realm, Restless and stray reuses (Longbowman, Man-at-Arms, Knight, Ghoul, Banshee, Gravecaller, Gremlin, Bog Leech, Lagoon Lurker, Winder, Rigger, Tin Titan, Rime Walrus) | see [V02_UNIT_ART.md](V02_UNIT_ART.md) |

Rules for reuse:

- Import byte-identical, with the source path and SHA-256 recorded next to
  the asset (for example in `docs/art/ASSET_INVENTORY.md` once it exists);
  never regenerate or repaint an imported sprite outside the
  pipeline. The pipeline has no import command yet (follow-up).
- Pulp Wars `.mask.png` owner masks are not used: factions are unique, and
  owner colour shows only in the interface.
- Grounds, mountain pieces and forest clumps may also be reused, under the
  same import rule; the code that composes them (packing, spill, coast) is
  rewritten here from the lessons, not copied.

## 7. Open questions

- **Battle facing.** Settled 2026-11-30 (bead `border_marches-bzc.207`,
  section 8): creature art faces right and the battle mirrors it to face
  left; dedicated west-facing takes only where a mirror would look wrong.
- Multi-cell towns: done at 3x2 (beads xaj.14, xaj.19); the entry cell is
  the middle of the front row, under the gate.
- The Chieftain-on-raptor hero sprite and the mine and pickup art are new
  sets (bead `border_marches-xaj.9`): done, see
  [MVP_NEW_ART.md](MVP_NEW_ART.md).

## 8. Decisions

| Date | Decision | Evidence |
| ---- | -------- | -------- |
| 2026-11-15 | Inherit the Pulp Wars Bold chibi direction (80 px cells, art at display size, black-outlined saturated units over calm textured ground, sun bottom left, never mirror, nothing under pieces, strict hierarchy) | User request: reuse Pulp Wars sprites and lessons; Pulp Wars user approvals 2026-09-29 and 2026-10-05 |
| 2026-11-15 | Adventure map target: Heroes II-like continuous landscape (section 4) and the MVP terrain mapping (section 5) | User request: "no copypaste patterns", unique-looking mountain ranges |
| 2026-11-15 | **Retired 2026-11-25** (bead `border_marches-xaj.29`: the massif renderer, its sets and derived files were removed; mountains are peaks, see 2026-11-22). Mountain rock follows the ground: grey granite on grass and jungle, sandstone mesas on steppe and badlands, dark basalt with ash on wasteland; ranges are built from 2x2/3x2 massifs, 2x1/3x1 ridges and 1x1 crags, rounded humps and foothills; 3x2 towns at 240 x 184; 4-6 doodads per terrain (not wired yet) | Bead `border_marches-xaj.14`, [MASSIF_ART.md](MASSIF_ART.md) |
| 2026-11-15 | **Retired 2026-11-25** (bead `border_marches-xaj.29`: the massif renderer, its sets and derived files were removed; mountains are peaks, see 2026-11-22). Massif set iteration 4: sandstone massifs beyond tower buttes (fluted hills, striped domes, hoodoo clusters, table mesas), 1x1 peaks and 1x2 north-south spines per palette, rounded granite boulders instead of stair-like blocks, a scree-skirted basalt massif, the Warlord's Hold at the Lost World town's scale with its gate centred on the entry cell; ranges change rock only at low seams | Bead `border_marches-xaj.19`, [MASSIF_ART.md](MASSIF_ART.md#iteration-4-bead-xaj19) |
| 2026-11-15 | **Retired in part 2026-11-25** (bead `border_marches-xaj.29`: the massif pieces are gone; the generator's 2x2 rule stands). The smallest mountain is 2x2 tiles: the generator puts every Mountain cell in an all-Mountain 2x2 block, and ranges are built from 2x2, 3x2 and tall 2x3 massifs, 2x1/3x1 ridges and low humps; 1x1 peaks and rubble are decoration only; north-south bands run summit, saddle, summit | User (2026-11-15): "it is acceptable if the smallest mountain is 2x2 tiles"; bead `border_marches-xaj.20`, [MASSIF_ART.md](MASSIF_ART.md#iteration-5-bead-xaj20) |
| 2026-11-15 | **Retired in part 2026-11-25** (bead `border_marches-xaj.29`: the scree, rock base, plateaus and granite pieces are gone; the zone-border warp and the wobble pass stand). No straight edges and silhouette scree: zone borders get a fine warp and a wobble pass breaks every range or ground edge straighter than 3 cells (2x2 rule and seals kept); the scree and rock base follow the placed pieces' silhouettes, not the cells; big badlands fill with flat-topped plateaus (new kind `plateau`, 2x2/3x2/3x3) and keep landmark buttes for their edges; snowless granite (domes, slabs, cliffs, forested shoulders); a second 2x3 per palette; long low sandstone benches on back rims | Bead `border_marches-xaj.21`, [MASSIF_ART.md](MASSIF_ART.md#iteration-6-bead-xaj21) |
| 2026-11-15 | **Retired 2026-11-25** (bead `border_marches-xaj.29`: the massif renderer, its sets and derived files were removed; mountains are peaks, see 2026-11-22). Tablelands and landmark spacing: wide sandstone tablelands (4x2, 5x2) whose outlines are composed from accepted pieces, cut at cell edges into pieces that join into one tableland; landmark sprites (and big pieces) at least 12 cells from another copy of themselves anywhere on the map; recoloured siblings by edits; snowless granite ridges; deep badlands and steppe clusters; a rubble rock base | Bead `border_marches-xaj.22`, [MASSIF_ART.md](MASSIF_ART.md#iteration-7-bead-xaj22) |
| 2026-11-15 | **Retired 2026-11-25** (bead `border_marches-xaj.29`: the massif renderer, its sets and derived files were removed; mountains are peaks, see 2026-11-22). Iteration 8: tableland joins only within one top tone and never with the caprock-patch take (retired); wide granite massifs (4x2, 5x2) from spliced and flattened outlines with a per-column rise rule; three-row sandstone tablelands (4x3, 5x3) and their cuts; banded sandstone edge ridges; calmer granite clutter, quieter siblings, softer rubble | Bead `border_marches-xaj.23`, [MASSIF_ART.md](MASSIF_ART.md#iteration-8-bead-xaj23) |
| 2026-11-16 | Forests are a dense canopy of small single trees (about 0.2-0.55 cell wide, crowns at most 40 px above the wood), blue noise at world coordinates, wobbled outline, under-canopy tint, limited spill, species per ground; the 2 x 2 block packing and seam clumps are retired from the adventure map (battle and town screens still use the imported clumps). Open ground: the mini-mesa and rock-pillar doodads are retired, the cattle skull, tumbleweed and tall straw clump made rarer, lone trees drawn at native size | User (2026-11-16): Heroes II reference, "blend seamlessly", no grid, low enough not to hide a unit; bead `border_marches-xaj.26`, [classes/trees.md](classes/trees.md) |
| 2026-11-22 | Mountains are a dense y-sorted crowd of small front-view peak sprites, built like the forest, in five families by ground (green mountains, jungle karst, steppe crags, badlands buttes, wasteland basalt); no blending between families; outlines softened to a dark tone of each family's rock. Replaces the code-drawn relief as the default | User (2026-11-22): relief mountains differ in pixel style and are seen from above; separate sprites per terrain are fine; bead `border_marches-xaj.30`, [classes/mountains.md](classes/mountains.md) |
| 2026-11-24 | Adventure-map objects (62 catalogue types): bold black-outlined sites in the imported sawmill's view and pixel size, generated at native size (1x1 on 64 px, pickups on 40 px, 2x2 on 128 px, the 3x2 vault on 200 x 144), cropped to their body, foot on the footprint's bottom centre; bank sizes, faction outposts, school temples and key colours as variants; school accent colours fixed | Bead `border_marches-bzc.16`, [classes/map-objects.md](classes/map-objects.md) |
| 2026-11-24 | v0.2 unit art: Realm units keep the Pulp Wars crimson and gold heraldry (faction colour `#2f6fd0` is interface only); every hero class rides its own mount (charger, unicorn, skeleton horse, donkey, war boar, goat); strays avoid the faction signatures; creature portraits are 1:1 crops of their sprites | Bead `border_marches-bzc.14`, [V02_UNIT_ART.md](V02_UNIT_ART.md) |
| 2026-11-24 | Named heroes get their own 48 px busts in their class costume, made distinct by face, hair, age and one accessory from name or specialty; the Orc Warboss is redrawn at the giant canvas (88 x 104) after the imported design | Bead `border_marches-bzc.29`, [V02_UNIT_ART.md](V02_UNIT_ART.md#named-heroes-bead-border_marches-bzc29) |
| 2026-11-24 | Content icons: 32 px symbols (16 px condition overlays as their own takes) for spells, artifacts, skills, feats, vows, conditions, ground, stats and school emblems; one concrete object per symbol, no text; frames drawn by code in school colours (Bloom green, Accord blue, Clock brass, Hush plum, Storm red) and grade colours, never baked | Bead `border_marches-bzc.17`, [classes/icons.md](classes/icons.md) |
| 2026-11-15 | Essence is violet (`#a855f7`, shadow `#6b21a8`, light `#e9d5ff`) on its pickup, mine and item; the ore pickup is dark charcoal iron with silver veins, not the imported copper ore | Bead `border_marches-xaj.9`: teal clashes with shallow water, copper with the Lost World accent ([MVP_NEW_ART.md](MVP_NEW_ART.md)) |
| 2026-11-24 | v0.2 faction towns: each faction town has a camp stage (fort 0-1) and a fort stage (fort 2-3) at the 3x2 footprint, the Horde's fort stage being the Warlord's Hold; town screens get a 64 px sprite per building of each tree and a native-ground backdrop per faction; faction colours on the roofs, no flags | Bead `border_marches-bzc.15`, [classes/towns.md](classes/towns.md) |
| 2026-11-25 | Purely decorative pieces: 24 passable details (critters, small plants, little ruins; at most 32 px, smaller than any pickup, never loot look-alikes) and 19 impassable props of one or two cells side by side (boulders, logs, ruins, skeletons; inside their row, seated like sites); new subjects only, never repeats of the doodads | User: "passable decorations on the grass e.g. a tiny butterfly, as well as impassable stuff like a big log"; bead `border_marches-bzc.48`, [classes/decorations.md](classes/decorations.md) |
| 2026-11-25 | The front-view peaks are the only mountain renderer: the massif sprite packer (`?mountains=sprites`, sets `massif-granite`, `massif-sandstone`, `massif-basalt`), the code-drawn relief (`?mountains=relief`), the ground's scree and rock base, their tests, masters, style refs and derived files are removed; their history stays in [MASSIF_ART.md](MASSIF_ART.md) and in git | User approved the peaks (bead `border_marches-xaj.30`); bead `border_marches-xaj.29`, [classes/mountains.md](classes/mountains.md#retired-renderers) |
| 2026-11-26 | Volcanic ground and animated terrain: a new ground, calm dark basalt (studio take `grounds-volcanic/base-b`) with sparse lava cracks laid over it at their own period (the hot pixels of take `pixen-a`, thinned and rimmed in code), darkest of the grounds so it spills over the rest; it borrows the wasteland's trees, peaks, doodads and forest set. Water glints, flapping butterflies and other living decorations, and the cracks' pulsing glow are overlays drawn a dozen times a second, never in the cached ground | User request (bead `border_marches-bzc.83`): shimmering water, butterflies flapping, slightly pulsating magma on volcanic ground; [classes/grounds.md](classes/grounds.md) |
| 2026-11-26 | Winter landscape: a calm blue-white snow ground (take `grounds-snow/base-e`) with its own art family: snow-laden spruces and darker firs, birches, golden larches in drifts; alpine snow-capped peaks; snow doodads; 8 winter decorations and 6 props; four winter sites in the map-object style. Snow drifts over every ground but the volcanic; battles on snow borrow the grass conifer clumps | User request (bead `border_marches-bzc.87`): a winter landscape with its own decorations and special buildings; [classes/grounds.md](classes/grounds.md) |
| 2026-11-26 | The desert: a new ground, calm golden dunes (studio take `grounds-sand/dunes-a`), ranked last so the older spill shapes stay; its own palm and cactus groves (set `desert-trees`) and golden sandstone mesas and spires (set `desert-peaks`), apart from the red badlands buttes; desert decorations and props (set `desert-decorations`: tumbleweed, scarab, ox skull, fennec, sand snake, buried statue head, broken column, giant ribcage...); four desert sites (set `desert-sites`: Pyramid, Sphinx, Sun Temple, Sunken Tomb) in the map-object style | User request (bead `border_marches-bzc.88`): a desert landscape with its own decorations and special buildings; [classes/grounds.md](classes/grounds.md) |
| 2026-11-26 | Spellbook school frames: each spell in the book sits on a parchment medallion in a 48 px ornate square frame of its school (Bloom vine with leaves, Accord riveted blue steel, Clock brass with cogs, Hush plum with silver moons, Storm red with lightning bolts), one PixelLab take per school; the gilded (mastery) frame is the same take with a gold fillet inside and a gold rim with an ink line outside, as recorded pixel edits. Shown at 2x around the 2x spell icon. This specialises the code-drawn icon frames for the spellbook only | User request (bead `border_marches-bzc.99`): the H3 spellbook, "the frame around each spell indicates that the hero has mastery"; [classes/icons.md](classes/icons.md#spellbook-frames-beads-border_marches-bzc99-bzc3222) |
| 2026-11-26 | Map towns are cute, chunky, dense clusters round one tall central landmark (keep, cathedral, tin hall or hide tent, thatched longhouse) with a short thick front wall and a big centred gate, in the style of the liked map objects (the roadside inn is the style image); no more thin wall rings round empty yards. Every 3x2 town, the level towns (Lost World and goblin cities 1-3, the neutral village) and the sawmill redrawn (set `chunky-towns`, take `map-objects/sawmill-c`). Ground shadows: one model for every standing piece, a contact ellipse that never shows in front of the foot plus a fainter cast ellipse to the north-east (away from the sun), drawn with a stepped soft edge before any sprite so a shadow never darkens a neighbour | User request (bead `border_marches-bzc.97`): towns "primitive and not cute", sawmill "mediocre", "the drop shadows on many things miss the mark completely"; [classes/towns.md](classes/towns.md#map-town-direction-bzc97) |
| 2026-11-26 | Town-screen buildings follow the chunky map towns: one fat, rounded toy building per 64 px tile, thick dark outline, one oversized signature feature, the faction's accepted chunky fort town as style image (its palette), filling the tile; hall and fort families drawn as one building growing (the bigger stage made with the smaller as reference). All 66 sprites redrawn (set `chunky-buildings`); ids, paths and the 64 x 64 canvas unchanged; backdrops kept | User request (bead `border_marches-bzc.98`): the castle buildings look "primitive and not cute"; [classes/towns.md](classes/towns.md#town-screen-buildings-bzc98) |
| 2026-11-27 | Mountain ranges are laid from as few, as large forms as fit: a fourth peak tier, the massif (two or three joined summits, about two cells wide), stands wholly on the range and is tried first; its lower slopes are its own ground's colours with no outline at the foot, so a range rises out of its plain as in Heroes II; smaller tiers fill what is left; the grass family's older tiers are toned toward the meadow green; the underlay is the ground in shade | User request (bead `border_marches-xaj.32`): ranges "less like a pile of individual rocks", blending "with their native terrain the way they do in Homam2"; [classes/mountains.md](classes/mountains.md) |
| 2026-11-27 | Richer grounds (orchestrator call, the user may overrule): every land ground is baked from 1-3 PixelLab pixen takes (high top-down, cropped, moved to the ground's own colour) into one tileable 12-cell texture; ground contrast rises to a luma spread of about 5-16% ("Ground is background", was "Ground is calm" under 3%); a two-scale colour drift in dithered palettes; borders between grounds cut by a baked ink-blot brush with a 1 px dark line and a dithered rim on the lower ground (replacing the Pulp Wars spill); trodden-earth patches under buildings. Units and sites still read first | User request (round 6): "The textures you drew for the existing biomes are nice but not as nice as the HoMaM 2 art ... generate on pixellab and use masks to transition between terrain types? ... experiment with it"; lab bead bzc.127, rollout bead `border_marches-bzc.138`, [classes/grounds.md](classes/grounds.md#rollout-bead-bzc138) |
| 2026-11-27 | Owner flags (studio call, the user may overrule): one chunky studio flag sprite (white cloth, brown pole, gold knob, black outline) recoloured per player in code onto a three-step ramp of the player colour, with a code-made one-pixel wave on the terrain-motion clock (still under reduced motion); planted by per-sprite anchors on a roof, turret or rock shoulder right of each town, mine and flagged dwelling, clear of the gate and the hero at it, drawn with its building in the row order. Towns still paint no flag of their own | User request (round 7): flags "a bit too small and too ugly ... generate a nice pixel sprite for it and programmatically change color ... placing it on the town in a way that isn't jarring"; bead `border_marches-bzc.146`, [classes/map-objects.md](classes/map-objects.md#owner-flags) |
| 2026-11-27 | Ground intensity knob: the adventure map's colour drift and ground texture contrast are scaled together by one constant, `GROUND_INTENSITY` in `src/render/map/ground-intensity.ts` (0 the review pack's calmer G2, half drift and contrast; 1 the full bzc.138 ground, G1), set to **0.5**, half way; applied at run time from the baked textures (no re-bake); borders and trodden patches unchanged. **To make the ground calmer or richer, change that constant** (or try `?groundIntensity=0.25` in the URL) | User (after the bzc.144 review pack): "I like the current look of terrain but it's maybe slightly too much ... something in the middle between the calmer and the current. I might change my mind later. keep this knob in mind"; bead `border_marches-bzc.164`, [classes/grounds.md](classes/grounds.md#ground-intensity-knob-bead-bzc164) |
| 2026-11-28 | Ships show their owner only by the owner flag at the masthead, sailing and moored; sails keep their own colour (pirates black), unowned boats fly no flag; the art's own pennant and the hero's pennant over a ship are gone | User request: "I love the waving flag indicating player. I don't love that boat's sails change color too. just have the flag."; bead `border_marches-bzc.192`, [classes/map-objects.md](classes/map-objects.md#owner-flags) |
| 2026-11-28 | The volcanic terrain redone (studio call, the user may overrule): dark cool-grey cinder rubble in warm soil with lava gathered in fissure fields and black dead fissures, a scorched dithered fringe on neighbouring grounds, mountains of its own in warm dark basalt with some glowing craters as focal points, and its own charred and ash-pale woods; a dark ground's contrast is judged in luma levels, not as a share of its mean | User (2026-11-28): "volcanic is weak ... The main thing is improving the basic volcanic terrain. Iterate on it", with the Heroes II tileset as inspiration; bead `border_marches-bzc.177`, [classes/grounds.md](classes/grounds.md#volcanic-ground-bead-bzc177) |
| 2026-11-29 | **Chocolate Country**: the Candy Kingdom's ground (terrain id `frosting`, unchanged in maps and rules) is chocolate soil with sprinkles instead of pale pink frosting; its mountains are chocolate ranges under cream and strawberry icing, its road a biscuit track, its scenery mint bushes, candy grass and sugar flowers; battles stand candy trees and small iced peaks; the town backdrop's floor matches. The pink look washed out: ground, mountains, trees and roofs were all pink at one brightness | User (2026-11-29): "Go with chocolate", picked from three looks (chocolate, mint meadow with layer-cake mesas, rock-candy crystals); bead `border_marches-bzc.193`, [classes/grounds.md](classes/grounds.md#chocolate-country-bead-bzc193) |
| 2026-11-29 | New wasteland and swamp grounds (studio call, the user may overrule and go back): the wasteland is a burn scar (charred stubble, pale ash drifts, singed straw; was flat dusty ash), the swamp a reed-mat bog (flattened olive reeds over dark wet gaps; was flat olive mud); both are one PixelLab take mapped to a ramp of flat colours like the volcanic, washed toward their mean in battle; 4 and 5 candidates were baked and shot in the game, every recipe and verdict kept in `art/bake/ground-candidates.json`, the old grounds as `wasteland-bzc138` and `swamp-bzc138` | User request (round 13): "I don't like the wasteland ground. This should evoke the aftermath of a fire or some natural disaster. I'm also not sure about the swamp ground ... iterate and pick the best one yourself"; bead `border_marches-bzc.199`, [classes/grounds.md](classes/grounds.md#wasteland-and-swamp-bead-bzc199) |
| 2026-11-30 | **Battle facing** (studio call, the user may overrule): every stack faces the way it is facing. At rest attackers (left) face right and defenders (right) face left, a Turned stack the way of its new side; a stack turns toward each hex it walks to (not when pushed or pulled), the stack it strikes, counters or shoots, and its spell's first target, and turns back to its side's facing when the action ends (Heroes III, so the two lines always read). Creature art faces right (south-east) and the battle draws a left-facing stack mirrored, pixel for pixel, feet kept on the hex; its light then comes from the bottom right, accepted for battles only (the map never mirrors). Every creature's battle sprite now faces right: the 40 that faced the viewer (a mirror cannot turn those) and the Squire were redrawn as three-quarter views turned to the right (set `battle-facing`, prompt layer `camera-turned-right`) in their own design, palette and canvas; their portraits are unchanged. New creature art must face right (south-east or east), never the viewer | User request (round 14): "The creature sprites during battle should face the direction the creature is facing - left or right. That means that the sprites can't be facing forward; they have to be asymmetrical. Most already are but review."; bead `border_marches-bzc.207`, supersedes the 2026-11-15 "never mirror" for battles and xaj.11 |
| 2026-12-01 | **Battle scenes** (studio call, the user may overrule): the battlefield gets a Heroes II landscape: a top band (the stage's head room grows to 96 px; the zoom is unchanged) with code-drawn sky bands, clouds and two rows of far horizon pieces rising out of a ragged meadow line just above row 0; each side's hero (its class's mounted map sprite at 1:1, the defender mirrored) up in the band at its top corner just outside the field, with a banner in its player's colour flying over the field's corner above row 0; each terrain's own obstacle set on the engine's obstacle hexes; flat decals and trodden patches on the field and upright scenery only off it. Data-driven per terrain (`BATTLE_SCENERY`); the grassland first, the other terrains, town and naval variants and hero battle sprites as follow-ups | User request (round 16): "the landscape and the hero standing on the side leading from the back and some occasional randomly placed obstacles ... fitted to the type of terrain ... different for castles and naval battles. Make it happen"; bead `border_marches-bzc.224`, [classes/battle-scenes.md](classes/battle-scenes.md), [BATTLE_SCENE.md](../design/BATTLE_SCENE.md) |
| 2026-12-02 | **Facing review** (studio call): three bzc.207 takes came out turned left although their recipes asked for the right (Caveman, Orc Brute, Seedling); their game files are now mirrored by a recorded `flipX` step in the `battle-facing` outputs (the Caveman's portrait flipped before its crop) and their feet re-measured. Every creature and hero class sprite has an entry in `art/review/unit-facing.json` (the facing seen on `node art/review/unit-facing.mjs sheet`, with the pixel hash of the file seen); `tests/assets/unit-facing.test.ts` fails on a new or changed sprite until it is looked at and recorded, and re-measures every unit's feet. A sprite that faces left is fixed at its source, never recorded as left | User (round 17): "caveman, seedling and orc brute sprites are facing the wrong way"; bead `border_marches-bzc.232` |
| 2026-12-02 | **Icons at 64 px** (studio call, the user may overrule): artifact, spell and skill icons are redrawn at 64 x 64 as little illustrated things in the map-pickup and creature style (black outline, one shadow tone and a highlight, lit from the bottom left; artifacts as objects, spells as their visible effect with a hint of the school colour, skills as a little scene or tool, school skills as a spellbook in the school colour with its element), the accepted pickup chest as style image; shown 1:1 in 64 px boxes and at exactly half in 32 px boxes (one device pixel per art pixel on a 2x screen), frames still code; 9 samples wired, the rest batched by family | User request (round 17): "the artifacts, spells and skills icons are ugly. they'd be ok but in a different game. Here they are too low resolution and not as nice as creatures or landscape"; bead `border_marches-bzc.233`, [classes/icons.md](classes/icons.md#icons-at-64-px-bead-border_marches-bzc233) |
| 2026-12-26 | **Town screens are painted** (studio call, the user may overrule): a town's panorama is one painterly picture, a deliberate exception to the bold, flat, chunky style: many tones, fine pixel clusters, low golden light from the left, no thick outlines; every building stands on a bare plot painted for it, joined by roads to a square. The land is repainted from a layout sketch drawn from data, all buildings together on one sheet at their final size, so land and buildings share light, palette and pixel size. The Realm first; the other factions follow | User (2026-12-26): "The main panorama is ugly as heck"; bead `border_marches-bzc.274`, [classes/towns.md](classes/towns.md#painted-panoramas-bzc274) |
| 2026-12-28 | **Hero portraits are painted** (studio call, the user may overrule): every named hero has a large portrait, 160 x 192, with a background of their own world: a deliberate exception to the bold, flat, chunky style, like the painted towns: many tones, fine pixel clusters, no thick outlines, warm light from the upper left, a real person's face with a mood instead of a chibi one. Small slots get a 96 x 96 crop of the same picture, never a scaled one | User (2026-12-28): "I want nice hero portraits. Bigger, higher res. Like in H2"; bead `border_marches-bzc.295`, [classes/portraits.md](classes/portraits.md) |
| 2026-12-30 | **One pixel size per screen** (studio call, the user may overrule): every picture stands at its own size or exactly twice it, or at a whole fraction smoothed; the browser gate fails on anything else. The spell frames are redrawn at 96 x 96 (were 48 at twice their size round 64 px pictures), the school emblems at 64 and 16, the four resources at 16; the wheel of magic no longer zooms its pictures with the window | User (2026-12-30): "watch out for images in inconsistent resolution across screens; i think the magic wheel is guilty of this"; bead `border_marches-bzc.322.2`, [One pixel size](#one-pixel-size) |
| 2026-12-30 | **Screens are painted objects** (studio call, the user may overrule): a screen is one painted thing standing in a place (the hero screen: an oak travelling cabinet in a room of the faction) instead of a window of panels; painterly like the portraits and town panoramas, lit warm from the upper left; one picture pixel is one CSS pixel on the whole stage, which is scaled whole; text, figures and states are drawn by code | User (2026-12-30): the hero screen should look "more like a bespoke painted thing than a webpage populated with reusable components"; bead `border_marches-bzc.322.1`, [classes/ui.md](classes/ui.md) |
| 2026-12-30 | **The title is a painted land, New game a war table** (studio call, the user may overrule): the choices are boards on a signpost before an evening land with a piece of every faction; a new game is set up with things on a table (shields, faction paintings, parchment maps drawn from the real cells, a scroll, chess pieces) instead of rows of buttons; the computer sign on rivals is an empty crown | User (2026-12-30): "simple and visual leaning away from a collection of buttons and drop downs"; bead `border_marches-bzc.322.5`, [classes/ui.md](classes/ui.md#the-title) |
| 2026-12-31 | **The tavern is a room, recruiting a yard** (studio call, the user may overrule): heroes for hire sit in two booths by a fire and the innkeeper talks; creatures stand before their dwellings on the town's own ground, a drum calls them all, and a dwelling on the map is one lot of the same yard | User (2026-12-30): "more like a bespoke painted thing than a webpage populated with reusable components"; bead `border_marches-bzc.322.4`, [classes/ui.md](classes/ui.md#the-tavern) |
