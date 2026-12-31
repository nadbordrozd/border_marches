/**
 * Hover cards shared by the game screens (bead bzc.25): creatures with
 * full stats and abilities, and buildings with their requirements and what
 * they unlock. Built with tipCard (src/ui/tooltip.ts). A spell's card is
 * spell-card.ts's.
 */
import { ability as battleAbility } from "../core/battle/index.ts";
import { ABILITIES } from "../data/abilities.ts";
import {
  creatureAbilities,
  getCreature,
  isCreatureId,
} from "../data/creatures.ts";
import { buildingDef, townTree } from "../data/factions.ts";
import { FACTIONS } from "../data/factions.ts";
import { SEA_ABILITY_TEXT } from "../data/sea.ts";
import { STRAY_ABILITY_TEXT } from "../data/strays.ts";
import type { BuildingId, FactionId } from "../data/types.ts";
import { growthText } from "../core/game/index.ts";
import type { TownState } from "../core/game/index.ts";
import { LONG_SHOT_SENTENCE } from "./battle/long-shot.ts";
import { SCHOOL_COLOURS } from "./battle/magic.ts";
import { costView, el, img } from "./dom.ts";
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
  const lines: Array<HTMLElement | string | null> = [
    stats,
    def.shots > 0 ? LONG_SHOT_SENTENCE : null,
  ];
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
