import { FINALE, ROOM2_PART_NAMES, STAIRS_LABEL, getRoom4Label } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPollMineTargetText, isPollMineWaitMode } from '../logic/pollMine';
import { FUNNY_TEAM_NAMES } from '../data/teamNames';
import { findTeamUsingName, rollTeamName } from '../logic/teamName';
import { createPortal } from 'react-dom';
import { GothicWineChalice } from '../components/GothicWineChalice';
import {
  CheckCircle2,
  Clock,
  Delete,
  Lock,
  RefreshCw,
  Sparkles,
  Bell,
  Trophy,
  Swords,
  Gavel,
  Shield,
  Skull,
  Loader2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useGame, storeTeamSessionToken, getStoredTeamSessionToken } from '../context/GameContext';
import {
  BLACK_MARKET_ITEMS,
  CURSE_CATALOG,
  DOOR_LABELS,
  TEAM_ORDER,
  getActiveTeamIds,
  getChronoNetTraps,
  getChronoSliderStep,
  getChronoTrapsReceived,
  getSuggestedSafeRange,
} from '../data/initialData';
import {
  computeFinaleSharedRanking,
  computeTeamRoundCoinDelta,
  getAnswerOutcomeFeedbackStyle,
  getDisplayTeamLabel,
  getPlayerRulesForRound,
  shouldShowQuestionOnPlayerScreen,
} from '../logic/adminFlowLogic';
import { STORY_SLIDES } from '../data/storySlides';
import {
  GAME3_BASE_REWARD,
  GAME3_BLACKOUT_LOCKOUT_SECONDS,
  getToyFactoryPrepSeconds,
  getToyFactoryRoundScore,
  getToyFactoryTimerStage,
  TOY_FACTORY_PREP_SECONDS,
  isToyFactoryBlackoutActive,
  isToyFactoryPeekWindowOpen,
  isToyFactoryWildcard,
  shouldMaskPlayClockForBlackout,
  shouldMountToyFactoryItems,
} from '../logic/toyFactoryLogic';
import {
  CHRONO_WHEEL_WEDGES,
  computeChronoSliderBounds,
  formatChronoValue,
  getChronoBrutalEventMeta,
  CHRONO_EVENT_EXPLAIN_DELAY_MS,
  CHRONO_EVENT_SPIN_MS,
  isTeamRichestRank1,
  resolveChronoUnitMeta,
  snapChronoYearToGrid,
} from '../logic/chronoLogic';
import { formatMemberTag, normalizeTeamMembers } from '../logic/rosterLogic';
import {
  AMIDAKUJI_ROWS,
  AMIDAKUJI_SPECTATOR_COLS,
  canPlaceAmidakujiRung,
  getCombinedAmidakujiRungs,
  traceAmidakujiPath,
} from '../logic/amidakuji';
import { getRoundForTeam } from '../logic/extraTime';
import { cleanPart2ClueText, getPart2EligibleIndices, getPart2QuestionByIndex, getPart2Statements } from '../logic/game4';
import { getQuestionsForMode } from '../logic/questionModeLogic';
import { KRAMPUS_SPRITES, KrampusPose, resolveKrampusWithUrgency } from '../utils/krampusSprites';
import { LastManShopItemId, TeamId, TeamMember } from '../types/game';
import { CountdownTimer } from '../components/CountdownTimer';
import { TeamSouthParkAvatar } from '../components/SouthParkArt';
import { SafeActionButton, useSafeClick } from '../components/SafeActionButton';
import { MobileMansionDoorButton } from '../components/MansionDoorCard';
import { GiftBox, pickBoxColor } from '../components/manor/GiftBox';
import { ExtraTimeBuyCard } from '../components/ExtraTimeBuyCard';
import { Game3PayoutTable } from '../components/Game3PayoutTable';
import { Game3SaboteurSortBoard } from '../components/Game3SaboteurSortBoard';
import { Dice3DCube } from '../components/Dice3DCube';
import { DarevoteTrollWheel } from '../components/DarevoteTrollWheel';
import { GAME4_ASSETS } from '../config/game4Assets';
import { useScreenWakeLock } from '../utils/useScreenWakeLock';

/** Matches the A/B/C labels that the projector shows on staircase questions. */
const toPart2Letter = (num: number): string => ['A', 'B', 'C'][num - 1] ?? String(num);

export const TeamController: React.FC = () => {
  useScreenWakeLock(true);
  const {
    state,
    isConnected,
    pendingActions,
    actionSyncError,
    clearActionSyncError,
    syncStalled,
    requestManualSync,
    getAuthoritativeNow,
    registerTeam,
    submitTeamAnswer,
    pressTeamBuzzer,
    bailoutNiceShield,
    submitSnakeDraftPick,
    submitPollMinePick,
    spinChronoWheel,
    placeChronoTraps,
    claimChronoYear,
    selectToyFactoryDataset,
    triggerToyFactoryBlackout,
    submitToyFactorySaboteurSort,
    lmsSoulSacrifice,
    lmsMiseryPull,
    lmsBuyItem,
    lmsMinigameAction,
    lmsUseJetpack,
    sendPlayerHeartbeat,
  } = useGame();
  // Read ?team=1..4 & ?token=XXXXXX from URL query parameter or localStorage
  // Strict team-lock: players cannot switch from Team A to Team B by editing ?team= in the URL.
  const initialUrlAuth = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('team');
    const urlToken = params.get('token');
    let resolvedTid: TeamId | null = null;
    if (tParam === '1' || tParam === 'team1') resolvedTid = 'team1';
    else if (tParam === '2' || tParam === 'team2') resolvedTid = 'team2';
    else if (tParam === '3' || tParam === 'team3') resolvedTid = 'team3';
    else if (tParam === '4' || tParam === 'team4') resolvedTid = 'team4';

    let saved: TeamId | null = null;
    try {
      const raw = localStorage.getItem('krampus_selected_team') as TeamId | null;
      if (raw && TEAM_ORDER.includes(raw)) saved = raw;
    } catch {
      // ignore
    }

    if (resolvedTid) {
      const hasTokenForTarget = Boolean(urlToken?.trim()) || Boolean(getStoredTeamSessionToken(resolvedTid));
      const lockedToOtherTeam = Boolean(saved && saved !== resolvedTid && getStoredTeamSessionToken(saved));
      if (!hasTokenForTarget || (lockedToOtherTeam && !urlToken?.trim())) {
        return { resolvedTeamId: saved, deniedTarget: resolvedTid };
      }

      try {
        localStorage.setItem('krampus_selected_team', resolvedTid);
      } catch {
        // ignore
      }
      if (urlToken) {
        storeTeamSessionToken(resolvedTid, urlToken);
        params.delete('token');
        const cleanQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
        try {
          window.history.replaceState({}, '', cleanUrl);
        } catch {
          // ignore
        }
      }
      return { resolvedTeamId: resolvedTid, deniedTarget: null as TeamId | null };
    }

    return { resolvedTeamId: saved, deniedTarget: null as TeamId | null };
  }, []);

  const [accessDeniedTarget, setAccessDeniedTarget] = useState<TeamId | null>(initialUrlAuth.deniedTarget);
  const [selectedTeamId, setSelectedTeamId] = useState<TeamId | null>(initialUrlAuth.resolvedTeamId);

  const { teams, submissions = {}, buzzerQueue = [] } = state;
  const round = getRoundForTeam(state.round, selectedTeamId);

  const [, setUrgentTick] = useState<number>(0);
  useEffect(() => {
    if (
      round.status !== 'ACTIVE' ||
      round.isTimerRunning === false ||
      typeof round.timerEndAt !== 'number' ||
      round.timerEndAt <= 0
    ) {
      return;
    }
    setUrgentTick((t) => t + 1);
    const id = setInterval(() => setUrgentTick((t) => t + 1), 200);
    return () => clearInterval(id);
  }, [round.status, round.isTimerRunning, round.timerEndAt]);

  const urgentSecLeft =
    round.status === 'ACTIVE' &&
    round.isTimerRunning !== false &&
    typeof round.timerEndAt === 'number' &&
    round.timerEndAt > 0
      ? Math.max(0, Math.ceil((round.timerEndAt - getAuthoritativeNow()) / 1000))
      : null;
  const isTrapPlacementPhase =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    (round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE' || round.chronoPhase === 'TRAP_PLACEMENT');
  const mobileDur = round.durationSeconds || 30;
  const mobileUrgentThreshold =
    round.gameStage === 'TRIVIA_MURDER' || isTrapPlacementPhase
      ? 10
      : mobileDur <= 20
      ? 5
      : mobileDur <= 30
      ? 8
      : 10;
  const showMobileUrgentBorder =
    urgentSecLeft !== null && urgentSecLeft > 0 && urgentSecLeft <= mobileUrgentThreshold;
  const isPlayUrgent = Boolean(
    round.status === 'ACTIVE' &&
      round.isTimerRunning !== false &&
      urgentSecLeft !== null &&
      urgentSecLeft <= 10
  );
  const isG4TimerExpired =
    round.gameStage === 'TRIVIA_MURDER' &&
    (round.status !== 'ACTIVE' ||
      (round.isTimerRunning !== false &&
        typeof round.timerEndAt === 'number' &&
        urgentSecLeft === 0));

  const [showGame3ImageModal, setShowGame3ImageModal] = useState(false);

  // Realtime Presence Heartbeat (~5s + visibilitychange)
  useEffect(() => {
    if (!selectedTeamId || accessDeniedTarget) return;
    sendPlayerHeartbeat(selectedTeamId);
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendPlayerHeartbeat(selectedTeamId);
      }
    }, 5000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        sendPlayerHeartbeat(selectedTeamId);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [selectedTeamId, accessDeniedTarget, sendPlayerHeartbeat]);

  // Sub-GM Registration form state
  const [isEditingRegistration, setIsEditingRegistration] = useState<boolean>(false);
  const [regSlotId, setRegSlotId] = useState<TeamId>(() => selectedTeamId || 'team1');
  const [regTeamName, setRegTeamName] = useState<string>('');
  const [regTeamMotto, setRegTeamMotto] = useState<string>('');
  const [regTeamIcon, setRegTeamIcon] = useState<string>('🛡️');
  const [regTeamMembers, setRegTeamMembers] = useState<TeamMember[]>([]);
  const [newMemberName, setNewMemberName] = useState<string>('');
  const [newMemberDept, setNewMemberDept] = useState<string>('');
  const [newMemberYear, setNewMemberYear] = useState<string>('');
  const lastSyncedRosterVersionRef = useRef<number>(-1);
  const hasLocalMemberEditsRef = useRef<boolean>(false);
  const [rulesDrawerOpen, setRulesDrawerOpen] = useState<boolean>(false);
  const [confirmDoorKey, setConfirmDoorKey] = useState<string | null>(null);
  const [confirmedDatasetId, setConfirmedDatasetId] = useState<string | null>(null);
  const [dismissedBrutalEventKey, setDismissedBrutalEventKey] = useState<string | null>(null);
  const [revealedBrutalEventKey, setRevealedBrutalEventKey] = useState<string | null>(null);

  const brutalEventPopupKey =
    round.gameStage === 'TIMEJINX' &&
    round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
    round.chronoActiveEvent &&
    round.chronoEventDrawnAt
      ? `${round.chronoActiveEvent}-${round.chronoEventDrawnAt}`
      : null;

  useEffect(() => {
    if (!brutalEventPopupKey || !round.chronoEventDrawnAt) {
      setRevealedBrutalEventKey(null);
      return;
    }
    const elapsed = Date.now() - round.chronoEventDrawnAt;
    const waitMs = Math.max(
      0,
      (round.chronoEventSettleMs ?? CHRONO_EVENT_SPIN_MS) + CHRONO_EVENT_EXPLAIN_DELAY_MS - elapsed
    );
    if (waitMs === 0) {
      setRevealedBrutalEventKey(brutalEventPopupKey);
      return;
    }
    const timer = setTimeout(() => {
      setRevealedBrutalEventKey(brutalEventPopupKey);
    }, waitMs);
    return () => clearTimeout(timer);
  }, [brutalEventPopupKey, round.chronoEventDrawnAt, round.chronoEventSettleMs]);

  const popupBrutalEvent = brutalEventPopupKey
    ? getChronoBrutalEventMeta(round.chronoActiveEvent)
    : null;
  const showBrutalEventPopup = Boolean(
    brutalEventPopupKey &&
      popupBrutalEvent &&
      revealedBrutalEventKey === brutalEventPopupKey &&
      dismissedBrutalEventKey !== brutalEventPopupKey
  );
  const [privateSpinRevealedRoundId, setPrivateSpinRevealedRoundId] = useState<string | null>(null);

  const incomingRosterVersion = state.rosterVersion || 0;
  const targetRegTid = selectedTeamId || regSlotId;
  const targetRegTeam = teams[targetRegTid];
  const targetRegMembersJson = JSON.stringify(
    normalizeTeamMembers(targetRegTeam || teams.team1, state.defaultRosters?.[targetRegTid])
  );

  useEffect(() => {
    const t = teams[targetRegTid];
    if (!t) return;
    setRegSlotId(targetRegTid);
    setRegTeamName(t.isRegistered ? t.name : '');
    setRegTeamMotto(t.motto || 'แก๊งเด็กดื้อท้าชนครามปุส!');
    setRegTeamIcon(t.icon || '🛡️');
    setRegTeamMembers(normalizeTeamMembers(t, state.defaultRosters?.[targetRegTid]));
    lastSyncedRosterVersionRef.current = incomingRosterVersion;
    hasLocalMemberEditsRef.current = false;
  }, [targetRegTid]);

  // Overwrite local /play registration member list immediately whenever Host updates rosterVersion or team members
  useEffect(() => {
    const t = teams[targetRegTid];
    if (!t) return;
    const versionChanged = incomingRosterVersion !== lastSyncedRosterVersionRef.current;
    if (versionChanged || !hasLocalMemberEditsRef.current) {
      setRegTeamMembers(normalizeTeamMembers(t, state.defaultRosters?.[targetRegTid]));
      lastSyncedRosterVersionRef.current = incomingRosterVersion;
      if (versionChanged) {
        hasLocalMemberEditsRef.current = false;
      }
    }
  }, [incomingRosterVersion, targetRegMembersJson, targetRegTid]);

  // Local draft inputs before pressing Confirm
  const [draftChoice, setDraftChoice] = useState<string | null>(null);
  const [draftYear, setDraftYear] = useState<string>('');
  const [draftSecretNum, setDraftSecretNum] = useState<number | null>(null);
  const [draftWager, setDraftWager] = useState<string>('100');
  const [draftQuixortOutcome, setDraftQuixortOutcome] = useState<'PASS' | 'FAIL'>('PASS');

  // Game 1 ("The 8 Doors of Krampus") specific drafts
  const [draftAuctionBid, setDraftAuctionBid] = useState<number>(100);
  const [draftSideBet, setDraftSideBet] = useState<'SAFE' | 'FAIL' | null>(null);
  const [draftRank1Door, setDraftRank1Door] = useState<string | null>(null);
  const [draftRank8Door, setDraftRank8Door] = useState<string | null>(null);
  const [activePolaritySlot, setActivePolaritySlot] = useState<'RANK1' | 'RANK8'>('RANK1');

  // Game 2 ("THE CHRONO CRUSH") specific drafts
  const [draftSliderYear, setDraftSliderYear] = useState<number>(2000);
  const [draftParity, setDraftParity] = useState<'EVEN' | 'ODD'>('EVEN');
  const [draftTrapAllocations, setDraftTrapAllocations] = useState<Partial<Record<TeamId, number>>>({});
  const [draftShieldsToActivate, setDraftShieldsToActivate] = useState<number>(0);

  // Game 3 ("THE TOY FACTORY CHAOS") live timer, Hold-to-Reveal & Anti-Screenshot focus guard
  const [toyNowMs, setToyNowMs] = useState<number>(() => getAuthoritativeNow());
  const [isHoldingToyReveal, setIsHoldingToyReveal] = useState<boolean>(false);
  const [isWindowFocused, setIsWindowFocused] = useState<boolean>(() =>
    typeof document !== 'undefined' ? !document.hidden : true
  );

  // Game 4 ("THE LAST MAN STANDING") Black Market & Amidakuji state
  const [lmsPendingTargetItem, setLmsPendingTargetItem] = useState<LastManShopItemId | null>(null);
  const [lmsShopBusy, setLmsShopBusy] = useState<boolean>(false);
  const [lmsPoisonPicks, setLmsPoisonPicks] = useState<number[]>([]);
  const [pendingChalicePick, setPendingChalicePick] = useState<number | null>(null);
  const [pendingAmidakujiLane, setPendingAmidakujiLane] = useState<number | null>(null);
  const [pendingAmidakujiRung, setPendingAmidakujiRung] = useState<{ row: number; gap: number } | null>(null);
  const [g4TriviaDraft, setG4TriviaDraft] = useState<string | null>(null);
  const [deathDiceVoteDraft, setDeathDiceVoteDraft] = useState<1 | -1 | null>(null);
  const [dareVoteDraft, setDareVoteDraft] = useState<'SPARE' | 'EXECUTE' | null>(null);
  const [splitStealDraft, setSplitStealDraft] = useState<'SPLIT' | 'STEAL' | null>(null);
  const [splitStealPredictDraft, setSplitStealPredictDraft] = useState<
    'ALL_SPLIT' | 'MIXED' | 'ALL_STEAL' | null
  >(null);
  const [part2Answers, setPart2Answers] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setG4TriviaDraft(null);
    setDeathDiceVoteDraft(null);
    setDareVoteDraft(null);
    setLmsPoisonPicks([]);
    setPendingChalicePick(null);
    setPendingAmidakujiLane(null);
    setPendingAmidakujiRung(null);
    setSplitStealDraft(null);
    setSplitStealPredictDraft(null);
    setPart2Answers({});
  }, [
    round.id,
    round.lastMan?.part1Round,
    round.lastMan?.part2QuestionIndex,
    round.lastMan?.phase,
    round.lastMan?.activeMinigame,
  ]);
  const isToyFactoryActive = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  /** Roles are out, but the Host has not let the sorting team pick a box yet */
  const isToyFactoryRoleCall =
    isToyFactoryActive &&
    round.status === 'IDLE' &&
    !round.briefingOpen &&
    (round.toyFactory?.phase === 'ROLE_ANNOUNCE' || round.toyFactory?.phase === 'TOPIC_SELECT');
  useEffect(() => {
    if (!isToyFactoryActive) return;
    setToyNowMs(getAuthoritativeNow());
    const id = setInterval(() => setToyNowMs(getAuthoritativeNow()), 100);
    return () => clearInterval(id);
  }, [isToyFactoryActive, getAuthoritativeNow]);

  // Reset Hold-to-Reveal whenever Toy Factory phase or timer window changes
  useEffect(() => {
    setIsHoldingToyReveal(false);
  }, [round.toyFactory?.phase, round.toyFactory?.prepEndsAt]);

  // Anti-Screenshot web deterrents: immediately hide/unmount item text on window blur or visibilitychange
  useEffect(() => {
    const handleBlur = () => {
      setIsHoldingToyReveal(false);
      setIsWindowFocused(false);
    };
    const handleFocus = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        setIsWindowFocused(true);
      }
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        setIsHoldingToyReveal(false);
        setIsWindowFocused(false);
      } else {
        setIsWindowFocused(true);
      }
    };
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pagehide', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pagehide', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const tf = round.toyFactory;
    const activePairing = tf ? tf.pairings[tf.roundIndex - 1] || tf.pairings[0] : null;
    if (
      round.gameStage === 'QUIXORT' &&
      tf?.blackoutEndAt &&
      Date.now() < tf.blackoutEndAt &&
      activePairing &&
      selectedTeamId === activePairing.sortingTeamId &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate([250, 100, 250, 100, 450]);
    }
  }, [round.gameStage, round.toyFactory?.blackoutEndAt, selectedTeamId]);

  // A draft survives the clock running out, so a team that buys extra time carries on from it
  const draftStage = round.status === 'LOCKED' ? 'ACTIVE' : round.status;
  // Reset local drafts whenever round ID, sub-round, or status changes
  useEffect(() => {
    setDraftChoice(null);
    setDraftYear('');
    setDraftSecretNum(null);
    setDraftWager('100');
    setDraftQuixortOutcome('PASS');
    setDraftAuctionBid(100);
    setDraftSideBet(null);
    setDraftRank1Door(null);
    setDraftRank8Door(null);
    setActivePolaritySlot('RANK1');
    const bounds = computeChronoSliderBounds(
      round,
      selectedTeamId || 'team1'
    );
    setDraftSliderYear(bounds.defaultYear);
    setDraftTrapAllocations({});
    setDraftShieldsToActivate(0);
  }, [
    round.id,
    round.presetId,
    round.eightDoorsSubRound,
    round.auctionIteration,
    round.chronoSubRound,
    round.chronoPhase,
    draftStage,
    selectedTeamId,
  ]);

  const handleSelectTeam = (tid: TeamId) => {
    setSelectedTeamId(tid);
    localStorage.setItem('krampus_selected_team', tid);
    const num = teams[tid].number;
    const url = new URL(window.location.href);
    url.searchParams.set('team', String(num));
    window.history.replaceState({}, '', url.toString());
  };

  const teamRank = useMemo(() => {
    if (!selectedTeamId) return 1;
    if (state.round.gameStage === 'FINALE') {
      // Coins are spent on the staircase, so the finale ranks teams by the race. Stay quiet
      // until the projector has announced everyone.
      if ((state.round.finaleRevealStep ?? 0) < 4) return null;
      return computeFinaleSharedRanking(state).find((e) => e.team.id === selectedTeamId)?.rank ?? null;
    }
    const sorted = TEAM_ORDER.map((id) => teams[id]).sort((a, b) => b.coins - a.coins);
    return sorted.findIndex((t) => t.id === selectedTeamId) + 1;
  }, [state, teams, selectedTeamId]);

  // Derive pending actions & submission lock state for reliable optimistic UI + 2s ACK/Retry
  const allPendingActions = useMemo(() => Object.values(pendingActions), [pendingActions]);
  const pendingRegistration = useMemo(
    () =>
      allPendingActions.find(
        (p) =>
          p.type === 'REGISTER_TEAM' &&
          (p.teamId === regSlotId || p.teamId === selectedTeamId)
      ) || null,
    [allPendingActions, regSlotId, selectedTeamId]
  );
  const teamPendingActions = useMemo(
    () => (selectedTeamId ? allPendingActions.filter((p) => p.teamId === selectedTeamId) : []),
    [allPendingActions, selectedTeamId]
  );
  const pendingSubmission = useMemo(
    () =>
      teamPendingActions.find(
        (p) =>
          p.type === 'SUBMIT_ANSWER' ||
          p.type === 'PLACE_CHRONO_TRAPS' ||
          p.type === 'CLAIM_CHRONO_YEAR'
      ) || null,
    [teamPendingActions]
  );
  const pendingBuzzer = useMemo(
    () => teamPendingActions.find((p) => p.type === 'PRESS_BUZZER') || null,
    [teamPendingActions]
  );
  const activeOtherPending = useMemo(
    () =>
      teamPendingActions.find(
        (p) =>
          p.type !== 'REGISTER_TEAM' &&
          p.type !== 'SUBMIT_ANSWER' &&
          p.type !== 'PLACE_CHRONO_TRAPS' &&
          p.type !== 'CLAIM_CHRONO_YEAR' &&
          p.type !== 'PRESS_BUZZER'
      ) || null,
    [teamPendingActions]
  );
  const isAnyActionPending = teamPendingActions.length > 0;
  const pendingEditConfirmRef = useRef<boolean>(false);
  const rolledNamesRef = useRef<string[]>([]);

  useEffect(() => {
    if (pendingEditConfirmRef.current && !pendingRegistration) {
      pendingEditConfirmRef.current = false;
      if (!actionSyncError) {
        setIsEditingRegistration(false);
      }
    }
  }, [pendingRegistration, actionSyncError]);

  // Guarded registration submit handler (prevents Enter-key or double-click multi-fire)
  const [safeSubmitRegistration, isSubmittingReg] = useSafeClick(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (pendingRegistration) return;
      const activeSlotTeam = teams[regSlotId];
      if (state.isProfileLocked) {
        // Late join: names are locked, so send the team's current profile unchanged
        if (!activeSlotTeam.isRegistered) {
          registerTeam(regSlotId, activeSlotTeam.name, activeSlotTeam.icon, activeSlotTeam.motto);
        }
        handleSelectTeam(regSlotId);
        setIsEditingRegistration(false);
        return;
      }
      if (findTeamUsingName(teams, regTeamName, regSlotId)) return;
      const finalName =
        regTeamName.trim() || `Team ${activeSlotTeam.number} (${activeSlotTeam.name.split(' ')[0]})`;
      const trimmedMembers = regTeamMembers
        .filter((m) => m.name.trim().length > 0)
        .slice(0, 15);
      const parsedRoster = trimmedMembers.map((m) => m.name.trim());
      const wasAlreadyRegistered = Boolean(activeSlotTeam.isRegistered);
      registerTeam(
        regSlotId,
        finalName,
        regTeamIcon,
        regTeamMotto.trim() || 'ข้าไม่กลัวหรอก!',
        parsedRoster,
        trimmedMembers
      );
      if (wasAlreadyRegistered) {
        pendingEditConfirmRef.current = true;
      } else {
        handleSelectTeam(regSlotId);
        setIsEditingRegistration(false);
      }
    },
    { cooldownMs: 500, preventDefault: true, stopPropagation: true }
  );

  // ==============================================================
  // 0. STRICT TEAM-LINK LOCK SCREEN (Prevent URL switching Team A -> Team B)
  // ==============================================================
  if (accessDeniedTarget && state.gameMode !== 'demo') {
    const ownTeamLabel = selectedTeamId ? `Team ${teams[selectedTeamId]?.number ?? ''}` : null;
    const targetNum = teams[accessDeniedTarget]?.number ?? accessDeniedTarget.replace('team', '');
    return (
      <div className="min-h-[100dvh] w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full rounded-3xl bg-[#1E1418] border-[3px] border-[#C89D54] p-7 shadow-2xl space-y-4">
          <div className="text-5xl">🔒</div>
          <h1 className="font-manor-display text-2xl font-black text-[#F6C76A]">
            นี่ไม่ใช่ทีมของเจ้า! ห้ามเข้า Team {targetNum}
          </h1>
          <p className="text-sm font-bold text-[#F3E8D2]/90 leading-relaxed">
            จะแอบเข้าทีมอื่นเหรอ? ข้าเห็นนะ~ สแกน QR ของทีมตัวเองแล้วค่อยเข้ามาใหม่
          </p>
          {selectedTeamId && ownTeamLabel && (
            <button
              type="button"
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set('team', String(teams[selectedTeamId].number));
                window.history.replaceState({}, '', url.toString());
                setAccessDeniedTarget(null);
              }}
              className="w-full min-h-[48px] py-3 rounded-2xl bg-[#C89D54] hover:bg-[#F6C76A] text-[#120D0D] font-black text-base cursor-pointer transition"
            >
              ↩️ กลับไป {ownTeamLabel} ของเจ้า
            </button>
          )}
        </div>
      </div>
    );
  }

  const storedTokenForSelected = selectedTeamId ? getStoredTeamSessionToken(selectedTeamId) : null;
  const expectedTokenForSelected = selectedTeamId
    ? state.teamSessionTokens?.[selectedTeamId]
    : null;
  const isDeviceRevokedByAdmin = Boolean(
    state.gameMode !== 'demo' &&
      state.teamTokenLockEnabled &&
      selectedTeamId &&
      storedTokenForSelected &&
      expectedTokenForSelected &&
      storedTokenForSelected !== expectedTokenForSelected
  );

  if (isDeviceRevokedByAdmin) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full rounded-3xl bg-[#1E1418] border-[3px] border-[#C89D54] p-7 shadow-2xl space-y-4">
          <div className="text-5xl">🔓</div>
          <h1 className="font-manor-display text-2xl font-black text-[#F6C76A]">
            เครื่องนี้หมดสิทธิ์เข้าแล้ว
          </h1>
          <p className="text-sm font-bold text-[#F3E8D2]/90 leading-relaxed">
            แอดมินให้เครื่องอื่นเข้าแทนแล้ว ถ้าอยากกลับมา ขอสแกน QR ใหม่จากแอดมินนะ
          </p>
        </div>
      </div>
    );
  }

  if (round.isIntermission) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#120D0D] text-[#FFF6EA] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full rounded-3xl bg-[#1E1418] border-[3px] border-[#C89D54] p-7 shadow-2xl space-y-4">
          <div className="text-5xl animate-bounce">☕</div>
          <h1 className="font-manor-display text-2xl font-black text-[#F6C76A]">
            ข้าขอพักแป๊บ~
          </h1>
          <p className="text-sm font-bold text-[#F3E8D2]/90 leading-relaxed">
            เงินของพวกเจ้ายังอยู่ครบ รอแอดมินเรียกแล้วค่อยกลับมาวิ่งหนีข้าต่อ
          </p>
        </div>
      </div>
    );
  }

  // ==============================================================
  // 1. SUB-GM REGISTRATION & SLOT SELECTION SCREEN (/play)
  // ==============================================================
  const needsRegistration =
    !selectedTeamId || isEditingRegistration || !teams[selectedTeamId]?.isRegistered;

  if (needsRegistration) {
    const activeSlotTeam = teams[regSlotId];
    const isRegNameTaken =
      !state.isProfileLocked && Boolean(findTeamUsingName(teams, regTeamName, regSlotId));
    const iconOptions = ['🛡️', '🎄', '🪙', '❄️', '🦌', '⛄', '🎅', '🐐', '🔔', '🍪'];

    const handlePickSlot = (tid: TeamId) => {
      setRegSlotId(tid);
      const t = teams[tid];
      setRegTeamName(t.isRegistered ? t.name : '');
      setRegTeamMotto(t.motto || 'แก๊งเด็กดื้อท้าชนครามปุส!');
      setRegTeamIcon(t.icon);
      setRegTeamMembers(normalizeTeamMembers(t, state.defaultRosters?.[tid]));
      hasLocalMemberEditsRef.current = false;
    };

    const teamSlotPalette = [
      { color: '#FCA5A5', bar: '#EF4444', glow: 'rgba(239,68,68,0.45)', subtitle: 'อัศวินโค้ทแดง · กลุ่มที่ 1' },
      { color: '#6EE7B7', bar: '#10B981', glow: 'rgba(16,185,129,0.42)', subtitle: 'ผู้พิทักษ์ผ้าพันคอ · กลุ่มที่ 2' },
      { color: '#FDE68A', bar: '#EAB308', glow: 'rgba(234,179,8,0.42)', subtitle: 'ภาคีกวางเรนเดียร์ · กลุ่มที่ 3' },
      { color: '#8CC8F0', bar: '#38BDF8', glow: 'rgba(56,189,248,0.42)', subtitle: 'ทายาทหมวกทรงสูง · กลุ่มที่ 4' },
    ][(Math.max(1, activeSlotTeam.number) - 1) % 4];

    const scrollFieldIntoViewOnMobile = (e: React.FocusEvent<HTMLInputElement>) => {
      const target = e.currentTarget;
      window.setTimeout(() => {
        try {
          target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch {
          // ignore
        }
      }, 220);
    };

    return (
      <div className="play-scroll-viewport min-h-[100dvh] w-full overflow-y-auto overscroll-y-contain bg-[#161221] text-[#FFF6EA] flex flex-col justify-start p-4 pb-28 relative">
        <div
          className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-55"
          style={{ backgroundImage: "url('/assets/art/bg-lobby.webp')" }}
        />
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,12,26,0.88) 0%, rgba(22,18,34,0.84) 48%, rgba(14,10,22,0.96) 100%)',
          }}
        />
        <div className="relative z-10 max-w-md w-full mx-auto pt-1 pb-20 space-y-4">
          {/* Slim Top Bar */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {selectedTeamId && activeSlotTeam.isRegistered ? (
              <button
                type="button"
                onClick={() => setIsEditingRegistration(false)}
                className="inline-flex items-center gap-1 min-h-[40px] pr-2.5 text-sm font-semibold text-[#CBD5E1] hover:text-white touch-manipulation"
              >
                <span>&lt;</span>
                <span>กลับไปหน้าทีม</span>
              </button>
            ) : !selectedTeamId ? (
              <span className="inline-flex items-center gap-1 min-h-[40px] text-sm font-semibold text-[#94A3B8]">
                &lt; เปลี่ยนทีม
              </span>
            ) : (
              <span className="text-xs font-semibold text-[#94A3B8]">หน้าประตูคฤหาสน์</span>
            )}
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
                  syncStalled
                    ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                    : 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40'
                }`}
              >
                <span>{syncStalled ? '🟡' : '🟢'}</span>
                <span>{syncStalled ? 'กำลังตามหาแอดมิน...' : 'เชื่อมต่อแล้ว'}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#F6C76A]/15 text-[#F6C76A] ring-1 ring-[#F6C76A]/40 text-[11px] font-bold">
                ลงชื่อ
              </span>
            </div>
          </div>

          {syncStalled && (
            <div className="rounded-2xl bg-amber-950/90 border border-amber-400/60 p-3 text-xs text-amber-100 flex items-center justify-between gap-2 shadow-lg">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>ยังติดต่อแอดมินไม่ได้</span>
              </div>
              <button
                type="button"
                onClick={requestManualSync}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-400 text-black font-black shrink-0 touch-manipulation"
              >
                ลองใหม่
              </button>
            </div>
          )}
          {actionSyncError && (
            <div className="rounded-2xl bg-red-950/95 border border-red-400/70 p-3 text-xs text-red-100 flex items-center justify-between gap-2 shadow-lg">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
                <span>{actionSyncError}</span>
              </div>
              <button
                type="button"
                onClick={clearActionSyncError}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-red-900 text-red-200 shrink-0 touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Optional Slot Picker ONLY if device is not yet bound to a team */}
          {!selectedTeamId && (
            <div className="rounded-2xl bg-[#241D33]/90 ring-1 ring-white/15 p-3 space-y-2.5">
              <div className="text-xs font-bold text-[#F6C76A] uppercase tracking-wider">
                เจ้าอยู่ทีมไหน?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {TEAM_ORDER.map((tid) => {
                  const t = teams[tid];
                  const isSelected = regSlotId === tid;
                  const isTaken = Boolean(t.isRegistered);
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => handlePickSlot(tid)}
                      className={`min-h-[72px] p-2.5 rounded-xl text-left transition flex flex-col justify-between touch-manipulation ${
                        isSelected
                          ? 'bg-[#3B2A42] ring-2 ring-[#F6C76A]'
                          : 'bg-[#1B1528]/90 ring-1 ring-white/10 hover:ring-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-bold text-[#F6C76A]">TEAM {t.number}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-[#E2E8F0]">
                          {isTaken ? 'มีเจ้าของแล้ว' : 'ว่าง'}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#FFF6EA] truncate mt-1">
                        {isTaken ? t.name : `Team ${t.number}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Hero Character Header */}
          <div className="flex items-end gap-4 px-1 pt-1">
            <div className="relative w-[116px] h-[126px] shrink-0 flex items-end justify-center">
              <div
                aria-hidden="true"
                className="absolute left-1/2 bottom-1 w-[116px] h-[116px] -ml-[58px] rounded-full blur-md"
                style={{ background: `radial-gradient(circle, ${teamSlotPalette.glow} 0%, rgba(0,0,0,0) 72%)` }}
              />
              <TeamSouthParkAvatar
                slotNumber={activeSlotTeam.number}
                className="relative w-[114px] h-[120px] object-contain"
              />
            </div>
            <div className="flex flex-col gap-0.5 pb-2 min-w-0 flex-1">
              <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#CBD5E1]">
                TEAM {activeSlotTeam.number}
              </span>
              <h1
                className="font-manor-display text-2xl font-bold leading-tight truncate"
                style={{ color: teamSlotPalette.color }}
              >
                {activeSlotTeam.isRegistered ? activeSlotTeam.name : `Team ${activeSlotTeam.number}`}
              </h1>
              <span className="text-xs text-[#94A3B8] truncate">{teamSlotPalette.subtitle}</span>
            </div>
          </div>

          {/* Single Sleek Dark-Frosted Registration Card */}
          <form
            onSubmit={safeSubmitRegistration}
            className="rounded-[24px] bg-[#241D33]/92 backdrop-blur-md ring-1 ring-white/15 p-4 space-y-4 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
          >
            {!state.isProfileLocked && (
              <>
                {/* 1. Team Name Field */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="reg-team-name" className="text-xs font-bold text-[#CBD5E1]">
                      ทีมเจ้าชื่ออะไร?
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const rolled = rolledNamesRef.current;
                        const name = rollTeamName(FUNNY_TEAM_NAMES, teams, regSlotId, rolled);
                        if (!name) return;
                        rolledNamesRef.current = rolled.includes(name) ? [name] : [...rolled, name];
                        setRegTeamName(name);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#F6C76A]/15 hover:bg-[#F6C76A]/25 text-[#F6C76A] ring-1 ring-[#F6C76A]/35 text-xs font-bold shrink-0 touch-manipulation"
                    >
                      🎲 สุ่มชื่อกวนๆ
                    </button>
                  </div>
                  <input
                    id="reg-team-name"
                    type="text"
                    maxLength={32}
                    aria-invalid={isRegNameTaken}
                    aria-describedby={isRegNameTaken ? 'reg-team-name-taken' : undefined}
                    value={regTeamName}
                    onFocus={scrollFieldIntoViewOnMobile}
                    onChange={(e) => setRegTeamName(e.target.value)}
                    placeholder={`ชื่อของ Team ${activeSlotTeam.number}...`}
                    className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#181324] ring-1 ring-white/15 focus:ring-2 focus:ring-[#F6C76A] text-[#FFF6EA] placeholder:text-[#7A728A] font-bold text-base focus:outline-none touch-manipulation"
                  />
                  {isRegNameTaken && (
                    <p id="reg-team-name-taken" role="alert" className="text-xs font-bold text-[#FCA5A5]">
                      ชื่อนี้มีทีมอื่นชิงไปแล้ว~ คิดชื่อใหม่มา
                    </p>
                  )}
                </div>

                {/* 2. Optional Slogan Field */}
                <div className="space-y-1.5">
                  <label htmlFor="reg-team-motto" className="block text-xs font-bold text-[#CBD5E1]">
                    คำขู่ประจำทีม (ไม่ใส่ก็ได้)
                  </label>
                  <input
                    id="reg-team-motto"
                    type="text"
                    maxLength={45}
                    value={regTeamMotto}
                    onFocus={scrollFieldIntoViewOnMobile}
                    onChange={(e) => setRegTeamMotto(e.target.value)}
                    placeholder="เช่น แพะอย่างแกน่ะเหรอ จะจับพวกข้าได้!"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#181324] ring-1 ring-white/15 focus:ring-2 focus:ring-[#F6C76A] text-[#FFF6EA] placeholder:text-[#7A728A] font-semibold text-sm focus:outline-none touch-manipulation"
                  />
                </div>
              </>
            )}

            {/* 3. Synced Team Members Pill Cloud */}
            {state.isProfileLocked ? (
              <div className="rounded-2xl bg-[#3A1624] ring-1 ring-[#F6C76A]/50 p-4 text-center space-y-2">
                <div className="text-sm font-black text-[#FFF6EA]">
                  🔒 ประตูปิดแล้ว ข้าไม่ให้เปลี่ยนชื่อ
                </div>
                <p className="text-xs text-[#CBD5E1]">
                  {activeSlotTeam.isRegistered
                    ? 'ชื่อทีมกับรายชื่อเพื่อน แก้ไม่ได้จนกว่าจะจบคืนนี้'
                    : `มาช้านะ แต่ข้ายังให้เข้า ใช้ชื่อ “${activeSlotTeam.name}” กับรายชื่อเดิมไปก่อน`}
                </p>
                {activeSlotTeam.isRegistered && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectTeam(regSlotId);
                      setIsEditingRegistration(false);
                    }}
                    className="w-full min-h-[48px] py-3 rounded-xl bg-[#F6C76A] text-[#1D1528] font-black text-sm"
                  >
                    เข้าไปหน้า {getDisplayTeamLabel(activeSlotTeam)} ➔
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {activeSlotTeam?.subGm?.name && (
                  <div className="px-3 py-2 rounded-xl bg-[#2B1F36] border border-[#F6C76A]/30 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#F6C76A]">🛡️ หัวหน้าทีม (ไม่ลงเล่น)</span>
                    <span className="font-black text-[#FFF6EA]">
                      {activeSlotTeam.subGm.name}
                      {activeSlotTeam.subGm.dept ? ` (${activeSlotTeam.subGm.dept})` : ''}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#CBD5E1]">
                    เหยื่อของข้าในทีมนี้ · {regTeamMembers.length} คน
                  </span>
                </div>
                {(() => {
                  const addMember = () => {
                    const trimmed = newMemberName.trim();
                    if (!trimmed || regTeamMembers.length >= 15) return;
                    const newMember: TeamMember = {
                      id: `${regSlotId}-m-${Date.now().toString(36)}`,
                      name: trimmed,
                      dept: newMemberDept.trim(),
                      year: newMemberYear.trim(),
                    };
                    hasLocalMemberEditsRef.current = true;
                    setRegTeamMembers((prev) => [...prev, newMember]);
                    setNewMemberName('');
                    setNewMemberDept('');
                    setNewMemberYear('');
                  };
                  const removeMember = (idx: number) => {
                    hasLocalMemberEditsRef.current = true;
                    setRegTeamMembers((prev) => prev.filter((_, i) => i !== idx));
                  };
                  return (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5 p-2.5 rounded-2xl bg-[#181324] ring-1 ring-white/10 min-h-[52px]">
                        {regTeamMembers.length === 0 ? (
                          <span className="text-xs text-[#7A728A] font-medium py-1 px-1">
                            ยังไม่มีใครเลยเหรอ? ใส่ชื่อเพื่อนข้างล่าง แล้วกด + เพิ่มเพื่อน
                          </span>
                        ) : (
                          regTeamMembers.map((member, idx) => (
                            <span
                              key={member.id || `${member.name}-${idx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2C243D] text-[#FFF6EA] ring-1 ring-white/15 text-xs font-semibold"
                            >
                              <span>{member.name}</span>
                              <button
                                type="button"
                                onClick={() => removeMember(idx)}
                                className="text-[#F6C76A] hover:text-white font-bold px-0.5 cursor-pointer"
                                aria-label={`ลบ ${member.name}`}
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                      <div className="grid grid-cols-12 gap-1.5">
                        <input
                          type="text"
                          value={newMemberName}
                          onFocus={scrollFieldIntoViewOnMobile}
                          onChange={(e) => setNewMemberName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addMember();
                            }
                          }}
                          placeholder="ชื่อเล่น"
                          className="col-span-5 min-h-[44px] px-3 py-2 rounded-xl bg-[#181324] ring-1 ring-white/15 text-[#FFF6EA] placeholder:text-[#7A728A] text-xs font-semibold focus:outline-none focus:ring-[#F6C76A] touch-manipulation"
                        />
                        <input
                          type="text"
                          value={newMemberDept}
                          onFocus={scrollFieldIntoViewOnMobile}
                          onChange={(e) => setNewMemberDept(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addMember();
                            }
                          }}
                          placeholder="ภาควิชา"
                          className="col-span-4 min-h-[44px] px-2.5 py-2 rounded-xl bg-[#181324] ring-1 ring-white/15 text-[#FFF6EA] placeholder:text-[#7A728A] text-xs font-semibold focus:outline-none focus:ring-[#F6C76A] touch-manipulation"
                        />
                        <input
                          type="text"
                          value={newMemberYear}
                          onFocus={scrollFieldIntoViewOnMobile}
                          onChange={(e) => setNewMemberYear(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addMember();
                            }
                          }}
                          placeholder="ปี"
                          className="col-span-3 min-h-[44px] px-2 py-2 rounded-xl bg-[#181324] ring-1 ring-white/15 text-[#FFF6EA] placeholder:text-[#7A728A] text-xs font-semibold text-center focus:outline-none focus:ring-[#F6C76A] touch-manipulation"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addMember}
                        className="w-full min-h-[44px] px-4 py-2 rounded-full bg-transparent text-[#F6C76A] ring-1 ring-[#F6C76A]/55 hover:bg-[#F6C76A]/10 font-bold text-xs touch-manipulation"
                      >
                        + เพิ่มเพื่อน
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Sticky Bottom Primary CTA */}
            {!(state.isProfileLocked && activeSlotTeam.isRegistered) && (
              <button
                type="submit"
                disabled={isSubmittingReg || Boolean(pendingRegistration) || isRegNameTaken}
                onClick={(e) => e.stopPropagation()}
                className="w-full min-h-[54px] py-3.5 rounded-2xl bg-[#F6C76A] hover:brightness-105 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-[#1E1629] font-manor-display font-bold text-lg shadow-[0_8px_24px_rgba(246,199,106,0.28)] flex items-center justify-center gap-2 transition touch-manipulation select-none"
              >
                {isSubmittingReg || pendingRegistration ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : null}
                <span>
                  {pendingRegistration
                    ? pendingRegistration.attempts >= 2
                      ? `กำลังส่งชื่อให้ข้า... (ลองครั้งที่ ${pendingRegistration.attempts})...`
                      : 'กำลังส่งชื่อให้ข้า...'
                    : isSubmittingReg
                    ? 'กำลังส่งชื่อให้ข้า...'
                    : state.isProfileLocked
                    ? `ขอเข้าไปกับ Team ${activeSlotTeam.number}`
                    : 'พวกข้าพร้อมแล้ว!'}
                </span>
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  const team = teams?.[selectedTeamId];
  if (!team) return null;
  const mySubmission = submissions?.[selectedTeamId];
  const myBuzzerEntry = (buzzerQueue || []).find((b) => b.teamId === selectedTeamId);
  const isRoundActive = round.status === 'ACTIVE';
  const isRevealed = round.status === 'REVEALED';
  const isEightDoorsGame = round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE';
  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';

  const appendDigit = (digit: string, current: string, setter: (v: string) => void, maxLen = 4) => {
    if (current.length >= maxLen) return;
    setter(current + digit);
  };

  return (
    <div className="play-scroll-viewport min-h-[100dvh] w-full overflow-y-auto overscroll-y-contain bg-[#2B2238] text-[#FFF6EA] flex flex-col justify-between select-none pb-28 relative">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-25"
        style={{ backgroundImage: "url('/assets/art/bg-lobby.webp')" }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(43,34,56,0.92) 0%, rgba(43,34,56,0.88) 50%, rgba(28,20,38,0.96) 100%)',
        }}
      />
      {/* ============================================================
          MOBILE CONTROLLER TOP STATUS BAR (Design Draft 1 Velvet Plum)
      ============================================================ */}
      <header className="sticky top-0 z-30 bg-[#2B2238]/95 border-b-2 border-[#4A3D5E] px-4 py-3 backdrop-blur-md shadow-md">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2 h-11 rounded-full shrink-0"
              style={{
                background:
                  team.number === 1
                    ? '#ef4444'
                    : team.number === 2
                    ? '#10b981'
                    : team.number === 3
                    ? '#eab308'
                    : '#38bdf8',
              }}
            />
            <button
              type="button"
              disabled={Boolean(state.isProfileLocked)}
              onClick={() => {
                if (!state.isProfileLocked) setIsEditingRegistration(true);
              }}
              className="w-11 h-11 rounded-2xl bg-[#3B2430] ring-2 ring-[#4A3D5E] flex items-center justify-center p-1 shrink-0 active:scale-95 overflow-hidden disabled:opacity-85"
              title={
                state.isProfileLocked
                  ? 'ถูกล็อกระหว่างเกม'
                  : 'แตะเพื่อแก้ชื่อทีม'
              }
            >
              <TeamSouthParkAvatar slotNumber={team.number} className="w-9 h-9" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-manor-display font-bold text-[#F6C76A]">
                  {getDisplayTeamLabel(team, selectedTeamId)}
                </span>
                {(round.gameStage === 'LOBBY' || round.gameStage === 'FINALE') && teamRank !== null && (
                  <span className="px-2 py-0.2 rounded-full bg-[#3B2430] ring-1 ring-[#F6C76A]/50 text-[11px] font-manor-score font-bold text-[#FFF6EA]">
                    อันดับ {teamRank}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-manor-display font-bold text-sm text-[#FFF6EA] truncate">
                <span className="truncate">
                  {round.gameStage === 'LOBBY' || round.gameStage === 'FINALE'
                    ? `${team.icon} ${team.name}`
                    : `${team.icon} ${getDisplayTeamLabel(team, selectedTeamId)}`}
                </span>
                <span
                  className={`shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                    isConnected
                      ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-950/90 text-amber-300 border border-amber-500/40 animate-pulse'
                  }`}
                >
                  {isConnected ? '🟢 เชื่อมต่อแล้ว' : '🟡 กำลังต่อใหม่...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative z-20">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRulesDrawerOpen((v) => !v);
              }}
              className="relative z-20 px-3 py-2 rounded-xl bg-[#3B2430] ring-2 ring-[#F6C76A]/80 text-[#F6C76A] font-bold text-xs shadow active:scale-95 touch-manipulation cursor-pointer pointer-events-auto"
            >
              📜 กติกาเกมนี้
            </button>
          </div>
        </div>

        {/* PERSISTENT LIVE TEAM RESOURCE BAR (`ทรัพยากรของทีม`) */}
        <div
          aria-label="ของที่ทีมเจ้ามี"
          className="border-t border-[#C89D54]/30 bg-[#120A10]/92 px-3 py-1.5"
        >
          <div className="max-w-lg mx-auto flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-xs font-black tabular-nums">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#25161B] border border-[#F6C76A]/45 text-[#F6C76A]">
              💰 {(team.coins ?? 0).toLocaleString()} ฿
            </span>

            {round.gameStage === 'POLL_MINE' && (() => {
              const isElim13 = Boolean(round.pollMineEliminatedTeams?.includes(selectedTeamId));
              return (
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border ${
                      team.shields <= 1
                        ? 'bg-rose-950/90 border-rose-400/70 text-rose-200'
                        : 'bg-amber-950/80 border-amber-400/50 text-amber-200'
                    }`}
                  >
                    🔥 {team.shields ?? 0} ดวง
                  </span>
                  {isElim13 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-rose-700 text-white border border-rose-300">
                      💀 ไม่รอด
                    </span>
                  )}
                </div>
              );
            })()}

            {round.gameStage === 'TRIVIA_MURDER' && round.lastMan && (() => {
              const myLms = round.lastMan.teamStates?.[selectedTeamId] ?? {
                hearts: 3,
                isGhost: false,
                inKillingFloor: false,
                step: 0,
              };
              const isPart2Stage =
                round.lastMan.phase.startsWith('PART2_') || round.lastMan.phase === 'CHAMPION';
              const roleBadge = myLms.isGhost
                ? { text: '👻 วิญญาณ', cls: 'bg-sky-950/90 border-sky-400/70 text-sky-200' }
                : myLms.inKillingFloor
                ? { text: '💀 ลานประหาร', cls: 'bg-rose-950/90 border-rose-400/80 text-rose-200' }
                : { text: 'ยังรอดอยู่', cls: 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200' };
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-950/80 border border-rose-400/50 text-rose-200">
                    ❤️ {myLms.hearts ?? 0} ดวง
                  </span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-lg border ${roleBadge.cls}`}>
                    {roleBadge.text}
                  </span>
                  {isPart2Stage && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-950/90 border border-[#F6C76A]/60 text-[#F6C76A]">
                      🪜 ขั้น {myLms.step ?? 0}
                    </span>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </header>

      {/* ============================================================
          MAIN CONTROLLER BODY
      ============================================================ */}
      <main className="relative z-10 flex-1 max-w-lg w-full mx-auto px-4 pt-3 pb-8 flex flex-col justify-between gap-4">
        <ExtraTimeBuyCard teamId={selectedTeamId} />
        {/* Synced 3-Slide Story / Tutorial on Mobile */}
        {typeof state.storySlideIndex === 'number' &&
          STORY_SLIDES[state.storySlideIndex] && (() => {
            const slide = STORY_SLIDES[state.storySlideIndex!];
            return (
              <div className="fixed inset-0 z-40 bg-[#120D0D]/95 backdrop-blur-md flex items-center justify-center p-4">
                <div className="max-w-md w-full rounded-3xl bg-[#F3E8D2] text-[#1E1610] border-4 border-[#C89D54] p-5 space-y-3">
                  <div className="inline-block px-3 py-1 rounded-full bg-[#4A0E17] text-[#C89D54] text-xs font-mono font-black">
                    {slide.badge}
                  </div>
                  <h2 className="font-manor-display text-2xl font-bold text-[#4A0E17]">
                    {slide.title}
                  </h2>
                  <p className="text-sm font-bold leading-relaxed bg-white/80 p-3 rounded-xl border border-[#C89D54]/40">
                    {slide.body}
                  </p>
                  <div className="space-y-1.5">
                    {slide.highlights.map((h, i) => (
                      <div key={i} className="text-xs font-bold text-[#4A0E17]">
                        ✦ {h}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        {syncStalled && (
          <div className="rounded-2xl bg-amber-950/95 border-2 border-amber-400 p-3 text-xs text-amber-100 flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>ยังติดต่อแอดมินไม่ได้</span>
            </div>
            <button
              type="button"
              onClick={requestManualSync}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-black shrink-0"
            >
              ลองใหม่
            </button>
          </div>
        )}
        {actionSyncError && (
          <div className="rounded-2xl bg-red-950/95 border-2 border-red-400 p-3 text-xs text-red-100 flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
              <span>{actionSyncError}</span>
            </div>
            <button
              type="button"
              onClick={clearActionSyncError}
              className="p-1 rounded-lg hover:bg-red-900 text-red-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeOtherPending && (
          <div className="rounded-2xl bg-amber-950/90 border-2 border-amber-400 px-3.5 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-2 font-bold">
              <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
              <span>
                กำลังส่งไป รอแป๊บ...
                {activeOtherPending.attempts >= 2
                  ? ` (ลองซ้ำครั้งที่ ${activeOtherPending.attempts})`
                  : ''}
              </span>
            </div>
          </div>
        )}

        {round.gameStage === 'FINALE' && (
          <div className="my-auto rounded-3xl bg-[#1A0E16]/90 border-2 border-[#C89D54] p-6 space-y-3 text-center shadow-2xl">
            <div className="text-5xl">{teamRank === 1 ? '👑' : '📜'}</div>
            <div className="text-sm font-black text-[#F6C76A]">{FINALE}</div>
            <h3
              className="font-manor-display text-2xl font-black text-[#FFF6EA] leading-snug"
              style={{ textWrap: 'balance' }}
            >
              {teamRank === null
                ? 'ดูบนจอใหญ่สิ ใครจะร่วงก่อนน้า~'
                : teamRank === 1
                ? 'ก็ได้... บัลลังก์นี้เป็นของพวกเจ้า'
                : `พวกเจ้าได้อันดับ ${teamRank}`}
            </h3>
            {teamRank !== null && (
              <p className="text-sm font-bold text-[#F3E8D2]">
                {teamRank === 1 ? 'อย่าเพิ่งนั่งเพลินล่ะ ปีหน้าข้าจะมาเอาคืน~' : 'ปีหน้าค่อยมาดื้อกันใหม่นะ~'}
              </p>
            )}
          </div>
        )}

        {/* Design Draft 1: Krampus Speech Bubble Question & Timer Card (Suppressed during Game 4 Part 2 so Question/Clue/Timer NEVER duplicate) */}
        {round.gameStage !== 'LOBBY' &&
          round.gameStage !== 'WORLD_MAP' &&
          round.gameStage !== 'FINALE' &&
          !(
            round.gameStage === 'TRIVIA_MURDER' &&
            round.lastMan &&
            (round.lastMan.phase === 'PART2_INTRO' ||
              round.lastMan.phase === 'PART2_STAIRCASE_PREVIEW' ||
              round.lastMan.phase === 'PART2_CLUE' ||
              round.lastMan.phase === 'PART2_QUESTION' ||
              round.lastMan.phase === 'PART2_REVEAL' ||
              round.lastMan.phase === 'CHAMPION')
          ) && (
          <div className="flex items-end gap-2.5">
            <img
              src={(() => {
                let pose: KrampusPose = 'gift';
                if (round.gameStage === 'LOBBY') {
                  pose = state.storySlideIndex === 1 ? 'lantern' : 'gift';
                } else if (round.gameStage === 'POLL_MINE') {
                  pose = round.eightDoorsSubRound === 'DOORS_SUB3_ORDER' ? 'lantern' : 'key';
                } else if (round.gameStage === 'TIMEJINX') {
                  if (round.chronoPhase === 'WHEEL_SPIN' || round.chronoPhase === 'EVENT_SPIN' || round.chronoPhase === 'EVENT_REVEAL') {
                    pose = 'dice';
                  } else if (round.chronoPhase === 'TRAP_PLACEMENT') {
                    pose = 'hourglass';
                  } else if (round.chronoSubRound === 'CHRONO_SUB3_CHAIRS' && round.status === 'ACTIVE') {
                    pose = 'chase';
                  } else {
                    pose = 'cinema';
                  }
                } else if (round.gameStage === 'QUIXORT') {
                  if (shouldMaskPlayClockForBlackout(round, toyNowMs)) {
                    pose = 'lantern';
                  } else if (round.toyFactory?.phase === 'MEMORIZE' || round.toyFactory?.phase === 'SORTING') {
                    pose = 'hourglass';
                  } else if (round.toyFactory?.phase === 'ROUND_SUMMARY') {
                    pose = 'gavel';
                  } else {
                    pose = 'gift';
                  }
                } else if (round.gameStage === 'TRIVIA_MURDER' && round.lastMan) {
                  const mg = round.lastMan.activeMinigame;
                  if (
                    round.lastMan.phase === 'PART1_MINIGAME' ||
                    round.lastMan.phase === 'MINIGAME_RULES' ||
                    round.lastMan.phase === 'PART1_MINIGAME_POSTER'
                  ) {
                    if (mg === 'POISONED_WINE') pose = 'poison';
                    else if (mg === 'DEATH_DICE') pose = 'dice';
                    else if (mg === 'AMIDAKUJI') pose = 'lantern';
                    else if (mg === 'SPLIT_OR_STEAL') pose = 'gold';
                    else pose = 'gavel';
                  } else {
                    pose = 'gavel';
                  }
                }
                return resolveKrampusWithUrgency(pose, {
                  isUrgentOrTimeout: isPlayUrgent,
                });
              })()}
              alt="ครามปุส"
              className="w-16 h-20 object-contain shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
            />
            <div className="flex-1 min-w-0 kr-speech-bubble text-[#FFF6EA] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#2B2238] ring-1 ring-[#F6C76A]/60 text-[#F6C76A] font-manor-display text-[11px] font-bold truncate">
                  {round.title}
                </span>
                {shouldMaskPlayClockForBlackout(round, toyNowMs) ? (
                  <span
                    className="px-3 py-1 rounded-xl bg-rose-950/95 border-2 border-rose-500/80 text-rose-200 font-mono font-black text-base animate-pulse"
                    title="นาฬิกาถูกดับไฟชั่วคราว"
                  >
                    ??
                  </span>
                ) : (
                  <CountdownTimer size="sm" />
                )}
              </div>
              {round.gameStage === 'TRIVIA_MURDER' &&
              round.lastMan &&
              (round.lastMan.phase === 'PART1_MINIGAME' ||
                round.lastMan.phase === 'PART1_MINIGAME_REVEAL' ||
                round.lastMan.phase === 'PART1_MINIGAME_POSTER' ||
                round.lastMan.phase === 'MINIGAME_RULES' ||
                round.lastMan.phase === 'KRAMPUS_TWIST' ||
                round.lastMan.phase === 'PART1_TRIVIA_REVEAL') ? (() => {
                const lms = round.lastMan!;
                const myTs = lms.teamStates?.[selectedTeamId];
                const isKf = Boolean(myTs && !myTs.isGhost && myTs.inKillingFloor);
                const mg = lms.activeMinigame;
                let mgTitle = '💀 ลานประหาร';
                let mgObjective = 'ดูจอใหญ่ไว้ล่ะ~';
                if (lms.phase === 'KRAMPUS_TWIST') {
                  mgTitle = '👹 มาถึงห้องสุดท้ายจนได้สินะ~';
                  mgObjective = 'เงยหน้าดูจอใหญ่ ข้ามีเรื่องจะบอก';
                } else if (lms.phase === 'PART1_TRIVIA_REVEAL') {
                  mgTitle = '⚖️ ใครรอด ใครไม่รอด~';
                  mgObjective = isKf ? 'พวกเจ้าต้องลงลานประหาร' : 'รอบนี้ข้าปล่อยไปก่อน';
                } else if (lms.phase === 'PART1_MINIGAME_POSTER') {
                  mgTitle = '🎬 รอบนี้เล่นอะไรดีน้า~';
                  mgObjective = 'เงยหน้าดูจอใหญ่เลย';
                } else if (lms.phase === 'MINIGAME_RULES') {
                  mgTitle = '📖 ฟังกติกาก่อน';
                  mgObjective = 'ข้าอธิบายรอบเดียวนะ ดูจอใหญ่~';
                } else if (lms.phase === 'PART1_MINIGAME_REVEAL') {
                  mgTitle = '⚖️ ใครรอด ใครเจ็บ~';
                  mgObjective = 'ดูผลบนจอใหญ่เลย';
                } else if (mg === 'POISONED_WINE') {
                  mgTitle = '🍷 ถ้วยยาพิษ';
                  mgObjective = isKf
                    ? 'เลือกมาแก้วนึง ดื่มให้ดีล่ะ~'
                    : 'แอบวางยาแก้วไหนดีน้า~';
                } else if (mg === 'AMIDAKUJI') {
                  mgTitle = '🪜 บันไดผี 6 เส้น';
                  mgObjective = isKf
                    ? 'จะเริ่มจากเส้นไหนดี?'
                    : 'วางสะพานช่วยเพื่อน หรือแกล้งเพื่อนดี~';
                } else if (mg === 'DEATH_DICE') {
                  mgTitle = '🎲 ลูกเต๋ามรณะ';
                  mgObjective = isKf
                    ? 'ทอยแข่งกับข้า กล้าไหมล่ะ~'
                    : 'จะเข้าข้างข้า หรือช่วยเพื่อน?';
                } else if (mg === 'DARE_VOTE') {
                  mgTitle = '⚖️ โหวตประหาร';
                  mgObjective = isKf
                    ? 'จะรอดหรือไม่ ให้เพื่อนตัดสิน~'
                    : 'จะไว้ชีวิต หรือจะประหารดี~';
                } else if (mg === 'SPLIT_OR_STEAL') {
                  mgTitle = '🤝 แบ่ง หรือ แย่ง';
                  mgObjective = isKf
                    ? 'ไว้ใจเพื่อนได้แค่ไหนเชียว?'
                    : 'ทายถูก ข้าให้ 100 ฿';
                }
                return (
                  <div className="space-y-0.5">
                    <p className="font-manor-display text-sm md:text-base font-black text-[#FFF6EA] leading-snug">
                      {mgTitle}
                    </p>
                    <p className="text-xs text-[#F6C76A] font-bold">{mgObjective}</p>
                  </div>
                );
              })() : round.gameStage === 'TIMEJINX' &&
              round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
              round.chronoPhase !== 'YEAR_GUESS' ? (
                <p className="font-manor-display text-sm md:text-base font-bold text-[#FFF6EA] leading-snug">
                  {round.chronoPhase === 'SPIN_WHEEL'
                    ? 'หมุนวงล้อก่อน แล้วค่อยแค้นกัน~'
                    : round.chronoPhase === 'GAME2_2_EVENT'
                    ? 'ข้อนี้มีกติกาพิเศษ ข้าจับฉลากให้'
                    : round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL'
                    ? 'ใครโดนบ้างน้า~'
                    : 'ปาใส่ใครดี? อย่าลืมยกโล่ล่ะ~'}
                </p>
              ) : !shouldShowQuestionOnPlayerScreen(round) ? (
                <p className="font-manor-display text-sm md:text-base font-bold text-[#CDBFB0] leading-snug">
                  ใจเย็น เดี๋ยวข้าเปิดโจทย์ให้...
                </p>
              ) : (
                <>
                  {round.status === 'IDLE' && round.questionPreviewOpen && (
                    <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-[#F6C76A] text-[#2B2238] text-[11px] font-black inline-block">
                      👁️ อ่านไปก่อน ข้ายังไม่จับเวลา~
                    </div>
                  )}
                  <p className="font-manor-display text-sm md:text-base font-bold text-[#FFF6EA] leading-snug">
                    {round.questionText}
                  </p>
                  <p className="text-xs text-[#CDBFB0] font-bold mt-1">{round.subtitle}</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Waiting / Ready Overlay if in LOBBY, WORLD_MAP, or Round is IDLE */}
        {(round.gameStage === 'LOBBY' || round.gameStage === 'WORLD_MAP') && (
          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-6 text-center my-2 space-y-4">
            <div className="w-24 h-24 rounded-3xl bg-[#E5B86C]/40 border-[3px] border-[#352D45] shadow-[0_4px_0_#352D45] flex items-center justify-center p-2">
              <TeamSouthParkAvatar slotNumber={team.number} className="w-20 h-20" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#536B59] text-[#EFE2D2] border-2 border-[#352D45] font-manor-display font-bold text-sm shadow-[0_3px_0_#352D45]">
              <CheckCircle2 className="w-4 h-4 stroke-[3] text-[#E5B86C]" />
              <span>ข้าเห็นชื่อพวกเจ้าแล้ว~</span>
            </div>
            <div>
              <div className="font-manor-display text-xs text-[#B94B50] font-bold uppercase">
                TEAM {team.number}
              </div>
              <h2 className="font-manor-display text-2xl font-bold text-[#352D45] mt-0.5">
                {team.icon} {team.name}
              </h2>
              <p className="text-xs text-[#77718B] font-bold mt-1">“{team.motto}”</p>
            </div>
            <p className="text-sm text-[#352D45] font-bold bg-white/70 px-4 py-2 rounded-xl border border-[#352D45]/20">
              {round.gameStage === 'LOBBY'
                ? 'รออยู่หน้าประตูก่อน เดี๋ยวข้าเปิดให้...'
                : 'เข้ามาแล้วสินะ เงยหน้าดูจอใหญ่ ข้ากำลังเลือกห้องให้~'}
            </p>
            {!state.isProfileLocked && (
              <button
                type="button"
                onClick={() => setIsEditingRegistration(true)}
                className="px-4 py-2 rounded-xl bg-[#352D45] hover:bg-[#493e5e] text-[#EFE2D2] border-2 border-[#352D45] text-xs font-bold"
              >
                ✏️ แก้ชื่อทีม
              </button>
            )}
          </div>
        )}

        {round.gameStage !== 'LOBBY' &&
          round.gameStage !== 'WORLD_MAP' &&
          round.gameStage !== 'FINALE' &&
          round.status === 'IDLE' &&
          !round.questionPreviewOpen &&
          !(
            round.gameStage === 'TIMEJINX' &&
            round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
            (round.chronoPhase === 'SPIN_WHEEL' ||
              round.chronoPhase === 'GAME2_2_EVENT' ||
              round.chronoPhase === 'PRE_TRAP_WARNING')
          ) &&
          !(
            round.gameStage === 'TRIVIA_MURDER' &&
            round.lastMan &&
            (round.lastMan.phase === 'KRAMPUS_TWIST' ||
              round.lastMan.phase === 'PART2_INTRO' ||
              round.lastMan.phase === 'PART2_STAIRCASE_PREVIEW' ||
              round.lastMan.phase === 'PART2_CLUE')
          ) &&
          !isToyFactoryRoleCall && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-8 text-center my-2 space-y-3">
              <TeamSouthParkAvatar slotNumber={team.number} className="w-20 h-20" />
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#352D45] text-[#E5B86C] font-manor-display text-xs font-bold">
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>รอข้าแป๊บ~</span>
              </div>
              <h2 className="font-manor-display text-xl md:text-2xl font-bold text-[#352D45]">
                ฟังกติกาบนจอใหญ่ก่อนนะ
              </h2>
              <p className="text-sm font-semibold text-[#77718B]">
                ข้าเริ่มเมื่อไหร่ ปุ่มตอบจะโผล่ตรงนี้เอง~
              </p>
            </div>
          )}

        {/* ==========================================================
            ALREADY SUBMITTED STATE + UNIVERSAL REVEAL OUTCOME FEEDBACK
        ========================================================== */}
        {round.status !== 'IDLE' &&
          round.gameStage !== 'FINALE' &&
          round.inputMode !== 'MODE_C_BUZZER' &&
          !(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          mySubmission && (() => {
            const roundDelta = isRevealed ? computeTeamRoundCoinDelta(state, selectedTeamId) : 0;
            const outcomeStyle = getAnswerOutcomeFeedbackStyle(roundDelta);
            const isTacticalAllocateLock =
              round.gameStage === 'TIMEJINX' &&
              round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
              (round.chronoPhase === 'TRAP_PLACEMENT' ||
                round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE');
            const isChairResult =
              round.gameStage === 'TIMEJINX' && round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER';
            const isZeroAllocationPray =
              isTacticalAllocateLock &&
              Number(mySubmission.value) === 0 &&
              !mySubmission.secondaryValue;

            return (
              <div
                className={`flex-1 flex flex-col items-center justify-center rounded-3xl p-6 text-center my-2 transition-all ${
                  isRevealed
                    ? outcomeStyle.containerClass
                    : 'bg-gradient-to-b from-emerald-950/80 to-slate-950 border-2 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.25)]'
                }`}
              >
                {isRevealed ? (
                  <div
                    className={`px-4 py-1.5 rounded-full font-mono font-black text-base border-2 mb-3 shadow ${outcomeStyle.badgeClass}`}
                  >
                    {outcomeStyle.badgeText}
                  </div>
                ) : isZeroAllocationPray ? (
                  <div className="text-5xl mb-3 animate-bounce">🙏</div>
                ) : (
                  <CheckCircle2 className="w-16 h-16 text-emerald-400 mb-3" />
                )}

                <div className="text-xs font-mono uppercase tracking-widest text-emerald-300 font-bold">
                  {isRevealed
                    ? 'ผลของข้อนี้'
                    : isTacticalAllocateLock
                    ? 'ข้าจดไว้แล้ว'
                    : 'ข้าเก็บคำตอบไว้แล้ว'}
                </div>

                <h2 className="text-2xl font-black text-white mt-1">
                  {isZeroAllocationPray
                    ? '🙏 สวดไปก็เท่านั้น... รอดูว่าใครจะปาใส่พวกเจ้า~'
                    : isTacticalAllocateLock
                    ? 'ลงมือแล้วสินะ~'
                    : isChairResult
                    ? roundDelta > 0
                      ? 'นั่งแม่นนี่นา~'
                      : 'วิ่งเร็วไป ลืมคิดสินะ~'
                    : `Team ${team.number} ตอบแล้ว!`}
                </h2>

                <div className="my-4 px-6 py-4 rounded-2xl bg-black/60 border border-white/10 w-full">
                  <div className="text-xs text-slate-300 mb-1">
                    {isTacticalAllocateLock
                      ? 'พวกเจ้าเลือก'
                      : isChairResult
                      ? 'พวกเจ้านั่งเลข'
                      : 'พวกเจ้าตอบว่า'}
                  </div>
                  <div className="text-2xl md:text-3xl font-mono font-black text-amber-300">
                    {isZeroAllocationPray
                      ? '🙏 สาธุ!'
                      : isTacticalAllocateLock
                      ? `ปา ${mySubmission.value} ลูก ยกโล่ ${
                          Number(String(mySubmission.secondaryValue ?? '').replace(/\D/g, '')) || 0
                        } ใบ`
                      : (round.inputMode === 'MODE_D_SECRET' ||
                          (isEightDoorsGame && subRound === 'SUB2_AUCTION')) &&
                        !isRevealed
                      ? '🔒 ข้าไม่บอกใครหรอก~'
                      : isEightDoorsGame && subRound === 'SUB3_POLARITY'
                      ? `เก้าอี้ [ ${mySubmission.value} ]${
                          mySubmission.secondaryValue ? ` & [ ${mySubmission.secondaryValue} ]` : ''
                        }`
                      : isEightDoorsGame &&
                        subRound === 'SUB2_DOOR_AND_BET' &&
                        round.auctionWinnerTeamId !== selectedTeamId
                      ? String(mySubmission.value) === 'SAFE'
                        ? '🛡️ ทายว่ารอด (ถูก)'
                        : '💀 ทายว่าพัง (ผิด)'
                      : String(mySubmission.value)}
                  </div>
                  {mySubmission.secondaryValue &&
                    isRevealed &&
                    !(isEightDoorsGame && subRound === 'SUB3_POLARITY') && (
                      <div className="text-sm font-bold text-amber-200 mt-1">
                        ({mySubmission.secondaryValue})
                      </div>
                    )}
                  {!isChairResult && (
                    <div className="text-xs font-mono text-slate-300 mt-2">
                      ใช้เวลาไป {(mySubmission.elapsedMs / 1000).toFixed(1)} วินาที
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-300">
                  {isRevealed
                    ? 'เข้ากระเป๋าไปแล้ว ดูยอดเงินข้างบนสิ'
                    : isTacticalAllocateLock
                    ? 'เงยหน้าดูจอใหญ่ เดี๋ยวรู้กันว่าใครโดน~'
                    : 'เงยหน้าดูจอใหญ่ เดี๋ยวข้าเฉลยพร้อมกัน~'}
                </p>
              </div>
            );
          })()}

        {/* ==========================================================
            OPTIMISTIC PENDING SUBMISSION CARD (2s Auto-Retry until Host ACK)
        ========================================================== */}
        {round.status !== 'IDLE' &&
          round.inputMode !== 'MODE_C_BUZZER' &&
          !(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          !mySubmission &&
          Boolean(pendingSubmission) && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-amber-950/85 to-slate-950 border-2 border-amber-400 p-6 text-center shadow-[0_0_30px_rgba(245,158,11,0.25)] my-2">
              <Loader2 className="w-16 h-16 text-amber-400 mb-3 animate-spin" />
              <div className="text-xs font-mono uppercase tracking-widest text-amber-300 font-bold">
                กำลังส่งให้ข้า
              </div>
              <h2 className="text-2xl font-black text-white mt-1">
                แป๊บนึงนะ...
              </h2>
              <div className="my-4 px-6 py-4 rounded-2xl bg-black/60 border border-amber-400/30 w-full">
                <div className="text-xs text-slate-300 mb-1">
                    พวกเจ้าตอบว่า
                  </div>
                <div className="text-2xl md:text-3xl font-mono font-black text-amber-300">
                  {round.inputMode === 'MODE_D_SECRET' ||
                  (isEightDoorsGame && subRound === 'SUB2_AUCTION')
                    ? '🔒 กำลังซ่อนให้อยู่...'
                    : pendingSubmission?.type === 'PLACE_CHRONO_TRAPS'
                    ? '💣 กำลังวางกับดัก...'
                    : String(
                        pendingSubmission?.payload?.value ??
                          pendingSubmission?.payload?.year ??
                          '...'
                      )}
                </div>
                {pendingSubmission && pendingSubmission.attempts >= 2 && (
                  <div className="text-xs font-bold text-amber-200 mt-2 animate-pulse">
                    🔄 เน็ตช้าจัง ข้าส่งให้ใหม่อยู่ (ครั้งที่ {pendingSubmission.attempts})...
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-300">
                ไม่ต้องกดซ้ำ รอแป๊บเดียว
              </p>
            </div>
          )}

        {/* ==========================================================
            GAME 1: THE DOORS OF DOOM (3 SUB-ROUNDS ON MOBILE + FIREBALL BAILOUT)
        ========================================================== */}
        {round.status !== 'IDLE' &&
          isEightDoorsGame &&
          subRound !== 'SUB3_POLARITY' &&
          team.shields <= 0 && (
          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-red-950 via-red-900/80 to-black border-4 border-red-500 p-6 text-center shadow-[0_0_40px_rgba(239,68,68,0.5)] gap-4">
            <div className="w-20 h-20 rounded-full bg-red-600/30 border-2 border-red-400 flex items-center justify-center text-5xl">
              🔥
            </div>
            <div>
              <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-widest">
                ไฟดับแล้ว~
              </span>
              <h3 className="text-2xl font-black text-white mt-2">
                มืดเชียว... เหลือ 0 🔥
              </h3>
              <p className="text-sm text-red-200 mt-1">
                ไม่มีไฟก็เปิดประตูไม่ได้นะ จ่ายข้ามา แล้วเอาไป +2 ดวง เงินไม่พอก็ติดหนี้ข้าไว้ได้~
              </p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-black/60 border border-red-500/40 text-xs font-mono text-amber-300">
              ตอนนี้มี {team.coins.toLocaleString()} ฿ → จ่ายแล้วเหลือ {(team.coins - 500).toLocaleString()} ฿
            </div>
            <SafeActionButton
              type="button"
              disabled={isAnyActionPending}
              loadingText="กำลังจุดไฟ..."
              onClick={() => bailoutNiceShield(selectedTeamId)}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg shadow-xl active:scale-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              🔥 จ่าย 500 ฿ แลก 2 🔥
            </SafeActionButton>
          </div>
        )}

        {round.status !== 'IDLE' &&
          isEightDoorsGame &&
          (team.shields > 0 || subRound === 'SUB3_POLARITY') &&
          !mySubmission &&
          !pendingSubmission && (() => {
          const suggested = getSuggestedSafeRange(round.choiceCount, subRound);
          const safeMin = round.safeRankMin ?? suggested.min;
          const safeMax = round.safeRankMax ?? suggested.max;
          const snakeOrder = round.snakeDraftOrder || [];
          const snakeIdx = round.snakeDraftIndex ?? 0;
          const currentTurnTid =
            snakeOrder.length > 0 ? snakeOrder[snakeIdx % snakeOrder.length] : null;
          const isMySnakeTurn = currentTurnTid === selectedTeamId;
          const isPollMineEliminated =
            subRound === 'SUB3_POLARITY' &&
            Boolean(round.pollMineEliminatedTeams?.includes(selectedTeamId));
          const expectedQ3Rank = round.pollMineExpectedRank ?? 12;
          const highestBid = TEAM_ORDER.reduce(
            (max, tid) => Math.max(max, Number(submissions[tid]?.value) || 0),
            0
          );
          const minNextBid = highestBid > 0 ? highestBid + 50 : 50;
          const cannotAffordBid = team.coins < minNextBid;

          return (
          <div className="flex-1 flex flex-col justify-between gap-3">
            {!isRoundActive ? (
              round.status === 'IDLE' ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/35 border-2 border-amber-400/60 p-6 text-center gap-2">
                  <Clock className="w-12 h-12 text-amber-300 mb-1 animate-pulse" />
                  <h3 className="text-xl font-extrabold text-amber-100">
                    👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                  </h3>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center gap-2">
                  <Lock className="w-12 h-12 text-red-400 mb-1" />
                  <h3 className="text-xl font-extrabold text-white">
                    {isRevealed ? 'เปิดครบทุกบานแล้ว ดูจอใหญ่สิ!' : 'หมดเวลาตอบแล้ว!'}
                  </h3>
                  {isRevealed && Boolean(round.pollMineWinnerTeamIds?.length) && (
                    <div className="mt-2 px-4 py-1.5 rounded-full bg-[#F6C76A] text-[#120D0D] font-black text-sm">
                      👑 {round.pollMineWinnerTeamIds!.length > 1 ? 'ผู้ชนะร่วมเกม 1' : 'ผู้ชนะเกม 1'}:{' '}
                      {round.pollMineWinnerTeamIds!
                        .map((tid) => getDisplayTeamLabel(teams[tid], tid))
                        .join(' และ ')}
                    </div>
                  )}
                </div>
              )
            ) : subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT' || subRound === 'SUB3_POLARITY' ? (
              /* เกม 1 ทั้ง 3 ข้อ (1.1 Top 5 / 1.2 Middle 5 / 1.3 Final #12 -> #1) เล่นออนไลน์บนมือถือทั้งหมด */
              round.pollMineTurnPhase === 'GAME1_SUMMARY' ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#3B2430]/95 border-2 border-[#F6C76A] p-6 text-center gap-3">
                  <div className="text-4xl">🔥💰</div>
                  <h3 className="text-xl font-black text-[#F6C76A]">
                    ข้ากำลังนับเงินกับไฟของพวกเจ้าอยู่
                  </h3>
                  <p className="text-xs text-[#E6D8C6] font-bold">
                    ดูที่จอใหญ่ เดี๋ยวแอดมินพาไปต่อ~
                  </p>
                </div>
              ) : round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#3B2430]/95 border-2 border-[#F6C76A] p-6 text-center gap-3">
                  <div className="text-4xl animate-pulse">⏳</div>
                  <h3 className="text-xl font-black text-[#F6C76A]">
                    {isPollMineWaitMode(round)
                      ? 'เลือกครบแล้วสินะ... ข้าจะเปิดละนะ~'
                      : `หลังประตู [${round.pollMineActiveRevealDoorKey || round.lastOpenedDoorKey || '-'}] มีอะไรนะ? ดูจอใหญ่!`}
                  </h3>
                  <p className="text-sm text-[#FFF6EA] font-bold">
                    {isPollMineWaitMode(round) ? 'ลุ้นพร้อมกันบนจอใหญ่เลย' : '⏳ เดี๋ยวถึงตาทีมต่อไป...'}
                  </p>
                </div>
              ) : isPollMineEliminated ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#4A0E17]/90 border-2 border-rose-400 p-6 text-center gap-3">
                  <div className="text-5xl">💀</div>
                  <h3 className="text-2xl font-black text-rose-200">
                    💀 ไฟหมดแล้ว ตายทันที!
                  </h3>
                  <p className="text-sm font-bold text-[#F3E8D2]">
                    ดูเพื่อนวิ่งหนีข้าต่อบนจอใหญ่ก็แล้วกัน~
                  </p>
                </div>
              ) : !isMySnakeTurn ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900/95 border-2 border-amber-500/40 p-6 text-center gap-3">
                  <div className="text-4xl animate-pulse">⏳</div>
                  <h3 className="text-xl font-black text-amber-300">
                    {currentTurnTid
                      ? `ตอนนี้ตาของ ${teams[currentTurnTid].icon} ${getDisplayTeamLabel(teams[currentTurnTid], currentTurnTid)}`
                      : 'จบข้อนี้แล้ว!'}
                  </h3>
                  <p className="text-xs text-slate-300 font-bold">
                    {subRound === 'SUB3_POLARITY'
                      ? `ตอนนี้หาอันดับ ${expectedQ3Rank} กันอยู่`
                      : `คิวที่ ${Math.min(snakeIdx + 1, snakeOrder.length)} จาก ${snakeOrder.length} · ${getPollMineTargetText(subRound)}`}
                  </p>
                </div>
              ) : (
              <>
                <div className="rounded-xl bg-emerald-950/70 border-2 border-emerald-400 px-3 py-2 text-center text-xs font-black text-emerald-200">
                  {subRound === 'SUB3_POLARITY'
                    ? `🎯 ตาพวกเจ้าแล้ว! หาอันดับ ${expectedQ3Rank} ให้เจอ`
                    : `🎯 ตาพวกเจ้าแล้ว! ${getPollMineTargetText(subRound)}`}
                </div>
                {round.doorZoomPaused ? (
                  <div className="rounded-2xl bg-[#3B2430] ring-2 ring-[#F6C76A] p-6 text-center space-y-2 my-auto">
                    <div className="text-3xl">🔍</div>
                    <div className="font-manor-display text-lg font-bold text-[#F6C76A]">
                      หลังประตู [{round.lastOpenedDoorKey}] มีอะไรนะ? ดูจอใหญ่!
                    </div>
                    <p className="text-xs text-[#CDBFB0] font-bold">
                      เดี๋ยวถึงตาทีมต่อไป...
                    </p>
                  </div>
                ) : (
                <>
                <div className="grid grid-cols-1 gap-2.5">
                  {round.choices.slice(0, round.choiceCount).map((choice) => {
                    const isSelected = draftChoice === choice.key || confirmDoorKey === choice.key;
                    const rank = choice.rank ?? round.choiceCount;
                    const isSafe = rank >= safeMin && rank <= safeMax;
                    const pickedInBatch =
                      !choice.isOpened && (round.doorRevealMode || 'instant') === 'after_all'
                        ? (round.snakeDraftPicks || []).find((p) => p.doorKey === choice.key)
                        : undefined;
                    return (
                      <MobileMansionDoorButton
                        key={choice.key}
                        doorKey={choice.key}
                        label={choice.label}
                        logoUrl={choice.logoUrl}
                        isOpened={Boolean(choice.isOpened)}
                        rank={isRevealed || subRound === 'SUB3_POLARITY' ? choice.rank : undefined}
                        isSafe={isSafe}
                        isSelected={isSelected}
                        isPickedLocked={Boolean(pickedInBatch)}
                        pickedByLabel={
                          pickedInBatch
                            ? `โดนเลือกแล้ว (Team ${teams[pickedInBatch.teamId]?.number || ''})`
                            : undefined
                        }
                        selectedBadgeText={isSelected ? '🚪 บานนี้แหละ' : undefined}
                        selectedVariant="GOLD"
                        hideDoorKey={subRound === 'SUB3_POLARITY'}
                        onClick={() => {
                          setDraftChoice(choice.key);
                          setConfirmDoorKey(choice.key);
                        }}
                      />
                    );
                  })}
                </div>
                </>
                )}

                {confirmDoorKey && (
                  <div className="fixed inset-0 z-50 bg-[#2B2238]/90 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="max-w-sm w-full rounded-3xl bg-[#3B2430] text-[#FFF6EA] ring-2 ring-[#F6C76A] p-6 text-center space-y-4 shadow-2xl">
                      <div className="text-4xl">🚪</div>
                      <h3 className="font-manor-display text-2xl font-bold text-[#F6C76A]">
                        แน่ใจนะ?
                      </h3>
                      <p className="text-sm font-bold text-[#FFF6EA]">
                        หลังประตู{' '}
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#2B2238] text-[#F6C76A] font-mono font-black ring-1 ring-[#F6C76A]/60">
                          {confirmDoorKey}
                        </span>{' '}
                        อาจเป็นกับดักของข้าก็ได้~
                      </p>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDoorKey(null);
                            setDraftChoice(null);
                          }}
                          className="min-h-[48px] py-3 rounded-xl bg-[#2B2238] ring-1 ring-[#4A3D5E] font-black text-sm text-[#CDBFB0]"
                        >
                          เปลี่ยนใจ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const chosen = confirmDoorKey;
                            setConfirmDoorKey(null);
                            if (chosen) {
                              submitPollMinePick(selectedTeamId, chosen);
                              setDraftChoice(null);
                            }
                          }}
                          className="min-h-[48px] py-3 rounded-xl bg-[#F6C76A] font-black text-sm text-[#2B2238]"
                        >
                          เปิดเลย!
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
              )
            ) : subRound === 'SUB2_AUCTION' ? (
              /* ด่านย่อยที่ 2 Phase 1: ประมูลชิงสิทธิ์ (Strict Balance Cap) */
              round.auctionIteration === 2 && round.subRound2LockedTeamId === selectedTeamId ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/50 border-2 border-amber-400 p-6 text-center my-2">
                  <Lock className="w-14 h-14 text-amber-300 mb-3" />
                  <h3 className="text-xl font-black text-white">
                    คุณชนะการประมูลในรอบ 2.1 ไปแล้ว!
                  </h3>
                  <p className="text-sm text-amber-200 mt-2">
                    ตามกติกา ปุ่มประมูลของทีมคุณจะถูกล็อกในรอบ 2.2 เพื่อให้ทีมที่เหลือประมูลแข่งกัน และคุณจะได้ร่วมแทงข้างในขั้นตอนถัดไป!
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl bg-amber-950/60 border border-amber-500/50 px-3 py-2 text-center text-xs font-bold text-amber-200">
                    🔨 รอบ 2.{round.auctionIteration || 1} (ประมูลชิงสิทธิ์): หาอันดับ #{safeMin}–#{safeMax} (+700 ฿) • บิดขั้นต่ำถัดไป {minNextBid.toLocaleString()} ฿
                  </div>

                  <div className="rounded-2xl bg-black/80 border-2 border-amber-500/60 p-4 text-center">
                    <div className="text-xs text-slate-300">
                      ยอดบิดประมูลของคุณ (เงินคงเหลือ {team.coins.toLocaleString()} ฿)
                    </div>
                    <div className="text-5xl font-mono font-black text-amber-300 my-2">
                      {draftAuctionBid.toLocaleString()} ฿
                    </div>
                    <div className="flex items-center justify-center gap-3 mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAuctionBid((prev) => Math.max(0, prev - 50))
                        }
                        className="px-5 py-2.5 rounded-xl bg-red-900/70 hover:bg-red-800 border border-red-500 font-mono font-black text-lg text-white active:scale-95"
                      >
                        -50 ฿
                      </button>
                      <button
                        type="button"
                        disabled={cannotAffordBid}
                        onClick={() =>
                          setDraftAuctionBid((prev) =>
                            Math.min(Math.max(0, Math.floor(team.coins / 50) * 50), prev + 50)
                          )
                        }
                        className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 border border-emerald-400 font-mono font-black text-lg text-white active:scale-95"
                      >
                        +50 ฿
                      </button>
                    </div>
                  </div>

                  {/* Step-50 Quick Chips */}
                  <div className="grid grid-cols-4 gap-2">
                    {[50, 100, 150, 200, 250, 300, 400, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={team.coins < amt}
                        onClick={() => setDraftAuctionBid(Math.min(Math.max(0, team.coins), amt))}
                        className={`py-2.5 rounded-xl border font-mono font-black text-sm transition ${
                          team.coins < amt
                            ? 'bg-slate-950 text-slate-600 border-slate-800 cursor-not-allowed'
                            : draftAuctionBid === amt
                            ? 'bg-amber-400 text-slate-950 border-white shadow'
                            : 'bg-slate-900 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {amt} ฿
                      </button>
                    ))}
                  </div>

                  <SafeActionButton
                    type="button"
                    disabled={cannotAffordBid || draftAuctionBid < minNextBid || draftAuctionBid > team.coins}
                    loadingText="กำลังส่งบิด..."
                    onClick={() => submitTeamAnswer(selectedTeamId, draftAuctionBid)}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase shadow-xl flex items-center justify-center gap-2 ${
                      cannotAffordBid || draftAuctionBid < minNextBid || draftAuctionBid > team.coins
                        ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 active:scale-95'
                    }`}
                  >
                    <Gavel className="w-5 h-5" />
                    <span>
                      {cannotAffordBid
                        ? 'เงินไม่พอประมูล'
                        : draftAuctionBid < minNextBid
                        ? `ต้องบิดอย่างน้อย ${minNextBid.toLocaleString()} ฿`
                        : `ยืนยันบิดประมูล [ ${draftAuctionBid.toLocaleString()} ฿ ]`}
                    </span>
                  </SafeActionButton>
                </>
              )
            ) : subRound === 'SUB2_DOOR_AND_BET' ? (
              /* ด่านย่อยที่ 2 Phase 2: ทีมชนะประมูลเลือกประตู / ทีมอื่นแทงข้าง รอด หรือ พัง */
              round.auctionWinnerTeamId === selectedTeamId ? (
                <>
                  <div className="rounded-xl bg-amber-500/20 border-2 border-amber-400 p-3 text-center">
                    <div className="text-sm font-black text-amber-300">
                      {round.cowardFreePick
                        ? '⚠️ คุณถูกสุ่มเปิดประตูฟรี (Coward\'s Tax • ได้ 0 ฿)'
                        : '👑 คุณชนะการประมูล! เลือกเปิดประตู 1 บาน'}
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5">
                      ค้นหาประตูอันดับ #{safeMin}–#{safeMax} ({round.cowardFreePick ? 'ได้ 0 ฿' : 'ถูกได้ +700 ฿'} / ผิดเสียลูกไฟ -1 🔥)
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {round.choices.slice(0, round.choiceCount).map((choice) => {
                      const isSelected = draftChoice === choice.key;
                      const rank = choice.rank ?? round.choiceCount;
                      const isSafe = rank >= safeMin && rank <= safeMax;
                      return (
                        <MobileMansionDoorButton
                          key={choice.key}
                          doorKey={choice.key}
                          label={choice.label}
                          isOpened={Boolean(choice.isOpened)}
                          rank={choice.rank}
                          isSafe={isSafe}
                          isSelected={isSelected}
                          selectedBadgeText={isSelected ? '👑 เปิดบานนี้' : undefined}
                          selectedVariant="GOLD"
                          onClick={() => setDraftChoice(choice.key)}
                        />
                      );
                    })}
                  </div>

                  <SafeActionButton
                    type="button"
                    disabled={!draftChoice}
                    loadingText="กำลังเปิดประตู..."
                    onClick={() => draftChoice && submitTeamAnswer(selectedTeamId, draftChoice)}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase transition-all shadow-xl flex items-center justify-center gap-2 ${
                      draftChoice
                        ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {draftChoice
                      ? `ยืนยันเปิดประตู [ ${draftChoice} ]`
                      : 'เลือกประตูที่ยังไม่เปิด 1 บาน'}
                  </SafeActionButton>
                </>
              ) : (
                /* อีก 3 ทีมที่เหลือ: ปุ่มแทงข้าง [ ทายว่ารอด (ถูก) ] หรือ [ ทายว่าพัง (ผิด) ] */
                <>
                  <div className="rounded-xl bg-purple-950/60 border border-purple-400/60 p-3 text-center">
                    <div className="text-sm font-black text-purple-200">
                      🎲 โหมดแทงข้างทีมผู้ชนะประมูล ({teams[round.auctionWinnerTeamId || 'team1'].name})
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5">
                      ทายถูกได้ +200 🪙 • ทายผิดเสีย -100 🪙 (ไม่เสียเกราะเด็กดี)
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 my-auto">
                    <button
                      type="button"
                      onClick={() => setDraftSideBet('SAFE')}
                      className={`p-5 rounded-3xl border-2 text-center transition-all flex flex-col items-center gap-2 ${
                        draftSideBet === 'SAFE'
                          ? 'bg-emerald-600 text-white border-amber-300 shadow-[0_0_30px_rgba(16,185,129,0.5)] scale-[1.02]'
                          : 'bg-slate-900 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      <Shield className="w-10 h-10" />
                      <span className="text-xl font-black">[ ทายว่ารอด (ถูก) ]</span>
                      <span className="text-xs opacity-90">
                        เชื่อว่าเพื่อนจะเปิดเจอประตูอันดับ 2, 3 หรือ 4
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraftSideBet('FAIL')}
                      className={`p-5 rounded-3xl border-2 text-center transition-all flex flex-col items-center gap-2 ${
                        draftSideBet === 'FAIL'
                          ? 'bg-red-600 text-white border-amber-300 shadow-[0_0_30px_rgba(239,68,68,0.5)] scale-[1.02]'
                          : 'bg-slate-900 text-red-300 border-red-500/40'
                      }`}
                    >
                      <Skull className="w-10 h-10" />
                      <span className="text-xl font-black">[ ทายว่าพัง (ผิด) ]</span>
                      <span className="text-xs opacity-90">
                        เชื่อว่าเพื่อนจะเปิดพลาดไปโดนประตูอันดับอื่น!
                      </span>
                    </button>
                  </div>

                  <SafeActionButton
                    type="button"
                    disabled={!draftSideBet}
                    loadingText="กำลังส่งคำทาย..."
                    onClick={() => draftSideBet && submitTeamAnswer(selectedTeamId, draftSideBet)}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase transition-all shadow-xl flex items-center justify-center gap-2 ${
                      draftSideBet
                        ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {draftSideBet === 'SAFE'
                      ? 'ยืนยันแทงข้าง: [ ทายว่ารอด (ถูก) ]'
                      : draftSideBet === 'FAIL'
                      ? 'ยืนยันแทงข้าง: [ ทายว่าพัง (ผิด) ]'
                      : 'แตะเลือก ทายว่ารอด หรือ ทายว่าพัง'}
                  </SafeActionButton>
                </>
              )
            ) : (
              /* ด่านย่อยที่ 3 (Game 1.3): โหมดออฟไลน์เก้าอี้ดนตรี 8 ตัว (Read-Only Offline Screen) */
              <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-purple-950/95 via-slate-900 to-slate-950 border-4 border-amber-400 p-6 text-center shadow-[0_0_40px_rgba(245,158,11,0.3)] gap-5 my-2">
                <div className="text-6xl animate-bounce">🪑</div>
                <div className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider">
                  GAME 1.3 • OFFLINE MUSICAL CHAIRS (8 CHAIRS)
                </div>
                <div className="w-full rounded-2xl bg-black/70 border-2 border-white/20 p-5">
                  <div className="text-xs font-bold text-amber-300 uppercase mb-1.5">
                    คำถามประจำรอบนี้
                  </div>
                  <h2 className="text-xl md:text-2xl font-black text-white leading-snug">
                    {round.questionText}
                  </h2>
                </div>
                <div className="w-full rounded-2xl bg-emerald-500 text-slate-950 border-4 border-white px-5 py-4 font-black text-lg md:text-xl shadow-[0_0_30px_rgba(16,185,129,0.5)] leading-snug">
                  🏃‍♂️ รอบออฟไลน์! วางมือถือแล้ววิ่งไปนั่งเก้าอี้หน้าห้องได้เลย
                </div>
                <p className="text-xs font-bold text-slate-300">
                  ดูตัวเลือกเก้าอี้ 1 (A) ถึง เก้าอี้ {round.choiceCount} ({DOOR_LABELS[round.choiceCount - 1] || 'H'}) เรียงซ้ายไปขวาบนจอใหญ่ (/display)
                </p>
              </div>
            )}
          </div>
          );
        })()}

        {/* ==========================================================
            STANDARD MODE A: MULTIPLE CHOICE CONTROLLER (e.g. Trivia Murder Party)
        ========================================================== */}
        {round.status !== 'IDLE' &&
          round.gameStage !== 'FINALE' &&
          round.inputMode === 'MODE_A_CHOICE' &&
          !isEightDoorsGame &&
          !(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          !mySubmission &&
          !pendingSubmission && (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {!isRoundActive ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center">
                  <Lock className="w-12 h-12 text-red-400 mb-2" />
                  <h3 className="text-xl font-extrabold text-white">ปิดรับคำตอบแล้ว!</h3>
                </div>
              ) : (
                <>
                  <div
                    className={`grid gap-2.5 ${
                      round.choiceCount <= 4 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {round.choices.slice(0, round.choiceCount).map((choice) => {
                      const isSelected = draftChoice === choice.key;
                      return (
                        <button
                          key={choice.key}
                          type="button"
                          onClick={() => setDraftChoice(choice.key)}
                          disabled={Boolean(choice.isOpened)}
                          className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 active:scale-[0.98] ${
                            choice.isOpened
                              ? 'bg-slate-950 border-slate-800 opacity-40 cursor-not-allowed'
                              : isSelected
                              ? 'bg-amber-500/25 border-amber-400 shadow-[0_0_20px_rgba(234,179,8,0.4)]'
                              : 'bg-slate-900/95 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          <span
                            className={`w-11 h-11 rounded-xl font-mono font-black text-xl flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-red-950 text-amber-300 border border-amber-500/40'
                            }`}
                          >
                            {choice.key}
                          </span>
                          <span className="font-bold text-sm md:text-base text-white line-clamp-2">
                            {choice.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <SafeActionButton
                    type="button"
                    disabled={!draftChoice}
                    loadingText="กำลังส่งคำตอบ..."
                    onClick={() => {
                      if (draftChoice) {
                        submitTeamAnswer(selectedTeamId, draftChoice);
                      }
                    }}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase tracking-wider transition-all shadow-xl flex items-center justify-center gap-2 ${
                      draftChoice
                        ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 shadow-[0_0_25px_rgba(234,179,8,0.5)] active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {draftChoice
                      ? `ยืนยันคำตอบข้อ [ ${draftChoice} ]`
                      : 'กรุณาแตะเลือกช้อยส์ก่อน'}
                  </SafeActionButton>
                </>
              )}
            </div>
          )}

        {/* ==========================================================
            MODE B: GAME 2 — THE CHRONO CRUSH (3 SUB-ROUNDS ON MOBILE)
        ========================================================== */}
        {(round.status !== 'IDLE' ||
          (round.gameStage === 'TIMEJINX' &&
            round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
            (round.chronoPhase === 'SPIN_WHEEL' ||
              round.chronoPhase === 'GAME2_2_EVENT' ||
              round.chronoPhase === 'PRE_TRAP_WARNING' ||
              round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL'))) &&
          round.inputMode === 'MODE_B_YEAR' &&
          !mySubmission &&
          !pendingSubmission && (() => {
            const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
            const chronoPhase = round.chronoPhase || 'YEAR_GUESS';
            const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
            const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
            const chronoUnitMeta = resolveChronoUnitMeta(round);
            const unitLabel =
              chronoUnitMeta.answerType === 'year'
                ? round.yearUnit === 'BE'
                  ? 'พ.ศ.'
                  : 'ค.ศ.'
                : chronoUnitMeta.unitLabel || chronoUnitMeta.shortUnit;
            const netTraps = chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoNetTraps(round, selectedTeamId) : 0;
            const sliderBounds = computeChronoSliderBounds(round, selectedTeamId, netTraps);
            const { lockedParity, step, sliderMin, sliderMax } = sliderBounds;
            const lockedParityText = lockedParity === 'EVEN' ? 'เลขคู่' : 'เลขคี่';
            const clampedSliderYear = snapChronoYearToGrid(
              draftSliderYear,
              sliderMin,
              sliderMax,
              step
            );

            const myQuota = round.chronoQuotas?.[selectedTeamId] ?? 0;
            const myShieldInv = round.chronoShieldInventory?.[selectedTeamId] ?? 0;
            const activeBrutalEvent = getChronoBrutalEventMeta(round.chronoActiveEvent);
            const isShieldBlockedByRichestEvent =
              round.chronoActiveEvent === 'RICHEST_TARGET' &&
              isTeamRichestRank1(teams, selectedTeamId);
            const maxShieldsThisRound = isShieldBlockedByRichestEvent ? 0 : myShieldInv;

            const activeTeams = getActiveTeamIds(teams);
            const spinOrder =
              round.chronoSpinOrder && round.chronoSpinOrder.length > 0
                ? round.chronoSpinOrder
                : activeTeams;
            const spinIdx = round.chronoSpinIndex ?? 0;
            const currentSpinTid = spinIdx < spinOrder.length ? spinOrder[spinIdx] : null;
            const mySpunWedgeIdx = round.chronoSpunWedges?.[selectedTeamId];
            const mySpunWedge =
              typeof mySpunWedgeIdx === 'number' ? CHRONO_WHEEL_WEDGES[mySpunWedgeIdx] : null;

            const usedQuota = Object.values(draftTrapAllocations).reduce(
              (acc, v) => acc + (v ?? 0),
              0
            );
            const remainingQuota = Math.max(0, myQuota - usedQuota);

            const allYears: number[] = [];
            if (chronoSub === 'CHRONO_SUB3_FAST_FINGER') {
              for (let y = minY; y <= maxY; y++) allYears.push(y);
            }

            return (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'SPIN_WHEEL' ? (
                /* Sub2 Phase 1: 12-Wedge Gacha Wheel Spin (Prominent Turn Banner + Demo Lock Gate) */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1A1112] border-2 border-[#C89D54] p-6 text-center gap-4 my-auto shadow-xl">
                  <div className="text-5xl">🎡</div>
                  <div className="inline-block px-3.5 py-1 rounded-full bg-[#C89D54] text-[#120D0D] font-mono font-black text-xs uppercase">
                    {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
                  </div>
                  {currentSpinTid && teams[currentSpinTid] && (
                    <div className="w-full rounded-2xl bg-[#4A0E17] border-2 border-[#C89D54] px-4 py-2.5 text-base font-black text-[#F3E8D2] shadow">
                      🎡 ตาของ{' '}
                      <span className="text-[#F6C76A]">
                        {getDisplayTeamLabel(teams[currentSpinTid], currentSpinTid)}
                      </span>{' '}
                      หมุนวงล้อ
                    </div>
                  )}
                  {round.isDemoOpen || round.briefingOpen ? (
                    <>
                      <h3 className="text-xl font-black text-amber-300">
                        📖 อ่านกติกาบนจอใหญ่ให้จบก่อน
                      </h3>
                      <p className="text-xs text-slate-300">
                        อย่าใจร้อน เดี๋ยวข้าให้หมุนทุกทีม~
                      </p>
                    </>
                  ) : round.chronoSpinStatus === 'SPINNING' &&
                  round.chronoLastSpin?.teamId === selectedTeamId ? (
                    <>
                      <h3 className="text-2xl font-black text-amber-300 animate-pulse">
                        🎡 จะได้อะไรน้า~
                      </h3>
                      <p className="text-xs text-slate-300">
                        ดูจอใหญ่ไว้ วงล้อหยุดเมื่อไหร่ ของเข้ากระเป๋าพวกเจ้าเลย
                      </p>
                    </>
                  ) : mySpunWedge ? (
                    privateSpinRevealedRoundId === `${round.id}-dismissed` ? (
                      <>
                        <div className="text-sm font-black text-emerald-300">
                          🔒 ซ่อนให้แล้ว จำได้ใช่ไหม?
                        </div>
                        <p className="text-xs text-slate-300">
                          รอทีมอื่นหมุนให้ครบก่อน แล้วค่อยปาใส่กัน
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-mono text-amber-300 uppercase">
                          จำไว้ให้ดีล่ะ ข้าให้ดูครั้งเดียวนะ~
                        </div>
                        <h3 className="text-2xl font-black text-emerald-300">
                          “{mySpunWedge.name.replace(/\s*\(.*?\)/g, '')}”
                        </h3>
                        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                          <span className="px-4 py-2.5 rounded-2xl bg-red-950/90 border-2 border-red-400 text-lg md:text-xl font-mono font-black text-amber-300 whitespace-nowrap shadow">
                            💣 กับดัก {mySpunWedge.traps} ลูก
                          </span>
                          <span className="px-4 py-2.5 rounded-2xl bg-sky-950/90 border-2 border-sky-400 text-lg md:text-xl font-mono font-black text-sky-200 whitespace-nowrap shadow">
                            🛡️ โล่ {mySpunWedge.shields} ใบ
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPrivateSpinRevealedRoundId(`${round.id}-dismissed`)}
                          className="mt-1 px-4 py-2 rounded-xl bg-[#4A0E17] border border-[#C89D54] text-xs font-black text-[#F3E8D2]"
                        >
                          จำได้แล้ว ซ่อนเลย!
                        </button>
                      </>
                    )
                  ) : round.wheelSpinUnlocked === true &&
                    (round.wheelActiveTeamId || currentSpinTid) === selectedTeamId &&
                    round.chronoSpinStatus !== 'SPINNING' ? (
                    <>
                      <h3 className="text-2xl font-black text-white">
                        ตาพวกเจ้าหมุนแล้ว!
                      </h3>
                      <p className="text-xs text-slate-300">
                        ได้กับดักกับโล่เท่าไหร่ ต้องใช้ให้พอทั้ง 3 ข้อนะ
                      </p>
                      <SafeActionButton
                        type="button"
                        disabled={isAnyActionPending || Boolean(round.isDemoOpen) || Boolean(round.briefingOpen)}
                        loadingText="🎡 หมุนแล้ว..."
                        onClick={() => spinChronoWheel(selectedTeamId)}
                        className="w-full py-5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-xl uppercase shadow-[0_0_30px_rgba(245,158,11,0.6)] active:scale-95 disabled:opacity-50"
                      >
                        🎡 หมุนเลย!
                      </SafeActionButton>
                    </>
                  ) : (
                    <>
                      <h3 className="text-xl font-black text-amber-300">
                        {round.chronoSpinStatus === 'SPINNING' && round.chronoLastSpin
                          ? `🎡 ${getDisplayTeamLabel(teams[round.chronoLastSpin.teamId], round.chronoLastSpin.teamId)} กำลังหมุน จะได้อะไรน้า~`
                          : round.wheelSpinUnlocked && (round.wheelActiveTeamId || currentSpinTid)
                          ? `⏳ ตาของ ${getDisplayTeamLabel(teams[(round.wheelActiveTeamId || currentSpinTid)!], (round.wheelActiveTeamId || currentSpinTid)!)} หมุน`
                          : currentSpinTid
                          ? '⏳ เดี๋ยวข้าให้หมุน รอแป๊บ~'
                          : 'หมุนครบทุกทีมแล้ว!'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        ดูบนจอใหญ่สิ ใครจะได้ของดี ใครจะได้มือเปล่า~
                      </p>
                    </>
                  )}
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'GAME2_2_EVENT' ? (
                /* Sub2 Phase 2: Brutal Pre-Tactical Event Waiting / Result Card */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-[#3A1619] to-[#140D0E] border-2 border-[#C89D54] p-6 text-center gap-3 my-auto">
                  {!activeBrutalEvent || round.chronoEventRevealedOnDisplay !== true ? (
                    <>
                      <div className="text-5xl animate-pulse">🔮</div>
                      <h3 className="text-2xl font-black text-[#F6C76A]">
                        {activeBrutalEvent || round.chronoEventSpinStartedAt
                          ? 'ข้าจับได้อะไรนะ? ดูจอใหญ่!'
                          : 'ข้าจะจับฉลากละนะ~'}
                      </h3>
                      <p className="text-sm font-bold text-[#F3E8D2] bg-black/50 border border-[#C89D54]/50 rounded-2xl p-4">
                        {activeBrutalEvent
                          ? 'จอใหญ่เฉลยเมื่อไหร่ ค่อยมาอ่านบนมือถือ'
                          : 'ใบไหนออก ข้อนี้ต้องเล่นตามนั้น'}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="text-5xl">{activeBrutalEvent.icon}</div>
                      <h3 className="text-2xl font-black text-[#F6C76A]">
                        {activeBrutalEvent.title.replace(/^\d+\.\s*/, '')}
                      </h3>
                      <p className="text-sm font-bold text-[#1E1610] bg-[#F3E8D2] border-2 border-[#C89D54] rounded-2xl p-4">
                        {activeBrutalEvent.ruleSummary}
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
                    <span className="px-3 py-1 rounded-xl bg-red-950/90 border border-red-400 text-amber-200 whitespace-nowrap font-bold">
                      💣 กับดัก {myQuota} ลูก
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-sky-950/90 border border-sky-400 text-sky-200 whitespace-nowrap font-bold">
                      🛡️ โล่ {myShieldInv} ใบ
                    </span>
                  </div>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'PRE_TRAP_WARNING' ? (
                /* Sub2 Phase 2.2.3 Pre-Trap Warning Interstitial on Mobile */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-[#3A0C16] via-[#1E0A10] to-[#12090D] border-2 border-amber-400 p-6 text-center gap-4 my-auto shadow-2xl">
                  <div className="px-4 py-1 rounded-full bg-rose-950/90 border border-rose-400/70 text-rose-200 text-xs font-black tracking-wide">
                    เดี๋ยวได้ปากันแล้ว~
                  </div>
                  <div className="text-5xl animate-pulse">💣</div>
                  <h3 className="text-xl font-black text-[#FFE28A] leading-snug">
                    เล็งไว้หรือยัง ว่าจะปาใส่ใคร?
                  </h3>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono">
                    <span className="px-3.5 py-1.5 rounded-xl bg-red-950/90 border border-red-400 text-amber-200 font-bold">
                      💣 กับดัก {myQuota} ลูก
                    </span>
                    <span className="px-3.5 py-1.5 rounded-xl bg-sky-950/90 border border-sky-400 text-sky-200 font-bold">
                      🛡️ โล่ {myShieldInv} ใบ
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-300">
                    เวลามีไม่มากนะ คุยกันไว้ก่อนเลย
                  </p>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
                /* Sub2 Phase 4: Tactical Reveal Summary on Mobile */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-amber-400 p-6 text-center gap-3 my-auto">
                  <div className="text-4xl">💥</div>
                  <h3 className="text-xl font-black text-amber-300">
                    {netTraps > 0 ? 'โดนเข้าแล้วสินะ~' : 'รอดไปได้... น่าเสียดาย~'}
                  </h3>
                  <div className="p-4 rounded-2xl bg-black/70 border border-white/15 w-full space-y-1">
                    <div className="text-sm font-bold text-slate-200">
                      โดนปา {getChronoTrapsReceived(round, selectedTeamId)} ลูก ยกโล่{' '}
                      {round.chronoShields?.[selectedTeamId] ?? 0} ใบ
                    </div>
                    <div className="text-xl font-black text-rose-300">
                      {netTraps > 0 && <div>โดนจริง {netTraps} ลูก</div>}
                      {netTraps === 0
                        ? 'ทายได้ตามใจเลย'
                        : netTraps === 1
                        ? `🔒 ทายได้แค่${lockedParityText}`
                        : `🔒 ทายได้ทีละ ${step}`}
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">
                    เดี๋ยวได้ทายแล้ว เตรียมตัวไว้
                  </p>
                </div>
              ) : chronoSub === 'CHRONO_SUB3_FAST_FINGER' ? (
                /* Sub3 (Game 2.3): โหมดออฟไลน์เก้าอี้ดนตรี 10 ตัว (Read-Only Offline Screen across ACTIVE/LOCKED/REVEALED) */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-emerald-950/95 via-slate-900 to-slate-950 border-4 border-amber-400 p-6 text-center shadow-[0_0_40px_rgba(245,158,11,0.3)] gap-5 my-2">
                  <div className="text-6xl animate-bounce">🪑</div>
                  <div className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs">
                    {ROOM2_PART_NAMES.CHRONO_SUB3_FAST_FINGER}
                  </div>
                  <div className="w-full rounded-2xl bg-black/70 border-2 border-white/20 p-5 space-y-2">
                    <h2 className="text-xl md:text-2xl font-black text-white leading-snug">
                      {round.questionText}
                    </h2>
                    <div className="pt-2">
                      <span className="inline-block px-4 py-1.5 rounded-xl bg-amber-400/20 border-2 border-amber-400 font-black text-xl text-amber-300">
                        {minY} ถึง {maxY}
                      </span>
                    </div>
                  </div>
                  <div className="w-full rounded-2xl bg-emerald-500 text-slate-950 border-4 border-white px-5 py-4 font-black text-lg md:text-xl shadow-[0_0_30px_rgba(16,185,129,0.5)] leading-snug">
                    {isRevealed
                      ? '🪑 ใครนั่งถูกตัวบ้างน้า~'
                      : round.status === 'LOCKED'
                      ? '🪑 หมดเวลา! ห้ามลุกหนีนะ~'
                      : '🏃‍♂️ วางมือถือ แล้ววิ่งเลย!'}
                  </div>
                  <p className="text-xs font-bold text-slate-300">
                    {isRevealed
                      ? 'เงยหน้าดูจอใหญ่ ข้าเฉลยแล้ว'
                      : 'เก้าอี้หน้าห้องเรียงจากซ้ายไปขวาเหมือนบนจอใหญ่'}
                  </p>
                </div>
              ) : !isRoundActive ? (
                round.status === 'IDLE' ? (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/35 border-2 border-amber-400/60 p-6 text-center gap-2">
                    <Clock className="w-12 h-12 text-amber-300 mb-1 animate-pulse" />
                    <h3 className="text-xl font-extrabold text-amber-100">
                      👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                    </h3>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center">
                    <Lock className="w-12 h-12 text-red-400 mb-2" />
                    <h3 className="text-xl font-extrabold text-white">หมดเวลาแล้ว~!</h3>
                  </div>
                )
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                (chronoPhase === 'TRAP_PLACEMENT' ||
                  chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE') ? (
                /* Sub2 Phase 3: Tactical Allocate (Throw Traps + Activate Shields OR Requirement 12 Empty-Inventory Pray Button) */
                myQuota <= 0 && maxShieldsThisRound <= 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900/95 border-2 border-amber-500/60 p-6 text-center gap-5 my-auto">
                    {activeBrutalEvent && (
                      <div className="w-full rounded-xl bg-red-950/80 border border-red-400 px-3 py-1.5 text-center text-[11px] font-black text-amber-200">
                        {activeBrutalEvent.icon} {activeBrutalEvent.title}: {activeBrutalEvent.ruleSummary}
                      </div>
                    )}
                    <div className="text-6xl animate-pulse">🙏</div>
                    <div className="w-full rounded-2xl bg-black/70 border-2 border-amber-400/50 p-5 space-y-2">
                      <div className="text-base md:text-lg font-black text-amber-300">
                        {isShieldBlockedByRichestEvent && myShieldInv > 0
                          ? 'มีโล่แต่ยกไม่ได้ น่าสงสารจัง~'
                          : 'กับดักก็ไม่มี โล่ก็ไม่เหลือ~'}
                      </div>
                      <p className="text-xs text-slate-300">
                        {isShieldBlockedByRichestEvent && myShieldInv > 0
                          ? `ข้อนี้ข้าหมายหัวคนรวย พวกเจ้ามีโล่ ${myShieldInv} ใบ แต่ข้าไม่ให้ยก`
                          : 'เหลือทางเดียว สวดมนต์ขอให้ไม่มีใครปาใส่'}
                      </p>
                    </div>
                    <SafeActionButton
                      type="button"
                      disabled={isAnyActionPending}
                      loadingText="กำลังสวด..."
                      onClick={() => placeChronoTraps(selectedTeamId, {}, 0)}
                      className="w-full py-5 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xl shadow-[0_0_30px_rgba(245,158,11,0.55)] border-2 border-amber-300 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      🙏 สาธุ!
                    </SafeActionButton>
                  </div>
                ) : (
                <>
                  {activeBrutalEvent && (
                    <div className="rounded-xl bg-[#3B2430] border-2 border-[#F6C76A]/80 px-3 py-2 text-center shadow-lg space-y-0.5">
                      <div className="text-[11px] font-black text-[#F6C76A]">
                        ข้อนี้ข้าจับได้ {activeBrutalEvent.icon} {activeBrutalEvent.title}
                      </div>
                      <div className="text-[11px] font-bold text-[#FFF6EA]">
                        {activeBrutalEvent.ruleSummary}
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl bg-amber-950/70 border-2 border-amber-400 p-3 text-center space-y-2">
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-black">
                      <span className="px-3 py-1 rounded-xl bg-red-950/90 border border-red-400 text-amber-300 whitespace-nowrap">
                        💣 กับดักเหลือ {remainingQuota} จาก {myQuota} ลูก
                      </span>
                      <span className="px-3 py-1 rounded-xl bg-sky-950/90 border border-sky-400 text-sky-200 whitespace-nowrap">
                        🛡️ มีโล่ {myShieldInv} ใบ
                      </span>
                    </div>

                    {/* Shield Activation Control */}
                    <div className="flex items-center justify-between gap-2 bg-black/50 rounded-xl px-3 py-2 border border-sky-500/40">
                      <div className="text-left">
                        <div className="text-xs font-black text-sky-300">
                          🛡️ จะยกโล่กี่ใบ?
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {isShieldBlockedByRichestEvent
                            ? 'รวยนักใช่ไหม ข้อนี้ห้ามยกโล่~'
                            : round.chronoActiveEvent === 'SHIELD_SHATTER'
                            ? 'ยกได้ใบเดียวนะ เกินนั้นแตกหมด~'
                            : 'โล่ 1 ใบ กันกับดักได้ 1 ลูก'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={draftShieldsToActivate <= 0}
                          onClick={() =>
                            setDraftShieldsToActivate((prev) => Math.max(0, prev - 1))
                          }
                          className="w-8 h-8 rounded-lg bg-slate-800 disabled:opacity-35 text-white font-black"
                        >
                          -
                        </button>
                        <span className="w-7 text-center font-mono font-black text-lg text-sky-300">
                          {draftShieldsToActivate}
                        </span>
                        <button
                          type="button"
                          disabled={draftShieldsToActivate >= maxShieldsThisRound}
                          onClick={() =>
                            setDraftShieldsToActivate((prev) =>
                              Math.min(maxShieldsThisRound, prev + 1)
                            )
                          }
                          className="w-8 h-8 rounded-lg bg-sky-600 disabled:opacity-35 text-white font-black"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto">
                    {TEAM_ORDER.filter((tid) => tid !== selectedTeamId).map((targetTid) => {
                      const targetTeam = teams[targetTid];
                      const count = draftTrapAllocations[targetTid] ?? 0;
                      const targetShieldInv = round.chronoShieldInventory?.[targetTid] ?? 0;
                      const targetTrapInv = round.chronoQuotas?.[targetTid] ?? 0;
                      return (
                        <div
                          key={targetTid}
                          className="p-3 rounded-2xl bg-slate-900 border-2 border-slate-700 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-[#FFF6EA] truncate">
                              {targetTeam.icon} {getDisplayTeamLabel(targetTeam, targetTid)}
                            </div>
                            <div className="text-[11px] text-[#CDBFB0]">
                              จะปาใส่กี่ลูก?
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={count <= 0}
                              onClick={() =>
                                setDraftTrapAllocations((prev) => ({
                                  ...prev,
                                  [targetTid]: Math.max(0, (prev[targetTid] ?? 0) - 1),
                                }))
                              }
                              className="w-9 h-9 rounded-xl bg-slate-800 disabled:opacity-35 text-white font-black text-lg"
                            >
                              -
                            </button>
                            <span className="w-7 text-center font-mono font-black text-xl text-amber-300">
                              {count}
                            </span>
                            <button
                              type="button"
                              disabled={remainingQuota <= 0}
                              onClick={() =>
                                setDraftTrapAllocations((prev) => ({
                                  ...prev,
                                  [targetTid]: (prev[targetTid] ?? 0) + 1,
                                }))
                              }
                              className="w-9 h-9 rounded-xl bg-red-600 disabled:opacity-35 text-white font-black text-lg"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <SafeActionButton
                    type="button"
                    disabled={isAnyActionPending}
                    loadingText="ปาไปแล้ว..."
                    onClick={() =>
                      placeChronoTraps(
                        selectedTeamId,
                        draftTrapAllocations,
                        draftShieldsToActivate
                      )
                    }
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg shadow-xl active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {usedQuota > 0 || draftShieldsToActivate > 0
                      ? `เอาเลย! ปา ${usedQuota} ลูก ยกโล่ ${draftShieldsToActivate} ใบ`
                      : 'ข้อนี้พวกข้าขออยู่เฉย ๆ'}
                  </SafeActionButton>
                </>
                )
              ) : (
                /* Sub1 & Sub2 จังหวะที่ 2: Unitless Timeline Slider + -1 / +1 Stepper Only (Requirement 5) */
                <>
                  {chronoSub === 'CHRONO_SUB2_TRAP' && (
                    <div className="space-y-2">
                      {activeBrutalEvent && (
                        <div className="rounded-2xl bg-[#3B2430] ring-2 ring-[#F6C76A] px-3.5 py-2.5 text-xs text-[#FFF6EA] space-y-1">
                          <div className="font-black text-[#F6C76A]">
                            ข้อนี้ข้าจับได้ {activeBrutalEvent.icon} {activeBrutalEvent.title}
                          </div>
                          <div className="font-bold text-[#E6D8C6]">
                            {activeBrutalEvent.ruleSummary}
                          </div>
                          {(round.chronoEventEffects || [])
                            .filter((ef) => ef.teamId === selectedTeamId)
                            .map((ef, idx) => (
                              <div key={idx} className="font-black text-[#FF8A92]">
                                {ef.label}
                              </div>
                            ))}
                        </div>
                      )}
                      <div
                        className={`rounded-2xl px-4 py-3 text-center text-xs md:text-sm font-black border-2 shadow-lg ${
                          netTraps >= 1
                            ? 'bg-red-950/95 border-red-400 text-amber-200 shadow-[0_0_25px_rgba(239,68,68,0.45)]'
                            : 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                        }`}
                      >
                        {netTraps === 1
                          ? `💣 โดน 1 ลูก ทายได้แค่${lockedParityText}นะ~`
                          : netTraps === 2
                          ? `💣 โดน 2 ลูก ทายได้ทีละ 5 นะ~`
                          : netTraps >= 3
                          ? `💣 โดนไป ${netTraps} ลูก ทายได้ทีละ 10 เท่านั้น สมน้ำหน้า~`
                          : '🛡️ รอดมาได้ อยากทายเลขไหนก็เอาเลย'}
                      </div>
                    </div>
                  )}

                  <div className="rounded-3xl bg-black/80 border-2 border-amber-500/60 p-5 text-center space-y-4 my-auto">
                    <div className="text-xs font-mono text-amber-400 uppercase">
                      เลื่อนไปที่คำตอบของเจ้า ตั้งแต่ {formatChronoValue(minY, round)} ถึง {formatChronoValue(maxY, round)}
                    </div>
                    <div className="text-4xl sm:text-5xl font-mono font-black text-white tracking-wide">
                      {formatChronoValue(clampedSliderYear, round)}
                    </div>

                    <input
                      type="range"
                      min={sliderMin}
                      max={sliderMax}
                      step={step}
                      value={clampedSliderYear}
                      onChange={(e) => setDraftSliderYear(Number(e.target.value))}
                      className={`w-full bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 ${
                        netTraps >= 3 ? 'h-5' : 'h-3'
                      }`}
                    />

                    <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                      <span>{formatChronoValue(sliderMin, round)}</span>
                      <span>{formatChronoValue(sliderMax, round)}</span>
                    </div>

                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.max(sliderMin, clampedSliderYear - step))
                        }
                        className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono font-black text-lg text-white active:scale-95"
                      >
                        -{step}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.min(sliderMax, clampedSliderYear + step))
                        }
                        className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono font-black text-lg text-white active:scale-95"
                      >
                        +{step}
                      </button>
                    </div>
                  </div>

                  <SafeActionButton
                    type="button"
                    loadingText="กำลังส่งให้ข้า..."
                    onClick={() => submitTeamAnswer(selectedTeamId, clampedSliderYear)}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg uppercase tracking-wider shadow-xl active:scale-95 flex items-center justify-center gap-2"
                  >
                    ตอบเลย! {formatChronoValue(clampedSliderYear, round)}
                  </SafeActionButton>
                </>
              )}
            </div>
            );
          })()}

        {/* ==========================================================
            MODE C: GIANT BUZZER / REACTION CONTROLLER
        ========================================================== */}
        {round.status !== 'IDLE' && round.inputMode === 'MODE_C_BUZZER' && (
          <div className="flex-1 flex flex-col items-center justify-center py-4">
            {myBuzzerEntry ? (
              <div className="w-full rounded-3xl bg-gradient-to-b from-amber-950/90 to-slate-950 border-2 border-amber-400 p-6 text-center shadow-[0_0_40px_rgba(234,179,8,0.4)]">
                <Trophy className="w-16 h-16 text-amber-300 mx-auto mb-2 animate-bounce" />
                <div className="text-xs font-mono text-amber-300 uppercase">
                  BUZZER LOCKED • บันทึกความเร็วแล้ว
                </div>
                <div className="text-4xl font-black text-white my-2">
                  คิวอันดับที่ #{myBuzzerEntry.rank}
                </div>
                <div className="text-sm font-mono text-emerald-300 font-bold">
                  เวลา: {(myBuzzerEntry.elapsedFromStartMs / 1000).toFixed(3)} วินาที
                  {myBuzzerEntry.rank > 1 &&
                    ` (+${(myBuzzerEntry.deltaMs / 1000).toFixed(3)}s จากอันดับ 1)`}
                </div>
              </div>
            ) : pendingBuzzer ? (
              <div className="w-full rounded-3xl bg-amber-950/90 border-2 border-amber-400 p-8 text-center shadow-[0_0_30px_rgba(245,158,11,0.35)] flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-16 h-16 text-amber-300 animate-spin" />
                <div className="text-xl font-black text-white">
                  กำลังส่งสัญญาณกระดิ่ง...
                </div>
                {pendingBuzzer.attempts >= 2 && (
                  <div className="text-xs font-bold text-amber-200 animate-pulse">
                    🔄 กำลังลองส่งซ้ำอัตโนมัติ (ครั้งที่ {pendingBuzzer.attempts})...
                  </div>
                )}
              </div>
            ) : !isRoundActive ? (
              round.status === 'IDLE' ? (
                <div className="text-center p-6 rounded-3xl bg-amber-950/35 border-2 border-amber-400/60 w-full">
                  <Clock className="w-12 h-12 text-amber-300 mx-auto mb-2 animate-pulse" />
                  <div className="text-xl font-bold text-amber-100">
                    👁️ กำลังดูโจทย์ — รอ Host กดเริ่มจับเวลา
                  </div>
                </div>
              ) : (
                <div className="text-center p-6 rounded-3xl bg-slate-900 border border-slate-700 w-full">
                  <Lock className="w-12 h-12 text-red-400 mx-auto mb-2" />
                  <div className="text-xl font-bold text-white">กระดิ่งถูกล็อกแล้ว</div>
                </div>
              )
            ) : (
              <SafeActionButton
                type="button"
                loadingText="กำลังกด..."
                onClick={() => pressTeamBuzzer(selectedTeamId)}
                className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-900 border-8 border-amber-400 shadow-[0_0_70px_rgba(220,38,38,0.85),inset_0_8px_25px_rgba(255,255,255,0.4)] active:scale-90 transition-transform flex flex-col items-center justify-center gap-2"
              >
                <Bell className="w-20 h-20 text-amber-200 drop-shadow-lg animate-bounce" />
                <span className="text-3xl font-black text-white tracking-wider uppercase drop-shadow">
                  กดกระดิ่ง!
                </span>
                <span className="text-xs font-mono text-amber-200 font-bold">
                  TAP TO BUZZ IN
                </span>
              </SafeActionButton>
            )}
          </div>
        )}

        {/* ==========================================================
            GAME 3: THE TOY FACTORY CHAOS (สายพานคัดแยกของเล่นผีสิง)
        ========================================================== */}
        {(round.status !== 'IDLE' || isToyFactoryRoleCall) &&
          round.gameStage === 'QUIXORT' &&
          round.toyFactory &&
          (() => {
            const tf = round.toyFactory;
            const datasets = state.toyFactoryDatasets || [];
            const activeDataset = datasets.find((d) => d.id === tf.selectedDatasetId) || null;
            const activePairing = tf.pairings[tf.roundIndex - 1] || tf.pairings[0];
            const sortingTeamId = activePairing?.sortingTeamId || 'team1';
            const holdingTeamId = activePairing?.holdingTeamId || 'team2';
            const isSorting = selectedTeamId === sortingTeamId;
            const isHolding = selectedTeamId === holdingTeamId;
            const isSpectator = !isSorting && !isHolding;

            const prepRemainingSec = getToyFactoryPrepSeconds(round, toyNowMs);
            const timerStage = getToyFactoryTimerStage(round);
            const actionRemainingSec =
              round.status === 'ACTIVE' &&
              round.timerEndAt !== null &&
              round.timerEndAt !== undefined
                ? Math.max(0, Math.ceil((round.timerEndAt - toyNowMs) / 1000))
                : round.timerStartedAt !== null
                ? Math.max(
                    0,
                    Math.ceil(
                      (round.durationSeconds * 1000 - (toyNowMs - round.timerStartedAt)) / 1000
                    )
                  )
                : round.timerRemainingMs !== null
                ? Math.max(0, Math.ceil(round.timerRemainingMs / 1000))
                : round.durationSeconds;

            const saboteurDraftKey = `krampus_g3_sort:${round.id}:${tf.roundIndex}:${tf.selectedDatasetId}:${selectedTeamId}`;
            const mySaboteurSubmission = tf.saboteurSubmissions?.[selectedTeamId];
            const usedBlackoutCharge = (tf.blackoutUsedByTeams || []).includes(selectedTeamId);
            const isBlackoutRunning = isToyFactoryBlackoutActive(tf, toyNowMs);
            const isFinalMinuteLocked = actionRemainingSec <= GAME3_BLACKOUT_LOCKOUT_SECONDS;
            const canClickBlackout =
              tf.phase === 'ACTION' &&
              isSpectator &&
              round.isTimerRunning !== false &&
              !usedBlackoutCharge &&
              !isBlackoutRunning &&
              !isFinalMinuteLocked &&
              !isAnyActionPending;

            return (
              <div className="flex-1 flex flex-col gap-3">
                {/* Round & 4-Role Pairings Header */}
                <div className="rounded-2xl bg-[#2B1B24] border-2 border-[#C89D54] p-3">
                  <div className="flex items-center justify-between text-xs font-mono text-[#F6C76A] font-bold mb-2">
                    <span>
                      กะที่ {tf.roundIndex}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#4A0E17] border border-[#C89D54]/70 text-[#FFF6EA]">
                      {isSorting
                        ? '🧩 พวกเจ้าคือทีมเรียง'
                        : isHolding
                        ? '🃏 พวกเจ้าคือทีมถือคำตอบ'
                        : '😈 พวกเจ้าคือทีมแกล้ง'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="rounded-xl bg-[#2A1912] border border-[#C89D54]/50 px-2.5 py-1.5">
                      <div className="text-amber-300 font-bold">🃏 ถือคำตอบ</div>
                      <div className="font-black text-[#FFF6EA] truncate">
                        {getDisplayTeamLabel(teams[holdingTeamId], holdingTeamId)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#16271C] border border-emerald-500/50 px-2.5 py-1.5">
                      <div className="text-emerald-300 font-bold">🧩 เรียง</div>
                      <div className="font-black text-[#FFF6EA] truncate">
                        {getDisplayTeamLabel(teams[sortingTeamId], sortingTeamId)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-rose-950/70 border border-rose-500/50 px-2.5 py-1.5">
                      <div className="text-rose-300 font-bold">😈 แกล้ง</div>
                      <div className="font-black text-[#FFF6EA] leading-snug">
                        {TEAM_ORDER.filter((t) => t !== sortingTeamId && t !== holdingTeamId)
                          .map((t) => getDisplayTeamLabel(teams[t], t))
                          .join(', ')}
                      </div>
                    </div>
                  </div>
                  {tf.phase !== 'TOPIC_SELECT' && activeDataset && (
                    <div className="mt-2 rounded-xl bg-[#1E1418] border border-[#C89D54]/60 px-3 py-2 text-center space-y-1.5">
                      <div className="text-xs font-black text-[#F6C76A]">{activeDataset.title}</div>
                      <div className="text-[11px] font-bold text-[#F3E8D2]">
                        {activeDataset.direction}
                      </div>
                      {activeDataset.imageUrl && (
                        <div className="flex items-center justify-center pt-0.5">
                          <button
                            type="button"
                            onClick={() => setShowGame3ImageModal(true)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#3B2430] hover:bg-[#4F3141] border border-[#F6C76A]/70 text-[#F6C76A] font-black text-xs shadow active:scale-95 transition"
                          >
                            🖼️ ดูรูปโผ #1–#12
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Simple Full-Screen Image Modal for Optional Game 3 Category Image (Leaves Sort State Untouched) */}
                {showGame3ImageModal && activeDataset?.imageUrl && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 gap-3"
                  >
                    <div className="w-full max-w-lg flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-[#F6C76A] truncate">
                        🖼️ รูปโผ #1–#12
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowGame3ImageModal(false)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow"
                      >
                        ✕ ปิดรูป
                      </button>
                    </div>
                    <img
                      src={activeDataset.imageUrl}
                      alt={activeDataset.title}
                      className="max-h-[82dvh] max-w-full w-auto object-contain rounded-2xl border-2 border-[#F6C76A]/65 shadow-2xl"
                    />
                  </div>
                )}

                {/* ROLE_ANNOUNCE: Pre-round role call before blind box selection */}
                {(tf.phase === 'ROLE_ANNOUNCE' || isToyFactoryRoleCall) && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1E1418] border-2 border-[#C89D54] p-6 text-center gap-3">
                    <div className="text-5xl">
                      {isSorting ? '🧩' : isHolding ? '🃏' : '😈'}
                    </div>
                    <h3 className="text-2xl font-black text-[#F6C76A]">
                      {isSorting
                        ? 'รอบนี้พวกเจ้าเป็นทีมเรียง!'
                        : isHolding
                        ? 'รอบนี้พวกเจ้าเป็นทีมถือคำตอบ!'
                        : 'รอบนี้พวกเจ้าเป็นทีมแกล้ง!'}
                    </h3>
                    <p className="text-sm font-bold text-[#F3E8D2] max-w-xs leading-relaxed">
                      {isSorting
                        ? 'เดี๋ยวข้าให้เลือกของขวัญหนึ่งกล่อง แล้วไปเรียงของข้างในหน้าเวที'
                        : isHolding
                        ? 'ข้าให้ดูคำตอบแค่ 60 วิ จำให้ดี ทีมเรียงต้องพึ่งพวกเจ้านะ~'
                        : 'พอทีมเรียงเริ่มเรียงเมื่อไหร่ ดับไฟแกล้งพวกมันเลย~'}
                    </p>
                    {!isSpectator && <Game3PayoutTable />}
                  </div>
                )}

                {/* TOPIC_SELECT: 6 Illustrated Colorful Gift Boxes (2-Step Select -> Confirm) */}
                {tf.phase === 'TOPIC_SELECT' && !isToyFactoryRoleCall && (
                  <div className="flex-1 flex flex-col">
                    {isSorting ? (
                      <>
                        {/* Krampus Prompt Callout */}
                        <div className="flex items-end gap-2.5 pt-1 pb-2">
                          <img
                            src={KRAMPUS_SPRITES.gift}
                            alt="ครามปุส"
                            className="w-[68px] h-[82px] object-contain shrink-0"
                          />
                          <div className="px-4 py-2.5 rounded-[18px_18px_18px_4px] bg-[#3B2430] ring-1 ring-white/10">
                            <div className="text-lg font-bold leading-snug text-[#FFF6EA]">
                              เลือกกล่องของขวัญ 1 ใบ
                            </div>
                            <div className="text-xs text-[#CDBFB0]">
                              ข้างในมีอะไรให้เรียง ข้าไม่บอก~
                            </div>
                          </div>
                        </div>

                        {/* 2-Column Tactile Gift Box Grid */}
                        <div className="grid grid-cols-2 gap-3 pt-2 content-start flex-1">
                          {datasets.slice(0, 6).map((ds, dIdx) => {
                            const used = tf.usedDatasetIds.includes(ds.id);
                            const chosen = confirmedDatasetId === ds.id;
                            const [bg, ribbon] = pickBoxColor(dIdx + 1);
                            return (
                              <button
                                key={ds.id}
                                type="button"
                                disabled={used || isAnyActionPending}
                                aria-pressed={chosen}
                                onClick={() => setConfirmedDatasetId(chosen ? null : ds.id)}
                                className={`min-h-[146px] flex flex-col items-center justify-end gap-2.5 px-2 pt-3.5 pb-3 rounded-[20px] transition-all active:scale-[0.97] disabled:cursor-not-allowed touch-manipulation ${
                                  used
                                    ? 'bg-[#221A2B]/65 opacity-45'
                                    : chosen
                                    ? 'bg-[#4A2E38] border-2 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                                    : 'bg-[#2D2238]/90 ring-1 ring-white/15 hover:ring-amber-300/40'
                                }`}
                              >
                                <div style={{ paddingTop: 22 }}>
                                  <GiftBox
                                    n={dIdx + 1}
                                    bg={used ? '#3E3342' : bg}
                                    ribbon={used ? '#5B4E60' : ribbon}
                                    size="88px"
                                    glow={chosen}
                                    isOpen={chosen && !used}
                                  />
                                </div>
                                <span
                                  className="text-sm font-bold"
                                  style={{
                                    color: used ? '#9A8E98' : chosen ? '#FDE68A' : '#E6D8C6',
                                  }}
                                >
                                  {used ? 'เปิดไปแล้ว' : `กล่อง ${dIdx + 1}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Sticky Bottom Gold Confirm CTA */}
                        {(() => {
                          const chosenIdx = datasets.slice(0, 6).findIndex((d) => d.id === confirmedDatasetId);
                          const ready = chosenIdx >= 0;
                          return (
                            <SafeActionButton
                              type="button"
                              disabled={!ready || isAnyActionPending}
                              loadingText="กำลังเปิดกล่อง..."
                              onClick={() => {
                                if (!ready || !confirmedDatasetId) return;
                                const id = confirmedDatasetId;
                                setConfirmedDatasetId(null);
                                selectToyFactoryDataset(selectedTeamId, id, chosenIdx + 1);
                              }}
                              className={`mt-4 mb-1 w-full min-h-[54px] rounded-2xl text-lg font-bold transition touch-manipulation ${
                                ready
                                  ? 'bg-[#F6C76A] text-[#1E1629] shadow-[0_8px_24px_rgba(246,199,106,0.3)]'
                                  : 'bg-[#2B2238] text-[#9A8E98] ring-1 ring-white/10'
                              }`}
                            >
                              {ready ? `เปิดกล่อง ${chosenIdx + 1}` : 'เลือกกล่องของขวัญ 1 ใบ'}
                            </SafeActionButton>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#241D33]/90 ring-1 ring-white/15 p-6 text-center gap-3">
                        <div className="pt-6">
                          <GiftBox n="?" bg="#9B4DCA" ribbon="#7CF0C8" size="120px" showBow={false} />
                        </div>
                        <h3 className="text-xl font-bold text-[#FFF6EA]">
                          รอ {getDisplayTeamLabel(teams[sortingTeamId], sortingTeamId)} เลือกกล่องอยู่...
                        </h3>
                        <p className="text-sm text-[#CDBFB0]">
                          {isHolding
                            ? 'เปิดกล่องเมื่อไหร่ คำตอบจะโผล่ในมือถือ เตรียมจำให้ดี'
                            : 'ระหว่างนี้คิดแผนแกล้งไว้ได้เลย~'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* TOPIC_REVEAL */}
                {tf.phase === 'TOPIC_REVEAL' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#2B1B24] border-2 border-[#C89D54] p-6 text-center gap-2">
                    <div className="text-4xl animate-bounce">🎁✨</div>
                    <div className="text-sm font-black text-[#F6C76A]">
                      กล่องที่ {tf.categoryBoxIndex || 1} มีอะไรอยู่นะ?
                    </div>
                    <div className="text-lg font-black text-[#FFF6EA]">{activeDataset?.title}</div>
                    <div className="text-xs font-bold text-[#F3E8D2]">
                      {isHolding ? 'เตรียมจำให้ดี ข้าให้ดูแค่ 60 วิ' : 'ทีมถือคำตอบกำลังจะได้ดูคำตอบแล้ว'}
                    </div>
                  </div>
                )}

                {/* PREP_10S (60s Memorization Window) / ACTION (120s Sorting) */}
                {(tf.phase === 'PREP_10S' || tf.phase === 'ACTION') &&
                  (() => {
                    const isPeekWindowOpen = isToyFactoryPeekWindowOpen(
                      tf.phase,
                      toyNowMs,
                      tf.prepEndsAt
                    );
                    const isHostUnlocked = Boolean(tf.game3CardsUnlocked);
                    const showAssignedCards =
                      (isPeekWindowOpen && timerStage === 'RUNNING') || isHostUnlocked;
                    const activePeekSeconds = prepRemainingSec;

                    return (
                      <div className="flex-1 flex flex-col gap-3.5 overflow-y-auto pb-4">
                        {isHolding && (
                          <>
                            {isHostUnlocked ? (
                              <div className="rounded-2xl bg-emerald-500 text-slate-950 border-2 border-white p-3 text-center font-black shadow-lg">
                                🔓 ข้าใจดี เปิดคำตอบให้ดูหมดเลย~
                              </div>
                            ) : showAssignedCards ? (
                              <div
                                className="rounded-2xl border-2 border-black bg-amber-500 p-3 text-center font-black text-black"
                              >
                                จำให้ทันล่ะ เหลือ {prepRemainingSec} วิ เลื่อนลงไปดูให้ครบทุกใบ
                              </div>
                            ) : null}

                            {showAssignedCards ? (
                              <div className="space-y-3 overflow-y-auto pr-1">
                                {!isHostUnlocked && activePeekSeconds > 0 && (
                                  <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-amber-400/50">
                                    <div
                                      className="bg-amber-400 h-full transition-all duration-200"
                                      style={{
                                        width: `${Math.min(
                                          100,
                                          (activePeekSeconds / TOY_FACTORY_PREP_SECONDS) * 100
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                )}
                                {tf.assignments.map((a, idx) => {
                                  const isWildcard = isToyFactoryWildcard(a);
                                  const unitText = activeDataset?.unitLabel || 'หน่วย';
                                  return (
                                    <div
                                      key={`${a.itemId}-${idx}`}
                                      className={`rounded-2xl p-4 border-2 transition-all ${
                                        isWildcard
                                          ? 'bg-gradient-to-br from-[#3B0764]/90 to-[#4C0519]/90 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.35)]'
                                          : 'bg-slate-900 border-slate-700'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-black text-amber-300">
                                          👤 {a.memberName}
                                        </span>
                                        {isWildcard && (
                                          <span className="px-2.5 py-0.5 rounded-full bg-rose-600/90 border border-fuchsia-300/70 text-[11px] font-black text-amber-100">
                                            🎭 ตัวป่วน
                                          </span>
                                        )}
                                      </div>
                                      {isWildcard && !isHostUnlocked ? (
                                        <div className="mt-2 flex items-center gap-2.5">
                                          <span
                                            className="text-2xl font-black text-fuchsia-300"
                                            style={{
                                              textShadow: '0 0 14px rgba(232,121,249,0.85)',
                                            }}
                                          >
                                            ?
                                          </span>
                                          <span className="text-lg font-black text-amber-200 tabular-nums">
                                            · {a.realValue || `? ${unitText}`}
                                          </span>
                                        </div>
                                      ) : (
                                        <>
                                          <div className="mt-1.5 text-lg font-black text-white">
                                            {a.label}
                                          </div>
                                          {isHostUnlocked && a.realValue && (
                                            <div className="mt-1 inline-block px-3 py-1 rounded-xl bg-emerald-950/80 border border-emerald-400/60 font-mono text-sm font-black text-emerald-300">
                                              {a.realValue}
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              tf.phase === 'PREP_10S' && timerStage !== 'EXPIRED' && prepRemainingSec > 0 ? (
                              <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1E1418] border-2 border-[#C89D54] p-6 text-center gap-3">
                                <div className="text-5xl">🃏</div>
                                <h3 className="text-xl font-black text-[#F6C76A]">
                                  {timerStage === 'PAUSED'
                                    ? 'ข้าหยุดเวลาไว้ก่อน ห้ามแอบดูนะ~'
                                    : 'คำตอบกำลังจะมาแล้ว...'}
                                </h3>
                                <p className="text-sm font-bold text-[#F3E8D2] leading-relaxed">
                                  {timerStage === 'PAUSED'
                                    ? `เหลืออีก ${prepRemainingSec} วิ เดี๋ยวข้าเปิดให้ดูต่อ`
                                    : `ข้าเริ่มจับเวลาเมื่อไหร่ มีเวลาจำแค่ ${prepRemainingSec} วิ ใบไหนเป็นตัวป่วน จะเห็นแค่ตัวเลข ชื่อต้องเดาเอาเอง`}
                                </p>
                              </div>
                              ) : (
                              <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-950 border-4 border-rose-500/80 p-6 text-center gap-3 shadow-xl">
                                <Lock className="w-14 h-14 text-rose-400 animate-pulse" />
                                <h3 className="text-xl font-black text-white">
                                  หมดเวลาดูแล้ว~
                                </h3>
                                <p className="text-sm font-bold text-amber-300 leading-relaxed">
                                  จำได้แค่ไหน บอกทีมเรียงไปแค่นั้นแหละ พลาดเกิน 3 ช่อง ข้าสาปพวกเจ้าแน่
                                </p>
                              </div>
                              )
                            )}
                          </>
                        )}

                        {isSorting && (
                          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-emerald-950/40 border-2 border-emerald-500/60 p-5 text-center gap-3">
                            <div className="text-4xl">
                              {isBlackoutRunning ? '⚙️' : '🏃'}
                            </div>
                            <h3 className="text-xl font-black text-white">
                              {tf.phase === 'PREP_10S'
                                ? timerStage === 'RUNNING'
                                  ? `อีก ${prepRemainingSec} วิ ได้เรียงแน่ เตรียมตัว!`
                                  : 'ทีมถือคำตอบเตรียมจำอยู่ รอก่อนนะ~'
                                : timerStage === 'NOT_STARTED'
                                ? 'ไปยืนรอหน้าเวทีได้เลย ข้ายังไม่จับเวลา~'
                                : timerStage === 'EXPIRED'
                                ? 'หมดเวลา! วางมือได้แล้ว~'
                                : isBlackoutRunning
                                ? 'ไฟดับ! มองไม่เห็นเวลาก็เรียงต่อไปสิ~'
                                : 'ถามทีมถือคำตอบ แล้วรีบไปเรียงหน้าเวที!'}
                            </h3>
                            <p className="text-xs text-emerald-200 font-semibold">
                              ห้ามแอบดูมือถือทีมถือคำตอบนะ ข้าเห็นหมดแหละ~
                            </p>
                          </div>
                        )}

                        {isSpectator && (
                          <div className="flex flex-col gap-3">
                            {/* While sorting, the 12-item board needs the room: the button label says enough */}
                            {tf.phase === 'PREP_10S' && (
                              <div className="rounded-2xl bg-slate-900 border border-slate-700 p-4 text-center">
                                <div className="text-xs font-bold text-slate-300">
                                  {timerStage === 'RUNNING'
                                    ? `ทีมถือคำตอบกำลังจำอยู่ เหลือ ${prepRemainingSec} วิ`
                                    : 'ทีมถือคำตอบเตรียมจำอยู่ รอก่อนนะ~'}
                                </div>
                              </div>
                            )}

                            <SafeActionButton
                              type="button"
                              disabled={!canClickBlackout}
                              loadingText="กำลังดับไฟ..."
                              onClick={() => triggerToyFactoryBlackout(selectedTeamId)}
                              className={`${
                                tf.phase === 'ACTION' ? 'min-h-[56px] px-4 py-2' : 'min-h-[150px] p-6'
                              } rounded-3xl border-4 border-black flex flex-col items-center justify-center gap-2 font-black transition-all ${
                                canClickBlackout
                                  ? 'bg-[#4A0E17] hover:bg-[#6A1622] active:scale-95 text-[#FFF6EA] border-[#C89D54] shadow-[6px_6px_0px_#000] animate-pulse'
                                  : 'bg-slate-800 text-slate-400 cursor-not-allowed opacity-75'
                              }`}
                            >
                              {tf.phase !== 'ACTION' && <span className="text-4xl">⚙️</span>}
                              <span className={tf.phase === 'ACTION' ? 'text-base' : 'text-2xl'}>
                                {tf.phase === 'ACTION' && usedBlackoutCharge
                                  ? 'ดับไฟไปแล้ว รอบนี้หมดสิทธิ์~'
                                  : isBlackoutRunning
                                  ? 'มืดอยู่เลย~'
                                  : isFinalMinuteLocked && tf.phase === 'ACTION'
                                  ? '🔒 นาทีสุดท้าย ข้าไม่ให้ดับแล้ว'
                                  : 'ดับไฟนาฬิกา'}
                              </span>
                              {tf.phase !== 'ACTION' && (
                                <span className="text-xs font-bold">
                                  รอทีมเรียงเริ่มเรียงก่อน ค่อยกด
                                </span>
                              )}
                            </SafeActionButton>

                            {tf.phase === 'ACTION' && (
                              <Game3SaboteurSortBoard
                                key={saboteurDraftKey}
                                storageKey={saboteurDraftKey}
                                items={activeDataset?.items || []}
                                timerStage={timerStage}
                                hasSubmitted={Boolean(tf.saboteurSubmissions?.[selectedTeamId])}
                                isPending={isAnyActionPending}
                                onSubmit={(order) =>
                                  submitToyFactorySaboteurSort(selectedTeamId, order)
                                }
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* REVEAL_JUDGE (With Universal Outcome Border & Host Card Unlock) */}
                {(tf.phase === 'REVEAL_JUDGE' || tf.phase === 'ROUND_SUMMARY') && (() => {
                  const tfDelta = isRevealed ? computeTeamRoundCoinDelta(state, selectedTeamId) : 0;
                  const tfOutcome = getAnswerOutcomeFeedbackStyle(tfDelta);
                  const roundScore = getToyFactoryRoundScore(tf.revealSlots);
                  return (
                    <div className="flex-1 flex flex-col gap-3 overflow-y-auto">
                      <div
                        className={`flex flex-col items-center justify-center rounded-3xl p-6 text-center gap-2 ${
                          isRevealed
                            ? tfOutcome.containerClass
                            : 'bg-slate-900 border-2 border-amber-400/60'
                        }`}
                      >
                        {isRevealed ? (
                          <div
                            className={`px-4 py-1.5 rounded-full font-mono font-black text-base border-2 shadow ${tfOutcome.badgeClass}`}
                          >
                            {tfOutcome.badgeText}
                          </div>
                        ) : (
                          <div className="text-4xl">🔍</div>
                        )}
                        <h3 className="text-xl font-black text-amber-300">
                          {isRevealed ? 'ข้าตรวจเสร็จแล้ว~' : 'ข้ากำลังตรวจทีละกล่อง...'}
                        </h3>
                        {isRevealed && isSpectator && (
                          <p className="text-sm font-bold text-[#FFF6EA]">
                            {mySaboteurSubmission
                              ? `พวกเจ้าเรียงในมือถือถูก ${mySaboteurSubmission.correctCount ?? 0} จาก 12 ช่อง`
                              : 'พวกเจ้าไม่ได้ส่งลำดับมาให้ข้า'}
                          </p>
                        )}
                        {isRevealed && isSorting && (
                          <p className="text-sm font-bold text-[#FFF6EA]">
                            {roundScore.isPerfect
                              ? 'ถูกหมดเลยรึ... ชิ ข้าแถมให้อีก 200 ฿!'
                              : `ผิด ${roundScore.wrongCount} ช่อง ข้าหักไป ${GAME3_BASE_REWARD - roundScore.sortingReward} ฿`}
                          </p>
                        )}
                        {isRevealed && isHolding && (
                          <p className="text-sm font-bold text-[#FFF6EA]">
                            {roundScore.holdingReward > 0
                              ? 'จำแม่นนี่ ข้าให้รางวัล~'
                              : roundScore.isHoldingCursed
                              ? '💀 ผิดเกิน 3 ช่อง โดนข้าสาป! ห้องสุดท้ายเริ่มด้วย 2 ❤️'
                              : 'รอดคำสาปไปได้นะรอบนี้~'}
                          </p>
                        )}
                        <p className="text-xs text-slate-300">
                          ดูเฉลยบนจอใหญ่ได้เลย
                        </p>
                        {isRevealed && !isSpectator && (
                          <Game3PayoutTable wrongCount={roundScore.wrongCount} />
                        )}
                      </div>

                      {Boolean(tf.game3CardsUnlocked) && tf.assignments.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-black text-emerald-300 text-center">
                            🔓 คำตอบของรอบนี้
                          </div>
                          {tf.assignments.map((a, idx) => (
                            <div
                              key={`${a.itemId}-${idx}`}
                              className="rounded-2xl p-3.5 bg-slate-900 border-2 border-emerald-400/60 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-black text-amber-300">
                                  👤 {a.memberName}
                                </div>
                                <div className="text-sm font-black text-white truncate">
                                  {a.label}
                                </div>
                              </div>
                              <span className="px-3 py-1 rounded-xl bg-emerald-950 border border-emerald-400 font-mono text-xs font-black text-emerald-300 shrink-0">
                                {a.realValue || a.mysteryClue || '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })()}

        {/* ==========================================================
            GAME 4: THE LAST MAN STANDING (ลานประหารคริสต์มาส)
        ========================================================== */}
        {round.gameStage === 'TRIVIA_MURDER' &&
          round.lastMan &&
          (round.status !== 'IDLE' ||
            round.lastMan.phase === 'KRAMPUS_TWIST' ||
            round.lastMan.phase === 'PART2_INTRO' ||
            round.lastMan.phase === 'PART2_STAIRCASE_PREVIEW' ||
            round.lastMan.phase === 'PART2_CLUE') &&
          (() => {
            const lms = round.lastMan;
            const myState = lms.teamStates?.[selectedTeamId] ?? {
              hearts: 3,
              isGhost: false,
              inKillingFloor: false,
              mirrorShield: false,
              activeCurse: null,
              jetpacks: 0,
              step: 0,
              isDarkFogged: false,
            };
            const active = getActiveTeamIds(teams);
            const myCurse = myState.activeCurse ? CURSE_CATALOG[myState.activeCurse] : null;
            const isPart1 = lms.phase.startsWith('PART1_');

            const handleBuyWithDebounce = (itemId: LastManShopItemId, targetId?: TeamId) => {
              if (lmsShopBusy || isAnyActionPending) return;
              setLmsShopBusy(true);
              lmsBuyItem(selectedTeamId, itemId, targetId);
              setLmsPendingTargetItem(null);
              setTimeout(() => setLmsShopBusy(false), 350);
            };

            return (
              <div className="flex-1 flex flex-col gap-3">
                {/* Part 1 Status Bar: Hearts & Zone (Hidden in Part 2 so Status/Step NEVER duplicate) */}
                {isPart1 && (
                <div className="rounded-2xl bg-slate-950 border-2 border-rose-500/70 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black">
                      <span className="px-3 py-1 rounded-xl bg-rose-950 border border-rose-500/80 text-rose-200 text-base">
                        {myState.isGhost ? '👻 เป็นวิญญาณแล้ว' : `❤️ ${myState.hearts} ดวง`}
                      </span>
                      {!myState.isGhost && (
                        <span
                          className={`px-3 py-1 rounded-xl text-xs font-black ${
                            myState.inKillingFloor
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-600 text-slate-950'
                          }`}
                        >
                          {myState.inKillingFloor ? '💀 ลานประหาร' : '🛡️ ยังรอดอยู่'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                )}

                {/* KRAMPUS_TWIST */}
                {lms.phase === 'KRAMPUS_TWIST' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-black border-4 border-rose-500 p-6 text-center gap-3">
                    <div className="text-6xl animate-bounce">👹</div>
                    <h3 className="text-2xl font-black text-amber-300">
                      มาถึงห้องสุดท้ายจนได้สินะ~
                    </h3>
                    <p className="text-sm font-bold text-slate-100 leading-relaxed">
                      เอาชีวิตให้รอด 5 รอบก่อน แล้วค่อยไปแย่งบัลลังก์ของข้า เก็บเงินไว้ให้ดี 500 ฿ แลกบันไดได้ 1 ขั้น
                    </p>
                  </div>
                )}

                {/* PART1_TRIVIA (Standard 4-Choice Trivia A-D, 60s) */}
                {lms.phase === 'PART1_TRIVIA' && (
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="rounded-2xl bg-[#1E1418] border-2 border-[#C89D54] p-4 text-center">
                      <div className="text-[11px] font-mono font-black text-[#F6C76A] mb-1">
                        {getRoom4Label(lms.part1Round)}
                      </div>
                      <div className="text-base md:text-lg font-black text-[#FFF6EA] leading-snug">
                        {round.questionText}
                      </div>
                    </div>

                    {round.status === 'IDLE' ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1E1418]/90 border-2 border-[#C89D54]/70 p-6 text-center gap-3">
                        <div className="text-4xl">🎙️</div>
                        <h3 className="text-lg font-black text-[#F6C76A]">
                          คิดไว้ก่อนเลย
                        </h3>
                        <p className="text-xs text-[#E6D8C6]/80 font-semibold">
                          เดี๋ยวข้าเปิดตัวเลือกให้ เปิดปุ๊บ เวลาเดินปั๊บนะ~
                        </p>
                      </div>
                    ) : mySubmission ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-emerald-950/80 border-4 border-emerald-400 p-6 text-center">
                        <CheckCircle2 className="w-14 h-14 text-emerald-400 mb-2" />
                        <div className="text-2xl font-black text-white">
                          ตอบข้อ {mySubmission.value} ไปแล้ว
                        </div>
                        <div className="text-sm font-bold text-emerald-200 mt-1">
                          เปลี่ยนใจไม่ได้แล้วนะ รอดูบนจอใหญ่~
                        </div>
                      </div>
                    ) : pendingSubmission ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/90 border-4 border-amber-400 p-6 text-center gap-2">
                        <Loader2 className="w-12 h-12 text-amber-400 animate-spin" />
                        <div className="text-xl font-black text-white">
                          แป๊บนึงนะ กำลังส่งข้อ {String(pendingSubmission.payload?.value ?? '...')} ให้ข้า...
                        </div>
                      </div>
                    ) : isG4TimerExpired ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#2B1B24] border-2 border-rose-500/80 p-6 text-center gap-2">
                        <Lock className="w-10 h-10 text-rose-400 mb-1" />
                        <div className="text-lg font-black text-rose-200">
                          {round.status !== 'ACTIVE'
                            ? '⏳ ใจเย็น ข้ายังไม่จับเวลา~'
                            : '⏰ หมดเวลาแล้ว~!'}
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col justify-between gap-3 my-auto">
                        <div className="grid grid-cols-1 gap-2.5">
                          {round.choices.slice(0, 4).map((c) => {
                            const isSelected = g4TriviaDraft === c.key;
                            return (
                              <button
                                key={c.key}
                                type="button"
                                disabled={isG4TimerExpired || isAnyActionPending}
                                onClick={() => setG4TriviaDraft(c.key)}
                                className={`min-h-[56px] p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 shadow-lg transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                                  isSelected
                                    ? 'bg-[#FFE6A3] border-[#F6C76A] ring-2 ring-[#F6C76A] text-[#1E1610] shadow-[0_0_24px_rgba(246,199,106,0.55)]'
                                    : g4TriviaDraft
                                    ? 'bg-[#F3E8D2]/70 border-[#C89D54]/50 text-[#1E1610]/75'
                                    : 'bg-[#F3E8D2] hover:bg-[#FFF6EA] border-[#C89D54] text-[#1E1610]'
                                }`}
                              >
                                <span
                                  className={`w-11 h-11 rounded-xl font-mono font-black text-xl flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-[#120D0D] text-[#F6C76A]'
                                      : 'bg-[#4A0E17] text-[#F6C76A]'
                                  }`}
                                >
                                  {c.key}
                                </span>
                                <span className="font-black text-base md:text-lg leading-snug flex-1">
                                  {c.label}
                                </span>
                                {isSelected && (
                                  <span className="px-2 py-0.5 rounded-full bg-[#4A0E17] text-[#F6C76A] text-[10px] font-black shrink-0">
                                    เลือกอยู่
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <SafeActionButton
                          type="button"
                          disabled={!g4TriviaDraft || isG4TimerExpired || isAnyActionPending}
                          loadingText="⏳ กำลังส่งให้ข้า..."
                          onClick={() => {
                            if (!g4TriviaDraft || isG4TimerExpired) return;
                            submitTeamAnswer(selectedTeamId, g4TriviaDraft);
                          }}
                          className="w-full min-h-[54px] py-3.5 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-lg shadow-xl border-2 border-[#FFF6EA]/30"
                        >
                          {isG4TimerExpired
                            ? '⏱️ หมดเวลาแล้ว'
                            : g4TriviaDraft
                            ? `ตอบเลย! ข้อ ${g4TriviaDraft}`
                            : 'เลือกมาก่อนสักข้อสิ~'}
                        </SafeActionButton>
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_TRIVIA_REVEAL (With Universal Outcome Border & Badge) */}
                {lms.phase === 'PART1_TRIVIA_REVEAL' && (() => {
                  const lmsDelta = computeTeamRoundCoinDelta(state, selectedTeamId);
                  const lmsOutcome = getAnswerOutcomeFeedbackStyle(lmsDelta);
                  return (
                    <div
                      className={`flex-1 flex flex-col items-center justify-center rounded-3xl p-6 text-center gap-2.5 ${lmsOutcome.containerClass}`}
                    >
                      <div
                        className={`px-4 py-1.5 rounded-full font-mono font-black text-base border-2 shadow ${lmsOutcome.badgeClass}`}
                      >
                        {lmsOutcome.badgeText}
                      </div>
                      <div className="text-4xl">{myState.inKillingFloor ? '💀' : '🛡️'}</div>
                      <h3 className="text-xl font-black text-white">
                        {myState.isGhost
                          ? 'เป็นวิญญาณไปแล้ว รอบนี้ได้แต่ดู~'
                          : myState.inKillingFloor
                          ? 'รอบนี้ไม่รอด! ลงมาหาข้าเลย~'
                          : 'รอดไปได้อีกรอบสินะ~'}
                      </h3>
                    </div>
                  );
                })()}

                {/* PART1_MISERY_PULL */}
                {lms.phase === 'PART1_MISERY_PULL' && (
                  <div className="flex-1 flex flex-col gap-3 justify-center">
                    {lms.miseryPullTeamId === selectedTeamId ? (
                      <div className="rounded-3xl bg-red-950/80 border-4 border-amber-400 p-5 text-center space-y-3">
                        <div className="text-3xl">😈</div>
                        <h3 className="text-lg font-black text-amber-300">
                          คุณตอบผิดทีมเดียว! เลือก 1 ทีมที่รอดมาตกนรกด้วยกัน!
                        </h3>
                        <div className="grid grid-cols-1 gap-2">
                          {active
                            .filter((tid) => !(lms.teamStates?.[tid]?.isGhost) && !(lms.teamStates?.[tid]?.inKillingFloor))
                            .map((tid) => (
                              <SafeActionButton
                                key={tid}
                                type="button"
                                disabled={isAnyActionPending}
                                loadingText="กำลังลากทีม..."
                                onClick={() => lmsMiseryPull(selectedTeamId, tid)}
                                className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm border-2 border-black flex items-center justify-center gap-1.5"
                              >
                                🪝 ลาก {teams[tid].icon} {teams[tid].name} ลงลานประหาร!
                              </SafeActionButton>
                            ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-3xl bg-slate-900 border-2 border-rose-500/50 p-6 text-center">
                        <div className="text-3xl mb-2 animate-pulse">😱</div>
                        <h3 className="text-lg font-black text-white">
                          {teams[lms.miseryPullTeamId || 'team1']?.name} กำลังเลือกลากเพื่อนตกนรก 1 ทีม!
                        </h3>
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_BLACK_MARKET */}
                {lms.phase === 'PART1_BLACK_MARKET' && (
                  <div className="flex-1 flex flex-col gap-2.5">
                    {myState.isGhost ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-purple-500/50 p-6 text-center">
                        <div className="text-4xl mb-2">👻</div>
                        <h3 className="text-lg font-black text-purple-300">
                          สถานะวิญญาณ: เงินถูกแช่แข็ง!
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          ไม่สามารถซื้อหรือใช้ไอเทมในตลาดมืดได้ รอสิงร่างช่วงที่ 2!
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="rounded-xl bg-purple-950/70 border border-purple-400 px-3 py-2 text-center text-xs font-black text-amber-300">
                          🛒 ตลาดมืดเปิดแล้ว! ซื้อปุ๊บ ออกฤทธิ์ปั๊บ! (เงินคงเหลือ: {team.coins.toLocaleString()} ฿)
                        </div>

                        {lmsPendingTargetItem && (
                          <div className="rounded-2xl bg-amber-950 border-2 border-amber-400 p-3 space-y-2">
                            <div className="flex items-center justify-between text-xs font-black text-amber-300">
                              <span>🎯 เลือกทีมเป้าหมาย:</span>
                              <button
                                type="button"
                                onClick={() => setLmsPendingTargetItem(null)}
                                className="px-2 py-0.5 rounded bg-slate-800 text-white"
                              >
                                ยกเลิก
                              </button>
                            </div>
                            <div className="grid grid-cols-1 gap-1.5">
                              {active
                                .filter((tid) => {
                                  const ts = lms.teamStates?.[tid];
                                  if (!ts || ts.isGhost) return false;
                                  if (lmsPendingTargetItem === 'CURSE_BOX') return ts.inKillingFloor;
                                  return tid !== selectedTeamId;
                                })
                                .map((tid) => (
                                  <SafeActionButton
                                    key={tid}
                                    type="button"
                                    disabled={lmsShopBusy || isAnyActionPending}
                                    loadingText="กำลังซื้อ..."
                                    onClick={() => handleBuyWithDebounce(lmsPendingTargetItem, tid)}
                                    className="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs text-left flex items-center gap-1.5"
                                  >
                                    {teams[tid].icon} {teams[tid].name} ({lms.teamStates?.[tid]?.hearts ?? 0} ❤️)
                                  </SafeActionButton>
                                ))}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2 overflow-y-auto max-h-[380px] pr-1">
                          {BLACK_MARKET_ITEMS.map((item) => {
                            const rStock = lms.roundStock[item.id] ?? 0;
                            const gStock =
                              item.id === 'HELL_CHAINS'
                                ? lms.gameStock.HELL_CHAINS
                                : item.id === 'JETPACK'
                                ? lms.gameStock.JETPACK
                                : 99;
                            const stockLeft = Math.min(rStock, gStock);
                            const cantAfford = team.coins < item.price;
                            const notEligible =
                              (item.onlyKillingFloorBuyer && !myState.inKillingFloor) ||
                              (item.id === 'MIRROR_SHIELD' && myState.mirrorShield) ||
                              (item.id === 'REVIVE_POTION' && myState.hearts >= 4);
                            const hasTargets =
                              item.needsTarget === 'KILLING_FLOOR'
                                ? active.some((tid) => !(lms.teamStates?.[tid]?.isGhost) && Boolean(lms.teamStates?.[tid]?.inKillingFloor))
                                : item.needsTarget === 'RIVAL_LIVING'
                                ? active.some((tid) => tid !== selectedTeamId && !(lms.teamStates?.[tid]?.isGhost))
                                : true;
                            const disabled =
                              lmsShopBusy ||
                              isAnyActionPending ||
                              stockLeft <= 0 ||
                              cantAfford ||
                              notEligible ||
                              !hasTargets;

                            return (
                              <SafeActionButton
                                key={item.id}
                                type="button"
                                disabled={disabled}
                                loadingText="กำลังดำเนินการ..."
                                onClick={() => {
                                  if (item.needsTarget) {
                                    setLmsPendingTargetItem(item.id);
                                  } else {
                                    handleBuyWithDebounce(item.id);
                                  }
                                }}
                                className={`w-full min-h-[60px] rounded-2xl p-3 border-2 text-left transition-all ${
                                  disabled
                                    ? 'bg-[#1E1610]/55 border-slate-800 text-slate-400 opacity-55 cursor-not-allowed'
                                    : 'bg-[#F3E8D2] hover:bg-[#FFF6EA] border-[#C89D54] text-[#1E1610] active:scale-[0.98] shadow'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-black text-sm flex items-center gap-2">
                                    <img
                                      src={GAME4_ASSETS.marketIcons[item.id]}
                                      alt=""
                                      onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                                        const sib = e.currentTarget.nextElementSibling as HTMLElement | null;
                                        if (sib) sib.style.display = 'inline';
                                      }}
                                      className="w-6 h-6 object-contain"
                                    />
                                    <span className="hidden">{item.icon}</span>
                                    <span>{item.name}</span>
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="px-2 py-0.5 rounded bg-[#4A0E17] text-[#F6C76A] font-mono text-xs font-black">
                                      {item.price} ฿
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-[#1E1610]/15 font-mono text-[10px] font-black">
                                      เหลือ {stockLeft}
                                    </span>
                                  </div>
                                </div>
                                <div className="text-[11px] font-bold opacity-85 mt-1">{item.description}</div>
                              </SafeActionButton>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* PART1_MINIGAME_POSTER: Clean Non-Spoiler Teaser Waiting Screen */}
                {lms.phase === 'PART1_MINIGAME_POSTER' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1A1016]/95 border-2 border-[#C89D54] p-7 text-center gap-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
                    <div className="text-5xl">🎬</div>
                    <h3 className="text-xl font-black text-[#F6C76A]">
                      รอบนี้เล่นอะไรดีน้า~
                    </h3>
                    <p className="text-sm text-[#E6D8C6]/90">
                      เงยหน้าดูจอใหญ่เลย
                    </p>
                  </div>
                )}

                {/* MINIGAME_RULES */}
                {lms.phase === 'MINIGAME_RULES' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-[#C89D54] p-6 text-center gap-3">
                    <div className="text-5xl">📖</div>
                    <h3 className="text-xl font-black text-[#F6C76A]">
                      ฟังกติกาก่อน ดูจอใหญ่~
                    </h3>
                    <p className="text-sm text-slate-300">
                      ทีมที่ไม่ได้ลงลานก็มีอะไรให้ทำนะ
                    </p>
                  </div>
                )}

                {/* PART1_MINIGAME */}
                {lms.phase === 'PART1_MINIGAME' && (
                  <div className="flex-1 flex flex-col justify-center gap-3">
                    {/* Death Dice (Killing Floor vs Safe/Ghost Spectator Spell Vote) */}
                    {lms.activeMinigame === 'DEATH_DICE' && (!myState.inKillingFloor || myState.isGhost) && (
                      <div className="rounded-3xl bg-[#2B1B24] border-2 border-[#C89D54] p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-[#F6C76A]">
                          🔮 จะเข้าข้างใครดี?
                        </h3>
                        <p className="text-xs text-slate-300">
                          ฝั่งไหนเสียงมากกว่า แต้มของข้าก็เปลี่ยนตามนั้น
                        </p>
                        {lms.deathDiceSpectatorVotes?.[selectedTeamId] ? (
                          <div className="rounded-2xl bg-emerald-950/75 border-2 border-emerald-400 p-4 text-center space-y-1">
                            <div className="text-base font-black text-emerald-200">
                              เลือกไปแล้ว{' '}
                              {lms.deathDiceSpectatorVotes?.[selectedTeamId] === 1
                                ? '🔥 เข้าข้างครามปุส'
                                : '❄️ ช่วยเพื่อน'}
                            </div>
                            <div className="text-xs font-bold text-emerald-100/80">
                              เปลี่ยนใจไม่ได้แล้วนะ รอดูข้าทอยบนจอใหญ่~
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 gap-3">
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired || Boolean(lms.krampusRolled)}
                                onClick={() => setDeathDiceVoteDraft(1)}
                                className={`min-h-[56px] py-3.5 px-4 rounded-2xl border-2 font-black text-base flex items-center justify-between gap-2 transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                                  deathDiceVoteDraft === 1
                                    ? 'bg-rose-600 text-white border-amber-300 shadow-[0_0_22px_rgba(225,29,72,0.75)]'
                                    : deathDiceVoteDraft === -1
                                    ? 'bg-rose-950/40 text-rose-300/60 border-rose-800/50'
                                    : 'bg-rose-950/70 text-rose-200 border-rose-500'
                                }`}
                              >
                                <span>🔥 เข้าข้างครามปุส เพิ่ม 1 แต้ม</span>
                                {deathDiceVoteDraft === 1 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                                    เลือกอยู่
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired || Boolean(lms.krampusRolled)}
                                onClick={() => setDeathDiceVoteDraft(-1)}
                                className={`min-h-[56px] py-3.5 px-4 rounded-2xl border-2 font-black text-base flex items-center justify-between gap-2 transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                                  deathDiceVoteDraft === -1
                                    ? 'bg-sky-500 text-slate-950 border-white shadow-[0_0_22px_rgba(56,189,248,0.75)]'
                                    : deathDiceVoteDraft === 1
                                    ? 'bg-sky-950/40 text-sky-300/60 border-sky-800/50'
                                    : 'bg-sky-950/70 text-sky-200 border-sky-500'
                                }`}
                              >
                                <span>❄️ ช่วยเพื่อน ลดครามปุส 1 แต้ม</span>
                                {deathDiceVoteDraft === -1 && (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-950 text-sky-300 text-[10px] font-black">
                                    เลือกอยู่
                                  </span>
                                )}
                              </button>
                            </div>
                            <SafeActionButton
                              type="button"
                              disabled={
                                !deathDiceVoteDraft ||
                                isAnyActionPending ||
                                isG4TimerExpired ||
                                Boolean(lms.krampusRolled)
                              }
                              loadingText="⏳ กำลังส่งให้ข้า..."
                              onClick={() => {
                                if (!deathDiceVoteDraft || isG4TimerExpired) return;
                                lmsMinigameAction(selectedTeamId, {
                                  subType: 'DEATH_DICE_VOTE',
                                  modifier: deathDiceVoteDraft,
                                });
                              }}
                              className="w-full min-h-[54px] py-3.5 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-xl"
                            >
                              {isG4TimerExpired
                                ? '⏰ หมดเวลาแล้ว~!'
                                : deathDiceVoteDraft === 1
                                ? 'ขอเข้าข้างครามปุส!'
                                : deathDiceVoteDraft === -1
                                ? 'ขอช่วยเพื่อน!'
                                : 'เลือกข้างมาก่อนสิ~'}
                            </SafeActionButton>
                          </>
                        )}
                      </div>
                    )}

                    {/* Death Dice (Killing Floor Individual Colored Die Roll) */}
                    {lms.activeMinigame === 'DEATH_DICE' && myState.inKillingFloor && !myState.isGhost && (
                      <div className="rounded-3xl bg-[#2B1B24] border-2 border-[#C89D54] p-5 text-center space-y-4">
                        <h3 className="text-lg font-black text-[#F6C76A]">
                          🎲 ทอยแข่งกับข้า กล้าไหมล่ะ~
                        </h3>
                        <div className="flex justify-center py-2">
                          <Dice3DCube
                            value={lms.teamDiceRolls?.[selectedTeamId]}
                            size={112}
                            variant={selectedTeamId}
                          />
                        </div>
                        {!lms.teamDiceRolls?.[selectedTeamId] ? (
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending || Boolean(lms.krampusRolled)}
                            loadingText="กำลังทอยเต๋า..."
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, { subType: 'DEATH_DICE' })
                            }
                            className="w-full min-h-[56px] py-4 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] text-[#120D0D] font-black text-xl border-2 border-white flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg"
                          >
                            🎲 ทอยเลย!
                          </SafeActionButton>
                        ) : (
                          <div className="rounded-2xl bg-slate-950/80 border border-amber-400/60 px-4 py-3 text-sm font-bold text-[#F3E8D2] space-y-1">
                            <div className="text-base font-black text-[#F6C76A]">
                              🎲 พวกเจ้าทอยได้ {lms.teamDiceRolls?.[selectedTeamId]} แต้ม อย่าเพิ่งบอกใครล่ะ~
                            </div>
                            <div className="text-xs text-[#E6D8C6]/85">
                              รอทีมอื่นก่อน เดี๋ยวเปิดพร้อมกันบนจอใหญ่
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Poisoned Wine — Tactile 2x2 Illustrated Chalices (NO text buttons) */}
                    {lms.activeMinigame === 'POISONED_WINE' && (!myState.inKillingFloor || myState.isGhost) && (() => {
                      const isPoisonConfirmed = Boolean(lms.poisonConfirmedTeams?.[selectedTeamId]);
                      const confirmedList =
                        lmsPoisonPicks.length > 0
                          ? lmsPoisonPicks
                          : (lms.poisonedChalices || []);
                      return (
                        <div className="rounded-3xl bg-gradient-to-b from-[#2B121C] to-[#170A10] border-2 border-[#C89D54] p-4 text-center space-y-3 shadow-2xl">
                          <div className="space-y-0.5">
                            <h3 className="text-base font-black text-[#F6C76A]">
                              ☠️ แอบวางยาแก้วไหนดี?
                            </h3>
                            <div className="text-xs font-bold text-[#F3E8D2]/85">
                              วางได้แก้วเดียว จะไปซ้ำกับใครไหม ข้าไม่บอกหรอก~
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-[#380B15]/80 border border-[#C89D54]/40">
                            {[1, 2, 3, 4].map((num) => {
                              const picked = isPoisonConfirmed
                                ? confirmedList.includes(num)
                                : lmsPoisonPicks.includes(num);
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  disabled={isPoisonConfirmed || isG4TimerExpired || isAnyActionPending}
                                  onClick={() => setLmsPoisonPicks(picked ? [] : [num])}
                                  aria-label={`แก้วหมายเลข ${num}`}
                                  className={`relative flex flex-col items-center justify-center rounded-2xl p-1.5 min-h-[120px] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed ${
                                    picked
                                      ? 'bg-emerald-950/60 ring-2 ring-emerald-400 -translate-y-1.5 scale-[1.03] shadow-[0_0_24px_rgba(16,185,129,0.55)]'
                                      : 'bg-[#1D0B12]/70 hover:bg-[#2B121C] opacity-85'
                                  }`}
                                >
                                  {picked && (
                                    <span className="absolute top-1.5 right-2 text-lg drop-shadow-[0_0_8px_rgba(52,211,153,0.95)] animate-bounce">
                                      ☠️
                                    </span>
                                  )}
                                  <div className="w-24 h-28">
                                    <GothicWineChalice
                                      numeral={num}
                                      variant={picked ? 'poisoned' : 'normal'}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {isPoisonConfirmed ? (
                            <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400 p-3.5 space-y-1">
                              <div className="text-base font-black text-emerald-300">
                                วางยาแก้ว {confirmedList.join(' กับ ')} แล้ว อย่าหลุดปากล่ะ~
                              </div>
                              <div className="text-xs font-bold text-[#F3E8D2]/85">
                                ทีนี้ก็รอดูว่าใครจะดื่ม
                              </div>
                            </div>
                          ) : (
                            <div className="pt-1">
                              <SafeActionButton
                                type="button"
                                disabled={
                                  lmsPoisonPicks.length === 0 ||
                                  isG4TimerExpired ||
                                  isAnyActionPending
                                }
                                loadingText="⏳ กำลังส่งให้ข้า..."
                                onClick={() =>
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'POISON_SET',
                                    chalices: lmsPoisonPicks,
                                    confirm: true,
                                  })
                                }
                                className="w-full min-h-[54px] py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-[#0B1410] font-black text-base shadow-[0_8px_24px_rgba(0,0,0,0.8)] border-2 border-white/25"
                              >
                                {isG4TimerExpired
                                  ? '⏰ หมดเวลาแล้ว~!'
                                  : lmsPoisonPicks.length > 0
                                  ? '☠️ วางยาเลย!'
                                  : 'เลือกแก้วมาก่อนสิ~'}
                              </SafeActionButton>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {lms.activeMinigame === 'POISONED_WINE' && myState.inKillingFloor && !myState.isGhost && (() => {
                      const pickedChalice = lms.chalicePicks?.[selectedTeamId];
                      const activeChalice = pickedChalice ?? pendingChalicePick;
                      return (
                        <div className="rounded-3xl bg-gradient-to-b from-[#3A0C16] to-[#1A080D] border-2 border-[#C89D54] p-4 text-center space-y-3 shadow-2xl">
                          <h3 className="text-base font-black text-[#FFF6EA]">
                            {pickedChalice
                              ? `🍷 ดื่มแก้ว ${pickedChalice} ไปแล้ว`
                              : '🍷 แก้วไหนดีน้า ดื่มให้ดีล่ะ~'}
                          </h3>

                          <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-[#270810]/85 border border-[#C89D54]/45">
                            {[1, 2, 3, 4].map((num) => {
                              const isDrunk = pickedChalice === num;
                              const isSelected = activeChalice === num;
                              const isDimmed = activeChalice !== null && !isSelected;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  disabled={Boolean(pickedChalice) || isG4TimerExpired || isAnyActionPending}
                                  onClick={() => setPendingChalicePick(num)}
                                  aria-label={`แก้วหมายเลข ${num}`}
                                  className={`relative flex flex-col items-center justify-center rounded-2xl p-1.5 min-h-[120px] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed ${
                                    isDrunk
                                      ? 'bg-[#1D171A]/90 ring-2 ring-emerald-400/90 shadow-[0_0_24px_rgba(16,185,129,0.4)]'
                                      : isSelected
                                      ? 'bg-[#4A1A12]/80 ring-2 ring-[#F6C76A] -translate-y-2 scale-105 shadow-[0_0_28px_rgba(246,199,106,0.6)]'
                                      : isDimmed
                                      ? 'bg-[#16070B]/60 opacity-45'
                                      : 'bg-[#1D0B12]/75 hover:bg-[#2F111A]'
                                  }`}
                                >
                                  {isDrunk && (
                                    <span className="absolute top-1.5 right-1.5 z-10 px-2 py-0.5 rounded-full bg-emerald-950/95 border border-emerald-400/80 text-[10px] font-black text-emerald-200 shadow">
                                      ✓ ดื่มแล้ว
                                    </span>
                                  )}
                                  <div className="w-24 h-28">
                                    <GothicWineChalice
                                      numeral={num}
                                      variant={isDrunk ? 'empty' : isSelected ? 'selected' : 'normal'}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {pickedChalice ? (
                            <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400 p-3.5 space-y-1">
                              <div className="text-base font-black text-emerald-300">
                                รสชาติเป็นไงบ้าง? รอดูบนจอใหญ่~
                              </div>
                            </div>
                          ) : (
                            <div className="pt-1">
                              <SafeActionButton
                                type="button"
                                disabled={
                                  pendingChalicePick === null ||
                                  isG4TimerExpired ||
                                  isAnyActionPending
                                }
                                loadingText="⏳ กำลังส่งให้ข้า..."
                                onClick={() => {
                                  if (pendingChalicePick === null || isG4TimerExpired) return;
                                  const chalice = pendingChalicePick;
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'CHALICE_PICK',
                                    chalice,
                                  });
                                }}
                                className="w-full min-h-[54px] py-3.5 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-[0_8px_24px_rgba(0,0,0,0.8)] border-2 border-[#FFF6EA]/30"
                              >
                                {isG4TimerExpired
                                  ? '⏰ หมดเวลาแล้ว~!'
                                  : pendingChalicePick !== null
                                  ? `🍷 ดื่มแก้ว ${pendingChalicePick} เลย!`
                                  : 'เลือกแก้วมาก่อนสิ~'}
                              </SafeActionButton>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Horizontal Amidakuji — Killing Floor: Vertical 1..6 Start-Lane Bars (Switchable until final 15s!) */}
                    {lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji && myState.inKillingFloor && !myState.isGhost && (() => {
                      const pickedLane = lms.amidakuji.lanePicks?.[selectedTeamId];
                      const activeLane = pendingAmidakujiLane ?? pickedLane;
                      const isAmidakujiLaneLocked =
                        isG4TimerExpired || (urgentSecLeft !== null && urgentSecLeft <= 15);
                      const slot = ((Math.max(1, team.number) - 1) % 4) + 1;
                      return (
                        <div className="rounded-3xl bg-[#1D1218] border-2 border-[#C89D54] p-4 space-y-3">
                          <div className="text-center space-y-0.5">
                            <h3 className="text-base font-black text-[#F6C76A]">
                              🪜 จะเริ่มจากเส้นไหนดี?
                            </h3>
                            <p className="text-[11px] font-bold text-[#E6D8C6]/80">
                              เปลี่ยนใจได้จนกว่าจะเหลือ 15 วินาทีนะ
                            </p>
                          </div>

                          {isAmidakujiLaneLocked && (
                            <div className="rounded-2xl bg-rose-950/90 border-2 border-rose-400 px-3 py-2 text-center text-xs sm:text-sm font-black text-rose-200">
                              15 วินาทีสุดท้ายแล้ว เปลี่ยนไม่ได้แล้วนะ~
                            </div>
                          )}

                          <div className="space-y-1.5">
                            {[1, 2, 3, 4, 5, 6].map((lane) => {
                              const isSelected = activeLane === lane;
                              return (
                                <button
                                  key={lane}
                                  type="button"
                                  disabled={isAmidakujiLaneLocked || isAnyActionPending}
                                  onClick={() => setPendingAmidakujiLane(lane)}
                                  className={`w-full min-h-[46px] px-3 py-1.5 rounded-2xl border-2 flex items-center gap-3 transition-all cursor-pointer disabled:cursor-not-allowed ${
                                    isSelected
                                      ? 'bg-gradient-to-r from-[#3D1824] to-[#24131C] border-[#F6C76A] shadow-[0_0_18px_rgba(246,199,106,0.45)] scale-[1.01]'
                                      : 'bg-[#130C10] border-[#C89D54]/40 hover:border-[#F6C76A]/80 opacity-85'
                                  }`}
                                >
                                  <span
                                    className={`w-11 h-10 rounded-xl font-mono font-black text-base flex items-center justify-center shrink-0 border ${
                                      isSelected
                                        ? 'bg-[#F6C76A] text-[#120D0D] border-white'
                                        : 'bg-[#26161E] text-[#F6C76A] border-[#C89D54]/50'
                                    }`}
                                  >
                                    {lane}
                                  </span>

                                  <div className="flex-1 flex items-center gap-2 min-w-0">
                                    {isSelected ? (
                                      <>
                                        <img
                                          src={`/art/char-${slot}.png`}
                                          alt={team.name}
                                          className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_0_10px_rgba(246,199,106,0.85)]"
                                        />
                                        <span className="text-xs font-black text-[#F6C76A] truncate">
                                          เริ่มเส้นนี้
                                        </span>
                                      </>
                                    ) : (
                                      <div className="w-full h-1 rounded-full bg-gradient-to-r from-[#C89D54]/60 to-[#C89D54]/15" />
                                    )}
                                  </div>

                                  <span className="text-sm font-black text-[#C89D54] shrink-0">
                                    ➔
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {isAmidakujiLaneLocked ? (
                            <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400 p-3.5 text-center space-y-1">
                              <div className="text-base font-black text-emerald-300">
                                {pickedLane
                                  ? `เริ่มจากเส้น ${pickedLane} เปลี่ยนไม่ได้แล้ว~`
                                  : 'ไม่ยอมเลือกเอง ข้าเลือกให้นะ~'}
                              </div>
                              <div className="text-xs text-[#F3E8D2]">
                                รอดูบนจอใหญ่ว่าจะไปโผล่ตรงไหน
                              </div>
                            </div>
                          ) : (
                            <div className="pt-1 space-y-1.5">
                              {pickedLane && (
                                <div className="text-center text-xs font-black text-emerald-300">
                                  ตอนนี้อยู่เส้น {pickedLane} ยังเปลี่ยนใจได้นะ
                                </div>
                              )}
                              <SafeActionButton
                                type="button"
                                disabled={
                                  pendingAmidakujiLane === null ||
                                  pendingAmidakujiLane === pickedLane ||
                                  isAmidakujiLaneLocked ||
                                  isAnyActionPending
                                }
                                loadingText="⏳ กำลังส่งให้ข้า..."
                                onClick={() => {
                                  if (pendingAmidakujiLane === null || isAmidakujiLaneLocked) return;
                                  const lane = pendingAmidakujiLane;
                                  setPendingAmidakujiLane(null);
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'AMIDAKUJI_PICK_LANE',
                                    lane,
                                  });
                                }}
                                className="w-full min-h-[54px] py-3.5 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-[0_8px_24px_rgba(0,0,0,0.8)] border-2 border-[#FFF6EA]/30"
                              >
                                {pendingAmidakujiLane !== null && pendingAmidakujiLane !== pickedLane
                                  ? pickedLane
                                    ? `ย้ายไปเส้น ${pendingAmidakujiLane}!`
                                    : `เอาเส้น ${pendingAmidakujiLane}!`
                                  : pickedLane
                                  ? `เลือกเส้น ${pickedLane} แล้ว`
                                  : 'เลือกเส้นมาก่อนสิ~'}
                              </SafeActionButton>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Horizontal Amidakuji — Safe & Ghost Spectators: Same-Axis Interactive Mini-Ladder */}
                    {lms.activeMinigame === 'AMIDAKUJI' && lms.amidakuji && (!myState.inKillingFloor || myState.isGhost) && (() => {
                      const lockedRung = lms.amidakuji.teamRungs?.[selectedTeamId];
                      const otherTeamRungs = { ...(lms.amidakuji.teamRungs || {}) };
                      delete otherTeamRungs[selectedTeamId];
                      const existing = getCombinedAmidakujiRungs(lms.amidakuji.rungs, otherTeamRungs);
                      const activeRung = lockedRung ?? pendingAmidakujiRung;
                      const interactiveCols = AMIDAKUJI_SPECTATOR_COLS; // [1, 4, 7] -> ซ้าย / กลาง / ขวา
                      const zoneLabels = ['ซ้าย', 'กลาง', 'ขวา'] as const;
                      const trackPct = [8, 25, 42, 58, 75, 92];
                      const kfLaneTeams: Record<number, TeamId[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
                      for (const [tid, l] of Object.entries(lms.amidakuji.lanePicks || {})) {
                        if (typeof l === 'number' && kfLaneTeams[l]) kfLaneTeams[l].push(tid as TeamId);
                      }

                      return (
                        <div className="rounded-3xl bg-[#1D1218] border-2 border-[#C89D54] p-3.5 space-y-3">
                          <div className="text-center space-y-0.5">
                            <h3 className="text-base font-black text-[#F6C76A]">
                              ⚡ วางสะพานตรงไหนดี?
                            </h3>
                            <p className="text-[11px] font-bold text-[#E6D8C6]/80">
                              แตะ + ได้อันเดียว จะช่วยหรือแกล้งก็แล้วแต่
                            </p>
                          </div>

                          {/* Direct-Manipulation Horizontal Mini-Ladder */}
                          <div className="grid grid-cols-[44px_1fr_64px] gap-1.5 items-stretch h-[320px] rounded-2xl bg-[#11090E] border border-[#C89D54]/45 p-2">
                            {/* Left Column: #1-#6 + Locked KF Mascot Heads */}
                            <div className="relative h-full">
                              {[1, 2, 3, 4, 5, 6].map((lane, idx) => {
                                const kfs = kfLaneTeams[lane] || [];
                                const isAffected =
                                  activeRung && (activeRung.gap + 1 === lane || activeRung.gap + 2 === lane);
                                return (
                                  <div
                                    key={lane}
                                    className="absolute inset-x-0 -translate-y-1/2 flex items-center justify-end gap-0.5"
                                    style={{ top: `${trackPct[idx]}%` }}
                                  >
                                    {kfs.length > 0 ? (
                                      <img
                                        src={`/art/char-${((Math.max(1, teams[kfs[0]]?.number ?? 1) - 1) % 4) + 1}.png`}
                                        alt=""
                                        className="w-5 h-5 object-contain"
                                      />
                                    ) : null}
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-black ${
                                        isAffected
                                          ? 'bg-purple-600 text-white ring-1 ring-cyan-300'
                                          : 'bg-[#26161E] text-[#F6C76A]'
                                      }`}
                                    >
                                      {lane}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Center Interactive Ladder Board */}
                            <div className="relative h-full">
                              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                                {[0, 1, 2, 3, 4, 5].map((idx) => {
                                  const y = trackPct[idx];
                                  const isHighlighted =
                                    activeRung && (activeRung.gap === idx || activeRung.gap + 1 === idx);
                                  return (
                                    <line
                                      key={idx}
                                      x1={0}
                                      y1={y}
                                      x2={100}
                                      y2={y}
                                      stroke={isHighlighted ? '#C084FC' : '#C89D54'}
                                      strokeWidth={isHighlighted ? '2.2' : '1.2'}
                                      strokeOpacity={isHighlighted ? '1' : '0.65'}
                                    />
                                  );
                                })}

                                {/* Mystery Mobile Board: Krampus pre-built bridges are intentionally HIDDEN on /play! */}

                                {/* Live Preview / Locked Neon-Violet Bridge */}
                                {activeRung && (() => {
                                  const x = ((activeRung.row + 0.5) / AMIDAKUJI_ROWS) * 100;
                                  return (
                                    <g>
                                      <line
                                        x1={x}
                                        y1={trackPct[activeRung.gap]}
                                        x2={x}
                                        y2={trackPct[activeRung.gap + 1]}
                                        stroke="#C084FC"
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                      />
                                      <circle cx={x} cy={trackPct[activeRung.gap]} r="2.6" fill="#38BDF8" />
                                      <circle cx={x} cy={trackPct[activeRung.gap + 1]} r="2.6" fill="#38BDF8" />
                                    </g>
                                  );
                                })()}
                              </svg>

                              {/* Zone Headers (ซ้าย / กลาง / ขวา) */}
                              <div className="pointer-events-none absolute inset-x-0 -top-1 flex justify-around text-[9px] font-black text-[#C89D54]/80">
                                {zoneLabels.map((lbl) => (
                                  <span key={lbl}>{lbl}</span>
                                ))}
                              </div>

                              {/* Thumb-Friendly Open '+' Bridge Targets Across the 3 Dedicated Spectator Zones */}
                              {!lockedRung &&
                                interactiveCols.map((row, colIdx) => {
                                  const leftPct = [18, 50, 82][colIdx] ?? ((row + 0.5) / AMIDAKUJI_ROWS) * 100;
                                  return [0, 1, 2, 3, 4].map((gap) => {
                                    const valid = canPlaceAmidakujiRung(existing, row, gap);
                                    if (!valid) return null;
                                    const isPicked =
                                      activeRung?.row === row && activeRung?.gap === gap;
                                    const midY = (trackPct[gap] + trackPct[gap + 1]) / 2;
                                    return (
                                      <button
                                        key={`tap-${row}-${gap}`}
                                        type="button"
                                        disabled={isG4TimerExpired || isAnyActionPending}
                                        onClick={() => setPendingAmidakujiRung({ row, gap })}
                                        aria-label={`วางสะพานเชื่อมเส้น ${gap + 1} และ ${gap + 2}`}
                                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm transition cursor-pointer ${
                                          isPicked
                                            ? 'bg-purple-600/90 border-2 border-cyan-300 text-white shadow-[0_0_14px_rgba(192,132,252,0.95)]'
                                            : 'bg-[#26161E]/85 hover:bg-purple-900/80 border border-dashed border-[#F6C76A]/70 text-[#F6C76A]'
                                        }`}
                                        style={{ left: `${leftPct}%`, top: `${midY}%` }}
                                      >
                                        {isPicked ? '⚡' : '+'}
                                      </button>
                                    );
                                  });
                                })}
                            </div>

                            {/* Right Column: Color-Coded Destination Badges */}
                            <div className="relative h-full">
                              {lms.amidakuji.outcomes.map((out, idx) => (
                                <div
                                  key={idx}
                                  className={`absolute inset-x-0 -translate-y-1/2 px-1 py-0.5 rounded text-[10px] font-black text-center whitespace-nowrap border ${
                                    out === 'EXECUTE'
                                      ? 'bg-[#4A0E17] border-red-400 text-red-200'
                                      : out === 'JACKPOT_300'
                                      ? 'bg-amber-950 border-[#F6C76A] text-[#F6C76A]'
                                      : 'bg-emerald-950 border-emerald-400 text-emerald-200'
                                  }`}
                                  style={{ top: `${trackPct[idx]}%` }}
                                >
                                  {out === 'EXECUTE' ? '💀' : out === 'JACKPOT_300' ? '👑 300' : '🕯️ 150'}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Plain-Thai Readout + Sticky Confirm */}
                          {lockedRung ? (
                            <div className="rounded-2xl bg-emerald-950/85 border-2 border-emerald-400 p-3 text-center space-y-0.5">
                              <div className="text-sm font-black text-emerald-300">
                                ⚡ เชื่อมเส้น {lockedRung.gap + 1} กับ {lockedRung.gap + 2} แล้ว~
                              </div>
                              <div className="text-xs text-[#F3E8D2]/85">
                                รอดูบนจอใหญ่ว่าใครจะโดน
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="text-center text-xs font-black text-purple-200">
                                {pendingAmidakujiRung
                                  ? `เชื่อมเส้น ${pendingAmidakujiRung.gap + 1} กับ ${pendingAmidakujiRung.gap + 2}`
                                  : 'แตะ + ตรงที่อยากวางได้เลย'}
                              </div>
                              <div className="pt-1">
                                <SafeActionButton
                                  type="button"
                                  disabled={
                                    !pendingAmidakujiRung ||
                                    isG4TimerExpired ||
                                    isAnyActionPending
                                  }
                                  loadingText="กำลังวางสะพาน..."
                                  onClick={() => {
                                    if (!pendingAmidakujiRung || isG4TimerExpired) return;
                                    const { row, gap } = pendingAmidakujiRung;
                                    lmsMinigameAction(selectedTeamId, {
                                      subType: 'AMIDAKUJI_PLACE_RUNG',
                                      row,
                                      gap,
                                    });
                                  }}
                                  className="w-full min-h-[54px] py-3 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-400 hover:from-purple-400 hover:to-cyan-300 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-[#0B0A12] font-black text-base shadow-[0_8px_24px_rgba(0,0,0,0.8)] border-2 border-white/25"
                                >
                                  {isG4TimerExpired
                                    ? '⏰ หมดเวลาแล้ว~!'
                                    : pendingAmidakujiRung
                                    ? '⚡ วางตรงนี้แหละ!'
                                    : 'เลือกที่วางมาก่อนสิ~'}
                                </SafeActionButton>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Dare Vote + Tie Breaker (Synchronized Suspense Card while /display Spins DarevoteTrollWheel) */}
                    {lms.activeMinigame === 'DARE_VOTE' && lms.dareTieBreakerActive && (
                      <div className="rounded-3xl bg-gradient-to-b from-[#3A0C16] via-[#1E0A10] to-[#12090D] border-2 border-[#F6C76A] p-6 text-center space-y-3 shadow-2xl">
                        <div className="text-5xl animate-pulse">🎡</div>
                        <h3 className="text-xl font-black text-[#F6C76A]">
                          เสียงเท่ากันเหรอ?
                        </h3>
                        <p className="text-sm font-bold text-[#F3E8D2]">
                          งั้นข้าหมุนวงล้อตัดสินเอง ดูจอใหญ่~
                        </p>
                      </div>
                    )}

                    {lms.activeMinigame === 'DARE_VOTE' && !lms.dareTieBreakerActive && !myState.inKillingFloor && (() => {
                      const lockedVote = lms.dareVotes?.[selectedTeamId];
                      return (
                      <div className="rounded-3xl bg-slate-900 border-2 border-rose-500 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-white">
                          ⚖️ จะเอายังไงกับเพื่อนดี~
                        </h3>
                        {lockedVote ? (
                          <div className="rounded-2xl bg-emerald-950/75 border-2 border-emerald-400 p-4 text-center space-y-1">
                            <div className="text-base font-black text-emerald-200">
                              โหวตไปแล้ว{' '}
                              {lockedVote === 'SPARE' ? '💚 ไว้ชีวิต' : '💀 ประหาร'}
                            </div>
                            <div className="text-xs font-bold text-emerald-100/80">
                              เปลี่ยนใจไม่ได้แล้วนะ รอดูบนจอใหญ่~
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired}
                                onClick={() => setDareVoteDraft('SPARE')}
                                className={`py-4 px-2 rounded-2xl border-2 font-black text-sm transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                                  dareVoteDraft === 'SPARE'
                                    ? 'bg-emerald-500 text-black border-white shadow-[0_0_20px_rgba(16,185,129,0.7)]'
                                    : dareVoteDraft === 'EXECUTE'
                                    ? 'bg-emerald-950/40 text-emerald-300/60 border-emerald-800/50'
                                    : 'bg-emerald-950 text-emerald-200 border-emerald-500'
                                }`}
                              >
                                💚 ไว้ชีวิต
                              </button>
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired}
                                onClick={() => setDareVoteDraft('EXECUTE')}
                                className={`py-4 px-2 rounded-2xl border-2 font-black text-sm transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                                  dareVoteDraft === 'EXECUTE'
                                    ? 'bg-red-600 text-white border-yellow-300 shadow-[0_0_20px_rgba(225,29,72,0.7)]'
                                    : dareVoteDraft === 'SPARE'
                                    ? 'bg-red-950/40 text-red-300/60 border-red-800/50'
                                    : 'bg-red-950 text-red-200 border-red-500'
                                }`}
                              >
                                💀 ประหาร
                              </button>
                            </div>
                            <SafeActionButton
                              type="button"
                              disabled={!dareVoteDraft || isAnyActionPending || isG4TimerExpired}
                              loadingText="⏳ กำลังส่งให้ข้า..."
                              onClick={() => {
                                if (!dareVoteDraft || isG4TimerExpired) return;
                                lmsMinigameAction(selectedTeamId, {
                                  subType: 'DARE_VOTE',
                                  vote: dareVoteDraft,
                                });
                              }}
                              className="w-full min-h-[52px] py-3 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-lg"
                            >
                              {isG4TimerExpired
                                ? '⏰ หมดเวลาแล้ว~!'
                                : dareVoteDraft === 'SPARE'
                                ? 'ปล่อยเพื่อนไปเถอะ!'
                                : dareVoteDraft === 'EXECUTE'
                                ? 'ประหารเลย!'
                                : 'เลือกมาก่อนสิ~'}
                            </SafeActionButton>
                          </>
                        )}
                      </div>
                      );
                    })()}

                    {/* Split or Steal (2-step Select -> Confirm + strict 0s lock) */}
                    {lms.activeMinigame === 'SPLIT_OR_STEAL' && myState.inKillingFloor && !myState.isGhost && (() => {
                      const lockedChoice = lms.splitStealPicks?.[selectedTeamId];
                      const activeChoice = lockedChoice || splitStealDraft;
                      return (
                        <div className="rounded-3xl bg-slate-900 border-2 border-amber-400 p-5 text-center space-y-3">
                          <h3 className="text-lg font-black text-amber-300">
                            🤝 จะแบ่ง หรือจะแย่ง?
                          </h3>
                          {lockedChoice ? (
                            <div className="rounded-2xl bg-emerald-950/75 border-2 border-emerald-400 p-4 text-center space-y-1">
                              <div className="text-lg font-black text-emerald-200">
                                เลือก{lockedChoice === 'SPLIT' ? 'แบ่ง 🤝' : 'แย่ง 🗡️'} ไปแล้ว
                              </div>
                              <div className="text-xs font-bold text-emerald-100/80">
                                เงียบไว้ล่ะ รอดูบนจอใหญ่~
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 gap-3">
                                <button
                                  type="button"
                                  disabled={isG4TimerExpired || isAnyActionPending}
                                  onClick={() => setSplitStealDraft('SPLIT')}
                                  className={`py-4 rounded-2xl border-2 font-black text-base flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                    activeChoice === 'SPLIT'
                                      ? 'bg-emerald-500 text-black border-white shadow-lg'
                                      : 'bg-emerald-950 text-emerald-200 border-emerald-500'
                                  }`}
                                >
                                  🤝 แบ่งกันดี ๆ
                                </button>
                                <button
                                  type="button"
                                  disabled={isG4TimerExpired || isAnyActionPending}
                                  onClick={() => setSplitStealDraft('STEAL')}
                                  className={`py-4 rounded-2xl border-2 font-black text-base flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                    activeChoice === 'STEAL'
                                      ? 'bg-red-600 text-white border-yellow-300 shadow-lg'
                                      : 'bg-red-950 text-red-200 border-red-500'
                                  }`}
                                >
                                  🗡️ แย่งมาคนเดียว
                                </button>
                              </div>
                              <SafeActionButton
                                type="button"
                                disabled={!splitStealDraft || isG4TimerExpired || isAnyActionPending}
                                loadingText="⏳ กำลังส่งให้ข้า..."
                                onClick={() => {
                                  if (!splitStealDraft || isG4TimerExpired) return;
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'SPLIT_STEAL',
                                    choice: splitStealDraft,
                                  });
                                }}
                                className="w-full min-h-[52px] py-3 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-lg"
                              >
                                {isG4TimerExpired ? '⏰ หมดเวลาแล้ว~!' : splitStealDraft ? 'เอาแบบนี้แหละ!' : 'เลือกมาก่อนสิ~'}
                              </SafeActionButton>
                            </>
                          )}
                        </div>
                      );
                    })()}

                    {/* Split or Steal: Safe & Ghost Spectator Prediction (+100 ฿, 2-step Confirm) */}
                    {lms.activeMinigame === 'SPLIT_OR_STEAL' && (!myState.inKillingFloor || myState.isGhost) && (() => {
                      const lockedPred = lms.splitStealPredictions?.[selectedTeamId];
                      const activePred = lockedPred || splitStealPredictDraft;
                      return (
                        <div className="rounded-3xl bg-[#2B1B24] border-2 border-[#C89D54] p-5 text-center space-y-3">
                          <h3 className="text-lg font-black text-[#F6C76A]">
                            🔮 เพื่อนจะแบ่งหรือจะแย่ง?
                          </h3>
                          {lockedPred ? (
                            <div className="rounded-2xl bg-emerald-950/75 border-2 border-emerald-400 p-4 text-center space-y-1">
                              <div className="text-base font-black text-emerald-200">
                                ทายไปแล้ว~
                              </div>
                              <div className="text-xs font-bold text-emerald-100/80">
                                รอดูบนจอใหญ่~
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 gap-2.5">
                                {(
                                  [
                                    { id: 'ALL_SPLIT', label: '🤝 แบ่งกันทุกทีม' },
                                    { id: 'MIXED', label: '🗡️ มีคนแย่งอยู่ทีมเดียว' },
                                    { id: 'ALL_STEAL', label: '💥 แย่งกัน 2 ทีมขึ้นไป' },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={isG4TimerExpired || isAnyActionPending}
                                    onClick={() => setSplitStealPredictDraft(opt.id)}
                                    className={`min-h-[50px] py-3 px-4 rounded-2xl border-2 font-black text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                      activePred === opt.id
                                        ? 'bg-[#F6C76A] text-[#120D0D] border-white shadow-lg'
                                        : 'bg-slate-900 text-[#FFF6EA] border-[#C89D54]/50'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                              <SafeActionButton
                                type="button"
                                disabled={!splitStealPredictDraft || isG4TimerExpired || isAnyActionPending}
                                loadingText="⏳ กำลังส่งให้ข้า..."
                                onClick={() => {
                                  if (!splitStealPredictDraft || isG4TimerExpired) return;
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'SPLIT_STEAL_PREDICT',
                                    prediction: splitStealPredictDraft,
                                  });
                                }}
                                className="w-full min-h-[50px] py-3 rounded-2xl bg-[#F6C76A] hover:bg-[#C89D54] disabled:bg-slate-800 disabled:text-slate-500 text-[#120D0D] font-black text-base shadow-lg"
                              >
                                {isG4TimerExpired ? '⏰ หมดเวลาแล้ว~!' : splitStealPredictDraft ? 'ทายแบบนี้แหละ!' : 'เลือกมาก่อนสิ~'}
                              </SafeActionButton>
                            </>
                          )}
                        </div>
                      );
                    })()}

                    {(((lms.activeMinigame === 'DARE_VOTE' && myState.inKillingFloor && !lms.dareTieBreakerActive) ||
                      (lms.activeMinigame === 'DARE_VOTE' && lms.dareTieBreakerActive && (!myState.inKillingFloor || myState.isGhost)))) && (
                      <div className="rounded-3xl bg-slate-900 border border-slate-700 p-6 text-center text-sm font-bold text-slate-300">
                        👀 ดูจอใหญ่ไว้ล่ะ~
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_MINIGAME_REVEAL / PART1_GREED_TAX */}
                {(lms.phase === 'PART1_MINIGAME_REVEAL' || lms.phase === 'PART1_GREED_TAX') && (() => {
                  if (
                    lms.phase === 'PART1_MINIGAME_REVEAL' &&
                    lms.activeMinigame === 'AMIDAKUJI' &&
                    lms.amidakuji?.showSummary
                  ) {
                    const myLane = lms.amidakuji.lanePicks?.[selectedTeamId];
                    const allRungs = getCombinedAmidakujiRungs(
                      lms.amidakuji.rungs,
                      lms.amidakuji.teamRungs
                    );
                    const traced =
                      typeof myLane === 'number'
                        ? traceAmidakujiPath(myLane, allRungs, lms.amidakuji.outcomes)
                        : null;
                    return (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#1A0E16] border-2 border-[#C89D54] p-6 text-center gap-3 shadow-2xl">
                        <div className="text-xs font-mono font-black text-[#F6C76A] uppercase tracking-widest">
                          ไปโผล่ตรงไหนน้า~
                        </div>
                        {traced ? (
                          <>
                            <div className="text-4xl">
                              {traced.outcome === 'EXECUTE'
                                ? '💀'
                                : traced.outcome === 'JACKPOT_300'
                                ? '👑'
                                : '🕯️'}
                            </div>
                            <div className="text-lg font-black text-[#FFF6EA]">
                              เริ่มเส้น {traced.startLane} ไปโผล่เส้น {traced.endLane}
                            </div>
                            <div
                              className={`px-4 py-2 rounded-2xl border-2 text-lg font-black ${
                                traced.outcome === 'EXECUTE'
                                  ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                                  : traced.outcome === 'JACKPOT_300'
                                  ? 'bg-amber-950/90 border-[#F6C76A] text-[#FDE68A]'
                                  : 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                              }`}
                            >
                              {traced.outcome === 'EXECUTE'
                                ? '💀 เจอกะโหลก เสียหัวใจ 1 ดวง'
                                : traced.outcome === 'JACKPOT_300'
                                ? '👑 เจอมงกุฎ ได้ 300 ฿'
                                : '🕯️ เจอเทียน ได้ 150 ฿'}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-4xl">🛡️</div>
                            <div className="text-lg font-black text-[#FFF6EA]">
                              รอบนี้ไม่ได้ลงลาน
                            </div>
                            <div className="px-4 py-1.5 rounded-2xl bg-slate-900 border border-slate-600 text-sm font-black text-slate-200">
                              รอดตัวไปนะ~
                            </div>
                          </>
                        )}
                      </div>
                    );
                  }
                  return (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-amber-400/60 p-6 text-center gap-2">
                    <div className="text-4xl">
                      {lms.phase === 'PART1_GREED_TAX' ? '💸' : '⚖️'}
                    </div>
                    <h3 className="text-xl font-black text-amber-300">
                      {lms.phase === 'PART1_GREED_TAX'
                        ? 'ใครมีเกิน 1,000 ฿ ข้าขอครึ่งนึงนะ~'
                        : 'ใครรอด ใครเจ็บ ดูบนจอใหญ่~'}
                    </h3>
                  </div>
                  );
                })()}

                {/* PART2: SELECT / DON'T SELECT ("เลือกเฉพาะข้อที่ใช่" — Living [0,1], Ghost [0,1,2]) */}
                {(lms.phase === 'PART2_INTRO' ||
                  lms.phase === 'PART2_STAIRCASE_PREVIEW' ||
                  lms.phase === 'PART2_CLUE' ||
                  lms.phase === 'PART2_QUESTION' ||
                  lms.phase === 'PART2_REVEAL' ||
                  lms.phase === 'CHAMPION') && (() => {
                  const p2List =
                    state.lastManPart2Questions && state.lastManPart2Questions.length > 0
                      ? state.lastManPart2Questions
                      : getQuestionsForMode(state.gameMode || 'live').lastManPart2Questions;
                  const p2Q = getPart2QuestionByIndex(p2List, lms.part2QuestionIndex ?? 0, lms.part2QuestionOrder);
                  const statements = getPart2Statements(p2Q);
                  const isGhostRole = Boolean(myState.isGhost);
                  const eligibleIndices = getPart2EligibleIndices(isGhostRole);
                  const visibleStatements = statements.filter((st) =>
                    eligibleIndices.includes(st.index)
                  );
                  const selectedIndices = visibleStatements
                    .filter((st) => part2Answers[st.index] === true)
                    .map((st) => st.index)
                    .sort((a, b) => a - b);
                  const sorted1BasedNums = selectedIndices.map((idx) => idx + 1);
                  const cleanClue = cleanPart2ClueText(p2Q.clueText);

                  const unlocked =
                    (lms.phase === 'PART2_QUESTION' || lms.phase === 'PART2_CLUE') &&
                    round.status === 'ACTIVE' &&
                    !isG4TimerExpired;
                  const krampusGap = Math.max(
                    0,
                    Math.round((myState.step - lms.krampusStep) * 10) / 10
                  );
                  const isKrampusClose = krampusGap <= 2;

                  const confirmedSub =
                    mySubmission && !mySubmission.isAutoTimeout ? mySubmission : null;
                  const confirmedIndices: number[] = (() => {
                    if (!confirmedSub) return [];
                    const raw = String(confirmedSub.value ?? '').trim();
                    if (!raw || raw === 'NONE' || raw === '[]') return [];
                    return raw
                      .split(',')
                      .map((s) => Number(s.trim()))
                      .filter((n) => !Number.isNaN(n))
                      .sort((a, b) => a - b);
                  })();
                  const confirmed1BasedNums = confirmedIndices.map((idx) => idx + 1);
                  const isLockedPhase = Boolean(confirmedSub) || Boolean(pendingSubmission) || !unlocked;

                  return (
                  <div
                    className={`flex-1 flex flex-col justify-between gap-3 -mx-4 -mt-3 px-4 pt-3 pb-24 min-h-[calc(100vh-76px)] ${
                      isGhostRole
                        ? 'bg-gradient-to-b from-[#13182E] via-[#0F1324] to-[#0B0D18]'
                        : 'bg-gradient-to-b from-[#23121B] via-[#170C13] to-[#10090E]'
                    }`}
                  >
                    {/* Subtle Role Atmospheric Top Glow */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none fixed inset-x-0 top-14 h-40 opacity-35 blur-3xl"
                      style={{
                        background: isGhostRole
                          ? 'radial-gradient(ellipse 75% 65% at 50% 0%, rgba(56,189,248,0.55) 0%, rgba(139,92,246,0.28) 55%, transparent 100%)'
                          : 'radial-gradient(ellipse 75% 65% at 50% 0%, rgba(245,158,11,0.55) 0%, rgba(217,119,6,0.22) 55%, transparent 100%)',
                      }}
                    />

                    {/* ZONE 1 — Single Slim Telemetry Ribbon (~48px, Frosted, Zero Double Borders) */}
                    <div
                      className={`relative z-10 min-h-[48px] px-3 py-2 rounded-xl backdrop-blur-md flex items-center justify-between gap-2 ${
                        isGhostRole
                          ? 'bg-[#171F3A]/85 border-b border-sky-400/25'
                          : 'bg-[#291520]/85 border-b border-amber-400/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                        <span
                          className={`text-xs font-black whitespace-nowrap ${
                            isGhostRole ? 'text-sky-300' : 'text-amber-300'
                          }`}
                        >
                          {isGhostRole
                            ? '👻 วิญญาณ ขึ้นได้ถึง 3 ขั้น'
                            : '🕯️ ยังรอด ขึ้นได้ถึง 2 ขั้น'}
                        </span>
                        <span className="text-[11px] font-bold text-stone-300/90 tabular-nums whitespace-nowrap">
                          อยู่ขั้น {myState.step}
                        </span>
                        <span
                          className={`text-[11px] font-black tabular-nums whitespace-nowrap ${
                            isKrampusClose ? 'text-rose-400 animate-pulse' : 'text-stone-400'
                          }`}
                        >
                          · 😈 ข้าตามอยู่ {krampusGap} ขั้น
                        </span>
                      </div>

                      <div className="shrink-0">
                        <CountdownTimer size="sm" />
                      </div>
                    </div>

                    {/* ZONE 2 & 3 — Part 2 Pre-Run Rules (`PART2_INTRO`), Staircase Preview (`PART2_STAIRCASE_PREVIEW`), OR Active Question Tiles */}
                    {lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE' ? (
                      <div className="relative z-10 flex-1 flex flex-col justify-center gap-3 py-3">
                        <div className="rounded-3xl bg-[#1A0E16]/90 border-2 border-[#C89D54] p-5 space-y-3.5 text-center shadow-2xl">
                          <div className="text-xs font-mono font-black text-[#F6C76A] uppercase tracking-widest">
                            {STAIRS_LABEL}
                          </div>
                          <h3 className="font-manor-display text-2xl font-black text-[#FFF6EA]">
                            🏁 พวกเจ้าเริ่มที่ขั้น {lms.startingStepBreakdown?.[selectedTeamId]?.bonusSteps ?? myState.step}
                          </h3>
                          <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 text-left space-y-2 text-xs sm:text-sm font-bold text-[#F3E8D2]">
                            <div><span className="text-amber-400 font-black">1.</span> เงินทุก 500 ฿ แลกได้ 1 ขั้น ไม่เกิน 5 ขั้น วิญญาณเริ่มที่พื้น</div>
                            <div><span className="text-amber-400 font-black">2.</span> ข้อไหนจริง แตะเลือก ทีมที่รอดได้ตอบ 2 ข้อ วิญญาณได้ 3 ข้อ</div>
                            <div><span className="text-amber-400 font-black">3.</span> ตัดสินถูกข้อละ 1 ขั้น ไม่กดตอบ ถอย 1 ขั้น</div>
                            <div><span className="text-amber-400 font-black">4.</span> ข้าไล่ขึ้นไปทุกข้อ ข้อละ 1.5 ถึง 2 ขั้น โดนข้าไล่ทัน กลายเป็นวิญญาณ</div>
                            <div><span className="text-amber-400 font-black">5.</span> วิญญาณปีนทันทีมที่รอด ได้สิงร่างกลับมามีชีวิต</div>
                            <div><span className="text-amber-400 font-black">6.</span> ถึงขั้น 25 ก่อนใคร ชนะ!</div>
                          </div>
                          <div className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-amber-950/75 border border-amber-400/60 text-xs font-black text-amber-200">
                            เตรียมขาไว้ให้ดีล่ะ~
                          </div>
                        </div>
                      </div>
                    ) : lms.phase === 'PART2_STAIRCASE_PREVIEW' ? (
                      <div className="relative z-10 flex-1 flex flex-col justify-center gap-3 py-4">
                        <div className="rounded-3xl bg-[#1A0E16]/90 border-2 border-[#C89D54] p-6 space-y-4 text-center shadow-2xl">
                          <div className="text-4xl">🪜</div>
                          <div className="text-xs font-mono font-black text-[#F6C76A] uppercase tracking-widest">
                            {STAIRS_LABEL}
                          </div>
                          <h3 className="font-manor-display text-xl sm:text-2xl font-black text-[#FFF6EA] leading-snug">
                            👀 ดูบนจอใหญ่สิ ยืนตรงไหนกัน~
                          </h3>
                          <div className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-amber-950/80 border border-[#F6C76A]/70 text-sm font-black text-[#F6C76A]">
                            🏁 {myState.isGhost ? '👻 วิญญาณ เริ่มที่พื้นนะ' : `เริ่มวิ่งจากขั้น ${myState.step}`}
                          </div>
                        </div>
                      </div>
                    ) : (
                    <>
                    {/* ZONE 2 — Clean Unboxed Question, Clue & Short Instruction Micro-Line */}
                    {lms.phase !== 'CHAMPION' && (
                      <div className="relative z-10 px-1 pt-1 space-y-1.5">
                        <h2 className="text-lg sm:text-xl font-bold text-stone-50 leading-snug">
                          {p2Q.questionText}
                        </h2>
                        {cleanClue && (
                          <p
                            className={`text-xs font-semibold leading-relaxed ${
                              isGhostRole ? 'text-sky-200/85' : 'text-amber-300/85'
                            }`}
                          >
                            💡 ข้าใบ้ให้: {cleanClue}
                          </p>
                        )}
                        <p className="text-[11px] font-bold text-stone-300/80">
                          {isGhostRole
                            ? '👻 ข้อไหนจริง แตะเลย วิญญาณได้ตอบ 3 ข้อ ถูกข้อละ 1 ขั้น'
                            : 'ข้อไหนจริง แตะเลย ถ้าข้าโกหกหมด ก็ไม่ต้องเลือก ถูกข้อละ 1 ขั้น'}
                        </p>
                        <div
                          className={`h-px w-full ${
                            isGhostRole
                              ? 'bg-gradient-to-r from-transparent via-sky-400/40 to-transparent'
                              : 'bg-gradient-to-r from-transparent via-amber-500/40 to-transparent'
                          }`}
                        />
                      </div>
                    )}

                    {/* ZONE 3 — Large Tactile Toggle Choice Tiles OR Champion / Locked Receipt */}
                    {lms.phase === 'CHAMPION' ? (
                      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-10 text-center space-y-3">
                        <div className="text-6xl drop-shadow-[0_0_24px_rgba(246,199,106,0.85)]">🏆</div>
                        <h3 className="text-2xl font-black text-amber-300">
                          บัลลังก์เป็นของ {teams[lms.winnerTeamId || 'team1']?.icon}{' '}
                          {teams[lms.winnerTeamId || 'team1']?.name}!
                        </h3>
                      </div>
                    ) : pendingSubmission && lms.phase === 'PART2_QUESTION' ? (
                      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-10 text-center gap-2">
                        <Loader2 className="w-10 h-10 text-amber-400 animate-spin" />
                        <div className="text-lg font-black text-white">⏳ กำลังส่งให้ข้า...</div>
                      </div>
                    ) : (
                      <div className="relative z-10 flex-1 flex flex-col justify-start gap-3 pt-1">
                        {confirmedSub && lms.phase === 'PART2_QUESTION' && (
                          <div className="rounded-xl bg-emerald-950/75 border border-emerald-400/50 px-3.5 py-2.5 flex items-center gap-2.5">
                            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                            <div className="text-xs sm:text-sm font-black text-emerald-200 leading-snug">
                              {confirmed1BasedNums.length > 0
                                ? `✅ ตอบว่าข้อ ${confirmed1BasedNums.map(toPart2Letter).join(' กับ ')} จริง`
                                : '✅ ตอบว่าไม่จริงสักข้อ'}
                            </div>
                          </div>
                        )}

                        {visibleStatements.map((st) => {
                          const isSelected = confirmedSub
                            ? confirmedIndices.includes(st.index)
                            : part2Answers[st.index] === true;
                          return (
                            <button
                              key={st.index}
                              type="button"
                              disabled={isLockedPhase}
                              onClick={() => {
                                if (isLockedPhase) return;
                                setPart2Answers((prev) => ({
                                  ...prev,
                                  [st.index]: !prev[st.index],
                                }));
                              }}
                              className={`w-full min-h-[68px] px-3.5 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed ${
                                isSelected
                                  ? isGhostRole
                                    ? 'bg-gradient-to-r from-sky-950/95 via-indigo-950/90 to-violet-950/90 border-sky-300/90 shadow-[0_0_24px_rgba(56,189,248,0.45)]'
                                    : 'bg-gradient-to-r from-amber-950/90 via-emerald-950/85 to-[#1F2418]/95 border-amber-300/90 shadow-[0_0_24px_rgba(245,158,11,0.42)]'
                                  : 'bg-[#121018]/85 border-white/15 hover:border-white/30 text-stone-200'
                              } ${confirmedSub ? 'opacity-90' : ''}`}
                            >
                              {/* Left: Embossed Number Medallion */}
                              <span
                                className={`w-9 h-9 rounded-full font-black text-sm flex items-center justify-center shrink-0 border ${
                                  isSelected
                                    ? isGhostRole
                                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                                      : 'bg-amber-400 text-[#120D0D] border-amber-200'
                                    : 'bg-white/[0.06] text-stone-300 border-white/15'
                                }`}
                              >
                                {toPart2Letter(st.index + 1)}
                              </span>

                              {/* Center: Crisp Bold Option Text */}
                              <span
                                className={`flex-1 text-base sm:text-lg font-semibold leading-snug ${
                                  isSelected ? 'text-white' : 'text-stone-100'
                                }`}
                              >
                                {st.text}
                              </span>

                              {/* Right: Unmistakable State Chip */}
                              <span
                                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap flex items-center gap-1 ${
                                  isSelected
                                    ? isGhostRole
                                      ? 'bg-sky-300 text-slate-950 shadow-sm'
                                      : 'bg-emerald-400 text-slate-950 shadow-sm'
                                    : 'bg-black/45 text-stone-400 border border-white/10'
                                }`}
                              >
                                {isSelected ? '✓ จริง' : 'ไม่จริง'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* ZONE 4 — Always-Active Sticky Dynamic Confirm Footer (Supports 0 Selections Cleanly!) */}
                    {lms.phase !== 'CHAMPION' &&
                      lms.phase !== 'PART2_INTRO' &&
                      lms.phase !== 'PART2_STAIRCASE_PREVIEW' &&
                      lms.phase !== 'PART2_CLUE' &&
                      !confirmedSub &&
                      !(pendingSubmission && lms.phase === 'PART2_QUESTION') && (
                      <div className="fixed inset-x-0 bottom-0 z-30 px-4 pt-2.5 pb-3.5 bg-[#0D0A10]/92 backdrop-blur-md border-t border-white/10">
                        <div className="max-w-lg mx-auto">
                          <SafeActionButton
                            type="button"
                            disabled={!unlocked || isAnyActionPending}
                            loadingText="⏳ กำลังส่งให้ข้า..."
                            onClick={() => {
                              if (!unlocked) return;
                              submitTeamAnswer(
                                selectedTeamId,
                                selectedIndices.length === 0 ? 'NONE' : selectedIndices.join(',')
                              );
                            }}
                            className={`w-full min-h-[52px] py-3 rounded-xl font-black text-base transition-all duration-150 active:scale-[0.98] ${
                              isG4TimerExpired
                                ? 'bg-rose-950/85 text-rose-300 border border-rose-500/40'
                                : !unlocked
                                ? 'bg-white/[0.07] text-stone-400 border border-white/10'
                                : isGhostRole
                                ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-violet-400 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.5)]'
                                : 'bg-gradient-to-r from-amber-400 via-[#F6C76A] to-amber-500 text-[#120D0D] shadow-[0_0_24px_rgba(245,158,11,0.5)]'
                            }`}
                          >
                            {isG4TimerExpired
                              ? 'หมดเวลา ถอยลง 1 ขั้นนะ~'
                              : !unlocked
                              ? 'ใจเย็น ข้ายังไม่ให้ตอบ~'
                              : sorted1BasedNums.length === 0
                              ? 'ไม่จริงสักข้อ!'
                              : `ข้อ ${sorted1BasedNums.map(toPart2Letter).join(' กับ ')} จริง!`}
                          </SafeActionButton>
                        </div>
                      </div>
                    )}
                    </>
                    )}
                  </div>
                  );
                })()}
              </div>
            );
          })()}

        {/* ==========================================================
            MODE D: WAGERING / SECRET NUMBER 1-10 / QUIXORT BET
        ========================================================== */}
        {round.status !== 'IDLE' &&
          round.inputMode === 'MODE_D_SECRET' &&
          !(round.gameStage === 'QUIXORT' && round.toyFactory) &&
          !mySubmission &&
          !pendingSubmission && (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {!isRoundActive ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center">
                  <Lock className="w-12 h-12 text-red-400 mb-2" />
                  <h3 className="text-xl font-extrabold text-white">ปิดรับข้อมูลลับแล้ว!</h3>
                </div>
              ) : round.modeDSubType === 'QUIXORT_BET' &&
                round.activeTeamId === selectedTeamId ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-purple-950/60 border-2 border-purple-400 p-6 text-center">
                  <Swords className="w-14 h-14 text-purple-300 mb-3 animate-bounce" />
                  <h3 className="text-2xl font-black text-white">
                    ทีมของคุณกำลังลงสนามจัดเรียง!
                  </h3>
                  <p className="text-sm text-purple-200 mt-2">
                    ทำภารกิจหน้าเวทีให้สำเร็จภายในเวลาที่กำหนด ส่วนอีก 3 ทีมกำลังวางเดิมพันข้างคุณ!
                  </p>
                </div>
              ) : round.modeDSubType === 'UNIQUE_NUMBER_1_10' ? (
                <>
                  <div className="text-center text-xs font-bold text-amber-300 bg-amber-950/40 border border-amber-500/40 rounded-xl py-2 px-3">
                    เลือกตัวเลขลับ 1 ถึง 10 (ห้ามซ้ำกับทีมอื่น!)
                  </div>
                  <div className="grid grid-cols-5 gap-2.5 my-auto">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                      const active = draftSecretNum === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setDraftSecretNum(num)}
                          className={`aspect-square rounded-2xl font-mono font-black text-2xl border-2 transition-all flex items-center justify-center ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_20px_rgba(234,179,8,0.6)] scale-105'
                              : 'bg-slate-900 text-white border-slate-700 hover:border-amber-500/50'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                  <SafeActionButton
                    type="button"
                    disabled={draftSecretNum === null}
                    loadingText="กำลังผนึกเลขลับ..."
                    onClick={() => {
                      if (draftSecretNum !== null) {
                        submitTeamAnswer(selectedTeamId, draftSecretNum);
                      }
                    }}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase transition-all flex items-center justify-center gap-2 ${
                      draftSecretNum !== null
                        ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 shadow-xl'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {draftSecretNum !== null
                      ? `ผนึกเลขลับ [ ${draftSecretNum} ]`
                      : 'แตะเลือกตัวเลข 1 - 10'}
                  </SafeActionButton>
                </>
              ) : round.modeDSubType === 'CURSED_CHALICE' ? (
                <>
                  <div className="grid grid-cols-2 gap-3 my-auto">
                    {(round.choices.length > 0
                      ? round.choices.slice(0, 4)
                      : [
                          { key: '1', label: 'กล่องที่ #1' },
                          { key: '2', label: 'กล่องที่ #2' },
                          { key: '3', label: 'กล่องที่ #3' },
                          { key: '4', label: 'กล่องที่ #4' },
                        ]
                    ).map((c) => {
                      const active = draftChoice === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => setDraftChoice(c.key)}
                          className={`p-5 rounded-2xl border-2 text-center transition-all ${
                            active
                              ? 'bg-red-900/80 border-amber-400 shadow-[0_0_25px_rgba(234,179,8,0.5)]'
                              : 'bg-slate-900 border-slate-700'
                          }`}
                        >
                          <div className="text-3xl mb-1">🎁</div>
                          <div className="font-mono font-black text-xl text-amber-300">
                            #{c.key}
                          </div>
                          <div className="text-xs font-bold text-slate-200 mt-1">{c.label}</div>
                        </button>
                      );
                    })}
                  </div>
                  <SafeActionButton
                    type="button"
                    disabled={!draftChoice}
                    loadingText="กำลังส่งคำตอบ..."
                    onClick={() => draftChoice && submitTeamAnswer(selectedTeamId, draftChoice)}
                    className={`w-full py-4 rounded-2xl font-black text-lg uppercase flex items-center justify-center gap-2 ${
                      draftChoice
                        ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    ยืนยันเลือกกล่อง #{draftChoice || '?'}
                  </SafeActionButton>
                </>
              ) : (
                <>
                  {round.modeDSubType === 'QUIXORT_BET' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDraftQuixortOutcome('PASS')}
                        className={`py-3 rounded-2xl font-black text-sm border-2 transition ${
                          draftQuixortOutcome === 'PASS'
                            ? 'bg-emerald-600 text-white border-amber-300 shadow-lg'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        ✓ แทงว่า สำเร็จ (PASS)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftQuixortOutcome('FAIL')}
                        className={`py-3 rounded-2xl font-black text-sm border-2 transition ${
                          draftQuixortOutcome === 'FAIL'
                            ? 'bg-red-600 text-white border-amber-300 shadow-lg'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        ✕ แทงว่า พัง (FAIL)
                      </button>
                    </div>
                  )}

                  <div className="rounded-2xl bg-black/80 border-2 border-amber-500/60 p-3 text-center">
                    <div className="text-xs text-slate-300">
                      จำนวนเหรียญเดิมพันลับ (มีอยู่ {team.coins.toLocaleString()} 🪙)
                    </div>
                    <div className="text-3xl font-mono font-black text-amber-300 mt-0.5">
                      {draftWager || '0'} 🪙
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {[100, 200, 300, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() =>
                          setDraftWager(String(Math.min(Math.max(0, team.coins), amt)))
                        }
                        className="py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 font-mono font-bold text-xs text-amber-300"
                      >
                        {amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDraftWager(String(Math.max(0, team.coins)))}
                      className="py-2 rounded-xl bg-red-600/30 border border-red-500 font-mono font-black text-xs text-red-200"
                    >
                      ALL IN
                    </button>
                  </div>

                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, team.coins)}
                    value={draftWager}
                    onChange={(e) => setDraftWager(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-lg text-center text-white"
                    placeholder="ระบุจำนวนเหรียญ..."
                  />

                  <SafeActionButton
                    type="button"
                    loadingText="กำลังส่งเดิมพันลับ..."
                    onClick={() => {
                      const cleanWager = Math.max(
                        0,
                        Math.min(Math.max(0, team.coins), Number(draftWager) || 0)
                      );
                      submitTeamAnswer(
                        selectedTeamId,
                        cleanWager,
                        round.modeDSubType === 'QUIXORT_BET' ? draftQuixortOutcome : undefined
                      );
                    }}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-lg uppercase shadow-xl active:scale-95 flex items-center justify-center gap-2"
                  >
                    ยืนยันลงเดิมพันลับ ({draftWager || 0} 🪙)
                  </SafeActionButton>
                </>
              )}
            </div>
          )}
      </main>

      {/* PORTAL-MOUNTED PER-GAME RULES MODAL (document.body, z-[9999], isolated state — Requirement #1) */}
      {rulesDrawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const rulesInfo = getPlayerRulesForRound(round);
            const goalLine = rulesInfo.goal || 'ช่วยกันเอาตัวรอดจากห้องนี้ให้ได้ล่ะ~';
            const howToPlayLines = Array.isArray(rulesInfo.howToPlay) ? rulesInfo.howToPlay : [];
            const penaltyLine =
              rulesInfo.penalty || 'ตอบผิดหรือหมดเวลา ข้าไม่ปล่อยไว้แน่~';
            return (
              <div
                role="dialog"
                aria-modal="true"
                onClick={() => setRulesDrawerOpen(false)}
                className="fixed inset-0 z-[9999] pointer-events-auto bg-[#120D0D]/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-md w-full max-h-[86dvh] overflow-y-auto rounded-3xl bg-[#F3E8D2] text-[#1E1610] border-4 border-[#C89D54] shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-5 space-y-4 cursor-default"
                >
                  <div className="flex items-center justify-between gap-2 border-b-2 border-[#C89D54] pb-3">
                    <h3 className="font-manor-display text-lg font-black text-[#4A0E17] leading-snug">
                      {rulesInfo.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRulesDrawerOpen(false)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#4A0E17] hover:bg-[#661420] text-[#F3E8D2] border border-[#C89D54] text-xs font-black shrink-0 cursor-pointer touch-manipulation"
                    >
                      ✕ ปิดกติกา
                    </button>
                  </div>

                  {/* 1. Goal */}
                  <div className="rounded-2xl bg-white/90 border-2 border-[#C89D54] p-3.5 space-y-1">
                    <div className="text-xs font-black uppercase tracking-wide text-[#4A0E17]">
                      🎯 ต้องทำอะไร
                    </div>
                    <p className="text-sm font-bold text-[#1E1610] leading-[1.6]">{goalLine}</p>
                    {round.gameStage === 'QUIXORT' && <Game3PayoutTable tone="paper" />}
                  </div>

                  {/* 2. How to Play */}
                  <div className="rounded-2xl bg-white/90 border-2 border-[#C89D54] p-3.5 space-y-2">
                    <div className="text-xs font-black uppercase tracking-wide text-[#4A0E17]">
                      📜 เล่นยังไง
                    </div>
                    <ul className="space-y-1.5 text-sm font-bold text-[#1E1610] leading-[1.6]">
                      {howToPlayLines.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-[#4A0E17] font-black shrink-0">•</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 3. Penalty */}
                  <div className="rounded-2xl bg-[#4A0E17]/10 border-2 border-[#4A0E17]/60 p-3.5 space-y-1">
                    <div className="text-xs font-black uppercase tracking-wide text-[#4A0E17]">
                      💀 ถ้าพลาดล่ะ
                    </div>
                    <p className="text-sm font-bold text-[#1E1610] leading-[1.6]">{penaltyLine}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRulesDrawerOpen(false)}
                    className="w-full min-h-[48px] py-3 rounded-2xl bg-[#4A0E17] hover:bg-[#661420] text-[#F3E8D2] border-2 border-[#C89D54] font-black text-sm cursor-pointer touch-manipulation"
                  >
                    ✕ ปิดกติกา
                  </button>
                </div>
              </div>
            );
          })(),
          document.body
        )}

      {/* GLOBAL BRUTAL EVENT RESULT POPUP ON EVERY PLAYER DEVICE (/play) */}
      {showBrutalEventPopup && popupBrutalEvent && brutalEventPopupKey && (
        <div
          onClick={() => setDismissedBrutalEventKey(brutalEventPopupKey)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#1E1415] border-4 border-[#C89D54] p-6 text-center shadow-[0_24px_65px_rgba(0,0,0,0.85)] space-y-4"
          >
            <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#C89D54] text-[#1A100C] font-black text-xs uppercase tracking-wider">
              ข้าจับได้ใบนี้~
            </div>

            <div className="text-6xl leading-none">{popupBrutalEvent.icon}</div>

            <h3 className="text-2xl sm:text-3xl font-black text-[#F6C76A] leading-tight">
              {popupBrutalEvent.title.replace(/^\d+\.\s*/, '').replace(/\s*\([^)]*\)\s*$/, '')}
            </h3>

            <p className="text-base font-extrabold text-[#1E1610] bg-[#F3E8D2] border-2 border-[#C89D54] rounded-2xl p-4 leading-snug">
              {popupBrutalEvent.ruleSummary}
            </p>

            <button
              type="button"
              onClick={() => setDismissedBrutalEventKey(brutalEventPopupKey)}
              className="w-full py-3.5 rounded-2xl bg-[#C89D54] hover:bg-[#DFB56A] text-[#1A100C] font-black text-base shadow-lg active:scale-95 transition cursor-pointer"
            >
              โอเค!
            </button>
          </div>
        </div>
      )}

      {/* Mobile Urgent Pulsing Red Countdown Border (<= 10s, <= 8s for 21-30s, <= 5s for <= 20s) */}
      {(showMobileUrgentBorder ||
        (round.gameStage === 'QUIXORT' &&
          round.toyFactory?.phase === 'PREP_10S' &&
          round.isTimerRunning !== false &&
          typeof round.toyFactory?.prepEndsAt === 'number' &&
          Math.ceil((round.toyFactory.prepEndsAt - toyNowMs) / 1000) > 0 &&
          Math.ceil((round.toyFactory.prepEndsAt - toyNowMs) / 1000) <= 10)) && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 border-[6px] border-rose-600/95 animate-pulse"
          style={{ boxShadow: 'inset 0 0 68px 16px rgba(225, 29, 72, 0.78)' }}
        />
      )}
    </div>
  );
};
