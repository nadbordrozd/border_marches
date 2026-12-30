/* global document, window, getComputedStyle, innerWidth, innerHeight, NodeFilter */
// The faults no screen of the game may have (bead border_marches-bzc.321.2),
// found in the page itself, on whatever is open:
//
//   picture    an image that did not load, or a drawing with no art of its
//              own (src/assets/missing-art.ts, an icon's fallback)
//   cut        visible text cut off by its box or by the window, an ellipsis
//              included
//   outside    a button (or a field) past the edge of the window, or cut by
//              its box
//   overlap    two buttons over one another, both to be pressed
//   scale      a picture drawn blurred, stretched, over twice its size or at
//              no whole multiple of its pixels (screen-pictures.mjs)
//
// What lies under a dialog is not looked at, and what can be scrolled into
// view is neither cut nor outside. tests/ui/audit-check.mjs proves each rule
// on a page with known faults.
import { EXCEPTIONS } from "./screen-exceptions.mjs";
import { lookAtPictures, wrongSize } from "./screen-pictures.mjs";

/**
 * Runs in the page: the faults of the screen as it stands, each
 * { kind, what, where }. `exceptions` are { kind, selector }.
 */
function lookAtPage(exceptions) {
  const out = [];
  const label = (n) => {
    const names = [...n.classList].slice(0, 2).join(".");
    const text = (n.getAttribute("aria-label") ?? n.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
    return `${n.tagName.toLowerCase()}${names ? `.${names}` : ""} "${text}"`;
  };
  const excused = (kind, n) =>
    exceptions.some((e) => e.kind === kind && n.closest(e.selector) !== null);
  const report = (kind, n, where) => {
    if (!excused(kind, n)) out.push({ kind, what: label(n), where });
  };
  const px = (v) => Math.round(v * 10) / 10;

  // -------------------------------------------------------- what is seen
  const dialogs = [
    ...document.querySelectorAll(".gm-backdrop:not(.gm-closing)"),
  ];
  const dialog = dialogs.at(-1) ?? null;
  /** On the page and not see-through, whatever lies over it. */
  const shown = (n) => {
    if (!n.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      return false;
    for (let a = n; a !== null; a = a.parentElement)
      if (Number(getComputedStyle(a).opacity) < 0.15) return false;
    return n.closest(".gm-closing") === null;
  };
  /** Nothing covers the point (x, y) of `n`. */
  const seenAt = (n, x, y) => {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
    const top = document.elementFromPoint(x, y);
    return top !== null && (n.contains(top) || top.contains(n));
  };
  /** Part of the topmost screen, by its middle or (outside) its dialog. */
  const onTop = (n, r) => {
    const at = seenAt(n, (r.left + r.right) / 2, (r.top + r.bottom) / 2);
    return at ?? (dialog === null || dialog.contains(n));
  };

  /** Screen pixels per pixel of `n`'s own: a painted stage is scaled whole. */
  const grown = (n, r) => (n.offsetWidth > 0 ? r.width / n.offsetWidth : 1);

  /**
   * The box that shows `n`: its ancestors' clipping edges and the window's.
   * An axis that some ancestor scrolls ends there: the rest is a scroll
   * away. The edge that is not the window's is named by its element.
   */
  const frameOf = (n, own) => {
    const f = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const by = {};
    const free = { x: false, y: false };
    let position = getComputedStyle(n).position;
    for (let a = own ? n : n.parentElement; a !== null; a = a.parentElement) {
      const css = getComputedStyle(a);
      const holds =
        css.position !== "static" ||
        css.transform !== "none" ||
        css.filter !== "none";
      if (a !== n) {
        // A box out of the flow is clipped only by the box that holds it.
        if (position === "fixed" && css.transform === "none") continue;
        if (position === "absolute" && !holds) continue;
        position = css.position;
      }
      if (a === document.body || a === document.documentElement) {
        const page = document.scrollingElement;
        if (css.overflowY !== "hidden" && page.scrollHeight > innerHeight + 1)
          free.y = true;
        if (css.overflowX !== "hidden" && page.scrollWidth > innerWidth + 1)
          free.x = true;
        continue;
      }
      const r = a.getBoundingClientRect();
      const k = grown(a, r);
      const left = r.left + a.clientLeft * k;
      const top = r.top + a.clientTop * k;
      const clip = (axis, flow, lo, hi, start, size, scrolls) => {
        if (free[axis] || flow === "visible") return;
        if (/auto|scroll/.test(flow) && scrolls) {
          free[axis] = true;
          return;
        }
        if (start > f[lo]) [f[lo], by[lo]] = [start, a];
        if (start + size < f[hi]) [f[hi], by[hi]] = [start + size, a];
      };
      clip(
        "x",
        css.overflowX,
        "left",
        "right",
        left,
        a.clientWidth * k,
        a.scrollWidth > a.clientWidth + 1,
      );
      clip(
        "y",
        css.overflowY,
        "top",
        "bottom",
        top,
        a.clientHeight * k,
        a.scrollHeight > a.clientHeight + 1,
      );
    }
    if (free.x) [f.left, f.right] = [-Infinity, Infinity];
    if (free.y) [f.top, f.bottom] = [-Infinity, Infinity];
    return { f, by };
  };
  /** Where `r` sticks out of the frame by more than (tx, ty), or null. */
  const past = (r, { f, by }, tx, ty) => {
    for (const [side, over] of [
      ["left", f.left - r.left - tx],
      ["right", r.right - f.right - tx],
      ["top", f.top - r.top - ty],
      ["bottom", r.bottom - f.bottom - ty],
    ])
      if (over > 0) {
        const edge = by[side] === undefined ? "the window" : label(by[side]);
        const most = side === "left" || side === "right" ? tx : ty;
        return `${px(over + most)} px past the ${side} of ${edge}`;
      }
    return null;
  };

  // ------------------------------------------------------------ pictures
  for (const what of window.__bmMissingArt ?? [])
    out.push({ kind: "picture", what, where: "drawn without art of its own" });
  for (const n of document.images)
    if (n.complete && n.naturalWidth === 0 && n.getAttribute("src") && shown(n))
      report("picture", n, `${n.getAttribute("src")} did not load`);
  for (const n of document.querySelectorAll("[data-fallback]"))
    if (shown(n))
      report("picture", n, `${n.dataset.kind} ${n.dataset.id}: no icon`);

  // ---------------------------------------------------------------- text
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    const node = texts.currentNode;
    const n = node.parentElement;
    if (node.data.trim() === "" || n === null) continue;
    if (/^(SCRIPT|STYLE|OPTION|NOSCRIPT|TEXTAREA)$/.test(n.tagName)) continue;
    if (!shown(n)) continue;
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter(
      (r) => r.width > 0.5 && r.height > 0.5,
    );
    if (lines.length === 0) continue;
    const frame = frameOf(n, true);
    // Words for screen readers alone stand in a box of a pixel or two.
    if (frame.f.right - frame.f.left <= 2 || frame.f.bottom - frame.f.top <= 2)
      continue;
    // Only so many lines are drawn, the last with an ellipsis: the rest of
    // the words is cut whether or not there is room under them.
    if (
      getComputedStyle(n).webkitLineClamp !== "none" &&
      n.scrollHeight > n.clientHeight + 2
    ) {
      const box = n.getBoundingClientRect();
      if (past(box, frame, 1.5, 1.5) === null && onTop(n, box))
        report("cut", n, "more lines than it may have");
      continue;
    }
    // A line's box is higher than its letters: a third of the size is air.
    const air =
      parseFloat(getComputedStyle(n).fontSize) *
      grown(n, n.getBoundingClientRect()) *
      0.3;
    for (const r of lines) {
      const why = past(r, frame, 1.5, air);
      if (why === null) continue;
      if (onTop(n, r)) report("cut", n, why);
      break;
    }
  }

  // ------------------------------------------------------------- buttons
  const buttons = [
    ...document.querySelectorAll(
      "button, [role=button], a[href], summary, select, input:not([type=hidden])",
    ),
  ].filter(shown);
  const pressable = [];
  for (const n of buttons) {
    const r = n.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const frame = frameOf(n, false);
    // A box of a pixel or two: the field behind a drawn control.
    if (frame.f.right - frame.f.left <= 2 || r.width <= 2) continue;
    const why = past(r, frame, 1.5, 1.5);
    if (why !== null && onTop(n, r)) report("outside", n, why);
    const box = {
      left: Math.max(r.left, frame.f.left, 0),
      top: Math.max(r.top, frame.f.top, 0),
      right: Math.min(r.right, frame.f.right, innerWidth),
      bottom: Math.min(r.bottom, frame.f.bottom, innerHeight),
    };
    if (getComputedStyle(n).pointerEvents === "none") continue;
    if (box.right - box.left > 2 && box.bottom - box.top > 2)
      pressable.push({ n, box });
  }
  pressable.forEach((a, i) => {
    for (const b of pressable.slice(i + 1)) {
      const x0 = Math.max(a.box.left, b.box.left);
      const x1 = Math.min(a.box.right, b.box.right);
      const y0 = Math.max(a.box.top, b.box.top);
      const y1 = Math.min(a.box.bottom, b.box.bottom);
      if (x1 - x0 <= 2 || y1 - y0 <= 2) continue;
      if (a.n.contains(b.n) || b.n.contains(a.n)) continue;
      const together = (e) => {
        const box = e.kind === "overlap" && a.n.closest(e.selector);
        return box && box === b.n.closest(e.selector);
      };
      if (exceptions.some(together)) continue;
      // Both are on the topmost screen: the point they share hits one, and
      // the other is under it with nothing opaque of another screen between.
      const at = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
      const of = (n) => at.findIndex((t) => t === n || n.contains(t));
      const [ia, ib] = [of(a.n), of(b.n)];
      if (ia < 0 || ib < 0 || Math.min(ia, ib) > 0) continue;
      const between = at.slice(1, Math.max(ia, ib));
      const other = ia > ib ? a.n : b.n;
      if (
        between.some(
          (t) =>
            t.matches(".gm-backdrop, .gm-town, .bm-battle, .gm-options-body") &&
            !t.contains(other),
        )
      )
        continue;
      if (dialog !== null && dialog.contains(a.n) !== dialog.contains(b.n))
        continue;
      out.push({
        kind: "overlap",
        what: `${label(a.n)} and ${label(b.n)}`,
        where: `${px(x1 - x0)}x${px(y1 - y0)} px shared`,
      });
    }
  });
  return out;
}

/** Waits (5 s of the page's time at most) for the images on their way. */
const IMAGES_IN = `Promise.race([
  new Promise((r) => setTimeout(r, 5000)),
  Promise.all([...document.images]
    .filter((i) => !i.complete && i.loading !== 'lazy')
    .map((i) => new Promise((r) => {
      i.addEventListener('load', r, { once: true });
      i.addEventListener('error', r, { once: true });
    }))),
]).then(() => true)`;

/**
 * The faults of the screen as lines of text. One that is gone a moment later
 * was part of something moving (a dialog opening, a toast): only what stands
 * still is a fault.
 */
export async function auditScreen(evaluate, sleep, screen) {
  const exceptions = EXCEPTIONS.filter(
    (e) => e.screen === undefined || e.screen.test(screen),
  ).map(({ kind, selector }) => ({ kind, selector }));
  await evaluate(IMAGES_IN);
  const drawnSo = exceptions
    .filter((e) => e.kind === "scale")
    .map((e) => e.selector);
  const sizes = async () => {
    const all = await evaluate(
      `(${lookAtPictures})(${JSON.stringify(drawnSo)})`,
    );
    return all
      .filter((p) => !p.excused)
      .map((p) => ({ kind: "scale", what: p.what, where: wrongSize(p) }))
      .filter((x) => x.where !== null);
  };
  const look = async () =>
    [
      ...(await evaluate(`(${lookAtPage})(${JSON.stringify(exceptions)})`)),
      ...(await sizes()),
    ].map((x) => ({ ...x, id: `${x.kind} ${x.what}` }));
  let found = await look();
  for (let i = 0; i < 2 && found.length > 0; i++) {
    await sleep(500);
    const again = await look();
    const before = new Set(found.map((x) => x.id));
    found = again.filter((x) => before.has(x.id));
  }
  return [...new Set(found.map((x) => `${x.kind}: ${x.what}, ${x.where}`))];
}
