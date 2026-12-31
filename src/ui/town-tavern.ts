/**
 * The tavern (RULES_V2 5.4, bead border_marches-bzc.322.4): a painted room
 * with a hearth between two booths (docs/art/classes/ui.md). In each booth
 * a hero for hire sits under the lantern: the portrait, the name, the class
 * and level, and the contract with the special and the army that comes
 * along, sealed by one red plaque that hires. By the fire the innkeeper
 * says what stands in the way, retells the rumours the player has paid for,
 * and tells the life of the hero one looks at. More heroes than booths wait
 * on the rug as faces; a click seats one.
 */
import { playSound } from "../audio/sound.ts";
import {
  paintedUrl,
  TAVERN,
  type PaintedPicture,
} from "../assets/painted-ui.ts";
import { unitPortrait } from "../assets/unit-art.ts";
import {
  hireHero,
  openLeads,
  placeWords,
  tavernOffer,
} from "../core/game/index.ts";
import type { GameState } from "../core/game/index.ts";
import { getCreature } from "../data/creatures.ts";
import { getHeroClass } from "../data/hero.ts";
import {
  findHeroDef,
  HIRE_COST,
  MAX_HEROES,
  type HeroDef,
} from "../data/players.ts";
import { frameLoop } from "../render/frames.ts";
import { button, el, img, modal, resourceIcon } from "./dom.ts";
import {
  bioText,
  heroFace,
  heroPortraitFrame,
  heroStory,
  specialBlock,
} from "./hero-portrait.ts";
import { creatureTip } from "./info-tips.ts";
import { onMotionChange, reducedMotion } from "./motion.ts";
import { breathing, enterScene, painted } from "./painted-scene.ts";
import { fitTitle } from "./painted-book.ts";
import { setTip, tipCard } from "./tooltip.ts";
import { daysToGrowth } from "./town-dwellings.ts";
import type { TownHost } from "./town.ts";
import "./town-tavern.css";

/** The booths: at most this many heroes sit with their contracts. */
export const TAVERN_BOOTHS = 2;

/** One of the tavern's heroes. */
export interface TavernGuest {
  readonly def: HeroDef;
  /** "Warlord, level 1". */
  readonly rank: string;
  readonly retreated: boolean;
}

/** What the tavern shows: who is there, and why nobody can be hired. */
export interface TavernView {
  readonly guests: readonly TavernGuest[];
  readonly reason: string | null;
  /** What the innkeeper says while no hero is looked at, in paragraphs. */
  readonly talk: readonly string[];
}

/** Each people's word at the door. */
const WELCOME: Readonly<Record<string, string>> = {
  humans: "Boots off the rug, my lord. The rest is negotiable.",
  undead: "Come in, come in. Living guests pay in advance.",
  goblins: "What breaks, you bought. What explodes was free.",
  candy: "Sit by the fire! Not too close, dear, you will melt.",
  dwarves: "Mind the beam. It was measured for dwarves.",
  "lost-world": "Leave the big lizard outside. It ate the last stable.",
};

/**
 * The rumours `player` has been told and has not yet followed up, as an
 * innkeeper has them, newest first.
 */
export function tavernRumours(state: GameState, player: number): string[] {
  return [...openLeads(state, player)].reverse().map((lead) => {
    const where = placeWords(state, player, lead);
    return lead.w * lead.h === 1
      ? `They say a Marvel piece waits ${where}.`
      : `They say a cache lies buried ${where}.`;
  });
}

/** The state of the tavern of `townId`; null for a town nobody owns. */
export function tavernView(
  state: GameState,
  townId: string,
): TavernView | null {
  const town = state.towns[townId];
  if (town === undefined || town.owner === null) return null;
  const { owner } = town;
  const player = state.players.find((p) => p.id === owner);
  const obj = state.map.objects.find((o) => o.id === town.id);
  const occupied = state.heroes.some(
    (h) => h.alive && h.x === obj?.x && h.y === obj?.y,
  );
  const count = state.heroes.filter((h) => h.alive && h.owner === owner).length;
  const guests = tavernOffer(state, owner).flatMap((entry): TavernGuest[] => {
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
  });
  // Old companions first: they come back with all they have learnt.
  guests.sort((a, b) => Number(b.retreated) - Number(a.retreated));
  const reason =
    guests.length === 0
      ? null
      : occupied
        ? "A hero stands in the town gate: move them out to hire another."
        : count >= MAX_HEROES
          ? `You have ${MAX_HEROES} heroes, the most you can lead.`
          : (player?.resources.gold ?? 0) < HIRE_COST
            ? `Hiring costs ${HIRE_COST} gold: more than you have.`
            : null;
  const days = daysToGrowth(state.day);
  const news = `New faces come ${days === 1 ? "tomorrow" : `in ${days} days`}.`;
  const [rumour] = tavernRumours(state, owner);
  return {
    guests,
    reason,
    talk: [
      reason ??
        (guests.length === 0
          ? "Nobody is looking for work this week."
          : (WELCOME[town.faction] ?? "Come in, sit by the fire.")),
      ...(rumour !== undefined
        ? [rumour]
        : reason === null && guests.length > 0
          ? ["Curious who they are? Look at their pictures."]
          : []),
      news,
    ],
  };
}

/** The soldiers a hero brings: a picture and a number for each. */
function company(guest: TavernGuest): HTMLElement {
  const stacks = getHeroClass(guest.def.heroClass).startingArmy;
  const row = el(
    "div.tv-army",
    ...stacks.map(({ creature, count }) => {
      const c = getCreature(creature);
      const one = el(
        "span.tv-soldiers",
        img(unitPortrait(creature).key),
        el("b", String(count)),
      );
      one.setAttribute("aria-label", `${count} ${c.plural}`);
      return setTip(one, () => creatureTip(creature, count));
    }),
  );
  return row;
}

/**
 * A hero in a booth: portrait, name, class and level, and the contract:
 * the special with its rule, the army, and `hire`.
 */
export function tavernBooth(
  guest: TavernGuest,
  hire: HTMLElement,
): HTMLElement {
  const { def } = guest;
  const story = heroStory(def.id);
  const portrait = heroPortraitFrame(def.id, def.heroClass, "tv-portrait");
  portrait.tabIndex = 0;
  portrait.setAttribute("aria-label", `${def.name}: the innkeeper tells more`);
  const booth = el(
    "article.tv-booth",
    painted(TAVERN.frame, "tv-frame"),
    portrait,
    el("header.tv-name", el("h3", def.name), el("div.tv-rank", guest.rank)),
    el(
      "div.tv-contract",
      painted(TAVERN.contract, "tv-paper"),
      story === null ? null : specialBlock(story),
      company(guest),
    ),
    hire,
  );
  if (guest.retreated) {
    const back = el("span.tv-back", "Back from battle");
    setTip(back, () =>
      tipCard("Back from battle", [
        `${def.name} fled a battle and keeps level, skills and artifacts. The army is new.`,
      ]),
    );
    booth.append(back);
  }
  booth.dataset["hero"] = def.id;
  return booth;
}

/** The fire in the painted hearth, in stage pixels. */
const FIRE = { x: 430, y: 430, w: 140, h: 146 } as const;

/** The painted fire, alive while motion is on: its rows waver. */
function hearthFire(room: PaintedPicture): {
  root: HTMLElement;
  close: () => void;
} {
  const canvas = el("canvas.tv-fire.ps-img");
  canvas.width = FIRE.w;
  canvas.height = FIRE.h;
  const image = new Image();
  const draw = (time: number): void => {
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    ctx.clearRect(0, 0, FIRE.w, FIRE.h);
    for (let y = 0; y < FIRE.h; y++) {
      // The logs lie still; the tips of the flames go furthest.
      const loose = Math.max(0, 1 - y / (FIRE.h - 38));
      const shift = Math.round(
        (Math.sin(time / 170 + y / 9) + Math.sin(time / 97 + y / 5) * 0.6) *
          2.6 *
          loose,
      );
      ctx.drawImage(image, FIRE.x, FIRE.y + y, FIRE.w, 1, shift, y, FIRE.w, 1);
    }
  };
  let stop: (() => void) | null = null;
  let last = 0;
  const run = (): void => {
    stop?.();
    stop = null;
    canvas.hidden = reducedMotion();
    if (canvas.hidden) return;
    stop = frameLoop("the tavern's fire", (now) => {
      if (now - last < 80 || canvas.offsetParent === null) return;
      last = now;
      draw(now);
    });
  };
  image.addEventListener("load", run, { once: true });
  image.src = paintedUrl(room, import.meta.env.BASE_URL);
  const unwatch = onMotionChange(run);
  return {
    root: canvas,
    close: () => {
      unwatch();
      stop?.();
      stop = null;
    },
  };
}

/**
 * Opens the tavern of a town. Hiring closes it; `changed` re-renders the
 * town behind it.
 */
export async function openTavern(
  host: TownHost,
  townId: string,
  changed: () => void,
): Promise<void> {
  const town = host.state().towns[townId];
  if (town === undefined || town.owner === null) return;
  let closeButton: HTMLButtonElement | null = null;
  /** Who sits in the booths, left then right. */
  let seated: Array<string | undefined> = [];
  /** The booth the next face from the rug takes. */
  let next = 0;

  const speech = el("div.tv-speech");
  speech.setAttribute("role", "status");
  const purse = el("div.tv-purse");
  const seats = el("div.tv-seats");
  const fire = hearthFire(TAVERN.room);
  const body = el(
    "div.tv",
    painted(TAVERN.room, "tv-room"),
    fire.root,
    ...["tv-glow-fire", "tv-glow-left", "tv-glow-right"].map((c) =>
      el(`div.tv-glow.${c}`, el("i")),
    ),
    painted(TAVERN.speech, "tv-sheet"),
    speech,
    purse,
    breathing(() => painted(TAVERN.host), "tv-host"),
    seats,
  );

  const say = (...lines: ReadonlyArray<Node>): void => {
    speech.replaceChildren(...lines);
  };
  /** The innkeeper's own words, when no hero is looked at. */
  const greet = (view: TavernView): void => {
    speech.classList.toggle("tv-no", view.reason !== null);
    say(...view.talk.map((t) => el("p", t)));
  };
  /** The life of a hero, while the pointer or the focus is on them. */
  const tell = (view: TavernView, guest: TavernGuest, on: HTMLElement) => {
    const story = heroStory(guest.def.id);
    if (story === null || story.bio === "") return;
    const start = (): void => {
      speech.classList.remove("tv-no");
      say(el("h4", guest.def.name), bioText(story));
    };
    const end = (): void => {
      if (document.activeElement !== on) greet(view);
    };
    on.addEventListener("pointerenter", start);
    on.addEventListener("focus", start);
    on.addEventListener("click", start);
    on.addEventListener("pointerleave", end);
    on.addEventListener("blur", () => greet(view));
  };

  const render = (): void => {
    const view = tavernView(host.state(), townId);
    if (view === null) return;
    const { guests, reason } = view;
    const gold =
      host.state().players.find((p) => p.id === town.owner)?.resources.gold ??
      0;
    purse.replaceChildren(resourceIcon("gold"), el("b", String(gold)));
    purse.setAttribute("aria-label", `You have ${gold} gold`);
    const ids = guests.map((g) => g.def.id);
    seated = seated.filter((id) => id !== undefined && ids.includes(id));
    for (const id of ids)
      if (seated.length < TAVERN_BOOTHS && !seated.includes(id))
        seated.push(id);
    const booths = seated.flatMap((id, i): HTMLElement[] => {
      const guest = guests.find((g) => g.def.id === id);
      if (guest === undefined) return [];
      const hire = button(
        "",
        () => {
          if (host.run(hireHero(host.state(), townId, guest.def.id))) {
            playSound("recruit");
            changed();
            closeButton?.click();
          } else render();
        },
        "tv-hire",
      );
      hire.append(
        painted(TAVERN.hire),
        el(
          "span.tv-hire-word",
          "Hire",
          resourceIcon("gold"),
          String(HIRE_COST),
        ),
      );
      hire.setAttribute(
        "aria-label",
        `Hire ${guest.def.name}, ${HIRE_COST} gold`,
      );
      hire.disabled = reason !== null;
      setTip(
        hire,
        reason ?? `${guest.def.name} appears in the town gate with this army.`,
      );
      const booth = tavernBooth(guest, hire);
      booth.dataset["seat"] = String(i);
      const portrait = booth.querySelector<HTMLElement>(".tv-portrait");
      if (portrait !== null) tell(view, guest, portrait);
      return [booth];
    });
    const waiting = guests.filter((g) => !seated.includes(g.def.id));
    const rug = el(
      "div.tv-rug",
      ...waiting.map((g) => {
        const face = el(
          "button.tv-face",
          heroFace({ defId: g.def.id, heroClass: g.def.heroClass }, 48),
        );
        face.type = "button";
        face.setAttribute("aria-label", `${g.def.name}, ${g.rank}`);
        setTip(face, () =>
          tipCard(g.def.name, ["Click: offer them a seat."], {
            subtitle: g.rank,
          }),
        );
        face.addEventListener("click", () => {
          seated[next] = g.def.id;
          const seat = next;
          next = (next + 1) % TAVERN_BOOTHS;
          render();
          body
            .querySelector<HTMLElement>(`[data-seat="${seat}"] .tv-portrait`)
            ?.focus();
        });
        return face;
      }),
    );
    seats.replaceChildren(...booths, ...(waiting.length > 0 ? [rug] : []));
    greet(view);
  };
  render();
  let leave: () => void = () => undefined;
  await modal<undefined>({
    title: `Tavern of ${town.name}`,
    body,
    className: "gm-tavern-dialog",
    buttons: [{ label: "Close", value: undefined }],
    cancel: undefined,
    onOpen: (buttons) => {
      closeButton = buttons[0] ?? null;
      leave = enterScene(body, buttons[0], TAVERN.room, town.faction);
      fitTitle(body.closest(".ps-stage"));
    },
  });
  fire.close();
  leave();
}
