// Packing a faction's building sprites into flat magenta sheets for
// edit-images-v2, and cutting the repainted sheets back into sprites (bead
// border_marches-bzc.274). Sprites are packed at their final size, so the
// repainted pixels are used as they come.
import { blank, composite, parseColour, shrink } from "./png.mjs";

export const SHEET = 512;
/** The flat background of a sheet, unless the site names its own `key`. */
export const KEY = "#ff00ff";
/** Half the least gap between two sprites: a cell's margin. */
const MARGIN = 5;

/**
 * Packs `site.sheets` (lists of sprite names, or [name, scale]) with
 * `load(name)` rasters shrunk by the scale (default `site.scale`): shelves,
 * tallest first, spread evenly over the sheet. Returns the sheets and one
 * cell per sprite (its box and margin) in sheet order.
 */
export function packSheets(site, load) {
  const cells = [];
  const sheets = site.sheets.map((list, n) => {
    const items = list.map((entry, i) => {
      const [name, scale] = Array.isArray(entry) ? entry : [entry, site.scale];
      const src = load(name);
      const raster = scale === 1 ? src : shrink(src, Math.round(src.width * scale), Math.round(src.height * scale));
      return { name, raster, i };
    });
    items.sort((a, b) => b.raster.height - a.raster.height || a.i - b.i);
    const shelves = [];
    for (const item of items) {
      const w = item.raster.width + 2 * MARGIN;
      const shelf = shelves.find((s) => s.used + w <= SHEET);
      if (shelf) {
        shelf.items.push(item);
        shelf.used += w;
      } else shelves.push({ items: [item], used: w, height: item.raster.height + 2 * MARGIN });
    }
    const height = shelves.reduce((h, s) => h + s.height, 0);
    if (height > SHEET) throw new Error(`sheet ${n + 1}: its sprites need ${height} px of ${SHEET}; move some to another sheet`);
    const out = blank(SHEET, SHEET, parseColour(site.key ?? KEY));
    const gapY = Math.floor((SHEET - height) / shelves.length);
    let y = Math.floor(gapY / 2);
    for (const shelf of shelves) {
      const gapX = Math.floor((SHEET - shelf.used) / shelf.items.length);
      let x = Math.floor(gapX / 2);
      for (const { name, raster } of shelf.items) {
        const top = y + shelf.height - MARGIN - raster.height;
        composite(out, raster, x + MARGIN, top);
        const more = Math.floor(Math.min(gapX, gapY) / 2);
        const grow = Math.min(more, 8);
        const box = { x: Math.max(0, x - grow), y: Math.max(0, top - MARGIN - grow) };
        cells.push({ name, sheet: n + 1, ...box, width: Math.min(SHEET, x + raster.width + 2 * MARGIN + grow) - box.x, height: Math.min(SHEET, top + raster.height + MARGIN + grow) - box.y });
        x += raster.width + 2 * MARGIN + gapX;
      }
      y += shelf.height + gapY;
    }
    return out;
  });
  return { sheets, cells };
}

/** The output steps that cut one repainted cell back into a sprite (`key`: the site's own background colour). */
export const cutSteps = (cell, key) => [{ op: "crop", x: cell.x, y: cell.y, width: cell.width, height: cell.height }, key === undefined ? { op: "key" } : { op: "key", colour: key }, { op: "trim" }];
