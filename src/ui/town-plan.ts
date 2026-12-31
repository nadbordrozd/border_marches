/**
 * The plan on the builder's table (bead border_marches-bzc.322.12,
 * docs/art/classes/ui.md): the faction's own town landscape drawn in ink on
 * parchment, with every building at the place it has in the town. What
 * stands is in full colour; what can go up today is half painted, glows and
 * has the town's hammer sign; the rest is a pen drawing, with what is short
 * under it, or a padlock. From a chosen building that needs another one a
 * line of red ink leads there.
 *
 * {@link planSites} is the pure part. In the view each site is a button (for
 * the keys and for readers), but the pointer goes by the drawn pixels, as on
 * the town screen: sprites stand before one another.
 */
import { assetByKey } from "../assets/manifest.ts";
import { castShadows, SHADOW_RGB } from "../assets/panorama-shadow.ts";
import {
  panoramaLayout,
  panoramaSize,
  PLOT_SIGN,
  slotAnchor,
  stageKey,
} from "../assets/town-panorama.ts";
import { buildingShown, townDock } from "../core/game/index.ts";
import type { GameState, TownState } from "../core/game/index.ts";
import type { ResourceId } from "../core/map/types.ts";
import { buildingDef } from "../data/factions.ts";
import type { BuildingId } from "../data/types.ts";
import { el, img, resourceIcon } from "./dom.ts";
import { fadeOut, inkLand, inkSprite } from "./ink-map.ts";
import { hideTip, setTip, type TipBody } from "./tooltip.ts";
import { buildLine, shortfall, type BuildLine } from "./town-hall.ts";
import {
  alphaMask,
  paintSprite,
  sheet,
  whenLoaded,
  type Sprite,
} from "./town-panorama.ts";

/** The colour of the plan's parchment (art/ui/builder-table.json). */
const PLAN_PAPER = [221, 201, 157] as const;

/** One place on the plan: a building, or the levels of one. */
export interface PlanSite {
  /** The building the place offers: the next level, else what stands. */
  readonly building: BuildingId;
  /** Its levels in this game, lowest first; one for most. */
  readonly stages: readonly BuildingId[];
  /** The highest level that stands, or null. */
  readonly stands: BuildingId | null;
  readonly line: BuildLine;
  /** What `building` is short of, when that alone is in the way. */
  readonly short: readonly ResourceId[];
  /** The sprite drawn there and its foot, in panorama pixels. */
  readonly key: string;
  readonly x: number;
  readonly y: number;
}

/**
 * The places of a town's plan, back to front. A harbour's only where the
 * town has a dock; no place for a building this game does not have.
 */
export function planSites(state: GameState, town: TownState): PlanSite[] {
  const layout = panoramaLayout(town.faction);
  if (layout === undefined) return [];
  const coastal = townDock(state.map, town.id) !== null;
  const have = state.players.find((p) => p.id === town.owner)?.resources;
  return layout.slots
    .flatMap((slot): PlanSite[] => {
      if (slot.coastal === true && !coastal) return [];
      const shown = slot.stages.filter(
        (s) =>
          buildingDef(town.faction, s.building) !== undefined &&
          buildingShown(state.map, town.faction, s.building),
      );
      const up = shown.filter((s) => town.buildings.includes(s.building));
      const next = shown.find((s) => !town.buildings.includes(s.building));
      const drawn = up.at(-1) ?? next;
      const offered = next ?? drawn;
      if (drawn === undefined || offered === undefined) return [];
      const def = buildingDef(town.faction, offered.building);
      const line = buildLine(state, town.id, offered.building);
      return [
        {
          building: offered.building,
          stages: shown.map((s) => s.building),
          stands: up.at(-1)?.building ?? null,
          line,
          short:
            line.tone === "short" && def !== undefined && have !== undefined
              ? shortfall(def.cost, have).map((l) => l.resource)
              : [],
          key: stageKey(layout.faction, drawn),
          ...slotAnchor(layout, slot),
        },
      ];
    })
    .sort((a, b) => a.y - b.y);
}

/** The place where `id` stands or would stand. */
export function siteOf(
  sites: readonly PlanSite[],
  id: BuildingId,
): PlanSite | undefined {
  return sites.find((s) => s.stages.includes(id));
}

/** What a building still waits for, building by building. */
export function missingFor(town: TownState, id: BuildingId): BuildingId[] {
  return (buildingDef(town.faction, id)?.requires ?? []).filter(
    (r) => !town.buildings.includes(r),
  );
}

/** A padlock, 13 pixels wide, drawn like the war table's. */
const LOCK = [
  "....#####....",
  "...#ooooo#...",
  "..#oo###oo#..",
  "..#o#...#o#..",
  "..#o#...#o#..",
  ".###########.",
  "#oooooooooo+#",
  "#oooo###ooo+#",
  "#oooo###ooo+#",
  "#ooooo#oooo+#",
  "#ooooo#oooo+#",
  "#+++++++++++#",
  ".###########.",
] as const;

const LOCK_INK: Readonly<Record<string, string>> = {
  "#": "#3a2212",
  o: "#e8b64c",
  "+": "#a8742c",
};

function padlock(): HTMLElement {
  const canvas = sheet(13, LOCK.length) ?? el("canvas");
  canvas.className = "tp-lock";
  const ctx =
    typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  if (ctx !== null)
    LOCK.forEach((row, y) =>
      [...row].forEach((dot, x) => {
        if (dot === ".") return;
        ctx.fillStyle = LOCK_INK[dot] ?? "";
        ctx.fillRect(x, y, 1, 1);
      }),
    );
  return canvas;
}

export interface PlanView {
  readonly root: HTMLElement;
  /** The sites' buttons, back to front. */
  readonly buttons: readonly HTMLButtonElement[];
  /** Marks the place of `id` and draws the way to what it needs. */
  choose(id: BuildingId): void;
}

export interface PlanOptions {
  readonly tip: (id: BuildingId) => TipBody;
  readonly onPick: (id: BuildingId) => void;
  readonly onBuild: (id: BuildingId) => void;
}

interface Placed extends Sprite {
  readonly site: PlanSite;
  readonly button: HTMLButtonElement;
  readonly canvas: HTMLCanvasElement;
  mask: Uint8Array | null;
  /** The sprite as the plan shows it: painted, or in ink. */
  look: CanvasImageSource | null;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svg(name: string, attributes: Readonly<Record<string, string>>) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
  return node;
}

/** The plan with its places as buttons, one land pixel to a picture pixel. */
export function planView(
  state: GameState,
  town: TownState,
  { tip, onPick, onBuild }: PlanOptions,
): PlanView {
  const layout = panoramaLayout(town.faction);
  const root = el("div.tp");
  if (layout === undefined)
    return { root, buttons: [], choose: () => undefined };
  const size = panoramaSize(layout);
  root.style.width = `${size.w}px`;
  root.style.height = `${size.h}px`;
  const sites = planSites(state, town);
  const name = (id: BuildingId): string =>
    buildingDef(town.faction, id)?.name ?? id;

  // ---------------------------------------------------------- the places
  const placed = sites.map((site): Placed => {
    const asset = assetByKey(site.key);
    // A 64 px town-screen sprite stands 2 px above its canvas foot.
    const lift = site.key.startsWith("building-") ? 2 : 0;
    const box = {
      key: site.key,
      source: img(site.key),
      left: Math.round(site.x - asset.w / 2),
      top: site.y - asset.h + lift,
      w: asset.w,
      h: asset.h,
    };
    const canvas = el("canvas.tp-drawing");
    const foot = el("span.tp-foot");
    const { tone, text } = site.line;
    if (tone === "can" || tone === "wait") {
      const sign = img(PLOT_SIGN.key, "tp-sign");
      foot.append(sign);
    } else if (tone === "short")
      foot.append(
        el(
          "span.tp-short",
          ...site.short.map((r) => {
            const icon = resourceIcon(r, "gm-cost-icon");
            icon.removeAttribute("title");
            return icon;
          }),
        ),
      );
    else if (tone === "locked") foot.append(padlock());
    if (site.stages.length > 1)
      foot.append(
        el(
          "span.tp-pips",
          ...site.stages.map((s) =>
            el(`i${town.buildings.includes(s) ? ".tp-pip-on" : ""}`),
          ),
        ),
      );
    const button = el("button.gm-build-main", canvas, foot);
    button.type = "button";
    button.style.left = `${box.left}px`;
    button.style.top = `${box.top}px`;
    button.style.width = `${box.w}px`;
    button.style.height = `${box.h}px`;
    button.dataset["building"] = site.building;
    button.dataset["tone"] = tone;
    if (site.stands !== null) button.dataset["stands"] = site.stands;
    button.setAttribute("aria-label", `${name(site.building)}: ${text}`);
    button.setAttribute("aria-pressed", "false");
    setTip(button, () => tip(site.building));
    button.addEventListener("click", (e) => {
      e.stopPropagation();
      onPick(site.building);
    });
    // From the keyboard, moving onto a place is choosing it.
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) onPick(site.building);
    });
    button.addEventListener("dblclick", () => onBuild(site.building));
    return { ...box, site, button, canvas, mask: null, look: null };
  });

  // -------------------------------------------------------- the drawing
  let chosen: Placed | undefined;
  let hot: Placed | undefined;
  const paint = (p: Placed): void => {
    if (p.look !== null)
      paintSprite(p.canvas, p, 1, p === chosen || p === hot, p.look);
  };
  for (const p of placed)
    whenLoaded(p.source, () => {
      p.mask = alphaMask(p.source, p.w, p.h);
      p.look = lookOf(p);
      paint(p);
      if (placed.every((other) => other.look !== null)) clearMarks(placed);
    });
  const land = el("canvas.tp-land");
  const source = img(`panorama-${layout.faction}-panorama`);
  whenLoaded(source, () => drawLand(land, source, size, placed));

  // ------------------------------------------------------ the red pencil
  const pencil = svg("svg", {
    class: "tp-pencil",
    viewBox: `0 0 ${size.w} ${size.h}`,
    width: String(size.w),
    height: String(size.h),
    "aria-hidden": "true",
  });
  const way = (id: BuildingId): void => {
    const from = siteOf(sites, id);
    pencil.replaceChildren();
    if (from === undefined || town.buildings.includes(id)) return;
    for (const need of missingFor(town, id)) {
      const to = siteOf(sites, need);
      if (to === undefined || to === from) continue;
      const [x, y] = [to.x, to.y - 8];
      const lift = Math.min(46, Math.abs(from.x - x) * 0.18 + 12);
      const middle = `${(from.x + x) / 2} ${(from.y + y) / 2 - lift}`;
      const line = `M${from.x} ${from.y - 8}Q${middle} ${x} ${y}`;
      pencil.append(
        svg("path", { class: "tp-way-edge", d: line }),
        svg("path", { class: "tp-way", d: line }),
        ...["tp-ring-edge", "tp-ring"].map((c) =>
          svg("ellipse", {
            class: c,
            cx: String(x),
            cy: String(y),
            rx: "38",
            ry: "15",
          }),
        ),
      );
    }
  };

  // ------------------------------------------------------- the pointer
  const plate = el("div.tp-plate");
  plate.hidden = true;
  const at = (e: MouseEvent, coarse: boolean): Placed | undefined => {
    const r = root.getBoundingClientRect();
    if (r.width === 0) return undefined;
    const x = ((e.clientX - r.left) / r.width) * size.w;
    const y = ((e.clientY - r.top) / r.height) * size.h;
    const front = [...placed].reverse();
    const hit = front.find((p) => {
      const [px, py] = [Math.floor(x - p.left), Math.floor(y - p.top)];
      if (px < 0 || py < 0 || px >= p.w || py >= p.h) return false;
      return p.mask === null || p.mask[py * p.w + px] === 1;
    });
    if (hit !== undefined) return hit;
    // Beside every drawing: the nearest foot, further away for a finger.
    const reach = coarse ? 34 : 16;
    const near = front
      .map((p) => ({ p, d: Math.hypot(x - p.site.x, y - p.site.y - 4) }))
      .sort((a, b) => a.d - b.d)[0];
    return near !== undefined && near.d <= reach ? near.p : undefined;
  };
  const point = (p: Placed | undefined): void => {
    if (p === hot) return;
    const was = hot;
    hot = p;
    // The one under the pointer takes its events: its card, its clicks.
    was?.button.classList.remove("tp-hot");
    p?.button.classList.add("tp-hot");
    if (was !== undefined) paint(was);
    plate.hidden = p === undefined;
    if (p === undefined) return;
    paint(p);
    plate.replaceChildren(
      el("b", name(p.site.building)),
      el("span", p.site.line.text),
    );
    plate.dataset["tone"] = p.site.line.tone;
    const half = plate.offsetWidth / 2;
    const x = Math.min(Math.max(p.site.x, half - 40), size.w + 40 - half);
    plate.style.left = `${Math.round(x)}px`;
    plate.style.top = `${Math.max(p.top - 6, 30)}px`;
  };
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") point(at(e, false));
  });
  root.addEventListener("pointerdown", (e) => {
    // A finger has not pointed before: a long press finds the card.
    if (e.pointerType === "touch") {
      point(at(e, true));
      plate.hidden = true;
    }
  });
  root.addEventListener("pointerleave", () => point(undefined));
  root.addEventListener("click", (e) => {
    const p = at(e, true);
    if (p !== undefined) onPick(p.site.building);
  });
  // From the keyboard the focus is the choice, and the scroll says all the
  // card would: no card over the plan.
  root.addEventListener("focusin", () => hideTip());

  root.append(land, ...placed.map((p) => p.button), pencil, plate);
  return {
    root,
    buttons: placed.map((p) => p.button),
    choose: (id) => {
      const was = chosen;
      chosen = placed.find((p) => p.site.stages.includes(id));
      if (was !== undefined) paint(was);
      if (chosen !== undefined) paint(chosen);
      for (const p of placed) {
        p.button.setAttribute("aria-pressed", String(p === chosen));
        p.button.classList.toggle("gm-selected", p === chosen);
      }
      way(id);
    },
  };
}

/** Whether a drawing before `p` lies over the point (x, y). */
function covered(placed: readonly Placed[], p: Placed, x: number, y: number) {
  return placed.slice(placed.indexOf(p) + 1).some((q) => {
    const [px, py] = [Math.round(x - q.left), Math.round(y - q.top)];
    if (px < 0 || py < 0 || px >= q.w || py >= q.h) return false;
    return q.mask === null || q.mask[py * q.w + px] === 1;
  });
}

/**
 * A mark at a foot that a building before it hides would seem to be that
 * building's: it goes up its own until it is clear of the others.
 */
function clearMarks(placed: readonly Placed[]): void {
  for (const p of placed) {
    const foot = p.button.querySelector<HTMLElement>(".tp-foot");
    if (foot === null || foot.children.length === 0) continue;
    const half = Math.min(14, foot.offsetWidth / 2 - 2);
    let up = 0;
    const hidden = (): boolean =>
      [-half, 0, half].some((dx) =>
        [-6, 6].some((dy) =>
          covered(placed, p, p.site.x + dx, p.site.y - up + dy),
        ),
      );
    while (up < p.h * 0.7 && hidden()) up += 2;
    if (up < p.h * 0.7) foot.style.translate = `-50% ${-up}px`;
  }
}

/** How a place is drawn: painted where it stands, else more or less ink. */
function lookOf(p: Placed): CanvasImageSource | null {
  if (p.site.stands !== null) return p.source;
  const canvas = sheet(p.w, p.h);
  const ctx = canvas?.getContext("2d") ?? null;
  if (canvas === null || ctx === null) return null;
  ctx.drawImage(p.source, 0, 0);
  const { tone } = p.site.line;
  const drawn = inkSprite(
    ctx.getImageData(0, 0, p.w, p.h).data,
    p.w,
    p.h,
    PLAN_PAPER,
    tone === "can"
      ? { wash: 0.36 }
      : tone === "locked"
        ? { wash: 0, faint: true }
        : { wash: 0.16 },
  );
  ctx.putImageData(new ImageData(drawn, p.w, p.h), 0, 0);
  return canvas;
}

/** The empty land in ink, with the shadows of what stands on it. */
function drawLand(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement,
  { w, h }: { readonly w: number; readonly h: number },
  placed: readonly Placed[],
): void {
  if (typeof canvas.getContext !== "function") return;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  ctx.drawImage(source, 0, 0);
  const ink = inkLand(ctx.getImageData(0, 0, w, h).data, w, h, {
    sheet: PLAN_PAPER,
    wash: 0.2,
  });
  const shade = castShadows(
    w,
    h,
    placed.filter((p) => p.site.stands !== null),
  );
  for (let i = 0; i < shade.length; i++) {
    const dark = ((shade[i] ?? 0) / 255) * 0.8;
    for (let c = 0; c < 3; c++) {
      const was = ink[i * 4 + c] ?? 0;
      ink[i * 4 + c] = was + ((SHADOW_RGB[c] ?? 0) - was) * dark;
    }
  }
  fadeOut(ink, w, h, 34);
  ctx.putImageData(new ImageData(ink, w, h), 0, 0);
}
