import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildToyFactoryPairings,
  createInitialLastManState,
  DEFAULT_PRESETS,
  INITIAL_GAME_STATE,
} from '../data/initialData';
import { KrampusGameState } from '../types/game';

function makeSmokeToyFactory() {
  return {
    roundIndex: 1,
    pairings: buildToyFactoryPairings(['team1', 'team2', 'team3', 'team4']),
    usedDatasetIds: [],
    selectedDatasetId: null,
    categoryBoxIndex: null,
    categoryRevealEndsAt: null,
    phase: 'TOPIC_SELECT' as const,
    prepEndsAt: null,
    assignments: [],
    revealSlots: [],
    blackoutActive: false,
    blackoutEndsAt: null,
  };
}

let mockState: KrampusGameState = structuredClone(INITIAL_GAME_STATE);

const noop = () => {};
const noopRes = () => ({ summary: [] });

vi.mock('../context/GameContext', () => ({
  storeTeamSessionToken: () => {},
  getStoredTeamSessionToken: () => '',
  useGame: () => ({
    state: mockState,
    lanIp: 'localhost',
    connectionMode: 'BROWSER_SYNC',
    isConnected: true,
    teamHeartbeats: {},
    pendingActions: {},
    actionSyncError: null,
    clearActionSyncError: noop,
    syncStalled: false,
    requestManualSync: noop,
    registerTeam: noop,
    bailoutNiceShield: noop,
    submitSnakeDraftPick: noop,
    updateTeamName: noop,
    forceSyncAllScreens: noop,
    undoCount: 0,
    getAuthoritativeNow: () => Date.now(),
    undoHostTransition: noop,
    pauseActiveTimer: noop,
    resumeActiveTimer: noop,
    extendActiveTimer: noop,
    cutActiveTimer: noop,
    adjustChronoItem: noop,
    expireActiveTimerNow: noop,
    setGameStage: noop,
    startMansionIntroSequence: noop,
    advanceMansionIntroSlide: noop,
    openWorldMapHub: noop,
    switchEightDoorsSubRound: noop,
    switchChronoSubRound: noop,
    finishEightDoorsGame: noop,
    spinChronoWheel: noop,
    setChronoDemoOpen: noop,
    setChronoForcedGachaEffect: noop,
    setGame2SpinSpeed: noop,
    drawChronoBrutalEvent: noop,
    startChronoTacticalAllocatePhase: noop,
    revealChronoTacticalPhase: noop,
    toggleChronoShowTacticalReveal: noop,
    launchChronoTrapGuessPhase: noop,
    finishChronoGame: noop,
    startToyFactoryGame: noop,
    selectToyFactoryDataset: noop,
    startToyFactoryMemorize: noop,
    startToyFactoryActionPhase: noop,
    triggerToyFactoryBlackout: noop,
    enterToyFactoryRevealPhase: noop,
    judgeToyFactorySlot: noop,
    revealAllToyFactorySlots: noop,
    revealToyFactoryMystery: noop,
    finalizeToyFactoryRound: noop,
    nextToyFactoryRound: noop,
    updateToyFactoryDataset: noop,
    finishToyFactoryGame: noop,
    toggleGame3CardsUnlocked: noop,
    startLastManStandingGame: noop,
    prepareLastManPart1Round: noop,
    startLastManPart1Trivia: noop,
    revealLastManPart1Trivia: noop,
    autoResolveMiseryPull: noop,
    enterLastManBlackMarket: noop,
    enterLastManMinigameRules: noop,
    enterLastManMinigame: noop,
    rollKrampusDeathDice: noop,
    revealLastManMinigame: noop,
    openLastManAmidakujiSummary: noop,
    advanceFromLastManMinigame: noop,
    triggerLastManFreezeWarning: noop,
    startLastManPart2Escape: noop,
    openLastManPart2Question: noop,
    revealLastManPart2Question: noop,
    nextLastManPart2Question: noop,
    updateLastManPart1Question: noop,
    updateLastManPart2Question: noop,
    lmsSoulSacrifice: noop,
    lmsMiseryPull: noop,
    lmsBuyItem: noop,
    buyExtraTime: noop,
    lmsMinigameAction: noop,
    lmsUseJetpack: noop,
    finishLastManStandingGame: noop,
    resolveSubRound2Auction: () => ({ winnerTeamId: null, winningBid: 0, message: '' }),
    updateRoundConfig: noop,
    updateChoiceOption: noop,
    toggleDoorOpened: noop,
    shuffleDoors: noop,
    loadPreset: noop,
    openQuestionPreview: noop,
    startTimer: noop,
    advanceGame1SnakeTurn: noop,
    lockRound: noop,
    revealRound: noopRes,
    resetRoundSubmissions: noop,
    adjustCoins: noop,
    setExactCoins: noop,
    adjustShields: noop,
    adjustLmsHearts: noop,
    adjustLmsStep: noop,
    adjustCandles: noop,
    toggleKillingFloor: noop,
    updateTeamProfile: noop,
    updateTeamRoster: noop,
    completeTeamRegistration: noop,
    toggleRoomLock: noop,
    toggleTeamTokenLock: noop,
    ensureTeamSessionTokens: noop,
    rotateTeamSessionToken: noop,
    unlockTeamDevice: noop,
    clearSecurityWarnings: noop,
    toggleLeaderboardOverlay: noop,
    toggleQrOverlay: noop,
    setGameMode: noop,
    setDisplayZoomPercent: noop,
    setDisplayViewMode: noop,
    toggleIntermission: noop,
    toggleGlobalRulesOverlay: noop,
    setDisplaySoundMuted: noop,
    setDisplayBgmMuted: noop,
    triggerDisplaySoundboard: noop,
    setGame1DoorRevealMode: noop,
    revealAllDoors: noop,
    submitPollMinePick: noop,
    setGame1TurnDuration: noop,
    setGame3SortingDuration: noop,
    toggleOfflineChairTeam: noop,
    clearAllOfflineChairs: noop,
    calculateAndAwardOfflineChairs: noop,
    submitTeamAnswer: noop,
    placeChronoTrap: noop,
    toggleChronoShield: noop,
    claimChronoYear: noop,
    pressTeamBuzzer: noop,
    triggerTeamAlert: noop,
    clearAlert: noop,
    setImageOverlay: noop,
    clearImageOverlay: noop,
    saveHostCheckpoint: noop,
    restoreHostCheckpoint: noop,
    deleteHostCheckpoint: noop,
    undoLastTransaction: noop,
    triggerHardResync: noop,
    resetGame: noop,
    sendPlayerHeartbeat: noop,
  }),
}));

import { AdminTopBar } from '../components/admin/AdminTopBar';
import { FinaleWorkspace } from '../components/admin/FinaleWorkspace';
import { Game1DoorsWorkspace } from '../components/admin/Game1DoorsWorkspace';
import { Game2ChronoWorkspace } from '../components/admin/Game2ChronoWorkspace';
import { Game3ToyFactoryWorkspace } from '../components/admin/Game3ToyFactoryWorkspace';
import { Game4LmsWorkspace } from '../components/admin/Game4LmsWorkspace';
import { LobbyWorkspace } from '../components/admin/LobbyWorkspace';
import { MonitorSidebar } from '../components/admin/MonitorSidebar';
import { ProjectorDisplay } from '../pages/ProjectorDisplay';

beforeAll(() => {
  if (typeof globalThis.window === 'undefined') {
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      location: { pathname: '/admin', origin: 'http://localhost:5173', hostname: 'localhost', port: '5173', protocol: 'http:' },
      localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
      sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
      innerWidth: 1920,
      innerHeight: 1080,
      addEventListener: noop,
      removeEventListener: noop,
    };
  }
  if (typeof globalThis.localStorage === 'undefined') {
    (globalThis as unknown as { localStorage: Record<string, unknown> }).localStorage = {
      getItem: () => null,
      setItem: noop,
      removeItem: noop,
    };
  }
});

beforeEach(() => {
  mockState = structuredClone(INITIAL_GAME_STATE);
});

describe('TDZ & Render Smoke Test across /admin and /display', () => {
  it('renders all /admin workspaces and chrome without ReferenceError / TDZ crash', () => {
    // 1. Lobby
    mockState.round.gameStage = 'LOBBY';
    expect(
      renderToStaticMarkup(
        <AdminTopBar
          activeTab="LOBBY"
          onSelectTab={noop}
          onOpenQr={noop}
          onOpenManual={noop}
          onOpenSettings={noop}
          onLockAdmin={noop}
        />
      )
    ).toContain('เปิดงาน');
    expect(renderToStaticMarkup(<LobbyWorkspace onEnterGame1={noop} />)).toBeTruthy();
    expect(renderToStaticMarkup(<MonitorSidebar />)).toBeTruthy();

    // 2. Game 1 (POLL_MINE)
    mockState.round.gameStage = 'POLL_MINE';
    mockState.round.inputMode = 'MODE_A_CHOICE';
    mockState.round.eightDoorsSubRound = 'SUB1_SURVIVAL';
    expect(
      renderToStaticMarkup(
        <Game1DoorsWorkspace onShowFeedback={noop} onAdvanceToGame2={noop} />
      )
    ).toContain('เกมที่ 1');

    // 3. Game 2 (TIMEJINX)
    mockState.round.gameStage = 'TIMEJINX';
    mockState.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    mockState.round.chronoPhase = 'SPIN_WHEEL';
    expect(
      renderToStaticMarkup(<Game2ChronoWorkspace onShowFeedback={noop} />)
    ).toContain('เกมที่ 2');

    // 4. Game 3 (QUIXORT)
    mockState.round.gameStage = 'QUIXORT';
    mockState.round.toyFactory = makeSmokeToyFactory();
    expect(
      renderToStaticMarkup(
        <Game3ToyFactoryWorkspace onAdvanceToGame4={noop} onOpenTeamsSettings={noop} />
      )
    ).toContain('เกมที่ 3');

    // 5. Game 4 (TRIVIA_MURDER) — Part 1 Trivia, Death Dice, and Part 2
    mockState.round.gameStage = 'TRIVIA_MURDER';
    mockState.round.lastMan = createInitialLastManState(mockState.teams);
    expect(renderToStaticMarkup(<Game4LmsWorkspace onGoToFinale={noop} />)).toContain('เกมที่ 4');
    mockState.round.lastMan.phase = 'PART1_MINIGAME';
    mockState.round.lastMan.activeMinigame = 'DEATH_DICE';
    expect(renderToStaticMarkup(<Game4LmsWorkspace onGoToFinale={noop} />)).toBeTruthy();
    mockState.round.lastMan.phase = 'PART2_QUESTION';
    expect(renderToStaticMarkup(<Game4LmsWorkspace onGoToFinale={noop} />)).toBeTruthy();

    // 6. Finale
    mockState.round.gameStage = 'FINALE';
    expect(renderToStaticMarkup(<FinaleWorkspace />)).toBeTruthy();
  });

  it('renders all /display game stages without ReferenceError / TDZ crash', () => {
    // Lobby & World Map
    mockState.round.gameStage = 'LOBBY';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    mockState.round.gameStage = 'WORLD_MAP';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();

    // Game 1
    mockState.round = {
      ...mockState.round,
      ...DEFAULT_PRESETS[0],
      gameStage: 'POLL_MINE',
      eightDoorsSubRound: 'SUB1_SURVIVAL',
      status: 'ACTIVE',
    };
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    mockState.round.status = 'REVEALED';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();

    // Game 2 (2.1, 2.2, 2.3)
    const g2 = DEFAULT_PRESETS.find((p) => p.gameStage === 'TIMEJINX')!;
    mockState.round = {
      ...mockState.round,
      ...g2,
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB1_CLASSIC',
      status: 'REVEALED',
    };
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    mockState.round.chronoSubRound = 'CHRONO_SUB2_TRAP';
    mockState.round.chronoPhase = 'SPIN_WHEEL';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    mockState.round.chronoSubRound = 'CHRONO_SUB3_FAST_FINGER';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();

    // Game 3
    mockState.round.gameStage = 'QUIXORT';
    mockState.round.toyFactory = makeSmokeToyFactory();
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();

    // Game 4 (Trivia + all 5 Minigames + Part 2)
    mockState.round.gameStage = 'TRIVIA_MURDER';
    mockState.round.lastMan = createInitialLastManState(mockState.teams);
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    for (const mg of ['DEATH_DICE', 'POISONED_WINE', 'AMIDAKUJI', 'DARE_VOTE', 'SPLIT_OR_STEAL'] as const) {
      mockState.round.lastMan.phase = 'PART1_MINIGAME';
      mockState.round.lastMan.activeMinigame = mg;
      expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    }
    mockState.round.lastMan.phase = 'PART2_QUESTION';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();

    // Finale
    mockState.round.gameStage = 'FINALE';
    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
  });

  it('renders TeamController across Game 1, Game 2, Game 3, and Game 4 active states without ReferenceError', async () => {
    (globalThis as unknown as { window?: unknown }).window = {
      location: { search: '?team=1', href: 'http://localhost/play?team=1' },
      history: { replaceState: noop },
      addEventListener: noop,
      removeEventListener: noop,
      setTimeout,
      clearTimeout,
    };
    (globalThis as unknown as { localStorage?: unknown }).localStorage = {
      getItem: () => null,
      setItem: noop,
      removeItem: noop,
    };

    const { TeamController } = await import('../pages/TeamController');
    mockState.teams.team1.isRegistered = true;

    // Game 1 active
    mockState.round = {
      ...mockState.round,
      ...DEFAULT_PRESETS[0],
      gameStage: 'POLL_MINE',
      eightDoorsSubRound: 'SUB1_SURVIVAL',
      status: 'ACTIVE',
      isTimerRunning: true,
      timerEndAt: Date.now() + 5000, // <= 10s exercises isPlayUrgent!
    };
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();

    // Game 2 active
    const g2 = DEFAULT_PRESETS.find((p) => p.gameStage === 'TIMEJINX')!;
    mockState.round = {
      ...mockState.round,
      ...g2,
      gameStage: 'TIMEJINX',
      chronoSubRound: 'CHRONO_SUB1_CLASSIC',
      status: 'ACTIVE',
      isTimerRunning: true,
      timerEndAt: Date.now() + 5000,
    };
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();

    // Game 3 active (TOPIC_SELECT)
    mockState.round.gameStage = 'QUIXORT';
    mockState.round.toyFactory = makeSmokeToyFactory();
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();

    // Game 4 active (Part 1 Trivia + Part 2 Select/Don't Select)
    mockState.round.gameStage = 'TRIVIA_MURDER';
    mockState.round.lastMan = createInitialLastManState(mockState.teams);
    mockState.round.lastMan.phase = 'PART1_TRIVIA';
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();
    mockState.round.lastMan.phase = 'PART2_QUESTION';
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();
  });

  it('renders ProjectorDisplay, TeamController, and MonitorSidebar across RTDB-stripped AMIDAKUJI & PART2 phases without TypeError', async () => {
    const { ProjectorDisplay } = await import('../pages/ProjectorDisplay');
    const { TeamController } = await import('../pages/TeamController');
    const { MonitorSidebar } = await import('../components/admin/MonitorSidebar');
    const { sanitizeGameState } = await import('../logic/sanitizeState');
    const { stripStaticDataForSync, rehydrateStateFromLocal } = await import('../logic/syncLogic');
    const { enterGame4AutoMinigame } = await import('../logic/game4');

    const stripEmpty = (v: unknown): unknown => {
      if (Array.isArray(v)) {
        const arr = v.map(stripEmpty).filter((x) => x !== undefined);
        return arr.length === 0 ? undefined : arr;
      }
      if (v && typeof v === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
          const c = stripEmpty(val);
          if (c !== undefined) out[k] = c;
        }
        return Object.keys(out).length === 0 ? undefined : out;
      }
      return v;
    };

    const roundTrip = (s: KrampusGameState): KrampusGameState =>
      sanitizeGameState(
        rehydrateStateFromLocal(
          (stripEmpty(stripStaticDataForSync(s)) || {}) as Partial<KrampusGameState>,
          INITIAL_GAME_STATE
        )
      );

    // 1. AMIDAKUJI (team1 safe spectator -> exercises MonitorSidebar bridge grid; team2 killing floor)
    let am = structuredClone(INITIAL_GAME_STATE);
    am.teams.team1.isRegistered = true;
    am.round.gameStage = 'TRIVIA_MURDER';
    am.round.lastMan = createInitialLastManState(am.teams);
    am.round.lastMan.activeMinigame = 'AMIDAKUJI';
    am.round.lastMan.teamStates.team1.inKillingFloor = false;
    am.round.lastMan.teamStates.team2.inKillingFloor = true;
    am = enterGame4AutoMinigame(am, 10_000, 30);
    mockState = roundTrip(am);

    expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
    expect(renderToStaticMarkup(<TeamController />)).toBeTruthy();
    expect(renderToStaticMarkup(<MonitorSidebar />)).toBeTruthy();

    // 2. PART2_CLUE -> PART2_QUESTION -> PART2_REVEAL -> CHAMPION rendered separately as team1, team2, team3, team4
    for (const phase of ['PART2_CLUE', 'PART2_QUESTION', 'PART2_REVEAL', 'CHAMPION'] as const) {
      const p2 = structuredClone(mockState);
      p2.teams.team1.isRegistered = true;
      p2.teams.team2.isRegistered = true;
      p2.teams.team3.isRegistered = true;
      p2.teams.team4.isRegistered = true;
      p2.round.lastMan!.phase = phase;
      p2.round.lastMan!.winnerTeamId = phase === 'CHAMPION' ? 'team2' : null;
      const rtP2 = roundTrip(p2);
      rtP2.teamSessionTokens = { team1: 'T1', team2: 'T2', team3: 'T3', team4: 'T4' };
      mockState = rtP2;

      expect(renderToStaticMarkup(<ProjectorDisplay />)).toBeTruthy();
      expect(renderToStaticMarkup(<MonitorSidebar />)).toBeTruthy();

      for (const teamNum of [1, 2, 3, 4] as const) {
        (globalThis as unknown as { window?: unknown }).window = {
          location: {
            search: `?team=${teamNum}&token=T${teamNum}`,
            href: `http://localhost/play?team=${teamNum}&token=T${teamNum}`,
          },
          history: { replaceState: noop },
          addEventListener: noop,
          removeEventListener: noop,
          setTimeout,
          clearTimeout,
        };
        const html = renderToStaticMarkup(<TeamController />);
        expect(html).toBeTruthy();
        expect(html).toContain('ของที่แก๊งเจ้ามี');
        expect(html).toContain('ดวง');
        expect(html).toContain('ขั้น ');
      }
    }

    // 3. Persistent Team Resource Bar in Room 1 (Money + Torches + Eliminated badge)
    const g1 = structuredClone(INITIAL_GAME_STATE);
    g1.teamSessionTokens = { team1: 'T1', team2: 'T2', team3: 'T3', team4: 'T4' };
    g1.teams.team1.isRegistered = true;
    g1.teams.team1.coins = 1400;
    g1.teams.team1.shields = 2;
    g1.round.gameStage = 'POLL_MINE';
    g1.round.eightDoorsSubRound = 'SUB3_POLARITY';
    g1.round.pollMineEliminatedTeams = ['team1'];
    mockState = g1;
    (globalThis as unknown as { window?: unknown }).window = {
      location: { search: '?team=1&token=T1', href: 'http://localhost/play?team=1&token=T1' },
      history: { replaceState: noop },
      addEventListener: noop,
      removeEventListener: noop,
      setTimeout,
      clearTimeout,
    };
    const g1Html = renderToStaticMarkup(<TeamController />);
    expect(g1Html).toContain('1,400 ฿');
    expect(g1Html).toContain('ไม่รอด');
    g1.round.pollMineEliminatedTeams = [];
    const g1InPlayHtml = renderToStaticMarkup(<TeamController />);
    expect(g1InPlayHtml).toContain('ไฟ 2 ดวง');
    expect(g1InPlayHtml).not.toContain('ไม่รอด');
  });
});
