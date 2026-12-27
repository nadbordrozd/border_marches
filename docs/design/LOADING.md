# The first load of a game

How the map's art gets to the player (bead border_marches-bzc.284), and how
to measure it.

## What it cost, and why

Measured with `tests/ui/load-check.mjs` on production builds: headless
Chrome, empty cache, HTTP/2 as GitHub Pages serves it, a new Medium game
(seed 7), 4 Mbit/s and 100 ms.

|                                      | Before | After  |
| ------------------------------------ | ------ | ------ |
| Requests after the click             | 1,489  | 25     |
| Bytes, menu and map together         | 9.7 MB | 4.3 MB |
| Click to map, clicking at once       | 25.3 s | 9.1 s  |
| Click to map, after 10 s on the menu | 23.0 s | 2.8 s  |
| Click to map, connection not limited | 7.0 s  | 2.7 s  |

- **Bandwidth was most of it**: 9.1 MB at 4 Mbit/s is 18 s of the 22 s the
  files took. Adding 100 ms to every request changed the total by about a
  second, since HTTP/2 sends a hundred at a time.
- **The number of requests was the rest**: 1,489 files take 4 to 6 s with
  no limit on the connection at all. (A browser's resource timing keeps only
  250 entries, so a count read from there stops at about 216.)
- **The menu's posters** built seven maps on the page's own thread for the
  first seconds, up to a second each: a click waited for them, and they went
  on while the game loaded.

## How it works now

- `src/render/map/packs.ts` groups what the map draws: a `common` sheet, a
  `land-<family>` sheet for each art family, and the ground textures and the
  border brush as files of their own. A map loads the common sheet, the
  brush, and the files of the grounds it has (`filesForMap`).
- `node tools/art/map-packs.mjs pack` (or `npm run map:packs`) writes them
  as lossless WebP to `public/assets/packed/`, with the recipe in
  `art/bake/map-packs.json` and the game's index in
  `src/assets/map-packs.json`. It needs `cwebp` (`brew install webp`).
  **Run it after any change to a map sprite, a ground or their tables.**
  On a merge conflict in these files, take either side and run it again.
- `studio-art.mjs validate` runs `map-packs.mjs validate`, which decodes
  every packed file and compares it with its PNGs; it needs no encoder. The
  PNGs stay the art: byte for byte as they were, and still what the menus,
  the town and the battles load. Only the ground textures are served from
  their packed file everywhere (`assetUrl`).
- `src/render/map/asset-files.ts` fetches: progress by bytes, a retry that
  asks only for what is missing, 20 s without a byte counts as failed, and
  an address with the file's hash, so a new index never meets an old sheet.
- While the menu is up the art is fetched ahead, two files at a time, once
  the menu's own pictures are here: the saved game's files first, then what
  every map needs, then the grounds from the commonest. Not when the browser
  asks to save data.
- `src/ui/loading-screen.ts` covers the page from the click until the map's
  first picture.
- The posters are drawn beforehand (`npm run menu:posters`);
  `tests/ui/named-posters.test.ts` fails when a map no longer looks like
  its poster.

Since the measurement the `common` sheet grew by 173 KB (804 to 977 KB) for
the 98 turned heroes and ships of bead bzc.290.

What is left after the click is mostly the page's own work: making the map,
toning the sprites and painting the first ground.

## Measuring

```sh
npm run build
node tests/ui/load-check.mjs                       # click at once
node tests/ui/load-check.mjs --dwell=10000         # after 10 s on the menu
node tests/ui/load-check.mjs --kbps=0 --latency=0  # the page's own work
node tests/ui/load-check.mjs --fail=land- --shots=<dir>   # failure and retry
```

Compare builds with `--dist=<dir>` under the same options, one run at a time:
a busy machine lengthens the page's own work.
