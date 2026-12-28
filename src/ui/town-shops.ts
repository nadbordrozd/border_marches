/**
 * The town's two shops, each a dialog over the panorama: the Tavern (hire a
 * hero, RULES_V2 5.4) and the Marketplace (trade resources).
 */
import { playSound } from "../audio/sound.ts";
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
import {
  findHeroDef,
  HIRE_COST,
  MAX_HEROES,
  type HeroDef,
} from "../data/players.ts";
import { button, el, modal, resourceIcon } from "./dom.ts";
import {
  bioText,
  heroFace,
  heroPortraitFrame,
  heroStory,
  specialBlock,
} from "./hero-portrait.ts";
import { setTip, tipCard } from "./tooltip.ts";
import type { TownHost } from "./town.ts";

/** At most this many heroes stand side by side in the tavern. */
export const TAVERN_ABREAST = 3;

/** One of the tavern's heroes, as its card shows them. */
interface TavernGuest {
  readonly def: HeroDef;
  /** "Warlord, level 1". */
  readonly rank: string;
  readonly retreated: boolean;
}

/**
 * A hero for hire (bead bzc.297): name, class and level, the large
 * portrait, the special with its rule, the life story, and Hire.
 */
export function tavernCard(guest: TavernGuest, hire: HTMLElement): HTMLElement {
  const { def } = guest;
  const story = heroStory(def.id);
  const card = el(
    "article.gm-tavern-hero",
    heroPortraitFrame(def.id, def.heroClass, "gm-tavern-portrait"),
    el(
      "div.gm-tavern-head",
      el("h3.gm-tavern-name", def.name),
      el("div.gm-tavern-rank", guest.rank),
      story === null ? null : specialBlock(story),
    ),
    story === null ? null : bioText(story),
    el(
      "div.gm-tavern-foot",
      el(
        "span.gm-tavern-army",
        guest.retreated
          ? "Retreated from a battle: comes back with a small starting army."
          : "Comes with a small starting army.",
      ),
      hire,
    ),
  );
  card.dataset["hero"] = def.id;
  return card;
}

/**
 * The tavern (RULES_V2 5.4): this week's offer and retreated heroes, each a
 * card of their own, side by side up to {@link TAVERN_ABREAST}; more than
 * that, a row of faces to choose whose card shows. Hiring closes the
 * dialog; `changed` re-renders the town behind it.
 */
export async function openTavern(
  host: TownHost,
  townId: string,
  changed: () => void,
): Promise<void> {
  let closeButton: HTMLButtonElement | null = null;
  /** Whose card shows when not all fit. */
  let shown: string | null = null;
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
    const guests = tavernOffer(state, town.owner).flatMap(
      (entry): TavernGuest[] => {
        const def = findHeroDef(entry.defId);
        if (def === undefined) return [];
        const known = state.heroes.find((h) => h.defId === entry.defId);
        return [
          {
            def,
            rank: `${getHeroClass(def.heroClass).name}, level ${known?.level ?? 1}`,
            retreated: entry.retreated,
          },
        ];
      },
    );
    if (guests.length === 0) {
      body.append(el("div.gm-dim", "Nobody this week. New faces next week."));
      return;
    }
    // Why nobody can be hired now: one line, the same for all of them.
    const reason = occupied
      ? "A hero stands in the town gate: move them out to hire another."
      : count >= MAX_HEROES
        ? `You have ${MAX_HEROES} heroes, the most you can lead.`
        : (player?.resources.gold ?? 0) < HIRE_COST
          ? `Hiring costs ${HIRE_COST} gold: more than you have.`
          : null;
    body.append(
      reason === null
        ? el(
            "p.gm-tavern-why",
            guests.length === 1
              ? "One hero is looking for work."
              : "These heroes are looking for work. Who shall it be?",
          )
        : el("p.gm-tavern-why.gm-tavern-no", reason),
    );
    const card = (guest: TavernGuest): HTMLElement => {
      const hire = button(
        `Hire (${HIRE_COST} gold)`,
        () => {
          if (host.run(hireHero(host.state(), townId, guest.def.id))) {
            playSound("recruit");
            changed();
            closeButton?.click();
          } else render();
        },
        "gm-btn gm-primary",
      );
      hire.disabled = reason !== null;
      setTip(
        hire,
        reason ??
          `Hiring costs ${HIRE_COST} gold; ${guest.def.name} appears in the town gate.`,
      );
      return tavernCard(guest, hire);
    };
    if (guests.length <= TAVERN_ABREAST) {
      const row = el("div.gm-tavern-row", ...guests.map(card));
      row.dataset["n"] = String(guests.length);
      body.append(row);
      return;
    }
    const chosen = guests.find((g) => g.def.id === shown) ?? guests[0];
    if (chosen === undefined) return;
    body.append(
      el(
        "div.gm-tavern-faces",
        ...guests.map((g) => {
          const face = el(
            "button.gm-tavern-face",
            heroFace({ defId: g.def.id, heroClass: g.def.heroClass }, 48),
          );
          face.type = "button";
          face.setAttribute("aria-label", `${g.def.name}, ${g.rank}`);
          face.setAttribute("aria-pressed", String(g === chosen));
          if (g === chosen) face.classList.add("gm-selected");
          setTip(face, () => tipCard(g.def.name, [], { subtitle: g.rank }));
          face.addEventListener("click", () => {
            shown = g.def.id;
            render();
          });
          return face;
        }),
      ),
    );
    const row = el("div.gm-tavern-row", card(chosen));
    row.dataset["n"] = "1";
    body.append(row);
  };
  render();
  await modal<undefined>({
    title: "Tavern",
    body,
    className: "gm-tavern-dialog",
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
