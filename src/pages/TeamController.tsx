import { FINALE, ROOM2_PART_NAMES, STAIRS_LABEL, getRoom4Label } from '../logic/stageNames';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPollMineTargetText, isPollMineWaitMode } from '../logic/pollMine';
import { FUNNY_TEAM_NAMES } from '../data/teamNames';
import { findTeamUsingName, rollTeamName } from '../logic/teamName';
import { createPortal } from 'react-dom';
import { GothicWineChalice } from '../components/GothicWineChalice';
import {
  CheckCircle2,
  Delete,
  Lock,
  RefreshCw,
  Bell,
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
import { ElfPowerCard } from '../components/ElfPowerCard';
import { getToyFactoryElfHelp } from '../logic/elfPowers';
import { ELF_BLOCKED_HEART_TEXT, getShownMoney } from '../logic/elfAuction';
import { ExtraTimeBuyCard } from '../components/ExtraTimeBuyCard';
import { Game3PayoutTable } from '../components/Game3PayoutTable';
import { Game3SaboteurSortBoard } from '../components/Game3SaboteurSortBoard';
import { CHRONO_EVENT_ICONS, RoomIcon } from '../components/play/RoomIcon';
import { getPlayRoom } from '../components/play/playRoom';
import { Dice3DCube } from '../components/Dice3DCube';
import { GAME4_ASSETS } from '../config/game4Assets';
import { useScreenWakeLock } from '../utils/useScreenWakeLock';

const OUTCOME_TONES = { POSITIVE: 'kp-good', NEGATIVE: 'kp-bad', NEUTRAL: '' } as const;

/** The wall behind every phone screen */
const RoomWall: React.FC = () => <div aria-hidden="true" className="kp-wall" />;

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
  const room = getPlayRoom(round);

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
        regTeamName.trim() || `แก๊ง ${activeSlotTeam.number} (${activeSlotTeam.name.split(' ')[0]})`;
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
    const ownTeamLabel = selectedTeamId ? `แก๊ง ${teams[selectedTeamId]?.number ?? ''}` : null;
    const targetNum = teams[accessDeniedTarget]?.number ?? accessDeniedTarget.replace('team', '');
    return (
      <div data-room="gate" className="kp min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 text-center select-none">
        <RoomWall />
        <div className="kp-board max-w-md w-full p-7 space-y-4">
          <RoomIcon name="lock" />
          <h1 className="font-manor-display text-2xl font-black kp-hl">
            นี่ไม่ใช่แก๊งของเจ้า! ห้ามเข้าแก๊ง {targetNum}
          </h1>
          <p className="text-sm font-bold kp-ink leading-relaxed">
            จะแอบเข้าแก๊งอื่นเหรอ? ข้าเห็นนะ~ สแกน QR ของแก๊งตัวเองแล้วค่อยเข้ามาใหม่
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
              className="kp-cta w-full min-h-[48px] py-3 font-black text-base cursor-pointer transition"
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
      <div data-room="gate" className="kp min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 text-center select-none">
        <RoomWall />
        <div className="kp-board max-w-md w-full p-7 space-y-4">
          <RoomIcon name="lock" />
          <h1 className="font-manor-display text-2xl font-black kp-hl">
            เครื่องนี้หมดสิทธิ์เข้าแล้ว
          </h1>
          <p className="text-sm font-bold kp-ink leading-relaxed">
            แอดมินให้เครื่องอื่นเข้าแทนแล้ว ถ้าอยากกลับมา ขอสแกน QR ใหม่จากแอดมินนะ
          </p>
        </div>
      </div>
    );
  }

  if (round.isIntermission) {
    return (
      <div data-room="gate" className="kp min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 text-center select-none">
        <RoomWall />
        <div className="kp-board max-w-md w-full p-7 space-y-4">
          <RoomIcon name="mug" />
          <h1 className="font-manor-display text-2xl font-black kp-hl">
            ข้าขอพักแป๊บ~
          </h1>
          <p className="text-sm font-bold kp-ink leading-relaxed">
            เงินของพวกเจ้ายังอยู่ครบ รอแอดมินเรียกแล้วค่อยกลับมาวิ่งหนีข้าต่อ
          </p>
        </div>
      </div>
    );
  }

  // The elves hold the phones, and until the auction ends no team has an elf
  if (round.gameStage === 'WORLD_MAP' && round.introStep === 'AUCTION') {
    return (
      <div data-room="gate" className="kp min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 text-center select-none">
        <RoomWall />
        <div className="kp-board max-w-md w-full p-7 space-y-4">
          <RoomIcon name="gift" />
          <h1 className="font-manor-display text-2xl font-black kp-hl">เอลฟ์ เก็บมือถือก่อน~</h1>
          <p className="text-sm font-bold kp-ink leading-relaxed">
            ข้ากำลังเปิดประมูลพวกเจ้าอยู่บนจอใหญ่ ได้แก๊งแล้วค่อยหยิบขึ้นมาใหม่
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
      { color: '#FCA5A5', bar: '#EF4444', subtitle: 'อัศวินโค้ทแดง' },
      { color: '#6EE7B7', bar: '#10B981', subtitle: 'ผู้พิทักษ์ผ้าพันคอ' },
      { color: '#FDE68A', bar: '#EAB308', subtitle: 'ภาคีกวางเรนเดียร์' },
      { color: '#8CC8F0', bar: '#38BDF8', subtitle: 'ทายาทหมวกทรงสูง' },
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
      <div data-room="gate" className="kp play-scroll-viewport min-h-[100dvh] w-full overflow-y-auto overscroll-y-contain flex flex-col justify-start p-4 pb-28 relative">
        <RoomWall />
        <div className="relative z-10 max-w-md w-full mx-auto pt-1 pb-20 space-y-4">
          {/* Slim Top Bar */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {selectedTeamId && activeSlotTeam.isRegistered ? (
              <button
                type="button"
                onClick={() => setIsEditingRegistration(false)}
                className="inline-flex items-center gap-1 min-h-[40px] pr-2.5 text-sm font-semibold touch-manipulation"
              >
                <span>&lt;</span>
                <span>กลับไปหน้าแก๊ง</span>
              </button>
            ) : !selectedTeamId ? (
              <span className="inline-flex items-center gap-1 min-h-[40px] text-sm font-semibold kp-dim">
                &lt; เปลี่ยนแก๊ง
              </span>
            ) : (
              <span className="text-xs font-semibold kp-dim">หน้าประตูคฤหาสน์</span>
            )}
            <div className="flex items-center gap-2">
              <span
                className={`kp-tag px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 ${
                  syncStalled
                    ? 'kp-hl'
                    : 'kp-good'
                }`}
              >
                <span>{syncStalled ? '🟡' : '🟢'}</span>
                <span>{syncStalled ? 'กำลังตามหาแอดมิน...' : 'เชื่อมต่อแล้ว'}</span>
              </span>
              <span className="kp-tag px-2.5 py-1 text-[11px] font-bold">
                ลงชื่อ
              </span>
            </div>
          </div>

          {syncStalled && (
            <div className="kp-inset p-3 text-xs kp-hl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 kp-hl shrink-0" />
                <span>ยังติดต่อแอดมินไม่ได้</span>
              </div>
              <button
                type="button"
                onClick={requestManualSync}
                className="kp-btn min-h-[40px] px-3 py-1.5 font-black shrink-0 touch-manipulation"
              >
                ลองใหม่
              </button>
            </div>
          )}
          {actionSyncError && (
            <div className="kp-inset kp-bad p-3 text-xs kp-no flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 kp-no shrink-0" />
                <span>{actionSyncError}</span>
              </div>
              <button
                type="button"
                onClick={clearActionSyncError}
                className="kp-btn min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Optional Slot Picker ONLY if device is not yet bound to a team */}
          {!selectedTeamId && (
            <div className="kp-inset p-3 space-y-2.5">
              <div className="text-xs font-bold kp-hl">
                เจ้าอยู่แก๊งไหน?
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
                      className={`kp-choice min-h-[72px] p-2.5 text-left transition flex flex-col justify-between touch-manipulation ${
                        isSelected
                          ? 'is-on'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-bold kp-hl">แก๊ง {t.number}</span>
                        <span className="kp-tag text-[10px] font-bold px-2 py-0.5">
                          {isTaken ? 'มีเจ้าของแล้ว' : 'ว่าง'}
                        </span>
                      </div>
                      <div className="text-sm font-bold kp-ink truncate mt-1">
                        {isTaken ? t.name : `แก๊ง ${t.number}`}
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
              <TeamSouthParkAvatar
                slotNumber={activeSlotTeam.number}
                className="relative w-[114px] h-[120px] object-contain"
              />
            </div>
            <div className="flex flex-col gap-0.5 pb-2 min-w-0 flex-1">
              <span className="text-xs font-bold kp-dim">
                แก๊ง {activeSlotTeam.number}
              </span>
              <h1
                className="font-manor-display text-2xl font-bold leading-tight truncate"
                style={{ color: teamSlotPalette.color }}
              >
                {activeSlotTeam.isRegistered ? activeSlotTeam.name : `แก๊ง ${activeSlotTeam.number}`}
              </h1>
              <span className="text-xs kp-dim truncate">{teamSlotPalette.subtitle}</span>
            </div>
          </div>

          {/* Single Sleek Dark-Frosted Registration Card */}
          <form
            onSubmit={safeSubmitRegistration}
            className="kp-board p-5 space-y-4"
          >
            {!state.isProfileLocked && (
              <>
                {/* 1. Team Name Field */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="reg-team-name" className="text-xs font-bold kp-dim">
                      แก๊งเด็กดื้อชื่ออะไร?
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
                      className="kp-btn px-3 py-1.5 text-xs font-bold shrink-0 touch-manipulation"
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
                    placeholder={`ชื่อของแก๊ง ${activeSlotTeam.number}...`}
                    className="kp-input w-full min-h-[48px] px-4 py-3 kp-ink font-bold text-base touch-manipulation"
                  />
                  {isRegNameTaken && (
                    <p id="reg-team-name-taken" role="alert" className="text-xs font-bold kp-no">
                      ชื่อนี้มีแก๊งอื่นชิงไปแล้ว~ คิดชื่อใหม่มา
                    </p>
                  )}
                </div>

                {/* 2. Optional Slogan Field */}
                <div className="space-y-1.5">
                  <label htmlFor="reg-team-motto" className="block text-xs font-bold kp-dim">
                    คำขู่ประจำแก๊ง (ไม่ใส่ก็ได้)
                  </label>
                  <input
                    id="reg-team-motto"
                    type="text"
                    maxLength={45}
                    value={regTeamMotto}
                    onFocus={scrollFieldIntoViewOnMobile}
                    onChange={(e) => setRegTeamMotto(e.target.value)}
                    placeholder="เช่น แพะอย่างแกน่ะเหรอ จะจับพวกข้าได้!"
                    className="kp-input w-full min-h-[46px] px-4 py-2.5 kp-ink font-semibold text-sm touch-manipulation"
                  />
                </div>
              </>
            )}

            {/* 3. Synced Team Members Pill Cloud */}
            {state.isProfileLocked ? (
              <div className="kp-inset p-4 text-center space-y-2">
                <div className="text-sm font-black kp-ink">
                  🔒 ประตูปิดแล้ว ข้าไม่ให้เปลี่ยนชื่อ
                </div>
                <p className="text-xs kp-dim">
                  {activeSlotTeam.isRegistered
                    ? 'ชื่อแก๊งกับรายชื่อเพื่อน แก้ไม่ได้จนกว่าจะจบคืนนี้'
                    : `มาช้านะ แต่ข้ายังให้เข้า ใช้ชื่อ “${activeSlotTeam.name}” กับรายชื่อเดิมไปก่อน`}
                </p>
                {activeSlotTeam.isRegistered && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectTeam(regSlotId);
                      setIsEditingRegistration(false);
                    }}
                    className="kp-cta w-full min-h-[48px] py-3 font-black text-sm"
                  >
                    เข้าไปหน้า {getDisplayTeamLabel(activeSlotTeam)} ➔
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold kp-dim">
                    เหยื่อของข้าในแก๊งนี้ · {regTeamMembers.length} คน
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
                      <div className="kp-inset flex flex-wrap gap-1.5 p-2.5 min-h-[52px]">
                        {regTeamMembers.length === 0 ? (
                          <span className="text-xs kp-dim font-medium py-1 px-1">
                            ยังไม่มีใครเลยเหรอ? ใส่ชื่อเพื่อนข้างล่าง แล้วกด + เพิ่มเพื่อน
                          </span>
                        ) : (
                          regTeamMembers.map((member, idx) => (
                            <span
                              key={member.id || `${member.name}-${idx}`}
                              className="kp-tag inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold"
                            >
                              <span>{member.name}</span>
                              <button
                                type="button"
                                onClick={() => removeMember(idx)}
                                className="font-bold px-0.5 cursor-pointer"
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
                          className="kp-input col-span-5 min-h-[44px] px-3 py-2 kp-ink text-xs font-semibold touch-manipulation"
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
                          className="kp-input col-span-4 min-h-[44px] px-2.5 py-2 kp-ink text-xs font-semibold touch-manipulation"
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
                          className="kp-input col-span-3 min-h-[44px] px-2 py-2 kp-ink text-xs font-semibold text-center touch-manipulation"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addMember}
                        className="kp-btn w-full min-h-[44px] px-4 py-2 font-bold text-sm touch-manipulation"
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
                className="kp-cta w-full min-h-[54px] py-3.5 disabled:opacity-60 disabled:cursor-not-allowed font-manor-display font-bold text-lg flex items-center justify-center gap-2 transition touch-manipulation select-none"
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
                    ? `ขอเข้าไปกับแก๊ง ${activeSlotTeam.number}`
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
  const shownMoney = getShownMoney(state, selectedTeamId);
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
    <div
      data-room={room}
      data-ghost={(room === 'stairs' && round.lastMan?.teamStates?.[selectedTeamId]?.isGhost) || undefined}
      className="kp play-scroll-viewport min-h-[100dvh] w-full overflow-y-auto overscroll-y-contain flex flex-col justify-between select-none pb-28 relative"
    >
      <RoomWall />
      {/* ============================================================
          MOBILE CONTROLLER TOP STATUS BAR (its lower edge is dressed per room)
      ============================================================ */}
      <header className="kp-top sticky top-0 z-30 px-4 pt-2 pb-1.5">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="kp-pennant w-3 h-11 shrink-0"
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
              className="w-11 h-11 flex items-center justify-center shrink-0 overflow-hidden disabled:opacity-85"
              title={
                state.isProfileLocked
                  ? 'ถูกล็อกระหว่างเกม'
                  : 'แตะเพื่อแก้ชื่อแก๊ง'
              }
            >
              <TeamSouthParkAvatar slotNumber={team.number} className="w-11 h-11" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-manor-display font-bold kp-hl">
                  {getDisplayTeamLabel(team, selectedTeamId)}
                </span>
                {(round.gameStage === 'LOBBY' || round.gameStage === 'FINALE') && teamRank !== null && (
                  <span className="kp-tag px-2 py-0.2 text-[11px] font-bold">
                    อันดับ {teamRank}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 font-manor-display font-bold text-sm kp-ink truncate">
                <span className="truncate">
                  {round.gameStage === 'LOBBY' || round.gameStage === 'FINALE'
                    ? `${team.icon} ${team.name}`
                    : `${team.icon} ${getDisplayTeamLabel(team, selectedTeamId)}`}
                </span>
                {isConnected ? (
                  <span role="img" aria-label="เชื่อมต่อแล้ว" className="kp-online shrink-0" />
                ) : (
                  <span className="kp-tag shrink-0 px-1.5 py-0.5 text-[11px] font-bold">
                    🟡 กำลังต่อใหม่...
                  </span>
                )}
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
              className="kp-btn relative z-20 px-3 py-2 font-bold text-xs touch-manipulation cursor-pointer pointer-events-auto"
            >
              📜 กติกาเกมนี้
            </button>
          </div>
        </div>

        {/* PERSISTENT LIVE TEAM RESOURCE BAR (`ทรัพยากรของทีม`) */}
        <div
          aria-label="ของที่แก๊งเจ้ามี"
          className="pt-1"
        >
          <div className="max-w-lg mx-auto flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-sm font-black tabular-nums">
            {shownMoney !== null && (
              <span className="kp-coins inline-flex items-center gap-1">
                💰 {shownMoney.toLocaleString()} ฿
              </span>
            )}

            {round.gameStage === 'POLL_MINE' && (() => {
              const isElim13 = Boolean(round.pollMineEliminatedTeams?.includes(selectedTeamId));
              return (
                <div className="flex items-center gap-1.5">
                  <span
                    className={`kp-tag inline-flex items-center gap-1 px-2 py-0.5 ${
                      team.shields <= 1
                        ? 'kp-bad'
                        : 'kp-hl'
                    }`}
                  >
                    🔥 {team.shields ?? 0} ดวง
                  </span>
                  {isElim13 && (
                    <span className="kp-tag kp-bad inline-flex items-center px-2 py-0.5">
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
                ? { text: '👻 วิญญาณ', cls: 'kp-cool' }
                : myLms.inKillingFloor
                ? { text: '💀 ลานประหาร', cls: 'kp-bad' }
                : { text: 'ยังรอดอยู่', cls: 'kp-good' };
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="kp-tag kp-bad inline-flex items-center gap-1 px-2 py-0.5">
                    ❤️ {myLms.hearts ?? 0} ดวง
                  </span>
                  <span className={`kp-tag inline-flex items-center px-2 py-0.5 ${roleBadge.cls}`}>
                    {roleBadge.text}
                  </span>
                  {isPart2Stage && (
                    <span className="kp-tag inline-flex items-center gap-1 px-2 py-0.5">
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
        <ElfPowerCard teamId={selectedTeamId} />
        <ExtraTimeBuyCard teamId={selectedTeamId} />
        {/* Synced 3-Slide Story / Tutorial on Mobile */}
        {typeof state.storySlideIndex === 'number' &&
          STORY_SLIDES[state.storySlideIndex] && (() => {
            const slide = STORY_SLIDES[state.storySlideIndex!];
            return (
              <div className="fixed inset-0 z-40 kp-shade flex items-center justify-center p-4">
                <div className="kp-board max-w-md w-full kp-ink p-5 space-y-3">
                  <div className="kp-tag kp-bad inline-block px-3 py-1 text-xs font-black">
                    {slide.badge}
                  </div>
                  <h2 className="font-manor-display text-2xl font-bold kp-no">
                    {slide.title}
                  </h2>
                  <p className="kp-inset text-sm font-bold leading-relaxed p-3">
                    {slide.body}
                  </p>
                  <div className="space-y-1.5">
                    {slide.highlights.map((h, i) => (
                      <div key={i} className="text-xs font-bold kp-no">
                        ✦ {h}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        {syncStalled && (
          <div className="kp-inset p-3 text-xs kp-hl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 kp-hl shrink-0" />
              <span>ยังติดต่อแอดมินไม่ได้</span>
            </div>
            <button
              type="button"
              onClick={requestManualSync}
              className="kp-btn px-3 py-1.5 font-black shrink-0"
            >
              ลองใหม่
            </button>
          </div>
        )}
        {actionSyncError && (
          <div className="kp-inset kp-bad p-3 text-xs kp-no flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 kp-no shrink-0" />
              <span>{actionSyncError}</span>
            </div>
            <button
              type="button"
              onClick={clearActionSyncError}
              className="kp-btn p-1 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeOtherPending && (
          <div className="kp-inset px-3.5 py-2.5 text-xs kp-hl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <Loader2 className="w-4 h-4 animate-spin kp-hl shrink-0" />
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
          <div className="kp-board my-auto flex flex-col items-center px-7 py-9 gap-3 text-center">
            <RoomIcon name={teamRank === 1 ? 'crown' : 'horns'} />
            <div className="text-sm font-black kp-dim">{FINALE}</div>
            <h3
              className="kp-h text-2xl kp-hl"
              style={{ textWrap: 'balance' }}
            >
              {teamRank === null
                ? 'ดูบนจอใหญ่สิ ใครจะร่วงก่อนน้า~'
                : teamRank === 1
                ? 'ก็ได้... บัลลังก์นี้เป็นของพวกเจ้า'
                : `พวกเจ้าได้อันดับ ${teamRank}`}
            </h3>
            {teamRank !== null && (
              <p className="text-sm font-bold kp-ink">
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
              className="w-[72px] h-[88px] object-contain shrink-0 -mr-1"
            />
            <div className="kp-say flex-1 min-w-0 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="kp-room-name min-w-0">
                  {round.title}
                </span>
                {shouldMaskPlayClockForBlackout(round, toyNowMs) ? (
                  <span
                    className="kp-clock is-urgent font-black"
                    title="นาฬิกาถูกดับไฟชั่วคราว"
                  >
                    ??
                  </span>
                ) : (
                  <CountdownTimer skin="room" />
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
                    <p className="font-manor-display text-lg font-black kp-ink leading-snug">
                      {mgTitle}
                    </p>
                    <p className="text-xs kp-hl font-bold">{mgObjective}</p>
                  </div>
                );
              })() : round.gameStage === 'TIMEJINX' &&
              round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
              round.chronoPhase !== 'YEAR_GUESS' ? (
                <p className="font-manor-display text-lg font-bold kp-ink leading-snug">
                  {round.chronoPhase === 'SPIN_WHEEL'
                    ? 'หมุนวงล้อก่อน แล้วค่อยแค้นกัน~'
                    : round.chronoPhase === 'GAME2_2_EVENT'
                    ? 'ข้อนี้มีกติกาพิเศษ ข้าจับฉลากให้'
                    : round.chronoPhase === 'GAME2_2_TACTICAL_REVEAL'
                    ? 'ใครโดนบ้างน้า~'
                    : 'ปาใส่ใครดี? อย่าลืมยกโล่ล่ะ~'}
                </p>
              ) : !shouldShowQuestionOnPlayerScreen(round) ? (
                <p className="font-manor-display text-lg font-bold kp-dim leading-snug">
                  ใจเย็น เดี๋ยวข้าเปิดโจทย์ให้...
                </p>
              ) : (
                <>
                  {round.status === 'IDLE' && round.questionPreviewOpen && (
                    <div className="kp-tag mb-1.5 px-2.5 py-1 text-[11px] font-black inline-block">
                      👁️ อ่านไปก่อน ข้ายังไม่จับเวลา~
                    </div>
                  )}
                  <p className="font-manor-display text-lg font-bold kp-ink leading-snug">
                    {round.questionText}
                  </p>
                  <p className="text-xs kp-dim font-bold mt-1">{round.subtitle}</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Waiting / Ready Overlay if in LOBBY, WORLD_MAP, or Round is IDLE */}
        {(round.gameStage === 'LOBBY' || round.gameStage === 'WORLD_MAP') && (
          <div className="kp-board flex-1 flex flex-col items-center justify-center kp-ink p-6 text-center my-2 space-y-4">
            <TeamSouthParkAvatar slotNumber={team.number} className="w-28 h-28" />
            <div className="kp-tag kp-good inline-flex items-center gap-1.5 px-4 py-1.5 font-manor-display font-bold text-sm">
              <CheckCircle2 className="w-4 h-4 stroke-[3] kp-hl" />
              <span>ข้าเห็นชื่อพวกเจ้าแล้ว~</span>
            </div>
            <div>
              <div className="font-manor-display text-xs kp-no font-bold">
                แก๊ง {team.number}
              </div>
              <h2 className="font-manor-display text-2xl font-bold kp-ink mt-0.5">
                {team.icon} {team.name}
              </h2>
              <p className="text-xs kp-dim font-bold mt-1">“{team.motto}”</p>
            </div>
            <p className="kp-inset text-sm kp-ink font-bold px-4 py-2">
              {round.gameStage === 'LOBBY'
                ? 'รออยู่หน้าประตูก่อน เดี๋ยวข้าเปิดให้...'
                : 'เข้ามาแล้วสินะ เงยหน้าดูจอใหญ่ ข้ากำลังเลือกห้องให้~'}
            </p>
            {!state.isProfileLocked && (
              <button
                type="button"
                onClick={() => setIsEditingRegistration(true)}
                className="kp-btn px-4 py-2 text-xs font-bold"
              >
                ✏️ แก้ชื่อแก๊ง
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
            <div className="kp-board flex-1 flex flex-col items-center justify-center kp-ink p-8 text-center my-2 space-y-3">
              <TeamSouthParkAvatar slotNumber={team.number} className="w-20 h-20" />
              <div className="kp-tag inline-flex items-center gap-1.5 px-3 py-1 font-manor-display text-xs font-bold">
                                <span>รอข้าแป๊บ~</span>
              </div>
              <h2 className="font-manor-display text-xl font-bold kp-ink">
                ฟังกติกาบนจอใหญ่ก่อนนะ
              </h2>
              <p className="text-sm font-semibold kp-dim">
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
                className={`kp-board flex-1 flex flex-col items-center justify-center p-6 text-center my-2 transition-all ${
                  isRevealed
                    ? OUTCOME_TONES[outcomeStyle.outcome]
                    : 'kp-good'
                }`}
              >
                {isRevealed ? (
                  <div
                    className={`kp-stamp font-black mb-3 ${OUTCOME_TONES[outcomeStyle.outcome]}`}
                  >
                    {outcomeStyle.badgeText}
                  </div>
                ) : isZeroAllocationPray ? (
                  <RoomIcon name="candle" />
                ) : (
                  <RoomIcon name="tick" />
                )}

                <div className="text-xs kp-ok font-bold">
                  {isRevealed
                    ? 'ผลของข้อนี้'
                    : isTacticalAllocateLock
                    ? 'ข้าจดไว้แล้ว'
                    : 'ข้าเก็บคำตอบไว้แล้ว'}
                </div>

                <h2 className="kp-h text-2xl kp-ink mt-1">
                  {isZeroAllocationPray
                    ? '🙏 สวดไปก็เท่านั้น... รอดูว่าใครจะปาใส่พวกเจ้า~'
                    : isTacticalAllocateLock
                    ? 'ลงมือแล้วสินะ~'
                    : isChairResult
                    ? roundDelta > 0
                      ? 'นั่งแม่นนี่นา~'
                      : 'วิ่งเร็วไป ลืมคิดสินะ~'
                    : `แก๊ง ${team.number} ตอบแล้ว!`}
                </h2>

                <div className="kp-inset my-4 px-6 py-4 w-full">
                  <div className="text-xs kp-dim mb-1">
                    {isTacticalAllocateLock
                      ? 'พวกเจ้าเลือก'
                      : isChairResult
                      ? 'พวกเจ้านั่งเลข'
                      : 'พวกเจ้าตอบว่า'}
                  </div>
                  <div className="text-2xl font-black kp-hl">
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
                      <div className="text-sm font-bold kp-hl mt-1">
                        ({mySubmission.secondaryValue})
                      </div>
                    )}
                  {!isChairResult && (
                    <div className="text-xs kp-dim mt-2">
                      ใช้เวลาไป {(mySubmission.elapsedMs / 1000).toFixed(1)} วินาที
                    </div>
                  )}
                </div>

                {isRevealed && round.elfHalfLossTeamId === selectedTeamId && (
                  <p className="text-sm font-black kp-ok">🧝 เอลฟ์ออมสินช่วยจ่ายให้ครึ่งนึง~</p>
                )}
                <p className="text-xs kp-dim">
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
            <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center my-2">
              <Loader2 className="w-16 h-16 kp-hl mb-3 animate-spin" />
              <div className="text-xs kp-hl font-bold">
                กำลังส่งให้ข้า
              </div>
              <h2 className="kp-h text-2xl kp-ink mt-1">
                แป๊บนึงนะ...
              </h2>
              <div className="kp-inset my-4 px-6 py-4 w-full">
                <div className="text-xs kp-dim mb-1">
                    พวกเจ้าตอบว่า
                  </div>
                <div className="text-2xl font-black kp-hl">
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
                  <div className="text-xs font-bold kp-hl mt-2">
                    🔄 เน็ตช้าจัง ข้าส่งให้ใหม่อยู่ (ครั้งที่ {pendingSubmission.attempts})...
                  </div>
                )}
              </div>
              <p className="text-xs kp-dim">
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
          <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
            <RoomIcon name="flame" className="kp-smoulder" />
            <div>
              <span className="kp-tag kp-bad px-3 py-1 text-xs font-black">
                ไฟดับแล้ว~
              </span>
              <h3 className="kp-h text-2xl kp-ink mt-2">
                มืดเชียว... เหลือ 0 🔥
              </h3>
              <p className="text-sm kp-no mt-1">
                ไม่มีไฟก็เปิดประตูไม่ได้นะ จ่ายข้ามา แล้วเอาไป +2 ดวง เงินไม่พอก็ติดหนี้ข้าไว้ได้~
              </p>
            </div>
            <div className="kp-inset kp-bad px-4 py-2 text-xs kp-hl">
              ตอนนี้มี {team.coins.toLocaleString()} ฿ → จ่ายแล้วเหลือ {(team.coins - 500).toLocaleString()} ฿
            </div>
            <SafeActionButton
              type="button"
              disabled={isAnyActionPending}
              loadingText="กำลังจุดไฟ..."
              onClick={() => bailoutNiceShield(selectedTeamId)}
              className="kp-cta w-full py-4 font-black text-lg transition flex items-center justify-center gap-2 disabled:opacity-60"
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
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                  <RoomIcon name="hourglass" />
                  <h3 className="kp-h text-xl kp-hl">
                    👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                  </h3>
                </div>
              ) : (
                <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                  <RoomIcon name="lock" />
                  <h3 className="kp-h text-xl kp-ink">
                    {isRevealed ? 'เปิดครบทุกบานแล้ว ดูจอใหญ่สิ!' : 'หมดเวลาตอบแล้ว!'}
                  </h3>
                  {isRevealed && Boolean(round.pollMineWinnerTeamIds?.length) && (
                    <div className="kp-tag mt-2 px-4 py-1.5 font-black text-sm">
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
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <RoomIcon name="flame" />
                  <h3 className="kp-h text-xl kp-hl">
                    ข้ากำลังนับเงินกับไฟของพวกเจ้าอยู่
                  </h3>
                  <p className="text-xs kp-dim font-bold">
                    ดูที่จอใหญ่ เดี๋ยวแอดมินพาไปต่อ~
                  </p>
                </div>
              ) : round.pollMineTurnPhase === 'AWAITING_NEXT_TURN' || round.doorZoomPaused ? (
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <RoomIcon name="hourglass" />
                  <h3 className="kp-h text-xl kp-hl">
                    {isPollMineWaitMode(round)
                      ? 'เลือกครบแล้วสินะ... ข้าจะเปิดละนะ~'
                      : `หลังประตู [${round.pollMineActiveRevealDoorKey || round.lastOpenedDoorKey || '-'}] มีอะไรนะ? ดูจอใหญ่!`}
                  </h3>
                  <p className="text-sm kp-ink font-bold">
                    {isPollMineWaitMode(round) ? 'ลุ้นพร้อมกันบนจอใหญ่เลย' : '⏳ เดี๋ยวถึงตาแก๊งต่อไป...'}
                  </p>
                </div>
              ) : isPollMineEliminated ? (
                <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <RoomIcon name="skull" />
                  <h3 className="kp-h text-2xl kp-no">
                    💀 ไฟหมดแล้ว ตายทันที!
                  </h3>
                  <p className="text-sm font-bold kp-ink">
                    ดูเพื่อนวิ่งหนีข้าต่อบนจอใหญ่ก็แล้วกัน~
                  </p>
                </div>
              ) : !isMySnakeTurn ? (
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <RoomIcon name="hourglass" />
                  <h3 className="kp-h text-xl kp-hl">
                    {currentTurnTid
                      ? `ตอนนี้ตาของ ${teams[currentTurnTid].icon} ${getDisplayTeamLabel(teams[currentTurnTid], currentTurnTid)}`
                      : 'จบข้อนี้แล้ว!'}
                  </h3>
                  <p className="text-xs kp-dim font-bold">
                    {subRound === 'SUB3_POLARITY'
                      ? `ตอนนี้หาอันดับ ${expectedQ3Rank} กันอยู่`
                      : `คิวที่ ${Math.min(snakeIdx + 1, snakeOrder.length)} จาก ${snakeOrder.length} · ${getPollMineTargetText(subRound)}`}
                  </p>
                </div>
              ) : (
              <>
                <div className="kp-inset kp-good px-3 py-2 text-center text-xs font-black kp-ok">
                  {subRound === 'SUB3_POLARITY'
                    ? `🎯 ตาพวกเจ้าแล้ว! หาอันดับ ${expectedQ3Rank} ให้เจอ`
                    : `🎯 ตาพวกเจ้าแล้ว! ${getPollMineTargetText(subRound)}`}
                </div>
                {round.doorZoomPaused ? (
                  <div className="kp-inset p-6 text-center space-y-2 my-auto">
                    <div className="text-3xl">🔍</div>
                    <div className="font-manor-display text-lg font-bold kp-hl">
                      หลังประตู [{round.lastOpenedDoorKey}] มีอะไรนะ? ดูจอใหญ่!
                    </div>
                    <p className="text-xs kp-dim font-bold">
                      เดี๋ยวถึงตาแก๊งต่อไป...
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
                            ? `โดนเลือกแล้ว (แก๊ง ${teams[pickedInBatch.teamId]?.number || ''})`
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
                  <div className="fixed inset-0 z-50 kp-shade flex items-center justify-center p-4">
                    <div className="kp-board max-w-sm w-full kp-ink p-6 text-center space-y-4">
                      <RoomIcon name="keyhole" />
                      <h3 className="font-manor-display text-2xl font-bold kp-hl">
                        แน่ใจนะ?
                      </h3>
                      <p className="text-sm font-bold kp-ink">
                        หลังประตู{' '}
                        <span className="kp-tag px-2.5 py-0.5 font-black">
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
                          className="kp-btn min-h-[48px] py-3 font-black text-sm"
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
                          className="kp-cta min-h-[48px] py-3 font-black text-base"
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
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center my-2">
                  <RoomIcon name="lock" />
                  <h3 className="kp-h text-xl kp-ink">
                    คุณชนะการประมูลในรอบ 2.1 ไปแล้ว!
                  </h3>
                  <p className="text-sm kp-hl mt-2">
                    ตามกติกา ปุ่มประมูลของแก๊งคุณจะถูกล็อกในรอบ 2.2 เพื่อให้แก๊งที่เหลือประมูลแข่งกัน และคุณจะได้ร่วมแทงข้างในขั้นตอนถัดไป!
                  </p>
                </div>
              ) : (
                <>
                  <div className="kp-inset px-3 py-2 text-center text-xs font-bold kp-hl">
                    🔨 รอบ 2.{round.auctionIteration || 1} (ประมูลชิงสิทธิ์): หาอันดับ #{safeMin}–#{safeMax} (+700 ฿) • บิดขั้นต่ำถัดไป {minNextBid.toLocaleString()} ฿
                  </div>

                  <div className="kp-inset p-4 text-center">
                    <div className="text-xs kp-dim">
                      ยอดบิดประมูลของคุณ (เงินคงเหลือ {team.coins.toLocaleString()} ฿)
                    </div>
                    <div className="text-5xl font-black kp-hl my-2">
                      {draftAuctionBid.toLocaleString()} ฿
                    </div>
                    <div className="flex items-center justify-center gap-3 mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAuctionBid((prev) => Math.max(0, prev - 50))
                        }
                        className="kp-btn px-5 py-2.5 font-black text-lg"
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
                        className="kp-btn px-5 py-2.5 disabled:opacity-40 font-black text-lg"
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
                        className={`kp-btn py-2.5 font-black text-sm transition ${
                          team.coins < amt
                            ? 'is-off cursor-not-allowed'
                            : draftAuctionBid === amt
                            ? 'is-on'
                            : ''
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
                    className={`kp-cta w-full py-4 font-black text-lg flex items-center justify-center gap-2 ${
                      cannotAffordBid || draftAuctionBid < minNextBid || draftAuctionBid > team.coins
                        ? 'is-off cursor-not-allowed'
                        : ''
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
                  <div className="kp-inset p-3 text-center">
                    <div className="text-sm font-black kp-hl">
                      {round.cowardFreePick
                        ? '⚠️ คุณถูกสุ่มเปิดประตูฟรี (Coward\'s Tax • ได้ 0 ฿)'
                        : '👑 คุณชนะการประมูล! เลือกเปิดประตู 1 บาน'}
                    </div>
                    <div className="text-xs kp-dim mt-0.5">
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
                    className={`kp-cta w-full py-4 font-black text-lg transition-all flex items-center justify-center gap-2 ${
                      draftChoice
                        ? ''
                        : 'is-off cursor-not-allowed'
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
                  <div className="kp-inset p-3 text-center">
                    <div className="text-sm font-black kp-hl">
                      🎲 โหมดแทงข้างแก๊งผู้ชนะประมูล ({teams[round.auctionWinnerTeamId || 'team1'].name})
                    </div>
                    <div className="text-xs kp-dim mt-0.5">
                      ทายถูกได้ +200 🪙 • ทายผิดเสีย -100 🪙 (ไม่เสียเกราะเด็กดี)
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 my-auto">
                    <button
                      type="button"
                      onClick={() => setDraftSideBet('SAFE')}
                      className={`kp-choice p-5 text-center transition-all flex flex-col items-center gap-2 ${
                        draftSideBet === 'SAFE'
                          ? 'kp-good is-on'
                          : 'kp-good'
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
                      className={`kp-choice p-5 text-center transition-all flex flex-col items-center gap-2 ${
                        draftSideBet === 'FAIL'
                          ? 'kp-bad is-on'
                          : 'kp-bad'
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
                    className={`kp-cta w-full py-4 font-black text-lg transition-all flex items-center justify-center gap-2 ${
                      draftSideBet
                        ? ''
                        : 'is-off cursor-not-allowed'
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
              <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-5 my-2">
                <RoomIcon name="chair" />
                <div className="kp-tag px-4 py-1.5 font-black text-xs">
                  GAME 1.3 • OFFLINE MUSICAL CHAIRS (8 CHAIRS)
                </div>
                <div className="kp-inset w-full p-5">
                  <div className="text-xs font-bold kp-hl mb-1.5">
                    คำถามประจำรอบนี้
                  </div>
                  <h2 className="kp-h text-xl kp-ink leading-snug">
                    {round.questionText}
                  </h2>
                </div>
                <div className="kp-inset kp-good w-full px-5 py-4 font-black text-lg leading-snug">
                  🏃‍♂️ รอบออฟไลน์! วางมือถือแล้ววิ่งไปนั่งเก้าอี้หน้าห้องได้เลย
                </div>
                <p className="text-xs font-bold kp-dim">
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
                <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <RoomIcon name="lock" />
                  <h3 className="kp-h text-xl kp-ink">ปิดรับคำตอบแล้ว!</h3>
                </div>
              ) : (
                <>
                  <div
                    className={`grid gap-2.5  ${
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
                          className={`kp-choice p-3.5 text-left transition-all flex items-center gap-3 ${
                            choice.isOpened
                              ? 'is-off opacity-40 cursor-not-allowed'
                              : isSelected
                              ? 'is-on'
                              : ''
                          }`}
                        >
                          <span
                            className={`kp-key w-11 h-11 font-black text-xl flex items-center justify-center shrink-0 ${
                              isSelected
                                ? ''
                                : 'kp-bad'
                            }`}
                          >
                            {choice.key}
                          </span>
                          <span className="font-bold text-sm kp-ink line-clamp-2">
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
                    className={`kp-cta w-full py-4 font-black text-lg transition-all flex items-center justify-center gap-2 ${
                      draftChoice
                        ? ''
                        : 'is-off cursor-not-allowed'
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
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-4 my-auto">
                  <RoomIcon name="wheel" />
                  <div className="kp-tag inline-block px-3.5 py-1 font-black text-xs">
                    {ROOM2_PART_NAMES.CHRONO_SUB2_TRAP}
                  </div>
                  {currentSpinTid && teams[currentSpinTid] && (
                    <div className="kp-inset kp-bad w-full px-4 py-2.5 text-base font-black kp-ink">
                      🎡 ตาของ{' '}
                      <span className="kp-hl">
                        {getDisplayTeamLabel(teams[currentSpinTid], currentSpinTid)}
                      </span>{' '}
                      หมุนวงล้อ
                    </div>
                  )}
                  {round.isDemoOpen || round.briefingOpen ? (
                    <>
                      <h3 className="kp-h text-xl kp-hl">
                        📖 อ่านกติกาบนจอใหญ่ให้จบก่อน
                      </h3>
                      <p className="text-xs kp-dim">
                        อย่าใจร้อน เดี๋ยวข้าให้หมุนทุกแก๊ง~
                      </p>
                    </>
                  ) : round.chronoSpinStatus === 'SPINNING' &&
                  round.chronoLastSpin?.teamId === selectedTeamId ? (
                    <>
                      <h3 className="kp-h text-2xl kp-hl">
                        🎡 จะได้อะไรน้า~
                      </h3>
                      <p className="text-xs kp-dim">
                        ดูจอใหญ่ไว้ วงล้อหยุดเมื่อไหร่ ของเข้ากระเป๋าพวกเจ้าเลย
                      </p>
                    </>
                  ) : mySpunWedge ? (
                    privateSpinRevealedRoundId === `${round.id}-dismissed` ? (
                      <>
                        <div className="text-sm font-black kp-ok">
                          🔒 ซ่อนให้แล้ว จำได้ใช่ไหม?
                        </div>
                        <p className="text-xs kp-dim">
                          รอแก๊งอื่นหมุนให้ครบก่อน แล้วค่อยปาใส่กัน
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-xs kp-hl">
                          จำไว้ให้ดีล่ะ ข้าให้ดูครั้งเดียวนะ~
                        </div>
                        <h3 className="kp-h text-2xl kp-ok">
                          “{mySpunWedge.name.replace(/\s*\(.*?\)/g, '')}”
                        </h3>
                        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                          <span className="kp-tag kp-bad px-4 py-2.5 text-lg font-black whitespace-nowrap">
                            💣 กับดัก {mySpunWedge.traps} ลูก
                          </span>
                          <span className="kp-tag kp-cool px-4 py-2.5 text-lg font-black whitespace-nowrap">
                            🛡️ โล่ {mySpunWedge.shields} ใบ
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPrivateSpinRevealedRoundId(`${round.id}-dismissed`)}
                          className="kp-btn mt-1 px-4 py-2 text-xs font-black"
                        >
                          จำได้แล้ว ซ่อนเลย!
                        </button>
                      </>
                    )
                  ) : round.wheelSpinUnlocked === true &&
                    (round.wheelActiveTeamId || currentSpinTid) === selectedTeamId &&
                    round.chronoSpinStatus !== 'SPINNING' ? (
                    <>
                      <h3 className="kp-h text-2xl kp-ink">
                        ตาพวกเจ้าหมุนแล้ว!
                      </h3>
                      <p className="text-xs kp-dim">
                        ได้กับดักกับโล่เท่าไหร่ ต้องใช้ให้พอทั้ง 3 ข้อนะ
                      </p>
                      <SafeActionButton
                        type="button"
                        disabled={isAnyActionPending || Boolean(round.isDemoOpen) || Boolean(round.briefingOpen)}
                        loadingText="🎡 หมุนแล้ว..."
                        onClick={() => spinChronoWheel(selectedTeamId)}
                        className="kp-cta w-full py-5 font-black text-xl disabled:opacity-50"
                      >
                        🎡 หมุนเลย!
                      </SafeActionButton>
                    </>
                  ) : (
                    <>
                      <h3 className="kp-h text-xl kp-hl">
                        {round.chronoSpinStatus === 'SPINNING' && round.chronoLastSpin
                          ? `🎡 ${getDisplayTeamLabel(teams[round.chronoLastSpin.teamId], round.chronoLastSpin.teamId)} กำลังหมุน จะได้อะไรน้า~`
                          : round.wheelSpinUnlocked && (round.wheelActiveTeamId || currentSpinTid)
                          ? `⏳ ตาของ ${getDisplayTeamLabel(teams[(round.wheelActiveTeamId || currentSpinTid)!], (round.wheelActiveTeamId || currentSpinTid)!)} หมุน`
                          : currentSpinTid
                          ? '⏳ เดี๋ยวข้าให้หมุน รอแป๊บ~'
                          : 'หมุนครบทุกแก๊งแล้ว!'}
                      </h3>
                      <p className="text-xs kp-dim">
                        ดูบนจอใหญ่สิ ใครจะได้ของดี ใครจะได้มือเปล่า~
                      </p>
                    </>
                  )}
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'GAME2_2_EVENT' ? (
                /* Sub2 Phase 2: Brutal Pre-Tactical Event Waiting / Result Card */
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 my-auto">
                  {!activeBrutalEvent || round.chronoEventRevealedOnDisplay !== true ? (
                    <>
                      <RoomIcon name="slip" />
                      <h3 className="kp-h text-2xl kp-hl">
                        {activeBrutalEvent || round.chronoEventSpinStartedAt
                          ? 'ข้าจับได้อะไรนะ? ดูจอใหญ่!'
                          : 'ข้าจะจับฉลากละนะ~'}
                      </h3>
                      <p className="kp-inset text-sm font-bold kp-ink p-4">
                        {activeBrutalEvent
                          ? 'จอใหญ่เฉลยเมื่อไหร่ ค่อยมาอ่านบนมือถือ'
                          : 'ใบไหนออก ข้อนี้ต้องเล่นตามนั้น'}
                      </p>
                    </>
                  ) : (
                    <>
                      <RoomIcon name={CHRONO_EVENT_ICONS[activeBrutalEvent.id]} />
                      <h3 className="kp-h text-2xl kp-hl">
                        {activeBrutalEvent.title.replace(/^\d+\.\s*/, '')}
                      </h3>
                      <p className="kp-inset text-sm font-bold kp-ink p-4">
                        {activeBrutalEvent.ruleSummary}
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="kp-tag kp-bad px-3 py-1 whitespace-nowrap font-bold">
                      💣 กับดัก {myQuota} ลูก
                    </span>
                    <span className="kp-tag kp-cool px-3 py-1 whitespace-nowrap font-bold">
                      🛡️ โล่ {myShieldInv} ใบ
                    </span>
                  </div>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'PRE_TRAP_WARNING' ? (
                /* Sub2 Phase 2.2.3 Pre-Trap Warning Interstitial on Mobile */
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-4 my-auto">
                  <div className="kp-tag kp-bad px-4 py-1 text-xs font-black">
                    เดี๋ยวได้ปากันแล้ว~
                  </div>
                  <RoomIcon name="bomb" />
                  <h3 className="kp-h text-xl kp-hl leading-snug">
                    เล็งไว้หรือยัง ว่าจะปาใส่ใคร?
                  </h3>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="kp-tag kp-bad px-3.5 py-1.5 font-bold">
                      💣 กับดัก {myQuota} ลูก
                    </span>
                    <span className="kp-tag kp-cool px-3.5 py-1.5 font-bold">
                      🛡️ โล่ {myShieldInv} ใบ
                    </span>
                  </div>
                  <p className="text-xs font-bold kp-dim">
                    เวลามีไม่มากนะ คุยกันไว้ก่อนเลย
                  </p>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
                /* Sub2 Phase 4: Tactical Reveal Summary on Mobile */
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 my-auto">
                  <RoomIcon name="burst" />
                  <h3 className="kp-h text-xl kp-hl">
                    {netTraps > 0 ? 'โดนเข้าแล้วสินะ~' : 'รอดไปได้... น่าเสียดาย~'}
                  </h3>
                  <div className="kp-inset p-4 w-full space-y-1">
                    <div className="text-sm font-bold kp-dim">
                      โดนปา {getChronoTrapsReceived(round, selectedTeamId)} ลูก ยกโล่{' '}
                      {round.chronoShields?.[selectedTeamId] ?? 0} ใบ
                    </div>
                    <div className="text-xl font-black kp-no">
                      {netTraps > 0 && <div>โดนจริง {netTraps} ลูก</div>}
                      {netTraps === 0
                        ? 'ทายได้ตามใจเลย'
                        : netTraps === 1
                        ? `🔒 ทายได้แค่${lockedParityText}`
                        : `🔒 ทายได้ทีละ ${step}`}
                    </div>
                  </div>
                  <p className="text-xs kp-dim">
                    เดี๋ยวได้ทายแล้ว เตรียมตัวไว้
                  </p>
                </div>
              ) : chronoSub === 'CHRONO_SUB3_FAST_FINGER' ? (
                /* Sub3 (Game 2.3): โหมดออฟไลน์เก้าอี้ดนตรี 10 ตัว (Read-Only Offline Screen across ACTIVE/LOCKED/REVEALED) */
                <div className="kp-board kp-good flex-1 flex flex-col items-center justify-center p-6 text-center gap-5 my-2">
                  <RoomIcon name="chair" />
                  <div className="kp-tag px-4 py-1.5 font-black text-xs">
                    {ROOM2_PART_NAMES.CHRONO_SUB3_FAST_FINGER}
                  </div>
                  <div className="kp-inset w-full p-5 space-y-2">
                    <h2 className="kp-h text-xl kp-ink leading-snug">
                      {round.questionText}
                    </h2>
                    <div className="pt-2">
                      <span className="kp-tag inline-block px-4 py-1.5 font-black text-xl">
                        {minY} ถึง {maxY}
                      </span>
                    </div>
                  </div>
                  <div className="kp-inset kp-good w-full px-5 py-4 font-black text-lg leading-snug">
                    {isRevealed
                      ? '🪑 ใครนั่งถูกตัวบ้างน้า~'
                      : round.status === 'LOCKED'
                      ? '🪑 หมดเวลา! ห้ามลุกหนีนะ~'
                      : '🏃‍♂️ วางมือถือ แล้ววิ่งเลย!'}
                  </div>
                  <p className="text-xs font-bold kp-dim">
                    {isRevealed
                      ? 'เงยหน้าดูจอใหญ่ ข้าเฉลยแล้ว'
                      : 'เก้าอี้หน้าห้องเรียงจากซ้ายไปขวาเหมือนบนจอใหญ่'}
                  </p>
                </div>
              ) : !isRoundActive ? (
                round.status === 'IDLE' ? (
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                    <RoomIcon name="hourglass" />
                    <h3 className="kp-h text-xl kp-hl">
                      👁️ อ่านโจทย์ไปก่อน ข้ายังไม่จับเวลา~
                    </h3>
                  </div>
                ) : (
                  <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center">
                    <RoomIcon name="lock" />
                    <h3 className="kp-h text-xl kp-ink">หมดเวลาแล้ว~!</h3>
                  </div>
                )
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                (chronoPhase === 'TRAP_PLACEMENT' ||
                  chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE') ? (
                /* Sub2 Phase 3: Tactical Allocate (Throw Traps + Activate Shields OR Requirement 12 Empty-Inventory Pray Button) */
                myQuota <= 0 && maxShieldsThisRound <= 0 ? (
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-5 my-auto">
                    {activeBrutalEvent && (
                      <div className="kp-inset kp-bad w-full px-3 py-1.5 text-center text-[11px] font-black kp-hl">
                        {activeBrutalEvent.icon} {activeBrutalEvent.title}: {activeBrutalEvent.ruleSummary}
                      </div>
                    )}
                    <RoomIcon name="candle" />
                    <div className="kp-inset w-full p-5 space-y-2">
                      <div className="text-base font-black kp-hl">
                        {isShieldBlockedByRichestEvent && myShieldInv > 0
                          ? 'มีโล่แต่ยกไม่ได้ น่าสงสารจัง~'
                          : 'กับดักก็ไม่มี โล่ก็ไม่เหลือ~'}
                      </div>
                      <p className="text-xs kp-dim">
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
                      className="kp-cta w-full py-5 font-black text-xl flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      🙏 สาธุ!
                    </SafeActionButton>
                  </div>
                ) : (
                <>
                  {activeBrutalEvent && (
                    <div className="kp-inset px-3 py-2 text-center space-y-0.5">
                      <div className="text-[11px] font-black kp-hl">
                        ข้อนี้ข้าจับได้ {activeBrutalEvent.icon} {activeBrutalEvent.title}
                      </div>
                      <div className="text-[11px] font-bold kp-ink">
                        {activeBrutalEvent.ruleSummary}
                      </div>
                    </div>
                  )}

                  <div className="kp-inset p-3 text-center space-y-2">
                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-black">
                      <span className="kp-tag kp-bad px-3 py-1 whitespace-nowrap">
                        💣 กับดักเหลือ {remainingQuota} จาก {myQuota} ลูก
                      </span>
                      <span className="kp-tag kp-cool px-3 py-1 whitespace-nowrap">
                        🛡️ มีโล่ {myShieldInv} ใบ
                      </span>
                    </div>

                    {/* Shield Activation Control */}
                    <div className="kp-inset kp-cool flex items-center justify-between gap-2 px-3 py-2">
                      <div className="text-left">
                        <div className="text-xs font-black kp-hl">
                          🛡️ จะยกโล่กี่ใบ?
                        </div>
                        <div className="text-[10px] kp-dim">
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
                          className="kp-btn w-8 h-8 disabled:opacity-35 font-black"
                        >
                          -
                        </button>
                        <span className="w-7 text-center font-black text-lg kp-hl">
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
                          className="kp-btn w-8 h-8 disabled:opacity-35 font-black"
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
                          className="kp-inset p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm kp-ink truncate">
                              {targetTeam.icon} {getDisplayTeamLabel(targetTeam, targetTid)}
                            </div>
                            <div className="text-[11px] kp-dim">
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
                              className="kp-btn w-9 h-9 disabled:opacity-35 font-black text-lg"
                            >
                              -
                            </button>
                            <span className="w-7 text-center font-black text-xl kp-hl">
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
                              className="kp-btn w-9 h-9 disabled:opacity-35 font-black text-lg"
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
                    className="kp-cta w-full py-4 font-black text-lg flex items-center justify-center gap-2 disabled:opacity-60"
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
                        <div className="kp-inset px-3.5 py-2.5 text-xs kp-ink space-y-1">
                          <div className="font-black kp-hl">
                            ข้อนี้ข้าจับได้ {activeBrutalEvent.icon} {activeBrutalEvent.title}
                          </div>
                          <div className="font-bold kp-dim">
                            {activeBrutalEvent.ruleSummary}
                          </div>
                          {(round.chronoEventEffects || [])
                            .filter((ef) => ef.teamId === selectedTeamId)
                            .map((ef, idx) => (
                              <div key={idx} className={`font-black ${ef.type === 'ELF' ? 'kp-ok' : 'kp-no'}`}>
                                {ef.label}
                              </div>
                            ))}
                        </div>
                      )}
                      <div
                        className={`kp-inset px-4 py-3 text-center text-xs font-black ${
                          netTraps >= 1
                            ? 'kp-bad'
                            : 'kp-good'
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

                  <div className="kp-board p-5 text-center space-y-4 my-auto">
                    <div className="text-xs kp-hl">
                      เลื่อนไปที่คำตอบของเจ้า ตั้งแต่ {formatChronoValue(minY, round)} ถึง {formatChronoValue(maxY, round)}
                    </div>
                    <div className="text-4xl font-black kp-ink">
                      {formatChronoValue(clampedSliderYear, round)}
                    </div>

                    <input
                      type="range"
                      min={sliderMin}
                      max={sliderMax}
                      step={step}
                      value={clampedSliderYear}
                      onChange={(e) => setDraftSliderYear(Number(e.target.value))}
                      className={`kp-slider w-full appearance-none cursor-pointer ${
                        netTraps >= 3 ? 'h-5' : 'h-3'
                      }`}
                    />

                    <div className="flex items-center justify-between text-xs kp-dim">
                      <span>{formatChronoValue(sliderMin, round)}</span>
                      <span>{formatChronoValue(sliderMax, round)}</span>
                    </div>

                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.max(sliderMin, clampedSliderYear - step))
                        }
                        className="kp-btn px-6 py-2.5 font-black text-lg"
                      >
                        -{step}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.min(sliderMax, clampedSliderYear + step))
                        }
                        className="kp-btn px-6 py-2.5 font-black text-lg"
                      >
                        +{step}
                      </button>
                    </div>
                  </div>

                  <SafeActionButton
                    type="button"
                    loadingText="กำลังส่งให้ข้า..."
                    onClick={() => submitTeamAnswer(selectedTeamId, clampedSliderYear)}
                    className="kp-cta w-full py-4 font-black text-lg flex items-center justify-center gap-2"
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
              <div className="kp-board w-full p-6 text-center">
                <RoomIcon name="bell" className="mx-auto" />
                <div className="text-xs kp-hl">
                  BUZZER LOCKED • บันทึกความเร็วแล้ว
                </div>
                <div className="text-4xl font-black kp-ink my-2">
                  คิวอันดับที่ #{myBuzzerEntry.rank}
                </div>
                <div className="text-sm kp-ok font-bold">
                  เวลา: {(myBuzzerEntry.elapsedFromStartMs / 1000).toFixed(3)} วินาที
                  {myBuzzerEntry.rank > 1 &&
                    ` (+${(myBuzzerEntry.deltaMs / 1000).toFixed(3)}s จากอันดับ 1)`}
                </div>
              </div>
            ) : pendingBuzzer ? (
              <div className="kp-board w-full p-8 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-16 h-16 kp-hl animate-spin" />
                <div className="text-xl font-black kp-ink">
                  กำลังส่งสัญญาณกระดิ่ง...
                </div>
                {pendingBuzzer.attempts >= 2 && (
                  <div className="text-xs font-bold kp-hl">
                    🔄 กำลังลองส่งซ้ำอัตโนมัติ (ครั้งที่ {pendingBuzzer.attempts})...
                  </div>
                )}
              </div>
            ) : !isRoundActive ? (
              round.status === 'IDLE' ? (
                <div className="kp-board text-center p-6 w-full">
                  <RoomIcon name="hourglass" />
                  <div className="text-xl font-bold kp-hl">
                    👁️ กำลังดูโจทย์ — รอ Host กดเริ่มจับเวลา
                  </div>
                </div>
              ) : (
                <div className="kp-board text-center p-6 w-full">
                  <RoomIcon name="lock" />
                  <div className="text-xl font-bold kp-ink">กระดิ่งถูกล็อกแล้ว</div>
                </div>
              )
            ) : (
              <SafeActionButton
                type="button"
                loadingText="กำลังกด..."
                onClick={() => pressTeamBuzzer(selectedTeamId)}
                className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-900 border-8 border-amber-400 shadow-[0_0_70px_rgba(220,38,38,0.85),inset_0_8px_25px_rgba(255,255,255,0.4)] active:scale-90 transition-transform flex flex-col items-center justify-center gap-2"
              >
                <Bell className="w-20 h-20 kp-hl" />
                <span className="text-3xl font-black kp-ink">
                  กดกระดิ่ง!
                </span>
                <span className="text-xs kp-hl font-bold">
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
                <div className="kp-inset p-3">
                  <div className="flex items-center justify-between text-xs kp-hl font-bold mb-2">
                    <span>
                      กะที่ {tf.roundIndex}
                    </span>
                    <span className="kp-tag kp-bad px-2 py-0.5">
                      {isSorting
                        ? '🧩 พวกเจ้าคือแก๊งเรียง'
                        : isHolding
                        ? '🃏 พวกเจ้าคือแก๊งถือคำตอบ'
                        : '😈 พวกเจ้าคือแก๊งแกล้ง'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="kp-inset px-2.5 py-1.5">
                      <div className="kp-hl font-bold">🃏 ถือคำตอบ</div>
                      <div className="font-black kp-ink truncate">
                        {getDisplayTeamLabel(teams[holdingTeamId], holdingTeamId)}
                      </div>
                    </div>
                    <div className="kp-inset kp-good px-2.5 py-1.5">
                      <div className="kp-ok font-bold">🧩 เรียง</div>
                      <div className="font-black kp-ink truncate">
                        {getDisplayTeamLabel(teams[sortingTeamId], sortingTeamId)}
                      </div>
                    </div>
                    <div className="kp-inset kp-bad px-2.5 py-1.5">
                      <div className="kp-no font-bold">😈 แกล้ง</div>
                      <div className="font-black kp-ink leading-snug">
                        {TEAM_ORDER.filter((t) => t !== sortingTeamId && t !== holdingTeamId)
                          .map((t) => getDisplayTeamLabel(teams[t], t))
                          .join(', ')}
                      </div>
                    </div>
                  </div>
                  {tf.phase !== 'TOPIC_SELECT' && activeDataset && (
                    <div className="kp-inset mt-2 px-3 py-2 text-center space-y-1.5">
                      <div className="text-xs font-black kp-hl">{activeDataset.title}</div>
                      <div className="text-[11px] font-bold kp-ink">
                        {activeDataset.direction}
                      </div>
                      {activeDataset.imageUrl && (
                        <div className="flex items-center justify-center pt-0.5">
                          <button
                            type="button"
                            onClick={() => setShowGame3ImageModal(true)}
                            className="kp-btn px-3.5 py-1.5 font-black text-xs transition"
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
                    className="fixed inset-0 z-50 kp-shade flex flex-col items-center justify-center p-4 gap-3"
                  >
                    <div className="w-full max-w-lg flex items-center justify-between gap-2">
                      <span className="text-sm font-black kp-hl truncate">
                        🖼️ รูปโผ #1–#12
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowGame3ImageModal(false)}
                        className="kp-btn px-3.5 py-1.5 font-black text-xs"
                      >
                        ✕ ปิดรูป
                      </button>
                    </div>
                    <img
                      src={activeDataset.imageUrl}
                      alt={activeDataset.title}
                      className="max-h-[82dvh] max-w-full w-auto object-contain"
                    />
                  </div>
                )}

                {/* ROLE_ANNOUNCE: Pre-round role call before blind box selection */}
                {(tf.phase === 'ROLE_ANNOUNCE' || isToyFactoryRoleCall) && (
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                    <RoomIcon name={isSorting ? 'gear' : isHolding ? 'card' : 'horns'} />
                    <h3 className="kp-h text-2xl kp-hl">
                      {isSorting
                        ? 'รอบนี้พวกเจ้าเป็นแก๊งเรียง!'
                        : isHolding
                        ? 'รอบนี้พวกเจ้าเป็นแก๊งถือคำตอบ!'
                        : 'รอบนี้พวกเจ้าเป็นแก๊งแกล้ง!'}
                    </h3>
                    <p className="text-sm font-bold kp-ink max-w-xs leading-relaxed">
                      {isSorting
                        ? 'เดี๋ยวข้าให้เลือกของขวัญหนึ่งกล่อง แล้วไปเรียงของข้างในหน้าเวที'
                        : isHolding
                        ? 'ข้าให้ดูคำตอบแค่ 60 วิ จำให้ดี แก๊งเรียงต้องพึ่งพวกเจ้านะ~'
                        : 'พอแก๊งเรียงเริ่มเรียงเมื่อไหร่ ดับไฟแกล้งพวกมันเลย~'}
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
                          <div className="kp-inset px-4 py-2.5">
                            <div className="text-lg font-bold leading-snug kp-ink">
                              เลือกกล่องของขวัญ 1 ใบ
                            </div>
                            <div className="text-xs kp-dim">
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
                                className={`kp-crate min-h-[146px] flex flex-col items-center justify-end gap-2.5 px-2 pt-3.5 pb-3 transition-all disabled:cursor-not-allowed touch-manipulation ${
                                  used
                                    ? 'is-off opacity-45'
                                    : chosen
                                    ? 'is-on'
                                    : ''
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
                                    color: used ? 'var(--dim)' : 'var(--ink)',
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
                              className={`kp-cta mt-4 mb-1 w-full min-h-[54px] text-lg font-bold transition touch-manipulation ${
                                ready
                                  ? ''
                                  : 'is-off'
                              }`}
                            >
                              {ready ? `เปิดกล่อง ${chosenIdx + 1}` : 'เลือกกล่องของขวัญ 1 ใบ'}
                            </SafeActionButton>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                        <div className="pt-6">
                          <GiftBox n="?" bg="#9B4DCA" ribbon="#7CF0C8" size="120px" showBow={false} />
                        </div>
                        <h3 className="kp-h text-xl kp-ink">
                          รอ {getDisplayTeamLabel(teams[sortingTeamId], sortingTeamId)} เลือกกล่องอยู่...
                        </h3>
                        <p className="text-sm kp-dim">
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
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                    <RoomIcon name="gift" />
                    <div className="text-sm font-black kp-hl">
                      กล่องที่ {tf.categoryBoxIndex || 1} มีอะไรอยู่นะ?
                    </div>
                    <div className="text-lg font-black kp-ink">{activeDataset?.title}</div>
                    <div className="text-xs font-bold kp-ink">
                      {isHolding ? 'เตรียมจำให้ดี ข้าให้ดูแค่ 60 วิ' : 'แก๊งถือคำตอบกำลังจะได้ดูคำตอบแล้ว'}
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
                              <div className="kp-inset kp-good p-3 text-center font-black">
                                🔓 ข้าใจดี เปิดคำตอบให้ดูหมดเลย~
                              </div>
                            ) : showAssignedCards ? (
                              <div
                                className="kp-inset p-3 text-center font-black"
                              >
                                จำให้ทันล่ะ เหลือ {prepRemainingSec} วิ เลื่อนลงไปดูให้ครบทุกใบ
                              </div>
                            ) : null}

                            {showAssignedCards ? (
                              <div className="space-y-3 overflow-y-auto pr-1">
                                {!isHostUnlocked && activePeekSeconds > 0 && (
                                  <div className="kp-gauge w-full h-2.5 overflow-hidden">
                                    <div
                                      className="h-full transition-all duration-200"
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
                                      className={`kp-inset p-4 transition-all ${
                                        isWildcard
                                          ? 'kp-bad'
                                          : ''
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-black kp-hl">
                                          👤 {a.memberName}
                                        </span>
                                        {isWildcard && (
                                          <span className="kp-tag kp-bad px-2.5 py-0.5 text-[11px] font-black">
                                            🎭 ตัวป่วน
                                          </span>
                                        )}
                                      </div>
                                      {isWildcard && !isHostUnlocked ? (
                                        <div className="mt-2 flex items-center gap-2.5">
                                          <span
                                            className="text-2xl font-black kp-hl"
                                           
                                          >
                                            ?
                                          </span>
                                          <span className="text-lg font-black kp-hl tabular-nums">
                                            · {a.realValue || `? ${unitText}`}
                                          </span>
                                        </div>
                                      ) : (
                                        <>
                                          <div className="mt-1.5 text-lg font-black kp-ink">
                                            {a.label}
                                          </div>
                                          {isHostUnlocked && a.realValue && (
                                            <div className="kp-tag kp-good mt-1 inline-block px-3 py-1 text-sm font-black">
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
                              <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                                <RoomIcon name="card" />
                                <h3 className="kp-h text-xl kp-hl">
                                  {timerStage === 'PAUSED'
                                    ? 'ข้าหยุดเวลาไว้ก่อน ห้ามแอบดูนะ~'
                                    : 'คำตอบกำลังจะมาแล้ว...'}
                                </h3>
                                <p className="text-sm font-bold kp-ink leading-relaxed">
                                  {timerStage === 'PAUSED'
                                    ? `เหลืออีก ${prepRemainingSec} วิ เดี๋ยวข้าเปิดให้ดูต่อ`
                                    : `ข้าเริ่มจับเวลาเมื่อไหร่ มีเวลาจำแค่ ${prepRemainingSec} วิ ใบไหนเป็นตัวป่วน จะเห็นแค่ตัวเลข ชื่อต้องเดาเอาเอง`}
                                </p>
                              </div>
                              ) : (
                              <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                                <RoomIcon name="lock" />
                                <h3 className="kp-h text-xl kp-ink">
                                  หมดเวลาดูแล้ว~
                                </h3>
                                <p className="text-sm font-bold kp-hl leading-relaxed">
                                  จำได้แค่ไหน บอกแก๊งเรียงไปแค่นั้นแหละ พลาดเกิน 3 ช่อง ข้าสาปพวกเจ้าแน่
                                </p>
                              </div>
                              )
                            )}
                          </>
                        )}

                        {isSorting && (
                          <div className="kp-board kp-good flex-1 flex flex-col items-center justify-center p-5 text-center gap-3">
                            <RoomIcon name={isBlackoutRunning ? 'candle' : 'gear'} />
                            <h3 className="kp-h text-xl kp-ink">
                              {tf.phase === 'PREP_10S'
                                ? timerStage === 'RUNNING'
                                  ? `อีก ${prepRemainingSec} วิ ได้เรียงแน่ เตรียมตัว!`
                                  : 'แก๊งถือคำตอบเตรียมจำอยู่ รอก่อนนะ~'
                                : timerStage === 'NOT_STARTED'
                                ? 'ไปยืนรอหน้าเวทีได้เลย ข้ายังไม่จับเวลา~'
                                : timerStage === 'EXPIRED'
                                ? 'หมดเวลา! วางมือได้แล้ว~'
                                : isBlackoutRunning
                                ? 'ไฟดับ! มองไม่เห็นเวลาก็เรียงต่อไปสิ~'
                                : 'ถามแก๊งถือคำตอบ แล้วรีบไปเรียงหน้าเวที!'}
                            </h3>
                            <p className="text-xs kp-ok font-semibold">
                              ห้ามแอบดูมือถือแก๊งถือคำตอบนะ ข้าเห็นหมดแหละ~
                            </p>
                          </div>
                        )}

                        {isSpectator && (
                          <div className="flex flex-col gap-3">
                            {/* While sorting, the 12-item board needs the room: the button label says enough */}
                            {tf.phase === 'PREP_10S' && (
                              <div className="kp-inset p-4 text-center">
                                <div className="text-xs font-bold kp-dim">
                                  {timerStage === 'RUNNING'
                                    ? `แก๊งถือคำตอบกำลังจำอยู่ เหลือ ${prepRemainingSec} วิ`
                                    : 'แก๊งถือคำตอบเตรียมจำอยู่ รอก่อนนะ~'}
                                </div>
                              </div>
                            )}

                            <SafeActionButton
                              type="button"
                              disabled={!canClickBlackout}
                              loadingText="กำลังดับไฟ..."
                              onClick={() => triggerToyFactoryBlackout(selectedTeamId)}
                              className={`kp-cta kp-bad ${
                                tf.phase === 'ACTION' ? 'min-h-[56px] px-4 py-2' : 'min-h-[150px] p-6'
                              } flex flex-col items-center justify-center gap-2 font-black transition-all ${canClickBlackout ? '' : 'is-off cursor-not-allowed'}`}
                            >
                              {tf.phase !== 'ACTION' && <RoomIcon name="candle" />}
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
                                  รอแก๊งเรียงเริ่มเรียงก่อน ค่อยกด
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
                  const elfHelp = getToyFactoryElfHelp(teams, tf.pairings[tf.roundIndex - 1]);
                  const roundScore = getToyFactoryRoundScore(tf.revealSlots, elfHelp);
                  return (
                    <div className="flex-1 flex flex-col gap-3 overflow-y-auto">
                      <div
                        className={`kp-board flex flex-col items-center justify-center p-6 text-center gap-2 ${
                          isRevealed
                            ? OUTCOME_TONES[tfOutcome.outcome]
                            : ''
                        }`}
                      >
                        {isRevealed ? (
                          <div
                            className={`kp-stamp font-black ${OUTCOME_TONES[tfOutcome.outcome]}`}
                          >
                            {tfOutcome.badgeText}
                          </div>
                        ) : (
                          <RoomIcon name="gear" />
                        )}
                        <h3 className="kp-h text-xl kp-hl">
                          {isRevealed ? 'ข้าตรวจเสร็จแล้ว~' : 'ข้ากำลังตรวจทีละกล่อง...'}
                        </h3>
                        {isRevealed && isSpectator && (
                          <p className="text-sm font-bold kp-ink">
                            {mySaboteurSubmission
                              ? `พวกเจ้าเรียงในมือถือถูก ${mySaboteurSubmission.correctCount ?? 0} จาก 12 ช่อง`
                              : 'พวกเจ้าไม่ได้ส่งลำดับมาให้ข้า'}
                          </p>
                        )}
                        {isRevealed && isSorting && (
                          <p className="text-sm font-bold kp-ink">
                            {roundScore.isPerfect
                              ? 'ถูกหมดเลยรึ... ชิ ข้าแถมให้อีก 200 ฿!'
                              : `ผิด ${roundScore.wrongCount} ช่อง ข้าหักไป ${GAME3_BASE_REWARD - roundScore.sortingReward} ฿`}
                          </p>
                        )}
                        {isRevealed && isHolding && (
                          <p className="text-sm font-bold kp-ink">
                            {roundScore.holdingReward > 0
                              ? 'จำแม่นนี่ ข้าให้รางวัล~'
                              : roundScore.isHoldingCursed
                              ? '💀 ผิดเกิน 3 ช่อง โดนข้าสาป! ห้องสุดท้ายเริ่มด้วย 2 ❤️'
                              : roundScore.isCurseBlocked
                              ? '🧝 ผิดเกิน 3 ช่อง แต่เอลฟ์โต้รับคำสาปแทนให้!'
                              : 'รอดคำสาปไปได้นะรอบนี้~'}
                          </p>
                        )}
                        <p className="text-xs kp-dim">
                          ดูเฉลยบนจอใหญ่ได้เลย
                        </p>
                        {isRevealed && !isSpectator && (
                          <Game3PayoutTable wrongCount={roundScore.wrongCount} help={elfHelp} />
                        )}
                      </div>

                      {Boolean(tf.game3CardsUnlocked) && tf.assignments.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-black kp-ok text-center">
                            🔓 คำตอบของรอบนี้
                          </div>
                          {tf.assignments.map((a, idx) => (
                            <div
                              key={`${a.itemId}-${idx}`}
                              className="kp-inset kp-good p-3.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-black kp-hl">
                                  👤 {a.memberName}
                                </div>
                                <div className="text-sm font-black kp-ink truncate">
                                  {a.label}
                                </div>
                              </div>
                              <span className="kp-tag kp-good px-3 py-1 text-xs font-black shrink-0">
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

            const handleBuyWithDebounce = (itemId: LastManShopItemId, targetId?: TeamId) => {
              if (lmsShopBusy || isAnyActionPending) return;
              setLmsShopBusy(true);
              lmsBuyItem(selectedTeamId, itemId, targetId);
              setLmsPendingTargetItem(null);
              setTimeout(() => setLmsShopBusy(false), 350);
            };

            return (
              <div className="flex-1 flex flex-col gap-3">

                {/* KRAMPUS_TWIST */}
                {lms.phase === 'KRAMPUS_TWIST' && (
                  <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                    <RoomIcon name="horns" />
                    <h3 className="kp-h text-2xl kp-hl">
                      มาถึงห้องสุดท้ายจนได้สินะ~
                    </h3>
                    <p className="text-sm font-bold kp-ink leading-relaxed">
                      เอาชีวิตให้รอด 5 รอบก่อน แล้วค่อยไปแย่งบัลลังก์ของข้า เก็บเงินไว้ให้ดี 500 ฿ แลกบันไดได้ 1 ขั้น
                    </p>
                  </div>
                )}

                {/* PART1_TRIVIA (Standard 4-Choice Trivia A-D, 60s) */}
                {lms.phase === 'PART1_TRIVIA' && (
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="kp-h text-base kp-hl text-center">
                      {getRoom4Label(lms.part1Round)}
                    </div>

                    {round.status === 'IDLE' ? (
                      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                        <RoomIcon name="hourglass" />
                        <h3 className="kp-h text-lg kp-hl">
                          คิดไว้ก่อนเลย
                        </h3>
                        <p className="text-xs kp-dim font-semibold">
                          เดี๋ยวข้าเปิดตัวเลือกให้ เปิดปุ๊บ เวลาเดินปั๊บนะ~
                        </p>
                      </div>
                    ) : mySubmission ? (
                      <div className="kp-board kp-good flex-1 flex flex-col items-center justify-center p-6 text-center">
                        <RoomIcon name="tick" />
                        <div className="text-2xl font-black kp-ink">
                          ตอบข้อ {mySubmission.value} ไปแล้ว
                        </div>
                        <div className="text-sm font-bold kp-ok mt-1">
                          เปลี่ยนใจไม่ได้แล้วนะ รอดูบนจอใหญ่~
                        </div>
                      </div>
                    ) : pendingSubmission ? (
                      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                        <Loader2 className="w-12 h-12 kp-hl animate-spin" />
                        <div className="text-xl font-black kp-ink">
                          แป๊บนึงนะ กำลังส่งข้อ {String(pendingSubmission.payload?.value ?? '...')} ให้ข้า...
                        </div>
                      </div>
                    ) : isG4TimerExpired ? (
                      <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                        <RoomIcon name="lock" />
                        <div className="text-lg font-black kp-no">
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
                            const isRemoved =
                              round.elfHint?.teamId === selectedTeamId && round.elfHint.removedKey === c.key;
                            return (
                              <button
                                key={c.key}
                                type="button"
                                disabled={isRemoved || isG4TimerExpired || isAnyActionPending}
                                onClick={() => setG4TriviaDraft(c.key)}
                                className={`kp-choice min-h-[56px] p-4 text-left flex items-center gap-3.5 transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                                  isRemoved
                                    ? 'is-faded line-through'
                                    : isSelected
                                    ? 'is-on'
                                    : g4TriviaDraft
                                    ? 'is-faded'
                                    : ''
                                }`}
                              >
                                <span
                                  className="kp-key w-11 h-11 font-black text-xl flex items-center justify-center shrink-0"
                                >
                                  {c.key}
                                </span>
                                <span className="font-black text-base leading-snug flex-1">
                                  {c.label}
                                </span>
                                {isSelected && (
                                  <span className="kp-tag kp-bad px-2 py-0.5 text-[10px] font-black shrink-0">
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
                          className="kp-cta w-full min-h-[54px] py-3.5 font-black text-lg"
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
                      className={`kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2.5 ${myState.inKillingFloor ? 'kp-bad' : OUTCOME_TONES[lmsOutcome.outcome]}`}
                    >
                      <div
                        className={`kp-stamp font-black ${OUTCOME_TONES[lmsOutcome.outcome]}`}
                      >
                        {lmsOutcome.badgeText}
                      </div>
                      <RoomIcon name={myState.inKillingFloor ? 'skull' : 'candle'} />
                      <h3 className="kp-h text-xl kp-ink">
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
                      <div className="kp-board kp-bad p-5 text-center space-y-3">
                        <div className="text-3xl">😈</div>
                        <h3 className="kp-h text-lg kp-hl">
                          คุณตอบผิดแก๊งเดียว! เลือก 1 แก๊งที่รอดมาตกนรกด้วยกัน!
                        </h3>
                        <div className="grid grid-cols-1 gap-2">
                          {active
                            .filter((tid) => !(lms.teamStates?.[tid]?.isGhost) && !(lms.teamStates?.[tid]?.inKillingFloor))
                            .map((tid) => (
                              <SafeActionButton
                                key={tid}
                                type="button"
                                disabled={isAnyActionPending}
                                loadingText="กำลังลากแก๊ง..."
                                onClick={() => lmsMiseryPull(selectedTeamId, tid)}
                                className="kp-btn py-3 px-4 font-black text-sm flex items-center justify-center gap-1.5"
                              >
                                🪝 ลาก {teams[tid].icon} {teams[tid].name} ลงลานประหาร!
                              </SafeActionButton>
                            ))}
                        </div>
                      </div>
                    ) : (
                      <div className="kp-board kp-bad p-6 text-center">
                        <div className="text-3xl mb-2">😱</div>
                        <h3 className="kp-h text-lg kp-ink">
                          {teams[lms.miseryPullTeamId || 'team1']?.name} กำลังเลือกลากเพื่อนตกนรก 1 แก๊ง!
                        </h3>
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_BLACK_MARKET */}
                {lms.phase === 'PART1_BLACK_MARKET' && (
                  <div className="flex-1 flex flex-col gap-2.5">
                    {myState.isGhost ? (
                      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center">
                        <RoomIcon name="candle" />
                        <h3 className="kp-h text-lg kp-hl">
                          สถานะวิญญาณ: เงินถูกแช่แข็ง!
                        </h3>
                        <p className="text-xs kp-dim mt-1">
                          ไม่สามารถซื้อหรือใช้ไอเทมในตลาดมืดได้ รอสิงร่างช่วงที่ 2!
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="kp-inset px-3 py-2 text-center text-xs font-black kp-hl">
                          🛒 ตลาดมืดเปิดแล้ว! ซื้อปุ๊บ ออกฤทธิ์ปั๊บ! (เงินคงเหลือ: {team.coins.toLocaleString()} ฿)
                        </div>

                        {lmsPendingTargetItem && (
                          <div className="kp-inset p-3 space-y-2">
                            <div className="flex items-center justify-between text-xs font-black kp-hl">
                              <span>🎯 เลือกแก๊งเป้าหมาย:</span>
                              <button
                                type="button"
                                onClick={() => setLmsPendingTargetItem(null)}
                                className="kp-btn px-2 py-0.5"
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
                                    className="kp-btn py-2 px-3 font-black text-xs text-left flex items-center gap-1.5"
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
                                className={`kp-choice w-full min-h-[60px] p-3 text-left transition-all ${
                                  disabled
                                    ? 'is-off opacity-55 cursor-not-allowed'
                                    : ''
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
                                    <span className="kp-tag kp-bad px-2 py-0.5 text-xs font-black">
                                      {item.price} ฿
                                    </span>
                                    <span className="kp-tag px-2 py-0.5 text-[10px] font-black">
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
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-7 text-center gap-3.5">
                    <RoomIcon name="clapper" />
                    <h3 className="kp-h text-xl kp-hl">
                      รอบนี้เล่นอะไรดีน้า~
                    </h3>
                    <p className="text-sm kp-dim">
                      เงยหน้าดูจอใหญ่เลย
                    </p>
                  </div>
                )}

                {/* MINIGAME_RULES */}
                {lms.phase === 'MINIGAME_RULES' && (
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                    <RoomIcon name="book" />
                    <h3 className="kp-h text-xl kp-hl">
                      ฟังกติกาก่อน ดูจอใหญ่~
                    </h3>
                    <p className="text-sm kp-dim">
                      แก๊งที่ไม่ได้ลงลานก็มีอะไรให้ทำนะ
                    </p>
                  </div>
                )}

                {/* PART1_MINIGAME */}
                {lms.phase === 'PART1_MINIGAME' && (
                  <div className="flex-1 flex flex-col justify-center gap-3">
                    {/* Death Dice (Killing Floor vs Safe/Ghost Spectator Spell Vote) */}
                    {lms.activeMinigame === 'DEATH_DICE' && (!myState.inKillingFloor || myState.isGhost) && (
                      <div className="kp-board p-5 text-center space-y-3">
                        <h3 className="kp-h text-lg kp-hl">
                          🔮 จะเข้าข้างใครดี?
                        </h3>
                        <p className="text-xs kp-dim">
                          ฝั่งไหนเสียงมากกว่า แต้มของข้าก็เปลี่ยนตามนั้น
                        </p>
                        {lms.deathDiceSpectatorVotes?.[selectedTeamId] ? (
                          <div className="kp-inset kp-good p-4 text-center space-y-1">
                            <div className="text-base font-black kp-ok">
                              เลือกไปแล้ว{' '}
                              {lms.deathDiceSpectatorVotes?.[selectedTeamId] === 1
                                ? '🔥 เข้าข้างครามปุส'
                                : '❄️ ช่วยเพื่อน'}
                            </div>
                            <div className="text-xs font-bold kp-ok">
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
                                className={`kp-choice min-h-[56px] py-3.5 px-4 font-black text-base flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                                  deathDiceVoteDraft === 1
                                    ? 'kp-bad is-on'
                                    : deathDiceVoteDraft === -1
                                    ? 'kp-bad is-faded'
                                    : 'kp-bad'
                                }`}
                              >
                                <span>🔥 เข้าข้างครามปุส เพิ่ม 1 แต้ม</span>
                                {deathDiceVoteDraft === 1 && (
                                  <span className="kp-tag px-2 py-0.5 text-[10px] font-black">
                                    เลือกอยู่
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired || Boolean(lms.krampusRolled)}
                                onClick={() => setDeathDiceVoteDraft(-1)}
                                className={`kp-choice min-h-[56px] py-3.5 px-4 font-black text-base flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                                  deathDiceVoteDraft === -1
                                    ? 'kp-cool is-on'
                                    : deathDiceVoteDraft === 1
                                    ? 'kp-cool is-faded'
                                    : 'kp-cool'
                                }`}
                              >
                                <span>❄️ ช่วยเพื่อน ลดครามปุส 1 แต้ม</span>
                                {deathDiceVoteDraft === -1 && (
                                  <span className="kp-tag px-2 py-0.5 text-[10px] font-black">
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
                              className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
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
                      <div className="kp-board p-5 text-center space-y-4">
                        <h3 className="kp-h text-lg kp-hl">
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
                            className="kp-cta w-full min-h-[56px] py-4 font-black text-xl flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            🎲 ทอยเลย!
                          </SafeActionButton>
                        ) : (
                          <div className="kp-inset px-4 py-3 text-sm font-bold kp-ink space-y-1 kp-after-roll">
                            <div className="text-base font-black kp-hl">
                              🎲 พวกเจ้าทอยได้ {lms.teamDiceRolls?.[selectedTeamId]} แต้ม อย่าเพิ่งบอกใครล่ะ~
                            </div>
                            <div className="text-xs kp-dim">
                              รอแก๊งอื่นก่อน เดี๋ยวเปิดพร้อมกันบนจอใหญ่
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
                        <div className="kp-board p-4 text-center space-y-3">
                          <div className="space-y-0.5">
                            <h3 className="kp-h text-base kp-hl">
                              ☠️ แอบวางยาแก้วไหนดี?
                            </h3>
                            <div className="text-xs font-bold kp-dim">
                              วางได้แก้วเดียว จะไปซ้ำกับใครไหม ข้าไม่บอกหรอก~
                            </div>
                          </div>

                          <div className="kp-inset grid grid-cols-2 gap-3 p-3">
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
                                  className={`kp-cup relative flex flex-col items-center justify-center p-1.5 min-h-[120px] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed ${
                                    picked
                                      ? 'is-on kp-good'
                                      : 'opacity-85'
                                  }`}
                                >
                                  {picked && (
                                    <span className="absolute top-1.5 right-2 text-lg">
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
                            <div className="kp-inset kp-good p-3.5 space-y-1">
                              <div className="text-base font-black kp-ok">
                                วางยาแก้ว {confirmedList.join(' กับ ')} แล้ว อย่าหลุดปากล่ะ~
                              </div>
                              <div className="text-xs font-bold kp-ink">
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
                                className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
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
                        <div className="kp-board p-4 text-center space-y-3">
                          <h3 className="kp-h text-base kp-ink">
                            {pickedChalice
                              ? `🍷 ดื่มแก้ว ${pickedChalice} ไปแล้ว`
                              : '🍷 แก้วไหนดีน้า ดื่มให้ดีล่ะ~'}
                          </h3>

                          <div className="kp-inset grid grid-cols-2 gap-3 p-3">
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
                                  className={`kp-cup relative flex flex-col items-center justify-center p-1.5 min-h-[120px] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed ${
                                    isDrunk
                                      ? 'kp-good'
                                      : isSelected
                                      ? 'is-on'
                                      : isDimmed
                                      ? 'is-faded opacity-45'
                                      : ''
                                  }`}
                                >
                                  {isDrunk && (
                                    <span className="kp-tag kp-good absolute top-1.5 right-1.5 z-10 px-2 py-0.5 text-[11px] font-black">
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
                            <div className="kp-inset kp-good p-3.5 space-y-1">
                              <div className="text-base font-black kp-ok">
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
                                className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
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
                        <div className="kp-board p-4 space-y-3">
                          <div className="text-center space-y-0.5">
                            <h3 className="kp-h text-base kp-hl">
                              🪜 จะเริ่มจากเส้นไหนดี?
                            </h3>
                            <p className="text-[11px] font-bold kp-dim">
                              เปลี่ยนใจได้จนกว่าจะเหลือ 15 วินาทีนะ
                            </p>
                          </div>

                          {isAmidakujiLaneLocked && (
                            <div className="kp-inset kp-bad px-3 py-2 text-center text-xs font-black kp-no">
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
                                  className={`kp-choice w-full min-h-[46px] px-3 py-1.5 flex items-center gap-3 transition-all cursor-pointer disabled:cursor-not-allowed ${
                                    isSelected
                                      ? 'is-on'
                                      : 'opacity-85'
                                  }`}
                                >
                                  <span
                                    className={`kp-key w-11 h-10 font-black text-base flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? ''
                                        : 'kp-hl'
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
                                        <span className="text-xs font-black kp-hl truncate">
                                          เริ่มเส้นนี้
                                        </span>
                                      </>
                                    ) : (
                                      <div className="kp-rope w-full h-1" />
                                    )}
                                  </div>

                                  <span className="text-sm font-black kp-hl shrink-0">
                                    ➔
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {isAmidakujiLaneLocked ? (
                            <div className="kp-inset kp-good p-3.5 text-center space-y-1">
                              <div className="text-base font-black kp-ok">
                                {pickedLane
                                  ? `เริ่มจากเส้น ${pickedLane} เปลี่ยนไม่ได้แล้ว~`
                                  : 'ไม่ยอมเลือกเอง ข้าเลือกให้นะ~'}
                              </div>
                              <div className="text-xs kp-ink">
                                รอดูบนจอใหญ่ว่าจะไปโผล่ตรงไหน
                              </div>
                            </div>
                          ) : (
                            <div className="pt-1 space-y-1.5">
                              {pickedLane && (
                                <div className="text-center text-xs font-black kp-ok">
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
                                className="kp-cta w-full min-h-[54px] py-3.5 font-black text-base"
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
                        <div className="kp-board p-3.5 space-y-3">
                          <div className="text-center space-y-0.5">
                            <h3 className="kp-h text-base kp-hl">
                              ⚡ วางสะพานตรงไหนดี?
                            </h3>
                            <p className="text-[11px] font-bold kp-dim">
                              แตะ + ได้อันเดียว จะช่วยหรือแกล้งก็แล้วแต่
                            </p>
                          </div>

                          {/* Direct-Manipulation Horizontal Mini-Ladder */}
                          <div className="kp-inset grid grid-cols-[44px_1fr_64px] gap-1.5 items-stretch h-[320px] p-2">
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
                                      className={`kp-tag px-1.5 py-0.5 text-[11px] font-black ${
                                        isAffected
                                          ? 'kp-ink'
                                          : 'kp-hl'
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
                                      stroke={isHighlighted ? '#8d0f17' : '#6b4f2c'}
                                      strokeWidth={isHighlighted ? '2.2' : '1.2'}
                                      strokeOpacity={isHighlighted ? '1' : '0.8'}
                                    />
                                  );
                                })}

                                {/* Mystery Mobile Board: Krampus pre-built bridges are intentionally HIDDEN on /play! */}

                                {/* Live Preview / Locked Bridge */}
                                {activeRung && (() => {
                                  const x = ((activeRung.row + 0.5) / AMIDAKUJI_ROWS) * 100;
                                  return (
                                    <g>
                                      <line
                                        x1={x}
                                        y1={trackPct[activeRung.gap]}
                                        x2={x}
                                        y2={trackPct[activeRung.gap + 1]}
                                        stroke="#8d0f17"
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                      />
                                      <circle cx={x} cy={trackPct[activeRung.gap]} r="2.6" fill="#221714" />
                                      <circle cx={x} cy={trackPct[activeRung.gap + 1]} r="2.6" fill="#221714" />
                                    </g>
                                  );
                                })()}
                              </svg>

                              {/* Zone Headers (ซ้าย / กลาง / ขวา) */}
                              <div className="pointer-events-none absolute inset-x-0 -top-1 flex justify-around text-[10px] font-black kp-dim">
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
                                        className={`absolute -translate-x-1/2 -translate-y-1/2 kp-rung w-11 h-11 flex items-center justify-center font-black text-base cursor-pointer ${
                                          isPicked ? 'is-on' : ''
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
                                  className={`absolute inset-x-0 kp-tag -translate-y-1/2 px-1 py-0.5 text-[11px] font-black text-center whitespace-nowrap ${
                                    out === 'EXECUTE'
                                      ? 'kp-bad'
                                      : out === 'JACKPOT_300'
                                      ? 'kp-hl'
                                      : 'kp-good'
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
                            <div className="kp-inset kp-good p-3 text-center space-y-0.5">
                              <div className="text-sm font-black kp-ok">
                                ⚡ เชื่อมเส้น {lockedRung.gap + 1} กับ {lockedRung.gap + 2} แล้ว~
                              </div>
                              <div className="text-xs kp-ink">
                                รอดูบนจอใหญ่ว่าใครจะโดน
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="text-center text-xs font-black kp-hl">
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
                                  className="kp-cta w-full min-h-[54px] py-3 font-black text-base"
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
                      <div className="kp-board p-6 text-center space-y-3">
                        <RoomIcon name="wheel" />
                        <h3 className="kp-h text-xl kp-hl">
                          เสียงเท่ากันเหรอ?
                        </h3>
                        <p className="text-sm font-bold kp-ink">
                          งั้นข้าหมุนวงล้อตัดสินเอง ดูจอใหญ่~
                        </p>
                      </div>
                    )}

                    {lms.activeMinigame === 'DARE_VOTE' && !lms.dareTieBreakerActive && !myState.inKillingFloor && (() => {
                      const lockedVote = lms.dareVotes?.[selectedTeamId];
                      return (
                      <div className="kp-board kp-bad p-5 text-center space-y-3">
                        <h3 className="kp-h text-lg kp-ink">
                          ⚖️ จะเอายังไงกับเพื่อนดี~
                        </h3>
                        {lockedVote ? (
                          <div className="kp-inset kp-good p-4 text-center space-y-1">
                            <div className="text-base font-black kp-ok">
                              โหวตไปแล้ว{' '}
                              {lockedVote === 'SPARE' ? '💚 ไว้ชีวิต' : '💀 ประหาร'}
                            </div>
                            <div className="text-xs font-bold kp-ok">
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
                                className={`kp-choice py-4 px-2 font-black text-sm transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                                  dareVoteDraft === 'SPARE'
                                    ? 'kp-good is-on'
                                    : dareVoteDraft === 'EXECUTE'
                                    ? 'kp-good is-faded'
                                    : 'kp-good'
                                }`}
                              >
                                💚 ไว้ชีวิต
                              </button>
                              <button
                                type="button"
                                disabled={isAnyActionPending || isG4TimerExpired}
                                onClick={() => setDareVoteDraft('EXECUTE')}
                                className={`kp-choice py-4 px-2 font-black text-sm transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                                  dareVoteDraft === 'EXECUTE'
                                    ? 'kp-bad is-on'
                                    : dareVoteDraft === 'SPARE'
                                    ? 'kp-bad is-faded'
                                    : 'kp-bad'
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
                              className="kp-cta w-full min-h-[52px] py-3 font-black text-base"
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
                        <div className="kp-board p-5 text-center space-y-3">
                          <h3 className="kp-h text-lg kp-hl">
                            🤝 จะแบ่ง หรือจะแย่ง?
                          </h3>
                          {lockedChoice ? (
                            <div className="kp-inset kp-good p-4 text-center space-y-1">
                              <div className="text-lg font-black kp-ok">
                                เลือก{lockedChoice === 'SPLIT' ? 'แบ่ง 🤝' : 'แย่ง 🗡️'} ไปแล้ว
                              </div>
                              <div className="text-xs font-bold kp-ok">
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
                                  className={`kp-choice py-4 font-black text-base flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                    activeChoice === 'SPLIT'
                                      ? 'kp-good is-on'
                                      : 'kp-good'
                                  }`}
                                >
                                  🤝 แบ่งกันดี ๆ
                                </button>
                                <button
                                  type="button"
                                  disabled={isG4TimerExpired || isAnyActionPending}
                                  onClick={() => setSplitStealDraft('STEAL')}
                                  className={`kp-choice py-4 font-black text-base flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                    activeChoice === 'STEAL'
                                      ? 'kp-bad is-on'
                                      : 'kp-bad'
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
                                className="kp-cta w-full min-h-[52px] py-3 font-black text-base"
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
                        <div className="kp-board p-5 text-center space-y-3">
                          <h3 className="kp-h text-lg kp-hl">
                            🔮 เพื่อนจะแบ่งหรือจะแย่ง?
                          </h3>
                          {lockedPred ? (
                            <div className="kp-inset kp-good p-4 text-center space-y-1">
                              <div className="text-base font-black kp-ok">
                                ทายไปแล้ว~
                              </div>
                              <div className="text-xs font-bold kp-ok">
                                รอดูบนจอใหญ่~
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 gap-2.5">
                                {(
                                  [
                                    { id: 'ALL_SPLIT', label: '🤝 แบ่งกันทุกแก๊ง' },
                                    { id: 'MIXED', label: '🗡️ มีคนแย่งอยู่แก๊งเดียว' },
                                    { id: 'ALL_STEAL', label: '💥 แย่งกัน 2 แก๊งขึ้นไป' },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={isG4TimerExpired || isAnyActionPending}
                                    onClick={() => setSplitStealPredictDraft(opt.id)}
                                    className={`kp-choice min-h-[50px] py-3 px-4 font-black text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                      activePred === opt.id
                                        ? 'is-on'
                                        : ''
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
                                className="kp-cta w-full min-h-[50px] py-3 font-black text-base"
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
                      <div className="kp-board p-6 text-center text-sm font-bold kp-dim">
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
                      <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                        <div className="text-xs font-black kp-hl">
                          ไปโผล่ตรงไหนน้า~
                        </div>
                        {traced ? (
                          <>
                            <RoomIcon
                              name={
                                traced.outcome === 'EXECUTE'
                                  ? 'skull'
                                  : traced.outcome === 'JACKPOT_300'
                                  ? 'crown'
                                  : 'candle'
                              }
                            />
                            <div className="text-lg font-black kp-ink">
                              เริ่มเส้น {traced.startLane} ไปโผล่เส้น {traced.endLane}
                            </div>
                            <div
                              className={`kp-inset px-4 py-2 text-lg font-black ${
                                traced.outcome === 'EXECUTE'
                                  ? 'kp-bad'
                                  : traced.outcome === 'JACKPOT_300'
                                  ? 'kp-hl'
                                  : 'kp-good'
                              }`}
                            >
                              {lms.elfBlockedTeamId === selectedTeamId
                                ? ELF_BLOCKED_HEART_TEXT
                                : traced.outcome === 'EXECUTE'
                                ? '💀 เจอกะโหลก เสียหัวใจ 1 ดวง'
                                : traced.outcome === 'JACKPOT_300'
                                ? '👑 เจอมงกุฎ ได้ 300 ฿'
                                : '🕯️ เจอเทียน ได้ 150 ฿'}
                            </div>
                          </>
                        ) : (
                          <>
                            <RoomIcon name="candle" />
                            <div className="text-lg font-black kp-ink">
                              รอบนี้ไม่ได้ลงลาน
                            </div>
                            <div className="kp-inset px-4 py-1.5 text-sm font-black kp-dim">
                              รอดตัวไปนะ~
                            </div>
                          </>
                        )}
                      </div>
                    );
                  }
                  return (
                  <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
                    <RoomIcon name="scales" />
                    <h3 className="kp-h text-xl kp-hl">
                      {lms.phase === 'PART1_GREED_TAX'
                        ? 'ไหนดูซิ ใครตุนเงินไว้บ้าง~'
                        : lms.elfBlockedTeamId === selectedTeamId &&
                          lms.activeMinigame !== 'AMIDAKUJI'
                        ? ELF_BLOCKED_HEART_TEXT
                        : 'ใครรอด ใครเจ็บ ดูบนจอใหญ่~'}
                    </h3>
                    {lms.phase === 'PART1_GREED_TAX' && (() => {
                      const myTax = lms.greedTaxReport?.find((r) => r.teamId === selectedTeamId);
                      return (
                        <div
                          className={`kp-inset px-4 py-2 text-base font-black ${myTax ? 'kp-bad' : 'kp-good'}`}
                        >
                          {myTax
                            ? `ข้าเก็บไป ${myTax.lost.toLocaleString()} ฿${myTax.elfHelped ? ' เอลฟ์ออมสินช่วยลดให้ครึ่งนึงแล้ว' : ''}`
                            : 'เงินไม่เกิน รอดตัวไปนะ~'}
                        </div>
                      );
                    })()}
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
                    className="flex-1 flex flex-col justify-between gap-3 -mx-4 -mt-3 px-4 pt-3 pb-24 min-h-[calc(100vh-76px)]"
                  >

                    {/* ZONE 1 — Single Slim Telemetry Ribbon (~48px, Frosted, Zero Double Borders) */}
                    <div
                      className={`kp-inset relative z-10 min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 ${
                        isGhostRole
                          ? 'kp-cool'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                        <span
                          className="text-xs font-black whitespace-nowrap kp-hl"
                        >
                          {isGhostRole
                            ? '👻 วิญญาณ ขึ้นได้ถึง 3 ขั้น'
                            : '🕯️ ยังรอด ขึ้นได้ถึง 2 ขั้น'}
                        </span>
                        <span className="text-[11px] font-bold kp-dim tabular-nums whitespace-nowrap">
                          อยู่ขั้น {myState.step}
                        </span>
                        <span
                          className={`text-[11px] font-black tabular-nums whitespace-nowrap ${
                            isKrampusClose ? 'kp-no' : 'kp-dim'
                          }`}
                        >
                          · 😈 ข้าตามอยู่ {krampusGap} ขั้น
                        </span>
                      </div>

                      <div className="shrink-0">
                        <CountdownTimer skin="room" />
                      </div>
                    </div>

                    {/* ZONE 2 & 3 — Part 2 Pre-Run Rules (`PART2_INTRO`), Staircase Preview (`PART2_STAIRCASE_PREVIEW`), OR Active Question Tiles */}
                    {lms.phase === 'PART2_INTRO' || lms.phase === 'PART2_CLUE' ? (
                      <div className="relative z-10 flex-1 flex flex-col justify-center gap-3 py-3">
                        <div className="kp-board p-5 space-y-3.5 text-center">
                          <div className="text-xs font-black kp-hl">
                            {STAIRS_LABEL}
                          </div>
                          <h3 className="font-manor-display text-2xl font-black kp-ink">
                            🏁 พวกเจ้าเริ่มที่ขั้น {lms.startingStepBreakdown?.[selectedTeamId]?.bonusSteps ?? myState.step}
                          </h3>
                          <div className="kp-inset p-3.5 text-left space-y-2 text-xs font-bold kp-ink">
                            <div><span className="kp-hl font-black">1.</span> เงินทุก 500 ฿ แลกได้ 1 ขั้น ไม่เกิน 5 ขั้น วิญญาณเริ่มที่พื้น</div>
                            <div><span className="kp-hl font-black">2.</span> ข้อไหนจริง แตะเลือก แก๊งที่รอดได้ตอบ 2 ข้อ วิญญาณได้ 3 ข้อ</div>
                            <div><span className="kp-hl font-black">3.</span> ตัดสินถูกข้อละ 1 ขั้น ไม่กดตอบ ถอย 1 ขั้น</div>
                            <div><span className="kp-hl font-black">4.</span> ข้าไล่ขึ้นไปทุกข้อ ข้อละ 1.5 ถึง 2 ขั้น โดนข้าไล่ทัน กลายเป็นวิญญาณ</div>
                            <div><span className="kp-hl font-black">5.</span> วิญญาณปีนทันแก๊งที่รอด ได้สิงร่างกลับมามีชีวิต</div>
                            <div><span className="kp-hl font-black">6.</span> ถึงขั้น 25 ก่อนใคร ชนะ!</div>
                          </div>
                          <div className="kp-tag inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-black">
                            เตรียมขาไว้ให้ดีล่ะ~
                          </div>
                        </div>
                      </div>
                    ) : lms.phase === 'PART2_STAIRCASE_PREVIEW' ? (
                      <div className="relative z-10 flex-1 flex flex-col justify-center gap-3 py-4">
                        <div className="kp-board p-6 space-y-4 text-center">
                          <RoomIcon name="steps" />
                          <div className="text-xs font-black kp-hl">
                            {STAIRS_LABEL}
                          </div>
                          <h3 className="font-manor-display text-xl font-black kp-ink leading-snug">
                            👀 ดูบนจอใหญ่สิ ยืนตรงไหนกัน~
                          </h3>
                          <div className="kp-tag inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-black">
                            🏁 {myState.isGhost ? '👻 วิญญาณ เริ่มที่พื้นนะ' : `เริ่มวิ่งจากขั้น ${myState.step}`}
                          </div>
                        </div>
                      </div>
                    ) : (
                    <>
                    {/* ZONE 2 — Clean Unboxed Question, Clue & Short Instruction Micro-Line */}
                    {lms.phase !== 'CHAMPION' && (
                      <div className="relative z-10 px-1 pt-1 space-y-1.5">
                        <h2 className="kp-h text-lg kp-ink leading-snug">
                          {p2Q.questionText}
                        </h2>
                        {cleanClue && (
                          <p
                            className="text-xs font-semibold leading-relaxed kp-hl"
                          >
                            💡 ข้าใบ้ให้: {cleanClue}
                          </p>
                        )}
                        <p className="text-[11px] font-bold kp-dim">
                          {isGhostRole
                            ? '👻 ข้อไหนจริง แตะเลย วิญญาณได้ตอบ 3 ข้อ ถูกข้อละ 1 ขั้น'
                            : 'ข้อไหนจริง แตะเลย ถ้าข้าโกหกหมด ก็ไม่ต้องเลือก ถูกข้อละ 1 ขั้น'}
                        </p>
                        <div
                          className={`h-px w-full  ${
                            isGhostRole
                              ? ''
                              : ''
                          }`}
                        />
                      </div>
                    )}

                    {/* ZONE 3 — Large Tactile Toggle Choice Tiles OR Champion / Locked Receipt */}
                    {lms.phase === 'CHAMPION' ? (
                      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-10 text-center space-y-3">
                        <RoomIcon name="crown" className="kp-hl" />
                        <h3 className="kp-h text-2xl kp-hl">
                          บัลลังก์เป็นของ {teams[lms.winnerTeamId || 'team1']?.icon}{' '}
                          {teams[lms.winnerTeamId || 'team1']?.name}!
                        </h3>
                      </div>
                    ) : pendingSubmission && lms.phase === 'PART2_QUESTION' ? (
                      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-10 text-center gap-2">
                        <Loader2 className="w-10 h-10 kp-hl animate-spin" />
                        <div className="text-lg font-black kp-ink">⏳ กำลังส่งให้ข้า...</div>
                      </div>
                    ) : (
                      <div className="relative z-10 flex-1 flex flex-col justify-start gap-3 pt-1">
                        {confirmedSub && lms.phase === 'PART2_QUESTION' && (
                          <div className="kp-inset kp-good px-3.5 py-2.5 flex items-center gap-2.5">
                            <CheckCircle2 className="w-5 h-5 kp-ok shrink-0" />
                            <div className="text-xs font-black kp-ok leading-snug">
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
                              className={`kp-choice kp-step w-full min-h-[68px] px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-all duration-150 disabled:cursor-not-allowed ${
                                isSelected
                                  ? isGhostRole
                                    ? 'kp-cool is-on'
                                    : 'is-on'
                                  : ''
                              } ${confirmedSub ? 'opacity-90' : ''}`}
                            >
                              {/* Left: Embossed Number Medallion */}
                              <span
                                className={`kp-key w-9 h-9 font-black text-sm flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? isGhostRole
                                      ? 'kp-cool'
                                      : ''
                                    : 'kp-dim'
                                }`}
                              >
                                {toPart2Letter(st.index + 1)}
                              </span>

                              {/* Center: Crisp Bold Option Text */}
                              <span
                                className={`flex-1 text-base font-semibold leading-snug ${
                                  isSelected ? 'kp-ink' : 'kp-dim'
                                }`}
                              >
                                {st.text}
                              </span>

                              {/* Right: Unmistakable State Chip */}
                              <span
                                className={`kp-tag shrink-0 px-3 py-1.5 text-xs font-black whitespace-nowrap flex items-center gap-1 ${
                                  isSelected
                                    ? isGhostRole
                                      ? 'kp-cool'
                                      : 'kp-good'
                                    : 'kp-dim'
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
                      <div className="kp-foot fixed inset-x-0 bottom-0 z-30 px-4 pt-2.5 pb-3.5">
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
                            className={`kp-cta w-full min-h-[52px] py-3 font-black text-base transition-all duration-150 ${
                              isG4TimerExpired
                                ? 'kp-bad'
                                : !unlocked
                                ? 'is-off'
                                : isGhostRole
                                ? 'kp-cool'
                                : ''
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
                <div className="kp-board kp-bad flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <RoomIcon name="lock" />
                  <h3 className="kp-h text-xl kp-ink">ปิดรับข้อมูลลับแล้ว!</h3>
                </div>
              ) : round.modeDSubType === 'QUIXORT_BET' &&
                round.activeTeamId === selectedTeamId ? (
                <div className="kp-board flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <Swords className="w-14 h-14 kp-hl mb-3" />
                  <h3 className="kp-h text-2xl kp-ink">
                    แก๊งของคุณกำลังลงสนามจัดเรียง!
                  </h3>
                  <p className="text-sm kp-hl mt-2">
                    ทำภารกิจหน้าเวทีให้สำเร็จภายในเวลาที่กำหนด ส่วนอีก 3 แก๊งกำลังวางเดิมพันข้างคุณ!
                  </p>
                </div>
              ) : round.modeDSubType === 'UNIQUE_NUMBER_1_10' ? (
                <>
                  <div className="kp-inset text-center text-xs font-bold kp-hl py-2 px-3">
                    เลือกตัวเลขลับ 1 ถึง 10 (ห้ามซ้ำกับแก๊งอื่น!)
                  </div>
                  <div className="grid grid-cols-5 gap-2.5 my-auto">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                      const active = draftSecretNum === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setDraftSecretNum(num)}
                          className={`kp-choice aspect-square font-black text-2xl transition-all flex items-center justify-center ${
                            active
                              ? 'is-on'
                              : ''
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
                    className={`kp-cta w-full py-4 font-black text-lg transition-all flex items-center justify-center gap-2 ${
                      draftSecretNum !== null
                        ? ''
                        : 'is-off cursor-not-allowed'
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
                          className={`kp-choice p-5 text-center transition-all ${
                            active
                              ? 'kp-bad is-on'
                              : ''
                          }`}
                        >
                          <div className="text-3xl mb-1">🎁</div>
                          <div className="font-black text-xl kp-hl">
                            #{c.key}
                          </div>
                          <div className="text-xs font-bold kp-dim mt-1">{c.label}</div>
                        </button>
                      );
                    })}
                  </div>
                  <SafeActionButton
                    type="button"
                    disabled={!draftChoice}
                    loadingText="กำลังส่งคำตอบ..."
                    onClick={() => draftChoice && submitTeamAnswer(selectedTeamId, draftChoice)}
                    className={`kp-cta w-full py-4 font-black text-lg flex items-center justify-center gap-2 ${
                      draftChoice
                        ? ''
                        : 'is-off'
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
                        className={`kp-btn py-3 font-black text-sm transition ${
                          draftQuixortOutcome === 'PASS'
                            ? 'kp-good is-on'
                            : ''
                        }`}
                      >
                        ✓ แทงว่า สำเร็จ (PASS)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftQuixortOutcome('FAIL')}
                        className={`kp-btn py-3 font-black text-sm transition ${
                          draftQuixortOutcome === 'FAIL'
                            ? 'kp-bad is-on'
                            : ''
                        }`}
                      >
                        ✕ แทงว่า พัง (FAIL)
                      </button>
                    </div>
                  )}

                  <div className="kp-inset p-3 text-center">
                    <div className="text-xs kp-dim">
                      จำนวนเหรียญเดิมพันลับ (มีอยู่ {team.coins.toLocaleString()} 🪙)
                    </div>
                    <div className="text-3xl font-black kp-hl mt-0.5">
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
                        className="kp-btn py-2 font-bold text-xs"
                      >
                        {amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDraftWager(String(Math.max(0, team.coins)))}
                      className="kp-btn py-2 font-black text-xs"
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
                    className="kp-input w-full px-4 py-2.5 text-lg text-center kp-ink"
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
                    className="kp-cta w-full py-4 font-black text-lg flex items-center justify-center gap-2"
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
                data-room={room}
                onClick={() => setRulesDrawerOpen(false)}
                className="kp kp-shade fixed inset-0 z-[9999] pointer-events-auto flex items-center justify-center p-4 cursor-pointer"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="kp-board max-w-md w-full max-h-[86dvh] overflow-y-auto kp-ink p-5 space-y-4 cursor-default"
                >
                  <div className="flex items-center justify-between gap-2 pb-3">
                    <h3 className="font-manor-display text-lg font-black kp-no leading-snug">
                      {rulesInfo.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRulesDrawerOpen(false)}
                      className="kp-btn min-h-[40px] px-3.5 py-1.5 text-xs font-black shrink-0 cursor-pointer touch-manipulation"
                    >
                      ✕ ปิดกติกา
                    </button>
                  </div>

                  {/* 1. Goal */}
                  <div className="kp-inset p-3.5 space-y-1">
                    <div className="text-xs font-black kp-no">
                      🎯 ต้องทำอะไร
                    </div>
                    <p className="text-sm font-bold kp-ink leading-[1.6]">{goalLine}</p>
                    {round.gameStage === 'QUIXORT' && <Game3PayoutTable />}
                  </div>

                  {/* 2. How to Play */}
                  <div className="kp-inset p-3.5 space-y-2">
                    <div className="text-xs font-black kp-no">
                      📜 เล่นยังไง
                    </div>
                    <ul className="space-y-1.5 text-sm font-bold kp-ink leading-[1.6]">
                      {howToPlayLines.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="kp-no font-black shrink-0">•</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 3. Penalty */}
                  <div className="kp-inset kp-bad p-3.5 space-y-1">
                    <div className="text-xs font-black kp-no">
                      💀 ถ้าพลาดล่ะ
                    </div>
                    <p className="text-sm font-bold kp-ink leading-[1.6]">{penaltyLine}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRulesDrawerOpen(false)}
                    className="kp-cta w-full min-h-[48px] py-3 font-black text-sm cursor-pointer touch-manipulation"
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
          className="fixed inset-0 z-50 flex items-center justify-center kp-shade p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="kp-board w-full max-w-md p-6 text-center space-y-4"
          >
            <div className="kp-tag inline-flex items-center gap-1.5 px-4 py-1 font-black text-xs">
              ข้าจับได้ใบนี้~
            </div>

            <RoomIcon name={CHRONO_EVENT_ICONS[popupBrutalEvent.id]} />

            <h3 className="kp-h text-2xl kp-hl leading-tight">
              {popupBrutalEvent.title.replace(/^\d+\.\s*/, '').replace(/\s*\([^)]*\)\s*$/, '')}
            </h3>

            <p className="kp-inset text-base font-extrabold kp-ink p-4 leading-snug">
              {popupBrutalEvent.ruleSummary}
            </p>

            <button
              type="button"
              onClick={() => setDismissedBrutalEventKey(brutalEventPopupKey)}
              className="kp-cta w-full py-3.5 font-black text-base transition cursor-pointer"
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
