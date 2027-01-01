/* global window, DOMMatrix, HTMLCanvasElement, HTMLImageElement, Image, document, getComputedStyle, innerWidth, innerHeight, devicePixelRatio, location */
// How large every picture on the screen is drawn (bead
// border_marches-bzc.322.2): images, canvases, and the pictures CSS lays
// under, around and before things. screen-audit.mjs judges the list.

/**
 * Runs in the page: each picture that can be seen, as
 *
 *   what    the element (or its ::before) and its label
 *   file    the picture's address without the server, "canvas" for a canvas
 *   w, h    its own pixels
 *   sx, sy  CSS pixels one of them is drawn as, transforms and zoom included
 *   smooth  the browser may blur it (image-rendering: auto)
 *   dpr     device pixels per CSS pixel
 *   stage   on a painted screen (docs/art/classes/ui.md): how large its
 *           stage is drawn as a whole; else null
 *   room    it is the room behind the stage
 *
 * What lies under a dialog, or behind another screen, is left out.
 */
export async function lookAtPictures(excused) {
  const natural = (window.__bmNatural ??= new Map());
  const sizeOf = (src) => {
    if (!natural.has(src))
      natural.set(
        src,
        new Promise((r) => {
          const i = new Image();
          i.onload = () => r([i.naturalWidth, i.naturalHeight]);
          i.onerror = () => r([0, 0]);
          i.src = src;
        }),
      );
    return natural.get(src);
  };
  const file = (src) =>
    src.startsWith("data:")
      ? `${src.slice(0, 22)}...`
      : src.replace(location.origin, "").replace(/\?.*$/, "");
  const label = (n) => {
    const names = [...n.classList].slice(0, 2).join(".");
    const owner = names ? "" : (n.parentElement?.classList[0] ?? "");
    return `${owner ? `.${owner} > ` : ""}${n.tagName.toLowerCase()}${names ? `.${names}` : ""}`;
  };
  const dialog =
    [...document.querySelectorAll(".gm-backdrop:not(.gm-closing)")].at(-1) ??
    null;
  /** On the screen, not see-through and not under another screen. */
  const seen = (n) => {
    if (!n.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      return false;
    if (n.closest(".gm-closing") !== null) return false;
    const r = n.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.right < 1 || r.bottom < 1) return false;
    if (r.left > innerWidth - 1 || r.top > innerHeight - 1) return false;
    if (dialog === null || dialog.contains(n)) return true;
    // A card over the dialog: what is under the dialog comes before it.
    return Boolean(
      dialog.compareDocumentPosition(n) & 4 && !n.contains(dialog),
    );
  };
  /** How much larger than its CSS size the element is drawn. */
  const grown = (n) => {
    let [x, y] = [1, 1];
    for (let a = n; a !== null; a = a.parentElement) {
      const css = getComputedStyle(a);
      if (css.transform !== "none") {
        const m = new DOMMatrix(css.transform);
        x *= Math.hypot(m.a, m.b);
        y *= Math.hypot(m.c, m.d);
      }
      if (css.scale !== "none") {
        const [p, q = p] = css.scale.split(" ").map(Number);
        x *= p;
        y *= q;
      }
    }
    const zoom = n.currentCSSZoom ?? 1;
    return [x * zoom, y * zoom];
  };
  const stage = (n) => {
    // The battle's rail and its turn order are strips scaled as one.
    const box =
      n.closest(".bm-actionbar, .bm-top") ??
      n.closest(".ps-backdrop")?.querySelector(".ps-stage");
    return box ? grown(box)[0] : null;
  };
  const list = [];
  const add = (n, part, src, [w, h], [bw, bh], [gx, gy], css) => {
    if (w === 0 || h === 0 || bw < 0.5 || bh < 0.5) return;
    list.push({
      what: `${label(n)}${part}`,
      excused: excused.some((e) => n.closest(e) !== null),
      file: src,
      w,
      h,
      sx: (bw * gx) / w,
      sy: (bh * gy) / h,
      smooth: css.imageRendering === "auto",
      dpr: devicePixelRatio,
      stage: stage(n),
      room: n.closest(".ps-room") !== null,
    });
  };
  const px = (v) => parseFloat(v) || 0;
  /** The size `fit` gives a picture of w x h in a box of bw x bh. */
  const fitted = (fit, w, h, bw, bh) => {
    if (fit === "none") return [w, h];
    if (fit === "fill") return [bw, bh];
    let k =
      fit === "cover" ? Math.max(bw / w, bh / h) : Math.min(bw / w, bh / h);
    if (fit === "scale-down") k = Math.min(1, k);
    return [w * k, h * k];
  };
  /** One layer's drawn size from `background-size` ("auto", "50% 10px"). */
  const layer = (size, w, h, bw, bh) => {
    if (size === "cover" || size === "contain")
      return fitted(size, w, h, bw, bh);
    const [a, b = "auto"] = size.split(" ");
    const len = (v, box) =>
      v === "auto" ? null : v.endsWith("%") ? (px(v) / 100) * box : px(v);
    let [x, y] = [len(a, bw), len(b, bh)];
    if (x === null && y === null) return [w, h];
    x ??= (y * w) / h;
    y ??= (x * h) / w;
    return [x, y];
  };
  /** Commas outside brackets part the layers. */
  const layers = (text) => {
    const out = [""];
    let depth = 0;
    for (const c of text) {
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === "," && depth === 0) out.push("");
      else out[out.length - 1] += c;
    }
    return out.map((t) => t.trim());
  };
  const address = (text) => /^url\("(.*)"\)$/.exec(text)?.[1] ?? null;

  for (const n of document.body.querySelectorAll("*")) {
    const own = n instanceof HTMLImageElement || n instanceof HTMLCanvasElement;
    const styles = [["", getComputedStyle(n)]];
    for (const p of ["::before", "::after"]) {
      const css = getComputedStyle(n, p);
      if (css.content !== "none") styles.push([p, css]);
    }
    const painted = styles.filter(([, css]) =>
      /url\(/.test(`${css.backgroundImage} ${css.borderImageSource}`),
    );
    if ((!own && painted.length === 0) || !seen(n)) continue;
    const grow = grown(n);
    if (own) {
      const css = styles[0][1];
      const canvas = n instanceof HTMLCanvasElement;
      const size = canvas
        ? [n.width, n.height]
        : [n.naturalWidth, n.naturalHeight];
      const inner = [
        px(css.width) -
          (css.boxSizing === "border-box"
            ? px(css.paddingLeft) +
              px(css.paddingRight) +
              px(css.borderLeftWidth) +
              px(css.borderRightWidth)
            : 0),
        px(css.height) -
          (css.boxSizing === "border-box"
            ? px(css.paddingTop) +
              px(css.paddingBottom) +
              px(css.borderTopWidth) +
              px(css.borderBottomWidth)
            : 0),
      ];
      if (size[0] > 0)
        add(
          n,
          "",
          canvas ? "canvas" : file(n.currentSrc || n.src),
          size,
          fitted(css.objectFit, ...size, ...inner),
          grow,
          css,
        );
    }
    for (const [part, css] of painted) {
      const box =
        part === "" && n.offsetWidth !== undefined
          ? [n.clientWidth, n.clientHeight]
          : [px(css.width), px(css.height)];
      const sizes = layers(css.backgroundSize);
      for (const [i, image] of layers(css.backgroundImage).entries()) {
        const src = address(image);
        if (src === null) continue;
        const size = await sizeOf(src);
        const drawn = layer(sizes[i % sizes.length], ...size, ...box);
        add(n, `${part} background`, file(src), size, drawn, grow, css);
      }
      const src = address(css.borderImageSource);
      if (src !== null) {
        // A corner's own pixels against the border's width it is drawn in.
        const [w, h] = await sizeOf(src);
        const [slice] = css.borderImageSlice.split(" ").map(px);
        const wide = /px$/.test(css.borderImageWidth)
          ? px(css.borderImageWidth)
          : px(css.borderTopWidth) * (px(css.borderImageWidth) || 1);
        if (slice > 0)
          add(
            n,
            `${part} border`,
            file(src),
            [w, h],
            [(w * wide) / slice, (h * wide) / slice],
            grow,
            css,
          );
      }
    }
  }
  return list;
}

/** Larger than this many CSS pixels an art pixel looks like a brick. */
const LARGEST = 2;

/**
 * What is wrong with the size a picture is drawn at (docs/art/
 * ART_DIRECTION.md, "One pixel size"), or null. Right are
 *
 *   its own size, or twice it, sharp;
 *   on a finer screen any whole number of device pixels up to that, sharp;
 *   a half, a third, a quarter ... of its size, smoothed.
 *
 * A picture may miss that by half a pixel over its whole width. On a painted
 * screen it is measured against the stage (`onStage`).
 */
export function wrongSize(picture) {
  const { file, w, h, sx, sy, smooth, dpr, stage = null } = picture;
  if (/\.svg|image\/svg/.test(file)) return null;
  if (stage !== null) return onStage(picture);
  // A canvas nothing was drawn on yet still has the size it was born with.
  if (file === "canvas" && w === 300 && h === 150) return null;
  const near = (x, y) =>
    Math.abs(sx - x) * w <= 0.6 && Math.abs(sy - y) * h <= 0.6;
  const at = (v) => Math.round(v * 1000) / 1000;
  const size = `${file} (${w}x${h}) at ${at(sx)}${near(sx, sx) ? "" : ` x ${at(sy)}`}`;
  if (!near(sx, sx)) return `${size}: stretched`;
  const whole = Math.round(sx * dpr) / dpr;
  if (whole > 0 && near(whole, whole)) {
    if (whole > LARGEST) return `${size}: too large`;
    return smooth && whole * dpr > 1 ? `${size}: blurred` : null;
  }
  const part = 1 / Math.max(1, Math.round(1 / sx));
  if (part === 1 || !near(part, part)) return `${size}: no whole size`;
  return smooth ? null : `${size}: pixels dropped`;
}

/**
 * The same on a painted screen, whose stage is drawn larger or smaller as a
 * whole (docs/art/classes/ui.md): the stage at a whole number of device
 * pixels, or shrunk to a small window; every picture on it at its own size
 * or a whole fraction of it in the stage's pixels, smoothed on a stage that
 * is shrunk. The room behind never shrinks.
 */
function onStage({ file, w, h, sx, sy, smooth, dpr, stage, room }) {
  const at = (v) => Math.round(v * 1000) / 1000;
  const k = room ? Math.max(1, stage) : stage;
  const [x, y] = [sx / k, sy / k];
  const near = (a, b) =>
    Math.abs(x - a) * w <= 0.6 && Math.abs(y - b) * h <= 0.6;
  const size = `${file} (${w}x${h}) at ${at(x)}${near(x, x) ? "" : ` x ${at(y)}`} on a stage at ${at(stage)}`;
  if (stage >= 1 && Math.abs(stage * dpr - Math.round(stage * dpr)) > 0.001)
    return `${size}: the stage has no whole size`;
  if (!near(x, x)) return `${size}: stretched`;
  const part = 1 / Math.max(1, Math.round(1 / x));
  if (!near(part, part))
    return `${size}: ${x > 1 ? "larger than its neighbours" : "no whole size"}`;
  // How many device pixels one of its own is drawn as.
  const fine = part * k * dpr;
  const whole = Math.abs(fine - Math.round(fine)) < 0.001 && fine > 0.5;
  if (!whole) return smooth ? null : `${size}: pixels dropped`;
  // A shrunk stage is smoothed as a whole, its room with it.
  return smooth && fine > 1.5 && stage >= 1 ? `${size}: blurred` : null;
}

/**
 * Put into a page before its own scripts: notes every picture drawn on a
 * canvas, for `window.__bmDrawn()`, which answers with what was drawn on the
 * canvases of the page since it was last asked: { on, file, w, h, sx, sy,
 * smooth, dpr, times }, sx and sy in CSS pixels.
 */
export function watchCanvases() {
  const drawn = new Map();
  const proto = window.CanvasRenderingContext2D.prototype;
  const draw = proto.drawImage;
  proto.drawImage = function (image, ...at) {
    draw.call(this, image, ...at);
    if (!this.canvas.isConnected) return;
    const w = image.naturalWidth ?? image.width;
    const h = image.naturalHeight ?? image.height;
    const [pw, ph, dw, dh] =
      at.length === 8
        ? [at[2], at[3], at[6], at[7]]
        : [w, h, at[2] ?? w, at[3] ?? h];
    const t = this.getTransform();
    const x = (Math.hypot(t.a, t.b) * dw) / pw;
    const y = (Math.hypot(t.c, t.d) * dh) / ph;
    const src = image.currentSrc || image.src || "a drawing";
    const name = src.replace(window.location.origin, "").slice(0, 90);
    const key = `${this.canvas.className}|${name}|${x.toFixed(3)}|${y.toFixed(3)}|${this.imageSmoothingEnabled}`;
    const row = drawn.get(key);
    if (row !== undefined) row.times++;
    else
      drawn.set(key, {
        canvas: this.canvas,
        file: name,
        w,
        h,
        x,
        y,
        smooth: this.imageSmoothingEnabled,
        times: 1,
      });
  };
  window.__bmDrawn = () => {
    const out = [];
    for (const { canvas, x, y, ...row } of drawn.values()) {
      const box = canvas.getBoundingClientRect();
      if (!canvas.isConnected || box.width === 0) continue;
      out.push({
        on: canvas.className || canvas.parentElement?.className,
        ...row,
        sx: (x * box.width) / canvas.width,
        sy: (y * box.height) / canvas.height,
        dpr: window.devicePixelRatio,
      });
    }
    drawn.clear();
    return out;
  };
}
