/**
 * Deterministic battle engine (GAME_DESIGN.md 9, RULES_V2.md 1: the battle
 * grammar). Pure: no DOM, no clock, no unseeded randomness.
 */

import "./factions/index.ts";

export * from "./types.ts";
export * from "./hex.ts";
export * from "./damage.ts";
export {
  ABILITY_HOOKS,
  abilityParam,
  countAdjacentAllies,
  isAlive,
} from "./abilities.ts";
export {
  ability,
  act,
  conditionKind,
  conditionKindIds,
  effect,
  groundKind,
  groundKindIds,
  hasAct,
  hasConditionKind,
  registerAbility,
  registerAct,
  registerConditionKind,
  effectIds,
  registerEffect,
  registerGroundKind,
} from "./registry.ts";
export type {
  AbilityDef,
  AreaRef,
  MovedInfo,
  ActDef,
  ConditionKindDef,
  EffectFn,
  Effects,
  GroundKindDef,
  LandResult,
  Reaction,
  StrikeContext,
  StrikeOptions,
} from "./registry.ts";
export {
  PRICE,
  STANDARD_CONDITION_KINDS,
  STANDARD_GROUND_KINDS,
  priceOf,
} from "./standard.ts";
export { conditionIconId, conditionName } from "./condition-name.ts";
export {
  MAX_CLOCK,
  MAX_CONDITIONS,
  MAX_HOLD_CLOCK,
  MAX_LIVING_STACKS_PER_SIDE,
  MAX_REACTION_STEPS,
  MAX_SCHEDULED,
  MAX_SPEED,
  MIN_SPEED,
  ROUND_LIMIT,
  bears,
  fightValueLeft,
  roundLimitOf,
  roundLimitWinner,
  blockingHexes,
  blockingHexesFor,
  blocksCreature,
  effectiveSpeed,
  freeHexes,
  groundAt,
  makeCondition,
  shootsPointBlank,
  swims,
  sideOf,
  stackTotalHp,
  timelineClass,
} from "./resolve.ts";
export {
  CHAPEL_OF_OATHS,
  LAUNCH_RAMP,
  commandBonus,
  commandC,
  SHELL_EFFECT,
  isMachine,
  lineDirection,
  pendingShells,
  reelInLimits,
  STAMPING_GROUND,
  runningStartCap,
  spearTossTarget,
  tameGate,
} from "./factions/index.ts";
export type { PendingShell } from "./factions/index.ts";
export { adjacentBonus, breath, pierce, splash } from "./creature-abilities.ts";
export type {
  AdjacentBonusOptions,
  AttackKind,
  BreathOptions,
  SplashOptions,
} from "./creature-abilities.ts";
export {
  STEAM,
  STEAM_MAX,
  steamMax,
  steamOf,
  stokedSteam,
  stokesOnDefend,
} from "./steam.ts";
export {
  GET_UP_EFFECT,
  GET_UP_HALF,
  getUpHealth,
  RISE_TWICE,
  risesLeft,
} from "./resolve.ts";
export {
  actionError,
  activeStack,
  aftersDue,
  applyAction,
  cannotWalk,
  canShoot,
  shootsAnyHex,
  swapPartners,
  teleportsToWalk,
  canWait,
  computeBreakdown,
  enemySide,
  findPath,
  getStack,
  heroActError,
  isLegalAction,
  isRangedCreature,
  legalActions,
  previewAttack,
  retaliationPrevented,
  retaliationsLeft,
  retaliationsPerRound,
  strikesAndReturns,
  strikesTwice,
  walkAfterSteps,
  reachableHexes,
  turnOrder,
} from "./engine.ts";
export { compareTurnOrder } from "./resolve.ts";
export {
  ATTACKER_COLUMN,
  DEFENDER_COLUMN,
  DEPLOYMENT_ROWS,
  MAX_OBSTACLES,
  MAX_STACKS_PER_SIDE,
  createBattle,
  deploymentHexes,
  fieldState,
  siegeOf,
  generateObstacles,
  stackFightValue,
} from "./setup.ts";
export {
  DEPLOY_RULES,
  aiDeployment,
  autoDeploy,
  deploy,
  deployBlocked,
  deployColumns,
  deployError,
  deployZone,
  deployZoneColumns,
  deployedHexes,
  deployingSides,
  hasDeployment,
  redeploy,
} from "./deploy.ts";
export {
  DEFAULT_AI_WEIGHTS,
  aiValuePerHp,
  chooseAiAction,
  createAiMemo,
  evaluateFor,
  scoreActions,
  stackValue,
} from "./ai.ts";
export type {
  AiMemo,
  AiMode,
  AiOptions,
  AiWeights,
  ScoredAction,
} from "./ai.ts";
export {
  enemyIntents,
  rehearse,
  rehearsePlan,
  summarise,
  takeBackIndex,
} from "./rehearse.ts";
export type {
  HistoryEntry,
  Intent,
  PlanRehearsal,
  Rehearsal,
  Refusal,
  StackSummary,
} from "./rehearse.ts";
export {
  DEFAULT_MAX_ROUNDS,
  autoPlay,
  battleResult,
  autoPlayTurns,
  holdsScrolls,
  runAutoBattle,
} from "./auto.ts";
export type {
  AutoBattleOptions,
  AutoPlayResult,
  BattleResult,
  StackOutcome,
} from "./auto.ts";
export {
  HERO_ABILITY_PREFIX,
  HERO_START_EFFECT,
  heroAbilityIds,
  heroSpeedBonus,
  heroStackNotes,
  leadStackId,
  selectStacks,
  stackAbilityId,
  startRuleRefs,
  strikeAbilityId,
} from "./hero-effects.ts";
export type { HeroStackModifier, HeroStrikeModifier } from "./hero-effects.ts";
export {
  UNWATCHED_BATTLE_AI,
  battleStatsFromCreature,
  createBattleResolver,
  engineSetupFromGame,
  gameResultFromEngine,
} from "./resolver.ts";
export {
  MAX_FUEL,
  MAX_POWER,
  RANK_MAX_TIER,
  RANK_POWER_BONUS,
  SCHOOLS,
  SCROLL_MIN_POWER,
  TIER_MANA,
  alliedSchools,
  clampPower,
  creatureCastError,
  creatureCastPower,
  creaturePagesLeft,
  echoError,
  emptyRanks,
  fuelError,
  heroCastError,
  heroCastPower,
  listedMana,
  manaCost,
  pageMana,
  opposedSchools,
  schoolRelation,
  sideMagicFromSetup,
  touchedStacks,
} from "./magic.ts";
export type { SchoolRelation } from "./magic.ts";
export {
  actIds,
  casterOf,
  hasAbility,
  hasGroundKind,
  registerCreatureCaster,
} from "./registry.ts";
export type { CastContext } from "./registry.ts";
export type { MagicOutcome } from "./auto.ts";
export type { AppointmentArgs } from "./appointment.ts";
export {
  APPOINTMENT_EFFECT,
  appointmentArgs,
  appointmentOf,
} from "./appointment.ts";
export {
  DECK_GUN_EFFECT,
  DECK_GUN_RULE,
  GANGPLANK_BANDS,
  LAYOUT_NAMES,
  WET_LANDING_RULE,
  deckGunHarm,
  fieldHexKinds,
  fieldZones,
  gangplankRows,
  isSeaLayout,
  layoutGround,
  strongestEnemy,
} from "./naval-field.ts";
export type { FieldHexKind, FieldZones } from "./naval-field.ts";
export {
  SIEGE_CATAPULT_HIT_PERCENT,
  SIEGE_GATE_ROW,
  SIEGE_MOAT_COL,
  SIEGE_MOAT_DEFENSE,
  SIEGE_PIECE_IDS,
  SIEGE_SHOT_OVER_WALLS_PERCENT,
  SIEGE_WALL_COL,
  autoCatapultTarget,
  catapultHits,
  catapultTarget,
  crossesWalls,
  insideWalls,
  isMoat,
  isStanding,
  outsideWalls,
  pieceAt,
  siegeBlocks,
  siegeBreached,
  siegeField,
  siegePiece,
  siegeWorksText,
  standingTowers,
  towerTarget,
  towerStanding,
} from "./siege.ts";
export {
  LONG_SHOT,
  LONG_SHOT_HEXES,
  LONG_SHOT_PERCENT,
  hasRule,
  isLongShot,
  ruleUsed,
} from "./rules.ts";
export { SIEGE_CATAPULT_RULE, SIEGE_TOWER_RULE } from "./siege-round.ts";
export { ARTIFACT_RULE } from "./engine.ts";
