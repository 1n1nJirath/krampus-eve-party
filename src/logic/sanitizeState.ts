import {
  DEFAULT_PRESETS,
  INITIAL_GAME_STATE,
  INITIAL_TEAMS,
  TEAM_ORDER,
} from '../data/initialData';
import { buildDefaultTeamMembers, buildDefaultTeamSubGm } from '../data/defaultRoster';
import { NO_COUNTS } from './openingMoney';
import { getStairsPranks } from './stairsPranks';
import {
  AmidakujiState,
  KrampusGameState,
  LastManStandingState,
  LastManTeamState,
  RoundConfig,
  Team,
  TeamId,
  ToyFactoryState,
} from '../types/game';

/**
 * Safe team-record accessor so NO component or reducer can ever crash with
 * `Cannot read properties of undefined (reading 'team1' | 'team2' | ...)`.
 */
export function getTeamRecord<T>(
  map: Partial<Record<TeamId, T>> | Record<string, T> | null | undefined,
  teamId: TeamId,
  fallback: T
): T {
  if (!map || typeof map !== 'object') return fallback;
  const val = (map as Record<string, T | undefined>)[teamId];
  return val !== undefined ? val : fallback;
}

function createDefaultLastManTeamState(team?: Partial<Team>): LastManTeamState {
  const cursed = Boolean(team?.toyFactoryCurse);
  return {
    hearts: cursed ? 2 : 3,
    isGhost: false,
    inKillingFloor: false,
    mirrorShield: false,
    activeCurse: null,
    jetpacks: 0,
    step: 0,
    isDarkFogged: false,
  };
}

function sanitizeLastManState(
  rawLms: Partial<LastManStandingState> | undefined,
  teams: Record<TeamId, Team>
): LastManStandingState | undefined {
  if (!rawLms) return undefined;

  const rawTeamStates =
    rawLms.teamStates && typeof rawLms.teamStates === 'object' ? rawLms.teamStates : ({} as Record<TeamId, LastManTeamState>);

  const normalizedTeamStates = {} as Record<TeamId, LastManTeamState>;
  for (const tid of TEAM_ORDER) {
    const base = createDefaultLastManTeamState(teams[tid]);
    const existing = rawTeamStates[tid];
    normalizedTeamStates[tid] = existing && typeof existing === 'object'
      ? {
          ...base,
          ...existing,
          hearts: typeof existing.hearts === 'number' && Number.isFinite(existing.hearts) ? existing.hearts : base.hearts,
          isGhost: typeof existing.isGhost === 'boolean' ? existing.isGhost : (existing.hearts ?? base.hearts) <= 0,
          inKillingFloor: Boolean(existing.inKillingFloor),
          mirrorShield: Boolean(existing.mirrorShield),
          activeCurse: existing.activeCurse ?? null,
          jetpacks: typeof existing.jetpacks === 'number' ? existing.jetpacks : 0,
          step: typeof existing.step === 'number' && Number.isFinite(existing.step) ? existing.step : 0,
        }
      : base;
  }

  let normalizedAmidakuji: AmidakujiState | undefined = rawLms.amidakuji;
  if (
    (rawLms.amidakuji && typeof rawLms.amidakuji === 'object') ||
    rawLms.activeMinigame === 'AMIDAKUJI'
  ) {
    const srcAm = rawLms.amidakuji && typeof rawLms.amidakuji === 'object' ? rawLms.amidakuji : undefined;
    normalizedAmidakuji = {
      rungs: Array.isArray(srcAm?.rungs) ? srcAm.rungs : [],
      holes: Array.isArray(srcAm?.holes) ? srcAm.holes : [],
      outcomes:
        Array.isArray(srcAm?.outcomes) && srcAm.outcomes.length > 0
          ? srcAm.outcomes
          : ['EXECUTE', 'SAFE_150', 'JACKPOT_300', 'EXECUTE', 'SAFE_150', 'EXECUTE', 'EXECUTE', 'SAFE_150'],
      lanePicks:
        srcAm?.lanePicks && typeof srcAm.lanePicks === 'object'
          ? { ...srcAm.lanePicks }
          : {},
      ...(Array.isArray(srcAm?.starts) && srcAm.starts.length > 0 && { starts: srcAm.starts }),
      ...(typeof srcAm?.lastMove === 'number' && { lastMove: srcAm.lastMove }),
      showSummary: Boolean(srcAm?.showSummary),
    };
  }

  return {
    phase: rawLms.phase || 'PART1_TRIVIA',
    part1Round: typeof rawLms.part1Round === 'number' ? rawLms.part1Round : 1,
    part2QuestionIndex: typeof rawLms.part2QuestionIndex === 'number' ? rawLms.part2QuestionIndex : 0,
    part2QuestionOrder: Array.isArray(rawLms.part2QuestionOrder)
      ? rawLms.part2QuestionOrder.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [],
    krampusStep: typeof rawLms.krampusStep === 'number' ? rawLms.krampusStep : 0,
    winnerTeamId: rawLms.winnerTeamId ?? null,
    elfBlockedTeamId: rawLms.elfBlockedTeamId ?? null,
    miseryPullTeamId: rawLms.miseryPullTeamId ?? null,
    miseryEndsAt: rawLms.miseryEndsAt ?? null,
    roundStock:
      rawLms.roundStock && typeof rawLms.roundStock === 'object'
        ? rawLms.roundStock
        : {
            CURSE_BOX: 0,
            SNIPER_SHOT: 0,
            MIRROR_SHIELD: 0,
            HELL_CHAINS: 0,
            EXECUTIONER_BRIBE: 0,
            REVIVE_POTION: 0,
            JETPACK: 0,
          },
    gameStock:
      rawLms.gameStock && typeof rawLms.gameStock === 'object'
        ? rawLms.gameStock
        : { HELL_CHAINS: 0, JETPACK: 0 },
    killFeed: Array.isArray(rawLms.killFeed) ? rawLms.killFeed : [],
    poisonedChalices: Array.isArray(rawLms.poisonedChalices) ? rawLms.poisonedChalices : [],
    chalicePicks:
      rawLms.chalicePicks && typeof rawLms.chalicePicks === 'object' ? { ...rawLms.chalicePicks } : {},
    splitStealPicks:
      rawLms.splitStealPicks && typeof rawLms.splitStealPicks === 'object' ? { ...rawLms.splitStealPicks } : {},
    dareGifts: Array.isArray(rawLms.dareGifts) ? rawLms.dareGifts : [],
    dareVotes:
      rawLms.dareVotes && typeof rawLms.dareVotes === 'object' ? { ...rawLms.dareVotes } : {},
    krampusDiceRoll: rawLms.krampusDiceRoll ?? null,
    teamDiceRolls:
      rawLms.teamDiceRolls && typeof rawLms.teamDiceRolls === 'object' ? { ...rawLms.teamDiceRolls } : {},
    greedTaxReport: Array.isArray(rawLms.greedTaxReport) ? rawLms.greedTaxReport : [],
    teamStates: normalizedTeamStates,
    part2StartSteps:
      rawLms.part2StartSteps && typeof rawLms.part2StartSteps === 'object'
        ? { ...rawLms.part2StartSteps }
        : { team1: 0, team2: 0, team3: 0, team4: 0 },
    part2Initialized: Boolean(rawLms.part2Initialized),
    startingStepBreakdown: {
      team1: {
        moneyBefore: Number(rawLms.startingStepBreakdown?.team1?.moneyBefore ?? 0),
        bonusSteps: Number(
          rawLms.startingStepBreakdown?.team1?.bonusSteps ??
            rawLms.part2StartSteps?.team1 ??
            normalizedTeamStates.team1.step ??
            0
        ),
      },
      team2: {
        moneyBefore: Number(rawLms.startingStepBreakdown?.team2?.moneyBefore ?? 0),
        bonusSteps: Number(
          rawLms.startingStepBreakdown?.team2?.bonusSteps ??
            rawLms.part2StartSteps?.team2 ??
            normalizedTeamStates.team2.step ??
            0
        ),
      },
      team3: {
        moneyBefore: Number(rawLms.startingStepBreakdown?.team3?.moneyBefore ?? 0),
        bonusSteps: Number(
          rawLms.startingStepBreakdown?.team3?.bonusSteps ??
            rawLms.part2StartSteps?.team3 ??
            normalizedTeamStates.team3.step ??
            0
        ),
      },
      team4: {
        moneyBefore: Number(rawLms.startingStepBreakdown?.team4?.moneyBefore ?? 0),
        bonusSteps: Number(
          rawLms.startingStepBreakdown?.team4?.bonusSteps ??
            rawLms.part2StartSteps?.team4 ??
            normalizedTeamStates.team4.step ??
            0
        ),
      },
    },
    poisonConfirmedTeams:
      rawLms.poisonConfirmedTeams && typeof rawLms.poisonConfirmedTeams === 'object'
        ? { ...rawLms.poisonConfirmedTeams }
        : {},
    poisonSources:
      rawLms.poisonSources && typeof rawLms.poisonSources === 'object' ? { ...rawLms.poisonSources } : {},
    dareTieBreakerActive: Boolean(rawLms.dareTieBreakerActive),
    dareTieBreakResults:
      rawLms.dareTieBreakResults && typeof rawLms.dareTieBreakResults === 'object'
        ? { ...rawLms.dareTieBreakResults }
        : {},
    usedDareWheelSliceIds: Array.isArray(rawLms.usedDareWheelSliceIds)
      ? rawLms.usedDareWheelSliceIds
      : [],
    activeDareWheelSliceId: rawLms.activeDareWheelSliceId ?? null,
    soulSacrificeUsedRound:
      rawLms.soulSacrificeUsedRound && typeof rawLms.soulSacrificeUsedRound === 'object'
        ? { ...rawLms.soulSacrificeUsedRound }
        : {},
    amidakuji: normalizedAmidakuji,
    bargain: Array.isArray(rawLms.bargain?.fallen) && Array.isArray(rawLms.bargain?.safe) ? rawLms.bargain : null,
    part2RevealBreakdown: Array.isArray(rawLms.part2RevealBreakdown) ? rawLms.part2RevealBreakdown : [],
    curseRolledThisRound: Boolean(rawLms.curseRolledThisRound),
    activeMinigame: rawLms.activeMinigame ?? null,
    lastMinigame: rawLms.lastMinigame ?? null,
    usedMinigames: Array.isArray(rawLms.usedMinigames) ? rawLms.usedMinigames : [],
    part1RoundBonusAll: typeof rawLms.part1RoundBonusAll === 'number' ? rawLms.part1RoundBonusAll : 0,
    deathDiceSpectatorVotes:
      rawLms.deathDiceSpectatorVotes && typeof rawLms.deathDiceSpectatorVotes === 'object'
        ? { ...rawLms.deathDiceSpectatorVotes }
        : {},
    deathDiceModifier: rawLms.deathDiceModifier ?? 0,
    deathDiceBaseKrampusRoll: rawLms.deathDiceBaseKrampusRoll ?? null,
    krampusRolled: Boolean(rawLms.krampusRolled),
    krampusDie1: rawLms.krampusDie1 ?? null,
    krampusDie2: rawLms.krampusDie2 ?? null,
    die2FakeFace: rawLms.die2FakeFace ?? null,
    krampusRollStartedAt: rawLms.krampusRollStartedAt ?? null,
    splitStealPredictions:
      rawLms.splitStealPredictions && typeof rawLms.splitStealPredictions === 'object'
        ? { ...rawLms.splitStealPredictions }
        : {},
    splitStealOutcome: rawLms.splitStealOutcome ?? null,
    part2HiddenStatementByTeam:
      rawLms.part2HiddenStatementByTeam && typeof rawLms.part2HiddenStatementByTeam === 'object'
        ? { ...rawLms.part2HiddenStatementByTeam }
        : {},
    part2PossessionPairs: Array.isArray(rawLms.part2PossessionPairs) ? rawLms.part2PossessionPairs : [],
    part2CollapsedCaughtTeams: Array.isArray(rawLms.part2CollapsedCaughtTeams)
      ? rawLms.part2CollapsedCaughtTeams
      : [],
    ...(rawLms.stairs ? { stairs: getStairsPranks(rawLms as LastManStandingState) } : {}),
  };
}

function sanitizeToyFactoryState(
  rawTf: Partial<ToyFactoryState> | undefined
): ToyFactoryState | undefined {
  if (!rawTf) return undefined;
  return {
    roundIndex: typeof rawTf.roundIndex === 'number' ? rawTf.roundIndex : 1,
    pairings: Array.isArray(rawTf.pairings) ? rawTf.pairings : [],
    usedDatasetIds: Array.isArray(rawTf.usedDatasetIds) ? rawTf.usedDatasetIds : [],
    selectedDatasetId: rawTf.selectedDatasetId ?? null,
    categoryBoxIndex: rawTf.categoryBoxIndex ?? null,
    categoryRevealEndsAt: rawTf.categoryRevealEndsAt ?? null,
    phase: rawTf.phase || 'ROLE_ANNOUNCE',
    prepEndsAt: rawTf.prepEndsAt ?? null,
    sortingDurationSec:
      typeof rawTf.sortingDurationSec === 'number' && rawTf.sortingDurationSec >= 60
        ? rawTf.sortingDurationSec
        : 120,
    assignments: Array.isArray(rawTf.assignments) ? rawTf.assignments : [],
    blackoutUsedByTeams: Array.isArray(rawTf.blackoutUsedByTeams) ? rawTf.blackoutUsedByTeams : [],
    blackoutEndAt: rawTf.blackoutEndAt ?? null,
    lastBlackoutTeamId: rawTf.lastBlackoutTeamId ?? null,
    darkGuard: rawTf.darkGuard ?? null,
    saboteurSubmissions:
      rawTf.saboteurSubmissions && typeof rawTf.saboteurSubmissions === 'object'
        ? { ...rawTf.saboteurSubmissions }
        : {},
    revealSlots: Array.isArray(rawTf.revealSlots) ? rawTf.revealSlots : [],
    ...(rawTf.elfHelpers && typeof rawTf.elfHelpers === 'object'
      ? { elfHelpers: { ...rawTf.elfHelpers } }
      : {}),
    mysterySpotlightActive: Boolean(rawTf.mysterySpotlightActive),
    imageZoomOpen: Boolean(rawTf.imageZoomOpen),
    game3CardsUnlocked: Boolean(rawTf.game3CardsUnlocked),
    topicTimeoutMessage: rawTf.topicTimeoutMessage ?? null,
  };
}

/**
 * Single Authoritative State Normalizer (`sanitizeGameState`).
 * Pure & idempotent: guarantees that EVERY `Record<TeamId, ...>` map across
 * Lobby & Games 1–4 is defined and safely populated for `'team1' | 'team2' | 'team3' | 'team4'`.
 */
export function sanitizeGameState(
  rawState: Partial<KrampusGameState> | null | undefined
): KrampusGameState {
  const base = INITIAL_GAME_STATE;
  const raw = rawState && typeof rawState === 'object' ? rawState : {};

  // 1. Normalize teams ('team1'..'team4' guaranteed non-null)
  const rawTeams = raw.teams && typeof raw.teams === 'object' ? raw.teams : ({} as Partial<Record<TeamId, Team>>);
  const teams = {} as Record<TeamId, Team>;
  for (const tid of TEAM_ORDER) {
    const defTeam = INITIAL_TEAMS[tid];
    const existing = rawTeams[tid];
    const sanitizedSubGm =
      existing && typeof existing === 'object' && existing.subGm?.name
        ? { ...existing.subGm, isSubGm: true }
        : buildDefaultTeamSubGm(tid);
    const rawMembers =
      existing && typeof existing === 'object' && Array.isArray(existing.members)
        ? existing.members.filter((m) => !m.isSubGm && m.name !== sanitizedSubGm.name)
        : [];
    const sanitizedMembers =
      rawMembers.length > 0 ? rawMembers : buildDefaultTeamMembers(tid);
    const rawRoster =
      existing && typeof existing === 'object' && Array.isArray(existing.roster)
        ? existing.roster.filter((n) => n !== sanitizedSubGm.name)
        : [];
    const sanitizedRoster =
      rawRoster.length > 0 ? rawRoster : sanitizedMembers.map((m) => m.name);
    teams[tid] = existing && typeof existing === 'object'
      ? {
          ...defTeam,
          ...existing,
          id: tid,
          number: defTeam.number,
          coins: typeof existing.coins === 'number' && Number.isFinite(existing.coins) ? existing.coins : defTeam.coins,
          shields: typeof existing.shields === 'number' && Number.isFinite(existing.shields) ? existing.shields : defTeam.shields,
          candles: typeof existing.candles === 'number' && Number.isFinite(existing.candles) ? existing.candles : defTeam.candles,
          roster: sanitizedRoster,
          members: sanitizedMembers,
          subGm: sanitizedSubGm,
        }
      : { ...defTeam, members: buildDefaultTeamMembers(tid), subGm: sanitizedSubGm };
  }

  // 2. Normalize round config + all per-game nested maps
  const rawRound: Partial<RoundConfig> =
    raw.round && typeof raw.round === 'object' ? raw.round : {};

  const defaultTeamZeros: Record<TeamId, number> = {
    team1: 0,
    team2: 0,
    team3: 0,
    team4: 0,
  };

  const sanitizedRound: RoundConfig = {
    ...base.round,
    ...rawRound,
    choices: Array.isArray(rawRound.choices) ? rawRound.choices : base.round.choices,
    correctChoices: Array.isArray(rawRound.correctChoices) ? rawRound.correctChoices : [],
    trapChoices: Array.isArray(rawRound.trapChoices) ? rawRound.trapChoices : [],
    snakeDraftOrder: Array.isArray(rawRound.snakeDraftOrder) ? rawRound.snakeDraftOrder : undefined,
    snakeDraftPicks: Array.isArray(rawRound.snakeDraftPicks) ? rawRound.snakeDraftPicks : [],
    pollMineEliminatedTeams: Array.isArray(rawRound.pollMineEliminatedTeams)
      ? rawRound.pollMineEliminatedTeams
      : [],
    chronoTrapsPlaced:
      rawRound.chronoTrapsPlaced && typeof rawRound.chronoTrapsPlaced === 'object'
        ? { ...rawRound.chronoTrapsPlaced }
        : {},
    chronoShields:
      rawRound.chronoShields && typeof rawRound.chronoShields === 'object'
        ? { ...defaultTeamZeros, ...rawRound.chronoShields }
        : { ...defaultTeamZeros },
    chronoQuotas:
      rawRound.chronoQuotas && typeof rawRound.chronoQuotas === 'object'
        ? { ...defaultTeamZeros, ...rawRound.chronoQuotas }
        : { ...defaultTeamZeros },
    chronoShieldInventory:
      rawRound.chronoShieldInventory && typeof rawRound.chronoShieldInventory === 'object'
        ? { ...defaultTeamZeros, ...rawRound.chronoShieldInventory }
        : { ...defaultTeamZeros },
    chronoShieldsActivated:
      rawRound.chronoShieldsActivated && typeof rawRound.chronoShieldsActivated === 'object'
        ? { ...defaultTeamZeros, ...rawRound.chronoShieldsActivated }
        : { ...defaultTeamZeros },
    chronoSpunWedges:
      rawRound.chronoSpunWedges && typeof rawRound.chronoSpunWedges === 'object'
        ? { ...rawRound.chronoSpunWedges }
        : {},
    chronoTrueTraps:
      rawRound.chronoTrueTraps && typeof rawRound.chronoTrueTraps === 'object'
        ? { ...defaultTeamZeros, ...rawRound.chronoTrueTraps }
        : { ...defaultTeamZeros },
    chronoKillFeed: Array.isArray(rawRound.chronoKillFeed) ? rawRound.chronoKillFeed : [],
    chronoRawAttacks: Array.isArray(rawRound.chronoRawAttacks) ? rawRound.chronoRawAttacks : [],
    chronoEventEffects: Array.isArray(rawRound.chronoEventEffects) ? rawRound.chronoEventEffects : [],
    chronoTeamSummaries:
      rawRound.chronoTeamSummaries && typeof rawRound.chronoTeamSummaries === 'object'
        ? { ...rawRound.chronoTeamSummaries }
        : {},
    chronoFastFingerClaims:
      rawRound.chronoFastFingerClaims && typeof rawRound.chronoFastFingerClaims === 'object'
        ? { ...rawRound.chronoFastFingerClaims }
        : {},
    chairAssignments:
      rawRound.chairAssignments && typeof rawRound.chairAssignments === 'object'
        ? { ...rawRound.chairAssignments }
        : {},
    offlineChairAssignments:
      rawRound.offlineChairAssignments && typeof rawRound.offlineChairAssignments === 'object'
        ? { ...rawRound.offlineChairAssignments }
        : {},
    offlineChairsAwardedDelta:
      rawRound.offlineChairsAwardedDelta && typeof rawRound.offlineChairsAwardedDelta === 'object'
        ? { ...rawRound.offlineChairsAwardedDelta }
        : {},
    toyFactory: sanitizeToyFactoryState(rawRound.toyFactory),
    lastMan:
      rawRound.lastMan
        ? sanitizeLastManState(rawRound.lastMan, teams)
        : rawRound.gameStage === 'TRIVIA_MURDER'
        ? sanitizeLastManState({}, teams)
        : undefined,
  };

  return {
    ...base,
    ...raw,
    rosterVersion: typeof raw.rosterVersion === 'number' ? raw.rosterVersion : base.rosterVersion ?? 0,
    teams,
    elfAuction: raw.elfAuction?.phase
      ? {
          // Firebase drops nulls and empty objects, so put them back.
          phase: raw.elfAuction.phase,
          current: raw.elfAuction.current ?? null,
          drawnAt: raw.elfAuction.drawnAt ?? null,
          price: raw.elfAuction.price ?? 0,
          leader: raw.elfAuction.leader ?? null,
          countdownEndsAt: raw.elfAuction.countdownEndsAt ?? null,
          sales: { ...(raw.elfAuction.sales || {}) },
          ...(raw.elfAuction.opening?.step && {
            opening: {
              step: raw.elfAuction.opening.step,
              bright: { ...NO_COUNTS, ...raw.elfAuction.opening.bright },
              bare: { ...NO_COUNTS, ...raw.elfAuction.opening.bare },
              lone: { ...raw.elfAuction.opening.lone },
            },
          }),
        }
      : null,
    round: sanitizedRound,
    submissions:
      raw.submissions && typeof raw.submissions === 'object' ? { ...raw.submissions } : {},
    buzzerQueue: Array.isArray(raw.buzzerQueue) ? raw.buzzerQueue : [],
    presets: Array.isArray(raw.presets) && raw.presets.length > 0 ? raw.presets : DEFAULT_PRESETS,
    completedStages: Array.isArray(raw.completedStages) ? raw.completedStages : [],
    coinTransactions: Array.isArray(raw.coinTransactions) ? raw.coinTransactions : [],
    securityWarnings: Array.isArray(raw.securityWarnings) ? raw.securityWarnings : [],
    ...(Array.isArray(raw.lastManPart2Questions)
      ? {
          lastManPart2Questions: raw.lastManPart2Questions.map((q) => ({
            ...q,
            clueText: typeof q.clueText === 'string' ? q.clueText.replace(/^(?:💡\s*)?(?:คำใบ้|เบาะแส)\s*[:：]\s*/i, '').trim() : '',
            statements: Array.isArray(q.statements)
              ? q.statements.map((st, idx) => {
                  const matched = typeof st.isMatch === 'boolean' ? st.isMatch : Boolean(st.isTrue);
                  return {
                    index: idx as 0 | 1 | 2,
                    text: st.text || '',
                    isMatch: matched,
                    isTrue: matched,
                  };
                })
              : q.statements,
          })),
        }
      : {}),
  };
}
