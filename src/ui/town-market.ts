/**
 * The market (bead border_marches-bzc.322.12): a painted stall
 * (docs/art/classes/ui.md). On the left shelves lies what the player has, on
 * the right what the trader has, each with its price in what is being given;
 * between them the trader and the scales, whose pans fill as the amount on
 * the counter grows. The scroll says the bargain in one line, the slider how
 * much, the red plaque trades. It stays open; Escape leaves.
 */
import { playSound } from "../audio/sound.ts";
import {
  MARKET,
  MARKET_GOODS,
  marketAwning,
  MUSTER,
  paintedUrl,
  WAR_TABLE,
} from "../assets/painted-ui.ts";
import { marketQuote, marketTrade } from "../core/game/index.ts";
import type { ResourceId } from "../core/map/types.ts";
import {
  MARKET_BUY_PRICE,
  MARKET_SELL_PRICE,
  RESOURCE_IDS,
  RESOURCE_NAMES,
} from "../data/economy.ts";
import { frameLoop } from "../render/frames.ts";
import { bump, countUp, flyTo } from "./anim.ts";
import { button, el, modal, resourceIcon } from "./dom.ts";
import { onMotionChange, reducedMotion } from "./motion.ts";
import { fitTitle } from "./painted-book.ts";
import { breathing, enterScene, painted } from "./painted-scene.ts";
import { setTip, tipCard } from "./tooltip.ts";
import type { TownHost } from "./town.ts";
import "./muster.css";
import "./town-market.css";

const word = (r: ResourceId): string => RESOURCE_NAMES[r].toLowerCase();

/** A bargain at the stall: `give` of one thing for `receive` of another. */
export interface Bargain {
  readonly give: number;
  readonly receive: number;
  /** Gold handed back when the price does not come out even. */
  readonly change: number;
}

/**
 * The `n`-th bargain of `give` for `get`: the least that buys `n` of a
 * thing, or `n` pieces sold when it is gold that one gets.
 */
export function bargain(give: ResourceId, get: ResourceId, n: number): Bargain {
  const pay =
    get === "gold"
      ? n
      : Math.ceil((n * MARKET_BUY_PRICE[get]) / MARKET_SELL_PRICE[give]);
  return { give: pay, ...marketQuote(give, pay, get) };
}

/** How many such steps `have` of `give` is good for. */
export function mostBargains(
  give: ResourceId,
  get: ResourceId,
  have: number,
): number {
  return get === "gold" ? have : marketQuote(give, have, get).receive;
}

/** What one asks and one gets: the smallest whole deal, for the price tag. */
export function priceTag(give: ResourceId, get: ResourceId): Bargain {
  return bargain(give, get, 1);
}

/** Each people's trader has a word for the customer. */
const WELCOME: Readonly<Record<string, string>> = {
  humans: "Honest weights, my lord. I polished them myself.",
  undead: "The dead pay well. They have nobody left to spend it on.",
  goblins: "No, the scales are not on fire. That was yesterday.",
  candy: "Do not lick the merchandise, dear.",
  dwarves: "Weighed twice. A dwarf checked.",
  "lost-world": "Your lizard may look. It may not chew.",
};

/** How many pieces lie on a pan for `n` of a thing: a few, then a pile. */
export function panPile(n: number, r: ResourceId): number {
  const worth = r === "gold" ? n / 250 : n;
  return n < 1 ? 0 : worth <= 1 ? 1 : worth <= 3 ? 2 : worth <= 8 ? 3 : 5;
}

/** Where the pieces of a pile lie: three below, two on them. */
const PILE = [
  [0, 0],
  [-22, 0],
  [22, 0],
  [-11, -17],
  [11, -17],
] as const;

/** The scales, in pixels of their picture. */
const BEAM = { middle: 129, arm: 87, chains: 58, foot: 166 } as const;

interface Scales {
  readonly root: HTMLElement;
  /** Lays the bargain on the pans. */
  weigh(give: ResourceId, get: ResourceId, deal: Bargain | null): void;
  /** The pan of what one gets, for what flies off it. */
  readonly got: HTMLElement;
  close(): void;
}

/**
 * The brass scales: the beam tips by whole pixels, the pans go up and down
 * with it. An unpaid pan hangs high; a fair bargain levels them, and while
 * motion is on they swing a little before they come to rest.
 */
function scales(): Scales {
  const { w, h } = MARKET.scales;
  const canvas = el("canvas.ps-img");
  canvas.width = w;
  canvas.height = h;
  const left = el("span.mk-pan.mk-pan-give");
  const right = el("span.mk-pan.mk-pan-get");
  const root = el("div.mk-scales", canvas, left, right);
  const image = new Image();
  /** How far the right pan hangs below the left, now and at rest. */
  let tip = 0;
  let speed = 0;
  let rest = 0;
  let drawn = Number.NaN;
  const draw = (): void => {
    const t = Math.round(tip);
    if (t === drawn || !image.complete || image.naturalWidth === 0) return;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    drawn = t;
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const dx = x - BEAM.middle;
      const side = Math.sign(dx);
      const beam = Math.round(t * side * Math.min(1, Math.abs(dx) / BEAM.arm));
      // The pillar and its foot stand still between the pans.
      const pan = Math.abs(dx) > 32 ? t * side : 0;
      const part = (y: number, rows: number, by: number): void =>
        ctx.drawImage(image, x, y, 1, rows, x, y + by, 1, rows);
      part(BEAM.foot, h - BEAM.foot, 0);
      if (pan === 0) {
        part(0, BEAM.foot, beam);
        continue;
      }
      part(BEAM.chains, BEAM.foot - BEAM.chains, pan);
      part(0, BEAM.chains, beam);
    }
    left.style.translate = `0 ${-t}px`;
    right.style.translate = `0 ${t}px`;
  };
  image.addEventListener("load", draw, { once: true });
  image.src = paintedUrl(MARKET.scales, import.meta.env.BASE_URL);
  let stop: (() => void) | null = null;
  let last = 0;
  const run = (): void => {
    stop?.();
    stop = null;
    if (reducedMotion()) {
      tip = rest;
      draw();
      return;
    }
    stop = frameLoop("the market's scales", (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      speed += ((rest - tip) * 46 - speed * 3.4) * dt;
      tip += speed * dt;
      // A breath of air: they are never quite still.
      if (Math.abs(speed) < 0.4 && Math.abs(rest - tip) < 0.4)
        tip = rest + Math.sin(now / 900) * 0.62;
      draw();
    });
  };
  run();
  const unwatch = onMotionChange(run);
  const lay = (pan: HTMLElement, r: ResourceId, n: number): boolean => {
    const mark = `${r}${panPile(n, r)}`;
    if (pan.dataset["pile"] === mark) return false;
    pan.dataset["pile"] = mark;
    pan.replaceChildren(
      ...PILE.slice(0, panPile(n, r)).map(([x, y]) => {
        const one = resourceIcon(r);
        one.alt = "";
        one.removeAttribute("title");
        one.style.left = `${x}px`;
        one.style.top = `${y}px`;
        return one;
      }),
    );
    return true;
  };
  return {
    root,
    got: right,
    weigh(give, get, deal) {
      const a = lay(left, give, deal?.give ?? 0);
      const b = lay(right, get, deal?.receive ?? 1);
      rest = deal === null ? 7 : 0;
      if (a) speed -= 34;
      if (b) speed += 34;
      if (reducedMotion()) run();
    },
    close: () => {
      unwatch();
      stop?.();
      stop = null;
    },
  };
}

type Side = "give" | "get";

/**
 * Opens the market of `faction`'s town. `traded` runs after each trade, so
 * the town header's totals behind it stay current (bead xaj.18).
 */
export async function openMarket(
  host: TownHost,
  town: { readonly name: string; readonly faction: string },
  traded: () => void = () => {},
): Promise<void> {
  const owned = (): Readonly<Record<ResourceId, number>> | undefined => {
    const state = host.state();
    return state.players.find((p) => p.id === state.currentPlayer)?.resources;
  };
  let have = owned();
  if (have === undefined) return;
  let give: ResourceId = "wood";
  let get: ResourceId = "gold";
  let n = 1;

  const balance = scales();
  const trader = breathing(() => painted(MARKET.trader), "mk-trader");
  setTip(trader, () => tipCard("The trader", [WELCOME[town.faction] ?? ""]));

  // ------------------------------------------------------- the shelves
  const goods = new Map<string, HTMLButtonElement>();
  const counts = new Map<ResourceId, HTMLElement>();
  const shelf = (side: Side, r: ResourceId): HTMLButtonElement => {
    const plate = el("span.mk-plate");
    const b = el("button.mk-good", painted(MARKET_GOODS[r], "mk-heap"), plate);
    b.type = "button";
    b.dataset["side"] = side;
    b.dataset["resource"] = r;
    if (side === "give") {
      const count = el("b", String(have?.[r] ?? 0));
      counts.set(r, count);
      plate.append(count, ` ${word(r)}`);
    }
    b.addEventListener("click", () => choose(side, r));
    setTip(b, () =>
      tipCard(RESOURCE_NAMES[r], [
        side === "give"
          ? r === "gold"
            ? "Pay with gold."
            : `The trader pays ${MARKET_SELL_PRICE[r]} gold for one.`
          : r === "gold"
            ? "Sell what you give for gold."
            : `One costs ${MARKET_BUY_PRICE[r]} gold, or as much in other goods.`,
      ]),
    );
    goods.set(`${side}-${r}`, b);
    return b;
  };
  const rack = (side: Side, title: string): HTMLElement => {
    const box = el(
      "section.mk-rack",
      el("h3.mk-sign", title),
      ...RESOURCE_IDS.map((r) => shelf(side, r)),
    );
    box.dataset["side"] = side;
    return box;
  };

  // ------------------------------------------------------- the counter
  const deal = el("div.mk-deal");
  deal.setAttribute("role", "status");
  const slider = el("input.mu-slider");
  slider.type = "range";
  slider.min = "1";
  const step = (text: string, aria: string, to: () => number) => {
    const b = button(text, () => set(to()), "mu-step");
    b.setAttribute("aria-label", aria);
    return b;
  };
  const most = (): number => mostBargains(give, get, have?.[give] ?? 0);
  const minus = step("−", "Less", () => n - 1);
  const plus = step("+", "More", () => n + 1);
  const all = step("All", "As much as possible", most);
  all.classList.add("mu-most");
  const pick = el("div.mu-pick", minus, slider, plus, all);
  const why = el("p.mu-why");
  const sheet = el("section.mu-sheet", painted(MUSTER.sheet), deal, pick, why);
  const act = el(
    "button.mu-act.mk-act",
    painted(WAR_TABLE.start),
    el("span.mu-act-word", el("b", "Trade")),
  );
  act.type = "button";

  /** The price tags follow what is being given. */
  const tags = (): void => {
    for (const [key, b] of goods) {
      const [side, r] = key.split("-") as [Side, ResourceId];
      const on = r === (side === "give" ? give : get);
      b.classList.toggle("mk-on", on);
      b.setAttribute("aria-pressed", String(on));
      if (side === "give") {
        const none = (have?.[r] ?? 0) < 1;
        b.classList.toggle("mk-none", none);
        b.setAttribute("aria-label", `Give ${word(r)}: ${have?.[r] ?? 0}`);
        continue;
      }
      const plate = b.querySelector(".mk-plate");
      if (r === give) {
        plate?.replaceChildren(RESOURCE_NAMES[r]);
        b.setAttribute("aria-label", `Get ${word(r)} instead of giving it`);
        b.classList.add("mk-none");
        continue;
      }
      b.classList.remove("mk-none");
      const tag = priceTag(give, r);
      plate?.replaceChildren(
        el("b", String(tag.receive)),
        " for ",
        el("b", String(tag.give)),
        resourceIcon(give, "gm-cost-icon"),
      );
      b.setAttribute(
        "aria-label",
        `Get ${word(r)}: ${tag.receive} for ${tag.give} ${word(give)}`,
      );
    }
  };
  const show = (): void => {
    const max = most();
    n = Math.min(Math.max(1, n), Math.max(1, max));
    const now = bargain(give, get, n);
    const can = max >= 1;
    const side = (r: ResourceId, amount: number): HTMLElement =>
      el("span.mk-part", resourceIcon(r), el("b", String(amount)), word(r));
    deal.replaceChildren(
      side(give, now.give),
      el("span.mk-for", "→"),
      side(get, now.receive),
      ...(now.change > 0
        ? [el("span.mk-change", `and ${now.change} gold back`)]
        : []),
    );
    pick.hidden = !can;
    why.hidden = can;
    why.textContent = can
      ? ""
      : `You have ${have?.[give] ?? 0} ${word(give)}: too little for this.`;
    slider.max = String(Math.max(1, max));
    slider.value = String(n);
    slider.disabled = max <= 1;
    slider.style.setProperty(
      "--fill",
      `${max <= 1 ? 100 : (100 * (n - 1)) / (max - 1)}%`,
    );
    slider.setAttribute("aria-label", `How much ${word(get)} to get`);
    slider.setAttribute(
      "aria-valuetext",
      `${now.give} ${word(give)} for ${now.receive} ${word(get)}`,
    );
    minus.disabled = n <= 1;
    plus.disabled = n >= max;
    all.disabled = n >= max;
    act.disabled = !can;
    act.setAttribute(
      "aria-label",
      `Trade ${now.give} ${word(give)} for ${now.receive} ${word(get)}`,
    );
    balance.weigh(give, get, can ? now : null);
  };
  const set = (to: number): void => {
    n = to;
    show();
  };
  /** Choosing on one side what lies on the other swaps the two. */
  const choose = (side: Side, r: ResourceId): void => {
    if (r === (side === "give" ? give : get)) return;
    if (r === give || r === get) [give, get] = [get, give];
    else if (side === "give") give = r;
    else get = r;
    n = 1;
    tags();
    show();
  };
  slider.addEventListener("input", () => set(Number(slider.value)));

  const trade = (): void => {
    const now = bargain(give, get, n);
    const was = have;
    const me = host.state().currentPlayer;
    const done = host.run(marketTrade(host.state(), me, give, now.give, get));
    have = owned() ?? have;
    if (done) {
      playSound("gold");
      traded();
      const from = balance.got.getBoundingClientRect();
      const to = goods.get(`give-${get}`);
      if (to !== undefined)
        for (let i = 0; i < Math.max(1, panPile(now.receive, get)); i++)
          void flyTo(
            resourceIcon(get),
            { x: from.left + 14 * i - 24, y: from.top - 16 },
            to,
            460,
            i * 70,
          );
      for (const [r, node] of counts) {
        const [a, b] = [was?.[r] ?? 0, have?.[r] ?? 0];
        if (a === b) continue;
        bump(node);
        void countUp(node, a, b, 420);
      }
    }
    tags();
    show();
    // Nothing left to trade: the focus must not fall off the stall.
    if (act.disabled) goods.get(`give-${give}`)?.focus();
  };
  act.addEventListener("click", trade);

  const body = el(
    "div.gm-market.mk",
    painted(MARKET.stall, "mk-stall"),
    el("i.mk-glow"),
    trader,
    balance.root,
    rack("give", "You give"),
    rack("get", "You get"),
    el("i.mk-shade"),
    painted(marketAwning(town.faction), "mk-awning"),
    sheet,
    act,
  );
  body.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by === undefined || e.target === slider || most() < 1) return;
    e.preventDefault();
    set(n + by);
  });
  tags();
  show();
  let leave: () => void = () => undefined;
  await modal<undefined>({
    title: `Market of ${town.name}`,
    className: "gm-market-dialog",
    body,
    buttons: [{ label: "Done", value: undefined }],
    cancel: undefined,
    onOpen: ([close]) => {
      leave = enterScene(body, close, MARKET.stall, town.faction);
      fitTitle(body.closest(".ps-stage"));
      (act.disabled ? goods.get(`give-${give}`) : act)?.focus();
    },
  });
  balance.close();
  leave();
}
