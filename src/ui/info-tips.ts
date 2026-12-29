/**
 * Hover cards shared by the game screens (bead bzc.25): creatures with
 * full stats and abilities, spells, and buildings with their requirements
 * and what they unlock. Built with tipCard (src/ui/tooltip.ts).
 */
import {
  ability as battleAbility,
  alliedSchools,
  opposedSchools,
} from "../core/battle/index.ts";
import {
  adventureSpell,
  isAdventureSpell,
  isBattleSpell,
  spellDef,
} from "../core/magic/index.ts";
import type { SpellDef } from "../core/magic/index.ts";
import { ABILITIES } from "../data/abilities.ts";
import {
  creatureAbilities,
  getCreature,
  isCreatureId,
} from "../data/creatures.ts";
import { buildingDef, townTree } from "../data/factions.ts";
import { FACTIONS } from "../data/factions.ts";
import { spellName, findMapSpell } from "../data/map-spells.ts";
import { SEA_ABILITY_TEXT } from "../data/sea.ts";
import { STRAY_ABILITY_TEXT } from "../data/strays.ts";
import type { BuildingId, FactionId } from "../data/types.ts";
import { growthText } from "../core/game/index.ts";
import type { TownState } from "../core/game/index.ts";
import { SCHOOL_COLOURS } from "./battle/magic.ts";
import { costView, el, img } from "./dom.ts";
import { iconElement } from "./icons.ts";
import { spellOwner } from "./spell-owner.ts";
import { tipCard } from "./tooltip.ts";

export const SCHOOL_LABEL: Readonly<Record<string, string>> = {
  bloom: "Bloom",
  accord: "Accord",
  clock: "Clock",
  hush: "Hush",
  storm: "Storm",
};

/** The school colours: the battle spellbook's one table (Accord blue, Clock yellow). */
export const SCHOOL_COLOUR: Readonly<Record<string, string>> = SCHOOL_COLOURS;

/**
 * An ability's name and rule text, from the battle registry or the data
 * (the gallery shows the summons' abilities before magic registers them).
 */
export function abilityText(id: string): { name: string; text: string } {
  try {
    const def = battleAbility(id);
    return { name: def.name, text: def.description };
  } catch {
    const def =
      (
        ABILITIES as Readonly<
          Record<string, (typeof ABILITIES)[keyof typeof ABILITIES]>
        >
      )[id] ??
      (
        STRAY_ABILITY_TEXT as Readonly<
          Record<string, { name: string; text: string }>
        >
      )[id] ??
      (
        SEA_ABILITY_TEXT as Readonly<
          Record<string, { name: string; text: string }>
        >
      )[id];
    return def === undefined
      ? { name: id, text: "" }
      : { name: def.name, text: def.text };
  }
}

/** One line of a creature's card: an ability, its trait or a Drill's. */
export interface CardLine {
  readonly name: string;
  readonly text: string;
  /** A Drill not built yet: the card greys it. */
  readonly greyed?: boolean;
}

let viewerDrills: (() => readonly string[]) | null = null;

/**
 * Whose Drills a creature card shows as built when its caller names none:
 * the game screen sets the viewing player's (null outside a game).
 */
export function setViewerDrills(
  source: (() => readonly string[]) | null,
): void {
  viewerDrills = source;
}

/** A creature's Drill lines: greyed, with the building, until built. */
function drillLines(id: string, drills: readonly string[]): CardLine[] {
  return FACTIONS.flatMap((f) => {
    const tree = f.town;
    if (tree === null) return [];
    return tree.order.flatMap((b) => {
      const building = tree.buildings[b];
      const drill = building?.drill;
      if (building === undefined || drill?.creature !== id) return [];
      const built = drills.includes(`${id}:${drill.ability}`);
      const { name, text } = abilityText(drill.ability);
      return [
        {
          name: `${name} (${building.name}${built ? "" : ", not built"})`,
          text,
          ...(built ? {} : { greyed: true }),
        },
      ];
    });
  });
}

/**
 * What a creature's card says of it, in CREATURES_V3 8's order: its own
 * abilities (or what its caster's pages do), its faction's trait, then its
 * Drill, greyed until `drills` (the owner's flags) holds it.
 */
export function creatureCardLines(
  id: string,
  drills: readonly string[] = viewerDrills?.() ?? [],
): readonly CardLine[] {
  if (!isCreatureId(id)) return [];
  const def = getCreature(id);
  const trait = FACTIONS.find((f) => f.id === def.faction)?.birthright;
  return [
    ...creatureAbilities(def).map((a) => abilityText(a)),
    ...(def.casterCard ? [def.casterCard] : []),
    ...(trait ? [{ name: trait.name, text: trait.text }] : []),
    ...drillLines(id, drills),
  ];
}

/** A creature's card: tier, faction, stats, growth, cost and abilities. */
export function creatureTip(
  id: string,
  count?: number,
  drills?: readonly string[],
): HTMLElement | string {
  if (!isCreatureId(id)) return id;
  const def = getCreature(id);
  const faction = FACTIONS.find((f) => f.id === def.faction)?.name;
  const stat = (label: string, value: string | number): HTMLElement[] => [
    el("span", label),
    el("b", String(value)),
  ];
  const stats = el(
    "div.gm-tip-stats",
    ...stat("Attack", def.attack),
    ...stat("Defense", def.defense),
    ...stat("Damage", def.damage),
    ...stat("Health", def.hp),
    ...stat("Speed", def.speed),
    ...(def.shots > 0 ? stat("Shots", def.shots) : stat("Melee", "")),
  );
  stats.style.gridTemplateColumns = "auto auto auto auto";
  const lines: Array<HTMLElement | string | null> = [stats];
  const card = creatureCardLines(id, drills);
  if (card.length > 0) {
    lines.push(el("div.gm-tip-section", "Abilities"));
    for (const t of card) {
      lines.push(
        el(
          t.greyed === true
            ? "div.gm-tip-line.gm-card-greyed"
            : "div.gm-tip-line",
          el("b.gm-tip-ability", t.name),
          t.text === "" ? "" : `: ${t.text}`,
        ),
      );
    }
  }
  lines.push(
    el(
      "div.gm-tip-line.gm-tip-dim",
      `Growth ${growthText(def.growth).slice(1)} · cost `,
      costView(def.cost),
    ),
  );
  return tipCard(
    count === undefined
      ? def.name
      : `${count} ${count === 1 ? def.name : def.plural}`,
    lines,
    {
      icon: img(`portrait-${def.sprite}`, "gm-tip-portrait"),
      subtitle: `Tier ${def.tier}${faction ? ` · ${faction}` : ""}`,
    },
  );
}

/**
 * A battle spell's Fuel and Echo lines: what Fuel doubles and which
 * schools it burns, and which schools Echo lengthens.
 */
export function spellCastLines(d: SpellDef): string[] {
  /** "a Bloom or Hush", "an Accord or Clock". */
  const either = (ids: readonly string[]): string => {
    const text = ids.map((s) => SCHOOL_LABEL[s] ?? s).join(" or ");
    return `${/^[AEIOU]/.test(text) ? "an" : "a"} ${text}`;
  };
  const fuel =
    d.fuel === null
      ? "Fuel: none, as this spell has no size."
      : `Fuel: burn ${either(opposedSchools(d.school))} condition to double ${d.fuel.replace(/^The /, "the ")}.`;
  return [
    fuel,
    `Echo: ${either(alliedSchools(d.school))} condition lasts 1 round longer.`,
  ];
}

/**
 * A spell's card: school, tier, mana and its effect at Power `power`;
 * `mana` is what a hero pays for the page, else its listed cost.
 */
export function spellTip(
  id: string,
  power?: number,
  mana?: number,
): HTMLElement | string {
  if (isBattleSpell(id)) {
    const d = spellDef(id);
    const owner = spellOwner(id);
    return tipCard(
      d.name,
      [
        d.text(power ?? 1),
        d.more ? d.more(power ?? 1) : null,
        ...spellCastLines(d).map((line) => el("div.gm-tip-dim", line)),
        el(
          "div.gm-tip-dim",
          power === undefined
            ? "Shown at Power 1; numbers grow with the hero's Power."
            : `At Power ${power}.`,
        ),
      ],
      {
        icon: iconElement("spell", id),
        subtitle: `${SCHOOL_LABEL[d.school] ?? d.school} ${d.tier} · ${mana ?? d.mana} mana · battle${owner === null ? "" : ` · ${owner} spell`}`,
      },
    );
  }
  if (isAdventureSpell(id)) {
    const a = adventureSpell(id);
    const move =
      a.moveCost === undefined
        ? ""
        : a.moveCost === "all"
          ? " · all movement"
          : ` · ${a.moveCost} movement`;
    return tipCard(
      a.name,
      [
        a.text(power ?? 1),
        a.more ? a.more(power ?? 1) : null,
        el(
          "div.gm-tip-dim",
          "An adventure spell: cast it from the spellbook on the map (M).",
        ),
        a.scale === null
          ? null
          : el(
              "div.gm-tip-dim",
              power === undefined
                ? "Shown at Power 1; numbers grow with the hero's Power."
                : `At Power ${power}.`,
            ),
        a.deferred === undefined ? null : el("div.gm-tip-dim", a.deferred),
      ],
      {
        icon: iconElement("spell", id),
        subtitle: `${SCHOOL_LABEL[a.school] ?? a.school} ${a.tier} · ${a.mana} mana${move} · adventure`,
      },
    );
  }
  const m = findMapSpell(id);
  return tipCard(
    spellName(id),
    [
      m?.adventure
        ? "An adventure spell: cast it from the spellbook on the map (M)."
        : "",
    ],
    {
      icon: iconElement("spell", id),
      subtitle: m ? `${SCHOOL_LABEL[m.school] ?? m.school} ${m.tier}` : null,
    },
  );
}

/** Buildings of the town's tree that list `id` among their requirements. */
export function unlockedBy(faction: FactionId, id: BuildingId): BuildingId[] {
  const tree = townTree(faction);
  if (tree === undefined) return [];
  return tree.order.filter((b) =>
    (buildingDef(faction, b)?.requires ?? []).includes(id),
  );
}

/**
 * A building's card: effect, cost, requirements and what it unlocks. With
 * `catalogue` (the gallery) the requirements are listed without the
 * built / missing colours, since no town is meant.
 */
export function buildingTip(
  town: Pick<TownState, "faction" | "buildings">,
  id: BuildingId,
  options: { catalogue?: boolean } = {},
): HTMLElement | string {
  const def = buildingDef(town.faction, id);
  if (def === undefined) return id;
  const name = (b: BuildingId): string =>
    buildingDef(town.faction, b)?.name ?? b;
  const built = town.buildings.includes(id);
  const lines: Array<HTMLElement | string | null> = [def.effect];
  if (def.dwelling !== undefined) {
    const c = getCreature(def.dwelling);
    lines.push(
      el(
        "div.gm-tip-line",
        `Recruits ${c.plural}: ${growthText(c.growth).slice(1)} (Attack ${c.attack}, Defense ${c.defense}, Health ${c.hp}).`,
      ),
    );
  }
  if (!built) {
    lines.push(el("div.gm-tip-line", "Cost ", costView(def.cost)));
    if (def.requires.length > 0) {
      const req = el("div.gm-tip-line", "Requires ");
      def.requires.forEach((r, i) => {
        if (i > 0) req.append(", ");
        req.append(
          el(
            options.catalogue === true
              ? "span"
              : town.buildings.includes(r)
                ? "span.gm-tip-good"
                : "span.gm-tip-bad",
            name(r),
          ),
        );
      });
      lines.push(req);
    }
  }
  const unlocks = unlockedBy(town.faction, id);
  if (unlocks.length > 0)
    lines.push(
      el("div.gm-tip-path", `Unlocks ${unlocks.map(name).join(", ")}`),
    );
  return tipCard(def.name, lines, {
    subtitle: built ? "Built" : null,
  });
}
