# Battle effects asset contract

Status: draft (bead bzc.208, round 14). Builds on the animation pass of
bead bzc.26 (`docs/design/UI_REVIEW.md`, "Animation pass").

The user asked that attacks and effects have proper animations: "for
throwing things, shooting, buffing, debuffing, you can draw something
appropriate". PixelLab cannot animate, so every battle effect is drawn in
code: tiny pixel masks (`src/render/fx/pixels.ts`) and closed-form motions
(`src/render/fx/field.ts`), placed by recipes in `src/render/fx/`. No
raster sprite was generated for this class (see Recipe).

## Inventory

Where it lives:

| Piece | File |
| --- | --- |
| Pixel masks and palettes | `src/render/fx/pixels.ts` |
| The effect field (particles, rings, stars, bolts, beams, missiles, slashes, claw rakes, lit hexes) | `src/render/fx/field.ts` |
| Spell looks per school and element | `src/render/fx/spell-fx.ts`, `src/render/fx/emit.ts` |
| Projectiles, muzzles and splashes | `src/render/fx/shots.ts` |
| Blows, areas, buffs and debuffs, heals, traits, abilities | `src/render/fx/strikes.ts` |
| Who plays what, when | `src/ui/battle/animate.ts` (beats from `schedule.ts`) |

A test (`tests/render/fx/battle-fx.test.ts`) keeps every shooter, every
creature, every area attack, every activated ability and every battle
spell mapped below.

### Projectiles (every creature with shots)

| Shooter | Projectile | Flight | Leaves the muzzle | Lands |
| --- | --- | --- | --- | --- |
| Longbowman | arrow: dark-edged shaft, white head, pale fletching | shallow arc, 240 ms | - | white star, splinters |
| Peppermint Archer | peppermint arrow: red-and-white striped shaft, mint fletching | shallow arc, 240 ms | - | candy star, peppermint chips |
| Spitter | gob of green venom | arc, 260 ms | - | green ring, drops |
| Shaman | drum-magic orb, flickering | low arc, 260 ms | violet ring | ring and sparks |
| Banshee | wailing wisp, weaving | flat weave, 280 ms | hush ring | three ripples (and the Wail area) |
| Bomb Chucker | lit bomb, fuse spark flickering, smoke trail | high lob, 320 ms | fuse sparks | fire blast, embers, smoke (Splash Bomb area) |
| Rivet Gunner | red-hot rivet streak | flat and fast, 180 ms | flash and smoke | sparks |
| Mortar | shell with a burning fuse, smoke trail | very high lob, 360 ms | big flash, smoke | big blast (Shellburst area) |
| Ironclad | cannonball, smoke trail | low arc, 220 ms | big flash, smoke | crash: dust and debris |
| Newsie | folded newspaper, tumbling | arc, 280 ms | - | paper scraps fluttering |
| Crooner | sung note, weaving | low weave, 300 ms | pink ring | notes rising |
| Rigger | spanner, end over end | arc, 260 ms | - | clang star, the spanner bounces off |
| Gumshoe | bullet streak | straight, 150 ms | muzzle flash, smoke | sparks |
| anything else that shoots | rock | arc, 260 ms | - | dust chips |

The shot leaves from the side of the shooter that faces its target, and
the shooter kicks back 3 px. The shot's beat lasts its flight.

### Melee blows (every creature)

| Style | Looks like | Creatures |
| --- | --- | --- |
| slash | a white-blue crescent swept across the body (heavy: two) | goblin, skeleton, orc warboss, squire, longbowman, dragonslayer, late king, peppermint archer, gyrocopter, groundskeeper, sexton, drowned sailor, corsair |
| thrust | a long streak through the body and a point burst | triceratops, man-at-arms, knight, lamplighter, rime walrus |
| bash | a shock ring, a star and dust from the feet | caveman, shaman, bomb chucker, orc brute, troll, ogre, friar, gravecaller, boomshaman, gingerbread man, taffy wrangler, sugarplum, tinker, rivet gunner, mortar, steam tank, ironclad, bellhop, whipping boy, newsie, notary, crooner, winder, rigger, gumshoe, deep-sea diver, fire-eater, tin titan, prize pumpkin, beanstalk giant, kraken |
| claw | three (heavy: four) claw rakes | raptor, ghoul, banshee, gummy bear, gremlin, lagoon lurker, jellyfish, siren |
| bite | two jaw crescents closing | spitter, t-rex, wolf rider, vampire, rock candy dragon, bog leech, loan shark, giant crab, hammerhead, sea serpent |

Every blow keeps the impact star and the red hit flash of bzc.26. The
striker lunges and the blow lands at the peak of the lunge (the step back
plays during the hit); the damage numbers follow 110 ms later so the blow
reads first. A retaliation is the same blow back, under "Counter".

### Areas

Every hex of the area lights up (outline and a light fill, 360-420 ms) and
the style's motion crosses it.

| Area attack | Style | Centre |
| --- | --- | --- |
| Splash Bomb, Bomb, Shellburst, Lob | blast on each hex, smoke | target |
| Wail | ripples from the target | target |
| Cleave, Many Arms | a blade sweep round the attacker, along the ground | attacker |
| Stomp | ground shock rings, dust on each hex | attacker |
| Giant Stomp | ground shock rings | target |
| Fire Breath | a cone of flames from the mouth through the area | target and the hex behind |
| Crystal Breath | a cone of crystal shards | target and the hex behind |
| area spells (bursts) | the school's burst plus the lit hexes, in the spell's colours | the chosen hex |

### Conditions, heals and traits

| Moment | Effect |
| --- | --- |
| a buff lands (boon) | gold chevrons and sparks rise from the feet, an outward ring, a gold glow over the sprite; the condition's badge drops in |
| a debuff lands (bane) | violet chevrons and motes sink onto the head, an inward ring, a violet glow; the badge drops in |
| a condition topped up (merged) | the same rise or sink, no text |
| Heartened, Lucky, Frozen, Asleep | their own hearts, clovers, frost shards or Zs as well (bzc.26) |
| heal, regeneration | green crosses rising, a green ring and glow |
| Shield Wall (Realm) | the shield flashes over the struck stack, steel links to the wall's stacks |
| Gang Up (Horde) | sparks fly from every goblin next to the target into it, a star |
| Sticky (Candy) | pink taffy goo drips round the feet as Stuck lands |
| Stoke (Deepforge) | steam puffs blow off the stack as Steam lands or grows |
| Rise Again (Restless) | the shade swirl and the stack growing back up (bzc.26) |
| Running Start (Lost World) | dust puffs kicked back at every hex of a native's charge, and "Running Start +N" floated over it on the run's first blow (bzc.217) |
| Spear Toss (Caveman) | at the battle start, three flint-tipped spears on a shallow arc, one after another, landing as a dust star and ring; "Spear Toss" over the Cavemen (bzc.217) |
| Blinding Spit (Spitter) | the green gob, then three green rings closing in and green motes before the struck stack's eyes as Jinxed lands (bzc.217) |
| Pounce (Raptor) | the claw rake twice, both blows heavy; "Pounce" on the second (bzc.217) |
| Gore (Triceratops) | the thrust, then the push slide with dust; "Gore" over the stack tossed (bzc.217) |
| Roar (T-Rex) | three crest-orange arcs of sound out of its jaws and an orange ring round its feet at its attack (bzc.217) |
| War Paint (Shaman) | the Bloom touch, then three crest-orange streaks rising on the painted stack (bzc.217) |
| death | the hit flash, the collapse and fade, dust, bones on remains (bzc.26) |

### Casts and abilities

Spells keep the bzc.26 registry (`SPELL_FX`: one delivery shape per spell,
the school's palette and motifs, Storm by element). A creature caster now
also glows in its school's colour while it casts; the hero casts from its
corner.

Activated abilities (`ABILITY_FX`):

| Ability | Look |
| --- | --- |
| Hurl (Ogres) | heave: wind streaks toward the stack thrown, a star |
| Sugar Rush (Sugarplums) | peppermints flying to the targets, sparkles |
| Reel In (Taffy Wranglers) | a taffy rope to the target |
| Mesmerise (Vampires) | a violet beam and rings closing on the target |
| Attend (Friars) | gold motes settling on the friend |
| Patch Up (Tinkers) | gears and sparks off the machine |
| Siren Song | notes weaving to the target |
| Stamp (Notaries) | a seal slammed down |
| Cold Front (Rime Walruses) | a frost ring and shards round the walruses |
| Wind Up (Winders) | a clock face and hand on the target |
| Extra! (Newsies) | shout rings and paper |
| Takes the Blame (Whipping Boys) | a chain to the friend |
| Advance (Loan Sharks) | gold motes |
| Tend (Groundskeepers) | leaves settling |
| Tow (Riggers) | a steel rope |
| Carry (Bellhops) | beams between the two stacks |
| Breath (Fire-Eaters) | a cone of flames toward the hex |

Every actor gathers itself with a ring at its feet and a glow first.

## Geometry

Effects are drawn on the battle stage in master pixels, at whole pixels,
above the units. Motifs four or more pixels across draw at 2x (so they read
beside 64-96 px unit sprites), specks at 1x; every mask has a one-pixel
near-black outline (`#140e08`) so it reads on any ground. A lit area hex
has the field's own hex radius less 4 px.

## Readability

- Snappy: every beat stays under 400 ms at speed 1; the speed setting
  divides every effect's clock; "instant" and quick battles draw nothing.
- Reduced motion: no particles, glows, kicks or lunges; beats with news
  hold briefly (bzc.26).
- Never hiding the board for long: lit hexes and glows are translucent and
  gone within half a second; numbers follow the blow.
- Light and dark grounds: outlines and the light-mid-dark palette ramps;
  checked on grass, steppe, wasteland and the dark Restless ground.

## Recipe

No PixelLab spend for this class (0 calls, $0.00 of the $1.00 budget). The
projectiles and icons are 4-8 px masks: at that size a generated raster
must be redrawn pixel by pixel anyway (the brief's rule for tiny sizes),
and code-drawn effects take any palette, orientation and speed without new
takes. If a later pass wants painted impacts (bigger explosions, a dragon's
breath), generate them at their own size, review per the pipeline, and
keep these as the reduced fallback.

## Acceptance

- `tests/render/fx/battle-fx.test.ts`: every shooter has its own
  projectile (no fallback), every projectile a look, a sound and a flight
  under 400 ms; every creature a blow; every strike or shot area ability
  an area look; every activated ability act a look; every battle spell an
  effect; buffs rise and debuffs sink; playback draws the shooter's
  projectile, the area's hexes and the striker's blow, and nothing under
  reduced motion.
- Frame strips (`node tests/ui/fx-check.mjs <url> <out> "208-*"`, muted
  headless Chrome, deterministic manual clock): one per effect, plus 3x
  close-ups of every projectile in flight and every blow as it lands.
