/**
 * Lines only the adventure log (L) gets (bead bzc.321.37): the player's own
 * battles and buildings, which a window or the town has shown already.
 * Pure: no DOM.
 */
import type {
  BattleResult,
  BattleSetup,
  GameState,
} from "../core/game/index.ts";
import { objectName } from "../core/game/sites.ts";
import { buildingDef } from "../data/factions.ts";
import { playerColour } from "../data/players.ts";
import { battleLosses } from "./battle/losses.ts";
import { capitalize, creatureCount, listWords } from "./format.ts";

type Side = "attacker" | "defender";

/** One side of a battle by name; `state` is from before it. */
function sideName(
  state: GameState,
  setup: BattleSetup,
  side: Side,
  player: number,
): string {
  const { battle } = setup;
  const { owner, hero, stacks } = setup[side];
  if (hero !== null) {
    const name = hero.name ?? "A hero";
    return owner === null || owner === player
      ? name
      : `${name} of ${playerColour(owner).name}`;
  }
  const town = state.towns[battle.townId ?? battle.objectId];
  if (town !== undefined) return `the garrison of ${town.name}`;
  if (battle.kind === "site") {
    const site = state.map.objects.find((o) => o.id === battle.objectId);
    if (site !== undefined)
      return `the keepers of the ${objectName(state, site)}`;
  }
  const counts = new Map<string, number>();
  for (const s of stacks)
    counts.set(s.creature, (counts.get(s.creature) ?? 0) + s.count);
  return listWords([...counts].map(([c, n]) => creatureCount(c, n)));
}

/** "Granny Dura beat 12 Deep-Sea Divers and lost 7 Cavemen." */
export function battleLine(
  state: GameState,
  setup: BattleSetup,
  result: BattleResult,
  side: Side,
): string {
  const other: Side = side === "attacker" ? "defender" : "attacker";
  const player = setup[side].owner ?? 0;
  const me = capitalize(sideName(state, setup, side, player));
  const foe = sideName(state, setup, other, player);
  if (result.retreat === side) return `${me} retreated from ${foe}.`;
  if (result.winner !== side) return `${me} lost to ${foe}.`;
  const lost = battleLosses(setup, result)[side];
  return lost.length === 0
    ? `${me} beat ${foe} without a loss.`
    : `${me} beat ${foe} and lost ${listWords(lost.map((r) => creatureCount(r.creature, r.lost)))}.`;
}

/** "Stonejaw: Town Hall built.", for each building `after` has more. */
export function builtLines(
  before: GameState,
  after: GameState,
  player: number,
): string[] {
  const out: string[] = [];
  for (const town of Object.values(after.towns)) {
    const was = before.towns[town.id];
    if (town.owner !== player || was?.owner !== player) continue;
    for (const id of town.buildings) {
      if (was.buildings.includes(id)) continue;
      const name = buildingDef(town.faction, id)?.name;
      if (name !== undefined) out.push(`${town.name}: ${name} built.`);
    }
  }
  return out;
}
