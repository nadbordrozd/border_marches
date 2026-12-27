/**
 * The town's two shops, each a dialog over the panorama: the Tavern (hire a
 * hero, RULES_V2 5.4) and the Marketplace (trade resources).
 */
import { namedHeroPortrait } from "../assets/unit-art.ts";
import { playSound } from "../audio/sound.ts";
import { specialtyText } from "../core/game/effects.ts";
import {
  hireHero,
  marketQuote,
  marketTrade,
  tavernOffer,
} from "../core/game/index.ts";
import type { ResourceId } from "../core/map/types.ts";
import {
  MARKET_BUY_PRICE,
  MARKET_SELL_PRICE,
  RESOURCE_IDS,
  RESOURCE_NAMES,
} from "../data/economy.ts";
import { getHeroClass } from "../data/hero.ts";
import { findHeroDef, HIRE_COST, MAX_HEROES } from "../data/players.ts";
import { button, el, img, modal, resourceIcon } from "./dom.ts";
import { setTip, tipCard } from "./tooltip.ts";
import type { TownHost } from "./town.ts";

/**
 * The tavern (RULES_V2 5.4): this week's offer and retreated heroes. Hiring
 * closes the dialog; `changed` re-renders the town behind it.
 */
export async function openTavern(
  host: TownHost,
  townId: string,
  changed: () => void,
): Promise<void> {
  let closeButton: HTMLButtonElement | null = null;
  const body = el("div.gm-tavern");
  const render = (): void => {
    body.replaceChildren();
    const state = host.state();
    const town = state.towns[townId];
    if (town === undefined || town.owner === null) return;
    const player = state.players.find((p) => p.id === town.owner);
    const obj = state.map.objects.find((o) => o.id === town.id);
    const occupied = state.heroes.some(
      (h) => h.alive && h.x === obj?.x && h.y === obj?.y,
    );
    const count = state.heroes.filter(
      (h) => h.alive && h.owner === town.owner,
    ).length;
    const offer = tavernOffer(state, town.owner);
    if (offer.length === 0) {
      body.append(el("div.gm-dim", "Nobody this week. New faces next week."));
    }
    // Why nobody can be hired now: one line, the same for all of them.
    const reason = occupied
      ? "A hero stands in the town gate: move them out to hire another."
      : count >= MAX_HEROES
        ? `You have ${MAX_HEROES} heroes, the most you can lead.`
        : (player?.resources.gold ?? 0) < HIRE_COST
          ? `Hiring costs ${HIRE_COST} gold: more than you have.`
          : null;
    if (reason !== null && offer.length > 0)
      body.append(el("p.gm-tavern-why", reason));
    for (const entry of offer) {
      const def = findHeroDef(entry.defId);
      if (def === undefined) continue;
      const known = state.heroes.find((h) => h.defId === entry.defId);
      const level = known?.level ?? 1;
      const hire = button(
        `Hire (${HIRE_COST} gold)`,
        () => {
          if (host.run(hireHero(host.state(), townId, entry.defId))) {
            playSound("recruit");
            changed();
            closeButton?.click();
          } else render();
        },
        "gm-btn gm-primary",
      );
      hire.disabled = reason !== null;
      if (reason !== null) hire.title = reason;
      const row = el(
        "div.gm-tavern-hero",
        img(
          namedHeroPortrait(entry.defId, def.heroClass).key,
          "gm-tavern-portrait",
        ),
        el(
          "div.gm-tavern-text",
          el("div.gm-tavern-name", def.name),
          el(
            "div.gm-dim",
            `${getHeroClass(def.heroClass).name}, level ${level}` +
              (entry.retreated ? " (retreated)" : ""),
          ),
          def.specialty !== undefined
            ? el("div.gm-tavern-spec", specialtyText(def.specialty))
            : null,
        ),
        hire,
      );
      setTip(row.querySelector(".gm-tavern-text") ?? row, () =>
        tipCard(
          def.name,
          [
            def.specialty !== undefined
              ? `Specialty: ${specialtyText(def.specialty)}`
              : null,
            entry.retreated
              ? "Retreated from a battle: comes back with the army left at home."
              : "Comes with a small starting army.",
            `Hiring costs ${HIRE_COST} gold; the hero appears in the town gate.`,
          ],
          {
            icon: img(namedHeroPortrait(entry.defId, def.heroClass).key),
            subtitle: `${getHeroClass(def.heroClass).name}, level ${level}`,
          },
        ),
      );
      body.append(row);
    }
  };
  render();
  await modal<undefined>({
    title: "Tavern",
    body,
    buttons: [{ label: "Close", value: undefined }],
    cancel: undefined,
    onOpen: (buttons) => {
      closeButton = buttons[0] ?? null;
    },
  });
}

/**
 * The marketplace: pick what to give and what to get, an amount, trade.
 * `traded` runs after each trade, so the town header's resource totals
 * behind the dialog stay current (bead xaj.18).
 */
export async function openMarket(
  host: TownHost,
  traded: () => void = () => {},
): Promise<void> {
  let give: ResourceId = "wood";
  let get: ResourceId = "gold";
  let amount = 1;
  const body = el("div.gm-market");
  const render = (): void => {
    const state = host.state();
    const player = state.players.find((p) => p.id === state.currentPlayer);
    if (player === undefined) return;
    const have = player.resources[give];
    amount = Math.max(0, Math.min(amount, have));
    body.replaceChildren();
    const column = (
      title: string,
      current: ResourceId,
      pick: (r: ResourceId) => void,
      price: (r: ResourceId) => string,
    ): HTMLElement => {
      const col = el("div.gm-market-col", el("h3", title));
      for (const r of RESOURCE_IDS) {
        const b = el(
          "button.gm-market-res",
          resourceIcon(r),
          el("span", RESOURCE_NAMES[r]),
          el("small", price(r)),
        );
        b.type = "button";
        if (r === current) b.classList.add("gm-selected");
        b.addEventListener("click", () => {
          pick(r);
          render();
        });
        col.append(b);
      }
      return col;
    };
    body.append(
      el(
        "div.gm-market-cols",
        column(
          "Give",
          give,
          (r) => {
            give = r;
            amount = 1;
            if (get === give) get = give === "gold" ? "wood" : "gold";
          },
          (r) =>
            r === "gold"
              ? `${player.resources[r]}`
              : `${player.resources[r]}, ${MARKET_SELL_PRICE[r]} gold each`,
        ),
        column(
          "Get",
          get,
          (r) => {
            get = r;
            if (get === give) give = get === "gold" ? "wood" : "gold";
          },
          (r) =>
            r === "gold"
              ? "for what you give"
              : `${MARKET_BUY_PRICE[r]} gold each`,
        ),
      ),
    );
    const slider = el("input.gm-slider");
    slider.type = "range";
    slider.min = "0";
    slider.max = String(have);
    slider.step = give === "gold" ? "50" : "1";
    slider.value = String(amount);
    const quote = marketQuote(give, amount, get);
    const summary = el(
      "div.gm-market-quote",
      `Give ${amount} ${RESOURCE_NAMES[give].toLowerCase()} for ${quote.receive} ${RESOURCE_NAMES[get].toLowerCase()}`,
      quote.change > 0 ? ` (+${quote.change} gold change)` : "",
    );
    slider.addEventListener("input", () => {
      amount = Number(slider.value);
      const q = marketQuote(give, amount, get);
      summary.textContent = `Give ${amount} ${RESOURCE_NAMES[give].toLowerCase()} for ${q.receive} ${RESOURCE_NAMES[get].toLowerCase()}${q.change > 0 ? ` (+${q.change} gold change)` : ""}`;
      trade.disabled = q.receive < 1;
    });
    const trade = button(
      "Trade",
      () => {
        const me = host.state().currentPlayer;
        if (host.run(marketTrade(host.state(), me, give, amount, get))) {
          playSound("gold");
          traded();
        }
        render();
      },
      "gm-btn gm-primary",
    );
    trade.disabled = quote.receive < 1;
    body.append(el("div.gm-market-amount", slider, trade), summary);
  };
  render();
  await modal<undefined>({
    title: "Marketplace",
    body,
    buttons: [{ label: "Done", value: undefined }],
    cancel: undefined,
  });
}
