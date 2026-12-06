# Siege battles

Bead bzc.255 (part 1: rules and AI). Part 2 (bead bzc.256) draws them; this
document is also its contract (section 10). The rules summary lives in
RULES_V2 5.5; this file has the detail.

The user's request: castle battles have a castle wall, an optional moat
and a gate; the attacker breaks them with a catapult to cross; ranged
attacks from outside the walls are penalised; free ranged units can sit
on the towers with the right upgrade.

Code: `src/core/battle/siege.ts` (field, predicates, targets),
`src/core/battle/siege-round.ts` (the catapult's throw and the towers'
shots), `src/core/battle/engine.ts` (movement, the `aimCatapult` action),
`src/core/battle/resolve.ts` (blocking, the moat's Defense, the halved
shots), `src/core/game/battle.ts` (`BattleSetup.siege`), `src/core/ai`
(the battle AI and the adventure AI's estimate). Tests:
`tests/core/battle/siege.test.ts`, `tests/core/game/battle-town.test.ts`.

## 1. Words

- **Piece**: one of the four wall sections (`wall-0` to `wall-3`) or the
  gate (`gate`). A piece has HP; at 0 it is **down** and its hexes are
  **rubble**.
- **Inside** the walls: the wall column and every column east of it.
  **Outside**: every column west of it.
- **Flier**: a creature whose walk is a teleport (an ability with
  `teleportWalk`: Mist, the Gyrocopters' Rotors, Swing Across).

## 2. When a battle is a siege

- A battle at a town (its garrison, or a hero standing in it) with fort
  level 1 or more is a siege. Fort level 0 is an open field.
- The Warlord's Hold fights behind fort-1 walls (its old +2 Defense was "a
  Palisade's"); it has no towers (no dwellings, no building tree).
- **No double dipping**: the walls replace the old flat fort bonus
  (+2/+4/+6 Defense). Every game battle now has `defenseBonus` 0; the
  engine field stays for hand-built setups.
- A sea layout (deck, open water, pier) is never a siege; a beach landing
  at a walled town is one (it is fought on the land field).
- Every battle starts with whole walls: the garrison's siege that follows
  a defending hero's lost one (RULES_V2 5.5) does not inherit its breaches.
- Game seam: `BattleSetup.siege = { fortLevel, towerHarm }`
  (`townSiege(town)`, `siegeLevel(town)`, `towerHarm(town)`); the engine
  setup carries `siege: { fortLevel, towerHarm? }` (resolver.ts).

| Fort level | Walls and gate HP | Moat | Towers                             |
| ---------: | ----------------: | ---- | ---------------------------------- |
|          1 |                 2 | no   | none                               |
|          2 |                 3 | yes  | none                               |
|          3 |                 3 | yes  | two, Harm 20 + 10 x dwellings each |

## 3. The field

The ordinary 15 x 11 field (hex.ts: odd-r offset, odd rows shifted right).
The wall stands on **column 11**, so the defender has columns 12-14 inside
(its deployment column 14 and Vanguard's columns 13 and 12 are all
inside). Any walk from column 10 to column 12 must enter column 11, so the
wall line closes the field completely.

| Piece    | Rows (column 11) |
| -------- | ---------------- |
| `wall-0` | 0, 1, 2          |
| `wall-1` | 3, 4             |
| `gate`   | 5                |
| `wall-2` | 6, 7             |
| `wall-3` | 8, 9, 10         |

- **Moat** (fort 2+): column 10, every row but 5. The hex (10, 5) in front
  of the gate is the **causeway**: dry, so the gate can be approached and
  attacked from it without the moat's cost.
- **Towers** (fort 3): `tower-top` on (11, 0), standing on `wall-0`, and
  `tower-bottom` on (11, 10), standing on `wall-3`.
- Seeded obstacles never fall on columns 10 and 11 (they are dropped, the
  rest stay where the seed put them); a stack placed on a wall hex is an
  error.

```text
col:      9   10   11   12  13  14
row 0     .   ~    T0   .   .   D
row 1     .   ~    W0   .   .   .
row 2     .   ~    W0   .   .   D
row 3     .   ~    W1   .   .   .
row 4     .   ~    W1   .   .   .
row 5     .   =    G    .   .   D      = causeway, G gate
row 6     .   ~    W2   .   .   .
row 7     .   ~    W2   .   .   .
row 8     .   ~    W3   .   .   D
row 9     .   ~    W3   .   .   .
row 10    .   ~    T3   .   .   D      T0/T3: the towers on wall-0/wall-3
```

## 4. Walls, gate, rubble and moat

- A standing section blocks every stack: nobody walks through it or stands
  on it.
- The standing gate blocks attackers (stacks fighting for the attacker;
  a Turned stack follows its current side). Defenders walk through it and
  may stand on it.
- A piece at 0 HP is rubble: open to every stack, attackers included.
- Everything that asks "may a stack be here" reads the walls: walks
  (`blockedCells`), pushes, pulls, teleports, summons, get-ups, spell
  targets (`isBlockingHex`, `isFreeHex`). Where no side is named (a
  summon, a spell's free hex) the gate counts as shut.
- **Moat**: entering a moat hex ends the walk (it may still be entered as
  the walk's last hex, and a walk may start in it). A stack standing in it
  has **-3 Defense** (modifier source `moat`). This holds for both sides:
  defenders are spared only while they stay inside.
- **Fliers** cross walls and moat: the moat neither stops nor weakens
  them. They still cannot stand on a standing wall or (if attackers) on
  the standing gate.

## 5. The catapult

- The attacker always has a catapult. It is not a stack and cannot be
  harmed in part 1.
- At the start of every round (round 1 included), right after the
  `roundStart` event and before the round's scheduled events, it throws
  once at one standing piece: a **hit** takes 1 HP. Nothing standing: no
  throw.
- The hit chance is **75%**, rolled from the battle seed and the round:
  `deriveSeed(seed, "siege-catapult", round) % 100 < 75`. Deterministic: a
  rehearsal, a replay and the AI's look-ahead see the same throw.
- **Target**: the attacker's aim (`SiegeState.aim`) while that piece
  stands; otherwise the automatic choice (`autoCatapultTarget`): the gate
  while it stands, then the standing section nearest the attacker's
  strongest melee walker (not a shooter, not a flier; by fight value),
  else nearest its strongest stack; ties to the earlier piece.
- **Aiming** is the engine's pending choice: the action
  `{ type: "aimCatapult", stackId, target }` on any attacking stack's
  turn. It is free (the turn goes on, like a hero act) and may be changed
  any time; `target: null` returns to the automatic choice. Legal only in
  a siege, for the attacker, at a standing piece. An aim at a piece that
  falls goes back to null. The battle AI never aims (its rule is the
  automatic one); a human aims with the battle screen's Catapult button
  (section 13).

## 6. The towers

- Fort level 3: two towers, each a free shooter that fires once at every
  round start, after the catapult's throw.
- A shot is **Harm** (it ignores Attack and Defense, like the deck gun)
  of 20 + 10 x the dwellings built in the town (the old single tower's
  number, now per tower).
- Target (`towerTarget`): the attacking stack whose loss is worth the
  most: min(Harm, its HP) x its fight value per HP; ties to the stronger
  stack, then field order. The second tower picks again after the first
  shot.
- A tower is **knocked out** when its section falls; it does not come
  back. The towers stop when the defenders hold no living stack.

## 7. Shots over the walls

- A shot (Strike kind `shot`) from a hex **outside** the walls at a stack
  **inside** them does half damage: a x50% damage multiplier, source
  `siege-walls`, label "Over the walls". It holds whether or not the
  walls between are still standing.
- Shooting out, or inside to inside, costs nothing. The rule reads where
  the shooter and target stand, so in practice it is the attacker's
  penalty; a defender who walks out and shoots back in pays it too.
- Melee, retaliations, area Strikes of kind `special` and Harm are not
  affected.

## 8. Battle AI

- **Distances** (the threat map's walking table): standing sections
  block, the **gate counts as open for both sides**. Defenders do walk
  through it; attackers plan through it because the catapult throws at it
  first. So attacking walkers gather before the gate and pour in when it
  falls, and defenders fear what stands at the gate.
- **Hold inside**: a defending stack not behind the wall line (outside,
  in the gate or on rubble) costs `siegeHold` = 0.15 of its value; a sally
  still happens when the strike is worth it.
- **Moat**: a stack standing in the moat (not a flier) costs `siegeMoat` =
  0.05 of its value, besides its real -3 Defense.
- Shots over the walls are halved in the Strike rates the AI reads, so
  attacking shooters still shoot when it pays.
- The catapult's target is the automatic one (section 5).

In short scripted battles (siege.test.ts and a six-seed check while
building it) attacker AIs broke the gate in 2-4 rounds, came in through
it and won fights they win in the open; fort 3 with towers turned some
of them into defender wins.

## 9. Auto-resolve and the adventure AI

- Auto-resolve (the game's resolver, quick and instant battles) plays the
  siege on the engine: walls, moat, towers and catapult all apply.
- The adventure AI's fast estimate multiplies the defenders' strength by
  `SIEGE_STRENGTH` = 1 / 1.05 / 1.1 / 1.55 for fort level 0 / 1 / 2 / 3
  (core/ai/strength.ts), measured by balance round 7 ([BALANCE.md](BALANCE.md)
  20.5: the attacker's army that wins as often against the walls as an even
  one does in the open, middle game, heroes on both sides). It was 1 / 1.2 /
  1.35 / 1.5, set by hand; close calls are simulated anyway, walls
  included. The fight families and the estimate cache key on the
  fort level.

## 10. For the renderer (part 2)

The battle state carries everything in `BattleState.siege` (absent on an
open field), plain JSON:

```ts
interface SiegeState {
  fortLevel: number; // 1..3
  wallCol: number; // 11
  pieces: {
    id: "wall-0" | "wall-1" | "gate" | "wall-2" | "wall-3";
    kind: "wall" | "gate";
    hexes: Hex[]; // on column 11, top to bottom
    hp: number; // 0: down, draw rubble
    maxHp: number;
  }[];
  moat: Hex[]; // column 10 but row 5; empty below fort 2
  towers: {
    id: "tower-top" | "tower-bottom";
    hex: Hex; // (11, 0), (11, 10)
    piece: SiegePieceId; // standing while this piece has HP
    harm: number;
  }[];
  aim: SiegePieceId | null; // the catapult's aim, null: automatic
}
```

Helpers: `isStanding(piece)`, `towerStanding(siege, tower)`,
`standingTowers(siege)`, `catapultTarget(state)` (the next throw's target
and whether it is aimed), `pieceAt`, `isMoat`, `insideWalls`,
`siegeBreached`. The catapult has no hex: it stands off the field on the
attacker's side.

Events (in `BattleEvent`), at a round start after `roundStart`:

| Event         | Fields                                       | Notes                                                                 |
| ------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| `catapult`    | `target`, `aimed`, `hit`, `hpAfter`          | Rule `siege:catapult`. Every throw, hit or miss.                      |
| `wallDown`    | `piece`, `hexes`, `towers` (ids knocked out) | Caused by the throw that took the last HP.                            |
| `towerShot`   | `tower`, `hex`, `targetId`, `harm`           | Rule `siege:tower`; the `harm` event it causes follows (its `cause`). |
| `catapultAim` | `target`                                     | On the `aimCatapult` action.                                          |

Damage breakdowns name the new modifiers: Defense `moat` (-3, "In the
moat") and the multiplier `siege-walls` (50, "Over the walls"). The battle
screen draws all of this since part 2 (section 13).

## 11. Saves

The siege lives only in the battle state and the battle setup, which are
rebuilt from the game state when a battle starts; a save holds the game
state with at most a pending battle (who fights whom), so no save version
changes.

## 12. Decisions made here (open in the bead)

- Wall on column 11 (three columns inside), sections of 3/2/1/2/3 rows,
  the gate on row 5; the causeway before the gate.
- The Hold is a fort-1 siege; fort level 3 towers stand on the outer
  sections' outer ends.
- The moat applies to both sides and spares fliers entirely.
- The over-the-walls penalty reads positions only, walls standing or not.
- The catapult's roll is seeded by battle seed and round; the aim is a
  standing order (a free action), not a mid-round-start pause, so nothing
  waits on a human; part 2 gave the screen its control (section 13).
- Tower shots are Harm per tower at the old tower's number; each picks
  the most valuable HP it can take.
- Round-start order: catapult, towers, then scheduled events (deck guns,
  clocks).

## 13. Part 2 as built: the siege drawn (bead `border_marches-bzc.256`)

Renderer `src/render/battle/siege.ts` (layout pure and tested in
`tests/render/battle/siege-view.test.ts`), screen words and aim
`src/ui/battle/siege-ui.ts` (`tests/ui/battle/siege-ui.test.ts`), beats in
`src/ui/battle/animate.ts`. No new art: every piece is the town's own
battle art (set `battle-towns`, BATTLE_SCENE.md 5c); no PixelLab calls.

- **The wall on its hexes.** Column 11 carries one piece of town art per
  hex, back to front (its feet `SIEGE_FOOT` = 20 px below the hex centre;
  sorted 14 px below, so a stack on the same row stands in front): the
  gate on row 5, a tower on (11, 0) and (11, 10) at fort 3, wall sections
  between, never the same look twice running (seeded by the battle seed).
  Fort 1 uses the town's camp stage (a palisade), fort 2-3 its fort
  (stone); the Hold is the Horde's fort. A setup without a town gets plain
  procedural stonework. The old outside-the-grid wall of town battles
  (BATTLE_SCENE.md 5c) is gone: a fort-0 town shows only its buildings
  and landmark, a siege only the wall on the field.
- **Damage by HP.** Whole; damaged (any hit: two bites out of the top
  and cracks); badly damaged (1 HP left of 3: four bites, more cracks).
  Hits shake the piece for 220 ms with a white flash. A fallen piece sinks
  over 420 ms into rubble: its stump and 44 of its own stones in a heap
  30 px high, drawn flat on the ground under stacks.
- **Moat and causeway.** Water inset in each moat hex (bank, ripples, the
  hex outline redrawn on top) so the grid reads; the causeway (10, 5) a dry
  stone bridge.
- **Towers.** A procedural 2x-pixel archer in the defender's colour on
  each standing tower; at a `towerShot` it draws for 360 ms and an arrow
  flies from its bow to the target, labelled "Tower", then the Harm.
- **Catapult.** Off the field at x = `FIELD_X` - 42, level with row 8
  plus 18 px (below the attacker's hero, in the 82 px strip every
  landscape window shows): frame, wheels, arm resting at 0.8 pi, thrown to
  -0.36 pi. A `catapult` beat (380 ms) swings the arm, the stone flies a
  high arc (lift at least 110 px) to the piece's middle hex; a hit
  shakes the piece with rock splinters and dust and labels "Hit! Gate 2/3";
  a miss lands short of the wall (a splash ring in the moat, else dust),
  "Miss". `wallDown` (360 ms) crumbles the piece with dust on every hex:
  "The gate falls!", "Breach!", "Tower down".
- **Units behind the wall.** A stack hidden by a piece drawn in front of
  it gets a 40% silhouette in its side's colour over the wall, and the
  hex marks of wall hexes are drawn again over the pieces, so targets and
  highlights on the wall line still read as hexes.
- **Hover cards.** A piece: its HP, whom it blocks (the gate lets
  defenders through), the catapult's odds, "The next throw goes here", its
  tower's Harm. Rubble, moat (with the -3 Defense) and causeway have their
  lines. An attacking shooter outside the walls carries "Over the walls:
  half damage" on its card and in the shot preview (from the breakdown's
  `siege-walls` multiplier).
- **Aiming (human).** Bar button Catapult (group Siege, key T, badge the
  aim or "auto") on an attacking stack's turn. Aim mode outlines every
  standing piece (teal, yellow under the pointer, a reticle on the next
  target, orange when aimed) and lists the choices in the panel: click a
  piece, or Up/Down and Enter, 1-5 for a piece, 0 for automatic; Esc, T
  or right-click leaves. It sends the free `aimCatapult` action (undo
  takes it back like any action).
- **Log.** "The catapult hits the gate: 2 HP left", "The catapult misses
  the upper wall (aimed)", "Bottom wall falls: a breach in the walls, and
  its tower with it", "The gate falls: the way in is open", "The top
  tower shoots 12 Longbowmen: 50 Harm", "The catapult is aimed at the
  gate".
- **Sounds.** Existing cues: `battle.shot.rock` and `battle.impact.heavy`
  (a hit) or `battle.land` (a miss); `battle.impact.heavy` at a fall;
  `battle.shot.arrow` for a tower.
- **Debug.** `?view=battle&town=<family>&fort=<1-3>` is a siege
  (`debugSiege`; tower Harm 20 + 10 x `towers=N`, default 3 = 50);
  `walls=gate:0,wall-1:1` sets pieces' HP. Effect strip
  `strip=siege-round` plays a round start (catapult and towers); `pad=N`
  draws N px beside the stage so the catapult shows.
