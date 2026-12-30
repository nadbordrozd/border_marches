/**
 * The gallery of the main menu (bead border_marches-3nb): every creature,
 * hero, spell, artifact, skill, feat, map object, town and building of the
 * game in tabs, each with its sprites at native size and enlarged (crisp
 * pixels), its name and its full card. The cards are the game's own hover
 * cards (src/ui/info-tips.ts, the hero screen's artifact text, the battle
 * condition and ground text), so the text is never written twice. The
 * entries come from src/ui/gallery-data.ts, built from the registries.
 *
 * Each tab has a search box over names and card text, and the creature,
 * spell and artifact tabs have filter chips (bead bzc.67: faction and tier,
 * school and tier, slot and rarity) under the tabs in the fixed header. The
 * cards' rules text uses the keyword renderer (bzc.46): keywords are
 * highlighted and their boxes follow the card, as beside an in-game
 * hover card, so the gallery doubles as the glossary. The tab, each tab's
 * search, chips and scroll position are kept for the session. Esc or Back
 * returns to the menu.
 */
import type { BattleState, Condition } from "../core/battle/index.ts";
import { conditionKind, groundKind } from "../core/battle/index.ts";
import { MAGIC_SECOND_STAT_TO } from "../core/game/hero.ts";
import { SUMMONED_CREATURES, isSpell, spellInfo } from "../core/magic/index.ts";
import { COMMANDS, HERO_CLASSES, NAMED_HEROES } from "../data/classes.ts";
import { getCreature, isCreatureId } from "../data/creatures.ts";
import {
  MARKET_BUY_PRICE,
  MARKET_SELL_PRICE,
  MINES,
  PICKUPS,
} from "../data/economy.ts";
import { SCHOOL_NAMES, STAT_NAMES, PRIMARY_STATS } from "../data/effects.ts";
import { findFaction } from "../data/factions.ts";
import { featNeeds, featsNeeding, findFeat } from "../data/feats.ts";
import {
  OBJECT_TYPES,
  RESET_TEXT,
  isObjectTypeId,
} from "../data/objectTypes.ts";
import { findSkill } from "../data/skills.ts";
import type { ResourceId } from "../core/map/types.ts";
import { decorationById } from "../assets/decorations.ts";
import { assetByKey } from "../assets/manifest.ts";
import { conditionTooltip, groundTooltip } from "./battle/grammar.ts";
import { button, el, img, kbd } from "./dom.ts";
import {
  GALLERY_TAB_IDS,
  galleryTab,
  galleryTabLabel,
  matchesFilters,
  tabEntries,
  type GalleryArt,
  type GalleryEntry,
  type GalleryFilter,
  type GalleryTabId,
} from "./gallery-data.ts";
import { bioText, heroStory, specialLine } from "./hero-portrait.ts";
import { itemTooltip } from "./hero-screen.ts";
import { iconElement } from "./icons.ts";
import { iconFor } from "../assets/icons.ts";
import { explainKeywords, type KeywordDef } from "../data/keywords.ts";
import {
  MAX_BOXES,
  SPELL_CARD,
  highlightKeywords,
  keywordBox,
  spellBoxes,
} from "./keywords.ts";
import { spellTip } from "./spell-card.ts";
import { abilityText, buildingTip, creatureTip } from "./info-tips.ts";
import { hideTip, tipCard, titleCard, type TipBody } from "./tooltip.ts";
import "./gallery.css";

/** Size the enlarged copy aims at: icons x4, portraits and sprites x2. */
const ENLARGED_PX = 128;
/** A figure wider than this takes a whole row of the grid. */
const WIDE_PX = 380;

/** Session memory: the open tab, and each tab's search, chips and scroll. */
let lastTab: GalleryTabId = "creatures";
const queries = new Map<GalleryTabId, string>();
const scrolls = new Map<GalleryTabId, number>();
const chosen = new Map<GalleryTabId, Map<string, Set<string>>>();
/** Whether the cards show their keyword boxes (a header toggle). */
let showKeywords = true;

/** A tab's chosen chips (created empty on first use). */
function chipsOf(tab: GalleryTabId): Map<string, Set<string>> {
  let sel = chosen.get(tab);
  if (sel === undefined) {
    sel = new Map();
    chosen.set(tab, sel);
  }
  return sel;
}

/** The enlarged scale of a picture of size w x h: 2 to 4. */
export function enlargedScale(w: number, h: number): number {
  return Math.max(2, Math.min(4, Math.floor(ENLARGED_PX / Math.max(w, h))));
}

function artSize(art: GalleryArt): { w: number; h: number } {
  if (art.type === "icon") {
    const { w, h } = iconFor(art.icon, art.id).asset;
    return { w, h };
  }
  const a = assetByKey(art.key);
  return { w: a.w, h: a.h };
}

function picture(art: GalleryArt, scale: number): HTMLElement {
  if (art.type === "icon") {
    // iconElement's scale counts 32 px boxes: a 64 px redraw at x1 is 2.
    const native = artSize(art).w / 32;
    const node = iconElement(art.icon, art.id, { scale: scale * native });
    node.removeAttribute("title");
    return node;
  }
  const image = img(art.key, "gx-img", scale);
  image.loading = "lazy";
  image.alt = art.label;
  return image;
}

/** One picture at native size and enlarged, with its label. */
function figure(art: GalleryArt): HTMLElement {
  const { w, h } = artSize(art);
  const scale = enlargedScale(w, h);
  const painting = art.type === "asset" && art.painting === true;
  const fig = el(
    "figure.gx-fig",
    el("div.gx-pics", painting ? null : picture(art, 1), picture(art, scale)),
    el(
      "figcaption",
      `${art.label} · ${w}x${h}, ${painting ? "" : "x1 and "}x${scale}`,
    ),
  );
  if (w + w * scale > WIDE_PX) fig.classList.add("gx-fig-wide");
  return fig;
}

// ------------------------------------------------------------ cards

function signedLine(label: string, value: string): HTMLElement {
  return el("div.gm-tip-line", el("b", `${label}: `), value);
}

/** A summoned creature (magic's, not recruited): the creature card's layout. */
function summonCard(id: string): TipBody {
  const def = Object.hasOwn(SUMMONED_CREATURES, id)
    ? SUMMONED_CREATURES[id]
    : undefined;
  if (def === undefined) return id;
  const stats = el("div.gm-tip-stats");
  stats.style.gridTemplateColumns = "auto auto auto auto";
  const pairs: Array<[string, number | string]> = [
    ["Attack", def.attack],
    ["Defense", def.defense],
    ["Damage", def.damage],
    ["Health", def.hp],
    ["Speed", def.speed],
    (def.shots ?? 0) > 0 ? ["Shots", def.shots ?? 0] : ["Melee", ""],
  ];
  for (const [k, v] of pairs) stats.append(el("span", k), el("b", String(v)));
  return tipCard(
    def.name ?? id,
    [
      stats,
      def.abilities.length === 0 ? null : el("div.gm-tip-section", "Abilities"),
      ...def.abilities.map((a) => {
        const t = abilityText(a);
        return el(
          "div.gm-tip-line",
          el("b.gm-tip-ability", t.name),
          t.text === "" ? "" : `: ${t.text}`,
        );
      }),
      el(
        "div.gm-tip-line.gm-tip-dim",
        "Summoned by spells only: never recruited, gone after the battle.",
      ),
    ],
    { subtitle: `Tier ${def.tier} · Summon` },
  );
}

function heroClassCard(id: string): TipBody {
  const cls = HERO_CLASSES[id];
  if (cls === undefined) return id;
  const command = COMMANDS[cls.command];
  const stats = el("div.gm-tip-stats");
  stats.style.gridTemplateColumns = "auto auto auto auto";
  for (const s of PRIMARY_STATS)
    stats.append(el("span", STAT_NAMES[s]), el("b", String(cls.stats[s])));
  const army = cls.startingArmy
    .map((a) =>
      isCreatureId(a.creature)
        ? `${a.count} ${getCreature(a.creature).plural}`
        : `${a.count} ${a.creature}`,
    )
    .join(", ");
  return tipCard(
    cls.name,
    [
      stats,
      signedLine(
        "Starting skills",
        cls.startingSkills.map((s) => findSkill(s)?.name ?? s).join(", "),
      ),
      cls.startingPage === undefined
        ? null
        : signedLine(
            "Starting page",
            isSpell(cls.startingPage)
              ? spellInfo(cls.startingPage).name
              : cls.startingPage,
          ),
      command === undefined
        ? null
        : el(
            "div.gm-tip-line",
            el("b.gm-tip-ability", `Command: ${command.name}`),
            `: ${command.text}`,
          ),
      signedLine("Starting army", army),
      el(
        "div.gm-tip-line.gm-tip-dim",
        `Native terrain: ${cls.nativeTerrain}. Level-up pattern: ${cls.pattern
          .map((s) => STAT_NAMES[s])
          .join(
            ", ",
          )}${cls.leaning === "magic" ? `; at every even level from 2 to ${MAGIC_SECOND_STAT_TO} also +1 Attack or +1 Defense in turn` : ""}.`,
      ),
    ],
    {
      subtitle: `${cls.leaning === "might" ? "Might" : "Magic"} class · ${findFaction(cls.faction)?.name ?? cls.faction}`,
    },
  );
}

function heroCard(id: string): TipBody {
  const hero = NAMED_HEROES.find((h) => h.id === id);
  if (hero === undefined) return id;
  const cls = HERO_CLASSES[hero.heroClass];
  const story = heroStory(id);
  const bio = story === null ? null : bioText(story);
  if (bio !== null) bio.dataset["kwSkip"] = "";
  return tipCard(
    hero.name,
    [
      story === null ? null : specialLine(story),
      bio,
      cls === undefined
        ? null
        : el(
            "div.gm-tip-line.gm-tip-dim",
            `Command: ${COMMANDS[cls.command]?.name ?? cls.command}. Starts with ${cls.startingSkills
              .map((s) => findSkill(s)?.name ?? s)
              .join(" and ")}.`,
          ),
    ],
    {
      subtitle: `${cls?.name ?? hero.heroClass} · ${findFaction(hero.faction)?.name ?? hero.faction}`,
    },
  );
}

const RANK_NAMES = ["Basic", "Advanced", "Expert"] as const;

function skillCard(id: string): TipBody {
  const def = findSkill(id);
  if (def === undefined) return id;
  const family = `${def.family[0]?.toUpperCase()}${def.family.slice(1)} skill`;
  const opens = featsNeeding(def.id).map((f) => `${f.name} (${featNeeds(f)})`);
  return tipCard(
    def.name,
    [
      ...def.ranks.map((r, i) =>
        el(
          "div.gm-tip-line",
          el("b", `${RANK_NAMES[i] ?? `Rank ${i + 1}`}: `),
          r.text,
        ),
      ),
      opens.length === 0
        ? null
        : el(
            "div.gm-tip-line.gm-tip-dim",
            `Opens the feat${opens.length === 1 ? "" : "s"} ${opens.join(", ")}.`,
          ),
    ],
    {
      subtitle:
        def.school === undefined
          ? family
          : `${family} · ${SCHOOL_NAMES[def.school]}`,
    },
  );
}

function featCard(id: string): TipBody {
  const def = findFeat(id);
  if (def === undefined) return id;
  const vow = def.restrictionText !== undefined;
  return tipCard(
    def.name,
    [
      def.text,
      vow
        ? el(
            "div.gm-tip-line.gm-tip-bad",
            `Restriction: ${def.restrictionText ?? ""}`,
          )
        : null,
      def.tags.length === 0
        ? null
        : el(
            "div.gm-tip-line.gm-tip-dim",
            def.needs !== undefined
              ? `Offered only to a hero with ${featNeeds(def)}.`
              : `Offered more to heroes with ${def.tags
                  .map((t) => findSkill(t)?.name ?? t)
                  .join(", ")}.`,
          ),
    ],
    { subtitle: vow ? "Vow" : "Feat" },
  );
}

function objectCard(id: string): TipBody {
  if (!isObjectTypeId(id)) return id;
  const def = OBJECT_TYPES[id];
  return tipCard(
    def.name,
    [
      def.text,
      el("div.gm-tip-line.gm-tip-dim", RESET_TEXT[def.reset]),
      el(
        "div.gm-tip-line.gm-tip-dim",
        [
          `Footprint ${def.w}x${def.h}`,
          def.value > 0 ? `value ${def.value} gold` : null,
          def.terrain.length > 0 ? `prefers ${def.terrain.join(", ")}` : null,
          def.vanishes ? "removed once used" : null,
          def.stretch ? "stretch content" : null,
        ]
          .filter((x) => x !== null)
          .join(" · "),
      ),
    ],
    { subtitle: `Map ${def.kind}` },
  );
}

const TERRAIN_NAMES: Readonly<Record<string, string>> = {
  grass: "Grass",
  jungle: "Jungle",
  steppe: "Steppe",
  badlands: "Badlands",
  wasteland: "Wasteland",
  volcanic: "Volcanic ground",
  snow: "Snow",
  sand: "Sand",
  frosting: "Chocolate",
  swamp: "Swamp",
};

function decorationCard(id: string): TipBody {
  const d = decorationById(id);
  if (d === undefined) return id;
  return tipCard(
    d.name,
    [
      d.text,
      el(
        "div.gm-tip-line.gm-tip-dim",
        [
          d.passable
            ? "Heroes walk over it"
            : `Blocks the way · ${d.cols} cell${d.cols === 1 ? "" : "s"}`,
          `on ${d.terrains.map((t) => TERRAIN_NAMES[t] ?? t).join(", ")}`,
        ].join(" · "),
      ),
    ],
    { subtitle: d.passable ? "Decoration" : "Prop" },
  );
}

function townCard(faction: string): TipBody {
  const f = findFaction(faction);
  if (f === undefined || f.town === null) return faction;
  const garrison = f.town.neutralGarrison
    .map((g) =>
      isCreatureId(g.creature)
        ? `${g.count} ${getCreature(g.creature).plural}`
        : `${g.count} ${g.creature}`,
    )
    .join(", ");
  return tipCard(
    f.name,
    [
      f.blurb,
      f.birthright === undefined
        ? null
        : el(
            "div.gm-tip-line",
            el("b.gm-tip-ability", `Faction trait: ${f.birthright.name}`),
            `: ${f.birthright.text}`,
          ),
      signedLine(
        "Hero classes",
        f.heroClasses.map((c) => HERO_CLASSES[c]?.name ?? c).join(", "),
      ),
      signedLine("Town names", f.town.townNames.join(", ")),
      signedLine("Neutral garrison", garrison),
      f.schools === undefined
        ? null
        : el(
            "div.gm-tip-line.gm-tip-dim",
            `Magic leanings: ${Object.entries(f.schools)
              .map(
                ([s, w]) =>
                  `${SCHOOL_NAMES[s as keyof typeof SCHOOL_NAMES] ?? s} ${w}`,
              )
              .join(", ")}; Magic Guild of ${f.guildCap ?? "?"} levels.`,
          ),
    ],
    { subtitle: "Faction town" },
  );
}

/** A condition as the battle shows it, at its default size and clock. */
function conditionCard(id: string): TipBody {
  const def = conditionKind(id);
  const size = def.defaultSize ?? 1;
  const c: Condition = {
    uid: 0,
    kind: id,
    school: def.school,
    polarity: def.polarity,
    size,
    maxSize: size,
    clock: def.defaultClock === undefined ? 3 : def.defaultClock,
    gate: null,
    hold: def.hold === true,
    link: null,
    source: "gallery",
    roundsBorne: 0,
  };
  let text: string;
  try {
    text = conditionTooltip({ stacks: [] } as unknown as BattleState, c);
  } catch {
    text = def.name;
  }
  return tipCard(def.name, [text], {
    subtitle: `${SCHOOL_NAMES[def.school]} ${def.polarity} · shown at size ${size}`,
  });
}

function groundCard(id: string): TipBody {
  const def = groundKind(id);
  let text: string;
  try {
    text = groundTooltip({
      hex: { col: 0, row: 0 },
      kind: id,
      class: def.class,
      school: def.school,
      size: 1,
      clock: def.defaultClock === undefined ? 3 : def.defaultClock,
      remains: null,
      source: "gallery",
    });
  } catch {
    text = def.name;
  }
  return tipCard(def.name, [text], {
    subtitle: `${def.class}${def.school === null ? "" : ` · ${SCHOOL_NAMES[def.school]}`}`,
  });
}

function resourceCard(id: string): TipBody {
  const r = id as ResourceId;
  const mine = MINES[r];
  const pickup = PICKUPS[r];
  return tipCard(
    pickup.name.replace(/ pile$| crystals$/, ""),
    [
      `${mine.name}: +${mine.income} a day once flagged.`,
      `${pickup.name} on the map: ${pickup.min} to ${pickup.max}.`,
      r === "gold"
        ? null
        : el(
            "div.gm-tip-line.gm-tip-dim",
            `Marketplace: buy for ${MARKET_BUY_PRICE[r]} gold, sell for ${MARKET_SELL_PRICE[r]} gold.`,
          ),
    ],
    { subtitle: "Resource" },
  );
}

/** The card of an entry: the game's own hover card where there is one. */
export function entryCard(entry: GalleryEntry): TipBody {
  switch (entry.kind) {
    case "creature":
      return creatureTip(entry.id, undefined, []);
    case "summon":
      return summonCard(entry.id);
    case "hero-class":
      return heroClassCard(entry.id);
    case "hero":
      return heroCard(entry.id);
    case "spell":
      return spellTip(entry.id, { hero: null });
    case "artifact":
      return titleCard(itemTooltip(entry.id));
    case "skill":
      return skillCard(entry.id);
    case "feat":
      return featCard(entry.id);
    case "object":
      return objectCard(entry.id);
    case "decoration":
      return decorationCard(entry.id);
    case "town":
      return townCard(entry.id);
    case "building":
      return buildingTip(
        { faction: entry.faction ?? "neutral", buildings: [] },
        entry.id,
        { catalogue: true },
      );
    case "condition":
      return conditionCard(entry.id);
    case "ground":
      return groundCard(entry.id);
    case "resource":
      return resourceCard(entry.id);
  }
}

/**
 * The keyword boxes of a card (bead bzc.67): the keywords its rules text
 * uses (`ids`) and those their definitions use, chosen as for an in-game
 * hover card (explainKeywords, at most MAX_BOXES), less the entry's own
 * term (a condition's card already is its definition).
 */
export function entryKeywords(
  entry: GalleryEntry,
  ids: readonly string[],
): KeywordDef[] {
  return explainKeywords(ids, MAX_BOXES + 1)
    .filter((def) => def.term !== entry.name)
    .slice(0, MAX_BOXES);
}

function entryNode(entry: GalleryEntry, sectionTitle: string): HTMLElement {
  const card = entryCard(entry);
  const main =
    typeof card === "string"
      ? el("div.gm-tip-card", el("div.gm-tip-title", card))
      : card;
  const text = el("div.gx-text", main);
  // Keywords in the card's rules text explain themselves on hover, and
  // their boxes follow the card as they stand beside an in-game hover card.
  // A spell's card has its own one or two (bead bzc.313).
  const spell =
    main instanceof HTMLElement && main.classList.contains(SPELL_CARD);
  const defs = spell ? [] : entryKeywords(entry, highlightKeywords(text, true));
  const boxes = spell
    ? spellBoxes(main)
    : defs.length === 0
      ? null
      : el("div.gm-kw-col", ...defs.map((d) => keywordBox(d)));
  boxes?.classList.add("gx-kws");
  const figures = entry.art.map(figure);
  const node = el(
    "article.gx-card.gm-inset",
    figures.length === 0 ? null : el("div.gx-art", ...figures),
    text,
    boxes,
    entry.artNote === null ? null : el("div.gx-note", entry.artNote),
    el("div.gx-id", `${entry.kind} · ${entry.id}`),
  );
  if (boxes !== null) node.classList.add("gx-has-kw");
  if (figures.some((f) => f.classList.contains("gx-fig-wide")))
    node.classList.add("gx-wide");
  // Icons sit beside their card; sprites stand above it.
  if (entry.art.length > 0 && entry.art.every((a) => a.type === "icon"))
    node.classList.add("gx-row");
  node.dataset["search"] = [
    entry.name,
    entry.id,
    sectionTitle,
    text.textContent ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return node;
}

// ------------------------------------------------------------ filters

/**
 * A tab's filter chips: one labelled group per filter, each chip a toggle
 * (aria-pressed; its title says how many of the tab's entries it holds),
 * and a Clear button while any chip is on. `onChange` runs after each
 * toggle.
 */
function filterBar(
  filters: readonly GalleryFilter[],
  entries: readonly GalleryEntry[],
  sel: Map<string, Set<string>>,
  onChange: () => void,
): HTMLElement[] {
  const chips: HTMLButtonElement[] = [];
  const clear = button(
    "Clear",
    () => {
      sel.clear();
      sync();
      onChange();
    },
    "gm-btn gx-chip gx-clear",
  );
  clear.title = "Show every entry of this tab";
  const sync = (): void => {
    for (const c of chips) {
      const on =
        sel.get(c.dataset["filter"] ?? "")?.has(c.dataset["value"] ?? "") ??
        false;
      c.classList.toggle("gm-selected", on);
      c.setAttribute("aria-pressed", String(on));
    }
    clear.hidden = ![...sel.values()].some((s) => s.size > 0);
  };
  const groups = filters.map((f) => {
    const group = el("div.gx-filter", el("span.gx-filter-label", f.label));
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", f.label);
    for (const o of f.options) {
      const n = entries.filter((e) => e.facets?.[f.id] === o.value).length;
      const chip = button(
        "",
        () => {
          let set = sel.get(f.id);
          if (set === undefined) {
            set = new Set();
            sel.set(f.id, set);
          }
          if (set.has(o.value)) set.delete(o.value);
          else set.add(o.value);
          sync();
          onChange();
        },
        "gm-btn gx-chip",
      );
      chip.dataset["filter"] = f.id;
      chip.dataset["value"] = o.value;
      if (o.icon !== undefined) {
        const ic = iconElement(o.icon.kind, o.icon.id, {
          framed: false,
          size: 16,
        });
        ic.removeAttribute("title");
        ic.classList.add("gx-chip-icon");
        chip.append(ic);
      }
      chip.append(o.label);
      chip.title = `${f.label} ${o.label}: ${n} ${n === 1 ? "entry" : "entries"}`;
      chips.push(chip);
      group.append(chip);
    }
    return group;
  });
  sync();
  return [...groups, clear];
}

// ------------------------------------------------------------ screen

/**
 * Opens the gallery over `host` on `tab` (else the session's last tab);
 * resolves when the player goes back to the menu.
 */
export function openGallery(
  host: HTMLElement,
  tab?: GalleryTabId,
): Promise<void> {
  return new Promise((resolve) => {
    let current: GalleryTabId = tab ?? lastTab;
    const root = el("div.gm-gallery");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Gallery");
    const tabs = el("nav.gx-tabs");
    tabs.setAttribute("role", "tablist");
    const search = el("input.gm-seed.gx-search");
    search.type = "search";
    search.setAttribute("aria-label", "Search this tab");
    const count = el("span.gx-count");
    const filters = el("div.gx-filters");
    const body = el("main.gx-body");
    body.tabIndex = -1;
    /** The entry each card of the open tab shows. */
    const entryOf = new Map<HTMLElement, GalleryEntry>();

    const close = (): void => {
      scrolls.set(current, body.scrollTop);
      lastTab = current;
      window.removeEventListener("keydown", onKey, true);
      hideTip();
      root.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    const back = button("Back", close, "gm-btn gx-back");
    back.append(kbd("Esc"));
    // Keyword boxes on or off: on to read the rules, off to skim the art.
    const kwToggle = button(
      "Keyword boxes",
      () => {
        showKeywords = !showKeywords;
        syncKeywords();
      },
      "gm-btn gx-chip gx-kw-toggle",
    );
    kwToggle.title = "Show or hide the keyword definitions under each card";
    const syncKeywords = (): void => {
      kwToggle.classList.toggle("gm-selected", showKeywords);
      kwToggle.setAttribute("aria-pressed", String(showKeywords));
      root.classList.toggle("gx-no-kw", !showKeywords);
    };
    syncKeywords();

    const tabButtons = GALLERY_TAB_IDS.map((id) => {
      const b = button(galleryTabLabel(id), () => show(id), "gm-btn gx-tab");
      b.setAttribute("role", "tab");
      b.dataset["tab"] = id;
      tabs.append(b);
      return b;
    });

    const filter = (): void => {
      const q = search.value.trim().toLowerCase();
      queries.set(current, search.value);
      const words = q.split(/\s+/).filter((w) => w !== "");
      const sel = chipsOf(current);
      const chipsOn = [...sel.values()].some((s) => s.size > 0);
      const narrowed = q !== "" || chipsOn;
      // With chips on, the few matches run in one grid without section
      // heads (each card's subtitle names its faction, school or slot).
      body.classList.toggle("gx-flat", chipsOn);
      let shown = 0;
      let total = 0;
      for (const sec of body.querySelectorAll<HTMLElement>(".gx-section")) {
        let inSection = 0;
        const cards = sec.querySelectorAll<HTMLElement>(".gx-card");
        for (const card of cards) {
          total++;
          const hay = card.dataset["search"] ?? "";
          const entry = entryOf.get(card);
          const hit =
            words.every((w) => hay.includes(w)) &&
            (entry === undefined || matchesFilters(entry, sel));
          card.hidden = !hit;
          if (hit) inSection++;
        }
        shown += inSection;
        sec.hidden = inSection === 0;
        const title = sec.querySelector<HTMLElement>(".gx-section-title");
        if (title !== null)
          title.textContent = `${sec.dataset["title"] ?? ""} (${
            inSection === cards.length
              ? cards.length
              : `${inSection} of ${cards.length}`
          })`;
      }
      count.textContent = narrowed
        ? `${shown} of ${total}`
        : `${total} entries`;
      body.querySelector(".gx-empty")?.toggleAttribute("hidden", shown > 0);
    };

    function show(id: GalleryTabId): void {
      if (body.childElementCount > 0) scrolls.set(current, body.scrollTop);
      current = id;
      lastTab = id;
      const data = galleryTab(id);
      for (const b of tabButtons) {
        const on = b.dataset["tab"] === id;
        b.classList.toggle("gm-selected", on);
        b.setAttribute("aria-selected", String(on));
      }
      search.placeholder = `Search ${data.label.toLowerCase()}...`;
      search.value = queries.get(id) ?? "";
      entryOf.clear();
      const cardOf = (e: GalleryEntry, title: string): HTMLElement => {
        const node = entryNode(e, title);
        entryOf.set(node, e);
        return node;
      };
      filters.replaceChildren(
        ...filterBar(data.filters, tabEntries(data), chipsOf(id), filter),
        kwToggle,
      );
      body.replaceChildren(
        ...data.sections.map((s) => {
          const sec = el(
            "section.gx-section",
            el(
              "h2.gm-rule.gx-section-title",
              `${s.title} (${s.entries.length})`,
            ),
            el("div.gx-grid", ...s.entries.map((e) => cardOf(e, s.title))),
          );
          sec.dataset["title"] = s.title;
          return sec;
        }),
        el(
          "p.gx-empty",
          data.filters.length === 0
            ? "Nothing matches the search."
            : "Nothing matches the search and filters.",
        ),
      );
      root.dataset["tab"] = id;
      root.dataset["entries"] = String(tabEntries(data).length);
      filter();
      body.scrollTop = scrolls.get(id) ?? 0;
    }

    search.addEventListener("input", filter);

    root.append(
      el(
        "header.gx-head.gm-frame",
        el("h1.gx-title", "Gallery"),
        tabs,
        el("div.gx-tools", search, count, back),
        filters,
      ),
      body,
    );
    host.append(root);
    window.addEventListener("keydown", onKey, true);
    show(current);
    tabButtons.find((b) => b.dataset["tab"] === current)?.focus();
  });
}
