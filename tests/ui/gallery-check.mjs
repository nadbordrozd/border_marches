// Screenshot tour of the main-menu gallery (bead border_marches-3nb). Not a
// simulation: it opens the menu, the gallery, and each tab in turn.
//
//   node tests/ui/gallery-check.mjs [--url=] [--out=] [--size=1280x800]
//
// The gallery shows every creature, hero, spell, artifact, skill, object and
// town building there is, so it is where a missing picture shows. Per tab: a
// screenshot, the number of entries, every <img> that failed to load (after
// scrolling the whole tab so lazy images load) and every entry drawn with a
// stand-in (its note): both fail. Also checks the search box and that Esc
// returns to the menu.
import {
  check,
  evaluate,
  fail,
  key,
  note,
  openMenu,
  run,
  shot,
  sleep,
  waitFor,
} from "./harness.mjs";

const TABS = [
  "creatures",
  "heroes",
  "spells",
  "artifacts",
  "skills",
  "objects",
  "towns",
  "other",
];

/** Scrolls the tab top to bottom so every lazy image loads; lists broken ones. */
const brokenImages = () =>
  evaluate(`(async () => {
    const body = document.querySelector('.gx-body');
    for (let y = 0; y <= body.scrollHeight; y += body.clientHeight / 2) {
      body.scrollTop = y;
      await new Promise((r) => setTimeout(r, 60));
    }
    const imgs = [...body.querySelectorAll('img')];
    await Promise.all(imgs.map((i) => i.complete ? null : new Promise((r) => {
      i.addEventListener('load', r, { once: true });
      i.addEventListener('error', r, { once: true });
      setTimeout(r, 3000);
    })));
    body.scrollTop = 0;
    return {
      images: imgs.length,
      broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0)
        .map((i) => i.getAttribute('src')),
    };
  })()`);

async function main() {
  await openMenu();
  await shot("gallery-menu");
  await evaluate("document.querySelector('.gm-menu-gallery').click()");
  await waitFor("document.querySelector('.gm-gallery .gx-card')", "gallery");

  for (const tab of TABS) {
    await evaluate(
      `document.querySelector('.gx-tab[data-tab="${tab}"]').click()`,
    );
    await waitFor(
      `document.querySelector('.gm-gallery').dataset.tab === '${tab}'`,
      `tab ${tab}`,
    );
    const imgs = await brokenImages();
    await sleep(250);
    const info = await evaluate(`({
      entries: Number(document.querySelector('.gm-gallery').dataset.entries),
      cards: document.querySelectorAll('.gx-card').length,
      sections: [...document.querySelectorAll('.gx-section-title')].map((h) => h.textContent),
      notes: [...document.querySelectorAll('.gx-note')].map(
        (n) => n.parentElement.querySelector('.gx-id').textContent + ': ' + n.textContent,
      ),
      overflowX: document.querySelector('.gx-body').scrollWidth > document.querySelector('.gx-body').clientWidth,
    })`);
    check(
      imgs.broken.length === 0,
      `${tab}: broken images ${imgs.broken.join(", ")}`,
    );
    check(
      info.cards === info.entries && info.cards > 0,
      `${tab}: ${info.cards} cards for ${info.entries} entries`,
    );
    // What is buried is never drawn; every other note is a stand-in.
    for (const n of info.notes.filter((x) => !x.includes(": Buried:")))
      fail(`${tab}: a stand-in picture, ${n}`);
    check(!info.overflowX, `${tab}: the list is wider than the window`);
    note(`${tab}: ${info.entries} entries, ${imgs.images} pictures`);
    await shot(`gallery-${tab}`);
  }

  // Search narrows the open tab; Esc returns to the menu.
  await evaluate(`document.querySelector('.gx-tab[data-tab="towns"]').click()`);
  await evaluate(`(() => {
    const s = document.querySelector('.gx-search');
    s.value = 'guild';
    s.dispatchEvent(new Event('input'));
  })()`);
  const found = await evaluate(
    "[...document.querySelectorAll('.gx-card')].filter((c) => !c.hidden).length",
  );
  check(found > 0 && found < 50, `searching "guild" leaves ${found} cards`);
  await shot("gallery-search");
  await evaluate("document.querySelector('.gx-body').scrollTop = 1100");
  await sleep(300);
  await shot("gallery-search-scrolled");
  await key("Escape");
  await waitFor(
    "!document.querySelector('.gm-gallery') && !document.querySelector('.gm-menu').hidden",
    "menu after Esc",
  );
}

await run("gallery", main);
