/**
 * A readable day-by-day log of a computer-only match (bead bzc.324.1), for
 * reading a game as a Heroes player would: `tools/sim/match.ts --log <file>`.
 *
 * Per player and day: treasury, income and army; per hero the walk, what it
 * set out for, what it took, the fights it fought (predicted and real
 * loss) and turned down, and movement left over; per town what was built
 * and recruited and what still waits; free things left lying for days.
 * After the match, one line of habit counters per player.
 *
 * The log only reads: a match plays the same with it and without it.
 */
import { getCreature } from "../../src/data/creatures.ts";
import type { AiNote } from "../../src/core/ai/index.ts";
import { armyFv, stackFv } from "../../src/core/ai/strength.ts";
import { reachFor } from "../../src/core/ai/reach.ts";
import {
  dailyIncome,
  heroesOf,
  maxAffordable,
  objectName,
  objectTypeOf,
  objectValueFor,
  townsOf,
  type AiStepResult,
  type GameState,
  type HeroState,
  type TownState,
} from "../../src/core/game/index.ts";

/** Free things nearer than this many days' walk count as "beside the path". */
const NEAR_DAYS = 1.5;
/** ... once they have lain there for this many days. */
const LEFT_DAYS = 4;

/** Habit counters of one player over a match. */
export interface Habits {
  heroDays: number;
  /** Hero-days without a step. */
  idle: number;
  /** Movement points left over, as a share of all of them. */
  mpLeft: number;
  mpAll: number;
  /** Hero-days that end on a cell the hero ended on 2-4 days before. */
  backAndForth: number;
  /** Object-days of free things left near a hero for LEFT_DAYS or more. */
  leftLying: number;
  leftValue: number;
  /** Fights against guards: number, predicted and real losses (fv). */
  fights: number;
  predicted: number;
  lost: number;
  /** Fights that cost more than 30% of the army. */
  bloody: number;
  heroesLost: number;
  /** Sum over days (divide by days): gold, fv waiting in towns, main fv. */
  days: number;
  gold: number;
  waiting: number;
  garrison: number;
  main: number;
  /** Days without a building although one was affordable or gold lay idle. */
  noBuild: number;
  firstContact: number | null;
}

function fv(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
}
const pct = (x: number): string => `${Math.round(x * 100)}%`;

function armyText(h: Pick<HeroState, "army">): string {
  return h.army
    .flatMap((s) =>
      s === null
        ? []
        : [
            `${s.count} ${s.count === 1 ? getCreature(s.creature).name : getCreature(s.creature).plural}`,
          ],
    )
    .join(", ");
}

/** The fight value a town's dwellings hold that its owner could pay for. */
function waitingFv(state: GameState, town: TownState): number {
  const p = state.players.find((x) => x.id === town.owner);
  if (p === undefined) return 0;
  let v = 0;
  for (const [c, d] of Object.entries(town.dwellings)) {
    if (d === undefined || d.available <= 0) continue;
    const def = getCreature(c);
    v +=
      Math.min(d.available, maxAffordable(p.resources, def.cost)) *
      def.fightValue;
  }
  return v;
}

/** Fight value on offer, whether or not the gold is there. */
function offeredFv(town: TownState): number {
  let v = 0;
  for (const [c, d] of Object.entries(town.dwellings)) {
    v += (d?.available ?? 0) * getCreature(c).fightValue;
  }
  return v;
}

export class DayLog {
  readonly lines: string[] = [];
  readonly habits = new Map<number, Habits>();
  private notes: AiNote[] = [];
  /** Hero id -> its lines today. */
  private hero = new Map<string, string[]>();
  private town = new Map<string, string[]>();
  private startAt = new Map<string, HeroState>();
  private walk = new Map<string, Array<[number, number]>>();
  private readonly ends = new Map<string, Array<[number, number, number]>>();
  /** "<player>:<object>" -> first day it lay free near a hero. */
  private readonly lying = new Map<string, number>();
  private key = "";

  readonly note = (n: AiNote): void => {
    this.notes.push(n);
  };

  private habit(player: number): Habits {
    let h = this.habits.get(player);
    if (h === undefined) {
      h = {
        heroDays: 0,
        idle: 0,
        mpLeft: 0,
        mpAll: 0,
        backAndForth: 0,
        leftLying: 0,
        leftValue: 0,
        fights: 0,
        predicted: 0,
        lost: 0,
        bloody: 0,
        heroesLost: 0,
        days: 0,
        gold: 0,
        waiting: 0,
        garrison: 0,
        main: 0,
        noBuild: 0,
        firstContact: null,
      };
      this.habits.set(player, h);
    }
    return h;
  }

  private target(state: GameState, key: string): string {
    const at = key.indexOf(":");
    const kind = key.slice(0, at);
    const id = key.slice(at + 1);
    if (kind === "mon" || kind === "parley") {
      const m = state.monsters[id];
      if (m === undefined) return key;
      const what = `${m.count} ${getCreature(m.creature).plural} (${fv(stackFv(m.creature, m.count))}) at ${m.x},${m.y}`;
      return kind === "parley" ? `talk past ${what}` : what;
    }
    if (kind === "hero" || kind === "meet") {
      const h = state.heroes.find((x) => x.id === id);
      if (h === undefined) return key;
      return `${kind === "meet" ? "meeting " : `p${h.owner}'s `}${h.name} (${fv(armyFv(h.army))}) at ${h.x},${h.y}`;
    }
    if (kind === "home") return `home to ${state.towns[id]?.name ?? id}`;
    if (kind === "obj") {
      const o = state.map.objects.find((x) => x.id === id);
      if (o === undefined) return key;
      const t = state.towns[id];
      if (t !== undefined) {
        return `town ${t.name} (${t.owner === null ? "neutral" : `p${t.owner}`}, garrison ${fv(armyFv(t.garrison))}) at ${o.x},${o.y}`;
      }
      return `${this.name(state, id)} at ${o.x},${o.y}`;
    }
    return key;
  }

  private name(state: GameState, id: string): string {
    const o = state.map.objects.find((x) => x.id === id);
    if (o === undefined) return id;
    const own = objectName(state, o);
    if (o.kind === "mine") return `${String(o.data["resource"])} mine`;
    if (o.kind === "pickup" && own === "pickup") {
      return `${String(o.data["amount"] ?? "")} ${String(o.data["resource"] ?? "chest")}`;
    }
    const art = o.data["artifact"];
    return typeof art === "string" ? `${own} [${art}]` : own;
  }

  private say(map: Map<string, string[]>, id: string, line: string): void {
    const l = map.get(id) ?? [];
    l.push(line);
    map.set(id, l);
  }

  /** To be called with every AI step and the state before it. */
  onAction(before: GameState, step: AiStepResult): void {
    const player = before.currentPlayer;
    const key = `${before.day}:${player}`;
    if (key !== this.key) {
      this.key = key;
      this.hero.clear();
      this.town.clear();
      this.walk.clear();
      this.startAt = new Map(
        heroesOf(before, player).map((h) => [h.id, structuredClone(h)]),
      );
    }
    const refused = new Map<string, AiNote & { type: "refused" }>();
    for (const n of this.notes) {
      if (n.type === "refused") refused.set(`${n.hero}|${n.key}`, n);
      else if (n.type === "goal") {
        const why = n.loss === undefined ? "" : `, predicts -${pct(n.loss)}`;
        const next =
          n.next === undefined
            ? ""
            : `; next best ${this.target(before, n.next)} (${pct(n.nextShare ?? 0)})`;
        const line = `goes for ${this.target(before, n.key)}: worth ${Math.round(n.value)}, ${n.days.toFixed(1)} days${why}${next}`;
        if (this.hero.get(n.hero)?.includes(line) !== true) {
          this.say(this.hero, n.hero, line);
        }
      } else this.say(this.hero, n.hero, `rests: ${n.why}`);
    }
    for (const n of refused.values()) {
      if (n.value < 1200) continue;
      const line = `turns down ${this.target(before, n.key)}: worth ${Math.round(n.value)}, strength x${n.ratio.toFixed(1)}, ${n.win ? `loses ${pct(n.loss)}` : "would lose"}${n.waiting ? " by the guess" : ""}`;
      const l = this.hero.get(n.hero) ?? [];
      const same = `turns down ${this.target(before, n.key)}`;
      if (!l.some((x) => x.startsWith(same))) this.say(this.hero, n.hero, line);
    }
    const goal = this.notes.find((n) => n.type === "goal");
    this.notes = [];
    this.action(before, step, goal);
    if (step.outcome !== "continue") this.endOfTurn(before, step.state, player);
  }

  private action(
    before: GameState,
    step: AiStepResult,
    goal: AiNote | undefined,
  ): void {
    const a = step.action;
    const player = before.currentPlayer;
    if (a === null) return;
    const who = "heroId" in a ? a.heroId : undefined;
    if (a.type === "build") {
      this.say(this.town, a.townId, `builds ${a.building}`);
    } else if (a.type === "recruit") {
      this.say(
        this.town,
        a.townId,
        `recruits ${a.count} ${getCreature(a.creature).plural}${a.to === "hero" ? " (hero)" : ""}`,
      );
    } else if (a.type === "transfer") {
      const t = a.args;
      const from = t.from.army;
      const army =
        from === "garrison"
          ? before.towns[t.townId ?? ""]?.garrison
          : before.heroes.find((h) => h.id === t.heroId)?.army;
      const s = army?.[t.from.slot];
      this.say(
        this.hero,
        t.heroId ?? "",
        `${from === "garrison" ? "takes" : t.to.army === "garrison" ? "leaves in town" : "hands over"} ${t.count ?? s?.count ?? 0} ${s === null || s === undefined ? "?" : getCreature(s.creature).plural}`,
      );
    } else if (who !== undefined && a.type !== "move") {
      this.say(this.hero, who, `${a.type} ${JSON.stringify(a).slice(0, 90)}`);
    } else if (a.type === "trade") {
      this.say(
        this.town,
        "market",
        `trades ${a.amount} ${a.give} for ${a.get}`,
      );
    }
    for (const e of step.events) {
      switch (e.type) {
        case "moved": {
          const w = this.walk.get(e.heroId) ?? [];
          const last = e.cells[e.cells.length - 1];
          if (last !== undefined) w.push(last);
          this.walk.set(e.heroId, w);
          break;
        }
        case "pickup":
          this.say(this.hero, who ?? "", `takes ${e.amount} ${e.resource}`);
          break;
        case "mine-flagged":
          this.say(
            this.hero,
            who ?? "",
            `flags ${this.name(before, e.mineId)}`,
          );
          break;
        case "site":
          this.say(
            this.hero,
            e.heroId,
            `at ${this.name(before, e.objectId)}: ${e.text.slice(0, 110)}`,
          );
          break;
        case "town-captured":
          this.say(
            this.hero,
            who ?? "",
            `*** TAKES TOWN ${before.towns[e.townId]?.name} from ${e.from === null || e.from === undefined ? "neutral" : `p${e.from}`}`,
          );
          break;
        case "hero-hired":
          this.say(this.town, e.townId, `hires ${e.heroId}`);
          break;
        case "level-up":
          this.say(this.hero, e.heroId, `level ${e.level}`);
          break;
        case "skill-gained":
          this.say(this.hero, e.heroId, `learns ${e.skill} ${e.rank}`);
          break;
        case "spells-learnt":
          this.say(this.hero, e.heroId, `learns spells ${e.spells.join(", ")}`);
          break;
        case "player-eliminated":
          this.lines.push(`*** day ${before.day}: p${e.player} IS OUT`);
          break;
        default:
          break;
      }
    }
    const battle = step.events.find((e) => e.type === "battle");
    if (battle?.type === "battle") {
      const b = battle.battle;
      const h0 = before.heroes.find((h) => h.id === b.heroId);
      const h1 = step.state.heroes.find((h) => h.id === b.heroId);
      if (h0 === undefined) return;
      const own = armyFv(h0.army);
      const left = h1 === undefined || !h1.alive ? 0 : armyFv(h1.army);
      const loss = own <= 0 ? 0 : (own - left) / own;
      const said = goal?.type === "goal" ? goal.loss : undefined;
      const kind =
        b.kind === "monster" ? "mon" : b.kind === "hero" ? "hero" : "obj";
      this.say(
        this.hero,
        b.heroId,
        `FIGHTS ${this.target(before, `${kind}:${b.objectId}`)} with ${fv(own)}: ${left <= 0 ? "LOST THE ARMY" : `loses ${pct(loss)}`}${said === undefined ? "" : ` (predicted ${pct(said)})`}`,
      );
      const hab = this.habit(player);
      if (b.kind !== "hero") {
        hab.fights++;
        hab.lost += Math.max(0, own - left);
        hab.predicted += (said ?? 0) * own;
        if (loss > 0.3) hab.bloody++;
      }
      if (left <= 0) hab.heroesLost++;
    }
  }

  /** The player's day as it stands when its turn ends. */
  private endOfTurn(before: GameState, after: GameState, player: number): void {
    const p = before.players.find((x) => x.id === player);
    if (p === undefined) return;
    // `before` is the state in which it said "end turn".
    const heroes = heroesOf(before, player);
    const towns = townsOf(before, player);
    const hab = this.habit(player);
    const main = Math.max(0, ...heroes.map((h) => armyFv(h.army)));
    const garrison = towns.reduce((n, t) => n + armyFv(t.garrison), 0);
    const waiting = towns.reduce((n, t) => n + waitingFv(before, t), 0);
    const seen = p.explored.filter((x) => x).length / p.explored.length;
    hab.days++;
    hab.gold += p.resources.gold;
    hab.waiting += waiting;
    hab.garrison += garrison;
    hab.main += main;
    const w = before.map.width;
    const met = before.heroes.some(
      (h) =>
        h.alive && h.owner !== player && p.explored[h.y * w + h.x] === true,
    );
    if (met && hab.firstContact === null) {
      hab.firstContact = before.day;
      this.lines.push(
        `*** day ${before.day}: p${player} first sees a rival hero`,
      );
    }
    const r = p.resources;
    this.lines.push(
      `== day ${before.day} (month ${Math.floor((before.day - 1) / 28) + 1} week ${(Math.floor((before.day - 1) / 7) % 4) + 1} day ${((before.day - 1) % 7) + 1}) p${player} ${p.faction}: gold ${r.gold} wood ${r.wood} ore ${r.ore} ess ${r.essence} (+${dailyIncome(before, player).gold} a day) | main ${fv(main)}, garrisons ${fv(garrison)}, for hire ${fv(waiting)} | ${towns.length} towns, ${Object.values(before.mines).filter((m) => m.owner === player).length} mines, ${pct(seen)} seen`,
    );
    for (const h of heroes) {
      const start = this.startAt.get(h.id);
      const walk = this.walk.get(h.id) ?? [];
      const from = start === undefined ? "new" : `${start.x},${start.y}`;
      hab.heroDays++;
      hab.mpAll += h.maxMp;
      hab.mpLeft += Math.max(0, h.mp);
      if (walk.length === 0) hab.idle++;
      const past = this.ends.get(h.id) ?? [];
      const bounce =
        walk.length > 0 &&
        past.some(
          ([d, x, y]) =>
            before.day - d >= 2 &&
            before.day - d <= 4 &&
            x === h.x &&
            y === h.y,
        );
      if (bounce) hab.backAndForth++;
      past.push([before.day, h.x, h.y]);
      this.ends.set(h.id, past.slice(-6));
      const worn = h.worn.filter((x) => x !== null).length;
      this.lines.push(
        `  ${h.name} L${h.level} ${fv(armyFv(h.army))} [${armyText(h)}] art ${worn}+${h.backpack.length} spells ${h.pages.length} mana ${h.mana} | ${from}${walk.map(([x, y]) => ` > ${x},${y}`).join("")} | left ${h.mp}/${h.maxMp}${walk.length === 0 ? " IDLE" : ""}${bounce ? " BACK AGAIN" : ""}`,
      );
      for (const l of this.hero.get(h.id) ?? []) this.lines.push(`     ${l}`);
    }
    for (const [id, ls] of this.hero) {
      if (heroes.some((h) => h.id === id)) continue;
      this.lines.push(`  (gone) ${id}`);
      for (const l of ls) this.lines.push(`     ${l}`);
    }
    for (const t of towns) {
      const did = this.town.get(t.id) ?? [];
      if (!t.builtToday && t.buildings.length < 20) hab.noBuild++;
      this.lines.push(
        `  town ${t.name}: garrison ${fv(armyFv(t.garrison))}, on offer ${fv(offeredFv(t))}${did.length > 0 ? ` | ${did.join("; ")}` : ""}${t.builtToday ? "" : " | NOTHING BUILT"}`,
      );
    }
    const market = this.town.get("market");
    if (market !== undefined) this.lines.push(`  ${market.join("; ")}`);
    this.leftovers(before, player, heroes, hab);
    void after;
  }

  /** Free things a hero could take within NEAR_DAYS, lying for days. */
  private leftovers(
    state: GameState,
    player: number,
    heroes: readonly HeroState[],
    hab: Habits,
  ): void {
    const w = state.map.width;
    const explored = state.players.find((p) => p.id === player)?.explored ?? [];
    const free = new Map<string, string>();
    for (const h of heroes) {
      const r = reachFor(state, h, h.maxMp * NEAR_DAYS);
      for (const o of state.map.objects) {
        if (o.kind !== "pickup" && o.kind !== "artifact" && o.kind !== "mine") {
          continue;
        }
        const type = objectTypeOf(o);
        if (Array.isArray(o.data["guard"])) continue;
        const i = o.y * w + o.x;
        if (explored[i] !== true || r.ctx.guards.has(i)) continue;
        const v = objectValueFor(state, player, o, h.id);
        const amount = Number(o.data["amount"] ?? 0);
        if (v <= 0 && amount <= 0) continue;
        if (state.collected.includes(o.id)) continue;
        if (o.kind === "mine" && state.mines[o.id]?.owner === player) continue;
        let cost = r.cost.get(i);
        if (cost === undefined) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const j = i + dy * w + dx;
              const c = r.cost.get(j);
              if (c === undefined || r.ctx.guards.has(j)) continue;
              if (r.ctx.stops.has(j) && j !== r.start) continue;
              if (cost === undefined || c < cost) cost = c;
            }
          }
        }
        if (cost === undefined) continue;
        void type;
        const key = `${player}:${o.id}`;
        const since = this.lying.get(key) ?? state.day;
        this.lying.set(key, since);
        if (state.day - since >= LEFT_DAYS && !free.has(o.id)) {
          hab.leftLying++;
          hab.leftValue += v;
          free.set(
            o.id,
            `${this.name(state, o.id)} at ${o.x},${o.y} (${v}, ${(cost / h.maxMp).toFixed(1)} days from ${h.name}, ${state.day - since} days)`,
          );
        }
      }
    }
    if (free.size > 0) {
      this.lines.push(
        `  LEFT LYING: ${[...free.values()].slice(0, 6).join("; ")}${free.size > 6 ? ` and ${free.size - 6} more` : ""}`,
      );
    }
  }

  /** One line of habit counters per player. */
  summary(): string[] {
    return [...this.habits].map(([p, h]) => {
      const d = Math.max(1, h.days);
      return `HABITS p${p}: idle hero-days ${pct(h.idle / Math.max(1, h.heroDays))} (${h.idle}/${h.heroDays}), movement unused ${pct(h.mpLeft / Math.max(1, h.mpAll))}, back again ${pct(h.backAndForth / Math.max(1, h.heroDays))}, free things left lying ${(h.leftLying / d).toFixed(1)} a day (${Math.round(h.leftValue / d)}), guard fights ${h.fights} losing ${fv(h.lost)} (predicted ${fv(h.predicted)}), bloody ${h.bloody}, armies lost ${h.heroesLost}, mean gold ${Math.round(h.gold / d)}, for hire ${fv(h.waiting / d)}, garrisons ${fv(h.garrison / d)}, main ${fv(h.main / d)}, town-days nothing built ${h.noBuild}, first rival seen d${h.firstContact ?? "-"}`;
    });
  }
}
