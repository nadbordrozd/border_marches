/**
 * The town panorama view (beads border_marches-bzc.265, bzc.266 and
 * bzc.274): the faction's empty landscape with a sprite for every building
 * the town has, drawn back to front at its slot
 * (src/assets/town-panorama.ts), as on the town screens of Heroes III
 * (`?townpano=0` shows the old screen instead).
 *
 * The view fills its box edge to edge: the land covers it, centred, and
 * what does not fit is cut at the edges (mostly sky and foreground). Land,
 * shadows and sprites are canvases drawn at a whole scale, then shown
 * a little smaller, so every pixel looks the same size at any width.
 *
 * The pieces take no pointer events: the view hit-tests the sprites'
 * opaque pixels itself, front to back, so a building is hovered and
 * clicked where it is drawn. Hover outlines it in gold and names it on a
 * plate; its card (`tip`) follows once the pointer rests. With `plots`,
 * the empty plots are live too: a hammer sign stands where the town can
 * build, and hover shows the building to come as a ghost on its plot.
 */
import { castShadows, SHADOW_RGB } from "../assets/panorama-shadow.ts";
import {
  PLOT_SIGN,
  buildingSprite,
  landView,
  panoramaLayout,
  panoramaScene,
  panoramaSize,
  slotAnchor,
  slotPlot,
  stageKey,
  type PanoramaLayout,
  type PanoramaSlot,
  type PlotArea,
} from "../assets/town-panorama.ts";
import { assetByKey } from "../assets/manifest.ts";
import { buildingDef } from "../data/factions.ts";
import { el, img, imageUrl } from "./dom.ts";
import { hideTip, moveTip, showTipAt, type TipContent } from "./tooltip.ts";

/**
 * False when the query string turns the panorama off (`?townpano=0` or
 * `false`, to compare with the old town screen); true otherwise.
 */
export function townPanoramaEnabled(search: string): boolean {
  try {
    const v = new URLSearchParams(search).get("townpano");
    return v !== "0" && v !== "false";
  } catch {
    return true;
  }
}

/** Whether a plot's building can be built today, and if not, why. */
export type PlotState = "can" | "short" | "locked";

/** A building the town does not have, offered on its plot. */
export interface PanoramaPlot {
  readonly building: string;
  /** Buildable now, short of resources, or still locked. */
  readonly state: PlotState;
  /** The hover card of the plot. */
  readonly tip: TipContent;
}

export interface PanoramaViewOptions {
  readonly layout: PanoramaLayout;
  /** The town's buildings. */
  readonly built: readonly string[];
  /** The town has a dock: its harbour is drawn. */
  readonly coastal?: boolean;
  /** The hover card of a building. */
  readonly tip: (building: string) => TipContent;
  /** A click on a building. */
  readonly onPick: (building: string) => void;
  /**
   * Buildings the town could still get (bead bzc.274). Several for one slot
   * (a hall's levels) show as the lowest one. Where a lower level stands,
   * only a buildable one shows, as a sign at its foot.
   */
  readonly plots?: readonly PanoramaPlot[];
  /** A click on a plot or its sign. */
  readonly onPickPlot?: (building: string) => void;
  /** A short count on a pennant over a building, or null for none. */
  readonly badge?: (building: string) => string | null;
}

/** A sprite and where it stands, in panorama pixels. */
interface Sprite {
  readonly source: HTMLImageElement;
  readonly left: number;
  readonly top: number;
  readonly w: number;
  readonly h: number;
}

/** One thing on the land that is hovered and clicked. */
interface Target extends Sprite {
  readonly kind: "building" | "plot";
  readonly building: string;
  /** Its canvas: the building, or the plot's sign (and ghost). */
  readonly node: HTMLCanvasElement;
  /** Opaque pixels, row by row, once the image is read (else the box). */
  mask: Uint8Array | null;
  readonly plot?: PanoramaPlot;
  /** The empty ground that answers for the plot; null beside a building. */
  readonly area?: PlotArea | null;
  readonly ghost?: {
    readonly sprite: Sprite;
    readonly node: HTMLCanvasElement;
  };
}

/** Room round a sprite's canvas for its outline, panorama pixels. */
const RIM = 2;
const GOLD = "#ffd96a";
const GOLD_EDGE = "#6b3d0c";
/** How long the pointer rests before a card opens, ms. */
const CARD_MS = 420;
/**
 * Of the rows that do not fit, the share cut at the top. The painted lands
 * keep 24 px of foreground to spare; the older 640 x 320 ones have
 * buildings down to their last row, so they give up more sky.
 */
const CUT_TOP = 0.25;
const CUT_TOP_OLD = 0.8;

const PLOT_WORDS: Readonly<Record<PlotState, string>> = {
  can: "Click to build",
  short: "Not enough resources",
  locked: "Not available yet",
};

/** Reads an image's alpha into a mask; null where canvas is unavailable. */
function alphaMask(
  image: HTMLImageElement,
  w: number,
  h: number,
): Uint8Array | null {
  const canvas = sheet(w, h);
  const ctx = canvas === null ? null : canvas.getContext("2d");
  if (ctx === null) return null;
  try {
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i += 1)
      mask[i] = (data[i * 4 + 3] ?? 0) > 32 ? 1 : 0;
    return mask;
  } catch {
    return null;
  }
}

/** A canvas of a size, or null without canvas support (the unit tests). */
function sheet(w: number, h: number): HTMLCanvasElement | null {
  const canvas = el("canvas");
  if (typeof canvas.getContext !== "function") return null;
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/** Runs `then` once the image can be drawn. */
function whenLoaded(image: HTMLImageElement, then: () => void): void {
  if (image.complete && image.naturalWidth > 0) then();
  else image.addEventListener("load", then, { once: true });
}

const pct = (v: number, of: number): string => `${(v / of) * 100}%`;

/** `sprite` in one flat colour, on a canvas with the rim round it. */
function silhouette(sprite: Sprite, colour: string): HTMLCanvasElement | null {
  const canvas = sheet(sprite.w + 2 * RIM, sprite.h + 2 * RIM);
  const ctx = canvas?.getContext("2d") ?? null;
  if (canvas === null || ctx === null) return null;
  ctx.drawImage(sprite.source, RIM, RIM);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Draws a sprite at `scale` on its rimmed canvas, outlined when hot. */
function paintSprite(
  node: HTMLCanvasElement,
  sprite: Sprite,
  scale: number,
  hot: boolean,
): void {
  if (typeof node.getContext !== "function") return;
  if (!sprite.source.complete || sprite.source.naturalWidth === 0) return;
  const w = (sprite.w + 2 * RIM) * scale;
  const h = (sprite.h + 2 * RIM) * scale;
  if (node.width !== w || node.height !== h) {
    node.width = w;
    node.height = h;
  }
  const ctx = node.getContext("2d");
  if (ctx === null) return;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  if (hot)
    // A gold line round the shape, a dark one outside it.
    for (const [reach, colour] of [
      [2, GOLD_EDGE],
      [1, GOLD],
    ] as const) {
      const flat = silhouette(sprite, colour);
      if (flat === null) break;
      for (let dy = -reach; dy <= reach; dy += 1)
        for (let dx = -reach; dx <= reach; dx += 1)
          if (Math.abs(dx) + Math.abs(dy) <= reach)
            ctx.drawImage(flat, dx * scale, dy * scale, w, h);
    }
  ctx.drawImage(
    sprite.source,
    RIM * scale,
    RIM * scale,
    sprite.w * scale,
    sprite.h * scale,
  );
}

/**
 * The plots to show: one for each slot without a building, the lowest
 * stage offered; a slot whose lower stage stands keeps its lowest offered
 * stage only when it can be built now. A harbour's only with a dock.
 */
export function shownPlots(
  layout: PanoramaLayout,
  built: readonly string[],
  plots: readonly PanoramaPlot[],
  coastal: boolean,
): readonly {
  readonly slot: PanoramaSlot;
  readonly plot: PanoramaPlot;
  readonly standing: boolean;
}[] {
  return layout.slots.flatMap((slot) => {
    if (slot.coastal === true && !coastal) return [];
    const plot = slot.stages
      .map((s) => plots.find((p) => p.building === s.building))
      .find((p) => p !== undefined);
    if (plot === undefined || built.includes(plot.building)) return [];
    const standing = slot.stages.some((s) => built.includes(s.building));
    if (standing && plot.state !== "can") return [];
    return [{ slot, plot, standing }];
  });
}

/** How the land covers a box: its scale and offset, CSS pixels. */
export function coverFit(
  land: { readonly w: number; readonly h: number },
  box: { readonly w: number; readonly h: number },
  cutTop = CUT_TOP,
): { readonly scale: number; readonly left: number; readonly top: number } {
  const scale = Math.max(box.w / land.w, box.h / land.h);
  return {
    scale,
    left: Math.round((box.w - land.w * scale) / 2),
    top: Math.round((box.h - land.h * scale) * cutTop),
  };
}

/** The panorama element: the landscape and the town's pieces. */
export function townPanoramaView(opts: PanoramaViewOptions): HTMLElement {
  const { layout } = opts;
  const size = panoramaSize(layout);
  const view = el("div.gm-pano");
  view.dataset["faction"] = layout.faction;
  const world = el("div.gm-pano-world");
  view.append(world);
  const landNode = el("canvas.gm-pano-land");
  world.append(landNode);
  const landImage = img(`panorama-${layout.faction}-panorama`);

  /** Whole pixels a panorama pixel is drawn at (see `fit`). */
  let zoom = 1;
  let hot: Target | null = null;

  // ---------------------------------------------------------- the pieces
  const spriteOf = (key: string, x: number, y: number): Sprite => {
    const asset = assetByKey(key);
    // A 64 px town-screen sprite stands 2 px above its canvas foot.
    const lift = key.startsWith("building-") ? 2 : 0;
    return {
      source: img(key),
      left: Math.round(x - asset.w / 2),
      top: y - asset.h + lift,
      w: asset.w,
      h: asset.h,
    };
  };
  const nodeFor = (sprite: Sprite, className: string): HTMLCanvasElement => {
    const node = el("canvas");
    node.className = className;
    node.style.left = pct(sprite.left - RIM, size.w);
    node.style.top = pct(sprite.top - RIM, size.h);
    node.style.width = pct(sprite.w + 2 * RIM, size.w);
    node.style.height = pct(sprite.h + 2 * RIM, size.h);
    return node;
  };
  const targets: Target[] = [];
  /** Buildings and ghosts with their bottom rows, to stack back to front. */
  const layers: { readonly y: number; readonly node: HTMLElement }[] = [];
  const paint = (t: Target): void => {
    paintSprite(t.node, t, zoom, t === hot);
    if (t.ghost !== undefined)
      paintSprite(t.ghost.node, t.ghost.sprite, zoom, t === hot);
  };
  const paintLand = (): void => {
    if (typeof landNode.getContext !== "function") return;
    if (!landImage.complete || landImage.naturalWidth === 0) return;
    const flat = sheet(size.w, size.h);
    const ctx = flat?.getContext("2d") ?? null;
    landNode.width = size.w * zoom;
    landNode.height = size.h * zoom;
    const out = landNode.getContext("2d");
    if (flat === null || ctx === null || out === null) return;
    ctx.drawImage(landImage, 0, 0);
    const shade = castShadows(
      size.w,
      size.h,
      targets.filter((t) => t.kind === "building"),
    );
    const cast = ctx.createImageData(size.w, size.h);
    for (let i = 0; i < shade.length; i += 1) {
      cast.data.set(SHADOW_RGB, i * 4);
      cast.data[i * 4 + 3] = shade[i] ?? 0;
    }
    const over = sheet(size.w, size.h);
    over?.getContext("2d")?.putImageData(cast, 0, 0);
    if (over !== null) ctx.drawImage(over, 0, 0);
    out.imageSmoothingEnabled = false;
    out.drawImage(flat, 0, 0, landNode.width, landNode.height);
  };

  const scene = panoramaScene(layout, opts.built, {
    coastal: opts.coastal === true,
  });
  for (const piece of scene) {
    const sprite = spriteOf(piece.key, piece.x, piece.y);
    const node = nodeFor(sprite, "gm-pano-piece");
    node.dataset["building"] = piece.building;
    node.dataset["slot"] = piece.slot;
    targets.push({
      ...sprite,
      kind: "building",
      building: piece.building,
      node,
      mask: null,
    });
    layers.push({ y: piece.y, node });
  }

  // The plots: a sign over the buildings and, on empty ground, a ghost.
  const plots = shownPlots(
    layout,
    opts.built,
    opts.plots ?? [],
    opts.coastal === true,
  );
  for (const { slot, plot, standing } of plots) {
    const anchor = slotAnchor(layout, slot);
    const area = slotPlot(layout, slot);
    const sign = spriteOf(
      PLOT_SIGN.key,
      standing ? anchor.x + area.rx * 0.7 : area.cx,
      standing ? anchor.y : Math.round(area.cy + area.ry * 0.45),
    );
    const node = nodeFor(sign, "gm-pano-sign");
    node.dataset["plot"] = plot.building;
    node.dataset["state"] = plot.state;
    if (!standing) node.dataset["ghost"] = "";
    const stage = slot.stages.find((s) => s.building === plot.building);
    let ghost: Target["ghost"];
    if (!standing && stage !== undefined) {
      const sprite = spriteOf(
        stageKey(layout.faction, stage),
        anchor.x,
        anchor.y,
      );
      ghost = { sprite, node: nodeFor(sprite, "gm-pano-ghost") };
      layers.push({ y: anchor.y, node: ghost.node });
    }
    targets.push({
      ...sign,
      kind: "plot",
      building: plot.building,
      node,
      mask: null,
      plot,
      area: standing ? null : area,
      ...(ghost === undefined ? {} : { ghost }),
    });
  }
  world.append(
    ...layers.sort((a, b) => a.y - b.y).map((l) => l.node),
    ...targets.filter((t) => t.kind === "plot").map((t) => t.node),
  );

  // Pennants: a small count over a building.
  for (const t of targets) {
    const text =
      t.kind === "building" ? (opts.badge?.(t.building) ?? null) : null;
    if (text === null) continue;
    const badge = el("div.gm-pano-badge", text);
    badge.dataset["building"] = t.building;
    badge.style.left = pct(t.left + t.w / 2, size.w);
    badge.style.top = pct(Math.max(t.top, 16), size.h);
    world.append(badge);
  }

  for (const t of targets) {
    whenLoaded(t.source, () => {
      t.mask = alphaMask(t.source, t.w, t.h);
      paint(t);
    });
    if (t.ghost !== undefined)
      whenLoaded(t.ghost.sprite.source, () => paint(t));
  }
  whenLoaded(landImage, paintLand);

  // ------------------------------------------------------------- the fit
  let fitted = { scale: 1, left: 0, top: 0 };
  const fit = (w: number, h: number): void => {
    if (w <= 0 || h <= 0) return;
    fitted = coverFit(
      size,
      { w, h },
      layout.size === undefined ? CUT_TOP_OLD : CUT_TOP,
    );
    world.style.width = `${size.w * fitted.scale}px`;
    world.style.height = `${size.h * fitted.scale}px`;
    world.style.left = `${fitted.left}px`;
    world.style.top = `${fitted.top}px`;
    const dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 1;
    const next = Math.min(6, Math.max(1, Math.ceil(fitted.scale * dpr - 0.01)));
    if (next === zoom) return;
    zoom = next;
    paintLand();
    for (const t of targets) paint(t);
  };
  if (typeof ResizeObserver !== "undefined")
    new ResizeObserver(() => fit(view.clientWidth, view.clientHeight)).observe(
      view,
    );

  // ----------------------------------------------------------- the hover
  /** What is drawn at a page point: the front thing, then bare plots. */
  const at = (e: MouseEvent): Target | null => {
    const r = world.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const x = ((e.clientX - r.left) / r.width) * size.w;
    const y = ((e.clientY - r.top) / r.height) * size.h;
    for (const t of [...targets].reverse()) {
      // A sign that is not drawn is no target; its ground is.
      if (t.plot !== undefined && t.plot.state !== "can") continue;
      const px = Math.floor(x - t.left);
      const py = Math.floor(y - t.top);
      if (px < 0 || py < 0 || px >= t.w || py >= t.h) continue;
      if (t.mask === null || t.mask[py * t.w + px] === 1) return t;
    }
    return (
      targets.find(
        ({ area }) =>
          area !== undefined &&
          area !== null &&
          Math.hypot((x - area.cx) / area.rx, (y - area.cy) / area.ry) <= 1,
      ) ?? null
    );
  };

  const plate = el("div.gm-pano-plate");
  plate.hidden = true;
  view.append(plate);
  const showPlate = (t: Target): void => {
    plate.replaceChildren(
      el(
        "span.gm-pano-plate-name",
        buildingDef(layout.faction, t.building)?.name ?? t.building,
      ),
    );
    if (t.plot !== undefined)
      plate.append(el("span.gm-pano-plate-note", PLOT_WORDS[t.plot.state]));
    plate.dataset["state"] = t.plot?.state ?? "built";
    plate.hidden = false;
    // Over the building (or the ghost of it), inside the view.
    const over = t.ghost?.sprite ?? t;
    const x = fitted.left + (over.left + over.w / 2) * fitted.scale;
    const y = fitted.top + over.top * fitted.scale - 6;
    const half = plate.offsetWidth / 2 + 6;
    plate.style.left = `${Math.min(Math.max(x, half), view.clientWidth - half)}px`;
    plate.style.top = `${Math.max(y, plate.offsetHeight + 6)}px`;
  };

  let rest: ReturnType<typeof setTimeout> | undefined;
  let carded = false;
  const closeCard = (): void => {
    clearTimeout(rest);
    if (carded) hideTip();
    carded = false;
  };
  const point = (t: Target | null): void => {
    if (t === hot) return;
    const was = hot;
    hot = t;
    closeCard();
    if (was !== null) {
      was.node.classList.remove("gm-pano-hot");
      was.ghost?.node.classList.remove("gm-pano-hot");
      paint(was);
    }
    view.classList.toggle("gm-pano-pointing", t !== null);
    if (t === null) {
      plate.hidden = true;
      return;
    }
    t.node.classList.add("gm-pano-hot");
    t.ghost?.node.classList.add("gm-pano-hot");
    paint(t);
    showPlate(t);
  };
  view.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const t = at(e);
    point(t);
    if (t === null) return;
    const { clientX, clientY } = e;
    if (carded) {
      moveTip(clientX, clientY);
      return;
    }
    clearTimeout(rest);
    rest = setTimeout(() => {
      if (hot !== t || !view.isConnected) return;
      carded = true;
      plate.hidden = true;
      showTipAt(clientX, clientY, t.plot?.tip ?? opts.tip(t.building));
    }, CARD_MS);
  });
  view.addEventListener("pointerleave", () => point(null));
  view.addEventListener("click", (e) => {
    const t = at(e);
    if (t === null) return;
    closeCard();
    if (t.plot === undefined) opts.onPick(t.building);
    else opts.onPickPlot?.(t.building);
  });
  return view;
}

/** The detail pane's window before it is measured (1280 x 800 layout). */
const LAND_BOX = { w: 218, h: 150 } as const;

/**
 * The Build screen's picture of one building (bead bzc.273): its panorama
 * sprite standing on the faction's landscape, at the crop the layout
 * declares (`landCrop`), land and sprite at one scale (`landView`) and
 * re-fitted whenever the window changes size. Null when the faction has
 * no panorama or the building no sprite of its own (the caller shows the
 * 64 px sprite instead).
 */
export function buildingOnLand(
  faction: string,
  building: string,
): HTMLElement | null {
  const layout = panoramaLayout(faction);
  const sprite = buildingSprite(faction, building);
  if (layout === undefined || sprite === null) return null;
  const win = el("div.gm-hall-detail-art.gm-hall-land");
  win.dataset["faction"] = layout.faction;
  win.style.setProperty(
    "--gm-land",
    `url("${imageUrl(`panorama-${layout.faction}-panorama`)}")`,
  );
  const node = img(sprite.key, "gm-hall-land-sprite");
  win.append(node);
  const place = (w: number, h: number): void => {
    if (w <= 0 || h <= 0) return;
    const v = landView(layout.landCrop, sprite, { w, h }, panoramaSize(layout));
    win.style.setProperty("--gm-land-size", `${v.landW}px ${v.landH}px`);
    win.style.setProperty("--gm-land-at", `${v.landX}px ${v.landY}px`);
    // Below 1x the land and sprite are smoothed, not dropped pixels.
    win.classList.toggle("gm-hall-land-small", v.scale < 1);
    win.dataset["scale"] = String(Math.round(v.scale * 100) / 100);
    node.style.left = `${v.spriteX}px`;
    node.style.top = `${v.spriteY}px`;
    node.style.width = `${v.spriteW}px`;
    node.style.height = `${v.spriteH}px`;
  };
  place(LAND_BOX.w, LAND_BOX.h);
  if (typeof ResizeObserver !== "undefined") {
    const watch = new ResizeObserver(() => {
      if (!win.isConnected) {
        watch.disconnect();
        return;
      }
      place(win.clientWidth, win.clientHeight);
    });
    watch.observe(win);
  }
  return win;
}
