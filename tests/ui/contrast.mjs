// The contrast of every word with what is drawn under it, for the painted
// screens (WCAG): the last picture or opaque ground before the word,
// averaged. Taken out of town-check.mjs by bead border_marches-bzc.322.7.
import { check, evaluate, H, W } from "./harness.mjs";

/** Every word in `stage` has a contrast of at least 4.5. */
export async function legible(name, stage = ".ps-stage") {
  const bad = await evaluate(`(async () => {
    const stage = document.querySelector(${JSON.stringify(stage)});
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const rgba = (t) => { const m = t.match(/[\\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
    const pictures = [...stage.querySelectorAll('img, canvas')];
    const pad = document.createElement('canvas');
    const ctx = pad.getContext('2d', { willReadFrequently: true });
    // A picture laid behind an element or round it: the tone of its middle.
    const urlOf = (css) => [css.borderImageSource, css.backgroundImage].map((v) => /url\\("([^"]+)"\\)/.exec(v)?.[1]).find((v) => v !== undefined);
    const tones = new Map();
    for (const e of [stage, ...stage.querySelectorAll('*')]) {
      const url = urlOf(getComputedStyle(e));
      if (url === undefined || tones.has(url)) continue;
      const i = new Image(); i.src = url; await i.decode();
      const [w, h] = [Math.ceil(i.width / 3), Math.ceil(i.height / 3)];
      pad.width = w; pad.height = h;
      ctx.drawImage(i, w, h, w, h, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      tones.set(url, [0, 1, 2].map((c) => { let sum = 0; for (let k = c; k < d.length; k += 4) sum += d[k]; return sum / (d.length / 4); }));
    }
    const under = (n, r) => {
      // An opaque colour, or the middle of a gradient's.
      const fill = (e) => {
        const css = getComputedStyle(e);
        const laid = tones.get(urlOf(css));
        if (laid !== undefined) return laid;
        const stops = (/gradient/.test(css.backgroundImage) ? css.backgroundImage.match(/rgba?\\([^)]*\\)/g) : [css.backgroundColor]).map(rgba);
        if (stops.some((c) => c[3] < 0.95)) return null;
        return [0, 1, 2].map((i) => stops.reduce((sum, c) => sum + c[i], 0) / stops.length);
      };
      let ground = n;
      while (ground !== stage && fill(ground) === null) ground = ground.parentElement;
      const solid = ground === stage ? null : fill(ground);
      const title = n.closest('.gm-modal-title') !== null;
      for (const p of pictures.toReversed()) {
        // The title is written over the whole scene, though it comes first.
        if (!title && !(p.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (solid !== null && !ground.contains(p)) continue;
        const b = p.getBoundingClientRect();
        if (b.width === 0 || r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom) continue;
        const k = (p.naturalWidth || p.width) / b.width;
        pad.width = Math.ceil(r.width); pad.height = Math.ceil(r.height);
        ctx.filter = getComputedStyle(p).filter;
        ctx.drawImage(p, (r.left - b.left) * k, (r.top - b.top) * k, r.width * k, r.height * k, 0, 0, pad.width, pad.height);
        const d = ctx.getImageData(0, 0, pad.width, pad.height).data;
        const sum = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i++) sum[i % 4] += d[i];
        if (sum[3] / (d.length / 4) < 240) continue;
        return sum.slice(0, 3).map((v) => v / (d.length / 4));
      }
      return solid;
    };
    const out = [];
    const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode.parentElement;
      if (walk.currentNode.textContent.trim() === '' || !n.checkVisibility({ visibilityProperty: true })) continue;
      // Words for screen readers alone stand in a box of a pixel.
      if (n.offsetWidth === 1) continue;
      const range = document.createRange(); range.selectNodeContents(walk.currentNode);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      const ground = under(n, r);
      const words = walk.currentNode.textContent.trim().slice(0, 30);
      if (ground === null) { out.push('"' + words + '" on nothing known'); continue; }
      let see = 1;
      for (let a = n; a !== stage; a = a.parentElement) see *= Number(getComputedStyle(a).opacity);
      const ink = rgba(getComputedStyle(n).color).slice(0, 3).map((v, i) => v * see + ground[i] * (1 - see));
      const [hi, lo] = [lum(ink), lum(ground)].sort((a, b) => b - a);
      const c = (hi + 0.05) / (lo + 0.05);
      if (c < 4.5 && n.closest('.tb-unasked, :disabled:not(.mu-act)') === null) out.push('"' + words + '" ' + c.toFixed(2));
      else if (n.closest('.tb-unasked, :disabled:not(.mu-act)') === null) window.__least = Math.min(window.__least ?? 99, c);
    }
    return out;
  })()`);
  check(bad.length === 0, `${name} ${W}x${H} contrast: ${bad.join("; ")}`);
}
