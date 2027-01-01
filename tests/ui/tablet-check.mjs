// Tablet check (bead border_marches-bzc.223): touch emulation at tablet
// sizes in both orientations, and a plain desktop, on the setup screen, the
// adventure map, a town and a battle. Not a simulation: one new game on a
// small seeded map and the battle debug route's hand-built battles; one hero
// step and three battle actions, all by scripted taps.
//
//   node tests/ui/tablet-check.mjs [--url=] [--out=<dir>]
//     [--size=1024x768t,...] [--only=setup,map,town,hero,battle]
//
// A size ending in "t" is a touch tablet (hasTouch, mobile, coarse
// pointer, device pixel ratio 2); without it a desktop with a mouse.
// Default: 1024x768t,768x1024t,1180x820t,820x1180t,1024x768,1280x800,
// 1440x900.
//
// Checks, by touch: the rotate card shows upright and only upright; the
// map and battle canvases match their box after a turn of the device (the
// backing store too); a tap on the map plans and a second tap walks; a
// long press pins the cell's card without planning; a drag pans and a
// pinch zooms; a tap on the battle field previews (nothing moves) and a
// second tap on the same target acts; a tap on another side of an enemy
// changes the attack's side; a long press opens a stack's details; the last
// blow brings the result, whose OK a tap closes; New game is on screen on
// the setup, without a save and with one (day 1 and day 100), for every
// map, faction and number of players; no button on any of them is smaller
// than 40 px. The setup's row of players (bead bzc.292), by touch and by
// mouse: a shield's seat and faction, a badge, a map's locks, the starts. By
// mouse: no rotate card in a narrow window, hover still shows the map card.
//
// Bead bzc.286, by touch: no screen, card or help shows a key badge or
// names a key, a click or a hover; a character typed into a text field
// changes nothing, a real key anywhere else (a DevTools key event) brings
// the badges and the key lists back; the volume sliders are 40 px tall and
// apart; the battle help fits without scrolling. Everywhere: the result's
// OK has the game's gold ring. By mouse: the badges are there from the start.
//
// Bead bzc.288, by touch and by mouse, on the Grand Tour demo map: a stack
// picked in the town, the meeting and on the hero sheet shows the split
// strip, which moves nothing and covers no slot; its slider and Half button
// set how many go, and a tap on a slot moves that many; part of a stack on
// another creature is refused and stays picked. The hero sheet with large
// numbers, every skill, feat and vow and the longest specials cuts off no
// text, overlaps nothing with Close and does not scroll, at every size,
// upright included. Spells (and M) while a spell is aimed cancels the aim
// and opens no book, on the map and in battle. In battle a tap or click
// during an animation skips it and gives no order, nor does a press that
// outlives the animation. With a keyboard the battle help still fits.
//
// Bead bzc.297, by touch and by mouse, on the Grand Tour: the hero sheet, the
// tavern (one and two heroes in the booths, more as faces on the rug), the
// meeting and the level-up window with the heroes of the longest life story,
// special, rule and name: every text whole, no part over another, nothing
// scrolls, the large portrait at 160x192.
//
// Headless system Chrome, muted (--mute-audio, ?mute=1).
import {
  TAG,
  evaluate,
  fail as failed,
  flags,
  freshTab,
  game,
  go as open,
  idle,
  note,
  openMenu,
  openNewGame,
  quiet,
  run,
  send,
  setSize,
  shot,
  sleep,
  tap as tapFor,
  touchAt,
  waitFor,
} from "./harness.mjs";

const fresh = async (size) => {
  await freshTab(size);
  await sleep(700);
};
const fail = (why) => failed(`${TAG}: ${why}`);
const check = (ok, what) => (ok ? note(`ok: ${what}`) : fail(what));
const go = async (search) => {
  await open(search);
  await sleep(400);
};
/** Device size, orientation and touch; the page re-lays out. */
async function emulate(w, h, touch) {
  await setSize({ w, h, touch });
  await sleep(700);
}

// ------------------------------------------------------------- input
const tap = (x, y, ms = 350) => tapFor(x, y, ms);
async function longPress(x, y, ms = 400) {
  await touchAt("touchStart", [[x, y]]);
  await sleep(750);
  await touchAt("touchEnd", []);
  await sleep(ms);
}
async function drag(x0, y0, x1, y1) {
  await touchAt("touchStart", [[x0, y0]]);
  for (let i = 1; i <= 8; i++) {
    await sleep(25);
    await touchAt("touchMove", [
      [x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8],
    ]);
  }
  await touchAt("touchEnd", []);
  await sleep(400);
}
async function pinch(cx, cy, from, to) {
  // One finger, then the second; lifted one at a time, as a hand does.
  await touchAt("touchStart", [[cx - from, cy]]);
  await sleep(30);
  await touchAt("touchStart", [
    [cx - from, cy],
    [cx + from, cy],
  ]);
  let d = from;
  for (let i = 1; i <= 8; i++) {
    d = from + ((to - from) * i) / 8;
    await sleep(30);
    await touchAt("touchMove", [
      [cx - d, cy],
      [cx + d, cy],
    ]);
  }
  await touchAt("touchEnd", [[cx - d, cy]]);
  await sleep(30);
  await touchAt("touchEnd", []);
  await sleep(400);
}
const mouseMove = async (x, y, ms = 400) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await sleep(ms);
};
async function mouseClick(x, y, ms = 400) {
  await mouseMove(x, y, 50);
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons: type === "mousePressed" ? 1 : 0,
      clickCount: 1,
    });
  await sleep(ms);
}

// ------------------------------------------------------------ checks
const rotateShown = () =>
  evaluate(
    "(() => { const r = document.getElementById('bm-rotate'); return !!r && getComputedStyle(r).display !== 'none'; })()",
  );
const touchMedia = () =>
  evaluate("matchMedia('(hover: none) and (pointer: coarse)').matches");
/** Canvas backing stores that do not match their box at this ratio. */
const canvasMismatch = (selector) =>
  evaluate(`(() => {
    const c = document.querySelector(${JSON.stringify(selector)});
    if (!c) return 'no canvas';
    const r = c.getBoundingClientRect();
    const dpr = devicePixelRatio || 1;
    const out = [];
    if (Math.abs(r.width - innerWidth) > innerWidth * 0.5) out.push('box ' + r.width + ' vs window ' + innerWidth);
    if (Math.abs(c.width - Math.round(r.width * dpr)) > 2 || Math.abs(c.height - Math.round(r.height * dpr)) > 2)
      out.push('backing ' + c.width + 'x' + c.height + ' for box ' + r.width + 'x' + r.height + ' @' + dpr);
    if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('box past the window');
    return out.join('; ');
  })()`);
/**
 * Buttons smaller than 40 px either way (touch target survey). With
 * `scroll`, buttons further down a scrolling screen are brought into view
 * and measured too.
 */
const smallTargets = (scroll = false) =>
  evaluate(`(() => {
    const out = [];
    for (const b of document.querySelectorAll('button, [role=button], summary, .gm-btn')) {
      if (${scroll}) b.scrollIntoView({ block: 'center' });
      const r = b.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (getComputedStyle(b).visibility === 'hidden') continue;
      // Covered by another screen (the map's panel under a town): skip.
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (top === null || !(b === top || b.contains(top) || top.contains(b))) continue;
      if (r.width < 40 || r.height < 40)
        out.push((b.getAttribute('aria-label') || b.textContent || b.className).trim().slice(0, 18) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
    return out;
  })()`);
/** Key badges on screen, and visible texts that name a key or the mouse. */
const KEY_RULE =
  /\b(?:[Rr]ight-|[Dd]ouble-|[Ss]hift-)?[Cc]lick\b|\b[Hh]over\b|\b[Pp]ress(?: [A-Z]\b| Space)|\bEsc\b|\bBackspace\b|\bEnter(?::| uses| to )|\([A-Z?]\)|⌫|⏎|↑/;
const KEY_TALK = KEY_RULE.source;
const badges = () =>
  evaluate(`[...document.querySelectorAll('.gm-kbd, .bm-act-key')]
    .filter((n) => n.getClientRects().length > 0).map((n) => n.textContent)`);
/**
 * No badge and no such text on the screen as it stands, nor in the card of
 * anything on it: every element with a card is right-clicked by script (the
 * event a long press sends) and its pinned card read.
 */
async function noKeys(where) {
  const list = await badges();
  const talk = await evaluate(`(() => {
    const bad = /${KEY_TALK}/;
    const out = new Set();
    const see = (text, from) => {
      for (const line of text.split("\\n")) if (bad.test(line)) out.add(from + line.trim().slice(0, 90));
    };
    see(document.body.innerText, '');
    let cards = 0;
    for (const n of [...document.querySelectorAll('[data-tip], [title], .bm-act-wrap')]) {
      if (n.getClientRects().length === 0) continue;
      const r = n.getBoundingClientRect();
      n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 3, clientY: r.y + 3 }));
      const pin = document.querySelector('#gm-tip-pin.gm-tip-on');
      if (pin === null) continue;
      cards++;
      see(pin.innerText, 'card: ');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
    return { cards, bad: [...out] };
  })()`);
  check(
    list.length === 0 && talk.bad.length === 0,
    `${where}: no keys, clicks or hovers, ${talk.cards} cards read${
      list.length > 0 ? `; badges ${list.join(" ")}` : ""
    }${talk.bad.length > 0 ? `; ${talk.bad.slice(0, 6).join(" | ")}` : ""}`,
  );
}
/** A key from a real keyboard (trusted, unlike a scripted KeyboardEvent). */
async function realKey(key) {
  const text = key.length === 1 ? { text: key } : {};
  await send("Input.dispatchKeyEvent", { type: "keyDown", key, ...text });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key });
  await sleep(200);
}
/** The volume sliders: 40 px tall, apart, and a finger moves them. */
async function sliders(where) {
  const boxes =
    await evaluate(`[...document.querySelectorAll('.gm-sound-slider')]
    .filter((n) => n.getClientRects().length > 0)
    .map((n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, v: Number(n.value) }; })`);
  const [a, b] = boxes;
  if (b === undefined) return fail(`${where}: no two sliders`);
  const gap = Math.max(b.x - (a.x + a.w), b.y - (a.y + a.h));
  check(
    boxes.every((r) => r.h >= 40 && r.w >= 90) && gap >= 8,
    `${where}: sliders ${boxes.map((r) => `${Math.round(r.w)}x${Math.round(r.h)}`).join(", ")}, ${Math.round(gap)} px apart`,
  );
  // At the bottom edge of the hit area, on the far side of its thumb.
  await tap(b.x + b.w * (b.v > 50 ? 0.25 : 0.75), b.y + b.h - 4);
  const now = await evaluate(
    "[...document.querySelectorAll('.gm-sound-slider')].filter((n) => n.getClientRects().length > 0).map((n) => Number(n.value))",
  );
  check(
    now[0] === a.v && now[1] !== b.v,
    `${where}: a tap on the second slider moves it alone (${b.v} to ${now[1]})`,
  );
}
/** The focused element's ring is the game's gold. */
async function goldRing(where) {
  const ring = await evaluate(`(() => {
    const s = getComputedStyle(document.activeElement);
    return document.activeElement.className + ' ' + s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor;
  })()`);
  check(
    / solid 2px rgb\(255, 224, 138\)$/.test(ring),
    `${where}: gold focus ring (${ring})`,
  );
}
const pinned = () =>
  evaluate(
    "(() => { const p = document.querySelector('#gm-tip-pin.gm-tip-on'); return p ? p.innerText.trim().slice(0, 60) : null; })()",
  );

// ------------------------------------------------------------- steps
const SETUP = "?mute=1&seed=4242&size=S&players=2&faction=humans";

/**
 * The war table as it stands: Start wholly on screen, nothing to scroll, and
 * no crest, name or story running out of its place, for every map, every
 * number of players of a random map and every faction of the first seat.
 * `what` names the state.
 */
async function setupFits(what) {
  const bad = await evaluate(`(async () => {
    const out = new Set();
    const table = document.querySelector('.wt');
    const row = document.querySelector('.seat-row');
    const start = document.querySelector('.wt-start');
    const see = async (name) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = start.getBoundingClientRect();
      if (r.height === 0 || r.top < 0 || r.bottom > innerHeight)
        out.add(name + ': Start at y ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' of ' + innerHeight);
      const s = table.querySelector('.wt-stage').getBoundingClientRect();
      if (s.top < 0 || s.left < 0 || s.bottom > innerHeight || s.right > innerWidth)
        out.add(name + ': the table is larger than the window');
      const cloth = document.querySelector('.wt-cloth').getBoundingClientRect();
      const lands = document.querySelector('.wt-lands').getBoundingClientRect();
      for (const n of row.querySelectorAll('.seat-shield, .seat-name')) {
        const s = n.getBoundingClientRect();
        if (s.width > 0 && (s.left < cloth.left || s.right > lands.left || s.bottom > cloth.bottom))
          out.add(name + ': ' + (n.textContent || 'a shield') + ' runs out of its place');
      }
      const line = document.querySelector('.wt-line');
      if (line.scrollWidth > line.clientWidth) out.add(name + ': the line "' + line.textContent + '" is cut');
      for (const n of document.querySelectorAll('.wt-story, .wt-random'))
        if (n.scrollHeight > n.clientHeight + 1) out.add(name + ': the scroll is too short');
    };
    const maps = [...document.querySelectorAll('.gm-map-choice')];
    const name = (b, s) => b.querySelector(s).textContent;
    await see('as opened');
    const cycle = async (where) => {
      for (let i = 0; i < 7; i++) {
        const crest = row.querySelector('.seat-crest');
        if (row.hidden) return see(where);
        crest.click();
        await see(where + ' + ' + name(crest, '.seat-name'));
      }
    };
    for (const m of maps) {
      m.click();
      await cycle(name(m, '.gm-map-name'));
    }
    maps[0].click();
    const size = (text) => [...document.querySelectorAll('.wt-size')].find((b) => b.textContent.startsWith(text)).click();
    size('Medium');
    for (const n of [3, 4]) {
      row.querySelector('.seat-more').click();
      await cycle(n + ' players');
    }
    if (row.querySelector('.seat-more') !== null) out.add('a fifth player is offered');
    row.querySelector('.seat-fewer').click();
    row.querySelector('.seat-fewer').click();
    if (row.querySelector('.seat-fewer') !== null) out.add('one player alone is offered');
    size('Small');
    return [...out];
  })()`);
  check(
    bad.length === 0,
    `setup ${what} fits for every map, faction and number of players${bad.length > 0 ? ` (${bad.length} misfits): ${bad.slice(0, 3).join("; ")}` : ""}`,
  );
}

/** Each seat as it shows, e.g. "undead you". */
const seats = () =>
  evaluate(`[...document.querySelectorAll('.seat')].map((n) =>
    n.dataset.faction + (n.classList.contains('seat-mine') ? ' you' : ''))`);
/** The middle of a seat's shield or badge. */
const seatPoint = (seat, part) =>
  evaluate(`(() => {
    const r = document.querySelectorAll('.seat ${part}')[${seat}].getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
/** The seats whose start is raised on the poster. */
const litStart = () =>
  evaluate(
    "[...document.querySelectorAll('.gm-start')].findIndex((n) => n.classList.contains('gm-start-lit'))",
  );

/**
 * The row of players (bead bzc.292), by the input of the device: a press on
 * another player's shield or badge takes the seat (bead bzc.321.37), one on
 * your own shield changes its faction;
 * a map's locks hold; the start of the seat in hand is raised on the map;
 * a demo map has no row.
 */
async function seatRow(size) {
  const CROWN = "?mute=1&seed=4242&map=quartered-crown";
  const open = async (search) => {
    await openNewGame(search);
    await sleep(400);
  };
  const at = async (seat, part, press) => {
    const p = await seatPoint(seat, part);
    await press(p.x, p.y);
    return (await seats()).join(", ");
  };
  const press = size.touch ? tap : mouseClick;
  const is = (got, want, what) =>
    check(got === want, `${what}${got === want ? "" : `: ${got}`}`);
  await open(`${CROWN}&factions=humans,goblins,lost-world,undead`);
  await shot("seats-4");
  const sizes = await evaluate(
    `[...document.querySelectorAll('.seat-crest, .seat-badge')].map((n) => { const r = n.getBoundingClientRect(); return Math.min(r.width, r.height); })`,
  );
  check(
    sizes.length === 8 && Math.min(...sizes) >= 44,
    `the shields and badges are at least 44 px (${Math.round(Math.min(...sizes))})`,
  );
  is(
    await at(1, ".seat-shield", press),
    "humans, goblins you, lost-world, undead",
    "the first press on another player's shield takes the seat",
  );
  is(
    await at(1, ".seat-shield", press),
    "humans, candy you, lost-world, undead",
    "the next one brings the next faction",
  );
  check((await litStart()) === 1, "and raises that seat's start on the map");
  // The faction pictures give the seat last touched its faction.
  const land = (faction) =>
    evaluate(`(() => {
      const r = document.querySelector('.wt-land[data-faction="${faction}"]').getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
  const give = async (faction) => {
    const p = await land(faction);
    await press(p.x, p.y);
    return (await seats()).join(", ");
  };
  is(
    await give("dwarves"),
    "humans, dwarves you, lost-world, undead",
    "a press on a faction's picture gives it to that seat",
  );
  await give("candy");
  is(
    await at(2, ".seat-badge", press),
    "humans, candy, lost-world you, undead",
    "a press on another seat's badge takes the seat, factions stay",
  );
  await shot("seats-taken");
  if (size.touch) {
    is(
      await at(0, ".seat-shield", longPress),
      "humans, candy, lost-world you, undead",
      "a long press changes nothing",
    );
    const card = await evaluate(
      "document.querySelector('#gm-tip-pin.gm-tip-on')?.innerText ?? ''",
    );
    check(
      /The Realm/.test(card) && !KEY_RULE.test(card),
      `and pins the faction's card (${card.split("\n")[0]})`,
    );
    await shot("seats-card");
    await tap(size.w / 2, 20);
  } else {
    const other = async (button, modifiers) => {
      const p = await seatPoint(1, ".seat-shield");
      for (const type of ["mousePressed", "mouseReleased"])
        await send("Input.dispatchMouseEvent", {
          type,
          ...p,
          button,
          modifiers,
          clickCount: 1,
        });
      await sleep(400);
      return (await seats())[1];
    };
    check(
      (await other("right", 0)) === "goblins" && (await pinned()) === null,
      "a right-click brings the faction before, and pins no card",
    );
    check((await other("left", 8)) === "undead", "and so does a Shift-click");
    check(/you/.test((await seats())[2]), "and neither takes the seat");
    const tip = await evaluate(`(() => {
      const t = document.querySelector('#gm-tip.gm-tip-on');
      if (!t) return null;
      const row = document.querySelector('.seat-row').getBoundingClientRect();
      const r = t.getBoundingClientRect();
      return { text: t.innerText, clear: r.right <= row.left || r.top >= row.bottom };
    })()`);
    check(
      /The Restless/.test(tip?.text ?? "") && (tip?.clear || size.w < 1000),
      "the card shows the new faction, clear of the row",
    );
    await shot("seats-card");
    await evaluate("document.querySelectorAll('.seat-crest')[3].focus()");
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      text: "\r",
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await sleep(300);
    check((await seats())[3] === "undead you", "Enter on a shield works too");
  }
  // Remembered for the next visit, on another map too.
  await open("?mute=1&seed=4242&size=M&players=3");
  check(
    (await seats()).length === 3 && /you/.test((await seats())[2]),
    `three players, and you keep your seat (${(await seats()).join(", ")})`,
  );
  await shot("seats-3");
  // A map's locks (none of the shipped maps has any): red is always the
  // goblins, purple always a computer.
  await open(
    `${CROWN}&factions=humans,undead,candy,dwarves&seat=1&locks=goblins,,,ai`,
  );
  const locked = "goblins, undead you, candy, dwarves";
  is((await seats()).join(", "), locked, "a map's locks hold from the start");
  is(await at(3, ".seat-badge", press), locked, "a locked seat stays");
  const red = "goblins you, undead, candy, dwarves";
  is(await at(0, ".seat-shield", press), red, "its faction may be fixed");
  is(await at(0, ".seat-shield", press), red, "a locked faction stays");
  is(await give("candy"), red, "a locked seat takes no picture's faction");
  check(
    (await evaluate(
      "[...document.querySelectorAll('.seat-lock, .seat-mark-lock')].filter((n) => n.getClientRects().length > 0).length",
    )) === 2,
    "each lock shows its padlock",
  );
  await shot("seats-locked");
  await openNewGame("?mute=1&map=grand-tour");
  check(
    await evaluate(
      "document.querySelector('.seat-row').getClientRects().length === 0",
    ),
    "a demo map has no row of players",
  );
  await shot("seats-demo");
  await evaluate("localStorage.clear()");
}

async function setupScreen(size) {
  await openMenu();
  await evaluate("localStorage.clear()");
  await openMenu();
  await sleep(700);
  await shot("title");
  const portrait = size.h > size.w;
  if (size.touch) {
    check(await touchMedia(), "the touch media query matches");
    check(
      (await rotateShown()) === portrait,
      portrait ? "rotate card shown upright" : "no rotate card sideways",
    );
  } else check(!(await rotateShown()), "no rotate card with a mouse");
  const small = async (what) => {
    if (!size.touch) return;
    const list = await smallTargets(true);
    if (list.length > 0)
      fail(`small touch targets on ${what}: ${list.slice(0, 8).join(", ")}`);
    else note(`ok: buttons on ${what} at least 40 px`);
  };
  if (!portrait) {
    await small("the title");
    await titleOptions(size);
  }
  // Upright the rotate card covers the page, which still fits under it.
  await openNewGame(SETUP);
  await sleep(400);
  await shot("setup");
  await setupFits("without a save");
  if (portrait) return;
  await small("the war table");
  if (size.touch) await noKeys("setup");
  await seatRow(size);
  // Two presses from the title to a new game.
  await openMenu();
  const press = size.touch ? tap : mouseClick;
  const middle = (selector) =>
    evaluate(`(() => {
      const r = document.querySelector('${selector}').getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
  const board = await middle(".gm-menu-new");
  await press(board.x, board.y);
  await waitFor("document.querySelector('.wt-start')", "the war table");
  await sleep(300);
  const start = await middle(".wt-start");
  await press(start.x, start.y);
  await waitFor("window.__bmGame", "adventure map", 60000);
  note("ok: two presses lead from the title into a game");
  // A new game saves itself; day 100 is the same save with its day changed.
  await idle();
  for (const day of [1, 100]) {
    await evaluate(`(() => {
      const raw = JSON.parse(localStorage.getItem('border-marches.save'));
      raw.state.day = ${day};
      localStorage.setItem('border-marches.save', JSON.stringify(raw));
    })()`);
    await openMenu();
    await sleep(700);
    const label = await evaluate(
      "document.querySelector('.gm-menu-continue')?.textContent ?? ''",
    );
    check(label === `Continue day ${day}`, `a save offers "${label}"`);
    await shot(`title-save-day${day}`);
    await small(`the title with a day ${day} save`);
  }
  await openNewGame();
  await sleep(300);
  await shot("setup-save");
}

/** The title's Options: sliders for a finger, and keys only with a keyboard. */
async function titleOptions(size) {
  const open = async () => {
    await evaluate("document.querySelector('.gm-menu-options').click()");
    await waitFor("document.querySelector('.tl-options')", "Options");
    await sleep(300);
  };
  await open();
  if (!size.touch) {
    check((await badges()).length >= 5, "Options shows the keys");
    await shot("title-options");
    await scriptKey("Escape");
    return;
  }
  check(
    !(await evaluate(
      "/\\bclick\\b|Space/i.test(document.querySelector('.tl-options').innerText)",
    )),
    "the Options' controls line speaks of touch",
  );
  await noKeys("options");
  await sliders("options");
  await shot("title-options");
  await scriptKey("Escape");
  // A character typed into the seed field may come from the on-screen
  // keyboard; one pressed anywhere else does not.
  await openNewGame(SETUP);
  await evaluate("document.querySelector('.wt-quill').click()");
  await realKey("7");
  check((await badges()).length === 0, "a key typed into a field is no key");
  await evaluate("document.activeElement.blur()");
  await realKey("z");
  await openMenu();
  await realKey("z");
  await open();
  check((await badges()).length >= 5, "a real key brings the Options' keys");
  await shot("title-options-keyboard");
  await scriptKey("Escape");
}

/** A free cell two or three steps from the selected hero. */
const FREE_CELL = `(() => {
  const g = window.__bmGame;
  const s = g.state();
  const h = s.heroes.find((x) => x.id === g.selectedHero());
  const free = (x, y) => {
    const c = s.map.cells[y * s.map.width + x];
    return c && c.obstacle === 'none' && c.terrain !== 'water' &&
      !s.map.objects.some((o) => (o.x === x && o.y === y) || o.blocked.some(([bx, by]) => bx === x && by === y)) &&
      !s.heroes.some((o) => o.alive && o.x === x && o.y === y);
  };
  for (const [dx, dy] of [[2,0],[0,2],[-2,0],[0,-2],[2,1],[1,2],[-2,1],[3,0],[0,3]]) {
    const x = h.x + dx, y = h.y + dy;
    if (free(x, y) && g.cellToClient(x, y)) return { x, y, hx: h.x, hy: h.y };
  }
  return null;
})()`;

const scriptKey = (key) =>
  evaluate(
    `window.dispatchEvent(new KeyboardEvent('keydown', {key: '${key}', bubbles: true}))`,
  );

/** The map's own screens and dialogs by touch: no keys, no clicks. */
async function mapDialogs() {
  await noKeys("map");
  for (const [key, name] of [
    ["i", "hero sheet"],
    ["k", "kingdom"],
    ["m", "spellbook"],
    ["o", "menu"],
    ["?", "help"],
  ]) {
    await scriptKey(key);
    await sleep(600);
    await noKeys(name);
    if (name === "menu") {
      // On a busy machine the box is still opening, its buttons a hair small.
      await waitFor(
        "document.getAnimations().every((a) => a.playState !== 'running' || !a.effect.target.closest('.gm-backdrop'))",
        "the menu to stand still",
      );
      const less = await smallTargets();
      check(less.length === 0, `menu buttons at least 40 px ${less}`);
      await sliders("menu");
    }
    await shot(`map-${name.replace(" ", "-")}`);
    await scriptKey("Escape");
    await sleep(400);
  }
}

async function mapScreen(size) {
  await go("?mute=1&seed=4242&size=S&players=2&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure map", 30000);
  await idle();
  await quiet();
  check(
    (await canvasMismatch(".gm-map")) === "",
    `map canvas fits: ${await canvasMismatch(".gm-map")}`,
  );
  await shot("map");
  if (size.touch) {
    // Before any input a touch device's status line says "tap".
    const first = await evaluate(
      "document.querySelector('.gm-hint-text')?.textContent ?? ''",
    );
    check(
      !/\bClick\b|\bclick\b/.test(first),
      `first status by touch: "${first}"`,
    );
    if (size.w > size.h) await mapDialogs();
  } else check((await badges()).length >= 8, "the map shows its key badges");
  if (!size.touch) {
    // Desktop unchanged: the mouse hovers a cell's card, a click plans and
    // a second click walks.
    const cell = await evaluate(FREE_CELL);
    if (cell === null) return fail("no free cell near the hero");
    const p = await game(`cellToClient(${cell.x}, ${cell.y})`);
    await mouseMove(p.x, p.y, 600);
    const hint = await evaluate(
      "document.querySelector('.gm-hint-text')?.textContent ?? ''",
    );
    check(/Walk|Move/i.test(hint), `mouse hover sets the status: "${hint}"`);
    await mouseClick(p.x, p.y, 600);
    const planned = await game("planned()");
    check(
      planned?.x === cell.x && planned?.y === cell.y,
      "a mouse click plans the walk",
    );
    const words = await evaluate(
      "document.querySelector('.gm-hint-text')?.textContent ?? ''",
    );
    check(!/Tap/.test(words), `mouse words stay "click": "${words}"`);
    await mouseClick(p.x, p.y, 300);
    await idle();
    const st = await game("state()");
    const hero = st.heroes.find((h) => h.x === cell.x && h.y === cell.y);
    check(hero !== undefined, "a second mouse click walks there");
    return;
  }
  if (size.h > size.w) return; // upright: the rotate card covers the map
  // A tap plans (preview) and a second tap walks (confirm).
  const cell = await evaluate(FREE_CELL);
  if (cell === null) return fail("no free cell near the hero");
  const p = await game(`cellToClient(${cell.x}, ${cell.y})`);
  await tap(p.x, p.y, 700);
  const planned = await game("planned()");
  let st = await game("state()");
  const moved = (s) =>
    !s.heroes.some((h) => h.x === cell.hx && h.y === cell.hy && h.alive);
  check(
    planned?.x === cell.x && planned?.y === cell.y && !moved(st),
    "first tap on the map plans the walk, the hero stays",
  );
  const hint = await evaluate(
    "document.querySelector('.gm-hint-text')?.textContent ?? ''",
  );
  check(/Tap again|Walk/i.test(hint), `the tap shows the status: "${hint}"`);
  await shot("map-tap-preview");
  await tap(p.x, p.y, 300);
  await idle();
  await sleep(500);
  st = await game("state()");
  check(
    st.heroes.some((h) => h.x === cell.x && h.y === cell.y),
    "second tap on the same cell walks there",
  );
  await shot("map-tap-confirm");
  // A long press on a cell with something on it pins its card, no plan.
  const tc = await evaluate(`(() => {
    const g = window.__bmGame;
    for (const t of g.targets()) {
      if (t.kind === 'monster') continue;
      const p = g.cellToClient(t.x, t.y);
      if (p && p.x > 40 && p.y > 40 && p.x < innerWidth * 0.7 && p.y < innerHeight - 80) return p;
    }
    return null;
  })()`);
  if (tc === null) note("skipped long press: no object on screen");
  else {
    const before = await game("planned()");
    await longPress(tc.x, tc.y, 500);
    const card = await pinned();
    const after = await game("planned()");
    check(
      card !== null && JSON.stringify(before) === JSON.stringify(after),
      `long press pins the card (${card}) and plans nothing`,
    );
    await shot("map-longpress");
    // A tap elsewhere closes the card and does nothing else.
    const away = await game(`cellToClient(${cell.x}, ${cell.y})`);
    await tap(away.x + 3, away.y + 3, 500);
    check(
      (await pinned()) === null &&
        JSON.stringify(await game("planned()")) === JSON.stringify(after),
      "a tap away closes the card and plans nothing",
    );
  }
  // One finger pans; two pinch the zoom.
  const a = await game(`cellToScreen(${cell.x}, ${cell.y})`);
  const plan0 = await game("planned()");
  await drag(size.w * 0.45, size.h * 0.45, size.w * 0.3, size.h * 0.35);
  const b = await game(`cellToScreen(${cell.x}, ${cell.y})`);
  check(
    Math.hypot(a.x - b.x, a.y - b.y) > 40 &&
      JSON.stringify(plan0) === JSON.stringify(await game("planned()")),
    `a one-finger drag pans (${Math.round(a.x - b.x)}, ${Math.round(a.y - b.y)}) and plans nothing`,
  );
  const z0 = await game("zoom()");
  await pinch(size.w * 0.4, size.h * 0.5, 60, 160);
  const z1 = await game("zoom()");
  check(z1 > z0, `spreading the fingers zooms in (${z0} -> ${z1})`);
  await pinch(size.w * 0.4, size.h * 0.5, 160, 60);
  const z2 = await game("zoom()");
  check(z2 < z1, `pinching the fingers together zooms out (${z1} -> ${z2})`);
  await shot("map-after-gestures");
  // After the gestures a tap still plans (no finger left stuck).
  const again = await evaluate(FREE_CELL);
  if (again !== null) {
    const q = await game(`cellToClient(${again.x}, ${again.y})`);
    await tap(q.x, q.y, 600);
    const pl = await game("planned()");
    check(
      pl?.x === again.x && pl?.y === again.y,
      "after pan and pinch a tap still plans",
    );
  }
  // Turn the device mid-session: upright then back.
  await emulate(size.h, size.w, true);
  check(await rotateShown(), "turned upright: the rotate card shows");
  check(
    (await canvasMismatch(".gm-map")) === "",
    `upright: map canvas fits ${await canvasMismatch(".gm-map")}`,
  );
  await shot("map-turned-upright");
  await emulate(size.w, size.h, true);
  check(!(await rotateShown()), "turned back: the rotate card is gone");
  check(
    (await canvasMismatch(".gm-map")) === "",
    `turned back: map canvas fits ${await canvasMismatch(".gm-map")}`,
  );
  await shot("map-turned-back");
  // Last on this page: a real key brings the badges back.
  check((await badges()).length === 0, "still no badges on the map");
  await realKey("z");
  // The commands are pictures, their keys in their cards (bead bzc.322.7): the
  // one badge in view is the plaque's.
  check(
    (await badges()).join() === "E",
    `a real key brings the plaque's badge: ${(await badges()).join()}`,
  );
  await scriptKey("?");
  await sleep(500);
  check(
    await evaluate(
      "document.querySelectorAll('.gm-help .hp-step').length === 6",
    ),
    "help opens on the six steps",
  );
  await evaluate("document.querySelector('.gm-help .sb-turn').click()");
  await sleep(600);
  check(
    /Keyboard[\s\S]*Walk the planned path/.test(
      await evaluate("document.querySelector('.gm-help')?.innerText"),
    ),
    "with a keyboard the leaf behind lists the keys",
  );
  await shot("map-keyboard");
  await scriptKey("Escape");
  await sleep(400);
  await go("?mute=1&seed=4242&size=S&players=2&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure map", 30000);
  await idle();
}

async function townScreen(size) {
  if (size.touch && size.h > size.w) return;
  const st = await game("state()");
  const town = Object.values(st.towns).find((t) => t.owner === 0);
  if (!town) return note("skipped town: none owned");
  await game(`openTown(${JSON.stringify(town.id)})`);
  await waitFor("document.querySelector('.gm-town')", "town");
  await sleep(800);
  await shot("town");
  if (size.touch) {
    await noKeys("town");
    const small = await smallTargets();
    if (small.length > 0)
      fail(`small touch targets in town: ${small.slice(0, 10).join(", ")}`);
    else note("ok: town buttons at least 40 px");
    const b = await evaluate(`(() => {
      const n = document.querySelector('.gm-town .gm-town-act');
      if (!n) return null;
      const r = n.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (b) {
      await longPress(b.x, b.y, 500);
      const card = await pinned();
      check(card !== null, `long press in town pins a card (${card})`);
      await shot("town-longpress");
      await tap(8, size.h - 8, 400);
    }
    // The two dialogs' own buttons (bead bzc.275).
    for (const k of ["b", "r"]) {
      const press = (name) =>
        evaluate(
          `window.dispatchEvent(new KeyboardEvent('keydown', {key: '${name}', bubbles: true}))`,
        );
      await press(k);
      await sleep(500);
      const what = k === "b" ? "build" : "recruit";
      await shot(`town-${what}`);
      const less = await smallTargets();
      if (less.length > 0)
        fail(`small touch targets in ${what}: ${less.slice(0, 10).join(", ")}`);
      else note(`ok: ${what} dialog buttons at least 40 px`);
      await noKeys(what);
      await press("Escape");
      await sleep(400);
    }
  }
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))",
  );
  await sleep(500);
}

/** A tap by touch, a click by mouse. */
const press = (size, p, ms = 350) =>
  size.touch ? tap(p.x, p.y, ms) : mouseClick(p.x, p.y, ms);
/** The box of the n-th element matching `selector`, centre first. */
async function boxOf(selector, n = 0) {
  const b = await evaluate(`(() => {
    const e = document.querySelectorAll(${JSON.stringify(selector)})[${n}];
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, left: r.x, top: r.y, w: r.width, h: r.height };
  })()`);
  if (b === null) throw new Error(`no ${selector} [${n}]`);
  return b;
}

/** The boxes of everything on the screen but the strip, to see a shift. */
const LAYOUT = `(() => [...document.querySelectorAll('.hs-army-slot, .gm-town-act, .gm-town-bar, .hs-sheet > *, .hs-meet > * > *, .gm-modal, .hs-cell, .hs-slot')]
  .filter((n) => !n.closest('.gm-split'))
  .map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); }).join(' '))()`;

/**
 * Splits a stack on one screen. `slot(row, i)` is a selector and index;
 * `army(row)` reads a row's stacks from the state as [creature, count].
 */
async function splitOn(size, name, from, empty, other, armies) {
  const slot = ([sel, i]) => boxOf(`${sel} .hs-army-slot`, i);
  const strip = () =>
    evaluate("document.querySelector('.gm-split-count')?.textContent ?? null");
  const before = await evaluate(armies);
  const total = before[from[2]][from[1]][1];
  const still = await evaluate(LAYOUT);
  await press(size, await slot(from));
  check(
    (await strip()) === `${total} of ${total}`,
    `${name}: a picked stack starts at all (${await strip()})`,
  );
  const covered = await evaluate(`(() => {
    const r = document.querySelector('.gm-split').getBoundingClientRect();
    const hits = [...document.querySelectorAll('.hs-army-slot')].filter((n) => {
      const s = n.getBoundingClientRect();
      return s.left < r.right && s.right > r.left && s.top < r.bottom && s.bottom > r.top;
    }).length;
    const small = [...document.querySelectorAll('.gm-split-slider, .gm-split-half')].filter((n) => n.getBoundingClientRect().height < 40).length;
    return { hits, small, out: r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight };
  })()`);
  check(
    covered.hits === 0 && covered.small === 0 && !covered.out,
    `${name}: the strip covers no slot, its parts are 40 px ${JSON.stringify(covered)}`,
  );
  check(
    (await evaluate(LAYOUT)) === still,
    `${name}: the strip moves nothing else`,
  );
  // The slider by finger, about a third along; then the Half button.
  const s = await boxOf(".gm-split-slider");
  await press(size, { x: s.left + s.w * 0.3, y: s.y });
  const some = Number((await strip()).split(" ")[0]);
  check(some > 1 && some < total, `${name}: the slider picks ${some}`);
  if (size.touch) await noKeys(`${name} split`);
  await shot(`split-${name}`);
  // Part of a stack does not swap with another creature: refused, kept.
  await press(size, await slot(other));
  const told = await evaluate(
    "[...document.querySelectorAll('.gm-toast')].some((n) => /whole stack/.test(n.textContent))",
  );
  check(
    told &&
      (await strip()) === `${some} of ${total}` &&
      JSON.stringify(await evaluate(armies)) === JSON.stringify(before),
    `${name}: a part on another creature is refused and stays picked`,
  );
  await press(size, await slot(empty));
  let now = await evaluate(armies);
  check(
    now[empty[2]][empty[1]]?.[1] === some &&
      now[from[2]][from[1]]?.[1] === total - some &&
      (await strip()) === null,
    `${name}: a tap moves ${some} of ${total} and the strip goes`,
  );
  // Back again with the slider untouched: all of it merges, as before.
  await press(size, await slot(empty));
  await press(size, await slot(from));
  now = await evaluate(armies);
  check(
    JSON.stringify(now) === JSON.stringify(before),
    `${name}: untouched, the whole stack merges back`,
  );
  await press(size, await slot(from));
  await press(size, await boxOf(".gm-split-half"));
  await press(size, await slot(empty));
  now = await evaluate(armies);
  check(
    now[empty[2]][empty[1]]?.[1] === Math.floor(total / 2),
    `${name}: Half moves ${Math.floor(total / 2)}`,
  );
}

/** The Grand Tour, its second hero moved beside the first and out of town. */
async function grandTour() {
  await go("?map=grand-tour&autostart=1&mute=1");
  await waitFor("window.__bmGame", "the Grand Tour", 40000);
  await idle();
  return evaluate(`(() => {
    const s = window.__bmGame.state();
    const own = s.heroes.filter((h) => h.owner === 0);
    const [a, b] = own;
    const free = (x, y) => {
      const c = s.map.cells[y * s.map.width + x];
      return c && c.obstacle === 'none' && c.terrain !== 'water' &&
        !s.map.objects.some((o) => (o.x === x && o.y === y) || o.blocked.some(([p, q]) => p === x && q === y));
    };
    for (const [dx, dy] of [[0,1],[1,1],[-1,1],[1,0],[-1,0],[0,-1],[1,-1],[-1,-1]])
      if (free(a.x + dx, a.y + dy)) { b.x = a.x + dx; b.y = a.y + dy; break; }
    // Two kinds of creature each, whoever the seed drew.
    a.army = [{ creature: 'squire', count: 14 }, { creature: 'longbowman', count: 5 }, null, null, null, null, null];
    b.army = [{ creature: 'skeleton', count: 12 }, { creature: 'ghoul', count: 3 }, null, null, null, null, null];
    const town = Object.values(s.towns).find((t) => t.owner === 0 && s.map.objects.some((o) => o.id === t.id && o.x === a.x && o.y === a.y));
    if (town) town.garrison = [{ creature: 'squire', count: 13 }, { creature: 'longbowman', count: 4 }, null, null, null, null, null];
    return { a: a.id, b: b.id, x: b.x, y: b.y, town: town?.id ?? null };
  })()`);
}

async function splitScreens(size) {
  if (size.touch && size.h > size.w) return;
  const at = await grandTour();
  if (at.town === null) return fail("the first hero stands in no town");
  const read = (hero, other) => `(() => {
    const s = window.__bmGame.state();
    const list = (army) => army.map((x) => x && [x.creature, x.count]);
    const hero = (id) => list(s.heroes.find((h) => h.id === id).army);
    return [hero(${JSON.stringify(hero)}), ${other}];
  })()`;
  await game(`selectHero(${JSON.stringify(at.a)})`);
  await game(`openTown(${JSON.stringify(at.town)})`);
  await waitFor("document.querySelector('.gm-town')", "town");
  await sleep(700);
  const G = '[data-army="garrison"]';
  const H = '[data-army="hero"]';
  await splitOn(
    size,
    "town",
    [G, 0, 1],
    [H, 3, 0],
    [H, 1, 0],
    read(at.a, `list(s.towns[${JSON.stringify(at.town)}].garrison)`),
  );
  await scriptKey("Escape");
  await sleep(500);
  await game(`click(${at.x}, ${at.y})`);
  await waitFor("document.querySelector('.hs-meet')", "meeting");
  await sleep(500);
  await splitOn(
    size,
    "meeting",
    [".hs-meet-left", 0, 0],
    [".hs-meet-right", 4, 1],
    [".hs-meet-right", 1, 1],
    read(at.a, `hero(${JSON.stringify(at.b)})`),
  );
  await scriptKey("Escape");
  await sleep(500);
  await game("key('i')");
  await waitFor("document.querySelector('.hs-sheet')", "hero sheet");
  await sleep(500);
  await splitOn(
    size,
    "hero-sheet",
    [".hs-sheet", 1, 0],
    [".hs-sheet", 5, 0],
    [".hs-sheet", 0, 0],
    read(at.a, "null"),
  );
  await scriptKey("Escape");
  await sleep(300);
}

/**
 * Page function: what is wrong with the open dialog `box`. Text cut off,
 * past its own tile or past the dialog; scrolling; two of `parts` over each
 * other; a large portrait at another size than 160x192.
 */
const WHOLE = `(box, tiles, parts) => {
  const out = new Set();
  const say = (n) => n.className.toString().split(' ')[0] + ' "' + n.textContent.trim().slice(0, 40) + '"';
  if (box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth)
    out.add('scrolls ' + (box.scrollHeight - box.clientHeight) + ' px down, ' + (box.scrollWidth - box.clientWidth) + ' px across');
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t !== null; t = walk.nextNode()) {
    const at = t.parentElement;
    if (t.textContent.trim() === '' || at.getClientRects().length === 0) continue;
    const what = t.textContent.trim();
    if (getComputedStyle(at).display !== 'inline' &&
      (at.scrollWidth > at.clientWidth + 1 || at.scrollHeight > at.clientHeight + 1))
      out.add('cut: ' + what);
    const range = document.createRange();
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    const tile = (at.closest(tiles) ?? box).getBoundingClientRect();
    if (r.left < tile.left - 0.5 || r.right > tile.right + 0.5 || r.top < tile.top - 1 || r.bottom > tile.bottom + 1)
      out.add('past its tile: ' + what);
  }
  const list = [...box.querySelectorAll(parts)].filter((n) => n.getClientRects().length > 0);
  for (const [i, a] of list.entries())
    for (const b of list.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const p = a.getBoundingClientRect();
      const q = b.getBoundingClientRect();
      if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1)
        out.add(say(a) + ' over ' + say(b));
    }
  for (const n of box.querySelectorAll('.hp-img')) {
    const r = n.getBoundingClientRect();
    if (r.width !== 160 || r.height !== 192 || n.naturalWidth !== 160) out.add('portrait at ' + r.width + 'x' + r.height);
  }
  return [...out];
}`;
/** Page expression: the named heroes with the most to say, longest first. */
const TALKERS = `(async () => {
  const { NAMED_HEROES } = await import('/src/data/classes.ts');
  const { specialtyText } = await import('/src/core/game/effects.ts');
  const all = Object.values(NAMED_HEROES);
  const top = (f) => [...all].sort((p, q) => f(q) - f(p))[0];
  const bio = (d) => d.bio.length;
  const rule = (d) => specialtyText(d.specialty).length;
  return [...new Set([
    top((d) => bio(d) + rule(d)), top(bio), top(rule),
    top((d) => d.special.length), top((d) => d.name.length),
    ...[...all].sort((p, q) => bio(q) + rule(q) - bio(p) - rule(p)),
  ])];
})()`;

/**
 * The hero sheet with large numbers: every skill, feat and vow, six at a
 * time, on the heroes with the most to say. No text is cut off, nothing
 * overlaps and nothing scrolls.
 */
async function heroSheetFits() {
  await grandTour();
  const bad = await evaluate(`(async () => {
    const { SKILLS } = await import('/src/data/skills.ts');
    const { FEATS } = await import('/src/data/feats.ts');
    const whole = ${WHOLE};
    const heroes = await ${TALKERS};
    const g = window.__bmGame;
    const h = g.state().heroes.find((x) => x.id === g.selectedHero());
    const all = (c) => Object.values(c);
    const skills = all(SKILLS).map((s) => s.id);
    const feats = all(FEATS).map((f) => f.id);
    Object.assign(h, { level: 30, xp: 234567, attack: 38, defense: 36, power: 40, lore: 40, mana: 388, mp: 8888, maxMp: 8888 });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = new Set();
    const rounds = Math.max(6, Math.ceil(Math.max(skills.length, feats.length) / 6));
    const six = (list, i) => Array.from({ length: 6 }, (_, k) => list[(i * 6 + k) % list.length]);
    for (let i = rounds - 1; i >= 0; i--) {
      h.defId = heroes[i].id;
      h.name = heroes[i].name;
      h.heroClass = heroes[i].heroClass;
      h.skills = six(skills, i).map((id) => ({ id, rank: 2 }));
      h.feats = six(feats, i);
      g.key('i');
      await wait(300);
      const box = document.querySelector('.hs-dialog');
      if (!box) { out.add('no sheet'); break; }
      for (const why of whole(box,
        '.hs-mini, .hs-pstat, .hs-xp, .gm-btn, .hs-book-btn, .gm-modal-title',
        '.gm-modal-buttons .gm-btn, .hs-name, .hs-class, .hs-story, .hs-pstat, .hs-mini, .hs-xp, .hs-tile, .hs-slot, .hs-grid, .hs-book-btn, .mw-open, .hs-army'))
        out.add(heroes[i].id + ': ' + why + (why.startsWith('scrolls') ? ' with ' + [...h.skills.map((x) => x.id), ...h.feats].join(' ')  : ''));
      // The special stands under the portrait; a tap opens the whole story.
      const story = box.querySelector('.hs-story');
      story.click();
      const card = [...document.querySelectorAll('.gm-tip')].map((n) => n.textContent).join(' ');
      if (!card.includes(heroes[i].bio) || !story.textContent.includes(heroes[i].special)) out.add(heroes[i].id + ': no story');
      // The first Escape closes the card, the next one the sheet.
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(60);
      if (i > 0) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(180);
      }
    }
    return { rounds, bad: [...out] };
  })()`);
  check(
    bad.bad.length === 0,
    `hero sheet: every text whole on ${bad.rounds} heroes, the special under the portrait, the story on its card${bad.bad.length > 0 ? `; ${bad.bad.slice(0, 8).join(" | ")}` : ""}`,
  );
  await shot("hero-sheet-large");
  await scriptKey("Escape");
  await sleep(300);
}

/**
 * The tavern, the meeting and the level-up window with the heroes who have
 * the most to say (bead bzc.297).
 */
async function storyScreens() {
  const at = await grandTour();
  const town = JSON.stringify(at.town);
  for (const n of [1, 2, 3, 5]) {
    const bad = await evaluate(`(async () => {
      const whole = ${WHOLE};
      const heroes = (await ${TALKERS}).slice(0, ${n});
      const s = structuredClone(window.__bmGame.state());
      const player = s.players.find((p) => p.id === s.towns[${town}].owner);
      const base = s.heroes[0];
      s.heroes = s.heroes.filter((h) => !heroes.some((d) => d.id === h.defId));
      player.tavern.offer = heroes.slice(0, Math.min(2, ${n} - (${n} > 2 ? 1 : 0))).map((d) => d.id);
      player.tavern.retreated = heroes.slice(player.tavern.offer.length).map((d, i) => {
        s.heroes.push({ ...structuredClone(base), id: 'back' + i, defId: d.id, name: d.name, heroClass: d.heroClass, alive: false, x: -1, y: -1, level: 12 });
        return { heroId: 'back' + i, refreshesLeft: 2 };
      });
      const { openTavern } = await import('/src/ui/town-shops.ts');
      void openTavern({ state: () => s, run: () => false }, ${town}, () => {});
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(500);
      const out = new Set();
      const box = document.querySelector('.gm-tavern-dialog');
      if (!box) return ['no tavern'];
      const look = () => {
        for (const why of whole(box, '.tv-speech, .tv-contract, .tv-name, .tv-hire, .tv-purse, .gm-modal-title',
          '.tv-portrait, .tv-name, .hp-special, .tv-army, .tv-hire, .tv-face, .tv-speech, .tv-purse')) out.add(why);
        const booths = [...box.querySelectorAll('.tv-booth')];
        for (const b of booths) {
          const d = heroes.find((x) => x.id === b.dataset.hero);
          b.querySelector('.tv-portrait').click();
          if (!b.textContent.includes(d.special)) out.add(d.id + ': no special');
          if (!box.querySelector('.tv-speech').textContent.includes(d.bio)) out.add(d.id + ': no story');
          for (const why of whole(box, '.tv-speech', '.tv-speech')) out.add(d.id + ' ' + why);
        }
        return booths.length;
      };
      const waiting = () => box.querySelectorAll('.tv-face').length;
      if (waiting() !== Math.max(0, ${n} - 2)) out.add(waiting() + ' faces');
      if (look() !== Math.min(2, ${n})) out.add('wrong number of booths');
      for (let i = 0; i < waiting(); i++) {
        const face = box.querySelectorAll('.tv-face')[i];
        const name = face.getAttribute('aria-label').split(',')[0];
        face.click();
        await wait(200);
        look();
        if (!box.querySelector('.tv-seats').textContent.includes(name)) out.add(name + ' got no seat');
      }
      return [...out];
    })()`);
    check(
      bad.length === 0,
      `tavern with ${n}: every text whole${bad.length > 0 ? `; ${bad.slice(0, 8).join(" | ")}` : ""}`,
    );
    await shot(`tavern-${n}`);
    await scriptKey("Escape");
    await sleep(300);
  }
  const meet = await evaluate(`(async () => {
    const whole = ${WHOLE};
    const heroes = await ${TALKERS};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const { openMeeting } = await import('/src/ui/meeting.ts');
    const out = new Set();
    for (let i = 4; i >= 0; i -= 2) {
      const s = structuredClone(window.__bmGame.state());
      const pair = [${JSON.stringify(at.a)}, ${JSON.stringify(at.b)}].map((id) => s.heroes.find((h) => h.id === id));
      pair.forEach((h, k) => {
        const d = heroes[i + k];
        Object.assign(h, { defId: d.id, name: d.name, heroClass: d.heroClass, level: 30, attack: 38, defense: 36, power: 40, lore: 40, mana: 388, mp: 3400, maxMp: 3400 });
        h.army = ['squire', 'longbowman', 'knight', 'friar', 'skeleton', 'ghoul', 'vampire'].map((creature, n) => ({ creature, count: 1025 + n * 111 }));
      });
      void openMeeting({ state: () => s, run: () => false }, pair[0].id, pair[1].id);
      await wait(500);
      const box = document.querySelector('.hs-meet-dialog');
      if (!box) return ['no meeting'];
      for (const why of whole(box, '.hs-meet-id, .hs-army-count, .hs-army-slot, .gm-btn, .hs-meet-head',
        '.gm-btn, .hp-frame, .hs-name, .hs-class, .hs-meet-special, .hs-meet-stats, .hs-meet-meters, .hs-army-slot, .hs-meet-items .hs-slot, .hs-meet-items .hs-cell, .hs-meet h3')) out.add(heroes[i].id + ': ' + why);
      if (i > 0) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(250);
      }
    }
    return [...out];
  })()`);
  check(
    meet.length === 0,
    `meeting: every text whole, nothing over another${meet.length > 0 ? `; ${meet.slice(0, 8).join(" | ")}` : ""}`,
  );
  await shot("meeting-large");
  await scriptKey("Escape");
  await sleep(300);
  const level = await evaluate(`(async () => {
    const whole = ${WHOLE};
    const heroes = await ${TALKERS};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const { levelUpDialog } = await import('/src/ui/level-up.ts');
    const { levelUpOffer } = await import('/src/core/game/index.ts');
    const out = new Set();
    for (const [i, d] of heroes.slice(0, 5).entries()) {
      const s = structuredClone(window.__bmGame.state());
      const h = s.heroes.find((x) => x.id === ${JSON.stringify(at.a)});
      Object.assign(h, { defId: d.id, name: d.name, heroClass: d.heroClass, level: 9, pendingLevelUps: 1, levelUpStep: i % 2 === 0 ? 'skill' : 'feat', attack: 38, defense: 36, power: 40, lore: 40 });
      const offer = levelUpOffer(s, h.id);
      if (offer === null) continue;
      void levelUpDialog(s, h, offer);
      await wait(1100);
      const box = document.querySelector('.lu-dialog');
      if (!box) return ['no level-up window'];
      for (const why of whole(box, '.lu-who, .lu-name, .lu-gain, .lu-more, .lu-stat', '.lu-frame, .lu-name, .lu-gain, .lu-stat, .lu-cell')) out.add(d.id + ': ' + why);
      if (i < 4) {
        box.querySelector('.lu-card').click();
        await wait(250);
      }
    }
    return [...out];
  })()`);
  check(
    level.length === 0,
    `level-up window: every text whole${level.length > 0 ? `; ${level.slice(0, 8).join(" | ")}` : ""}`,
  );
  await shot("level-up");
}

/** Spells, or M, while a spell is aimed on the map: only the aim ends. */
async function aimCancel(size) {
  if (size.touch && size.h > size.w) return;
  await go("?mute=1&seed=4242&size=S&players=2&faction=humans&autostart=1");
  await waitFor("window.__bmGame", "adventure map", 30000);
  await idle();
  await evaluate(`(() => {
    const g = window.__bmGame;
    const h = g.state().heroes.find((x) => x.id === g.selectedHero());
    h.pages.push('ask-the-dead');
    h.skills = [{ id: 'quietus', rank: 3 }];
    h.mana = 60;
  })()`);
  const hint = () =>
    evaluate("document.querySelector('.gm-hint-text')?.textContent ?? ''");
  const book = () =>
    evaluate(
      "document.querySelector('.gm-book-dialog, .gm-book-cell') !== null",
    );
  for (const how of ["the Spells button", "M"]) {
    const spells = async () => {
      if (how === "M") return scriptKey("m");
      const b = await evaluate(`(() => {
        const n = document.querySelector('[data-command="spells"]');
        const r = n.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      return press(size, b);
    };
    await spells();
    await waitFor("document.querySelector('.gm-book-cell')", "the book");
    await evaluate(`(() => {
      const cell = () => document.querySelector(".gm-book-cell[data-aim='map']:not(.gm-book-off)");
      if (!cell()) [...document.querySelectorAll('.sb-tab, .gm-book-tab')].find((t) => t.textContent.trim().startsWith('Adventure'))?.click();
      cell()?.click();
    })()`);
    await sleep(500);
    const aimed = await hint();
    await spells();
    await sleep(500);
    check(
      /^Ask the Dead:/.test(aimed) &&
        !/^Ask the Dead:/.test(await hint()) &&
        !(await book()),
      `${how} while aiming only cancels ("${aimed}")`,
    );
  }
}

/** The page point of hex (col, row), offset toward a side by (dx, dy). */
const hexPoint = (col, row, dx = 0, dy = 0) =>
  evaluate(`(async () => {
    const g = await import('/src/render/battle/geometry.ts');
    const c = document.querySelector('.bm-battle canvas');
    const r = c.getBoundingClientRect();
    const s = g.hexToStage({ col: ${col}, row: ${row} });
    const v = g.stageToView({ x: s.x + ${dx} * g.HEX_SIZE * 0.6, y: s.y + ${dy} * g.HEX_SIZE * 0.6 },
      { zoom: Number(c.dataset.zoom), x: Number(c.dataset.x), y: Number(c.dataset.y) });
    return { x: r.left + v.x, y: r.top + v.y };
  })()`);
/**
 * Page points on and around enemy `id` that a tap reads as an attack on it
 * from different sides (the screen's own pointer rules), one per side.
 */
const sideTaps = (id) =>
  evaluate(`(async () => {
    const g = await import('/src/render/battle/geometry.ts');
    const it = await import('/src/ui/battle/intent.ts');
    const b = await import('/src/core/battle/index.ts');
    const s = window.__bmBattle.state();
    const legal = it.indexLegalActions(b.legalActions(s));
    const c = document.querySelector('.bm-battle canvas');
    const r = c.getBoundingClientRect();
    const view = { zoom: Number(c.dataset.zoom), x: Number(c.dataset.x), y: Number(c.dataset.y) };
    const t = s.stacks.find((x) => x.id === ${JSON.stringify(id)});
    const ctr = g.hexToStage(t.hex);
    const out = new Map();
    for (let dy = -60; dy <= 30; dy += 6)
      for (let dx = -30; dx <= 30; dx += 6) {
        const p = { x: ctr.x + dx, y: ctr.y + dy };
        const at = window.__bmBattle.pointAt(p);
        const h = it.hoverIntent(s, legal, at.hex, at.pointer, true);
        if (h.kind !== 'attack' || h.action.type !== 'attack' || h.action.targetId !== t.id) continue;
        const key = JSON.stringify(h.action.from);
        if (out.has(key)) continue;
        const v = g.stageToView(p, view);
        out.set(key, { x: r.left + v.x, y: r.top + v.y, from: h.action.from });
      }
    return [...out.values()];
  })()`);
/** Two melee attacks on one enemy from different hexes, or null. */
const twoSided = (acts) => {
  for (const a of acts) {
    if (a.type !== "attack") continue;
    const b = acts.find(
      (x) =>
        x.type === "attack" &&
        x.targetId === a.targetId &&
        (x.from.col !== a.from.col || x.from.row !== a.from.row),
    );
    if (b) return [a, b];
  }
  return null;
};
const battle = (expr) => evaluate(`window.__bmBattle.${expr}`);
const legal = () =>
  evaluate(`(async () => {
    const b = await import('/src/core/battle/index.ts');
    return b.legalActions(window.__bmBattle.state());
  })()`);

async function battleScreen(size) {
  // By touch a hand-built battle whose first turn has an enemy to strike
  // from several sides (pinned by battle/touch-scenarios.test.ts); no AI
  // plays before it, so balance changes cannot take the attack away.
  await go(
    size.touch
      ? "?mute=1&view=battle&scenario=touch&steps=0&active=a0"
      : "?mute=1&view=battle&scenario=realm&steps=0",
  );
  await waitFor("window.__bmBattle", "battle", 30000);
  await sleep(2800);
  check(
    (await canvasMismatch(".bm-battle canvas")) === "",
    `battle canvas fits: ${await canvasMismatch(".bm-battle canvas")}`,
  );
  await shot("battle");
  if (size.touch && size.h > size.w) return;
  if (size.touch) {
    const small = await smallTargets();
    if (small.length > 0)
      fail(`small touch targets in battle: ${small.slice(0, 10).join(", ")}`);
    else note("ok: battle buttons at least 40 px");
    await noKeys("battle");
    // The bar's cards open on a real long press only.
    const bar = await evaluate(
      "[...document.querySelectorAll('.bm-act-wrap')].map((n) => { const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })",
    );
    const cards = [];
    for (const p of bar) {
      await longPress(p.x, p.y, 100);
      cards.push(
        await evaluate(
          "document.querySelector('#gm-tip-pin.gm-tip-on')?.innerText ?? ''",
        ),
      );
    }
    await shot("battle-bar-card");
    await tap(size.w / 2, 20);
    const named = cards.filter((t) => t === "" || KEY_RULE.test(t));
    check(
      bar.length >= 3 && named.length === 0,
      `the ${bar.length} cards of the action bar name no keys ${named.join(" | ")}`,
    );
    await scriptKey("b");
    await sleep(500);
    await noKeys("battle spellbook");
    await shot("battle-book");
    await scriptKey("Escape");
    await sleep(300);
  }
  if (!size.touch) {
    // The pictures carry no letters: the card on hover names the key.
    const book = await evaluate(
      `(() => { const r = document.querySelector('.bm-act[data-key="spells"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
    );
    await mouseMove(book.x, book.y, 400);
    const card = await evaluate(
      "document.querySelector('#gm-tip.gm-tip-on')?.innerText ?? ''",
    );
    check(/Spells \(B\)/.test(card), `a command's card names it and its key`);
    // Desktop unchanged: a mouse click on a lit hex moves at once.
    const acts = await legal();
    const mv = acts.find((a) => a.type === "move");
    if (!mv) return note("skipped: no move");
    const p = await hexPoint(mv.to.col, mv.to.row);
    await mouseMove(p.x, p.y, 300);
    await mouseClick(p.x, p.y, 2500);
    // Where it stands, not whose turn it is: Morale may give it another.
    const at = await battle(
      `state().stacks.find((x) => x.id === ${JSON.stringify(mv.stackId)}).hex`,
    );
    check(
      at.col === mv.to.col && at.row === mv.to.row,
      "a mouse click moves at once (no second click)",
    );
    return;
  }
  // An attack: the first tap previews the forecast, nothing happens.
  const pair = twoSided(await legal());
  if (pair !== null) {
    const [att] = pair;
    const st = await battle("state()");
    const sides = await sideTaps(att.targetId);
    if (sides.length < 2) return fail("no two tappable sides on the enemy");
    const [p1, p2] = sides;
    const id0 = st.activeStackId;
    await tap(p1.x, p1.y, 500);
    const armed1 = await battle("armed()");
    const tipShown = await evaluate(
      "(() => { const t = document.querySelector('.bm-tip'); return !!t && !t.hidden && t.textContent.trim() !== ''; })()",
    );
    check(
      armed1?.startsWith("attack:") &&
        (await battle("state().activeStackId")) === id0,
      `first tap on an enemy previews the attack (${armed1?.slice(0, 60)})`,
    );
    check(tipShown, "the damage forecast shows after the tap");
    const status = await evaluate(
      "document.querySelector('.bm-status-text')?.textContent ?? ''",
    );
    check(/tap again/.test(status), `status says tap again: "${status}"`);
    await shot("battle-attack-preview");
    // Another side of the same enemy: another preview.
    await tap(p2.x, p2.y, 500);
    const armed2 = await battle("armed()");
    check(
      armed2 !== null &&
        armed2 !== armed1 &&
        armed2.includes(JSON.stringify(p2.from)) &&
        (await battle("state().activeStackId")) === id0,
      `a tap on another side changes the attack's side to ${JSON.stringify(p2.from)} (preview again)`,
    );
    await shot("battle-attack-other-side");
    // A long press on the enemy opens its details and does not attack.
    await longPress(p2.x, p2.y, 600);
    const info = await evaluate(
      "(() => { const i = document.querySelector('.bm-info'); return !!i && !i.hidden; })()",
    );
    check(
      info && (await battle("state().activeStackId")) === id0,
      "a long press opens the stack's details and does not attack",
    );
    await shot("battle-longpress");
    // A tap on the field closes the details and does nothing else.
    await tap(p2.x, p2.y, 500);
    check(
      (await evaluate("document.querySelector('.bm-info')?.hidden ?? true")) &&
        (await battle("state().activeStackId")) === id0,
      "a tap closes the details and does not attack",
    );
    // The previewed side, tapped again: the attack goes from there.
    if ((await battle("armed()")) !== armed2) await tap(p2.x, p2.y, 500);
    await tap(p2.x, p2.y, 3500);
    check(
      (await battle("state().activeStackId")) !== id0,
      "second tap on the same side attacks",
    );
    await shot("battle-attack-done");
  } else fail("no enemy to attack from two sides in the hand-built battle");
  // A move: tap previews the path, tap again moves.
  await waitFor(
    "window.__bmBattle && window.__bmBattle.intent && !document.querySelector('.bm-debug-result')",
    "player turn",
  );
  await sleep(1500);
  const mv = (await legal()).find((a) => a.type === "move");
  if (mv) {
    const p = await hexPoint(mv.to.col, mv.to.row);
    const id0 = await battle("state().activeStackId");
    await tap(p.x, p.y, 500);
    check(
      (await battle("armed()"))?.startsWith("move:") &&
        (await battle("state().activeStackId")) === id0,
      "first tap on a hex previews the move",
    );
    await shot("battle-move-preview");
    await tap(p.x, p.y, 3000);
    check(
      (await battle("state().activeStackId")) !== id0,
      "second tap on the hex moves",
    );
  }
  // The help (?) lists the touch controls first.
  const help = await evaluate(`(() => {
    const b = document.querySelector('.bm-sys-help');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  if (help !== null) {
    await tap(help.x, help.y, 500);
    const text = await evaluate(
      "document.querySelector('.bm-help:not([hidden])')?.innerText ?? ''",
    );
    check(/Touch[\s\S]*Long-press/.test(text), "battle help lists touch");
    await noKeys("battle help");
    const over = () =>
      evaluate(
        "(() => { const h = document.querySelector('.bm-help'); return h.scrollHeight - h.clientHeight; })()",
      );
    check((await over()) <= 0, `battle help fits (${await over()} px over)`);
    await shot("battle-help");
    // A real key brings the bar's badges and the open list's keys.
    await realKey("z");
    const listed = await evaluate(
      "document.querySelector('.bm-help').innerText",
    );
    check(
      /Battle keys/.test(listed) && !/Buttons/.test(listed),
      "a real key brings the battle's badges and key list",
    );
    check((await over()) <= 0, `with keys it fits (${await over()} px over)`);
    await shot("battle-help-keyboard");
    await tap(help.x, help.y, 400);
  }
  // Turn the device mid-battle: upright then back.
  await emulate(size.h, size.w, true);
  check(await rotateShown(), "battle turned upright: the rotate card shows");
  await shot("battle-turned-upright");
  await emulate(size.w, size.h, true);
  await sleep(500);
  check(
    (await canvasMismatch(".bm-battle canvas")) === "",
    `battle turned back: canvas fits ${await canvasMismatch(".bm-battle canvas")}`,
  );
  await shot("battle-turned-back");
}

/**
 * Skipping an animation by a tap or a click: the press falls on a hex the
 * player's next stack could walk to, so an order would show in the state.
 */
async function skipScreen(size) {
  if (size.touch && size.h > size.w) return;
  for (const how of ["look", "tap", "held"]) await skipScene(size, how);
}

/** One scene of skipScreen. */
async function skipScene(size, how) {
  // Look and tap: the bowmen shoot and the squires are next. Held: the squires
  // defend, the ogres strike and the bowmen are next.
  const [first, next] = how === "held" ? ["a0", "a1"] : ["a1", "a0"];
  await go(`?mute=1&view=battle&scenario=touch&steps=0&active=${first}`);
  await waitFor("window.__bmBattle", "battle", 30000);
  await sleep(2800);
  // On a busy machine the short animation can end before the press arrives,
  // so it plays eight times as long here; only a skip ends it early.
  await evaluate(`(async () => {
    const { Animator } = await import('/src/ui/battle/animate.ts');
    const tween = Animator.prototype.tween;
    Animator.prototype.tween = function (ms, step) {
      return tween.call(this, ms * 8, step);
    };
  })()`);
  if (how !== "held") {
    const ogres = await battle("state().stacks.find((x) => x.id === 'd0')");
    const at = await hexPoint(ogres.hex.col, ogres.hex.row);
    if (size.touch) await press(size, at);
    await press(size, at, 0);
  } else await scriptKey("d");
  // Watched frame by frame: the animation is short, the press must be in it.
  const seen = await evaluate(`new Promise((done) => {
    const b = window.__bmBattle;
    const t0 = performance.now();
    const look = () => {
      if (b.animating() && b.state().activeStackId === '${next}') done(true);
      else if (performance.now() - t0 > 8000) done(false);
      else requestAnimationFrame(look);
    };
    look();
  })`);
  if (!seen)
    throw new Error(`timed out waiting for an animation before ${next}`);
  if (how === "look") {
    const text = await evaluate(
      "document.querySelector('.bm-status-text').textContent",
    );
    check(
      size.touch
        ? text === "Wait for the animation (tap skips it)"
        : text === "Wait for the animation (click or Space skips it)",
      `the hint during an animation: "${text}"`,
    );
    await shot("battle-animation", { audit: false });
    return;
  }
  const mv = (await legal()).find((a) => a.type === "move");
  const p = await hexPoint(mv.to.col, mv.to.row);
  const before = JSON.stringify(await battle("state()"));
  await evaluate(`(() => {
      window.__pressPlaying = null;
      addEventListener("pointerdown", () => {
        window.__pressPlaying = window.__bmBattle.animating();
      }, { capture: true, once: true });
    })()`);
  if (how === "tap") await press(size, p, 60);
  else {
    // The animation ends (here by Space) under the finger or the button.
    if (size.touch) await touchAt("touchStart", [[p.x, p.y]]);
    else {
      await mouseMove(p.x, p.y, 30);
      await send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: p.x,
        y: p.y,
        button: "left",
        buttons: 1,
        clickCount: 1,
      });
    }
    await scriptKey(" ");
    await sleep(80);
    if (size.touch) await touchAt("touchEnd", []);
    else
      await send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: p.x,
        y: p.y,
        button: "left",
        clickCount: 1,
      });
    await sleep(60);
  }
  const over = !(await battle("animating()"));
  const playing = await evaluate("window.__pressPlaying");
  await sleep(500);
  const quiet = await evaluate(
    "(document.querySelector('.bm-info')?.hidden ?? true) && window.__bmBattle.armed() === null",
  );
  check(
    playing &&
      over &&
      quiet &&
      JSON.stringify(await battle("state()")) === before,
    how === "tap"
      ? "a press during an animation skips it, gives no order and opens no card"
      : "a press that outlives the animation gives no order",
  );
  // The next press is an order again (by finger, its preview).
  await press(size, p, 600);
  check(
    size.touch
      ? (await battle("armed()"))?.startsWith("move:")
      : JSON.stringify(await battle("state()")) !== before,
    "the next press counts again",
  );
}

/**
 * A hero spell aimed in battle: the parchment lies over the commands, and its
 * red seal, or Spells by its key, ends the aim and opens nothing.
 */
async function battleAimCancel(size) {
  if (size.touch && size.h > size.w) return;
  await go("?mute=1&view=battle&scenario=realm&steps=0");
  await waitFor("window.__bmBattle", "battle", 30000);
  await sleep(2800);
  for (const how of ["the red seal", "B"]) {
    await press(size, await boxOf('.bm-actionbar [data-key="spells"]'));
    const name = await evaluate(`(() => {
      const list = [...document.querySelectorAll('.bm-book .sb-cell:not(.sb-off)')];
      for (const n of list) {
        n.click();
        if (window.__bmBattle.cast() !== null) return window.__bmBattle.cast().spell;
      }
      return null;
    })()`);
    if (name === null) return fail("no battle spell to aim");
    await sleep(300);
    if (how === "B") await scriptKey("b");
    else await press(size, await boxOf(".bm-cast .bm-strip-cancel"));
    await sleep(300);
    check(
      (await battle("cast()")) === null &&
        (await evaluate("document.querySelector('.bm-book').hidden")),
      `${how} while aiming ${name} in battle only cancels`,
    );
  }
}

/**
 * What happened (bzc.322.6): the scroll on the rail opens the last lines, L
 * and Escape close it; the niche names the stack whose turn it is.
 */
async function battleRail(size) {
  if (size.touch && size.h > size.w) return;
  await go("?mute=1&view=battle&scenario=realm&steps=0");
  await waitFor("window.__bmBattle", "battle", 30000);
  await sleep(2800);
  const name = await evaluate(
    "document.querySelector('.bm-active-name').textContent.trim()",
  );
  const first = await evaluate(
    "document.querySelector('.bm-q')?.getAttribute('aria-label') ?? ''",
  );
  check(
    name !== "" && first.includes(name),
    `the niche and the first banner are one stack ("${name}", "${first}")`,
  );
  // One act, so that there is something to tell.
  await press(size, await boxOf('.bm-actionbar [data-key="defend"]'));
  await sleep(2500);
  const log = () =>
    evaluate(
      "(() => { const n = document.querySelector('.bm-log'); return n && !n.hidden ? n.innerText.trim() : ''; })()",
    );
  await press(size, await boxOf(".bm-sys-log"));
  await sleep(300);
  const told = await log();
  check(
    told.length > 20 && !/Nothing yet/.test(told),
    `the scroll shows what happened ("${told.slice(0, 60)}")`,
  );
  await shot("battle-log");
  await scriptKey("Escape");
  await sleep(200);
  check((await log()) === "", "Escape puts it away");
  await scriptKey("l");
  await sleep(200);
  check((await log()) !== "", "L opens it");
  await scriptKey("l");
  await sleep(200);
  check((await log()) === "", "L closes it");
}

/** The last blow, then the result: its buttons, and OK by a tap. */
async function resultScreen(size) {
  if (size.h > size.w) return;
  await go("?mute=1&view=battle&scenario=last-blow&steps=0&active=a0");
  await waitFor("window.__bmBattle", "battle", 30000);
  await sleep(2800);
  if (size.touch) {
    const [side] = await sideTaps("d0");
    if (side === undefined) return fail("no last blow to strike");
    await tap(side.x, side.y, 500);
    await tap(side.x, side.y, 500);
  } else {
    const at = await battle("state().stacks.find((s) => s.id === 'd0').hex");
    const p = await hexPoint(at.col, at.row, -0.4, 0);
    await mouseClick(p.x, p.y);
  }
  await waitFor("document.querySelector('.bm-ok')", "battle result");
  await sleep(500);
  await shot("battle-result");
  await goldRing("battle result");
  if (!size.touch) return;
  await noKeys("battle result");
  const small = await smallTargets();
  if (small.length > 0)
    fail(`small touch targets on the result: ${small.slice(0, 10).join(", ")}`);
  else note("ok: result buttons at least 40 px");
  const ok = await evaluate(`(() => {
    const r = document.querySelector('.bm-ok').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  await tap(ok.x, ok.y, 800);
  check(
    await evaluate("document.querySelector('.bm-ok') === null"),
    "a tap on OK closes the result",
  );
}

async function narrowDesktop() {
  await emulate(700, 1000, false);
  await go("?mute=1");
  await waitFor("document.querySelector('.gm-menu')", "menu");
  check(!(await rotateShown()), "narrow desktop window: no rotate card");
}

async function main(sizes) {
  const only = (flags.only ?? "setup,map,town,hero,battle").split(",");
  for (const size of sizes) {
    await fresh(size);
    if (only.includes("setup")) await setupScreen(size);
    if (only.includes("map")) await mapScreen(size);
    if (only.includes("town")) await townScreen(size);
    if (only.includes("hero")) {
      await fresh(size);
      await splitScreens(size);
      await heroSheetFits();
      await storyScreens();
      await aimCancel(size);
    }
    if (only.includes("battle")) {
      await fresh(size);
      await battleScreen(size);
      await fresh(size);
      await skipScreen(size);
      await battleAimCancel(size);
      await battleRail(size);
      await resultScreen(size);
    }
    if (!size.touch) await narrowDesktop();
  }
}

await run("tablet", main, {
  sizes: "1024x768t,768x1024t,1180x820t,820x1180t,1024x768,1280x800,1440x900",
  limit: 1800,
});
