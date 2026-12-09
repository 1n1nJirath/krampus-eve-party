import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { normalizeTeamMembers } from '../logic/rosterLogic';
import { STORY_SLIDES } from '../data/storySlides';
import { CountdownTimer } from '../components/CountdownTimer';
import {
  SnowPineForestFrame,
  StageCardIllustration,
  TeamSouthParkAvatar,
} from '../components/SouthParkArt';
import { PhaseBriefingModal, getPhaseBriefingKey } from '../components/PhaseBriefingModal';
import { SafeActionButton } from '../components/SafeActionButton';
import { MansionDoorDisplayCard } from '../components/MansionDoorCard';
import { ChronoWheel12 } from '../components/ChronoWheel12';
import { ChronoBrutalEventSlotMachine } from '../components/ChronoBrutalEventSlotMachine';
import { Game2CinemaDisplay } from '../components/Game2CinemaDisplay';
import { Game22EventExplainStage } from '../components/Game22EventExplainStage';
import { Game13AmphitheaterDisplay } from '../components/Game13AmphitheaterDisplay';
import { Game23ChairsDisplay } from '../components/Game23ChairsDisplay';
import { ChronoTacticalRevealBoard } from '../components/ChronoTacticalRevealBoard';
import { Dice3DCube } from '../components/Dice3DCube';
import { DarevoteTrollWheel } from '../components/DarevoteTrollWheel';
import { PoisonedWineTable } from '../components/PoisonedWineTable';
import { AmidakujiBoard } from '../components/AmidakujiBoard';
import { GAME4_ASSETS } from '../config/game4Assets';
import {
  calculateOfflineChronoScores,
  CHRONO_WHEEL_WEDGES,
  getChronoBrutalEventMeta,
  getDeterministicLockedParity,
} from '../logic/chronoLogic';
import { GAME3_SHUFFLE_DURATION } from '../logic/toyFactoryLogic';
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

  // Game 1 Two-Stage Door Reveal (Issue #5): Stage 1 ZOOMING (~1.5s while door stays closed) -> Stage 2 OPENING
  const [doorRevealStage, setDoorRevealStage] = useState<'IDLE' | 'ZOOMING' | 'OPENING'>('IDLE');
  useEffect(() => {
    if (!round.doorZoomPaused || !round.lastOpenedDoorKey) {
      setDoorRevealStage('IDLE');
      return;
    }
    setDoorRevealStage('ZOOMING');
    soundFX.playCountdownTick(3);
    const timer = setTimeout(() => {
      setDoorRevealStage('OPENING');
      soundFX.playReveal();
    }, 1500);
    return () => clearTimeout(timer);
  }, [round.doorZoomPaused, round.lastOpenedDoorKey]);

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
  const isSpecialGame22View =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase === 'SPIN_WHEEL' ||
      round.chronoPhase === 'GAME2_2_EVENT' ||
      round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' ||
      round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ||
      round.chronoPhase === 'TRAP_PLACEMENT');
  const isSpecialGame3View =
    round.gameStage === 'QUIXORT' &&
    Boolean(round.toyFactory) &&
    !(round.status === 'IDLE' && round.toyFactory!.phase === 'TOPIC_SELECT');
  const isSpecialGame4View =
    round.gameStage === 'TRIVIA_MURDER' &&
    Boolean(round.lastMan) &&
    !(round.lastMan!.phase === 'PART1_TRIVIA' && round.status === 'IDLE');
  const isStandbyPrep =
    round.gameStage !== 'LOBBY' &&
    round.gameStage !== 'WORLD_MAP' &&
    round.gameStage !== 'FINALE' &&
    round.status === 'IDLE' &&
    !round.questionPreviewOpen &&
    !isSpecialGame22View &&
    !isSpecialGame3View &&
    !isSpecialGame4View;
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

  // Trigger confetti on Finale or Leaderboard ceremony
  useEffect(() => {
    if (showLeaderboardOverlay || round.gameStage === 'FINALE') {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#eab308', '#facc15', '#dc2626', '#15803d'],
      });
    }
  }, [showLeaderboardOverlay, round.gameStage]);

  // Game 3 ("THE TOY FACTORY CHAOS") live timer, final-10s Prep suspense audio & Shuffle siren
  const [toyNowMs, setToyNowMs] = useState<number>(() => Date.now());
  const lastPrepSuspenseSecRef = useRef<number>(-1);
  const isToyFactoryDisplay = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  useEffect(() => {
    if (!isToyFactoryDisplay) return;
    setToyNowMs(Date.now());
    const id = setInterval(() => setToyNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, [isToyFactoryDisplay]);

  const toyPrepSec =
    isToyFactoryDisplay && round.toyFactory?.prepEndsAt
      ? Math.max(0, Math.ceil((round.toyFactory.prepEndsAt - toyNowMs) / 1000))
      : 0;
  const toyBufferSec =
    isToyFactoryDisplay && round.toyFactory?.bufferEndsAt
      ? Math.max(0, Math.ceil((round.toyFactory.bufferEndsAt - toyNowMs) / 1000))
      : 0;

  useEffect(() => {
    if (round.gameStage !== 'QUIXORT' || round.toyFactory?.phase !== 'PREP_10S') {
      lastPrepSuspenseSecRef.current = -1;
      return;
    }
    if (toyPrepSec > 0 && toyPrepSec <= 10 && toyPrepSec !== lastPrepSuspenseSecRef.current) {
      lastPrepSuspenseSecRef.current = toyPrepSec;
      soundFX.playPrepSuspensePulse(toyPrepSec);
    }
  }, [round.gameStage, round.toyFactory?.phase, toyPrepSec]);

  useEffect(() => {
    if (round.gameStage !== 'QUIXORT' || round.toyFactory?.phase !== 'SHUFFLE_BUFFER_10S') {
      return;
    }
    soundFX.playShuffleSiren();
  }, [round.gameStage, round.toyFactory?.phase, round.toyFactory?.bufferEndsAt]);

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
      : round.gameStage === 'QUIXORT' && round.toyFactory?.phase === 'SHUFFLE_BUFFER_10S'
      ? toyBufferSec
      : 0;
  const showFloatingTimer =
    round.gameStage !== 'LOBBY' &&
    round.gameStage !== 'WORLD_MAP' &&
    round.gameStage !== 'FINALE' &&
    !isGame22SpinWheel &&
    !isGame22Event &&
    !isGame22TacticalReveal &&
    !isGame2CinemaAuditorium &&
    !isGame13Amphitheater &&
    !isGame23ChairsAuditorium &&
    !isStandbyPrep;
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

      {/* Krampus Character Integration (Prominent Floating on Lobby/Standby, Non-Intrusive Corner on Active Screens) */}
      {!krampusArtFailed &&
        round.gameStage !== 'WORLD_MAP' &&
        !isGame2CinemaAuditorium &&
        !isGame13Amphitheater &&
        !isGame23ChairsAuditorium && (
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
            src="/assets/art/krampus-host.webp"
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
                src="/assets/art/krampus-angry.webp"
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
          1. FLOATING MINIMALIST TOP-RIGHT CONTROLS (Global UI Declutter — Zero Bulky Top Header)
      ============================================================ */}
      <div
        className={
          isGame2CinemaAuditorium || isGame13Amphitheater || isGame23ChairsAuditorium
            ? 'fixed top-2 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity'
            : 'fixed top-3 right-4 z-30 flex items-center gap-2'
        }
      >
        {showFloatingTimer && <CountdownTimer size="sm" showFullScreenWarning={true} />}

        {activePhaseKey &&
          round.gameStage !== 'LOBBY' &&
          round.gameStage !== 'WORLD_MAP' &&
          !isGame22SpinWheel && (
            <button
              type="button"
              onClick={() => setForceBriefing(true)}
              className="px-2.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-black shadow-[3px_3px_0px_#000] font-black text-xs flex items-center gap-1 transition cursor-pointer"
              title="เปิดหน้าอธิบายกติกาและตัวอย่าง Demo ของเฟสนี้"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden md:inline">กติกา</span>
            </button>
          )}

        <select
          aria-label="Display Zoom"
          value={activeZoom}
          onChange={(e) =>
            setDisplayZoom(e.target.value as 'auto' | '1x' | '1.25x' | '1.5x' | '2x')
          }
          className="px-2 py-2 rounded-xl bg-[#120D0D] text-[#F3E8D2] border-2 border-[#C89D54] shadow-[3px_3px_0px_#000] font-mono font-black text-xs cursor-pointer"
          title="ปรับขนาดการซูมหน้าจอ (สำหรับจอ 4K / Projector)"
        >
          <option value="auto">Zoom: Auto</option>
          <option value="1x">1.0x</option>
          <option value="1.25x">1.25x</option>
          <option value="1.5x">1.5x</option>
          <option value="2x">2.0x</option>
        </select>

        <button
          type="button"
          onClick={toggleLocalDisplayMode}
          className={`px-2.5 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000] transition flex items-center gap-1 text-xs font-black cursor-pointer ${
            effectiveDisplayMode === 'tv'
              ? 'bg-sky-500 text-slate-950'
              : 'bg-slate-950 text-amber-300'
          }`}
          title="สลับโหมดแสดงผลหน้าจอนี้ (TV vs Projector)"
        >
          {effectiveDisplayMode === 'tv' ? (
            <>
              <Monitor className="w-4 h-4" />
              <span>TV</span>
            </>
          ) : (
            <>
              <Projector className="w-4 h-4" />
              <span>Projector</span>
            </>
          )}
        </button>

        {/* BGM Music Control Button + Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowBgmMenu((v) => !v)}
            className={`px-2.5 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000] transition flex items-center gap-1 text-xs font-black cursor-pointer ${
              bgmInfo.isPlaying ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400'
            }`}
            title="ระบบเพลงพื้นหลัง BGM (เฉพาะหน้าจอ /display)"
          >
            <Music className="w-4 h-4" />
            <span>{bgmInfo.isPlaying ? 'BGM' : 'BGM OFF'}</span>
          </button>

          {showBgmMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-slate-950 border-2 border-amber-400 p-4 shadow-2xl z-50 space-y-3 text-slate-100">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Music className="w-4 h-4" />
                  <span>เพลงพื้นหลังจอหลัก (Main BGM)</span>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                    bgmInfo.isUsingFallback
                      ? 'bg-purple-950 text-purple-300 border border-purple-600'
                      : 'bg-emerald-950 text-emerald-300 border border-emerald-600'
                  }`}
                >
                  {bgmInfo.isUsingFallback ? 'Music Box' : 'MP3 Audio'}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>ระดับเสียง BGM</span>
                  <span className="font-mono text-amber-300">
                    {Math.round(bgmInfo.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={bgmInfo.volume}
                  onChange={(e) => bgmEngine.setVolume(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    bgmEngine.setMuted(false);
                    bgmEngine.playTrack('LOUNGE');
                  }}
                  className={`py-2 rounded-xl border font-black cursor-pointer ${
                    bgmInfo.isPlaying
                      ? 'bg-emerald-500 text-slate-950 border-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  ▶️ เปิดเพลง BGM
                </button>

                <button
                  type="button"
                  onClick={() => bgmEngine.setMuted(true)}
                  className={`py-2 rounded-xl border font-black cursor-pointer ${
                    !bgmInfo.isPlaying
                      ? 'bg-red-600 text-white border-white'
                      : 'bg-red-950 hover:bg-red-900 text-red-200 border-red-600/60'
                  }`}
                >
                  🔇 ปิดเพลง BGM
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setLocalSfxMuted((m) => !m)}
          className={`px-2.5 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000] transition flex items-center gap-1 text-xs font-black cursor-pointer ${
            effectiveSound ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-red-400'
          }`}
          title={effectiveSound ? 'ปิดเสียงเอฟเฟกต์ (SFX)' : 'เปิดเสียงเอฟเฟกต์ (SFX)'}
        >
          {effectiveSound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span>{effectiveSound ? 'SFX' : 'MUTE'}</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-200 border-2 border-black shadow-[3px_3px_0px_#000] transition cursor-pointer"
          title="เต็มจอ (Fullscreen)"
        >
          <Maximize2 className="w-5 h-5 text-amber-400" />
        </button>
      </div>

      {/* ============================================================
          2. MAIN STAGE CONTENT
      ============================================================ */}
      <main
        className={
          round.gameStage === 'LOBBY' ||
          round.gameStage === 'WORLD_MAP' ||
          isGame2CinemaAuditorium ||
          isGame13Amphitheater ||
          isGame23ChairsAuditorium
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
          <div className="relative flex-1 flex flex-col justify-between p-6 md:p-8 rounded-3xl overflow-hidden">
            {/* Design Draft 1: Full-Bleed Manor Gate Backdrop */}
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
                  'linear-gradient(180deg, rgba(22,13,24,0.82) 0%, rgba(43,34,56,0.58) 50%, rgba(22,13,24,0.86) 100%)',
              }}
            />

            {/* Compact High-Readability Title */}
            <div className="relative z-10 text-center pt-0.5 pb-1">
              <div className="inline-block px-5 py-1 rounded-full bg-[#3B2430]/95 border-2 border-[#F6C76A] text-[#F6C76A] font-manor-display text-sm md:text-base font-bold tracking-wide mb-1 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
                ค่ายสอนเขตฯสะเมิง x โรงเรียนบ้านกอสะเลียม
              </div>
              <h1
                className="font-manor-display text-4xl md:text-5xl font-bold text-[#FFF6EA] tracking-wide leading-none"
                style={{
                  textShadow: '0 4px 0 rgba(22,13,24,0.9), 0 10px 28px rgba(0,0,0,0.85)',
                }}
              >
                THE KRAMPUS EVE • ลงทะเบียน 4 กลุ่ม
              </h1>
            </div>

            {/* 4-Column Tall Vertical Registration Cards (Enlarged Typography for Room Readability) */}
            <div className="relative z-10 grid grid-cols-4 gap-3.5 max-w-[98rem] w-full mx-auto flex-1 min-h-0 py-1.5">
              {TEAM_ORDER.map((tid) => {
                const team = teams[tid];
                const isRegistered = Boolean(team.isRegistered);
                const members = normalizeTeamMembers(team, state.defaultRosters?.[tid]);
                const rowSizeClass =
                  members.length <= 8
                    ? 'py-1.5 text-base md:text-lg'
                    : members.length <= 12
                    ? 'py-1 text-sm md:text-base'
                    : 'py-0.5 text-xs md:text-sm';
                const teamAccentBar =
                  team.number === 1
                    ? '#ef4444'
                    : team.number === 2
                    ? '#10b981'
                    : team.number === 3
                    ? '#eab308'
                    : '#38bdf8';

                return (
                  <div
                    key={tid}
                    className={`h-full min-h-0 rounded-3xl overflow-hidden flex flex-col transition-all backdrop-blur-md ${
                      isRegistered
                        ? 'bg-[#3B2430]/95 ring-2 ring-[#F6C76A] shadow-[0_12px_32px_rgba(12,6,18,0.65)]'
                        : 'bg-[#2B2238]/90 ring-2 ring-[#4A3D5E] shadow-[0_10px_24px_rgba(12,6,18,0.5)]'
                    }`}
                  >
                    {/* Card Header with Design Draft 1 Vertical Accent Bar */}
                    <div className="shrink-0 px-4 py-2.5 border-b border-[#4A3D5E]/80 flex items-center justify-between gap-2 bg-[#2B2238]/75">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-8 rounded-full shrink-0"
                          style={{ background: teamAccentBar }}
                        />
                        <span className="font-manor-display text-xl md:text-2xl font-bold text-[#FFF6EA] truncate">
                          Team {team.number} {team.icon}
                        </span>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs md:text-sm font-extrabold shrink-0 ${
                          isRegistered
                            ? 'bg-emerald-500/25 text-[#6EE7B7] ring-1 ring-[#6EE7B7]/60'
                            : 'bg-[#3B2430] text-[#CDBFB0] ring-1 ring-[#4A3D5E]'
                        }`}
                      >
                        {isRegistered ? 'ลงทะเบียนแล้ว' : 'รอลงทะเบียน'}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div className="px-3.5 py-2.5 flex-1 min-h-0 flex flex-col gap-2 text-[#FFF6EA]">
                      <div className="shrink-0 flex items-center gap-3">
                        <TeamSouthParkAvatar
                          slotNumber={team.number}
                          className={`w-12 h-12 shrink-0 ${!isRegistered ? 'opacity-75 grayscale-[30%]' : ''}`}
                        />
                        <div className="min-w-0">
                          <div className="font-manor-display text-lg md:text-xl font-bold leading-tight truncate text-[#FFF6EA]">
                            {team.name}
                          </div>
                          <div className="text-xs md:text-sm font-bold text-[#F6C76A]">
                            {isRegistered ? '✅ Sub-GM ยืนยันแล้ว' : '⏳ รอ Sub-GM ยืนยัน'}
                          </div>
                        </div>
                      </div>

                      {/* Strict 1-Member-Per-Row Vertical List (Enlarged Name | Dept | Year) */}
                      <div className="rounded-2xl bg-[#2B2238]/85 ring-1 ring-[#4A3D5E] p-2.5 flex-1 min-h-0 flex flex-col">
                        <div className="shrink-0 flex items-center justify-between text-xs md:text-sm font-black text-[#CDBFB0] px-1.5 pb-1 border-b border-[#4A3D5E]/60 mb-1.5">
                          <span>👥 สมาชิก ({members.length} คน)</span>
                          <span className="text-xs font-bold text-[#F6C76A]">ชื่อ | ภาควิชา | ปี</span>
                        </div>
                        <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-y-auto pr-0.5">
                          {members.map((member, mIdx) => (
                            <div
                              key={member.id || mIdx}
                              className={`w-full rounded-xl bg-[#3B2430]/95 ring-1 ring-[#4A3D5E]/80 px-2.5 flex items-center justify-between gap-2 shrink-0 ${rowSizeClass}`}
                            >
                              <span className="font-black text-[#FFF6EA] truncate min-w-0 flex-1">
                                {mIdx + 1}. {member.name}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {member.dept && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#2B2238] text-[#F3E8D2] text-xs md:text-sm font-bold truncate max-w-[96px]">
                                    {member.dept}
                                  </span>
                                )}
                                {member.year && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F6C76A]/25 text-[#F6C76A] ring-1 ring-[#F6C76A]/50 text-xs md:text-sm font-mono font-black whitespace-nowrap">
                                    {member.year.startsWith('ปี') ? member.year : `ปี ${member.year}`}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Paper Note */}
            <div className="relative z-10 pb-1 text-center">
              <span className="inline-block px-5 py-2 rounded-2xl bg-[#3B2430]/92 ring-2 ring-[#4A3D5E] text-xs md:text-sm font-bold text-[#E6D8C6] shadow-lg">
                สแกน QR เข้าหน้า /play เพื่อตรวจสอบรายชื่อสมาชิกและกดยืนยันทีม • หลังเริ่มเกม 1 ชื่อทีมและสมาชิกจะถูกล็อก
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
                        src="/assets/art/krampus-host.webp"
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
            STAGE 0.2: MANSION WORLD MAP VIEW (The Christmas Manor UI Kit)
        ========================================================== */}
        {round.gameStage === 'WORLD_MAP' && (() => {
          const clearedList = state.clearedStages || [];
          const stageOrder: GameStage[] = ['POLL_MINE', 'TIMEJINX', 'QUIXORT', 'TRIVIA_MURDER'];
          const firstUnclearedStage =
            stageOrder.find((s) => !clearedList.includes(s)) || 'TRIVIA_MURDER';

          const rooms = [
            {
              stage: 'POLL_MINE' as GameStage,
              no: 'ด่านที่ 1',
              eng: 'THE 8 DOORS OF DOOM',
              th: '8 ประตูวัดใจครามปุส',
            },
            {
              stage: 'TIMEJINX' as GameStage,
              no: 'ด่านที่ 2',
              eng: 'THE CHRONO CRUSH',
              th: 'กงล้อกาลเวลาของครามปุส',
            },
            {
              stage: 'QUIXORT' as GameStage,
              no: 'ด่านที่ 3',
              eng: 'THE TOY FACTORY CHAOS',
              th: 'สายพานคัดแยกของเล่นผีสิง',
            },
            {
              stage: 'TRIVIA_MURDER' as GameStage,
              no: 'ด่านที่ 4',
              eng: 'THE LAST MAN STANDING',
              th: 'ลานประหารคริสต์มาส',
            },
          ];

          return (
            <SnowPineForestFrame variant="WORLD_MAP">
              {/* Top Centered Title */}
              <div className="text-center pt-1 pb-2">
                <h1
                  className="font-manor-display text-5xl md:text-6xl font-bold text-[#EFE2D2] tracking-wide leading-none"
                  style={{
                    textShadow: '0 5px 0 #352D45, 0 10px 24px rgba(0,0,0,0.6)',
                  }}
                >
                  THE KRAMPUS EVE
                </h1>
                <div className="inline-block mt-2 px-5 py-1 rounded-xl bg-[#352D45] border-2 border-[#D8C6B5] shadow-[0_4px_0_#1e1928]">
                  <h2 className="font-manor-display text-xl md:text-2xl font-bold text-[#E5B86C]">
                    แผนที่ผจญภัยในคฤหาสน์ครามปุส
                  </h2>
                </div>
              </div>

              {/* 4 Tall Vertical Stage Cards in 1 Horizontal Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl w-full mx-auto my-auto">
                {rooms.map((room) => {
                  const isCleared = clearedList.includes(room.stage);
                  const isPlaying = !isCleared && room.stage === firstUnclearedStage;
                  const cardStatus: 'CLEARED' | 'PLAYING' | 'LOCKED' = isCleared
                    ? 'CLEARED'
                    : isPlaying
                    ? 'PLAYING'
                    : 'LOCKED';

                  return (
                    <div
                      key={room.stage}
                      className={`rounded-2xl p-4 border-[3px] border-[#352D45] text-center flex flex-col justify-between min-h-[295px] ${
                        isCleared
                          ? 'bg-[#536B59] shadow-[0_7px_0_#352D45]'
                          : isPlaying
                          ? 'bg-[#EFE2D2] shadow-[0_0_28px_rgba(229,184,108,0.85),0_7px_0_#352D45]'
                          : 'bg-[#77718B]/95 shadow-[0_7px_0_#352D45]'
                      }`}
                    >
                      {/* Card Header */}
                      <div>
                        <div
                          className={`inline-block px-3 py-0.5 rounded-lg text-sm font-manor-display font-bold border-2 border-[#352D45] mb-1 ${
                            isPlaying
                              ? 'bg-[#B94B50] text-[#EFE2D2]'
                              : 'bg-[#352D45] text-[#E5B86C]'
                          }`}
                        >
                          {room.no}
                        </div>
                        <div
                          className={`font-manor-display text-sm font-bold uppercase tracking-tight mt-0.5 ${
                            isPlaying ? 'text-[#B94B50]' : 'text-[#E5B86C]'
                          }`}
                        >
                          {room.eng}
                        </div>
                        <div
                          className={`text-xs font-bold mt-0.5 ${
                            isPlaying ? 'text-[#352D45]' : 'text-[#EFE2D2]'
                          }`}
                        >
                          {room.th}
                        </div>
                      </div>

                      {/* Center Illustration */}
                      <div className="my-auto py-1">
                        <StageCardIllustration stage={room.stage} status={cardStatus} />
                      </div>

                      {/* Card Footer Status */}
                      <div className="pt-1">
                        {isCleared ? (
                          <div className="px-3 py-1.5 rounded-xl bg-[#352D45] border-2 border-[#D8C6B5] font-manor-display text-base font-bold text-[#E5B86C]">
                            ผ่านแล้ว ✓ (CLEARED)
                          </div>
                        ) : isPlaying ? (
                          <div className="px-3 py-1.5 rounded-xl bg-[#B94B50] border-2 border-[#352D45] shadow-[0_3px_0_#352D45] font-manor-display text-base font-bold text-[#EFE2D2]">
                            กำลังเล่น ⚡ (PLAYING)
                          </div>
                        ) : (
                          <div className="px-3 py-1.5 rounded-xl bg-[#352D45]/80 border-2 border-[#352D45] font-manor-display text-base font-bold text-[#D9D6DD]">
                            ยังไม่ปลดล็อก (LOCKED)
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Aged Cream 2-Column Scoreboard Table */}
              <div className="max-w-4xl w-full mx-auto pt-2 pb-1">
                <div className="grid grid-cols-1 md:grid-cols-2 bg-[#EFE2D2] rounded-2xl border-[3px] border-[#352D45] shadow-[0_6px_0_#352D45] overflow-hidden">
                  {TEAM_ORDER.map((tid) => {
                    const t = teams[tid];
                    return (
                      <div
                        key={tid}
                        className="flex items-center justify-between border border-[#352D45]/40 px-4 py-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <TeamSouthParkAvatar slotNumber={t.number} className="w-10 h-10 shrink-0" />
                          <span className="font-manor-display font-bold text-base md:text-lg text-[#352D45] truncate">
                            {t.isRegistered ? t.name : `TEAM ${t.number}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 border-l-2 border-[#352D45]/30 pl-3 shrink-0 font-manor-score font-extrabold text-xl text-[#352D45]">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#E5B86C] border-2 border-[#352D45] text-xs font-black text-[#352D45]">
                            ฿
                          </span>
                          <span>{t.coins.toLocaleString()} ฿</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </SnowPineForestFrame>
          );
        })()}

        {/* ==========================================================
            ACTIVE GAME STAGES (POLL_MINE, TIMEJINX, QUIXORT, TRIVIA_MURDER)
        ========================================================== */}
        {round.gameStage !== 'LOBBY' && round.gameStage !== 'WORLD_MAP' && (
          isStandbyPrep ? (
            <div className="flex-1 flex flex-col items-center justify-center my-auto py-6">
              <div className="max-w-4xl w-full rounded-3xl bg-[#EFE2D2] border-4 border-[#352D45] shadow-[0_12px_0_#352D45,0_25px_50px_rgba(0,0,0,0.85)] p-7 md:p-10 text-center text-[#352D45] space-y-6">
                <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-[#B94B50] border-2 border-[#352D45] text-[#EFE2D2] font-manor-display text-sm md:text-base font-bold uppercase tracking-wider shadow-[0_3px_0_#352D45]">
                  <Clock className="w-4 h-4 text-[#E5B86C]" />
                  <span>โหมดเตรียมความพร้อม (STANDBY • ยังไม่เริ่มจับเวลา)</span>
                </div>

                <div>
                  <div className="text-sm font-manor-display font-bold text-[#77718B] uppercase tracking-widest">
                    {stageInfo.badge}
                  </div>
                  <h2 className="font-manor-display text-3xl md:text-5xl font-bold text-[#352D45] mt-1">
                    {round.title || stageInfo.name}
                  </h2>
                  <p className="text-base md:text-lg font-bold text-[#B94B50] mt-2 max-w-2xl mx-auto">
                    {round.subtitle}
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                  {TEAM_ORDER.map((tid) => {
                    const t = teams[tid];
                    return (
                      <div
                        key={tid}
                        className="rounded-2xl bg-white/80 border-2 border-[#352D45] p-3 flex flex-col items-center gap-1.5 shadow-[0_4px_0_#D8C6B5]"
                      >
                        <TeamSouthParkAvatar slotNumber={t.number} className="w-16 h-16" />
                        <div className="font-manor-display font-bold text-sm text-[#352D45] truncate w-full">
                          {t.icon} {getDisplayTeamLabel(t, tid)}
                        </div>
                        <div className="font-manor-score font-extrabold text-sm text-[#B94B50]">
                          🪙 {t.coins.toLocaleString()} ฿ • 🛡️ {t.shields}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                  {activePhaseKey && (
                    <SafeActionButton
                      type="button"
                      showSpinner={false}
                      onClick={() => setForceBriefing(true)}
                      className="px-6 py-3.5 rounded-2xl bg-[#D8C6B5] hover:bg-[#ccb6a1] border-[3px] border-[#352D45] shadow-[0_5px_0_#352D45] active:translate-y-1 active:shadow-none text-[#352D45] font-manor-display text-base md:text-lg font-bold flex items-center gap-2 transition-all"
                    >
                      <BookOpen className="w-5 h-5" />
                      <span>เปิดหน้าอธิบายกติกา & Demo</span>
                    </SafeActionButton>
                  )}
                  <div className="px-7 py-3.5 rounded-2xl bg-[#352D45]/95 border-[3px] border-[#E5B86C] shadow-[0_6px_0_#1e1828] text-[#EFE2D2] font-manor-display text-lg md:text-xl font-bold flex items-center gap-3">
                    <Clock className="w-6 h-6 text-[#E5B86C] animate-pulse" />
                    <span>⏳ รอ Host กดเริ่มเปิดโจทย์ &amp; จับเวลาจากหน้า /admin...</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
          <>
        {/* Question Banner (Clean & Decluttered — Hidden for Game 1 [rendered in Design Draft 1 header], Game 2 Cinema Auditorium, Game 4 LMS, Finale, and Game 2.2 Pre-Question Phases) */}
        {!(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          round.gameStage !== 'FINALE' &&
          !isEightDoorsGame &&
          !isSpecialGame22View &&
          !isGame2CinemaAuditorium &&
          !isGame23ChairsAuditorium && (
            <div
              className={`display-surface-card relative rounded-2xl border-[3px] shrink-0 ${
                effectiveDisplayMode === 'projector'
                  ? 'bg-[#2B2238] border-[#F6C76A]'
                  : 'bg-[#3B2430]/95 border-[#4A3D5E] shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
              } p-5 text-center`}
            >
              {round.status === 'IDLE' && round.questionPreviewOpen && (
                <div className="inline-flex items-center gap-2 rounded-full bg-[#F6C76A] text-[#2B2238] font-mono font-black px-4 py-1 text-xs md:text-sm mb-2 mr-2">
                  <span>👁️ เปิดคำถาม (ยังไม่เริ่มจับเวลา)</span>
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
          if (isGame13Amphitheater) {
            return (
              <Game13AmphitheaterDisplay
                round={round}
                teams={teams}
                getAuthoritativeNow={getAuthoritativeNow}
              />
            );
          }
          const suggested = getSuggestedSafeRange(round.choiceCount, subRound);
          const safeMin = round.safeRankMin ?? suggested.min;
          const safeMax = round.safeRankMax ?? suggested.max;
          const snakeOrder = round.snakeDraftOrder || [];
          const snakeIdx = round.snakeDraftIndex ?? 0;
          const isSnakeSub = subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT';
          const currentTurnTid =
            isSnakeSub && round.status === 'ACTIVE' && snakeIdx < snakeOrder.length
              ? snakeOrder[snakeIdx]
              : null;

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
                      👁️ เปิดโจทย์แล้ว • รอ Admin กดเริ่มจับเวลา
                    </span>
                  )}
                </div>
                <h2 className="font-manor-display font-bold text-2xl md:text-4xl xl:text-[2.6rem] text-[#FFF6EA] leading-tight">
                  {round.questionText}
                </h2>
                <p className="text-xs md:text-base font-bold text-[#E6D8C6]">
                  {subRound === 'SUB3_POLARITY'
                    ? `เก้าอี้ ${round.choiceCount} ตัวหน้าห้อง • นั่งถูก #1 หรือ #${round.choiceCount} รับ +300 ฿ (ถูกคู่ +700 ฿)`
                    : `เจออันดับ #${safeMin}–#${safeMax} รับ +300 ฿ · เปิดพลาดเสียลูกไฟ 1 🔥 (คิดตาละ 90 วิ)`}
                </p>
              </div>

              {(subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT') && snakeOrder.length > 0 && (
                <div className="flex items-center gap-3 shrink-0 bg-[#3B2430]/90 ring-2 ring-[#4A3D5E] rounded-2xl px-4 py-2.5">
                  <div>
                    <div className="text-[11px] font-bold text-[#CDBFB0]">
                      คิว {Math.min(snakeIdx + 1, snakeOrder.length)}/{snakeOrder.length}
                    </div>
                    {currentTurnTid ? (
                      <div className="font-manor-display font-bold text-lg md:text-2xl text-[#6EE7B7]">
                        ตาของ {getDisplayTeamLabel(teams[currentTurnTid])}
                      </div>
                    ) : round.status === 'IDLE' ? (
                      <div className="font-manor-display font-bold text-base text-[#F6C76A]">
                        รอเริ่มคิวแรก...
                      </div>
                    ) : (
                      <div className="font-manor-display font-bold text-base text-[#F6C76A]">
                        ✅ จบรอบ Snake Draft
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
            /* Design Draft 1: 6x2 Arched Doors Grid (12 Doors) or 4x2 (8 Doors) with Smooth Stage Zoom Reveal */
            (() => {
              const cols = round.choiceCount > 8 ? 6 : 4;
              const rows = 2;
              const isDoorZoomed = Boolean(round.doorZoomPaused && round.lastOpenedDoorKey);
              const zoomIdx = isDoorZoomed
                ? round.choices.slice(0, round.choiceCount).findIndex((c) => c.key === round.lastOpenedDoorKey)
                : -1;
              const zoomCol = zoomIdx >= 0 ? zoomIdx % cols : 0;
              const zoomRow = zoomIdx >= 0 ? Math.floor(zoomIdx / cols) : 0;
              const txPct = zoomIdx >= 0 ? ((cols - 1) / 2 - zoomCol) * (100 / cols) : 0;
              const tyPct = zoomIdx >= 0 ? ((rows - 1) / 2 - zoomRow) * (100 / rows) : 0;

              return (
                <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col rounded-2xl">
                  <div
                    className={`flex-1 min-h-0 grid gap-x-5 gap-y-4 py-1 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform origin-center ${
                      round.choiceCount > 8
                        ? 'grid-cols-6 grid-rows-2'
                        : 'grid-cols-4 grid-rows-2'
                    }`}
                    style={{
                      transform:
                        isDoorZoomed && zoomIdx >= 0
                          ? `scale(2.2) translate(${txPct}%, ${tyPct}%)`
                          : 'scale(1) translate(0%, 0%)',
                    }}
                  >
                    {round.choices.slice(0, round.choiceCount).map((choice) => {
                      const isOpened = Boolean(choice.isOpened);
                      const rank = choice.rank ?? round.choiceCount;
                      const isSafe = rank >= safeMin && rank <= safeMax;

                      // Teams that picked this door in current sub-round
                      const pickedByBadges: Array<{ id: string; icon: string; name: string; color?: string; tag?: string }> =
                        subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT'
                          ? (round.snakeDraftPicks || [])
                              .filter((p) => p.doorKey === choice.key)
                              .map((p, idx) => ({
                                id: `${p.teamId}-${idx}`,
                                icon: teams[p.teamId]?.icon || '🔥',
                                name: `T${teams[p.teamId]?.number || ''}`,
                                color: teams[p.teamId]?.color,
                              }))
                          : round.status === 'REVEALED'
                          ? TEAM_ORDER.flatMap((tid) => {
                              const sub = submissions[tid];
                              if (!sub) return [];
                              const t = teams[tid];
                              if (subRound === 'SUB2_DOOR_AND_BET') {
                                return tid === round.auctionWinnerTeamId &&
                                  String(sub.value) === choice.key
                                  ? [{ id: tid, icon: t.icon, name: `T${t.number}`, color: t.color, tag: '👑' }]
                                  : [];
                              }
                              return [];
                            })
                          : [];

                      const isThisZoomingDoor =
                        isDoorZoomed && round.lastOpenedDoorKey === choice.key;
                      const effectiveDoorOpened = isThisZoomingDoor
                        ? doorRevealStage === 'OPENING' && isOpened
                        : isOpened;

                      return (
                        <MansionDoorDisplayCard
                          key={choice.key}
                          doorKey={choice.key}
                          label={choice.label}
                          logoUrl={choice.logoUrl}
                          isOpened={effectiveDoorOpened}
                          rank={choice.rank}
                          isSafe={isSafe}
                          isRank1={rank === 1}
                          isRankLast={rank === round.choiceCount}
                          choiceCount={round.choiceCount}
                          subRound={subRound}
                          isJustOpened={isThisZoomingDoor && doorRevealStage === 'OPENING'}
                          pickedByBadges={pickedByBadges}
                          isProjectorMode={effectiveDisplayMode === 'projector'}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })()
            )}

            {/* Compact Outcome Banner while Stage is Zoomed-In on the Opened Door (Stage 2 OPENING only) */}
            {round.doorZoomPaused && round.lastOpenedDoorKey && doorRevealStage === 'OPENING' && (() => {
              const openedChoice = round.choices.find((c) => c.key === round.lastOpenedDoorKey);
              const latestPick = [...(round.snakeDraftPicks || [])]
                .reverse()
                .find((p) => p.doorKey === round.lastOpenedDoorKey);
              if (!openedChoice) return null;
              const isSafeOpen = latestPick
                ? latestPick.isSafe
                : (openedChoice.rank ?? 99) >= safeMin && (openedChoice.rank ?? 99) <= safeMax;
              const pickerLabel = latestPick
                ? getDisplayTeamLabel(teams[latestPick.teamId], latestPick.teamId)
                : '';

              return (
                <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-full max-w-xl px-4">
                  <div className="rounded-3xl bg-[#2B1B24]/95 border-[3px] border-[#F6C76A] shadow-[0_18px_50px_rgba(0,0,0,0.85)] px-6 py-3.5 text-center space-y-1.5 backdrop-blur-md">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {pickerLabel && (
                        <span className="px-3 py-0.5 rounded-full bg-[#120D0D] text-[#F6C76A] font-bold text-sm border border-[#C89D54]/60">
                          {pickerLabel} เปิดประตู {openedChoice.key}
                        </span>
                      )}
                      <span
                        className={`px-3 py-0.5 rounded-full font-mono font-black text-base ${
                          isSafeOpen
                            ? 'bg-emerald-500/25 text-[#6EE7B7] border border-[#6EE7B7]'
                            : 'bg-red-500/25 text-[#FF8A92] border border-[#FF8A92]'
                        }`}
                      >
                        อันดับ #{openedChoice.rank || '?'} •{' '}
                        {isSafeOpen ? '✨ ปลอดภัย +300 ฿' : '💀 พลาด -1 🔥'}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#F3E8D2] animate-pulse">
                      ⏸️ รอ Admin กด "กลุ่มถัดไป" เพื่อเปิดให้ทีมถัดไปตอบ...
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Delta-Only Outcome Bar (No Live Scoreboard!) */}
            <div className="shrink-0 flex items-center justify-center">
              {latestTx ? (
                <div className="px-5 py-1.5 rounded-full bg-[#3B2430]/95 ring-2 ring-[#4A3D5E] text-xs md:text-sm font-bold text-[#FFF6EA] flex items-center gap-2">
                  <span>{getDisplayTeamLabel(teams[latestTx.teamId], latestTx.teamId)}:</span>
                  <span className={latestTx.delta > 0 ? 'text-[#6EE7B7] font-black' : 'text-[#FF8A92] font-black'}>
                    {latestTx.delta > 0
                      ? `+${latestTx.delta.toLocaleString()} ฿`
                      : latestTx.delta < 0
                      ? `${latestTx.delta.toLocaleString()} ฿`
                      : 'เสียลูกไฟ -1 🔥'}
                  </span>
                </div>
              ) : (
                <div className="text-xs font-bold text-[#CDBFB0]/80">
                  ปิดผลคะแนนรวมระหว่างเกม — แสดงเฉพาะเงินที่ได้/เสียในแต่ละตา
                </div>
              )}
            </div>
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
            const p2Q = p2List[lms.part2QuestionIndex % p2List.length];
            const isPart2 = lms.phase.startsWith('PART2_') || lms.phase === 'CHAMPION';
            const combatAlerts = (lms.killFeed || []).slice(0, 3);
            const hasCondemnedTeams = active.some(
              (tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].inKillingFloor
            );
            const showCurseReminder =
              !isPart2 &&
              hasCondemnedTeams &&
              !lms.curseRolledThisRound &&
              (lms.phase === 'PART1_BLACK_MARKET' || lms.phase === 'PART1_MINIGAME');

            return (
              <div className="flex-1 flex flex-col justify-between gap-3.5">
                {/* Flashing Mandatory Curse Reminder Banner */}
                {showCurseReminder && (
                  <div className="rounded-2xl bg-[#4A0E17] border-[3px] border-[#F6C76A] px-5 py-2.5 text-center shadow-[0_0_28px_rgba(246,199,106,0.55)] animate-pulse">
                    <span className="text-base md:text-xl font-black text-[#F6C76A]">
                      ⚠️ แจ้งเตือน: ถึงเวลาสุ่มคำสาป! กดสุ่มคำสาปก่อนไปขั้นถัดไป
                    </span>
                  </div>
                )}

                {/* Concise Combat Action Alerts (Replaces verbose Kill Feed) */}
                {combatAlerts.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {combatAlerts.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className={`rounded-full px-4 py-1.5 flex items-center gap-2 border-2 text-xs md:text-sm font-black shadow ${
                          idx === 0
                            ? 'bg-[#4A0E17] border-[#F6C76A] text-[#FFF6EA]'
                            : 'bg-[#1E1610]/90 border-[#C89D54]/50 text-[#F3E8D2]/85'
                        }`}
                      >
                        <span>{entry.icon}</span>
                        <span>{entry.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Part 1 Top Status Strip: Safe Zone vs Killing Floor (Anonymized Team N) */}
                {!isPart2 && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {active.map((tid) => {
                      const ts = lms.teamStates[tid];
                      const t = teams[tid];
                      const curse = ts.activeCurse ? CURSE_CATALOG[ts.activeCurse] : null;
                      return (
                        <div
                          key={tid}
                          className={`rounded-2xl p-3.5 border-[3px] transition-all ${
                            ts.isGhost
                              ? 'bg-[#120D0D]/90 border-slate-700 opacity-70'
                              : ts.inKillingFloor
                              ? 'bg-[#4A0E17]/95 border-red-400 shadow-[0_0_22px_rgba(239,68,68,0.45)]'
                              : 'bg-[#16271C]/95 border-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.25)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-manor-display font-bold text-lg md:text-xl text-[#FFF6EA] truncate">
                              {getDisplayTeamLabel(t, tid)}
                            </span>
                            <span className="font-mono text-sm md:text-base font-black text-[#F6C76A] shrink-0">
                              {t.coins.toLocaleString()} ฿
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs md:text-sm font-black">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#120D0D] text-rose-300 border border-rose-500/50">
                              {ts.isGhost ? '👻 วิญญาณ' : `❤️ ${ts.hearts}/4`}
                            </span>
                            {!ts.isGhost && (
                              <span
                                className={`px-2.5 py-0.5 rounded-lg ${
                                  ts.inKillingFloor
                                    ? 'bg-red-600 text-white'
                                    : 'bg-emerald-400 text-[#120D0D]'
                                }`}
                              >
                                {ts.inKillingFloor ? '💀 ลานประหาร' : '🛡️ ปลอดภัย'}
                              </span>
                            )}
                            {ts.mirrorShield && (
                              <span className="px-2 py-0.5 rounded-lg bg-cyan-400 text-black">
                                🪞 โล่
                              </span>
                            )}
                            {ts.jetpacks > 0 && (
                              <span className="px-2 py-0.5 rounded-lg bg-[#F6C76A] text-[#120D0D]">
                                🚀 x{ts.jetpacks}
                              </span>
                            )}
                          </div>
                          {curse && (
                            <div className="mt-2 text-xs font-black text-[#F6C76A] bg-[#2B1B24] border border-[#C89D54] rounded-lg px-2.5 py-1 truncate">
                              {curse.icon} คำสาป: {curse.name}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* KRAMPUS_TWIST */}
                {lms.phase === 'KRAMPUS_TWIST' && (
                  <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-10 flex flex-col items-center justify-center text-center gap-6 shadow-2xl">
                    <div className="text-7xl animate-bounce">👹</div>
                    <h2 className="font-manor-display text-4xl md:text-6xl font-bold text-[#F6C76A] tracking-tight">
                      ประกาศหักมุมจาก KRAMPUS!
                    </h2>
                    <p className="text-xl md:text-3xl font-black text-[#FFF6EA] max-w-4xl leading-relaxed">
                      &ldquo;เกม 4.1 มี 5 ข้อ (ข้อละ 60 วิ) — ตอบถูก +250 ฿ (รอดทีมเดียว +500 ฿) เงินคือ{' '}
                      <span className="text-rose-400 underline">กระสุนตลาดมืด & แต้มต่อบันได 25 ขั้น</span>!&rdquo;
                    </p>
                  </div>
                )}

                {/* PART1_TRIVIA / PART1_TRIVIA_REVEAL / PART1_MISERY_PULL (Sin Wager 5Q x 60s) */}
                {(lms.phase === 'PART1_TRIVIA' ||
                  lms.phase === 'PART1_TRIVIA_REVEAL' ||
                  lms.phase === 'PART1_MISERY_PULL') && (
                  <div className="flex-1 flex flex-col justify-between gap-4">
                    {lms.phase === 'PART1_MISERY_PULL' && (
                      <div className="rounded-2xl bg-[#7A1624] border-[3px] border-[#F6C76A] p-4 text-center animate-pulse shadow-2xl">
                        <div className="text-2xl md:text-3xl font-black text-[#FFF6EA]">
                          😈 ลากเพื่อนตกนรก! {getDisplayTeamLabel(teams[lms.miseryPullTeamId || 'team1'], lms.miseryPullTeamId || 'team1')} เลือกดึง 1 ทีมลงลานประหาร!
                        </div>
                      </div>
                    )}

                    <div className="rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-6 md:p-8 text-center space-y-3 shadow-2xl">
                      <div className="inline-block px-4 py-1 rounded-full bg-[#4A0E17] border border-[#C89D54] text-[#F6C76A] text-xs md:text-sm font-black uppercase tracking-wider">
                        เกมที่ 4 · พาร์ทที่ 1 · ข้อที่ {lms.part1Round} (60 วิ)
                      </div>
                      {p1Q.imageUrl && (
                        <img
                          src={p1Q.imageUrl}
                          alt="Trivia"
                          className="max-h-44 mx-auto rounded-2xl border-2 border-[#C89D54]/60 object-contain"
                        />
                      )}
                      <div className="font-manor-display text-2xl md:text-4xl font-bold text-[#FFF6EA] leading-tight">
                        {p1Q.questionText}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {p1Q.choices.map((c) => {
                        const isRev = lms.phase !== 'PART1_TRIVIA';
                        const isCorrect = c.key === p1Q.correctKey;
                        const pickers = active.filter(
                          (tid) => String(submissions[tid]?.value || '') === c.key
                        );
                        return (
                          <div
                            key={c.key}
                            className={`rounded-2xl p-5 border-[3px] transition-all flex items-center justify-between gap-4 ${
                              isRev
                                ? isCorrect
                                  ? 'bg-emerald-950/95 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
                                  : 'bg-[#120D0D]/80 border-[#4A3D5E]/50 opacity-60'
                                : 'bg-[#F3E8D2] border-[#C89D54] text-[#1E1610]'
                            }`}
                          >
                            <div className="flex items-center gap-3.5">
                              <span
                                className={`w-12 h-12 rounded-xl font-mono font-black text-2xl flex items-center justify-center shrink-0 ${
                                  isRev && isCorrect
                                    ? 'bg-emerald-400 text-[#120D0D]'
                                    : 'bg-[#4A0E17] text-[#F6C76A] border border-[#C89D54]'
                                }`}
                              >
                                {c.key}
                              </span>
                              <span
                                className={`text-xl md:text-2xl font-black leading-snug ${
                                  isRev ? 'text-[#FFF6EA]' : 'text-[#1E1610]'
                                }`}
                              >
                                {c.label}
                              </span>
                            </div>
                            {isRev && pickers.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 shrink-0">
                                {pickers.map((tid) => (
                                  <span
                                    key={tid}
                                    className="px-2.5 py-1 rounded-lg bg-[#2B1B24] border border-[#C89D54] text-sm font-black text-[#F6C76A]"
                                  >
                                    T{teams[tid].number}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PART1_BLACK_MARKET (Redesigned Aged Parchment / Gothic Cards + Permanent Curse Legend) */}
                {lms.phase === 'PART1_BLACK_MARKET' && (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
                      {BLACK_MARKET_ITEMS.map((item) => {
                        const rStock = lms.roundStock[item.id] ?? 0;
                        const gStock =
                          item.id === 'HELL_CHAINS'
                            ? lms.gameStock.HELL_CHAINS
                            : item.id === 'JETPACK'
                            ? lms.gameStock.JETPACK
                            : 99;
                        const left = Math.min(rStock, gStock);
                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl p-3 border-[3px] flex flex-col justify-between text-center transition ${
                              left > 0
                                ? 'bg-[#F3E8D2] border-[#C89D54] text-[#1E1610] shadow-lg'
                                : 'bg-[#1E1610]/70 border-slate-800 text-slate-400 opacity-45'
                            }`}
                          >
                            <div className="h-11 flex items-center justify-center mb-1">
                              <img
                                src={GAME4_ASSETS.marketIcons[item.id]}
                                alt=""
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  const sib = e.currentTarget.nextElementSibling as HTMLElement | null;
                                  if (sib) sib.style.display = 'inline';
                                }}
                                className="h-10 w-10 object-contain"
                              />
                              <span className="text-3xl hidden">{item.icon}</span>
                            </div>
                            <div className="font-black text-sm leading-tight">
                              {item.name}
                            </div>
                            <div className="text-[11px] font-bold opacity-85 line-clamp-2 mt-1">
                              {item.description}
                            </div>
                            <div className="mt-2 pt-1.5 border-t border-[#C89D54]/50 flex items-center justify-between text-xs font-mono font-black">
                              <span className="px-2 py-0.5 rounded bg-[#4A0E17] text-[#F6C76A]">
                                {item.price} ฿
                              </span>
                              <span>x{left}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Permanent Curse Legend Panel */}
                    <div className="rounded-2xl bg-[#1E1418]/95 border-2 border-[#C89D54]/80 p-3.5">
                      <div className="text-xs font-mono font-black text-[#F6C76A] uppercase tracking-wider mb-2">
                        📜 คู่มือคำสาปหน้างาน (Curse Guide)
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                        {(Object.keys(CURSE_CATALOG) as Array<keyof typeof CURSE_CATALOG>).map((cid) => {
                          const c = CURSE_CATALOG[cid];
                          return (
                            <div
                              key={cid}
                              className="rounded-xl bg-[#2B1B24] border border-[#C89D54]/40 p-2 text-xs"
                            >
                              <div className="font-black text-[#F6C76A] flex items-center gap-1">
                                <span>{c.icon}</span>
                                <span className="truncate">{c.name}</span>
                              </div>
                              <div className="text-[11px] text-[#F3E8D2]/85 mt-0.5 leading-snug">
                                {c.desc}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* PART1_MINIGAME / PART1_MINIGAME_REVEAL */}
                {(lms.phase === 'PART1_MINIGAME' || lms.phase === 'PART1_MINIGAME_REVEAL') && (
                  <div className="flex-1 flex flex-col justify-between gap-4">
                    {lms.part1Round === 1 && (() => {
                      const teamBadgesByChalice: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
                      active.forEach((tid) => {
                        const pick = lms.chalicePicks[tid];
                        if (pick && teamBadgesByChalice[pick]) {
                          teamBadgesByChalice[pick].push(getDisplayTeamLabel(teams[tid], tid));
                        }
                      });
                      return (
                        <PoisonedWineTable
                          isRevealed={lms.phase === 'PART1_MINIGAME_REVEAL'}
                          poisonedChalices={lms.poisonedChalices || []}
                          chalicePicks={lms.chalicePicks || {}}
                          teamBadgesByChalice={teamBadgesByChalice}
                        />
                      );
                    })()}

                    {lms.part1Round === 2 && (
                      <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-8 flex flex-col justify-center text-center space-y-6">
                        <div className="font-manor-display text-4xl md:text-5xl font-bold text-[#F6C76A]">
                          🤝 หักหลังแบ่งสมบัติ (SPLIT OR STEAL)
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                          {active.map((tid) => {
                            const pick = lms.splitStealPicks[tid];
                            if (!pick && lms.phase !== 'PART1_MINIGAME_REVEAL') return null;
                            return (
                              <div
                                key={tid}
                                className="rounded-3xl bg-[#2B1B24] border-[3px] border-[#C89D54] p-6"
                              >
                                <div className="text-2xl font-black text-[#FFF6EA]">
                                  {getDisplayTeamLabel(teams[tid], tid)}
                                </div>
                                <div className="mt-3 text-xl font-black text-[#F6C76A]">
                                  {lms.phase === 'PART1_MINIGAME_REVEAL'
                                    ? pick === 'STEAL'
                                      ? '🗡️ แทงข้างหลัง!'
                                      : '🤝 จับมือ'
                                    : '🔒 เลือกแล้ว'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 3 && (
                      <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-6 flex flex-col justify-center text-center space-y-5">
                        <div className="font-manor-display text-3xl md:text-5xl font-bold text-[#F6C76A]">
                          🎭 ท้าทายความกล้า (Krampus Dare)
                        </div>
                        {lms.dareTieBreakerActive ? (
                          <div className="space-y-4">
                            <div className="inline-block px-5 py-1.5 rounded-full bg-[#4A0E17] border-2 border-[#F6C76A] text-[#FFF6EA] font-black text-base animate-pulse">
                              ⚖️ ผลโหวตเสมอ! คนบนลานประหารสุ่มกงล้อ รอด / ไม่รอด รายกลุ่ม!
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              {active
                                .filter((tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].inKillingFloor)
                                .map((tid) => (
                                  <DarevoteTrollWheel
                                    key={tid}
                                    teamLabel={getDisplayTeamLabel(teams[tid], tid)}
                                    settledResult={lms.dareTieBreakResults?.[tid]}
                                    canSpin={false}
                                    onSpinComplete={() => {}}
                                  />
                                ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-2xl md:text-3xl font-black text-[#FFF6EA]">
                            {lms.phase === 'PART1_MINIGAME_REVEAL'
                              ? `ผลโหวต: 💚 รอด ${
                                  Object.values(lms.dareVotes).filter((v) => v === 'SPARE').length
                                } เสียง vs 💀 ไม่รอด ${
                                  Object.values(lms.dareVotes).filter((v) => v === 'EXECUTE').length
                                } เสียง`
                              : 'ทีมโซนปลอดภัยกำลังโหวตว่าจะไว้ชีวิต (รอด) หรือประหาร (ไม่รอด)!'}
                          </div>
                        )}
                      </div>
                    )}

                    {lms.part1Round === 4 && (
                      <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-8 flex flex-col justify-center text-center space-y-6">
                        <div className="flex flex-col items-center gap-3">
                          <div className="text-2xl md:text-3xl font-black text-[#F6C76A]">
                            🎲 ลูกเต๋าแห่งชะตากรรมของ KRAMPUS
                          </div>
                          <Dice3DCube
                            value={lms.krampusDiceRoll}
                            size={104}
                            isKrampus
                            label={lms.krampusDiceRoll ? `Krampus ทอยได้ ${lms.krampusDiceRoll}` : 'รอทอยลูกเต๋า'}
                          />
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          {active.map((tid) => {
                            const roll = lms.teamDiceRolls[tid];
                            return (
                              <div
                                key={tid}
                                className="rounded-3xl bg-[#2B1B24] border-2 border-[#C89D54] p-4 flex flex-col items-center gap-2"
                              >
                                <div className="text-base font-black text-[#FFF6EA]">
                                  {getDisplayTeamLabel(teams[tid], tid)}
                                </div>
                                <Dice3DCube
                                  value={roll}
                                  size={74}
                                  label={roll ? `ได้ ${roll} แต้ม` : 'รอทอย'}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 5 && lms.amidakuji && (
                      <AmidakujiBoard
                        amidakuji={lms.amidakuji}
                        isRevealed={lms.phase === 'PART1_MINIGAME_REVEAL'}
                        teams={teams}
                      />
                    )}
                  </div>
                )}

                {/* PART1_GREED_TAX */}
                {lms.phase === 'PART1_GREED_TAX' && (
                  <div className="flex-1 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-10 flex flex-col items-center justify-center text-center gap-6">
                    <div className="text-7xl">💸</div>
                    <h2 className="font-manor-display text-4xl md:text-6xl font-bold text-[#F6C76A]">
                      ภาษีคนงกของ KRAMPUS!
                    </h2>
                    <p className="text-xl md:text-2xl font-bold text-[#FFF6EA]">
                      ทีมใดถือเงินสดเกิน 1,000 ฿ ถูกหักเงินครึ่งหนึ่ง (50%) ทันที!
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-3xl">
                      {lms.greedTaxReport.length === 0 ? (
                        <div className="col-span-2 text-emerald-300 font-black text-2xl">
                          ✨ ไม่มีทีมไหนถือเงินเกิน 1,000 ฿ — รอดภาษีทั้งหมด!
                        </div>
                      ) : (
                        lms.greedTaxReport.map((r) => (
                          <div
                            key={r.teamId}
                            className="rounded-2xl bg-[#2B1B24] border-2 border-red-400 p-4 flex items-center justify-between text-xl"
                          >
                            <span className="font-black text-[#FFF6EA]">
                              {getDisplayTeamLabel(teams[r.teamId], r.teamId)}
                            </span>
                            <span className="font-mono font-black text-red-300">
                              {r.before} ฿ → {r.after} ฿
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* PART2: 25-STEP ESCAPE LADDER (60s Timer, Speed Ranking Reveal, ZERO Hints) */}
                {isPart2 && (
                  <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Left: Animated 25-Step Escape Ladder */}
                    <div className="display-surface-card lg:col-span-5 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-5 flex flex-col justify-between">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-manor-display text-2xl font-bold text-[#F6C76A]">
                          🪜 บันไดหนีตาย 25 ขั้น
                        </h3>
                        <span className="px-3 py-1 rounded-xl bg-[#4A0E17] border border-[#C89D54] text-[#FFF6EA] text-sm font-black flex items-center gap-1.5">
                          {!krampusAngryFailed ? (
                            <img
                              src="/assets/art/krampus-angry.webp"
                              alt="Krampus Pursuer"
                              onError={() => setKrampusAngryFailed(true)}
                              className="w-6 h-6 object-contain"
                            />
                          ) : (
                            <span>👹</span>
                          )}
                          <span>Krampus: {lms.krampusStep}</span>
                        </span>
                      </div>

                      <div className="space-y-4 my-auto">
                        {active.map((tid) => {
                          const ts = lms.teamStates[tid];
                          const pct = Math.min(100, Math.max(0, (ts.step / 25) * 100));
                          const krampusPct = Math.min(100, (lms.krampusStep / 25) * 100);
                          return (
                            <div key={tid} className="space-y-1.5">
                              <div className="flex items-center justify-between text-base md:text-lg font-black">
                                <span className={ts.isGhost ? 'text-purple-300' : 'text-[#FFF6EA]'}>
                                  {ts.isGhost ? '👻' : '🏃'} {getDisplayTeamLabel(teams[tid], tid)}
                                </span>
                                <span className="font-mono text-xl text-[#F6C76A]">
                                  ขั้น {ts.step} / 25
                                </span>
                              </div>
                              <div className="h-8 rounded-full bg-[#120D0D] border-2 border-[#C89D54]/60 relative overflow-visible">
                                <div className="absolute inset-0 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-700 ${
                                      ts.isGhost ? 'bg-purple-600' : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <div
                                  className="absolute top-0 bottom-0 w-1.5 bg-red-500 shadow-[0_0_12px_#ef4444] transition-all duration-700"
                                  style={{ left: `${krampusPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right: Question-First / Choices / Speed-Ranked Reveal (No Hints!) */}
                    <div className="display-surface-card lg:col-span-7 rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#C89D54] p-6 flex flex-col justify-between gap-4">
                      {lms.phase === 'CHAMPION' ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4">
                          <div className="text-8xl animate-bounce">🏆</div>
                          <div className="text-base font-mono font-black text-[#F6C76A] uppercase tracking-widest">
                            THE KRAMPUS EVE CHAMPION!
                          </div>
                          <div className="font-manor-display text-4xl md:text-6xl font-bold text-[#FFF6EA]">
                            {getDisplayTeamLabel(teams[lms.winnerTeamId || 'team1'], lms.winnerTeamId || 'team1')}
                          </div>
                          <div className="text-2xl font-bold text-emerald-300">
                            วิ่งทะลุประตูขั้นที่ 25 สำเร็จเป็นทีมแรก!
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3">
                            <div className="inline-block px-4 py-1 rounded-full bg-[#4A0E17] border border-[#C89D54] text-[#F6C76A] text-xs md:text-sm font-black">
                              ข้อที่ {lms.part2QuestionIndex + 1} • 60 วินาที •{' '}
                              {lms.phase === 'PART2_CLUE'
                                ? 'อ่านโจทย์ก่อนเริ่มจับเวลา'
                                : lms.phase === 'PART2_QUESTION'
                                ? 'ตอบให้ถูกและเร็วที่สุด!'
                                : 'เฉลยอันดับความไว & การปีนบันได!'}
                            </div>
                            {p2Q.imageUrl && (
                              <img
                                src={p2Q.imageUrl}
                                alt="Question"
                                className="max-h-40 mx-auto rounded-2xl border border-[#C89D54]/60 object-contain"
                              />
                            )}
                            <div className="font-manor-display text-2xl md:text-4xl font-bold text-[#FFF6EA] leading-tight">
                              {p2Q.questionText}
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            {p2Q.choices.map((c) => {
                              const isRev = lms.phase === 'PART2_REVEAL';
                              const isCorrect = c.key === p2Q.correctKey;
                              const colorBadge =
                                c.key === 'A'
                                  ? 'bg-red-700 text-white'
                                  : c.key === 'B'
                                  ? 'bg-blue-700 text-white'
                                  : c.key === 'D'
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-[#F6C76A] text-[#120D0D]';
                              return (
                                <div
                                  key={c.key}
                                  className={`rounded-2xl p-3.5 border-[3px] flex items-center gap-3.5 ${
                                    isRev && isCorrect
                                      ? 'bg-emerald-950 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.45)]'
                                      : 'bg-[#F3E8D2] border-[#C89D54] text-[#1E1610]'
                                  }`}
                                >
                                  <span
                                    className={`w-11 h-11 rounded-xl font-mono font-black text-xl flex items-center justify-center shrink-0 ${colorBadge}`}
                                  >
                                    {c.key}
                                  </span>
                                  <span
                                    className={`font-black text-lg md:text-xl ${
                                      isRev && isCorrect ? 'text-white' : 'text-[#1E1610]'
                                    }`}
                                  >
                                    {c.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Speed-Ranked Elapsed Time + Steps Climbed Breakdown */}
                          {lms.phase === 'PART2_REVEAL' && lms.part2RevealBreakdown && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                              {lms.part2RevealBreakdown.map((entry, idx) => (
                                <div
                                  key={entry.teamId}
                                  className={`rounded-xl p-2.5 border-2 text-center ${
                                    entry.isCorrect
                                      ? 'bg-emerald-950/90 border-emerald-400 text-white'
                                      : 'bg-[#2B1B24] border-[#4A3D5E] text-[#CDBFB0]'
                                  }`}
                                >
                                  <div className="text-xs font-black text-[#F6C76A]">
                                    #{idx + 1} {getDisplayTeamLabel(teams[entry.teamId], entry.teamId)}
                                  </div>
                                  <div className="font-mono text-sm font-black mt-0.5">
                                    {entry.answeredInMs !== null
                                      ? `${(entry.answeredInMs / 1000).toFixed(2)} วิ`
                                      : 'ไม่ตอบ'}
                                  </div>
                                  <div className="text-xs font-black text-emerald-300">
                                    {entry.stepsClimbed > 0
                                      ? `+${entry.stepsClimbed} ขั้น`
                                      : `${entry.stepsClimbed} ขั้น`}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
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
        {round.gameStage === 'QUIXORT' &&
          round.toyFactory &&
          (() => {
            const tf = round.toyFactory;
            const datasets = state.toyFactoryDatasets || [];
            const activeDs = datasets.find((d) => d.id === tf.selectedDatasetId) || null;
            const activePairing = tf.pairings[tf.roundIndex - 1] || tf.pairings[0];
            const sortingTeamId = activePairing?.sortingTeamId || 'team1';
            const holdingTeamId = activePairing?.holdingTeamId || 'team2';
            const spectatorTeamIds = TEAM_ORDER.filter(
              (tid) => tid !== sortingTeamId && tid !== holdingTeamId
            );
            const sortingTeam = teams[sortingTeamId];
            const holdingTeam = teams[holdingTeamId];
            const prepSec = tf.prepEndsAt
              ? Math.max(0, Math.ceil((tf.prepEndsAt - toyNowMs) / 1000))
              : 0;
            const bufferSec = tf.bufferEndsAt
              ? Math.max(0, Math.ceil((tf.bufferEndsAt - toyNowMs) / 1000))
              : 0;
            const errorsCount = tf.revealSlots.filter((s) => s.verdict === 'WRONG').length;

            return (
              <div className="flex-1 flex flex-col justify-between gap-4 relative">
                {/* 60s Prep or Shuffle Buffer Giant Overlay */}
                {tf.phase === 'PREP_10S' && (
                  <div className="rounded-3xl bg-gradient-to-br from-[#F6C76A] via-[#E5B153] to-[#C89D54] text-[#120D0D] border-4 border-[#FFF6EA] shadow-[0_12px_40px_rgba(246,199,106,0.4)] p-6 text-center">
                    <div className="text-sm font-mono font-black uppercase tracking-widest">
                      PREPARE TIME (60 วิ) • เตรียมตัวจำคำตอบลับ
                    </div>
                    <div className="text-7xl font-black my-1 font-mono">{prepSec}</div>
                    <div className="text-xl font-black">
                      {getDisplayTeamLabel(holdingTeam, holdingTeamId)} กำลังจำข้อมูลลับบนมือถือ!
                    </div>
                  </div>
                )}

                {tf.phase === 'SHUFFLE_BUFFER_10S' && (
                  <div className="rounded-3xl bg-gradient-to-br from-[#7A1624] via-[#4A0E17] to-[#2B0910] text-[#FFF6EA] border-4 border-[#F6C76A] shadow-[0_0_50px_rgba(239,68,68,0.75)] p-6 text-center animate-pulse">
                    <div className="inline-block px-5 py-1.5 rounded-full bg-[#F6C76A] text-[#120D0D] font-black text-base mb-2 shadow">
                      ⚡ SHUFFLE!{' '}
                      {tf.lastShuffleTeamId
                        ? `${getDisplayTeamLabel(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)} เป็นคนกดสลับ!`
                        : 'มีทีมกดปุ่มสลับคนถือข้อมูลแล้ว!'}
                    </div>
                    <div className="text-8xl font-black font-mono text-[#F6C76A] my-1">
                      {bufferSec}
                    </div>
                    <div className="text-2xl md:text-3xl font-black text-[#FFF6EA]">
                      หยุดถาม! ให้เวลา {getDisplayTeamLabel(holdingTeam, holdingTeamId)} จำข้อมูลใหม่{' '}
                      {tf.shuffleDurationSeconds || GAME3_SHUFFLE_DURATION} วินาที
                    </div>
                  </div>
                )}

                {/* 4-Role Clear Assignment Banner */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-[#2B1B24]/95 border-2 border-[#C89D54] shadow-lg p-3 flex items-center gap-2.5">
                    <span className="text-3xl">🎯</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-black text-[#F6C76A] uppercase">
                        1. ทีมเลือกหมวด (ROUND {tf.roundIndex}/{tf.pairings.length})
                      </div>
                      <div className="text-lg font-black text-[#FFF6EA] truncate">
                        {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#2A1912]/95 border-2 border-[#C89D54] shadow-lg p-3 flex items-center gap-2.5">
                    <span className="text-3xl">🃏</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-black text-amber-300 uppercase">
                        2. ทีมถือคำตอบ (จำ 60 วิ)
                      </div>
                      <div className="text-lg font-black text-[#FFF6EA] truncate">
                        {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#16271C]/95 border-2 border-[#C89D54] shadow-lg p-3 flex items-center gap-2.5">
                    <span className="text-3xl">🔀</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-black text-emerald-300 uppercase">
                        3. ทีมต้องไปเรียงหน้าเวที
                      </div>
                      <div className="text-lg font-black text-[#FFF6EA] truncate">
                        {getDisplayTeamLabel(sortingTeam, sortingTeamId)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#3B151D]/95 border-2 border-[#C89D54] shadow-lg p-3 flex items-center gap-2.5">
                    <span className="text-3xl">😈</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-black text-rose-300 uppercase">
                        4. ทีมแกล้ง / กด SHUFFLE
                      </div>
                      <div className="text-lg font-black text-[#FFF6EA] truncate">
                        {spectatorTeamIds
                          .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                          .join(' • ')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* TOPIC_SELECT / ACTION Status Area */}
                {(tf.phase === 'TOPIC_SELECT' || tf.phase === 'ACTION') && (
                  <div className="flex-1 rounded-3xl bg-[#1E1418]/92 border-[3px] border-[#C89D54] shadow-[0_14px_40px_rgba(0,0,0,0.65)] p-6 flex flex-col items-center justify-center text-center gap-4">
                    {tf.phase === 'TOPIC_SELECT' ? (
                      <>
                        <div className="text-4xl">🎁</div>
                        <div className="text-2xl md:text-3xl font-black text-[#F6C76A]">
                          {getDisplayTeamLabel(sortingTeam, sortingTeamId)} กำลังเลือกหมวดของเล่นผีสิง...
                        </div>
                        <div className="flex flex-col gap-2.5 w-full max-w-3xl mx-auto mt-1 text-left">
                          {datasets.map((ds, dIdx) => {
                            const used = tf.usedDatasetIds.includes(ds.id);
                            return (
                              <div
                                key={ds.id}
                                className={`px-4 py-3 rounded-2xl border-2 flex items-center justify-between gap-3 transition ${
                                  used
                                    ? 'bg-[#120D0D]/60 border-[#4A3D5E]/40 text-[#9485A8] opacity-55 line-through'
                                    : 'bg-[#3B2430]/95 border-[#C89D54] text-[#FFF6EA] shadow-md'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="w-8 h-8 rounded-xl bg-[#F6C76A] text-[#120D0D] font-mono font-black text-sm flex items-center justify-center shrink-0">
                                    #{dIdx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-base md:text-lg font-black truncate">
                                      {ds.title}
                                    </div>
                                    <div className="text-xs font-bold text-[#F6C76A]/90 truncate">
                                      {ds.direction}
                                    </div>
                                  </div>
                                </div>
                                {used && (
                                  <span className="px-2.5 py-1 rounded-lg bg-[#120D0D] text-[#B8A9C9] text-xs font-black shrink-0">
                                    ใช้แล้ว
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <>
                        {activeDs?.imageUrl ? (
                          <img
                            src={activeDs.imageUrl}
                            alt={activeDs.title}
                            className="max-h-44 rounded-2xl border-2 border-[#C89D54] object-contain shadow-xl"
                          />
                        ) : (
                          <div className="text-5xl animate-bounce">⚙️</div>
                        )}
                        <div className="text-3xl font-black text-[#F6C76A]">
                          {getDisplayTeamLabel(sortingTeam, sortingTeamId)} กำลังเรียงลำดับหน้าเวที!
                        </div>
                        <div className="text-base font-bold text-[#F3E8D2] max-w-2xl">
                          ข้อมูลทั้งหมดถูกซ่อนเป็นความลับบนมือถือของ{' '}
                          <span className="text-amber-300 font-black">
                            {getDisplayTeamLabel(holdingTeam, holdingTeamId)}
                          </span>{' '}
                          • ทีมแกล้งสามารถกดปุ่ม{' '}
                          <span className="text-rose-400 font-black">SHUFFLE!</span>{' '}
                          ({tf.shuffleDurationSeconds || GAME3_SHUFFLE_DURATION} วิ) ได้ก่อน 15 วินาทีสุดท้าย
                        </div>
                        {tf.lastShuffleTeamId && (
                          <div className="px-4 py-1.5 rounded-full bg-[#4A0E17] border-2 border-[#F6C76A] text-[#F6C76A] text-sm font-black">
                            ⚡ รอบนี้ {getDisplayTeamLabel(teams[tf.lastShuffleTeamId], tf.lastShuffleTeamId)} กด SHUFFLE สลับการ์ดไปแล้ว!
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* REVEAL_JUDGE Left-to-Right Cards */}
                {tf.phase === 'REVEAL_JUDGE' && (
                  <div className="flex-1 flex flex-col justify-between gap-4">
                    {activeDs?.imageUrl && (
                      <div className="flex justify-center">
                        <img
                          src={activeDs.imageUrl}
                          alt={activeDs.title}
                          className="max-h-36 rounded-2xl border-2 border-[#C89D54] object-contain shadow-lg"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      {tf.revealSlots.map((slot, idx) => {
                        const isCorrect = slot.verdict === 'CORRECT';
                        const isWrong = slot.verdict === 'WRONG';
                        const isSpotlight = Boolean(slot.isMystery && tf.mysterySpotlightActive);
                        return (
                          <div
                            key={`${slot.itemId}-${idx}`}
                            className={`rounded-2xl border-[3px] transition-all flex flex-col justify-between text-center ${
                              tf.revealSlots.length > 6 ? 'p-3 min-h-[140px]' : 'p-4 min-h-[170px]'
                            } ${
                              isCorrect
                                ? 'bg-emerald-950/90 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.45)]'
                                : isWrong
                                ? 'bg-[#4A0E17]/95 border-red-400 shadow-[0_0_25px_rgba(239,68,68,0.45)]'
                                : isSpotlight
                                ? 'bg-[#3B2430] border-[#F6C76A] shadow-[0_0_35px_rgba(246,199,106,0.75)] scale-[1.03]'
                                : 'bg-[#2B1B24]/95 border-[#C89D54]/60'
                            }`}
                          >
                            <div className="text-xs font-mono font-black text-[#F6C76A]">
                              ลำดับที่ #{idx + 1}
                            </div>

                            {slot.revealed ? (
                              <div className="my-auto space-y-1">
                                {slot.isMystery && (
                                  <div className="inline-block px-2 py-0.5 rounded bg-[#F6C76A] text-[#120D0D] text-[10px] font-black">
                                    ✨ ตัวปริศนา ???
                                  </div>
                                )}
                                <div className="text-base font-black text-[#FFF6EA] leading-tight">
                                  {slot.label}
                                </div>
                                <div className="text-sm font-mono font-extrabold text-[#F6C76A]">
                                  ({slot.realValue})
                                </div>
                              </div>
                            ) : (
                              <div className="my-auto space-y-1">
                                <div className="text-4xl font-black text-[#F6C76A]">
                                  {slot.isMystery ? '❓' : '🎁'}
                                </div>
                                <div className="text-xs font-black text-[#FFF6EA] mt-1">
                                  {slot.isMystery
                                    ? `... ${activeDs?.unitLabel || 'หน่วย'}`
                                    : 'รอตรวจคำตอบ'}
                                </div>
                              </div>
                            )}

                            <div className="mt-2">
                              {isCorrect && (
                                <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-500 text-black text-xs font-black">
                                  ✓ ถูก!
                                </span>
                              )}
                              {isWrong && (
                                <span className="inline-block px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-black">
                                  ✗ ผิด (-100 ฿)
                                </span>
                              )}
                              {!slot.verdict && (
                                <span className="inline-block px-2 py-0.5 rounded bg-[#120D0D]/80 text-[#C8B9DC] text-[11px] font-bold">
                                  {isSpotlight ? '🔍 กำลังเปิดไฟ...' : 'ยังไม่ตัดสิน'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {round.status === 'REVEALED' && (
                      <div className="rounded-3xl bg-[#1E1418]/95 border-[3px] border-[#F6C76A] p-4 flex flex-wrap items-center justify-around gap-4 text-center shadow-xl">
                        <div>
                          <div className="text-xs font-bold text-[#C8B9DC]">จำนวนข้อผิด</div>
                          <div className="text-2xl font-black text-[#FFF6EA]">
                            {errorsCount} ข้อ
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-emerald-300">
                            ทีมเรียง ({getDisplayTeamLabel(sortingTeam, sortingTeamId)})
                          </div>
                          <div className="text-2xl font-black text-[#F6C76A]">
                            {errorsCount === 0
                              ? '+800 ฿ (Perfect!)'
                              : `-${errorsCount * 100} ฿`}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-amber-300">
                            ทีมถือ ({getDisplayTeamLabel(holdingTeam, holdingTeamId)})
                          </div>
                          <div className="text-2xl font-black text-[#FFF6EA]">
                            {errorsCount === 0
                              ? '+300 ฿'
                              : '0 ฿ • 💀 ติดคำสาป (-1 ❤️ เกม 4)'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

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
          )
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
      {round.gameStage === 'FINALE' &&
        (() => {
          const finaleRanked = computeFinaleSharedRanking(state);
          return (
            <div className="fixed inset-0 z-40 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 overflow-y-auto">
              <div className="max-w-4xl w-full rounded-3xl bg-black border-4 border-amber-400 shadow-[0_0_90px_rgba(245,158,11,0.35)] p-8 md:p-12 space-y-8">
                <div className="text-center space-y-2 border-b-2 border-slate-800 pb-6">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400 text-black text-sm font-black uppercase tracking-widest">
                    <Crown className="w-5 h-5" /> FINAL RANKINGS • THE KRAMPUS EVE
                  </div>
                  <h2 className="text-4xl md:text-6xl font-black text-white tracking-tight">
                    สรุปอันดับผลการแข่งขันสุดท้าย
                  </h2>
                </div>

                <div className="space-y-4">
                  {finaleRanked.map(({ team, rank, ordinalLabel }) => {
                    const isChampion = rank === 1;
                    return (
                      <div
                        key={team.id}
                        className={`flex items-center justify-between gap-6 p-6 rounded-3xl border-4 transition-all ${
                          isChampion
                            ? 'bg-gradient-to-r from-amber-950/90 via-slate-900 to-black border-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.4)] scale-[1.01]'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-6 min-w-0">
                          <div
                            className={`px-3 min-w-[5rem] h-20 rounded-2xl font-mono font-black text-xl md:text-2xl flex items-center justify-center border-4 shrink-0 whitespace-nowrap ${
                              isChampion
                                ? 'bg-amber-400 text-black border-white'
                                : rank === 2
                                ? 'bg-slate-300 text-slate-950 border-white'
                                : rank === 3
                                ? 'bg-amber-700 text-white border-amber-400'
                                : 'bg-slate-900 text-slate-300 border-slate-700'
                            }`}
                          >
                            {ordinalLabel}
                          </div>
                          <TeamSouthParkAvatar
                            slotNumber={team.number}
                            className="w-16 h-16 md:w-20 md:h-20 shrink-0"
                          />
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-4xl md:text-5xl shrink-0">{team.icon}</span>
                            <span className="text-3xl md:text-5xl font-black text-white truncate">
                              {team.name}
                            </span>
                          </div>
                        </div>

                        {isChampion && (
                          <span className="px-5 py-2 rounded-2xl bg-amber-400 text-black font-black text-lg md:text-xl uppercase shrink-0">
                            🏆 CHAMPION
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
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

      {/* Tiny unobtrusive safety watermark when running Demo Rehearsal Mode */}
      {state.gameMode === 'demo' && (
        <div
          className="fixed bottom-2 right-3 z-40 pointer-events-none select-none px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono font-black tracking-widest text-amber-300/75"
          aria-label="Demo Mode Watermark"
        >
          DEMO
        </div>
      )}
    </div>
    </div>
  );
};
