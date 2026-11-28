# Sea reefs asset contract

Status: adopted (bead `border_marches-bzc.176`; studio call, the user may
overrule). The rocks of the adventure map's strait reefs
(docs/design/NAVAL.md 8.2). Shared direction:
[ART_DIRECTION.md](../ART_DIRECTION.md).

A reef reads as rocks standing **in** the water: water runs round and between
them, nothing has a sand shore, and the rocks are pale blue-grey, far lighter
than the black wasteland peaks.

## Inventory

Studio set `reef-rocks`, registered in `src/assets/reefs.ts`, files
`public/assets/reefs/<kind>-<n>.png`, each cropped to its opaque box.

| Kind | Count | Size (cropped) | Recipe |
| --- | --- | --- | --- |
| cluster (one reef cell) | 13 | 49-60 x 36-51 | `cluster-a`, 64 x 64 |
| stub (small rocks between) | 6 | 26-28 x 13-19 | `stub-a`, 32 x 32 |
| stack (sea stack, arch, crag) | 3 | 60-72 x 49-70 | `stack-a`, 96 x 96 |

## How it draws (`src/render/map/reefs.ts`)

- Render only: the map keeps its reefs as wasteland mountain (or forest)
  cells. `reefCells` reads them off the map's shape; `reefView` makes the
  terrain plan see shallow water there.
- Every reef cell holds a cluster or a stack, about one in six only two
  stubs; columns are staggered and no cluster repeats within two cells.
- Water in code (2 px blocks, open water only): one ragged submerged bank
  along the whole reef with dim specks of coral, weed and stone, then a
  broken ripple ring and a foam band at each waterline.
- The minimap shows a reef as a checker of pale rock and water; the hover
  text is "Reef".

## Recipe

`generate-image-v2` at display size, the Pearl Bed
(`sea-objects/pearl-bed-a#0`) as style image for its chunky rocks, outline
and pixel size only. Layers: style, light-south-west, `class-reef`, subject.
The rocks carry no water and no foam.

## Lessons

- One 64 x 64 call returns 16 clusters, one 32 x 32 call 64 stubs: name the
  shapes and the small extras (weed, coral, starfish, barnacles) in the
  subject.
- Rejected: stacked stones (a man-made cairn), smooth balls (marbles), a
  slanted slab with hanging weed (floats in the air), two capped pillars
  (pipes).
- Rocks and foam alone left a straight strait looking like a stamped row with
  gaps; the shared bank under the water makes it one barrier, and the column
  stagger breaks the rows.
