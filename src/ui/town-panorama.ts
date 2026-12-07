/**
 * The town panorama view (beads border_marches-bzc.265 and bzc.266): the
 * town screen of every faction with a panorama layout (`?townpano=0` shows
 * the old screen instead): the faction's empty landscape with a
 * sprite for every building the town has, drawn back to front at its slot
 * (src/assets/town-panorama.ts), as on the town screens of Heroes III.
 * The pieces take no pointer events: the view hit-tests the sprites'
 * opaque pixels itself, front to back, so a building is hovered and
 * clicked where it is drawn, not across the transparent corners of a
 * sprite in front of it. Hover shows the building's card and lights it; a
 * click picks it.
 */
import {
  PANORAMA_H,
  PANORAMA_W,
  buildingSprite,
  landView,
  panoramaLayout,
  panoramaScene,
  type PanoramaLayout,
  type PanoramaPiece,
} from "../assets/town-panorama.ts";
import { assetByKey } from "../assets/manifest.ts";
import { el, img, imageUrl } from "./dom.ts";
import { hideTip, showTipAt, type TipContent } from "./tooltip.ts";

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
}

interface Placed {
  readonly piece: PanoramaPiece;
  readonly node: HTMLImageElement;
  readonly left: number;
  readonly top: number;
  readonly w: number;
  readonly h: number;
  /** Opaque pixels, row by row, once the image is read (else the box). */
  mask: Uint8Array | null;
}

/** Reads an image's alpha into a mask; null where canvas is unavailable. */
function alphaMask(
  image: HTMLImageElement,
  w: number,
  h: number,
): Uint8Array | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return null;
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

const pct = (v: number, of: number): string => `${(v / of) * 100}%`;

/** The panorama element: the landscape and the town's pieces. */
export function townPanoramaView(opts: PanoramaViewOptions): HTMLElement {
  const { layout } = opts;
  const view = el("div.gm-pano");
  view.dataset["faction"] = layout.faction;
  view.append(img(`panorama-${layout.faction}-panorama`, "gm-pano-land"));
  const placed: Placed[] = [];
  const scene = panoramaScene(layout, opts.built, {
    coastal: opts.coastal === true,
  });
  for (const piece of scene) {
    const asset = assetByKey(piece.key);
    const node = img(piece.key, "gm-pano-piece");
    // A 64 px town-screen sprite stands 2 px above its canvas foot.
    const lift = piece.key.startsWith("building-") ? 2 : 0;
    const left = piece.x - asset.w / 2;
    const top = piece.y - asset.h + lift;
    node.style.left = pct(left, PANORAMA_W);
    node.style.top = pct(top, PANORAMA_H);
    node.style.width = pct(asset.w, PANORAMA_W);
    node.dataset["building"] = piece.building;
    node.dataset["slot"] = piece.slot;
    const entry: Placed = {
      piece,
      node,
      left,
      top,
      w: asset.w,
      h: asset.h,
      mask: null,
    };
    const read = (): void => {
      entry.mask = alphaMask(node, asset.w, asset.h);
    };
    if (node.complete && node.naturalWidth > 0) read();
    else node.addEventListener("load", read, { once: true });
    placed.push(entry);
    view.append(node);
  }

  /** The building drawn at a page point, front piece first. */
  const at = (e: MouseEvent): string | null => {
    const r = view.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const x = ((e.clientX - r.left) / r.width) * PANORAMA_W;
    const y = ((e.clientY - r.top) / r.height) * PANORAMA_H;
    for (const p of [...placed].reverse()) {
      const px = Math.floor(x - p.left);
      const py = Math.floor(y - p.top);
      if (px < 0 || py < 0 || px >= p.w || py >= p.h) continue;
      if (p.mask === null || p.mask[py * p.w + px] === 1)
        return p.piece.building;
    }
    return null;
  };

  let hot: string | null = null;
  const light = (building: string | null): void => {
    if (building === hot) return;
    hot = building;
    for (const p of placed)
      p.node.classList.toggle(
        "gm-pano-hot",
        building !== null && p.piece.building === building,
      );
    view.classList.toggle("gm-pano-pointing", building !== null);
  };
  view.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const building = at(e);
    const was = hot;
    light(building);
    if (building === null) {
      if (was !== null) hideTip();
    } else showTipAt(e.clientX, e.clientY, opts.tip(building));
  });
  view.addEventListener("pointerleave", () => {
    if (hot !== null) hideTip();
    light(null);
  });
  view.addEventListener("click", (e) => {
    const building = at(e);
    if (building === null) return;
    hideTip();
    opts.onPick(building);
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
    const v = landView(layout.landCrop, sprite, { w, h });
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
