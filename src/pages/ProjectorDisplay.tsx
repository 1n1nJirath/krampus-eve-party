import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPollMineTargetText } from '../logic/pollMine';
import confetti from 'canvas-confetti';
import {
  Crown,
  Skull,
  Coins,
  Volume2,
  VolumeX,
  Maximize2,
  Lock,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
  Eye,
  Swords,
  Shield,
  Gavel,
  BookOpen,
  Music,
  AlertTriangle,
  Monitor,
  Projector,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { getPart2QuestionByIndex } from '../logic/game4';
import { soundFX } from '../utils/sound';
import { bgmEngine, BgmTrack } from '../utils/bgm';
import {
  BLACK_MARKET_ITEMS,
  CURSE_CATALOG,
  TEAM_ORDER,
  getActiveTeamIds,
  getChronoNetTraps,
  getChronoSliderStep,
  getChronoTrapsReceived,
  getSuggestedSafeRange,
  scoreChronoTeam,
} from '../data/initialData';
import { getQuestionsForMode } from '../logic/questionModeLogic';
import {
  computeFinaleSharedRanking,
  computeSharedTeamsRanking,
  getDisplayTeamLabel,
  getNormalizedChairAssignments,
  scoreGame13ChairAssignment,
} from '../logic/adminFlowLogic';
import { formatMemberYearBadge, normalizeTeamMembers } from '../logic/rosterLogic';
import { STORY_SLIDES } from '../data/storySlides';
import { ExtraTimeBanner } from '../components/ExtraTimeBanner';
import { CountdownTimer } from '../components/CountdownTimer';
import {
  SnowPineForestFrame,
  StageCardIllustration,
  TeamSouthParkAvatar,
} from '../components/SouthParkArt';
import { PhaseBriefingModal, getPhaseBriefingKey } from '../components/PhaseBriefingModal';
import { MansionIntroHubDisplay } from '../components/MansionIntroHubDisplay';
import { SafeActionButton } from '../components/SafeActionButton';
import { MansionDoorDisplayCard } from '../components/MansionDoorCard';
import { PollMineDoorRevealOverlay } from '../components/PollMineDoorRevealOverlay';
import { Game1BottomMascotHud, Game1SummaryStage } from '../components/Game1TeamStageHud';
import { URGENT_THRESHOLD_SEC } from '../logic/syncLogic';
import { getPollMineTargetRange, isPollMineWaitMode } from '../logic/pollMine';
import { ChronoWheel12 } from '../components/ChronoWheel12';
import { ChronoBrutalEventSlotMachine } from '../components/ChronoBrutalEventSlotMachine';
import { Game2CinemaDisplay } from '../components/Game2CinemaDisplay';
import { Game22EventExplainStage } from '../components/Game22EventExplainStage';
import { Game22TrapPlacementDisplay } from '../components/Game22TrapPlacementDisplay';
import { Game13AmphitheaterDisplay } from '../components/Game13AmphitheaterDisplay';
import { Game23ChairsDisplay } from '../components/Game23ChairsDisplay';
import { Game3ToyFactoryDisplay } from '../components/Game3ToyFactoryDisplay';
import { Game4Part2StaircaseDisplay } from '../components/Game4Part2StaircaseDisplay';
import { Game4CastleBackdrop } from '../components/Game4CastleBackdrop';
import { Game4MinigameRulesSlide } from '../components/Game4MinigameRulesSlide';
import { MinigamePosterIntro } from '../components/manor/MinigamePosterIntro';
import { SaboteurPopUpOverlay } from '../components/SaboteurPopUpOverlay';
import { ChronoTacticalRevealBoard } from '../components/ChronoTacticalRevealBoard';
import { Dice3DCube } from '../components/Dice3DCube';
import { DeathDiceRitualStage } from '../components/DeathDiceRitualStage';
import { DarevoteTrollWheel } from '../components/DarevoteTrollWheel';
import { PoisonedWineTable } from '../components/PoisonedWineTable';
import { AmidakujiBoard } from '../components/AmidakujiBoard';
import { GAME4_ASSETS } from '../config/game4Assets';
import { MANOR_ASSETS } from '../config/manorAssets';
import { KRAMPUS_SPRITES, KrampusPose, resolveKrampusWithUrgency } from '../utils/krampusSprites';
import {
  calculateOfflineChronoScores,
  CHRONO_WHEEL_WEDGES,
  getChronoBrutalEventMeta,
  getDeterministicLockedParity,
} from '../logic/chronoLogic';
import { useScreenWakeLock } from '../utils/useScreenWakeLock';
import { DisplayMode, GameStage, TeamId } from '../types/game';

const STAGE_META: Record<GameStage, { badge: string; name: string; color: string }> = {
  LOBBY: {
    badge: 'LOBBY • SOUTH PARK CUTOUT EDITION',
    name: 'THE KRAMPUS EVE - มหากาพย์การเอาชีวิตรอดในคืนคริสต์มาสอีฟ',
    color: 'from-red-900 via-slate-900 to-emerald-950',
  },
  WORLD_MAP: {
    badge: 'KRAMPUS MANSION • WORLD MAP',
    name: 'แผนที่คฤหาสน์ครามปุส (Mansion World Map)',
    color: 'from-amber-950 via-red-950 to-slate-950',
  },
  POLL_MINE: {
    badge: 'GAME 1 • THE DOORS OF DOOM',
    name: 'THE DOORS OF DOOM',
    color: 'from-amber-900/80 via-red-950 to-slate-950',
  },
  TIMEJINX: {
    badge: 'GAME 2 • THE CHRONO CRUSH',
    name: 'THE CHRONO CRUSH (กงล้อกาลเวลาของครามปุส)',
    color: 'from-emerald-950 via-slate-900 to-amber-950',
  },
  QUIXORT: {
    badge: 'GAME 3 • THE TOY FACTORY CHAOS',
    name: 'THE TOY FACTORY CHAOS (สายพานคัดแยกของเล่นผีสิง)',
    color: 'from-purple-950 via-red-950 to-slate-950',
  },
  TRIVIA_MURDER: {
    badge: 'GAME 4 • THE LAST MAN STANDING',
    name: 'THE LAST MAN STANDING (ลานประหารคริสต์มาส)',
    color: 'from-red-950 via-black to-red-950',
  },
  FINALE: {
    badge: 'JUDGMENT NIGHT • FINALE',
    name: 'คำพิพากษาแห่งครามปุส (Nice vs Naughty List)',
    color: 'from-amber-900 via-red-950 to-black',
  },
};

export const ProjectorDisplay: React.FC = () => {
  const {
    state,
    syncStalled,
    requestManualSync,
    spinChronoWheel,
    settleChronoWheelSpin,
    setChronoDemoOpen,
    setDisplayZoom,
    closeLeaderboardAndReturnToMap,
    getAuthoritativeNow,
  } = useGame();
  useScreenWakeLock(true);
  const {
    round,
    teams,
    submissions,
    buzzerQueue,
    showLeaderboardOverlay,
    krampusAlertMessage,
  } = state;

  // Read-only local projector SFX mute (separated from BGM!)
  const [localSfxMuted, setLocalSfxMuted] = useState(false);
  const effectiveSound = state.soundEnabled && !localSfxMuted;
  const effectiveBgmEnabled = state.bgmEnabled !== false;
  useEffect(() => {
    soundFX.setEnabled(effectiveSound);
  }, [effectiveSound]);

  // Mount-scoped Main BGM guard: ONLY /display is allowed to run bgmEngine
  useEffect(() => {
    bgmEngine.setDisplayMounted(true);
    return () => {
      bgmEngine.setDisplayMounted(false);
    };
  }, []);

  useEffect(() => {
    bgmEngine.setHostEnabled(effectiveBgmEnabled);
  }, [effectiveBgmEnabled]);

  // Phase Rules & Demo Briefing Screen state (local dismissal only; paused until Host starts)
  const activePhaseKey = getPhaseBriefingKey(round);
  const [dismissedPhases, setDismissedPhases] = useState<Record<string, boolean>>({});
  const [forceBriefing, setForceBriefing] = useState(false);

  // BGM Engine UI state & Synchronization
  const [showBgmMenu, setShowBgmMenu] = useState(false);
  const [bgmInfo, setBgmInfo] = useState(() => ({
    currentTrack: bgmEngine.getCurrentTrack(),
    isPlaying: bgmEngine.getCurrentTrack() !== 'OFF' && !bgmEngine.isMuted(),
    volume: bgmEngine.getVolume(),
    autoMode: bgmEngine.getAutoMode(),
    isUsingFallback: false,
    muted: bgmEngine.isMuted(),
  }));

  useEffect(() => {
    return bgmEngine.subscribe(setBgmInfo);
  }, []);

  useEffect(() => {
    setForceBriefing(false);
  }, [activePhaseKey]);

  useEffect(() => {
    if (round.briefingOpen && activePhaseKey) {
      setDismissedPhases((prev) => ({ ...prev, [activePhaseKey]: false }));
    }
  }, [round.briefingOpen, activePhaseKey]);

  const showPhaseBriefing = Boolean(
    activePhaseKey && (forceBriefing || (round.briefingOpen && !dismissedPhases[activePhaseKey]))
  );

  useEffect(() => {
    if (!effectiveBgmEnabled || bgmInfo.muted) {
      bgmEngine.stop();
      return;
    }
    bgmEngine.syncWithGameState(round.gameStage, round.status, null, showPhaseBriefing);
  }, [effectiveBgmEnabled, bgmInfo.muted, round.gameStage, round.status, showPhaseBriefing]);

  const isGame22SpinWheel =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    round.chronoPhase === 'SPIN_WHEEL';
  const isGame22Event =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    round.chronoPhase === 'GAME2_2_EVENT';
  const isGame22TacticalReveal =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL';
  const isGame22TrapPlacement =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase === 'PRE_TRAP_WARNING' ||
      round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
      round.chronoPhase === 'TRAP_PLACEMENT');
  const isSpecialGame22View =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase === 'SPIN_WHEEL' ||
      round.chronoPhase === 'GAME2_2_EVENT' ||
      round.chronoPhase === 'PRE_TRAP_WARNING' ||
      round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
      round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ||
      round.chronoPhase === 'TRAP_PLACEMENT');
  const isGame3ToyConveyor =
    round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  const isGame4Part2Staircase =
    round.gameStage === 'TRIVIA_MURDER' &&
    Boolean(round.lastMan) &&
    (round.lastMan!.phase.startsWith('PART2_') || round.lastMan!.phase === 'CHAMPION');
  const isSpecialGame4View =
    round.gameStage === 'TRIVIA_MURDER' && Boolean(round.lastMan);
  const isStandbyPrep = false;
  const isGame2CinemaAuditorium =
    round.gameStage === 'TIMEJINX' &&
    round.inputMode === 'MODE_B_YEAR' &&
    !isStandbyPrep &&
    !isSpecialGame22View &&
    (round.chronoSubRound || 'CHRONO_SUB1_CLASSIC') !== 'CHRONO_SUB3_FAST_FINGER';
  const isGame13Amphitheater =
    round.gameStage === 'POLL_MINE' &&
    round.inputMode === 'MODE_A_CHOICE' &&
    !isStandbyPrep &&
    (round.eightDoorsSubRound || 'SUB1_SURVIVAL') === 'SUB3_POLARITY';
  const isGame23ChairsAuditorium =
    round.gameStage === 'TIMEJINX' &&
    round.inputMode === 'MODE_B_YEAR' &&
    !isStandbyPrep &&
    (round.chronoSubRound || 'CHRONO_SUB1_CLASSIC') === 'CHRONO_SUB3_FAST_FINGER';

  const [localDisplayModeOverride, setLocalDisplayModeOverride] = useState<DisplayMode | null>(
    null
  );
  const [bgArtFailed, setBgArtFailed] = useState(false);
  const [krampusArtFailed, setKrampusArtFailed] = useState(false);
  const [krampusAngryFailed, setKrampusAngryFailed] = useState(false);

  const syncedDisplayMode: DisplayMode = state.displayMode === 'tv' ? 'tv' : 'projector';
  const effectiveDisplayMode: DisplayMode = localDisplayModeOverride ?? syncedDisplayMode;

  const toggleLocalDisplayMode = () => {
    setLocalDisplayModeOverride((prev) => {
      const current = prev ?? syncedDisplayMode;
      const next: DisplayMode = current === 'projector' ? 'tv' : 'projector';
      return next === syncedDisplayMode ? null : next;
    });
  };

  const activeStageArt =
    round.gameStage === 'POLL_MINE'
      ? '/assets/art/bg-game1-doors.webp'
      : round.gameStage === 'TIMEJINX'
      ? '/assets/art/bg-game2-chrono.webp'
      : round.gameStage === 'QUIXORT'
      ? '/assets/art/bg-game3-toy.webp'
      : round.gameStage === 'TRIVIA_MURDER'
      ? '/assets/art/bg-game4-lms.webp'
      : '/assets/art/bg-lobby.webp';

  useEffect(() => {
    setBgArtFailed(false);
  }, [activeStageArt]);

  const isDenseTriviaGrid =
    (round.gameStage === 'TRIVIA_MURDER' &&
      (round.lastMan?.phase === 'PART1_TRIVIA' ||
        round.lastMan?.phase === 'PART1_TRIVIA_REVEAL' ||
        round.lastMan?.phase === 'PART2_QUESTION' ||
        round.lastMan?.phase === 'PART2_REVEAL')) ||
    (round.gameStage === 'POLL_MINE' && round.status === 'ACTIVE');

  const isKrampusProminentScreen = round.gameStage === 'LOBBY' || isStandbyPrep;

  // Shared Standard Competition Ranking ("1224" ranking by Holy Coins)
  const rankedTeams = useMemo(() => {
    return computeSharedTeamsRanking(teams);
  }, [teams]);

  // Trigger sequential Finale SFX & celebratory confetti strictly on /display
  const prevFinaleStepRef = useRef<number>(-1);
  useEffect(() => {
    if (round.gameStage !== 'FINALE') {
      prevFinaleStepRef.current = -1;
      return;
    }
    const step = Math.max(0, Math.min(4, round.finaleRevealStep ?? 0));
    if (step === prevFinaleStepRef.current) return;
    prevFinaleStepRef.current = step;

    if (step === 1 || step === 2 || step === 3) {
      if (step >= 2) soundFX.playFinaleDrumroll();
      const stampTimer = window.setTimeout(() => {
        soundFX.playWastedStamp();
      }, step >= 2 ? 480 : 120);
      return () => window.clearTimeout(stampTimer);
    }
    if (step === 4) {
      soundFX.playChampionFanfare();
      confetti({
        particleCount: 140,
        spread: 110,
        origin: { y: 0.55 },
        colors: ['#F6C76A', '#10B981', '#FDE68A', '#FFFFFF'],
      });
      const burst2 = window.setTimeout(() => {
        confetti({
          particleCount: 90,
          spread: 130,
          origin: { x: 0.25, y: 0.6 },
          colors: ['#F6C76A', '#34D399', '#FFF6EA'],
        });
        confetti({
          particleCount: 90,
          spread: 130,
          origin: { x: 0.75, y: 0.6 },
          colors: ['#F6C76A', '#34D399', '#FFF6EA'],
        });
      }, 650);
      return () => window.clearTimeout(burst2);
    }
  }, [round.gameStage, round.finaleRevealStep]);

  // Trigger confetti & Dynamic Tension BGM for Game 4 & Finale
  useEffect(() => {
    if (showLeaderboardOverlay) {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#eab308', '#facc15', '#dc2626', '#15803d'],
      });
    }
  }, [showLeaderboardOverlay, round.gameStage]);

  useEffect(() => {
    if (round.gameStage === 'FINALE') {
      bgmEngine.setGame4BgmMode('FINALE');
      const dropTimer = window.setTimeout(() => {
        bgmEngine.playWastedBassDrop();
      }, 900);
      return () => {
        window.clearTimeout(dropTimer);
        bgmEngine.setGame4BgmMode('OFF');
      };
    }

    if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
      const lms = round.lastMan;
      if (lms.phase === 'CHAMPION') {
        bgmEngine.setGame4BgmMode('FINALE');
      } else if (lms.phase === 'PART1_MINIGAME' || lms.phase === 'PART1_MINIGAME_REVEAL') {
        bgmEngine.setGame4BgmMode('MINIGAME');
      } else if (lms.phase.startsWith('PART2_')) {
        const activeTids = getActiveTeamIds(teams);
        const anyCloseToWin = activeTids.some(
          (tid) => !lms.teamStates[tid]?.isGhost && (lms.teamStates[tid]?.step ?? 0) >= 18
        );
        const krampusClose = activeTids.some(
          (tid) =>
            !lms.teamStates[tid]?.isGhost &&
            (lms.teamStates[tid]?.step ?? 0) - lms.krampusStep <= 2
        );
        bgmEngine.setGame4BgmMode(anyCloseToWin || krampusClose ? 'PART2_CLIMAX' : 'PART2_NORMAL');
      } else {
        bgmEngine.setGame4BgmMode('PART1_TRIVIA');
      }
      return;
    }

    bgmEngine.setGame4BgmMode('OFF');
  }, [round.gameStage, round.lastMan, teams]);

  useEffect(() => {
    return () => {
      bgmEngine.setGame4BgmMode('OFF');
    };
  }, []);

  // Game 3 ("THE TOY FACTORY") live timer, urgent countdown warning SFX & Factory-Hacked Blackout audio
  const [toyNowMs, setToyNowMs] = useState<number>(() => getAuthoritativeNow());
  const lastPrepSuspenseSecRef = useRef<number>(-1);
  const lastActionUrgentSecRef = useRef<number>(-1);
  const wasBlackoutActiveRef = useRef<boolean>(false);
  const isToyFactoryDisplay = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  useEffect(() => {
    if (!isToyFactoryDisplay) return;
    setToyNowMs(getAuthoritativeNow());
    const id = setInterval(() => setToyNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [isToyFactoryDisplay, getAuthoritativeNow]);

  const toyPrepSec =
    isToyFactoryDisplay && round.toyFactory?.prepEndsAt
      ? Math.max(0, Math.ceil((round.toyFactory.prepEndsAt - toyNowMs) / 1000))
      : 0;

  const isToyBlackoutLive =
    isToyFactoryDisplay &&
    round.toyFactory?.phase === 'ACTION' &&
    typeof round.toyFactory?.blackoutEndAt === 'number' &&
    toyNowMs < round.toyFactory.blackoutEndAt;

  // Game 3 MEMORIZE (60s) final-10s warning SFX (10..4 ticks, 3..1 chimes, 0 buzzer)
  useEffect(() => {
    if (
      round.gameStage !== 'QUIXORT' ||
      round.toyFactory?.phase !== 'PREP_10S' ||
      round.isTimerRunning === false
    ) {
      lastPrepSuspenseSecRef.current = -1;
      return;
    }
    if (toyPrepSec >= 0 && toyPrepSec <= 10 && toyPrepSec !== lastPrepSuspenseSecRef.current) {
      lastPrepSuspenseSecRef.current = toyPrepSec;
      soundFX.playGame3CountdownCue(toyPrepSec);
    }
  }, [round.gameStage, round.toyFactory?.phase, round.isTimerRunning, toyPrepSec]);

  // Game 3 SORTING (120s) final-10s warning SFX
  useEffect(() => {
    if (
      round.gameStage !== 'QUIXORT' ||
      round.toyFactory?.phase !== 'ACTION' ||
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      typeof round.timerEndAt !== 'number' ||
      isToyBlackoutLive
    ) {
      lastActionUrgentSecRef.current = -1;
      return;
    }
    const secLeft = Math.max(0, Math.ceil((round.timerEndAt - toyNowMs) / 1000));
    if (secLeft >= 0 && secLeft <= 10 && secLeft !== lastActionUrgentSecRef.current) {
      lastActionUrgentSecRef.current = secLeft;
      soundFX.playGame3CountdownCue(secLeft);
    }
  }, [
    round.gameStage,
    round.toyFactory?.phase,
    round.status,
    round.isTimerRunning,
    round.timerEndAt,
    isToyBlackoutLive,
    toyNowMs,
  ]);

  // Game 3 Chaotic Factory-Hacked 12s Blackout audio + Power-Restore clunk + guaranteed cleanup
  useEffect(() => {
    const canPlayBlackoutAudio =
      round.gameStage === 'QUIXORT' &&
      round.toyFactory?.phase === 'ACTION' &&
      round.isTimerRunning !== false &&
      isToyBlackoutLive;

    if (canPlayBlackoutAudio && !wasBlackoutActiveRef.current) {
      wasBlackoutActiveRef.current = true;
      const remMs = Math.max(
        1000,
        (round.toyFactory?.blackoutEndAt || toyNowMs + 12000) - toyNowMs
      );
      soundFX.startFactoryHackedBlackoutAudio(remMs);
    } else if (!canPlayBlackoutAudio && wasBlackoutActiveRef.current) {
      const naturalExpiry =
        round.gameStage === 'QUIXORT' &&
        round.toyFactory?.phase === 'ACTION' &&
        round.isTimerRunning !== false &&
        typeof round.toyFactory?.blackoutEndAt === 'number' &&
        toyNowMs >= round.toyFactory.blackoutEndAt;
      wasBlackoutActiveRef.current = false;
      if (naturalExpiry) {
        soundFX.playPowerRestoreClunk();
      } else {
        soundFX.stopFactoryHackedBlackoutAudio();
      }
    }
  }, [
    round.gameStage,
    round.toyFactory?.phase,
    round.toyFactory?.blackoutEndAt,
    round.isTimerRunning,
    isToyBlackoutLive,
    toyNowMs,
  ]);

  useEffect(() => {
    return () => {
      soundFX.stopFactoryHackedBlackoutAudio();
    };
  }, []);

  // Mode B (Timejinx) submission speed ranking + closest year calculation
  const timejinxRanking = useMemo(() => {
    const list = TEAM_ORDER.filter((tid) => submissions[tid] !== undefined).map((tid) => {
      const sub = submissions[tid]!;
      const year = Number(sub.value) || 0;
      const diff = Math.abs(year - round.targetYear);
      return {
        teamId: tid,
        year,
        diff,
        elapsedMs: sub.elapsedMs,
        submittedAt: sub.submittedAt,
      };
    });

    const bySpeed = [...list].sort((a, b) => a.submittedAt - b.submittedAt);
    const speedRankMap: Partial<Record<TeamId, number>> = {};
    bySpeed.forEach((item, idx) => {
      speedRankMap[item.teamId] = idx + 1;
    });

    const byAccuracy = [...list].sort((a, b) => {
      if (a.diff !== b.diff) return a.diff - b.diff;
      return a.elapsedMs - b.elapsedMs;
    });
    const bestTeamId = byAccuracy[0]?.teamId || null;

    return { speedRankMap, bestTeamId };
  }, [submissions, round.targetYear]);

  // Mode D (Unique Number 1-10) analysis
  const uniqueNumberAnalysis = useMemo(() => {
    const counts: Record<string, number> = {};
    TEAM_ORDER.forEach((tid) => {
      const v = submissions[tid]?.value;
      if (v !== undefined && v !== '') {
        counts[String(v)] = (counts[String(v)] || 0) + 1;
      }
    });

    const uniqueTeams = TEAM_ORDER.filter((tid) => {
      const v = submissions[tid]?.value;
      return v !== undefined && counts[String(v)] === 1;
    }).map((tid) => ({
      teamId: tid,
      num: Number(submissions[tid]!.value),
    }));

    uniqueTeams.sort((a, b) =>
      round.uniqueRule === 'HIGHEST' ? b.num - a.num : a.num - b.num
    );

    return {
      counts,
      winnerTeamId: uniqueTeams[0]?.teamId || null,
    };
  }, [submissions, round.uniqueRule]);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const stageInfo = STAGE_META[round.gameStage] || STAGE_META.POLL_MINE;
  const latestTx = state.transactions[0];
  const isEightDoorsGame = round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE';
  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';
  const isGame4Part1 =
    round.gameStage === 'TRIVIA_MURDER' &&
    Boolean(round.lastMan) &&
    !round.lastMan!.phase.startsWith('PART2_') &&
    round.lastMan!.phase !== 'CHAMPION';
  const toyAlertSeconds =
    round.gameStage === 'QUIXORT' && round.toyFactory?.phase === 'PREP_10S'
      ? toyPrepSec
      : 0;
  const showFloatingTimer =
    round.gameStage !== 'LOBBY' &&
    round.gameStage !== 'WORLD_MAP' &&
    round.gameStage !== 'FINALE' &&
    !isGame22SpinWheel &&
    !isGame22Event &&
    !isGame22TrapPlacement &&
    !isGame22TacticalReveal &&
    !isGame2CinemaAuditorium &&
    !isGame13Amphitheater &&
    !isGame23ChairsAuditorium &&
    !isGame3ToyConveyor &&
    !isGame4Part2Staircase &&
    !isStandbyPrep;

  // Global Urgent Red Countdown Border & All-Teams-Submitted SFX (Games 1-4)
  const [urgentNowMs, setUrgentNowMs] = useState<number>(() => getAuthoritativeNow());
  useEffect(() => {
    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      typeof round.timerEndAt !== 'number'
    ) {
      return;
    }
    setUrgentNowMs(getAuthoritativeNow());
    const id = setInterval(() => setUrgentNowMs(getAuthoritativeNow()), 200);
    return () => clearInterval(id);
  }, [round.status, round.isTimerRunning, round.timerEndAt, getAuthoritativeNow]);

  const urgentSecLeft =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    typeof round.timerEndAt === 'number'
      ? Math.max(0, Math.ceil((round.timerEndAt - urgentNowMs) / 1000))
      : null;
  const urgentThreshold = URGENT_THRESHOLD_SEC;
  const isGame3PrepUrgent =
    isToyFactoryDisplay &&
    round.toyFactory?.phase === 'PREP_10S' &&
    round.isTimerRunning !== false &&
    toyPrepSec > 0 &&
    toyPrepSec <= 10;
  const showUrgentRedBorder =
    isGame3PrepUrgent ||
    (urgentSecLeft !== null && urgentSecLeft > 0 && urgentSecLeft <= urgentThreshold);

  const allLockedChimeKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (round.status !== 'ACTIVE') return;
    const activeTids = getActiveTeamIds(teams);
    if (activeTids.length === 0) return;

    let expectedCount = activeTids.length;
    let submittedCount = activeTids.filter((tid) => Boolean(submissions[tid])).length;

    if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
      const lms = round.lastMan;
      if (lms.phase === 'PART1_TRIVIA') {
        const living = activeTids.filter((tid) => !lms.teamStates[tid]?.isGhost);
        expectedCount = living.length;
        submittedCount = living.filter((tid) => Boolean(submissions[tid])).length;
      } else if (lms.phase === 'PART1_MINIGAME') {
        const kf = activeTids.filter(
          (tid) => !lms.teamStates[tid]?.isGhost && lms.teamStates[tid]?.inKillingFloor
        );
        if (lms.activeMinigame === 'DEATH_DICE') {
          expectedCount = kf.length;
          submittedCount = kf.filter((tid) => lms.teamDiceRolls?.[tid] !== undefined).length;
        } else if (lms.activeMinigame === 'SPLIT_OR_STEAL') {
          expectedCount = kf.length;
          submittedCount = kf.filter((tid) => Boolean(lms.splitStealPicks?.[tid])).length;
        } else if (lms.activeMinigame === 'DARE_VOTE') {
          const voters = activeTids.filter((tid) => !kf.includes(tid));
          expectedCount = voters.length;
          submittedCount = voters.filter((tid) => Boolean(lms.dareVotes?.[tid])).length;
        } else if (lms.activeMinigame === 'POISONED_WINE') {
          expectedCount = kf.length;
          submittedCount = kf.filter((tid) => lms.chalicePicks?.[tid] !== undefined).length;
        } else if (lms.activeMinigame === 'AMIDAKUJI') {
          expectedCount = kf.length;
          submittedCount = kf.filter(
            (tid) => lms.amidakuji?.lanePicks?.[tid] !== undefined
          ).length;
        }
      }
    }

    if (expectedCount > 0 && submittedCount >= expectedCount) {
      const key = `${round.gameStage}:${round.id}:${round.chronoPhase || ''}:${
        round.lastMan?.phase || ''
      }:${round.lastMan?.part1Round || ''}:${round.lastMan?.part2QuestionIndex ?? ''}:${
        round.toyFactory?.phase || ''
      }`;
      if (allLockedChimeKeyRef.current !== key) {
        allLockedChimeKeyRef.current = key;
        soundFX.playAllTeamsLocked();
      }
    }
  }, [
    round.gameStage,
    round.id,
    round.status,
    round.chronoPhase,
    round.lastMan,
    round.toyFactory?.phase,
    teams,
    submissions,
  ]);
  const hideBottomLeaderboard =
    round.gameStage === 'LOBBY' ||
    round.gameStage === 'WORLD_MAP' ||
    round.gameStage === 'POLL_MINE' ||
    round.gameStage === 'TIMEJINX' ||
    round.gameStage === 'QUIXORT' ||
    round.gameStage === 'TRIVIA_MURDER';

  const activeZoom = state.displayZoom || 'auto';
  const zoomCssScale =
    activeZoom === 'auto'
      ? 'clamp(14px, 1.05vw, 44px)'
      : activeZoom === '1x'
      ? '16px'
      : activeZoom === '1.25x'
      ? '20px'
      : activeZoom === '1.5x'
      ? '24px'
      : '32px';

  return (
    <div
      data-display-mode={effectiveDisplayMode}
      style={{ '--display-root-size': zoomCssScale } as React.CSSProperties}
      className="display-4k-stage w-screen h-screen bg-[#2B2238] text-[#FFF6EA] relative overflow-hidden select-none flex items-center justify-center"
    >
    <div
      className={`w-full h-full max-w-[177.78vh] max-h-[56.25vw] aspect-video flex flex-col justify-between bg-[#2B2238] text-[#FFF6EA] relative overflow-hidden border-x border-[#4A3D5E]/60 ${
        effectiveDisplayMode === 'tv' ? 'display-overscan-safe' : ''
      }`}
    >
      {/* Design Draft 1: Subtle Atmospheric Snowfall */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {[
          { x: '8%', s: 4, o: 0.45, d: '13s', delay: '-2s' },
          { x: '19%', s: 3, o: 0.35, d: '17s', delay: '-7s' },
          { x: '31%', s: 5, o: 0.4, d: '15s', delay: '-4s' },
          { x: '44%', s: 3, o: 0.35, d: '19s', delay: '-9s' },
          { x: '58%', s: 4, o: 0.45, d: '14s', delay: '-1s' },
          { x: '71%', s: 5, o: 0.38, d: '16s', delay: '-6s' },
          { x: '84%', s: 3, o: 0.4, d: '18s', delay: '-3s' },
          { x: '93%', s: 4, o: 0.42, d: '12s', delay: '-5s' },
        ].map((f, i) => (
          <span
            key={i}
            className="kr-snow"
            style={{
              left: f.x,
              width: `${f.s}px`,
              height: `${f.s}px`,
              opacity: f.o,
              animationDuration: f.d,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>
      {/* Game 3 (20s Prep / 20s Shuffle) Full-Screen Red Countdown Warning */}
      {toyAlertSeconds > 0 && toyAlertSeconds <= 10 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-40 ${
            toyAlertSeconds <= 5 ? 'animate-final-5s-vignette' : 'animate-red-alert-10s'
          }`}
        />
      )}
      {/* Manual Reconnect / Sync Banner when bounded backoff stops without Host state */}
      {syncStalled && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl bg-amber-950/95 border-2 border-amber-400 text-amber-100 shadow-2xl">
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
          <span className="text-sm font-bold">
            ยังไม่ได้รับสัญญาณจาก Host (/admin) กรุณาเปิดหน้า Admin แล้วกดซิงค์ใหม่
          </span>
          <button
            type="button"
            onClick={requestManualSync}
            className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs cursor-pointer transition-colors"
          >
            Reconnect / Sync
          </button>
        </div>
      )}
      {/* The Christmas Manor / Four Rooms Static Concept Art Backdrop (Zero Supabase Egress + Graceful Fallback) */}
      {round.gameStage !== 'LOBBY' && round.gameStage !== 'WORLD_MAP' && (
        <>
          {!bgArtFailed ? (
            <img
              src={activeStageArt}
              alt=""
              aria-hidden="true"
              onError={() => setBgArtFailed(true)}
              className="pointer-events-none fixed inset-0 w-full h-full object-cover scale-[1.01] transition-opacity duration-700"
            />
          ) : (
            <div
              className={`pointer-events-none fixed inset-0 bg-gradient-to-br ${stageInfo.color}`}
            />
          )}
          <div
            className="pointer-events-none fixed inset-0 transition-all duration-500"
            style={{
              background: isGame22SpinWheel
                ? effectiveDisplayMode === 'projector'
                  ? 'rgba(0, 0, 0, 0.85)'
                  : 'rgba(0, 0, 0, 0.60)'
                : effectiveDisplayMode === 'projector'
                ? 'radial-gradient(circle at 50% 45%, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.88) 100%)'
                : 'linear-gradient(180deg, var(--display-scrim-top) 0%, var(--display-scrim-mid) 50%, var(--display-scrim-bot) 100%)',
            }}
          />
        </>
      )}

      {/* Krampus Character Integration (Never overlap Lobby 4-column roster or dedicated full-stage layouts) */}
      {!krampusArtFailed &&
        round.gameStage !== 'LOBBY' &&
        round.gameStage !== 'WORLD_MAP' &&
        !isGame2CinemaAuditorium &&
        !isGame13Amphitheater &&
        !isGame23ChairsAuditorium &&
        !isGame22TrapPlacement &&
        !isGame22TacticalReveal &&
        !isGame3ToyConveyor &&
        !isGame4Part2Staircase && (
        <div
          className={`pointer-events-none fixed z-20 transition-all duration-500 ${
            isKrampusProminentScreen
              ? 'bottom-5 right-6 md:bottom-8 md:right-10 w-36 md:w-48 lg:w-56 animate-krampus-float'
              : `bottom-4 right-4 w-20 md:w-28 opacity-85 ${
                  isDenseTriviaGrid ? 'krampus-trivia-auto-hide' : ''
                }`
          }`}
        >
          <img
            src={(() => {
              let pose: KrampusPose = 'gift';
              const isG4Part2 =
                round.gameStage === 'TRIVIA_MURDER' &&
                Boolean(
                  round.lastMan &&
                    (round.lastMan.phase.startsWith('PART2_') || round.lastMan.phase === 'CHAMPION')
                );
              if (round.gameStage === 'LOBBY') {
                pose = state.storySlideIndex === 1 ? 'lantern' : 'gift';
              } else if (round.gameStage === 'POLL_MINE') {
                const lowTorch = TEAM_ORDER.some((tid) => (teams[tid]?.shields ?? 3) <= 1);
                if (round.doorsPhase === 'SUMMARY' || round.status === 'REVEALED') {
                  pose = 'gold';
                } else if (round.eightDoorsSubRound === 'DOORS_SUB3_ORDER' || lowTorch) {
                  pose = 'lantern';
                } else {
                  pose = 'key';
                }
              } else if (round.gameStage === 'TIMEJINX') {
                if (
                  round.chronoPhase === 'WHEEL_SPIN' ||
                  round.chronoPhase === 'EVENT_SPIN' ||
                  round.chronoPhase === 'EVENT_REVEAL'
                ) {
                  pose = 'dice';
                } else if (round.chronoPhase === 'TRAP_PLACEMENT') {
                  pose = 'hourglass';
                } else if (round.chronoSubRound === 'CHRONO_SUB3_CHAIRS' && round.status === 'ACTIVE') {
                  pose = 'chase';
                } else {
                  pose = 'cinema';
                }
              } else if (round.gameStage === 'QUIXORT') {
                if (round.toyFactory?.phase === 'MEMORIZE' || round.toyFactory?.phase === 'SORTING') {
                  pose = 'hourglass';
                } else if (round.toyFactory?.phase === 'ROUND_SUMMARY') {
                  pose = 'gavel';
                } else {
                  pose = 'gift';
                }
              } else if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
                const lms = round.lastMan;
                if (isG4Part2) {
                  pose = 'chase';
                } else if (
                  lms.phase === 'PART1_MINIGAME' ||
                  lms.phase === 'MINIGAME_RULES' ||
                  lms.phase === 'PART1_MINIGAME_POSTER'
                ) {
                  if (lms.activeMinigame === 'POISONED_WINE') pose = 'poison';
                  else if (lms.activeMinigame === 'DEATH_DICE') pose = 'dice';
                  else if (lms.activeMinigame === 'AMIDAKUJI') pose = 'lantern';
                  else if (lms.activeMinigame === 'SPLIT_OR_STEAL') pose = 'gold';
                  else pose = 'gavel';
                } else {
                  pose = 'gavel';
                }
              } else if (round.gameStage === 'FINALE') {
                pose = 'gold';
              }
              return resolveKrampusWithUrgency(pose, {
                isUrgentOrTimeout:
                  showUrgentRedBorder || (urgentSecLeft !== null && urgentSecLeft <= 10),
                exemptFromHourglass: isG4Part2,
              });
            })()}
            alt="Krampus Mascot"
            onError={() => setKrampusArtFailed(true)}
            className="w-full h-auto object-contain krampus-mascot-img"
          />
        </div>
      )}

      {/* Phase Rules & Demo Briefing Modal */}
      {showPhaseBriefing && activePhaseKey && (
        <PhaseBriefingModal
          phaseKey={activePhaseKey}
          round={round}
          onStartGame={() => {
            setDismissedPhases((prev) => ({ ...prev, [activePhaseKey]: true }));
            setForceBriefing(false);
            if (round.isDemoOpen) {
              setChronoDemoOpen(false);
            }
          }}
        />
      )}

      {/* Krampus Emergency / Curse Alert Banner */}
      {krampusAlertMessage && (
        <div className="fixed inset-x-0 top-20 z-50 flex justify-center px-6 animate-bounce">
          <div className="max-w-4xl w-full py-4 px-8 rounded-2xl bg-gradient-to-r from-red-950 via-red-700 to-red-950 border-4 border-amber-400 shadow-[0_0_60px_rgba(220,38,38,0.9)] flex items-center justify-center gap-5 text-center">
            {!krampusAngryFailed ? (
              <img
                src={KRAMPUS_SPRITES.gavel}
                alt="Angry Krampus"
                onError={() => setKrampusAngryFailed(true)}
                className="w-16 h-16 md:w-20 md:h-20 object-contain shrink-0 krampus-mascot-img"
              />
            ) : (
              <Skull className="w-10 h-10 text-amber-300 shrink-0 animate-pulse" />
            )}
            <span className="text-2xl md:text-4xl font-black text-white tracking-wide">
              {krampusAlertMessage}
            </span>
          </div>
        </div>
      )}

      {/* Full-Screen Visual Clue / Answer Image Lightbox Overlay (Triggered from /admin) */}
      {state.imageOverlayUrl && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 md:p-10">
          <div className="max-w-6xl w-full rounded-3xl bg-slate-950 border-4 border-amber-400 shadow-[0_0_80px_rgba(245,158,11,0.45)] p-5 md:p-8 flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1 rounded-full bg-amber-400 text-black font-black text-xs md:text-sm uppercase">
                  🖼️ VISUAL CLUE / ANSWER
                </span>
                <h3 className="text-xl md:text-3xl font-black text-white">
                  {state.imageOverlayCaption || round.title || 'ภาพประกอบโจทย์ / เฉลย'}
                </h3>
              </div>
              <CountdownTimer size="sm" />
            </div>
            <div className="w-full max-h-[72vh] flex items-center justify-center overflow-hidden rounded-2xl bg-black border-2 border-slate-800 p-2">
              <img
                src={state.imageOverlayUrl}
                alt={state.imageOverlayCaption || 'Visual Clue'}
                className="max-h-[68vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          1. CLEAN TOP-RIGHT GIANT COUNTDOWN TIMER ONLY (Zero Utility Toolbar)
      ============================================================ */}
      {showFloatingTimer && (
        <div className="fixed top-4 right-6 z-30 pointer-events-none">
          <CountdownTimer size="lg" showFullScreenWarning={true} />
        </div>
      )}

      <ExtraTimeBanner />

      {/* ============================================================
          2. MAIN STAGE CONTENT
      ============================================================ */}
      <main
        className={
          round.gameStage === 'LOBBY' ||
          round.gameStage === 'WORLD_MAP' ||
          isGame2CinemaAuditorium ||
          isGame13Amphitheater ||
          isGame23ChairsAuditorium ||
          isGame3ToyConveyor ||
          isGame4Part2Staircase
            ? 'relative z-10 flex-1 flex flex-col w-full h-screen overflow-hidden'
            : isGame22SpinWheel
            ? `relative z-10 flex-1 min-h-0 w-full h-full flex items-center justify-center overflow-hidden ${
                effectiveDisplayMode === 'tv' ? 'p-8' : 'p-3'
              }`
            : isGame22Event || isGame22TacticalReveal
            ? `relative z-10 flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden ${
                effectiveDisplayMode === 'tv' ? 'p-6 pt-12' : 'px-5 pb-3 pt-14'
              }`
            : isEightDoorsGame
            ? `relative z-10 flex-1 min-h-0 w-full h-full flex flex-col justify-between max-w-[1840px] mx-auto gap-2 overflow-hidden ${
                effectiveDisplayMode === 'tv' ? 'px-6 py-2 pt-3' : 'px-5 py-2.5 pt-3'
              }`
            : 'relative z-10 flex-1 flex flex-col justify-between px-6 lg:px-10 pt-14 pb-4 max-w-[1800px] w-full mx-auto gap-4'
        }
      >
        {/* ==========================================================
            STAGE 0.1: LOBBY VIEW (The Christmas Manor UI Kit)
        ========================================================== */}
        {round.gameStage === 'LOBBY' && (
          <div className="relative flex-1 flex flex-col justify-between px-8 pt-4 pb-3 h-screen max-h-screen overflow-hidden">
            {/* Full-Bleed Manor Gate Backdrop */}
            <img
              src="/assets/art/bg-lobby.webp"
              alt="คฤหาสน์อิฐแดงกลางหิมะ"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(13,11,22,0.86) 0%, rgba(18,16,30,0.72) 50%, rgba(13,11,22,0.92) 100%)',
              }}
            />

            {/* Clean Top Header (No stray X button) */}
            <div className="relative z-10 text-center shrink-0 pb-2">
              <div className="inline-block px-5 py-0.5 rounded-full bg-[#241E35]/95 border border-[#F6C76A]/75 text-[#F6C76A] font-manor-display text-sm font-bold tracking-wide mb-1 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
                ค่ายสอนเขตฯสะเมิง x โรงเรียนบ้านกอสะเลียม
              </div>
              <h1
                className="font-manor-display text-4xl font-bold text-[#FFF6EA] tracking-wide leading-tight"
                style={{
                  textShadow: '0 4px 0 rgba(13,11,22,0.95), 0 10px 28px rgba(0,0,0,0.9)',
                }}
              >
                THE KRAMPUS EVE · ใครกล้าเข้ามาบ้าง?
              </h1>
            </div>

            {/* 4-Column High-Contrast Charcoal-Indigo Frosted Panels (Zero Krampus Overlap) */}
            <div className="relative z-10 grid grid-cols-4 gap-4 max-w-[1840px] w-full mx-auto flex-1 min-h-0 py-1">
              {TEAM_ORDER.map((tid) => {
                const team = teams[tid];
                const isRegistered = Boolean(team.isRegistered);
                const members = normalizeTeamMembers(team, state.defaultRosters?.[tid]);
                const teamAccentBar =
                  team.number === 1
                    ? '#EF4444'
                    : team.number === 2
                    ? '#10B981'
                    : team.number === 3
                    ? '#EAB308'
                    : '#38BDF8';
                const teamTopGlow =
                  team.number === 1
                    ? 'rgba(239,68,68,0.22)'
                    : team.number === 2
                    ? 'rgba(16,185,129,0.22)'
                    : team.number === 3
                    ? 'rgba(234,179,8,0.22)'
                    : 'rgba(56,189,248,0.22)';

                return (
                  <div
                    key={tid}
                    className="h-full min-h-0 rounded-3xl overflow-hidden flex flex-col backdrop-blur-md transition-all"
                    style={{
                      background: `radial-gradient(120% 45% at 50% 0%, ${teamTopGlow} 0%, rgba(20,18,34,0.94) 60%)`,
                      boxShadow: isRegistered
                        ? `0 14px 36px rgba(0,0,0,0.65), inset 0 0 0 2px ${teamAccentBar}`
                        : '0 12px 28px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(148,163,184,0.22)',
                    }}
                  >
                    {/* Crisp 2-Line Team Header */}
                    <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-white/10 bg-black/20">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-6 rounded-full shrink-0"
                            style={{ background: teamAccentBar }}
                          />
                          <span className="font-manor-display text-xl font-bold text-[#F8FAFC] tracking-wide">
                            Team {team.number}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold shrink-0 ${
                            isRegistered
                              ? 'bg-emerald-500/20 text-[#6EE7B7] ring-1 ring-emerald-400/60'
                              : 'bg-amber-500/15 text-[#FDE68A] ring-1 ring-amber-400/40'
                          }`}
                        >
                          {isRegistered ? '✅ มาแล้ว' : 'ยังไม่มา'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 min-h-[44px]">
                        <TeamSouthParkAvatar
                          slotNumber={team.number}
                          className={`w-11 h-11 shrink-0 object-contain ${!isRegistered ? 'opacity-80' : ''}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-manor-display text-lg font-bold leading-snug text-[#F8FAFC] break-words line-clamp-2">
                            {isRegistered ? team.name : 'ชื่ออะไรล่ะ? บอกข้าสิ~'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {team.subGm?.name && (
                      <div className="shrink-0 mx-3 mt-2 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-400/35 flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#F6C76A] shrink-0">
                          🛡️ หัวหน้าทีม
                        </span>
                        <span className="text-sm font-black text-[#FFF6EA] truncate">
                          {team.subGm.name}
                          {team.subGm.dept ? ` (${team.subGm.dept})` : ''}
                        </span>
                      </div>
                    )}

                    {/* Back-of-Hall Member List (Zebra Striping, Enlarged Typography, Clean ปี 1..4 / บัณฑิต) */}
                    <div className="px-3 py-2 flex-1 min-h-0 flex flex-col">
                      <div className="shrink-0 flex items-center justify-between text-xs font-bold text-[#94A3B8] px-2 pb-1 mb-1 border-b border-white/10">
                        <span>สมาชิก {members.length} คน</span>
                        <span className="text-[#CBD5E1]">ภาควิชา · ชั้นปี</span>
                      </div>
                      <div className="flex-1 min-h-0 flex flex-col justify-start gap-0.5 overflow-hidden">
                        {members.slice(0, 13).map((member, mIdx) => {
                          const yearText = formatMemberYearBadge(member.year);
                          const isGrad = yearText === 'บัณฑิต';
                          return (
                            <div
                              key={member.id || mIdx}
                              className={`w-full rounded-lg px-2.5 flex-1 max-h-[46px] min-h-[30px] flex items-center justify-between gap-2 ${
                                mIdx % 2 === 0 ? 'bg-white/[0.045]' : 'bg-white/[0.015]'
                              }`}
                            >
                              <span className="text-[17px] font-bold text-[#F8FAFC] truncate min-w-0 flex-1 leading-tight">
                                <span className="text-[#94A3B8] font-semibold mr-1.5 tabular-nums text-[15px]">
                                  {mIdx + 1}.
                                </span>
                                {member.name}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                {member.dept && (
                                  <span className="text-[13px] font-medium text-[#B8C7E0] truncate max-w-[92px]">
                                    {member.dept}
                                  </span>
                                )}
                                {yearText && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-xs font-bold whitespace-nowrap ${
                                      isGrad
                                        ? 'bg-[#F6C76A]/20 text-[#FDE68A] ring-1 ring-[#F6C76A]/55'
                                        : 'bg-slate-800/90 text-[#E2E8F0] ring-1 ring-slate-600/60'
                                    }`}
                                  >
                                    {yearText}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Compact Bottom Footer */}
            <div className="relative z-10 pt-1 text-center shrink-0">
              <span className="inline-block px-5 py-1.5 rounded-full bg-[#161322]/90 ring-1 ring-white/15 text-xs font-semibold text-[#CBD5E1]">
                สแกน QR แล้วบอกชื่อทีมของพวกเจ้ามา · เข้าประตูไปแล้ว ข้าไม่ให้เปลี่ยนชื่อนะ~
              </span>
            </div>
          </div>
        )}

        {/* Synced 3-Slide Story & Tutorial Overlay */}
        {typeof state.storySlideIndex === 'number' &&
          STORY_SLIDES[state.storySlideIndex] && (() => {
            const slide = STORY_SLIDES[state.storySlideIndex!];
            return (
              <div className="fixed inset-0 z-50 bg-[#2B2238]/95 backdrop-blur-md flex items-center justify-center p-6">
                <div className="max-w-5xl w-full rounded-3xl bg-[#3B2430] ring-2 ring-[#F6C76A] shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden text-[#FFF6EA]">
                  <div className="px-8 py-5 bg-[#2B2238] border-b-2 border-[#4A3D5E] flex items-center justify-between gap-4">
                    <span className="px-4 py-1 rounded-full bg-[#F6C76A] text-[#2B2238] font-mono font-black text-xs md:text-sm uppercase tracking-wider">
                      {slide.badge}
                    </span>
                    <span className="text-sm font-bold text-[#CDBFB0]">
                      ค่ายสอนเขตฯสะเมิง x โรงเรียนบ้านกอสะเลียม
                    </span>
                  </div>
                  <div className="p-8 md:p-10 space-y-6">
                    <div className="flex items-center gap-6">
                      <img
                        src={KRAMPUS_SPRITES.gift}
                        alt="ครามปุส"
                        className="w-24 h-28 object-contain shrink-0 hidden sm:block drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]"
                      />
                      <div>
                        <h2 className="font-manor-display text-3xl md:text-5xl font-bold text-[#F6C76A]">
                          {slide.title}
                        </h2>
                        <p className="text-lg md:text-xl font-bold text-[#E6D8C6] mt-2">
                          {slide.subtitle}
                        </p>
                      </div>
                    </div>
                    <p className="text-lg md:text-2xl font-medium leading-relaxed text-[#FFF6EA] bg-[#2B2238]/85 rounded-2xl p-5 ring-1 ring-[#4A3D5E]">
                      {slide.body}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {slide.highlights.map((h, i) => (
                        <div
                          key={i}
                          className="rounded-2xl bg-[#2B2238] text-[#FFF6EA] ring-1 ring-[#F6C76A]/60 p-4 text-base md:text-lg font-bold leading-snug"
                        >
                          ✦ {h}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* ==========================================================
            STAGE 0.2: UNIFIED INTRO SLIDES 1 & 2 (SINGLE MANSION HUB)
        ========================================================== */}
        {round.gameStage === 'WORLD_MAP' && (
          <MansionIntroHubDisplay
            round={round}
            teams={teams}
            clearedStages={state.clearedStages || []}
          />
        )}

        {/* ==========================================================
            ACTIVE GAME STAGES (POLL_MINE, TIMEJINX, QUIXORT, TRIVIA_MURDER)
        ========================================================== */}
        {round.gameStage !== 'LOBBY' && round.gameStage !== 'WORLD_MAP' && (
          <>
        {/* Question Banner (Clean & Decluttered — Hidden for Game 1 [rendered in Design Draft 1 header], Game 2 Cinema Auditorium, Game 4 LMS, Finale, and Game 2.2 Pre-Question Phases) */}
        {!(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          round.gameStage !== 'FINALE' &&
          !isEightDoorsGame &&
          !isSpecialGame22View &&
          !isGame2CinemaAuditorium &&
          !isGame23ChairsAuditorium &&
          !isGame3ToyConveyor && (
            <div
              className={`display-surface-card relative rounded-2xl border-[3px] shrink-0 ${
                effectiveDisplayMode === 'projector'
                  ? 'bg-[#2B2238] border-[#F6C76A]'
                  : 'bg-[#3B2430]/95 border-[#4A3D5E] shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
              } p-5 text-center`}
            >
              {round.status === 'IDLE' && round.questionPreviewOpen && (
                <div className="inline-flex items-center gap-2 rounded-full bg-[#F6C76A] text-[#2B2238] font-mono font-black px-4 py-1 text-xs md:text-sm mb-2 mr-2">
                  <span>👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~</span>
                </div>
              )}
              {round.subtitle && (
                <div className="inline-flex items-center gap-2 rounded-full bg-[#2B2238] border-2 border-[#F6C76A]/70 text-[#F6C76A] font-manor-display font-bold px-4 py-1 text-sm md:text-lg mb-2">
                  <Sparkles className="w-4 h-4 text-[#F6C76A] shrink-0" />
                  <span>{round.subtitle}</span>
                </div>
              )}
              <h2 className="font-manor-display font-bold text-[#FFF6EA] leading-snug tracking-tight text-2xl md:text-4xl lg:text-5xl">
                {round.questionText}
              </h2>
            </div>
          )}

        {/* ==========================================================
            GAME 1 SPECIAL: THE DOORS OF DOOM (8-12 Doors Board + 3 Sub-Rounds)
        ========================================================== */}
        {isEightDoorsGame && (() => {
          if (round.pollMineTurnPhase === 'GAME1_SUMMARY') {
            return <Game1SummaryStage round={round} teams={teams} />;
          }
          if (isGame13Amphitheater) {
            return (
              <Game13AmphitheaterDisplay
                round={round}
                teams={teams}
                getAuthoritativeNow={getAuthoritativeNow}
              />
            );
          }
          const suggested =
            subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT'
              ? getPollMineTargetRange(subRound)
              : getSuggestedSafeRange(round.choiceCount, subRound);
          const safeMin = round.safeRankMin ?? suggested.min;
          const safeMax = round.safeRankMax ?? suggested.max;
          const snakeOrder = round.snakeDraftOrder || [];
          const snakeIdx = round.snakeDraftIndex ?? 0;
          const isSnakeSub = subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT';
          const currentTurnTid =
            isSnakeSub && round.status === 'ACTIVE' && snakeIdx < snakeOrder.length
              ? snakeOrder[snakeIdx]
              : null;
          // Wait mode: every team has picked and the doors are still closed
          const isWaitingForReveal =
            isPollMineWaitMode(round) && round.pollMineTurnPhase === 'AWAITING_NEXT_TURN';

          // Live Auction Leader
          let liveTopBid = 0;
          let liveTopTid: TeamId | null = null;
          if (subRound === 'SUB2_AUCTION') {
            for (const tid of TEAM_ORDER) {
              const bid = Number(submissions[tid]?.value) || 0;
              if (bid > liveTopBid) {
                liveTopBid = bid;
                liveTopTid = tid;
              }
            }
          }

          return (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 relative">
            {/* Design Draft 1: Room 1 Clean Top Header (Left = Question & Rule, Right = Active Turn Team) */}
            <div className="flex flex-wrap items-start justify-between gap-4 pr-36 shrink-0 pt-1" style={{ textShadow: '0 3px 14px rgba(0,0,0,0.85)' }}>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-manor-display text-sm md:text-lg font-bold text-[#F6C76A]">
                    ห้อง 1 · โถงประตู ({round.choiceCount} บาน)
                  </span>
                  {round.status === 'IDLE' && round.questionPreviewOpen && (
                    <span className="px-3 py-0.5 rounded-full bg-[#F6C76A] text-[#2B2238] font-mono font-black text-xs">
                      👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                    </span>
                  )}
                </div>
                {round.status !== 'IDLE' || Boolean(round.questionPreviewOpen) ? (
                  <h2 className="font-manor-display font-bold text-2xl md:text-4xl xl:text-[2.6rem] text-[#FFF6EA] leading-tight">
                    {round.questionText}
                  </h2>
                ) : (
                  <div className="h-9 md:h-11" aria-hidden="true" />
                )}
                <p className="text-xs md:text-base font-bold text-[#E6D8C6]">
                  {round.pollMineTrapExhausted
                    ? '💥 โดนกับดักครบ 7 บาน! ข้าริบทีมละ 200 ฿'
                    : `${getPollMineTargetText(subRound)} · ข้าให้คิดตาละ ${round.durationSeconds} วิ`}
                </p>
              </div>

              {(subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') && snakeOrder.length > 0 && (
                <div className="flex items-center gap-3 shrink-0 bg-[#3B2430]/90 ring-2 ring-[#4A3D5E] rounded-2xl px-4 py-2.5">
                  <div>
                    <div className="text-[11px] font-bold text-[#CDBFB0]">
                      คิว {Math.min(snakeIdx + 1, snakeOrder.length)}/{snakeOrder.length}
                    </div>
                    {isWaitingForReveal ? (
                      <div className="font-manor-display font-bold text-lg md:text-2xl text-[#F6C76A]">
                        เลือกครบแล้ว รอข้าเปิด~
                      </div>
                    ) : currentTurnTid ? (
                      <div className="font-manor-display font-bold text-lg md:text-2xl text-[#6EE7B7]">
                        ตาของ {getDisplayTeamLabel(teams[currentTurnTid])}
                      </div>
                    ) : round.status === 'IDLE' ? (
                      <div className="font-manor-display font-bold text-base text-[#F6C76A]">
                        ใครจะเปิดก่อนนะ~
                      </div>
                    ) : (
                      <div className="font-manor-display font-bold text-base text-[#F6C76A]">
                        ✅ จบข้อแล้ว
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {subRound === 'SUB3_POLARITY' && (
              <div className="rounded-2xl bg-purple-950/90 border-2 border-amber-400 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2.5 text-sm md:text-base font-black text-white">
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-mono text-xs font-black">
                    ⬅️ ซ้ายห้อง
                  </span>
                  <span>
                    🪑 เก้าอี้ดนตรี {round.choiceCount} ตัวหน้าห้อง (เรียง 1:1 ซ้ายไปขวา): วางมือถือแล้ววิ่งไปนั่งเก้าอี้ #1 (มากสุด) หรือ #{round.choiceCount} (น้อยสุด)!
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs md:text-sm font-black text-amber-300">
                    นั่งถูก 1 ตัว +300 ฿ • ถูกคู่ +700 ฿
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-mono text-xs font-black">
                    ขวาห้อง ➡️
                  </span>
                </div>
              </div>
            )}

            {subRound === 'SUB2_AUCTION' && (
              <div className="rounded-2xl bg-amber-950/70 border-2 border-amber-400 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <Gavel className="w-5 h-5 text-amber-300 shrink-0" />
                  <span className="text-base md:text-lg font-black text-white">
                    {liveTopTid
                      ? `👑 ผู้นำประมูลล่าสุด: ${teams[liveTopTid].icon} ${getDisplayTeamLabel(teams[liveTopTid], liveTopTid)} (${liveTopBid.toLocaleString()} ฿)`
                      : '⏳ ยังไม่มีทีมใดเสนอราคาประมูล (ระวัง Coward\'s Tax -100 ฿!)'}
                  </span>
                </div>
                <div className="text-xs md:text-sm font-bold text-amber-200">
                  เป้าหมายโซนปลอดภัย: อันดับ <span className="text-emerald-300 font-black">#{safeMin} – #{safeMax}</span> (+700 ฿)
                </div>
              </div>
            )}

            {/* Game 1.3: Spatial Musical Chairs Layout (8 or 12 chairs, 1:1 Left-to-Right with physical chairs) */}
            {subRound === 'SUB3_POLARITY' ? (
              <div className="flex-1 min-h-0 flex flex-col justify-center">
                <div
                  className={`grid w-full ${
                    round.choiceCount > 8
                      ? 'grid-cols-6 xl:grid-cols-12 gap-1.5'
                      : 'grid-cols-4 lg:grid-cols-8 gap-2.5'
                  }`}
                >
                  {round.choices.slice(0, round.choiceCount).map((choice, idx) => {
                    const isRevealed = round.status === 'REVEALED' || Boolean(choice.isOpened);
                    const rank = choice.rank ?? 0;
                    const isRank1 = isRevealed && rank === 1;
                    const isRankLast = isRevealed && rank > 0 && rank === round.choiceCount;
                    const isWinnerChair = isRank1 || isRankLast;
                    const isDimmed = isRevealed && !isWinnerChair;
                    const isEdgeChair = idx === 0 || idx === round.choiceCount - 1;
                    const isDense12 = round.choiceCount > 8;
                    const seatedTeamIds = getNormalizedChairAssignments(round)[idx] || [];

                    return (
                      <div
                        key={choice.key}
                        className={`rounded-2xl border-3 flex flex-col justify-between transition-all duration-500 ${
                          isDense12 ? 'p-2 min-h-[195px]' : 'p-3 md:p-4 min-h-[240px]'
                        } ${
                          isRank1
                            ? 'bg-gradient-to-b from-emerald-900 via-emerald-950 to-slate-950 border-emerald-300 shadow-[0_0_40px_rgba(16,185,129,0.75)] scale-[1.03] z-10'
                            : isRankLast
                            ? 'bg-gradient-to-b from-amber-700 via-red-950 to-slate-950 border-amber-300 shadow-[0_0_40px_rgba(245,158,11,0.75)] scale-[1.03] z-10'
                            : isDimmed
                            ? 'bg-slate-950/75 border-slate-800 opacity-40'
                            : isEdgeChair
                            ? 'bg-slate-900/95 border-amber-400 shadow-[0_5px_0_#000]'
                            : 'bg-slate-900/95 border-amber-500/70 shadow-[0_5px_0_#000]'
                        }`}
                      >
                        {/* Top Chair Number & Letter Header */}
                        <div className="space-y-1 text-center">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] font-mono font-black text-amber-300 uppercase truncate">
                              {idx === 0
                                ? '⬅️ ซ้ายสุด'
                                : idx === round.choiceCount - 1
                                ? 'ขวาสุด ➡️'
                                : `#${idx + 1}`}
                            </span>
                            <span className={isDense12 ? 'text-sm' : 'text-lg'}>🪑</span>
                          </div>
                          <div
                            className={`py-1 px-1.5 rounded-xl font-mono font-black border-2 shadow whitespace-nowrap ${
                              isDense12 ? 'text-xs md:text-sm' : 'text-base md:text-lg'
                            } ${
                              isRank1
                                ? 'bg-emerald-400 text-slate-950 border-white'
                                : isRankLast
                                ? 'bg-amber-400 text-slate-950 border-white'
                                : 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-black'
                            }`}
                          >
                            {isDense12 ? `${idx + 1} (${choice.key})` : `เก้าอี้ ${idx + 1} (${choice.key})`}
                          </div>
                        </div>

                        {/* Middle Option Label (10-Foot High Contrast) */}
                        <div className="my-auto py-2 px-1.5 rounded-xl bg-black/80 border border-white/20 text-center flex flex-col items-center gap-1">
                          {choice.logoUrl && (
                            <img
                              src={choice.logoUrl}
                              alt=""
                              className="w-8 h-8 rounded-lg object-contain bg-[#FFF6EA] p-0.5"
                            />
                          )}
                          <div
                            className={`display-choice-text font-black text-white leading-snug break-words ${
                              isDense12 ? 'text-xs md:text-sm lg:text-base' : 'text-base md:text-lg lg:text-xl'
                            }`}
                          >
                            {choice.label}
                          </div>
                        </div>

                        {/* Bottom Reveal Rank Badge + Optional Occupied Team Badges */}
                        <div className="pt-1.5 border-t border-white/15 text-center space-y-1">
                          {isRevealed ? (
                            isRank1 ? (
                              <div className="py-1 px-1.5 rounded-xl bg-emerald-400 text-slate-950 font-black text-[11px] md:text-xs border border-white shadow">
                                🌟 #1 (มากสุด)
                              </div>
                            ) : isRankLast ? (
                              <div className="py-1 px-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[11px] md:text-xs border border-white shadow">
                                💀 #{rank || round.choiceCount} (น้อยสุด)
                              </div>
                            ) : (
                              <div className="py-0.5 px-1.5 rounded-lg bg-slate-900 text-slate-400 font-mono font-bold text-[11px]">
                                {rank > 0 ? `#${rank}` : '-'}
                              </div>
                            )
                          ) : (
                            <div className="text-[10px] font-mono font-bold text-amber-200/90">
                              🏃‍♂️ เก้าอี้ {idx + 1}
                            </div>
                          )}

                          {isRevealed && seatedTeamIds.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
                              {seatedTeamIds.map((tid) => (
                                <span
                                  key={tid}
                                  className="px-1.5 py-0.5 rounded-md bg-black border border-amber-300 text-amber-200 font-mono font-black text-[10px]"
                                >
                                  {teams[tid]?.icon}T{teams[tid]?.number}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
            /* Design Draft 1: 6x2 Arched Doors Grid (12 Doors) or 4x2 (8 Doors) */
            <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col rounded-2xl">
              <div
                className={`flex-1 min-h-0 grid gap-x-4 gap-y-3 py-1 ${
                  round.choiceCount > 8
                    ? 'grid-cols-6 grid-rows-2'
                    : 'grid-cols-4 grid-rows-2'
                }`}
              >
                {round.choices.slice(0, round.choiceCount).map((choice) => {
                  const isOpened = Boolean(choice.isOpened);
                  const rank = choice.rank ?? round.choiceCount;
                  const isSafe = rank >= safeMin && rank <= safeMax;

                  const pickedByBadges: Array<{ id: string; teamId: TeamId; icon: string; name: string; color?: string; tag?: string }> =
                    subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT'
                      ? (round.snakeDraftPicks || [])
                          .filter((p) => p.doorKey === choice.key)
                          .map((p, idx) => ({
                            id: `${p.teamId}-${idx}`,
                            teamId: p.teamId,
                            icon: teams[p.teamId]?.icon || '🔥',
                            name: `T${teams[p.teamId]?.number || ''}`,
                            color: teams[p.teamId]?.color,
                          }))
                      : [];

                  return (
                    <MansionDoorDisplayCard
                      key={choice.key}
                      // PollMineDoorRevealOverlay plays the one sound for each door reveal
                      playDoorSoundOnOpen={false}
                      doorKey={choice.key}
                      label={choice.label}
                      logoUrl={choice.logoUrl}
                      isOpened={isOpened}
                      rank={choice.rank}
                      votes={choice.votes}
                      isFullReveal={round.status === 'REVEALED'}
                      isSafe={isSafe}
                      isRank1={rank === 1}
                      isRankLast={rank === round.choiceCount}
                      choiceCount={round.choiceCount}
                      subRound={subRound}
                      isJustOpened={false}
                      openedByTeamId={choice.openedByTeamId || pickedByBadges[0]?.teamId}
                      teams={teams}
                      pickedByBadges={pickedByBadges}
                      isProjectorMode={effectiveDisplayMode === 'projector'}
                      hideChoiceContent={
                        round.status === 'IDLE' && !round.questionPreviewOpen
                      }
                    />
                  );
                })}
              </div>
            </div>
            )}

            {/* Persistent 4-Team Full-Body Mascot Foreground HUD */}
            <Game1BottomMascotHud
              teams={teams}
              activeTeamId={isWaitingForReveal ? null : currentTurnTid}
              eliminatedTeams={round.pollMineEliminatedTeams}
              compact
            />
          </div>
          );
        })()}

        {/* ==========================================================
            GAME 4: THE LAST MAN STANDING (10-Foot TV Readability Overhaul)
        ========================================================== */}
        {round.gameStage === 'TRIVIA_MURDER' &&
          round.lastMan &&
          (() => {
            const lms = round.lastMan;
            const active = getActiveTeamIds(teams);
            const fallbackBank = getQuestionsForMode(state.gameMode || 'live');
            const p1List = state.lastManPart1Questions || fallbackBank.lastManPart1Questions;
            const p2List = state.lastManPart2Questions || fallbackBank.lastManPart2Questions;
            const p1Q = p1List[(lms.part1Round - 1) % p1List.length];
            const p2Q = getPart2QuestionByIndex(p2List, lms.part2QuestionIndex, lms.part2QuestionOrder);
            const isPart2 = lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION';

            return (
              <div
                className="relative flex-1 min-h-0 w-full h-full overflow-hidden flex flex-col justify-between gap-2 px-4 py-2"
                style={{ textShadow: '0 4px 16px rgba(0,0,0,0.88)' }}
              >
                {!isPart2 && <Game4CastleBackdrop />}

                {/* Clean Top-Left Breadcrumb (Unobstructed Top-Right Hero Timer Zone, NO Cash Bar, NO Spoiler Feed) */}
                {!isPart2 &&
                  lms.phase !== 'MINIGAME_RULES' &&
                  lms.phase !== 'PART1_MINIGAME_POSTER' && (
                  <div className="relative z-10 flex items-center justify-between gap-4 pr-28 shrink-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm md:text-lg font-black text-[#F6C76A] tracking-wide">
                        ห้อง 4 · ลานประหาร · รอบที่ {lms.part1Round}/5
                      </span>
                    </div>
                  </div>
                )}

                {/* KRAMPUS_TWIST */}
                {lms.phase === 'KRAMPUS_TWIST' && (
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-6 px-6">
                    <img
                      src={KRAMPUS_SPRITES.gavel}
                      alt="Krampus"
                      className="h-36 md:h-44 w-auto object-contain transition-opacity duration-300"
                      style={{ filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.9))' }}
                    />
                    <h2 className="font-manor-display text-4xl md:text-6xl font-bold text-[#F6C76A] tracking-tight">
                      ประกาศจาก KRAMPUS!
                    </h2>
                    <div className="text-xl md:text-3xl font-black text-[#FFF6EA] max-w-5xl leading-relaxed space-y-1">
                      <p>
                        <span className="inline-block whitespace-nowrap">
                          &ldquo;เกม 4.1 ตอบถูก +250 ฿
                        </span>{' '}
                        <span className="inline-block whitespace-nowrap">(รอดทีมเดียว +500 ฿)</span>{' '}
                        <span className="inline-block whitespace-nowrap">
                          — พลาดลงลานประหาร!
                        </span>
                      </p>
                      <p>
                        <span className="inline-block whitespace-nowrap">เก็บเงินไว้แปลงเป็น</span>{' '}
                        <span className="inline-block whitespace-nowrap text-rose-400 underline">
                          แต้มต่อบันได 25 ขั้น (500 ฿ = +1 ขั้น)
                        </span>
                        &rdquo;
                      </p>
                    </div>
                  </div>
                )}

                {/* PART1_TRIVIA / PART1_TRIVIA_REVEAL (Boxless 3-Zone Theatre Composition, Game 2 Style) */}
                {(lms.phase === 'PART1_TRIVIA' ||
                  lms.phase === 'PART1_TRIVIA_REVEAL' ||
                  lms.phase === 'PART1_MISERY_PULL') && (
                  <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between gap-4 max-w-[92vw] mx-auto w-full py-1">
                    {/* Middle Open Stage: Massive Question + 4 Boxless Choices (Back-of-Hall Scale) */}
                    <div className="flex-1 min-h-0 flex flex-col justify-center gap-6">
                      <div className="text-center space-y-2 px-4">
                        {p1Q.imageUrl && (
                          <img
                            src={p1Q.imageUrl}
                            alt="Trivia"
                            className="max-h-36 mx-auto object-contain drop-shadow-2xl"
                          />
                        )}
                        <div
                          className="font-manor-display text-4xl md:text-5xl xl:text-6xl font-extrabold text-[#FFF6EA] leading-tight"
                          style={{ textWrap: 'balance' }}
                        >
                          {p1Q.questionText}
                        </div>
                      </div>

                      {/* Step 1 (IDLE): Question Prompt Only — Choices A-D hidden until Admin clicks เปิดชอยส์ & จับเวลา */}
                      {lms.phase === 'PART1_TRIVIA' && round.status === 'IDLE' ? (
                        <div className="text-center pt-2">
                          <span className="inline-block px-5 py-2 rounded-full bg-[#1C1216]/85 border border-[#C89D54]/60 text-[#F6C76A] font-black text-lg md:text-2xl">
                            ⏳ ฟังคำถามจาก MC — รอเปิดชอยส์พร้อมจับเวลา...
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-5 pt-2 px-4 transition-opacity duration-300">
                          {p1Q.choices.map((c) => {
                            const isRev = lms.phase !== 'PART1_TRIVIA';
                            const isCorrect = c.key === p1Q.correctKey;
                            return (
                              <div
                                key={c.key}
                                className={`flex items-baseline gap-4 py-1.5 transition-all duration-300 ${
                                  isRev && !isCorrect ? 'opacity-35' : ''
                                }`}
                              >
                                <span
                                  className={`font-mono font-black text-3xl md:text-4xl xl:text-5xl shrink-0 ${
                                    isRev && isCorrect
                                      ? 'text-emerald-300 drop-shadow-[0_0_18px_rgba(52,211,153,0.95)]'
                                      : 'text-[#F6C76A]'
                                  }`}
                                >
                                  {c.key}.
                                </span>
                                <span
                                  className={`text-2xl md:text-3xl xl:text-4xl font-bold leading-snug ${
                                    isRev && isCorrect ? 'text-emerald-300' : 'text-[#FFF6EA]'
                                  }`}
                                >
                                  {c.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Bottom Foreground: 4 Full-Body Team Mascots + Hearts */}
                    <div className="shrink-0 grid grid-cols-4 gap-4 items-end pt-2">
                      {active.map((tid) => {
                        const t = teams[tid];
                        const ts = lms.teamStates?.[tid] ?? { hearts: 3, isGhost: false, inKillingFloor: false, step: 0 };
                        const hasSub = Boolean(submissions[tid]);
                        const isRev = lms.phase === 'PART1_TRIVIA_REVEAL';
                        const isCorrectSub =
                          isRev && String(submissions[tid]?.value || '') === p1Q.correctKey;
                        const slot = ((Math.max(1, t.number) - 1) % 4) + 1;

                        return (
                          <div
                            key={tid}
                            className={`flex flex-col items-center gap-1 transition-all duration-500 ${
                              ts.isGhost
                                ? 'opacity-65'
                                : isRev && ts.inKillingFloor
                                ? 'translate-y-2'
                                : !isRev && hasSub
                                ? '-translate-y-2'
                                : !isRev
                                ? 'opacity-60'
                                : ''
                            }`}
                          >
                            <img
                              src={`/art/char-${slot}.png`}
                              alt={getDisplayTeamLabel(t, tid)}
                              className="h-24 md:h-32 w-auto object-contain transition-all"
                              style={{
                                filter: ts.isGhost
                                  ? 'drop-shadow(0 0 18px rgba(56,189,248,0.85)) saturate(0.6) brightness(1.1)'
                                  : isRev && isCorrectSub
                                  ? 'drop-shadow(0 0 24px rgba(52,211,153,0.95))'
                                  : isRev && ts.inKillingFloor
                                  ? 'drop-shadow(0 0 24px rgba(225,29,72,0.95)) brightness(0.85)'
                                  : !isRev && hasSub
                                  ? 'drop-shadow(0 0 20px rgba(246,199,106,0.9))'
                                  : 'drop-shadow(0 8px 16px rgba(0,0,0,0.85))',
                              }}
                            />
                            <div className="text-base md:text-lg font-black text-[#FFF6EA]">
                              {getDisplayTeamLabel(t, tid)}
                            </div>
                            <div className="text-sm font-black">
                              {ts.isGhost ? (
                                <span className="text-cyan-300">👻 วิญญาณ</span>
                              ) : (
                                <span className="text-rose-400">
                                  {'❤️'.repeat(Math.max(0, ts.hearts))}
                                </span>
                              )}
                            </div>
                            <div className="min-h-[1.5rem] text-xs md:text-sm font-black text-center">
                              {ts.isGhost ? (
                                <span className="text-cyan-200/80">ผู้ชมวิญญาณ</span>
                              ) : isRev ? (
                                ts.inKillingFloor ? (
                                  <span className="text-rose-400">💀 ลงลานประหาร!</span>
                                ) : (
                                  <span className="text-emerald-300">
                                    ✓ รอด (+
                                    {active.filter(
                                      (x) =>
                                        !(lms.teamStates?.[x]?.isGhost ?? false) &&
                                        !(lms.teamStates?.[x]?.inKillingFloor ?? false)
                                    ).length === 1
                                      ? 500
                                      : 250}{' '}
                                    ฿)
                                  </span>
                                )
                              ) : hasSub ? (
                                <span className="text-[#F6C76A]">✓ ล็อกคำตอบแล้ว</span>
                              ) : (
                                <span className="text-[#E6D8C6]/65">กำลังคิด...</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PART1_MINIGAME_POSTER: Step 1 Theatrical Minigame Intro Poster Stage (1920x1080) */}
                {lms.phase === 'PART1_MINIGAME_POSTER' && lms.activeMinigame && (
                  <MinigamePosterIntro
                    key={`poster-${lms.part1Round}-${lms.activeMinigame}`}
                    minigameId={lms.activeMinigame}
                    currentMinigameNumber={(lms.usedMinigames?.length ?? 0) + 1}
                    totalMinigames={5}
                    players={active
                      .filter((tid) => {
                        const ts = lms.teamStates?.[tid];
                        return Boolean(ts && !ts.isGhost && ts.inKillingFloor);
                      })
                      .map((tid) => ({
                        id: tid,
                        label: getDisplayTeamLabel(teams[tid], tid),
                        number: teams[tid]?.number ?? Number(tid.replace('team', '')),
                      }))}
                  />
                )}

                {/* MINIGAME_RULES: Step 2 Mandatory Pre-Minigame 5-Zone Boxless Rules Slide */}
                {lms.phase === 'MINIGAME_RULES' && lms.activeMinigame && (
                  <Game4MinigameRulesSlide minigameId={lms.activeMinigame} />
                )}

                {/* PART1_MINIGAME / PART1_MINIGAME_REVEAL (Boxless 16:9 Fit) */}
                {(lms.phase === 'PART1_MINIGAME' || lms.phase === 'PART1_MINIGAME_REVEAL') && (
                  <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                    {lms.activeMinigame === 'DEATH_DICE' && (
                      <DeathDiceRitualStage
                        lms={lms}
                        teams={teams}
                        activeTeams={active}
                        getTeamLabel={getDisplayTeamLabel}
                      />
                    )}

                    {lms.activeMinigame === 'POISONED_WINE' && (() => {
                      const teamBadgesByChalice: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
                      const teamIdsByChalice: Record<number, TeamId[]> = { 1: [], 2: [], 3: [], 4: [] };
                      active.forEach((tid) => {
                        const pick = lms.chalicePicks?.[tid];
                        if (pick && teamBadgesByChalice[pick]) {
                          teamBadgesByChalice[pick].push(getDisplayTeamLabel(teams[tid], tid));
                          teamIdsByChalice[pick].push(tid);
                        }
                      });
                      return (
                        <PoisonedWineTable
                          isRevealed={lms.phase === 'PART1_MINIGAME_REVEAL'}
                          poisonedChalices={lms.poisonedChalices || []}
                          chalicePicks={lms.chalicePicks || {}}
                          teamBadgesByChalice={teamBadgesByChalice}
                          teams={teams}
                          teamIdsByChalice={teamIdsByChalice}
                        />
                      );
                    })()}

                    {lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji && (
                      <AmidakujiBoard
                        amidakuji={lms.amidakuji}
                        isRevealed={lms.phase === 'PART1_MINIGAME_REVEAL'}
                        teams={teams}
                      />
                    )}

                    {lms.activeMinigame === 'DARE_VOTE' && (() => {
                      const isRev = lms.phase === 'PART1_MINIGAME_REVEAL';
                      const voteEntries = Object.entries(lms.dareVotes || {}) as Array<[TeamId, 'SPARE' | 'EXECUTE']>;
                      const spareCount = voteEntries.filter(([, v]) => v === 'SPARE').length;
                      const execCount = voteEntries.filter(([, v]) => v === 'EXECUTE').length;
                      const executeAll = execCount > spareCount;
                      const isTie = execCount === spareCount;

                      return (
                        <div className="flex-1 min-h-0 flex flex-col justify-center items-center text-center gap-2 px-4 overflow-hidden">
                          <div className="font-manor-display text-3xl md:text-5xl font-bold text-[#F6C76A] shrink-0">
                            ⚖️ โหวตประหาร vs ปล่อยรอด
                          </div>
                          {lms.dareTieBreakerActive ? (
                            <div className="w-full flex-1 min-h-0 flex flex-col items-center justify-center gap-1">
                              <div className="text-[#FCA5A5] font-black text-lg md:text-2xl shrink-0">
                                ⚖️ ผลโหวตเสมอ ({spareCount} vs {execCount})! ครามปุสหมุนกงล้อชี้ชะตา!
                              </div>
                              <DarevoteTrollWheel
                                teamLabel={
                                  active
                                    .filter((tid) => Boolean(lms.dareTieBreakResults?.[tid]) || (!(lms.teamStates?.[tid]?.isGhost) && Boolean(lms.teamStates?.[tid]?.inKillingFloor)))
                                    .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                                    .join(' • ') || 'ทีมบนลานประหาร'
                                }
                                activeSliceId={lms.activeDareWheelSliceId}
                                settledResult={
                                  Object.values(lms.dareTieBreakResults || {})[0]
                                }
                                canSpin={false}
                                size="lg"
                                onSpinComplete={() => {}}
                              />
                            </div>
                          ) : isRev ? (
                            <div className="w-full max-w-4xl flex flex-col items-center gap-5">
                              {/* Score Tally */}
                              <div className="text-2xl md:text-4xl font-black text-[#FFF6EA]">
                                ผลโหวต: <span className="text-emerald-300">💚 ปล่อยรอด {spareCount} เสียง</span>{' '}
                                <span className="text-slate-400">vs</span>{' '}
                                <span className="text-rose-400">💀 ประหาร {execCount} เสียง</span>
                              </div>

                              {/* Per-Voter Breakdown Pills */}
                              {voteEntries.length > 0 && (
                                <div className="flex flex-wrap justify-center gap-3">
                                  {voteEntries.map(([tid, vote]) => (
                                    <div
                                      key={tid}
                                      className={`px-4 py-2 rounded-2xl border-2 text-base md:text-lg font-black flex items-center gap-2 ${
                                        vote === 'SPARE'
                                          ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                                          : 'bg-rose-950/80 border-rose-500 text-rose-200'
                                      }`}
                                    >
                                      <span>{getDisplayTeamLabel(teams[tid], tid)}</span>
                                      <span>➔</span>
                                      <span>{vote === 'SPARE' ? '💚 ปล่อยรอด' : '💀 ประหาร'}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Unmistakable Dramatic Final Verdict Banner */}
                              <div
                                className={`px-8 py-4 rounded-3xl border-[3px] shadow-2xl space-y-1 ${
                                  executeAll
                                    ? 'bg-rose-950/90 border-rose-400 text-rose-100 shadow-[0_0_45px_rgba(244,63,94,0.65)]'
                                    : 'bg-emerald-950/90 border-emerald-400 text-emerald-100 shadow-[0_0_45px_rgba(16,185,129,0.6)]'
                                }`}
                              >
                                <div className="text-3xl md:text-5xl font-black">
                                  {executeAll
                                    ? '💀 มติประหาร! โดนหัก -1 ❤️'
                                    : '💚 มติปล่อยรอด! รอดปลอดภัย (+150 ฿ · 0 ❤️)'}
                                </div>
                                {isTie && (
                                  <div className="text-sm md:text-lg font-bold text-amber-300">
                                    ⚖️ คะแนนโหวตเสมอกัน — ยกประโยชน์ให้ผู้ต้องหารอดชีวิต!
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="text-2xl md:text-4xl font-black text-[#FFF6EA]">
                              ทีมปลอดภัย & วิญญาณ โหวตว่าจะ ปล่อยรอด (SPARE) หรือ ประหาร (EXECUTE)!
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {lms.activeMinigame === 'SPLIT_OR_STEAL' && (() => {
                      const isRev = lms.phase === 'PART1_MINIGAME_REVEAL';
                      const outcome = lms.splitStealOutcome;
                      const correctPredictors = isRev && outcome
                        ? active
                            .filter((tid) => lms.splitStealPredictions?.[tid] === outcome)
                            .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                        : [];
                      const kfOrPicked = active.filter((tid) => {
                        if (isRev) return Boolean(lms.splitStealPicks?.[tid]);
                        return !(lms.teamStates?.[tid]?.isGhost) && Boolean(lms.teamStates?.[tid]?.inKillingFloor);
                      });

                      return (
                        <div className="flex-1 min-h-0 flex flex-col justify-between items-center text-center py-2">
                          <div className="space-y-1">
                            <div className="font-manor-display text-4xl md:text-5xl font-bold text-[#F6C76A]">
                              🤝 แบ่งหรือแย่ง (Split or Steal)
                            </div>
                            <div className="text-base md:text-xl font-bold text-[#E6D8C6]">
                              {isRev
                                ? 'เปิดเผยคำตัดสินของทีมบนลานประหาร!'
                                : 'จับมือรอด (+150 ฿) หรือแทงข้างหลัง (+300 ฿) · ทีมนอกลานทายผล (+100 ฿)'}
                            </div>
                          </div>

                          <div
                            className="w-full max-w-5xl grid gap-8 items-end justify-items-center"
                            style={{
                              gridTemplateColumns: `repeat(${Math.max(1, kfOrPicked.length)}, minmax(0, 1fr))`,
                            }}
                          >
                            {kfOrPicked.map((tid) => {
                              const pick = lms.splitStealPicks?.[tid];
                              const slot = ((Math.max(1, teams[tid].number) - 1) % 4) + 1;
                              const rewardBadge = !isRev
                                ? null
                                : outcome === 'ALL_SPLIT'
                                ? { text: kfOrPicked.length >= 3 ? '+100 ฿' : '+150 ฿', positive: true }
                                : outcome === 'ALL_STEAL'
                                ? { text: '-1 ❤️', positive: false }
                                : pick === 'STEAL'
                                ? { text: '+300 ฿', positive: true }
                                : { text: '-1 ❤️', positive: false };
                              return (
                                <div key={tid} className="flex flex-col items-center gap-2">
                                  <img
                                    src={`/art/char-${slot}.png`}
                                    alt={getDisplayTeamLabel(teams[tid], tid)}
                                    className="h-28 md:h-36 w-auto object-contain"
                                    style={{
                                      filter: !isRev
                                        ? 'drop-shadow(0 8px 16px rgba(0,0,0,0.85))'
                                        : pick === 'STEAL'
                                        ? 'drop-shadow(0 0 24px rgba(244,63,94,0.9))'
                                        : 'drop-shadow(0 0 24px rgba(52,211,153,0.9))',
                                    }}
                                  />
                                  <span className="text-xl md:text-2xl font-black text-[#FFF6EA]">
                                    {getDisplayTeamLabel(teams[tid], tid)}
                                  </span>
                                  <span
                                    className={`px-4 py-1.5 rounded-full text-xl md:text-2xl font-black ${
                                      !isRev
                                        ? pick
                                          ? 'bg-[#C89D54]/20 text-[#F6C76A]'
                                          : 'text-slate-400'
                                        : pick === 'STEAL'
                                        ? 'bg-rose-600/35 text-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.6)]'
                                        : pick === 'SPLIT'
                                        ? 'bg-emerald-600/35 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.6)]'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {!isRev
                                      ? pick
                                        ? '🔒 เลือกแล้ว'
                                        : '⏳ รอตัดสินใจ'
                                      : pick === 'STEAL'
                                      ? '🗡️ STEAL!'
                                      : pick === 'SPLIT'
                                      ? '🤝 SPLIT'
                                      : '—'}
                                  </span>
                                  {rewardBadge && (
                                    <span
                                      className={`px-4 py-1 rounded-full text-2xl md:text-3xl font-black tabular-nums ${
                                        rewardBadge.positive
                                          ? 'bg-emerald-500/25 text-[#6EE7B7] drop-shadow-[0_0_14px_rgba(16,185,129,0.75)]'
                                          : 'bg-rose-600/30 text-[#FCA5A5] drop-shadow-[0_0_14px_rgba(244,63,94,0.75)]'
                                      }`}
                                    >
                                      {rewardBadge.text}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div className="min-h-[1.75rem] text-base md:text-xl font-black text-[#F6C76A]">
                            {isRev &&
                              (correctPredictors.length > 0
                                ? `🔮 ทายผลถูก (+100 ฿): ${correctPredictors.join(' · ')}`
                                : '🔮 ไม่มีทีมนอกลานทายผลถูกในรอบนี้')}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* PART1_GREED_TAX */}
                {lms.phase === 'PART1_GREED_TAX' && (
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-6">
                    <div className="text-7xl">💸</div>
                    <h2 className="font-manor-display text-4xl md:text-6xl font-bold text-[#F6C76A]">
                      ภาษีคนงกของ KRAMPUS!
                    </h2>
                    <p className="text-xl md:text-2xl font-bold text-[#FFF6EA]">
                      ทีมใดถือเงินสดเกิน 1,000 ฿ ถูกหักเงินครึ่งหนึ่ง (50%) ทันที!
                    </p>
                    <div className="flex flex-col gap-3 w-full max-w-2xl">
                      {lms.greedTaxReport.length === 0 ? (
                        <div className="text-emerald-300 font-black text-2xl">
                          ✨ ไม่มีทีมไหนถือเงินเกิน 1,000 ฿ — รอดภาษีทั้งหมด!
                        </div>
                      ) : (
                        lms.greedTaxReport.map((r) => (
                          <div
                            key={r.teamId}
                            className="flex items-center justify-between text-2xl py-1 border-b border-rose-400/25"
                          >
                            <span className="font-black text-[#FFF6EA]">
                              {getDisplayTeamLabel(teams[r.teamId], r.teamId)}
                            </span>
                            <span className="font-mono font-black text-rose-300">
                              {r.before} ฿ → {r.after} ฿
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* PART2: BOXLESS SIDE-VIEW 25-STEP STAIRCASE RACE */}
                {isPart2 && (
                  <Game4Part2StaircaseDisplay
                    round={round}
                    lms={lms}
                    teams={teams}
                    question={p2Q}
                    submissions={state.submissions}
                    getAuthoritativeNow={getAuthoritativeNow}
                  />
                )}
              </div>
            );
          })()}

        {/* ==========================================================
            STANDARD MODE A: MULTIPLE CHOICE (e.g. Trivia Murder Party)
        ========================================================== */}
        {round.inputMode === 'MODE_A_CHOICE' &&
          !isEightDoorsGame &&
          !(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) && (
          <div className="flex-1 flex flex-col justify-between gap-5">
            <div
              className={`grid gap-3.5 ${
                round.choiceCount <= 4
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {round.choices.slice(0, round.choiceCount).map((choice) => {
                const isRevealed = round.status === 'REVEALED' || choice.isOpened;
                const isCorrect = choice.isCorrect || round.correctChoices.includes(choice.key);
                const isTrap = choice.isTrap || round.trapChoices.includes(choice.key);

                const teamsWhoPicked = TEAM_ORDER.filter(
                  (tid) => String(submissions[tid]?.value) === choice.key
                );

                return (
                  <div
                    key={choice.key}
                    className={`relative rounded-2xl p-4 md:p-5 border-2 transition-all duration-500 flex flex-col justify-between ${
                      isRevealed
                        ? isCorrect
                          ? 'bg-gradient-to-br from-emerald-950 via-emerald-900/80 to-slate-950 border-amber-400 shadow-[0_0_30px_rgba(16,185,129,0.4)] scale-[1.01]'
                          : isTrap
                          ? 'bg-gradient-to-br from-red-950 via-red-900/70 to-slate-950 border-red-500 shadow-[0_0_25px_rgba(220,38,38,0.4)]'
                          : 'bg-slate-900/70 border-slate-700 opacity-75'
                        : 'bg-slate-900/90 border-slate-700/90 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl font-mono font-black text-2xl md:text-3xl flex items-center justify-center shrink-0 border-2 ${
                          isRevealed && isCorrect
                            ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                            : isRevealed && isTrap
                            ? 'bg-red-600 text-white border-red-300'
                            : 'bg-red-950/90 text-amber-300 border-amber-500/50'
                        }`}
                      >
                        {choice.key}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-lg md:text-2xl font-extrabold text-white leading-snug">
                          {choice.label}
                        </div>
                      </div>

                      {isRevealed && (
                        <div className="shrink-0">
                          {isCorrect && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-xs font-extrabold whitespace-nowrap">
                              ✓ ถูกต้อง
                            </span>
                          )}
                          {isTrap && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-600/30 border border-red-400 text-red-200 text-xs font-extrabold whitespace-nowrap">
                              💀 ผิด
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {round.status === 'REVEALED' && teamsWhoPicked.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-2">
                        {teamsWhoPicked.map((tid) => {
                          const t = teams[tid];
                          return (
                            <span
                              key={tid}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 border border-amber-400/60 text-xs font-extrabold text-amber-200"
                            >
                              <span>{t.icon}</span>
                              <span>Team {t.number}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 4 Team Submission Status / Reveal Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {TEAM_ORDER.map((tid) => {
                const team = teams[tid];
                const sub = submissions[tid];
                const hasSubmitted = Boolean(sub);
                const isRevealed = round.status === 'REVEALED';
                const chosenKey = sub ? String(sub.value) : null;
                const chosenOption = round.choices.find((c) => c.key === chosenKey);
                const isCorrect =
                  chosenKey &&
                  (chosenOption?.isCorrect || round.correctChoices.includes(chosenKey));
                const isTrap =
                  chosenKey && (chosenOption?.isTrap || round.trapChoices.includes(chosenKey));

                return (
                  <div
                    key={tid}
                    className={`rounded-2xl p-4 border-2 transition-all duration-300 flex flex-col justify-between ${
                      isRevealed
                        ? isCorrect
                          ? 'bg-emerald-950/90 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.35)]'
                          : isTrap
                          ? 'bg-red-950/90 border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.35)]'
                          : 'bg-slate-900/90 border-slate-700'
                        : hasSubmitted
                        ? 'bg-amber-950/40 border-amber-400 shadow-[0_0_20px_rgba(234,179,8,0.25)]'
                        : 'bg-slate-900/75 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-2xl shrink-0">{team.icon}</span>
                        <div className="truncate">
                          <div className="text-xs font-mono uppercase text-amber-400 font-bold">
                            TEAM {team.number}
                          </div>
                          <div className="font-extrabold text-sm md:text-base text-white truncate">
                            {team.name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {team.isInKillingFloor && (
                          <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-extrabold whitespace-nowrap shrink-0">
                            💀 ลานประหาร
                          </span>
                        )}
                        <div className="flex items-center gap-0.5 text-sm whitespace-nowrap shrink-0" title="เกราะเด็กดี">
                          {Array.from({ length: team.shields }).map((_, i) => (
                            <span key={i}>🛡️</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {!isRevealed ? (
                      <div className="py-3 flex flex-col items-center justify-center rounded-xl bg-black/40 border border-white/5">
                        {hasSubmitted ? (
                          <>
                            <div className="flex items-center gap-2 text-amber-300 font-extrabold text-lg">
                              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                              <span>ส่งคำตอบแล้ว!</span>
                            </div>
                            <span className="text-xs font-mono text-slate-300 mt-0.5">
                              เวลา {(sub!.elapsedMs / 1000).toFixed(2)} วินาที
                            </span>
                          </>
                        ) : (
                          <div className="flex items-center gap-2 text-slate-200 font-bold text-lg animate-pulse">
                            <Clock className="w-5 h-5 text-amber-400" />
                            <span>กำลังปรึกษา...</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-2.5 px-3 rounded-xl bg-black/55 border border-white/10 flex items-center justify-between">
                        {hasSubmitted ? (
                          <>
                            <div>
                              <div className="text-xs text-slate-300">คำตอบที่เลือก:</div>
                              <div className="text-sm font-bold text-slate-100 line-clamp-1">
                                {chosenOption?.label || `ตัวเลือก ${chosenKey}`}
                              </div>
                            </div>
                            <div
                              className={`w-12 h-12 rounded-xl font-mono font-black text-2xl flex items-center justify-center shrink-0 ${
                                isCorrect
                                  ? 'bg-emerald-400 text-slate-950'
                                  : isTrap
                                  ? 'bg-red-600 text-white'
                                  : 'bg-slate-700 text-white'
                              }`}
                            >
                              {chosenKey}
                            </div>
                          </>
                        ) : (
                          <div className="w-full text-center text-red-400 font-bold py-2">
                            ไม่ได้ส่งคำตอบ!
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==========================================================
            MODE B: GAME 2 — THE CHRONO CRUSH (3 Sub-Rounds + 12-Wedge Wheel & Brutal Events)
        ========================================================== */}
        {round.inputMode === 'MODE_B_YEAR' && (() => {
          if (isGame2CinemaAuditorium) {
            return (
              <Game2CinemaDisplay
                round={round}
                teams={teams}
                submissions={submissions}
                getAuthoritativeNow={getAuthoritativeNow}
              />
            );
          }
          if (isGame23ChairsAuditorium) {
            return (
              <Game23ChairsDisplay
                round={round}
                teams={teams}
                getAuthoritativeNow={getAuthoritativeNow}
              />
            );
          }
          const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
          const chronoPhase = round.chronoPhase || 'YEAR_GUESS';
          const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
          const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
          const unitLabel = '';
          const span = Math.max(1, maxY - minY);
          const targetPct = Math.min(100, Math.max(0, ((round.targetYear - minY) / span) * 100));
          const isRevealed = round.status === 'REVEALED';

          const activeTeams = getActiveTeamIds(teams);
          const spinOrder =
            round.chronoSpinOrder && round.chronoSpinOrder.length > 0
              ? round.chronoSpinOrder
              : activeTeams;
          const spinIdx = round.chronoSpinIndex ?? 0;
          const currentSpinTid: TeamId | null =
            spinIdx < spinOrder.length ? spinOrder[spinIdx] : null;
          const activeBrutalEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);

          let maxDiff = 0;
          for (const tid of TEAM_ORDER) {
            const s = submissions[tid];
            if (!s) continue;
            const d = Math.abs(Number(s.value) - round.targetYear);
            if (d > maxDiff) maxDiff = d;
          }

          const allYears: number[] = [];
          if (chronoSub === 'CHRONO_SUB3_FAST_FINGER') {
            for (let y = minY; y <= maxY; y++) allYears.push(y);
          }

          return (
          <div className="flex-1 min-h-0 w-full max-w-full h-full flex flex-col justify-between gap-4 overflow-x-hidden box-border">
            {/* A. GAME 2.2 PHASE 1: FULL-BLEED EVENT EXPLANATION ("ห้อง 2.2 · อธิบายผลสล็อต") OR FULL-VIEWPORT 12-WEDGE WHEEL */}
            {chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'SPIN_WHEEL' ? (
              round.isDemoOpen ? (
                <Game22EventExplainStage
                  eventId={round.chronoActiveEvent}
                  interactiveSelector={true}
                />
              ) : (
                <div className="flex-1 min-h-0 w-full h-full flex items-center justify-center overflow-hidden">
                  <ChronoWheel12
                    lastSpin={round.chronoLastSpin}
                    spinStatus={round.chronoSpinStatus}
                    teams={teams}
                    currentTurnTeamId={currentSpinTid}
                    spunWedges={round.chronoSpunWedges}
                    chronoQuotas={round.chronoQuotas}
                    chronoShieldInventory={round.chronoShieldInventory}
                    onTriggerSpin={(tid) => spinChronoWheel(tid)}
                    onSettleSpin={settleChronoWheelSpin}
                    displayMode={effectiveDisplayMode}
                    isDemoOpen={Boolean(round.isDemoOpen)}
                  />
                </div>
              )
            ) : chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'GAME2_2_EVENT' ? (
              /* B. GAME 2.2 PHASE 2: VERTICAL SLOT MACHINE REEL ANIMATION FOR BRUTAL EVENTS */
              <ChronoBrutalEventSlotMachine
                activeEventId={round.chronoActiveEvent}
                drawnAt={round.chronoEventDrawnAt}
                eventLogs={round.chronoEventLogs}
                displayMode={effectiveDisplayMode}
                round={round}
                teams={teams}
              />
            ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
              chronoPhase === 'PRE_TRAP_WARNING' ? (() => {
              const activeEv = getChronoBrutalEventMeta(round.chronoActiveEvent);
              return (
                <div className="w-full h-screen max-w-[1920px] max-h-[1080px] mx-auto flex flex-col items-center justify-center px-8 text-center overflow-hidden">
                  <div className="relative w-[94vw] max-w-[1780px] h-[74vh] rounded-2xl bg-[#09080c]/95 border-2 border-[#C89D54]/65 shadow-[0_24px_64px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col items-center justify-center gap-5 px-14">
                    <div className="pointer-events-none absolute inset-y-0 left-0 w-[4vw] max-w-[72px] bg-[#4B0C16] border-r-2 border-[#C89D54]/45" />
                    <div className="pointer-events-none absolute inset-y-0 right-0 w-[4vw] max-w-[72px] bg-[#4B0C16] border-l-2 border-[#C89D54]/45" />
                    <span className="px-6 py-1.5 rounded-full bg-rose-950/90 border-2 border-rose-400/75 text-rose-200 font-black text-lg md:text-xl tracking-wide shadow-lg">
                      ⚠️ เตรียมเข้าสู่เฟส 2.2.3 · ปากับดัก &amp; ยกโล่
                    </span>
                    <h2
                      className="font-manor-display font-black text-4xl md:text-6xl xl:text-7xl text-[#FFE28A] leading-tight max-w-5xl"
                      style={{ textShadow: '0 4px 24px rgba(246,199,106,0.5)' }}
                    >
                      💣 ระวังระเบิดลงหัว! เตรียมเลือกเป้าหมายบนมือถือ
                    </h2>
                    {activeEv && (
                      <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-2xl bg-amber-950/75 border border-amber-400/60 text-amber-200 text-lg md:text-xl font-black">
                        <span>{activeEv.icon}</span>
                        <span>อีเวนต์รอบนี้: {activeEv.title.replace(/^\d+\.\s*/, '')} — {activeEv.ruleSummary}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-center gap-4 pt-2">
                      <img
                        src={KRAMPUS_SPRITES.hourglass}
                        alt="Krampus Warning"
                        className="h-28 md:h-36 w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.9)]"
                      />
                      <div className="text-left space-y-1">
                        <p className="text-xl md:text-2xl font-bold text-[#F3E8D2]">
                          เตรียมเล็งเป้าหมายปาระเบิด 💣 และกดยกโล่ 🛡️ (25 วินาที)
                        </p>
                        <div className="text-base md:text-lg font-semibold text-[#CBD5E1]">
                          ⏳ รอ Admin กดเข้าสู่เฟสปาระเบิด 2.2.3...
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })() : chronoSub === 'CHRONO_SUB2_TRAP' &&
              (chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
                chronoPhase === 'TRAP_PLACEMENT') ? (
              <Game22TrapPlacementDisplay
                round={round}
                teams={teams}
                submissions={submissions}
                getAuthoritativeNow={getAuthoritativeNow}
              />
            ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
              chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
              /* C. GAME 2.2 PHASE 4: TWO-COLUMN RAW ATTACK KILL FEED + SHIELD CLASH SUMMARY */
              <ChronoTacticalRevealBoard
                round={round}
                teams={teams}
                displayMode={effectiveDisplayMode}
              />
            ) : (
            /* D. VINTAGE CINEMA STAGE ("ห้อง 2 · โรงหนังย้อนเวลา") + SIDE PANEL ("แถบด้านข้าง") — Issues #11, #15 & Zero Overflow */
            <div className="flex-1 min-h-0 w-full max-w-full flex flex-col xl:flex-row gap-4 overflow-x-hidden box-border">
              {/* MAIN VINTAGE CINEMA SCREEN */}
              <div className="flex-1 min-w-0 max-w-full flex flex-col justify-between gap-4 rounded-[2rem] bg-[#120D0D]/90 border-2 border-[#C89D54]/70 shadow-[0_20px_55px_rgba(0,0,0,0.8)] p-4 md:p-5 overflow-hidden box-border">
                {/* Crimson Velvet Marquee Top Trim */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-[#4A0E17] via-[#661420] to-[#4A0E17] border-2 border-[#C89D54]/80">
                  <span className="font-manor-display font-black text-sm md:text-base text-[#F6C76A]">
                    🎬 ห้อง 2 · โรงหนังย้อนเวลา —{' '}
                    {chronoSub === 'CHRONO_SUB1_CLASSIC'
                      ? 'พาร์ทที่ 1 · คลาสสิก'
                      : chronoSub === 'CHRONO_SUB2_TRAP'
                      ? chronoPhase === 'TRAP_PLACEMENT' ||
                        chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE'
                        ? 'พาร์ทที่ 2 · วางระเบิด & ยกโล่'
                        : 'พาร์ทที่ 2 · ทายปีฝ่ากับดัก'
                      : 'พาร์ทที่ 3 · เก้าอี้ดนตรีทายปี'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-0.5 rounded-full bg-[#120D0D] text-[#F6C76A] font-mono font-bold text-xs border border-[#C89D54]/70">
                      ช่วงปี: {unitLabel} {minY} – {maxY}
                    </span>
                    {chronoSub === 'CHRONO_SUB2_TRAP' && activeBrutalEvent && (
                      <span className="px-3 py-0.5 rounded-full bg-[#F3E8D2] text-[#4A0E17] font-black text-xs border border-[#C89D54]">
                        {activeBrutalEvent.icon} {activeBrutalEvent.title}
                      </span>
                    )}
                  </div>
                </div>

                {/* High-Contrast Aged Parchment Question Banner (#F3E8D2 / #1E1610) */}
                {round.questionText &&
                  !(
                    chronoSub === 'CHRONO_SUB2_TRAP' &&
                    (chronoPhase === 'TRAP_PLACEMENT' ||
                      chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE')
                  ) && (
                    <div className="rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] px-6 py-4 text-center shadow-inner">
                      <div className="text-xl md:text-3xl font-black leading-snug">
                        {round.questionText}
                      </div>
                    </div>
                  )}

              <div className="flex flex-col items-center justify-center py-3 px-4 rounded-2xl bg-[#1A1212] border-2 border-[#C89D54]/50">

              {chronoSub === 'CHRONO_SUB2_TRAP' &&
              (chronoPhase === 'TRAP_PLACEMENT' ||
                chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE') ? (
                <div className="text-center py-2">
                  <div className="text-3xl md:text-5xl font-black text-amber-300">
                    💣 เลือกปาระเบิดใส่คู่แข่ง & 🛡️ ยกโล่ป้องกันตัว!
                  </div>
                  <div className="text-sm md:text-base text-slate-200 mt-1">
                    1 ลูก = 🔒 ล็อกเฉพาะเลขคู่หรือเลขคี่ • 2 ลูก = ทีละ 5 ปี (หาร 5 ลงตัว) • 3+ ลูก = ทีละ 10 ปี (หาร 10 ลงตัว)
                  </div>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
                <div className="text-center py-3 space-y-2 w-full max-w-4xl">
                  <div className="text-3xl md:text-5xl font-black text-amber-300">
                    💥 สรุปผลระเบิดเวลา & โล่ป้องกัน!
                  </div>
                  {round.chronoEventLogs && round.chronoEventLogs.length > 0 && (
                    <div className="rounded-2xl bg-red-950/80 border-2 border-red-400 p-3 text-base md:text-xl font-black text-amber-200 space-y-1">
                      {round.chronoEventLogs.map((log, idx) => (
                        <div key={idx}>{log}</div>
                      ))}
                    </div>
                  )}
                </div>
              ) : chronoSub === 'CHRONO_SUB3_FAST_FINGER' ? (
                /* Game 2.3: Atmospheric Vintage Chrono Cinema Auditorium (Curved Velvet Seating Arc — Requirement #6) */
                <div className="relative w-full max-w-full overflow-hidden py-3 px-2 md:px-4 space-y-5 box-border">
                  {/* Warm Overhead Cinema Spotlight Cones */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 -top-6 h-56 opacity-55"
                    style={{
                      background:
                        'radial-gradient(ellipse 42% 85% at 22% 0%, rgba(246,199,106,0.34), transparent 72%), radial-gradient(ellipse 46% 90% at 50% 0%, rgba(246,199,106,0.42), transparent 75%), radial-gradient(ellipse 42% 85% at 78% 0%, rgba(246,199,106,0.34), transparent 72%)',
                    }}
                  />

                  {/* Ornate Cinema Marquee / Scroll Banner */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-transparent via-[#4A0E17]/90 to-transparent border-y border-[#C89D54]/70">
                    <span className="text-xs md:text-sm font-black text-[#F6C76A] tracking-wide">
                      ⬅️ ซ้ายสุด • {unitLabel} {minY}
                    </span>
                    <span className="text-sm md:text-lg font-black text-[#F3E8D2] text-center">
                      {isRevealed
                        ? `✨ เฉลยที่นั่งแห่งกาลเวลา: ${unitLabel} ${round.targetYear} ✨`
                        : round.offlineChairMode === 'anchors_only'
                        ? '🎬 กะระยะปีแล้ววิ่งไปนั่งเก้าอี้โรงหนัง 1–10 หน้าห้อง!'
                        : '🎬 เก้าอี้โรงหนังย้อนเวลา 1–10 (ซ้าย ➔ ขวา) — วิ่งไปนั่งปีที่ใช่!'}
                    </span>
                    <span className="text-xs md:text-sm font-black text-[#F6C76A] tracking-wide">
                      {unitLabel} {maxY} • ขวาสุด ➡️
                    </span>
                  </div>

                  {/* Curved Semicircular Cinema Seating Arc (10 Velvet Seat Silhouettes) */}
                  <div className="relative z-10 w-full max-w-full flex items-end justify-between gap-1.5 md:gap-2 pt-8 pb-6 px-1">
                    {allYears.slice(0, 10).map((yr, idx, arr) => {
                      const chairNum = idx + 1;
                      const isFirst = idx === 0;
                      const isLast = idx === arr.length - 1;
                      const isAnchor = isFirst || isLast;
                      const isAnchorsOnly = round.offlineChairMode === 'anchors_only';
                      const showYearValue = isRevealed || !isAnchorsOnly || isAnchor;
                      const isTarget = isRevealed && yr === round.targetYear;
                      const isNearTarget =
                        isRevealed && !isTarget && Math.abs(yr - round.targetYear) <= 2;
                      const isDimmed = isRevealed && !isTarget;
                      const seatedTeamIds = getNormalizedChairAssignments(round)[idx] || [];

                      // Gentle parabolic theatre arc: center seats sit lower, edge seats curve gently upward
                      const norm = (idx - 4.5) / 4.5; // -1 .. +1
                      const arcOffsetPx = Math.round((1 - norm * norm) * 20);

                      return (
                        <div
                          key={yr}
                          className="relative flex-1 min-w-0 flex flex-col items-center justify-end transition-all duration-500"
                          style={{ transform: `translateY(${arcOffsetPx}px)` }}
                        >
                          {/* Perched Full-Body Character + Circular Brass Medallion for Seated Teams */}
                          {seatedTeamIds.length > 0 && (
                            <div className="flex flex-col items-center -mb-3 z-20">
                              <img
                                src={`/art/char-${teams[seatedTeamIds[0]]?.number || 1}.png`}
                                alt={getDisplayTeamLabel(teams[seatedTeamIds[0]], seatedTeamIds[0])}
                                className="h-14 md:h-20 w-auto object-contain drop-shadow-[0_6px_14px_rgba(246,199,106,0.6)]"
                              />
                              <div className="flex flex-wrap justify-center gap-0.5 -mt-1">
                                {seatedTeamIds.map((tid) => (
                                  <span
                                    key={tid}
                                    className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gradient-to-b from-[#F6C76A] to-[#B48439] text-[#1A100C] border-2 border-[#FFF6EA] font-mono font-black text-[10px] md:text-xs flex items-center justify-center shadow-lg"
                                    title={getDisplayTeamLabel(teams[tid], tid)}
                                  >
                                    T{teams[tid]?.number}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Velvet Cinema Seat Silhouette (Arched Backrest + Brass Decade Crest) */}
                          <div
                            className={`relative w-full rounded-t-[2rem] rounded-b-xl pt-3 pb-2.5 px-1 flex flex-col items-center justify-between text-center min-h-[138px] md:min-h-[158px] transition-all duration-500 ${
                              isTarget
                                ? 'bg-gradient-to-b from-[#F6C76A] via-[#D99B38] to-[#7A4B12] text-[#1A100C] ring-4 ring-[#FFF6EA] scale-105 shadow-[0_0_40px_rgba(246,199,106,0.9)] z-10'
                                : isDimmed
                                ? isNearTarget
                                  ? 'bg-gradient-to-b from-[#234736] to-[#12261D] text-emerald-200 ring-2 ring-emerald-400/70 opacity-85'
                                  : 'bg-gradient-to-b from-[#2C151A] to-[#160B0D] text-[#B8A69E] opacity-40'
                                : isAnchor
                                ? 'bg-gradient-to-b from-[#7B1826] via-[#53101A] to-[#2B080D] text-[#FFF6EA] ring-2 ring-[#F6C76A] shadow-[0_10px_25px_rgba(0,0,0,0.65)]'
                                : 'bg-gradient-to-b from-[#631420] via-[#450E16] to-[#26080C] text-[#FFF6EA] ring-1 ring-[#C89D54]/55 shadow-[0_8px_18px_rgba(0,0,0,0.55)]'
                            }`}
                          >
                            {/* Brass Seat Crest Number */}
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center font-mono font-black text-[11px] border ${
                                isTarget
                                  ? 'bg-[#1A100C] text-[#F6C76A] border-[#1A100C]'
                                  : 'bg-[#1A0D0F]/80 text-[#F6C76A] border-[#C89D54]/70'
                              }`}
                            >
                              {chairNum}
                            </div>

                            {/* Year / Mystery Plaque */}
                            <div className="my-auto py-1">
                              {showYearValue ? (
                                <div
                                  className={`font-mono font-black tracking-tight leading-none ${
                                    isTarget
                                      ? 'text-lg md:text-2xl text-[#1A100C]'
                                      : isAnchor
                                      ? 'text-lg md:text-2xl text-[#F6C76A]'
                                      : 'text-base md:text-xl text-[#FFF6EA]'
                                  }`}
                                >
                                  {yr}
                                </div>
                              ) : (
                                <div className="font-mono font-black text-base md:text-lg text-[#C89D54]/70">
                                  ????
                                </div>
                              )}
                            </div>

                            {/* Subtle Armrest / Outcome Ribbon */}
                            <div className="w-full pt-1 border-t border-white/15 text-[10px] font-black leading-tight truncate">
                              {isTarget
                                ? '🎯 +1,000฿'
                                : isNearTarget
                                ? `±${Math.abs(yr - round.targetYear)}ปี +400฿`
                                : isRevealed
                                ? `-${Math.min(1000, Math.abs(yr - round.targetYear) * 100)}฿`
                                : isFirst
                                ? 'ซ้ายสุด'
                                : isLast
                                ? 'ขวาสุด'
                                : `ที่นั่ง ${chairNum}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-4xl space-y-3">
                  <div className="text-center">
                    {isRevealed ? (
                      <div className="text-5xl md:text-7xl font-mono font-black text-amber-300 drop-shadow-[0_0_25px_rgba(234,179,8,0.6)]">
                        ✨ {unitLabel} {round.targetYear} ✨
                      </div>
                    ) : (
                      <div className="text-4xl md:text-5xl font-mono font-black text-slate-400 tracking-widest">
                        {unitLabel} ? ? ? ?
                      </div>
                    )}
                  </div>

                  {/* Animated Chrono Needle Timeline Bar */}
                  <div className="relative pt-6 pb-2 px-2">
                    <div className="h-4 rounded-full bg-slate-900 border-2 border-amber-500/50 relative overflow-visible">
                      {/* Target Needle */}
                      <div
                        className={`absolute -top-6 -translate-x-1/2 transition-all duration-1000 ease-out flex flex-col items-center ${
                          isRevealed ? 'opacity-100 scale-110' : 'opacity-0 scale-75'
                        }`}
                        style={{ left: `${targetPct}%` }}
                      >
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-black font-mono font-black text-xs border-2 border-black shadow">
                          {round.targetYear}
                        </span>
                        <div className="w-1 h-7 bg-amber-400 shadow-[0_0_12px_#facc15]" />
                      </div>
                    </div>
                    <div className="flex justify-between text-xs font-mono font-bold text-slate-300 mt-1.5">
                      <span>{unitLabel} {minY}</span>
                      <span>{unitLabel} {Math.round((minY + maxY) / 2)}</span>
                      <span>{unitLabel} {maxY}</span>
                    </div>
                  </div>
                </div>
              )}
              </div>
              </div>

              {/* SIDE PANEL ("แถบด้านข้าง") FOR GAME 2 — Issue #11 */}
              <aside className="hidden xl:flex w-72 shrink-0 flex-col gap-3 rounded-[2rem] bg-[#1A1112] border-2 border-[#C89D54] p-4 text-[#F3E8D2] shadow-xl">
                <div className="rounded-xl bg-[#4A0E17] border border-[#C89D54] px-3.5 py-2.5">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#E7BE6A]">
                    ตำแหน่งปัจจุบัน
                  </div>
                  <div className="font-manor-display text-lg font-black text-[#F3E8D2] mt-0.5">
                    เกมที่ 2 · พาร์ทที่{' '}
                    {chronoSub === 'CHRONO_SUB1_CLASSIC'
                      ? 1
                      : chronoSub === 'CHRONO_SUB2_TRAP'
                      ? 2
                      : 3}{' '}
                    · ข้อที่ {(() => {
                      const m = String(round.presetId || round.id || '').match(/(\d+)/);
                      const num = m ? parseInt(m[1], 10) : 1;
                      return ((num - 1) % 3) + 1;
                    })()}
                  </div>
                </div>

                <div className="rounded-xl bg-[#120D0D]/80 border border-[#C89D54]/40 p-3 space-y-2">
                  <div className="text-xs font-black text-[#E7BE6A] uppercase tracking-wider">
                    สถานะทีม (Team 1–4)
                  </div>
                  <div className="space-y-1.5">
                    {TEAM_ORDER.map((tid) => {
                      const t = teams[tid];
                      const hasSub = Boolean(submissions[tid]);
                      return (
                        <div
                          key={tid}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs font-black ${
                            hasSub
                              ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                              : 'bg-[#1F1516] border-[#C89D54]/30 text-[#F3E8D2]/85'
                          }`}
                        >
                          <span className="truncate">
                            {t.icon} {getDisplayTeamLabel(t, tid)}
                          </span>
                          <span className="shrink-0 font-mono">
                            {hasSub ? '✅ ส่งแล้ว' : '⏳ รอตอบ'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-auto rounded-xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] p-3 space-y-1">
                  <div className="text-[11px] font-black uppercase text-[#4A0E17]">
                    เฟส &amp; กติกาพิเศษ
                  </div>
                  <div className="text-xs font-black">
                    {round.status === 'ACTIVE'
                      ? '🟢 กำลังเปิดรับคำตอบ'
                      : round.status === 'REVEALED'
                      ? '✨ เฉลยแล้ว'
                      : round.questionPreviewOpen
                      ? '👁️ เปิดโจทย์ (ยังไม่จับเวลา)'
                      : '🟡 เตรียมความพร้อม'}
                  </div>
                  {activeBrutalEvent && (
                    <div className="pt-1 border-t border-[#C89D54]/50 text-xs font-extrabold text-[#7A1422]">
                      {activeBrutalEvent.icon} {activeBrutalEvent.title}
                    </div>
                  )}
                </div>
              </aside>
            </div>
            )}

            {/* 4 Team Status Cards (Hidden during Full-Screen SPIN_WHEEL, Slot Machine EVENT, and 2-Column TACTICAL_REVEAL) */}
            {!(
              chronoSub === 'CHRONO_SUB2_TRAP' &&
              (chronoPhase === 'SPIN_WHEEL' ||
                chronoPhase === 'GAME2_2_EVENT' ||
                chronoPhase === 'GAME2_2_TACTICAL_REVEAL')
            ) && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {TEAM_ORDER.map((tid) => {
                const team = teams[tid];
                const sub = submissions[tid];
                const quota = round.chronoQuotas?.[tid] ?? 0;
                const shieldInv = round.chronoShieldInventory?.[tid] ?? 0;
                const shield = round.chronoShields?.[tid] ?? 0;
                const trapsRecv = getChronoTrapsReceived(round, tid);
                const netTraps = getChronoNetTraps(round, tid);
                const step = getChronoSliderStep(netTraps);
                const lockedParity = getDeterministicLockedParity(round, tid);
                const parityLabel = lockedParity === 'EVEN' ? '🔒 คู่' : '🔒 คี่';
                const spunIdx = round.chronoSpunWedges?.[tid];
                const spunWedge =
                  typeof spunIdx === 'number' ? CHRONO_WHEEL_WEDGES[spunIdx] : null;

                const submittedYear = sub ? Number(sub.value) : null;
                const scoreRes =
                  isRevealed && submittedYear !== null && chronoPhase === 'YEAR_GUESS'
                    ? scoreChronoTeam(round, tid, submittedYear, maxDiff)
                    : null;

                return (
                  <div
                    key={tid}
                    className={`relative rounded-3xl p-4 ring-2 transition-all flex flex-col justify-between ${
                      scoreRes && scoreRes.delta > 0
                        ? 'bg-emerald-950/90 ring-[#6EE7B7]'
                        : scoreRes && scoreRes.delta < 0
                        ? 'bg-red-950/90 ring-[#FF8A92]'
                        : sub
                        ? 'bg-[#3B2430] ring-[#F6C76A]/80'
                        : 'bg-[#3B2430]/85 ring-[#4A3D5E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-1.5 h-8 rounded-full shrink-0"
                          style={{ background: team.color }}
                        />
                        <span className="text-2xl shrink-0">{team.icon}</span>
                        <div className="truncate">
                          <div className="font-manor-display font-extrabold text-base md:text-lg text-[#FFF6EA] truncate">
                            {getDisplayTeamLabel(team, tid)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'SPIN_WHEEL' ? (
                      <div className="my-2 p-3 rounded-2xl bg-black/60 border border-white/10 text-center">
                        {spunWedge ? (
                          <div>
                            <div className="text-xs font-bold text-amber-300">{spunWedge.name}</div>
                            <div className="text-xs font-bold text-emerald-300 mt-0.5">
                              ✅ รับเสบียงส่วนตัวแล้ว
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm font-bold text-slate-300 py-2">
                            {currentSpinTid === tid ? '🎡 กำลังหมุนกงล้อ...' : '⏳ รอคิวหมุนกงล้อ'}
                          </div>
                        )}
                      </div>
                    ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                      (chronoPhase === 'GAME2_2_EVENT' ||
                        chronoPhase === 'TRAP_PLACEMENT' ||
                        chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
                        chronoPhase === 'GAME2_2_TACTICAL_REVEAL') ? (
                      <div className="my-2 p-3 rounded-2xl bg-black/60 border border-white/10 text-center space-y-1.5">
                        {chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
                          <div className="text-sm font-black text-red-300">
                            โดนปา {trapsRecv} 💣 − โล่ {shield} 🛡️ = สุทธิ {netTraps} ลูก (
                            {netTraps === 0
                              ? 'Step 1 ปี'
                              : netTraps === 1
                              ? 'บังคับคู่/คี่'
                              : `Step ${step} ปี`}
                            )
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-emerald-300">
                            {sub ? '✓ ล็อกแผนรบแล้ว' : '⏳ กำลังจัดสรรระเบิด & โล่ (ข้อมูลลับบน /play)'}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="my-2 py-3 px-2 rounded-2xl bg-black/60 border border-white/10 text-center">
                        {chronoSub === 'CHRONO_SUB3_FAST_FINGER' ? (
                          !isRevealed ? (
                            <div className="text-lg font-bold text-slate-300 animate-pulse py-2">
                              🏃‍♂️ วิ่งไปนั่งเก้าอี้ 1–10 หน้าห้อง!
                            </div>
                          ) : (() => {
                            const offlineRes = calculateOfflineChronoScores(
                              getNormalizedChairAssignments(round),
                              minY,
                              round.targetYear
                            )[tid];
                            if (offlineRes && offlineRes.chairCount > 0) {
                              return (
                                <div className="space-y-1">
                                  <div className="text-xs font-bold text-slate-300">
                                    🪑 นั่ง {offlineRes.chairCount} เก้าอี้:{' '}
                                    <span className="font-mono text-amber-300">
                                      {offlineRes.years.join(', ')}
                                    </span>
                                  </div>
                                  <div
                                    className={`inline-block px-3 py-1 rounded-full text-sm font-mono font-black ${
                                      offlineRes.coinDelta > 0
                                        ? 'bg-emerald-400 text-black'
                                        : offlineRes.coinDelta < 0
                                        ? 'bg-red-600 text-white'
                                        : 'bg-slate-700 text-slate-200'
                                    }`}
                                  >
                                    {offlineRes.coinDelta > 0
                                      ? `+${offlineRes.coinDelta.toLocaleString()} ฿`
                                      : `${offlineRes.coinDelta.toLocaleString()} ฿`}
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div className="text-sm font-bold text-slate-400 py-2">
                                ไม่ได้นั่งเก้าอี้ (0 ฿)
                              </div>
                            );
                          })()
                        ) : !sub ? (
                          <div className="text-lg font-bold text-slate-300 animate-pulse py-2">
                            กำลังเลื่อนแถบปี...
                          </div>
                        ) : !isRevealed ? (
                          <div>
                            <div className="text-2xl font-extrabold text-emerald-400 flex items-center justify-center gap-2">
                              <Lock className="w-5 h-5" />
                              {chronoSub === 'CHRONO_SUB3_FAST_FINGER'
                                ? `ล็อกปี ${submittedYear}`
                                : 'ล็อกคำตอบแล้ว'}
                            </div>
                            {chronoSub === 'CHRONO_SUB2_TRAP' && netTraps >= 1 && (
                              <div className="text-xs font-bold text-amber-300 mt-1">
                                🔥 ติดกับดัก {netTraps === 1 ? parityLabel : `ทีละ ${step} ปี`} (ลุ้นโบนัส x2!)
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="text-xs text-slate-300">ปีที่ทาย ({unitLabel}):</div>
                            <div className="text-4xl font-mono font-black text-white my-0.5">
                              {submittedYear}
                            </div>
                            {scoreRes && (
                              <div
                                className={`inline-block px-3 py-1 rounded-full text-xs font-black mt-1 ${
                                  scoreRes.delta > 0
                                    ? 'bg-emerald-400 text-black'
                                    : scoreRes.delta < 0
                                    ? 'bg-red-600 text-white'
                                    : 'bg-slate-700 text-slate-200'
                                }`}
                              >
                                {scoreRes.label}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </div>
          );
        })()}

        {/* ==========================================================
            MODE C: BUZZER / REACTION (Instant Queue 1, 2, 3, 4 by ms)
        ========================================================== */}
        {round.inputMode === 'MODE_C_BUZZER' && (
          <div className="flex-1 flex flex-col justify-between gap-6">
            <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-red-950/60 via-slate-950 to-slate-950 border-2 border-amber-500/60 p-6 shadow-2xl">
              {buzzerQueue.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-24 h-24 rounded-full bg-red-600/20 border-4 border-red-500 flex items-center justify-center mx-auto mb-4 animate-ping" />
                  <div className="text-3xl md:text-5xl font-extrabold text-amber-300 tracking-wide">
                    🔔 รอสัญญาณกดกระดิ่งสายฟ้าแลบ!
                  </div>
                  <p className="text-slate-200 text-xl font-semibold mt-2">
                    ทีมที่กดปุ่ม Buzzer บนจอมือถือได้เร็วที่สุดระดับมิลลิวินาทีจะขึ้นอันดับ 1 ทันที!
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-4xl text-center">
                  <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-sm uppercase tracking-wider mb-3 shadow-lg">
                    <Zap className="w-4 h-4" /> อันดับ 1 — กดกระดิ่งได้เร็วที่สุด!
                  </div>
                  {(() => {
                    const first = buzzerQueue[0];
                    const winner = teams[first.teamId];
                    return (
                      <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/20 via-red-600/25 to-amber-500/20 border-2 border-amber-400 shadow-[0_0_50px_rgba(234,179,8,0.45)] flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <span className="text-6xl">{winner.icon}</span>
                          <div className="text-left">
                            <div className="text-sm font-mono font-bold text-amber-300">
                              TEAM {winner.number} • FIRST BUZZER
                            </div>
                            <div className="text-3xl md:text-5xl font-black text-white">
                              {winner.name}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-xs text-amber-200 uppercase">Reaction Time</div>
                          <div className="text-3xl md:text-4xl font-black text-amber-300">
                            {(first.elapsedFromStartMs / 1000).toFixed(3)}s
                          </div>
                          <div className="text-xs text-emerald-300 font-bold">
                            ({first.elapsedFromStartMs} ms)
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => {
                const entry = buzzerQueue[idx];
                const team = entry ? teams[entry.teamId] : null;
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-4 border-2 transition-all ${
                      entry
                        ? idx === 0
                          ? 'bg-amber-950/60 border-amber-400 shadow-[0_0_25px_rgba(234,179,8,0.35)]'
                          : 'bg-slate-900/95 border-slate-600'
                        : 'bg-slate-950/60 border-slate-800/80 border-dashed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`px-3 py-0.5 rounded-full font-mono font-black text-sm ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        คิวอันดับ #{idx + 1}
                      </span>
                      {entry && (
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {idx === 0
                            ? '0.000s (คนแรก!)'
                            : `+${(entry.deltaMs / 1000).toFixed(3)}s ช้ากว่าคนแรก`}
                        </span>
                      )}
                    </div>

                    {team ? (
                      <div className="flex items-center gap-3 py-2">
                        <span className="text-4xl">{team.icon}</span>
                        <div>
                          <div className="font-extrabold text-lg text-white">{team.name}</div>
                          <div className="text-xs font-mono text-slate-300">
                            กดที่วินาที {(entry.elapsedFromStartMs / 1000).toFixed(3)}s
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-5 text-center text-slate-300 font-bold text-lg">
                        รอทีมกดกระดิ่ง...
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==========================================================
            GAME 3: THE TOY FACTORY CHAOS (สายพานคัดแยกของเล่นผีสิง)
        ========================================================== */}
        {round.gameStage === 'QUIXORT' && round.toyFactory && (
          <Game3ToyFactoryDisplay
            round={round}
            teams={teams}
            datasets={state.toyFactoryDatasets || []}
            toyNowMs={toyNowMs}
            getAuthoritativeNow={getAuthoritativeNow}
          />
        )}

        {/* ==========================================================
            MODE D: WAGERING / SECRET NUMBER (1-10, Quixort Bet, Bribe)
        ========================================================== */}
        {round.inputMode === 'MODE_D_SECRET' &&
          !(round.gameStage === 'QUIXORT' && round.toyFactory) && (
          <div className="flex-1 flex flex-col justify-between gap-5">
            {round.modeDSubType === 'QUIXORT_BET' && (
              <div className="rounded-3xl bg-slate-900/95 border-2 border-purple-500/50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-purple-900 text-purple-200 font-bold text-sm">
                      ทีมที่ลงสนามจัดเรียง: {teams[round.activeTeamId || 'team1'].icon}{' '}
                      {teams[round.activeTeamId || 'team1'].name}
                    </span>
                    <span className="text-amber-300 font-bold text-base">
                      กติกา: {round.quixortRule}
                    </span>
                  </div>
                  <span className="text-sm text-slate-200 font-semibold">
                    อีก 3 ทีมที่นั่งดู: ลงเงินเดิมพันลับว่าทีมในสนามจะ PASS (ผ่าน) หรือ FAIL (ล้มเหลว)!
                  </span>
                </div>

                {round.quixortItems && round.quixortItems.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {round.quixortItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs md:text-sm font-bold text-amber-200 text-center"
                      >
                        {round.status === 'REVEALED' ? item : item.replace(/\s*\(.*?\)/g, '')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-2xl bg-slate-950/90 border border-amber-500/40 p-4 text-center">
              {round.status !== 'REVEALED' ? (
                <div className="flex items-center justify-center gap-3 text-amber-300 font-extrabold text-xl">
                  <Lock className="w-6 h-6 text-red-400 animate-pulse" />
                  <span>
                    ค่าเดิมพันและตัวเลขลับของทุกทีมถูกซ่อนไว้ จนกว่า GM ใหญ่จะกด &ldquo;Reveal All&rdquo;
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-3 text-emerald-300 font-extrabold text-xl">
                  <Eye className="w-6 h-6" />
                  <span>เปิดเผยความลับของทั้ง 4 ทีมพร้อมกัน!</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {TEAM_ORDER.map((tid) => {
                const team = teams[tid];
                const sub = submissions[tid];
                const isRevealed = round.status === 'REVEALED';
                const isActiveQuixortTeam =
                  round.modeDSubType === 'QUIXORT_BET' && round.activeTeamId === tid;

                const isUniqueWinner =
                  isRevealed &&
                  round.modeDSubType === 'UNIQUE_NUMBER_1_10' &&
                  uniqueNumberAnalysis.winnerTeamId === tid;

                const isDuplicateNumber =
                  isRevealed &&
                  round.modeDSubType === 'UNIQUE_NUMBER_1_10' &&
                  sub &&
                  (uniqueNumberAnalysis.counts[String(sub.value)] || 0) > 1;

                return (
                  <div
                    key={tid}
                    className={`rounded-3xl p-5 border-2 transition-all duration-500 flex flex-col justify-between ${
                      isUniqueWinner
                        ? 'bg-gradient-to-b from-amber-950 via-emerald-950 to-slate-950 border-amber-300 shadow-[0_0_35px_rgba(234,179,8,0.5)] scale-[1.02]'
                        : isDuplicateNumber
                        ? 'bg-red-950/90 border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.4)]'
                        : sub
                        ? 'bg-slate-900/95 border-amber-500/60'
                        : 'bg-slate-900/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-3xl shrink-0">{team.icon}</span>
                        <div className="truncate">
                          <div className="text-xs font-mono text-amber-400 font-bold">
                            TEAM {team.number}
                          </div>
                          <div className="font-extrabold text-base text-white truncate">
                            {team.name}
                          </div>
                        </div>
                      </div>
                      {team.isInKillingFloor && (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-extrabold whitespace-nowrap shrink-0">
                          💀 ลานประหาร
                        </span>
                      )}
                    </div>

                    {isActiveQuixortTeam ? (
                      <div className="my-3 py-6 rounded-2xl bg-purple-950/50 border border-purple-500/50 text-center">
                        <Swords className="w-8 h-8 text-purple-300 mx-auto mb-1" />
                        <div className="text-lg font-extrabold text-purple-200">
                          กำลังปฏิบัติภารกิจในสนาม!
                        </div>
                      </div>
                    ) : !isRevealed ? (
                      <div className="my-3 py-6 rounded-2xl bg-black/55 border border-white/10 text-center">
                        {sub ? (
                          <>
                            <Lock className="w-9 h-9 text-amber-400 mx-auto mb-1.5" />
                            <div className="text-lg font-extrabold text-amber-300">
                              ส่งความลับแล้ว
                            </div>
                            <div className="text-xs font-mono text-slate-300 mt-0.5">
                              เวลา {(sub.elapsedMs / 1000).toFixed(2)}s
                            </div>
                          </>
                        ) : (
                          <div className="text-xl font-bold text-slate-200 animate-pulse py-3">
                            รอส่งข้อมูลลับ...
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="my-3 py-5 px-3 rounded-2xl bg-black/65 border border-white/15 text-center">
                        {!sub ? (
                          <div className="text-red-400 font-bold py-4">ไม่ได้ส่งข้อมูล!</div>
                        ) : (
                          <>
                            <div className="text-xs text-slate-300 uppercase font-mono">
                              {round.modeDSubType === 'UNIQUE_NUMBER_1_10' && 'ตัวเลขลับที่เลือก'}
                              {round.modeDSubType === 'COIN_WAGER' && 'จำนวนเหรียญเดิมพันลับ'}
                              {round.modeDSubType === 'QUIXORT_BET' && 'เดิมพัน & คำทำนาย'}
                              {round.modeDSubType === 'CURSED_CHALICE' && 'กล่องต้องสาปที่เลือก'}
                            </div>

                            <div className="text-5xl font-mono font-black text-amber-300 my-1.5">
                              {round.modeDSubType === 'COIN_WAGER' ||
                              round.modeDSubType === 'QUIXORT_BET'
                                ? `${sub.value} 🪙`
                                : sub.value}
                            </div>

                            {round.modeDSubType === 'QUIXORT_BET' && sub.secondaryValue && (
                              <span
                                className={`inline-block px-3 py-1 rounded-full text-xs font-black ${
                                  sub.secondaryValue === 'PASS'
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                แทงว่า: {sub.secondaryValue === 'PASS' ? 'สำเร็จ (PASS)' : 'พัง (FAIL)'}
                              </span>
                            )}

                            {isUniqueWinner && (
                              <div className="mt-1 inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">
                                👑 ชนะเลิศเลขไม่ซ้ำ!
                              </div>
                            )}

                            {isDuplicateNumber && (
                              <div className="mt-1 inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-red-600 text-white text-xs font-extrabold">
                                ❌ เลขซ้ำกัน! โดนลงโทษ
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    <div className="text-xs font-mono text-slate-300 flex justify-between pt-2 border-t border-slate-800">
                      <span>เหรียญคงเหลือ:</span>
                      <span className="text-amber-300 font-bold">
                        {team.coins.toLocaleString()} 🪙
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
          </>
        )}
      </main>

      {/* ============================================================
          3. PERSISTENT REALTIME LEADERBOARD & ECONOMY FOOTER
             (Hidden on LOBBY, WORLD_MAP, Game 1, Game 4.1, and Game 2.2 Centerpieces)
      ============================================================ */}
      {!hideBottomLeaderboard && (
      <footer className="relative z-20 bg-[#352D45]/95 border-t-[3px] border-[#D8C6B5]/50 px-6 py-3 backdrop-blur-md">
        <div className="max-w-[1800px] mx-auto flex flex-col xl:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="p-2 rounded-xl bg-[#E5B86C]/20 border border-[#E5B86C]/60 text-[#E5B86C]">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <div className="font-manor-display text-xs uppercase tracking-wider text-[#E5B86C] font-bold">
                {round.gameStage === 'POLL_MINE'
                  ? 'HOLY COINS & FIREBALLS • อันดับความมั่งคั่ง & ลูกไฟประจำทีม'
                  : 'HOLY COINS LEADERBOARD • อันดับเหรียญศักดิ์สิทธิ์สะสม'}
              </div>
              {latestTx ? (
                <div className="text-xs text-slate-200 truncate max-w-xs">
                  ล่าสุด: {latestTx.reason}{' '}
                  {latestTx.delta !== 0 && (
                    <span
                      className={
                        latestTx.delta > 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'
                      }
                    >
                      ({latestTx.delta > 0 ? `+${latestTx.delta}` : latestTx.delta} ฿)
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-300">
                  {round.gameStage === 'POLL_MINE'
                    ? 'เริ่มต้นทีมละ 1,000 เหรียญศักดิ์สิทธิ์ • ลูกไฟ 🔥 3 ดวง'
                    : 'เฉพาะเหรียญศักดิ์สิทธิ์ (฿) เท่านั้นที่คงอยู่ข้ามเกมสู่รอบตัดสิน'}
                </div>
              )}
            </div>
          </div>

          {/* Sorted Shared-Rank Leaderboard Pills */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full">
            {rankedTeams.map(({ team, rank, rankLabel, isNiceLeader, isNaughty }) => {
              return (
                <div
                  key={team.id}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border transition-all ${
                    isNiceLeader
                      ? 'bg-gradient-to-r from-amber-950/80 to-slate-900 border-amber-400 shadow-[0_0_15px_rgba(234,179,8,0.25)]'
                      : isNaughty
                      ? 'bg-gradient-to-r from-red-950/80 to-slate-900 border-red-600/80'
                      : 'bg-slate-900/90 border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 min-w-[1.75rem] h-7 rounded-lg font-mono font-black text-xs flex items-center justify-center shrink-0 whitespace-nowrap ${
                        rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : isNaughty
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {rankLabel}
                    </span>
                    <TeamSouthParkAvatar slotNumber={team.number} className="w-9 h-9 shrink-0" />
                    <div className="truncate">
                      <div className="font-extrabold text-sm text-white truncate">{team.name}</div>
                      <div className="flex items-center gap-1.5">
                        {isNiceLeader && (
                          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap">
                            🌟 Nice List
                          </span>
                        )}
                        {isNaughty && (
                          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-red-600/30 text-red-200 border border-red-500/50 whitespace-nowrap">
                            👹 Naughty List
                          </span>
                        )}
                        {round.gameStage === 'POLL_MINE' && (
                          <span className="text-xs whitespace-nowrap" title="ลูกไฟประจำทีม">
                            {'🔥'.repeat(team.shields) || '💨ไฟดับ'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0 ml-2">
                    <div className="text-lg md:text-xl font-black text-amber-300">
                      {team.coins.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-amber-400 uppercase font-bold">
                      Holy Coins
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </footer>
      )}

      {/* ============================================================
          4A. SIMPLIFIED FINAL LEADERBOARD (END OF GAME 4 / FINALE)
              Displays ONLY the final ranking order (1st, 2nd, 3rd, 4th)
              with shared competition ranks and team names/avatars.
      ============================================================ */}
      {/* ============================================================
          4A. GRAND CHAMPION FINALE — SEQUENTIAL #4 -> #3 -> #2 GTA WASTED -> #1 CROWNING
      ============================================================ */}
      {round.gameStage === 'FINALE' &&
        (() => {
          const finaleRanked = computeFinaleSharedRanking(state);
          const revealStep = Math.max(0, Math.min(4, round.finaleRevealStep ?? 0));
          // Order of elimination: index 3 (#4) at step>=1, index 2 (#3) at step>=2, index 1 (#2) at step>=3, index 0 (#1) crowned at step>=4
          const isEliminatedAtStep = (rankIdx: number) => {
            if (rankIdx === 3) return revealStep >= 1;
            if (rankIdx === 2) return revealStep >= 2;
            if (rankIdx === 1) return revealStep >= 3;
            return false;
          };
          const champion = finaleRanked[0];
          const champSlot = champion ? ((Math.max(1, champion.team.number) - 1) % 4) + 1 : 1;
          const champStep = champion
            ? round.lastMan?.teamStates?.[champion.team.id]?.step ?? null
            : null;
          const champMembers = champion?.team.members?.map((m) => m.name).filter(Boolean) || [];

          return (
            <div
              className="fixed inset-0 z-40 w-screen h-screen max-w-[1920px] max-h-[1080px] mx-auto overflow-hidden flex flex-col justify-between px-8 py-5 bg-[#120D0D] text-[#FFF6EA] select-none"
              style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
            >
              <style>{`
                @keyframes g4-wasted-slam {
                  0% { opacity: 0; transform: scale(1.65) rotate(-14deg); }
                  70% { opacity: 1; transform: scale(0.95) rotate(-10deg); }
                  100% { opacity: 1; transform: scale(1) rotate(-10deg); }
                }
                .g4-wasted-slam {
                  animation: g4-wasted-slam 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }
                @keyframes g4-crown-descend {
                  0% { opacity: 0; transform: translateY(-60px) scale(1.4); }
                  100% { opacity: 1; transform: translateY(0px) scale(1); }
                }
                .g4-crown-descend {
                  animation: g4-crown-descend 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }
              `}</style>

              <img
                src={MANOR_ASSETS.backgrounds.game4Stairs}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-all duration-700"
                style={{
                  background:
                    revealStep >= 4
                      ? 'radial-gradient(ellipse 70% 60% at 50% 38%, rgba(246,199,106,0.34) 0%, rgba(16,185,129,0.16) 38%, rgba(12,8,12,0.92) 72%, rgba(8,5,8,0.98) 100%)'
                      : 'radial-gradient(ellipse 65% 55% at 50% 34%, rgba(246,199,106,0.18) 0%, rgba(18,13,13,0.9) 65%, rgba(8,5,8,0.98) 100%)',
                }}
              />

              {/* Top Banner */}
              <header
                className="relative z-10 text-center shrink-0 space-y-1"
                style={{ textShadow: '0 4px 16px rgba(0,0,0,0.95)' }}
              >
                <div className="text-xs md:text-base font-black text-[#F6C76A] tracking-[0.25em] uppercase">
                  THE KRAMPUS EVE · GRAND FINALE CEREMONY
                </div>
                <h2
                  className="text-3xl md:text-5xl font-black text-[#FFF6EA]"
                  style={{ fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif" }}
                >
                  {revealStep >= 4
                    ? '👑 ผู้พิชิตบัลลังก์คริสต์มาส!'
                    : revealStep === 3
                    ? 'เหลือผู้รอดชีวิตทีมสุดท้าย...'
                    : 'คำพิพากษาจัดอันดับคืนคริสต์มาสอีฟ'}
                </h2>
              </header>

              {/* STEP 4: EPIC #1 GRAND CHAMPION HERO STAGE */}
              {revealStep >= 4 && champion ? (
                <section className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="relative flex flex-col items-center">
                    <span className="g4-crown-descend text-5xl md:text-6xl -mb-2 drop-shadow-[0_0_26px_rgba(246,199,106,0.98)]">
                      👑
                    </span>
                    <img
                      src={`/art/char-${champSlot}.png`}
                      alt={champion.team.name}
                      className="h-44 md:h-52 xl:h-60 w-auto object-contain drop-shadow-[0_0_48px_rgba(246,199,106,0.92)]"
                    />
                  </div>
                  <div className="px-6 py-1 rounded-full bg-gradient-to-r from-[#F6C76A] via-amber-300 to-emerald-300 text-[#120D0D] font-black text-sm md:text-lg tracking-widest uppercase shadow-xl">
                    🏆 GRAND CHAMPION · อันดับ 1
                  </div>
                  <div
                    className="text-3xl md:text-5xl xl:text-6xl font-black text-[#FFF6EA] whitespace-normal max-w-5xl leading-tight"
                    style={{ textShadow: '0 4px 20px rgba(0,0,0,0.98)' }}
                  >
                    {champion.team.icon} {champion.team.name}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 text-base md:text-xl font-black text-[#F6C76A]">
                    <span>
                      {champStep !== null && champStep >= 25
                        ? '🪜 พิชิตบันไดขั้นที่ 25'
                        : '🛡️ ผู้รอดชีวิตอันดับสูงสุด'}
                    </span>
                    <span className="text-emerald-300">
                      · 💰 {champion.team.coins.toLocaleString()} ฿
                    </span>
                  </div>
                  {(champion.team.subGm?.name || champMembers.length > 0) && (
                    <div className="max-w-4xl flex flex-wrap items-center justify-center gap-2 pt-1">
                      {champion.team.subGm?.name && (
                        <span className="px-3.5 py-0.5 rounded-full bg-amber-500/25 border border-[#F6C76A] text-xs md:text-sm font-black text-[#F6C76A]">
                          🛡️ หัวหน้าทีม: {champion.team.subGm.name}
                        </span>
                      )}
                      {champMembers.map((name, i) => (
                        <span
                          key={i}
                          className="px-3 py-0.5 rounded-full bg-black/55 border border-[#F6C76A]/45 text-xs md:text-sm font-bold text-[#F3E8D2]"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                /* STEPS 0..3: 4-TEAM SEQUENTIAL ELIMINATION LINEUP (#4 -> #3 -> #2 WASTED) */
                <section className="relative z-10 flex-1 min-h-0 grid grid-cols-4 gap-5 max-w-7xl w-full mx-auto items-center">
                  {finaleRanked.map(({ team, rank }, idx) => {
                    const slot = ((Math.max(1, team.number) - 1) % 4) + 1;
                    const wasted = isEliminatedAtStep(idx);
                    const isSpotlight =
                      (revealStep === 1 && idx === 3) ||
                      (revealStep === 2 && idx === 2) ||
                      (revealStep === 3 && idx === 1);
                    return (
                      <div
                        key={team.id}
                        className={`relative rounded-3xl border-2 p-5 flex flex-col items-center text-center gap-2 transition-all duration-700 ${
                          wasted
                            ? 'bg-black/65 border-rose-800/60 grayscale contrast-125 opacity-60 scale-95'
                            : isSpotlight
                            ? 'bg-rose-950/60 border-rose-400 scale-105 shadow-[0_0_40px_rgba(244,63,94,0.6)]'
                            : 'bg-[#1A1018]/80 border-[#C89D54]/60 shadow-[0_0_30px_rgba(246,199,106,0.2)]'
                        }`}
                      >
                        <div className="relative flex items-center justify-center w-full py-2">
                          <img
                            src={`/art/char-${slot}.png`}
                            alt={team.name}
                            className={`h-36 md:h-44 w-auto object-contain transition-all duration-700 ${
                              wasted ? 'brightness-75' : 'mn-bob'
                            }`}
                          />
                          {wasted && (
                            <div className="g4-wasted-slam pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 bg-black/85 border-y-2 border-rose-600 py-1.5 flex items-center justify-center shadow-2xl">
                              <span
                                className="font-black text-3xl md:text-4xl tracking-[0.2em] text-[#DC2626] uppercase"
                                style={{
                                  WebkitTextStroke: '1.5px #000',
                                  textShadow: '0 4px 12px rgba(0,0,0,0.98)',
                                }}
                              >
                                WASTED
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="text-sm md:text-base font-black text-[#F6C76A]">
                          {wasted ? `อันดับ ${rank}` : '❓ รอประกาศผล'}
                        </div>
                        <div className="text-lg md:text-2xl font-black text-[#FFF6EA] leading-snug">
                          {team.icon} {team.name}
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Bottom WASTED Strip on Step 4 (Ranks #2, #3, #4) */}
              {revealStep >= 4 && (
                <section className="relative z-10 shrink-0 grid grid-cols-3 gap-6 max-w-5xl w-full mx-auto items-end pt-2">
                  {finaleRanked.slice(1, 4).map(({ team, rank }) => {
                    const slot = ((Math.max(1, team.number) - 1) % 4) + 1;
                    return (
                      <div key={team.id} className="relative flex flex-col items-center text-center gap-1 opacity-70">
                        <div className="relative flex items-center justify-center w-full">
                          <img
                            src={`/art/char-${slot}.png`}
                            alt={team.name}
                            className="h-24 md:h-28 w-auto object-contain grayscale contrast-125 brightness-[0.65]"
                          />
                          <div className="g4-wasted-slam pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 bg-black/80 py-0.5 flex items-center justify-center">
                            <span
                              className="font-black text-2xl md:text-3xl tracking-[0.18em] text-[#DC2626] uppercase"
                              style={{ WebkitTextStroke: '1px #000' }}
                            >
                              WASTED
                            </span>
                          </div>
                        </div>
                        <div className="text-xs font-black text-slate-400">อันดับ {rank}</div>
                        <div className="text-sm md:text-base font-black text-[#E6D8C6] truncate max-w-full">
                          {team.icon} {team.name}
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}
            </div>
          );
        })()}

      {/* ============================================================
          4B. CUMULATIVE SCOREBOARD POPUP / MODAL (BETWEEN MAIN GAMES)
              Triggered automatically when Game 1, 2, or 3 returns to Lobby.
      ============================================================ */}
      {showLeaderboardOverlay && round.gameStage !== 'FINALE' && (
        <div className="fixed inset-0 z-40 bg-black/92 backdrop-blur-xl flex flex-col items-center justify-center p-6 overflow-y-auto">
          <div className="max-w-5xl w-full rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-4 border-amber-400 shadow-[0_0_80px_rgba(234,179,8,0.35)] p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5 mb-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-extrabold uppercase tracking-widest mb-2">
                  <Crown className="w-4 h-4" /> CUMULATIVE SCOREBOARD • คะแนนสะสมรวม
                </div>
                <h2 className="text-3xl md:text-5xl font-black text-white">
                  {state.isEndOfGameLeaderboard
                    ? `สรุปอันดับเหรียญสะสมหลังจบเกม (${(state.clearedStages || []).length}/4 ด่าน)`
                    : 'ตารางคะแนนเหรียญสะสมปัจจุบัน'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeLeaderboardAndReturnToMap}
                className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base md:text-lg border-2 border-white shadow-lg cursor-pointer transition active:scale-95"
              >
                {state.isEndOfGameLeaderboard
                  ? '🏛️ ไปยังโถงบันได / แผนที่คฤหาสน์'
                  : '↩️ ปิดตารางคะแนน'}
              </button>
            </div>

            <div className="space-y-4">
              {rankedTeams.map(({ team, rank, rankLabel, isNiceLeader, isNaughty }) => {
                const isFirst = rank === 1;

                return (
                  <div
                    key={team.id}
                    className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl border-2 transition-all ${
                      isFirst
                        ? 'bg-gradient-to-r from-amber-950/90 via-emerald-950/70 to-slate-900 border-amber-400 shadow-[0_0_35px_rgba(234,179,8,0.35)] scale-[1.01]'
                        : isNaughty
                        ? 'bg-gradient-to-r from-red-950/80 to-slate-900 border-red-600/80'
                        : 'bg-slate-900/90 border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-5">
                      <div
                        className={`px-3 min-w-[3.5rem] h-14 rounded-2xl font-mono font-black text-xl flex items-center justify-center border-2 whitespace-nowrap ${
                          isFirst
                            ? 'bg-amber-400 text-slate-950 border-white'
                            : isNaughty
                            ? 'bg-red-600 text-white border-red-300'
                            : 'bg-slate-800 text-slate-200 border-slate-600'
                        }`}
                      >
                        {rankLabel}
                      </div>
                      <TeamSouthParkAvatar slotNumber={team.number} className="w-14 h-14 shrink-0" />
                      <span className="text-4xl">{team.icon}</span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-2xl md:text-3xl font-black text-white">
                            {team.name}
                          </span>
                          {isNiceLeader && (
                            <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              🌟 Nice List
                            </span>
                          )}
                          {isNaughty && (
                            <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded-lg bg-red-600/30 text-red-200 border border-red-500/50">
                              👹 Naughty List
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-slate-300 mt-1">
                          Team {team.number} • เหรียญศักดิ์สิทธิ์สะสมข้ามด่าน
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <div className="text-4xl md:text-5xl font-black text-amber-300">
                        {team.coins.toLocaleString()} <span className="text-2xl">฿</span>
                      </div>
                      <div className="text-xs text-amber-400/80 uppercase tracking-wider">
                        TOTAL HOLY COINS
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Dramatic Saboteur / Prankster Pop-Up ("ทีมที่แกล้งเด้งใหญ่ๆ") */}
      <SaboteurPopUpOverlay state={state} />

      {/* Tiny unobtrusive safety watermark when running Demo Rehearsal Mode */}
      {state.gameMode === 'demo' && (
        <div
          className="fixed bottom-2 right-3 z-40 pointer-events-none select-none px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono font-black tracking-widest text-amber-300/75"
          aria-label="Demo Mode Watermark"
        >
          DEMO
        </div>
      )}
      {/* Global Non-Destructive Intermission Screen */}
      {round.isIntermission && (
        <div
          className="fixed inset-0 z-50 w-full h-screen overflow-hidden select-none bg-[#120D0D] text-[#FFF6EA] flex flex-col justify-between px-[5vw] py-[5vh]"
          style={{ fontFamily: "'IBM Plex Sans Thai Looped', sans-serif" }}
        >
          <img
            src={MANOR_ASSETS.backgrounds.lobby}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-40 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 80% 70% at 50% 45%, rgba(28,14,20,0.55) 0%, rgba(12,8,10,0.92) 80%, #090608 100%)',
            }}
          />
          <div className="relative z-10 flex items-start justify-between gap-6">
            <div style={{ textShadow: '0 4px 18px rgba(0,0,0,0.95)' }}>
              <div className="text-lg md:text-2xl font-extrabold text-[#C89D54]">
                ☕ คืนคริสต์มาสอีฟ
              </div>
              <h1
                className="mt-2 font-black text-[#FFF6EA]"
                style={{
                  fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
                  fontSize: 'clamp(2.8rem, 5.2vw, 6rem)',
                }}
              >
                ข้าขอพักแป๊บ~
              </h1>
              <p className="mt-2 text-xl md:text-2xl font-bold text-[#F3E8D2]/90">
                เงินของพวกเจ้ายังอยู่ครบ ข้าไม่แตะหรอก... มั้งนะ
              </p>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="text-base md:text-xl font-black text-[#F6C76A] -rotate-2">
                &ldquo;ไปเข้าห้องน้ำซะ เดี๋ยวกลับมาวิ่งหนีข้าต่อ~&rdquo;
              </div>
              <img
                src={KRAMPUS_SPRITES.lantern}
                alt="Krampus"
                className="h-28 md:h-36 w-auto object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.9)]"
              />
            </div>
          </div>

          <div className="relative z-10 flex items-end justify-around gap-6 pb-4">
            {TEAM_ORDER.map((tid) => {
              const t = teams[tid];
              const slot = ((Math.max(1, t?.number ?? 1) - 1) % 4) + 1;
              return (
                <div key={tid} className="flex flex-col items-center gap-2">
                  <img
                    src={`/art/char-${slot}.png`}
                    alt={getDisplayTeamLabel(t)}
                    className="h-32 md:h-44 w-auto object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.9)]"
                  />
                  <span className="font-black text-lg md:text-2xl text-[#F6C76A]">
                    {getDisplayTeamLabel(t)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Game 1 Dramatic 3.4s Zoom-In Door Reveal Overlay (1.1, 1.2, 1.3) */}
      {round.gameStage === 'POLL_MINE' && (
        <PollMineDoorRevealOverlay round={round} teams={teams} />
      )}

      {/* Global Urgent Pulsing Red Countdown Border (<= 10s, <= 8s for 21-30s, <= 5s for <= 20s) */}
      {showUrgentRedBorder && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 border-[6px] border-rose-600/95 animate-pulse"
          style={{ boxShadow: 'inset 0 0 68px 16px rgba(225, 29, 72, 0.78)' }}
        />
      )}
    </div>
    </div>
  );
};
