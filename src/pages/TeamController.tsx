import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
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
import { useGame, storeTeamSessionToken } from '../context/GameContext';
import {
  BLACK_MARKET_ITEMS,
  CURSE_CATALOG,
  TEAM_ORDER,
  getActiveTeamIds,
  getChronoNetTraps,
  getChronoSliderStep,
  getChronoTrapsReceived,
  getSuggestedSafeRange,
} from '../data/initialData';
import {
  isToyFactoryPeekWindowOpen,
  shouldMountToyFactoryItems,
} from '../logic/toyFactoryLogic';
import {
  CHRONO_WHEEL_WEDGES,
  getChronoBrutalEventMeta,
  isTeamRichestRank1,
} from '../logic/chronoLogic';
import { LastManShopItemId, TeamId } from '../types/game';
import { CountdownTimer } from '../components/CountdownTimer';
import { TeamSouthParkAvatar } from '../components/SouthParkArt';
import { SafeActionButton, useSafeClick } from '../components/SafeActionButton';
import { MobileMansionDoorButton } from '../components/MansionDoorCard';
import { useScreenWakeLock } from '../utils/useScreenWakeLock';

export const TeamController: React.FC = () => {
  useScreenWakeLock(true);
  const {
    state,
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
    spinChronoWheel,
    placeChronoTraps,
    claimChronoYear,
    selectToyFactoryDataset,
    triggerToyFactoryShuffle,
    lmsSoulSacrifice,
    lmsMiseryPull,
    lmsBuyItem,
    lmsMinigameAction,
    lmsUseJetpack,
  } = useGame();
  const { round, teams, submissions, buzzerQueue } = state;

  // Read ?team=1..4 & ?token=XXXXXX from URL query parameter or localStorage
  const [selectedTeamId, setSelectedTeamId] = useState<TeamId | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('team');
    const urlToken = params.get('token');
    let resolvedTid: TeamId | null = null;
    if (tParam === '1' || tParam === 'team1') resolvedTid = 'team1';
    else if (tParam === '2' || tParam === 'team2') resolvedTid = 'team2';
    else if (tParam === '3' || tParam === 'team3') resolvedTid = 'team3';
    else if (tParam === '4' || tParam === 'team4') resolvedTid = 'team4';

    if (resolvedTid) {
      try {
        localStorage.setItem('krampus_selected_team', resolvedTid);
      } catch {
        // ignore
      }
      if (urlToken) {
        storeTeamSessionToken(resolvedTid, urlToken);
        // Clean token from the visible address bar so onlookers cannot copy it
        params.delete('token');
        const cleanQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
        try {
          window.history.replaceState({}, '', cleanUrl);
        } catch {
          // ignore
        }
      }
      return resolvedTid;
    }

    const saved = localStorage.getItem('krampus_selected_team') as TeamId | null;
    if (saved && TEAM_ORDER.includes(saved)) return saved;
    return null;
  });

  // Sub-GM Registration form state
  const [isEditingRegistration, setIsEditingRegistration] = useState<boolean>(false);
  const [regSlotId, setRegSlotId] = useState<TeamId>(() => selectedTeamId || 'team1');
  const [regTeamName, setRegTeamName] = useState<string>('');
  const [regTeamMotto, setRegTeamMotto] = useState<string>('');
  const [regTeamIcon, setRegTeamIcon] = useState<string>('🛡️');
  const [regTeamRoster, setRegTeamRoster] = useState<string>('');

  useEffect(() => {
    const targetTid = selectedTeamId || regSlotId;
    const t = teams[targetTid];
    if (t) {
      setRegSlotId(targetTid);
      setRegTeamName(t.isRegistered ? t.name : '');
      setRegTeamMotto(t.motto || 'แก๊งเด็กดื้อท้าชนครามปุส!');
      setRegTeamIcon(t.icon || '🛡️');
      setRegTeamRoster((t.roster || []).join(', '));
    }
  }, [selectedTeamId]);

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

  // Game 4 ("THE LAST MAN STANDING") Black Market debounce & target modal
  const [lmsPendingTargetItem, setLmsPendingTargetItem] = useState<LastManShopItemId | null>(null);
  const [lmsShopBusy, setLmsShopBusy] = useState<boolean>(false);
  const [lmsPoisonPicks, setLmsPoisonPicks] = useState<number[]>([]);
  const isToyFactoryActive = round.gameStage === 'QUIXORT' && Boolean(round.toyFactory);
  useEffect(() => {
    if (!isToyFactoryActive) return;
    setToyNowMs(getAuthoritativeNow());
    const id = setInterval(() => setToyNowMs(getAuthoritativeNow()), 100);
    return () => clearInterval(id);
  }, [isToyFactoryActive, getAuthoritativeNow]);

  // Reset Hold-to-Reveal whenever Toy Factory phase or timer window changes
  useEffect(() => {
    setIsHoldingToyReveal(false);
  }, [round.toyFactory?.phase, round.toyFactory?.prepEndsAt, round.toyFactory?.bufferEndsAt]);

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
      tf?.phase === 'SHUFFLE_BUFFER_10S' &&
      activePairing &&
      selectedTeamId === activePairing.holdingTeamId &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate([250, 100, 250, 100, 450]);
    }
  }, [round.gameStage, round.toyFactory?.phase, round.toyFactory?.bufferEndsAt, selectedTeamId]);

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
    const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
    const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
    setDraftSliderYear(Math.round((minY + maxY) / 2));
    setDraftTrapAllocations({});
    setDraftShieldsToActivate(0);
  }, [round.id, round.eightDoorsSubRound, round.auctionIteration, round.chronoSubRound, round.chronoPhase, round.status]);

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
    const sorted = TEAM_ORDER.map((id) => teams[id]).sort((a, b) => b.coins - a.coins);
    return sorted.findIndex((t) => t.id === selectedTeamId) + 1;
  }, [teams, selectedTeamId]);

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
      const finalName =
        regTeamName.trim() || `Team ${activeSlotTeam.number} (${activeSlotTeam.name.split(' ')[0]})`;
      const parsedRoster = regTeamRoster
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);
      const wasAlreadyRegistered = Boolean(activeSlotTeam.isRegistered);
      registerTeam(
        regSlotId,
        finalName,
        regTeamIcon,
        regTeamMotto.trim() || 'พร้อมลุย!',
        parsedRoster
      );
      handleSelectTeam(regSlotId);
      if (wasAlreadyRegistered) {
        pendingEditConfirmRef.current = true;
      } else {
        setIsEditingRegistration(false);
      }
    },
    { cooldownMs: 500, preventDefault: true, stopPropagation: true }
  );

  // ==============================================================
  // 1. SUB-GM REGISTRATION & SLOT SELECTION SCREEN (/play)
  // ==============================================================
  const needsRegistration =
    !selectedTeamId || isEditingRegistration || !teams[selectedTeamId]?.isRegistered;

  if (needsRegistration) {
    const activeSlotTeam = teams[regSlotId];
    const iconOptions = ['🛡️', '🎄', '🪙', '❄️', '🦌', '⛄', '🎅', '🐐', '🔔', '🍪'];
    const funnySampleNames = [
      'แก๊งเด็กดื้อไม่กลัวแพะ',
      'ซานต้าส่งมาป่วน',
      'กวางเรนเดียร์สายดริฟต์',
      'ผู้รอดชีวิตหอใน',
      'ภาคีคุกกี้กล่องแดง',
      'อัศวินโต้รุ่งส่งงาน',
    ];

    const handlePickSlot = (tid: TeamId) => {
      setRegSlotId(tid);
      const t = teams[tid];
      setRegTeamName(t.isRegistered ? t.name : '');
      setRegTeamMotto(t.motto || 'พร้อมลุยคืนคริสต์มาสอีฟ!');
      setRegTeamIcon(t.icon);
      setRegTeamRoster((t.roster || []).join(', '));
    };

    return (
      <div className="min-h-screen bg-[#1e1828] text-[#EFE2D2] flex flex-col justify-between p-4 select-none relative overflow-hidden">
        <div
          className="pointer-events-none fixed inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/art/manor-exterior.png')" }}
        />
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(35,28,46,0.86) 0%, rgba(35,28,46,0.80) 50%, rgba(25,19,34,0.92) 100%)',
          }}
        />
        <div className="relative z-10 max-w-md w-full mx-auto my-auto space-y-4">
          {syncStalled && (
            <div className="rounded-2xl bg-amber-950/95 border-2 border-amber-400 p-3 text-xs text-amber-100 flex items-center justify-between gap-2 shadow-lg">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>ยังไม่ได้รับข้อมูลจาก Host</span>
              </div>
              <button
                type="button"
                onClick={requestManualSync}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-black shrink-0"
              >
                Reconnect / Sync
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
          {/* Header Banner (The Christmas Manor UI Kit) */}
          <div className="rounded-3xl bg-[#B94B50] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-4 text-center">
            <div className="inline-block px-3 py-0.5 rounded-full bg-[#E5B86C] text-[#352D45] border-2 border-[#352D45] font-manor-display text-xs font-extrabold uppercase mb-1">
              THE CHRISTMAS MANOR • SUB-GM REGISTRATION
            </div>
            <h1
              className="font-manor-display text-2xl font-bold text-[#EFE2D2]"
              style={{ textShadow: '0 3px 0 #352D45' }}
            >
              ลงทะเบียนทีมประจำกลุ่ม
            </h1>
            <p className="text-xs font-bold text-[#EFE2D2]/90 mt-0.5">
              1. เลือก Slot ทีม (1-4) • 2. ตั้งชื่อทีม • 3. กด Submit ส่งขึ้นจอใหญ่!
            </p>
          </div>

          {/* Step 1: Pick Team Slot (1 - 4) */}
          <div className="rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-4">
            <div className="font-manor-display text-xs uppercase text-[#B94B50] font-extrabold mb-2.5">
              STEP 1: เลือก SLOT ทีมของคุณ (TEAM 1 - 4)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {TEAM_ORDER.map((tid) => {
                const t = teams[tid];
                const isSelected = regSlotId === tid;
                const isTaken = Boolean(t.isRegistered);

                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => handlePickSlot(tid)}
                    className={`p-3 rounded-2xl border-[3px] border-[#352D45] text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#E5B86C] text-[#352D45] shadow-[0_4px_0_#352D45] scale-[1.02]'
                        : isTaken
                        ? 'bg-[#536B59] text-[#EFE2D2] hover:brightness-110'
                        : 'bg-white/80 text-[#352D45] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span
                        className={`text-xs font-manor-display font-bold px-2 py-0.5 rounded-lg border border-[#352D45] ${
                          isSelected
                            ? 'bg-[#352D45] text-[#E5B86C]'
                            : 'bg-[#352D45] text-[#EFE2D2]'
                        }`}
                      >
                        TEAM {t.number}
                      </span>
                      <TeamSouthParkAvatar slotNumber={t.number} className="w-10 h-10" />
                    </div>

                    <div className="font-manor-display font-bold text-sm truncate">
                      {isTaken ? `${t.icon} ${t.name}` : 'ว่าง (กดเลือกได้)'}
                    </div>

                    <div className="mt-1">
                      {isTaken ? (
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-black border border-[#352D45] ${
                            isSelected ? 'bg-[#536B59] text-[#EFE2D2]' : 'bg-[#EFE2D2] text-[#352D45]'
                          }`}
                        >
                          ✅ พร้อมลุย!
                        </span>
                      ) : (
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            isSelected ? 'bg-[#352D45]/15 text-[#352D45]' : 'bg-[#D8C6B5] text-[#352D45]'
                          }`}
                        >
                          🟢 Slot ว่างอยู่
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Reconnect Button if this slot is already registered */}
            {activeSlotTeam.isRegistered && (
              <div className="mt-3 pt-3 border-t border-[#352D45]/20 flex items-center justify-between gap-2">
                <span className="text-xs text-[#3c5041] font-bold">
                  Slot นี้ลงทะเบียนชื่อ “{activeSlotTeam.name}” แล้ว
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTeam(regSlotId);
                    setIsEditingRegistration(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#536B59] hover:bg-[#435848] text-[#EFE2D2] font-manor-display font-bold text-xs border-2 border-[#352D45] shadow-[0_3px_0_#352D45] shrink-0"
                >
                  เข้าควบคุมทีมนี้ต่อทันที ➔
                </button>
              </div>
            )}
          </div>

          {/* Step 2: Team Name & Icon Registration Form */}
          <form
            onSubmit={safeSubmitRegistration}
            className="rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-manor-display text-xs uppercase text-[#B94B50] font-extrabold">
                STEP 2: ตั้งชื่อทีมสำหรับ TEAM {activeSlotTeam.number}
              </span>
              <button
                type="button"
                onClick={() => {
                  const randomName =
                    funnySampleNames[Math.floor(Math.random() * funnySampleNames.length)];
                  setRegTeamName(randomName);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#352D45] hover:bg-[#493e5e] text-[#E5B86C] text-xs font-bold"
              >
                🎲 สุ่มชื่อกวนๆ
              </button>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#352D45] mb-1">
                ชื่อทีมของคุณ (จะเด้งขึ้นจอใหญ่ /display ทันที):
              </label>
              <input
                type="text"
                required
                maxLength={32}
                value={regTeamName}
                onChange={(e) => setRegTeamName(e.target.value)}
                placeholder={`พิมพ์ชื่อทีมกลุ่มที่ ${activeSlotTeam.number}...`}
                className="w-full px-4 py-3 rounded-2xl bg-white border-[3px] border-[#352D45] focus:border-[#B94B50] text-[#352D45] font-extrabold text-base focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#352D45] mb-1.5">
                เลือกไอคอนประจำกลุ่ม:
              </label>
              <div className="grid grid-cols-5 gap-2">
                {iconOptions.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setRegTeamIcon(ic)}
                    className={`py-2 rounded-xl text-2xl border-2 border-[#352D45] flex items-center justify-center transition ${
                      regTeamIcon === ic
                        ? 'bg-[#E5B86C] scale-105 shadow-[0_3px_0_#352D45]'
                        : 'bg-white/80 hover:bg-white'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#352D45]/85 mb-1">
                สโลแกน / คำขวัญข่มขวัญทีมอื่น (ไม่บังคับ):
              </label>
              <input
                type="text"
                maxLength={45}
                value={regTeamMotto}
                onChange={(e) => setRegTeamMotto(e.target.value)}
                placeholder="เช่น เด็กดื้อพร้อมบวกครามปุส!"
                className="w-full px-3.5 py-2 rounded-xl bg-white border-2 border-[#352D45]/60 text-[#352D45] text-xs font-bold focus:outline-none focus:border-[#B94B50]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#352D45]/85 mb-1">
                รายชื่อเล่นสมาชิกในทีม (4–10 คน คั่นด้วยเครื่องหมาย ,):
              </label>
              <input
                type="text"
                value={regTeamRoster}
                onChange={(e) => setRegTeamRoster(e.target.value)}
                placeholder="เช่น บอล, มายด์, เต้, พลอย, ต้น, แนน"
                className="w-full px-3.5 py-2 rounded-xl bg-white border-2 border-[#352D45]/60 text-[#352D45] text-xs font-bold focus:outline-none focus:border-[#B94B50]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmittingReg || Boolean(pendingRegistration)}
              onClick={(e) => e.stopPropagation()}
              className="w-full py-4 rounded-2xl bg-[#536B59] hover:bg-[#435848] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-[#EFE2D2] font-manor-display font-bold text-lg border-[3px] border-[#352D45] shadow-[0_5px_0_#352D45] flex items-center justify-center gap-2 transition"
            >
              {isSubmittingReg || pendingRegistration ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#E5B86C]" />
              ) : (
                <CheckCircle2 className="w-6 h-6 stroke-[3] text-[#E5B86C]" />
              )}
              <span>
                {pendingRegistration
                  ? pendingRegistration.attempts >= 2
                    ? `กำลังส่งชื่อทีม (ลองซ้ำครั้งที่ ${pendingRegistration.attempts})...`
                    : 'กำลังส่งชื่อทีม...'
                  : isSubmittingReg
                  ? 'กำลังส่งชื่อทีม...'
                  : 'Submit ส่งชื่อทีมขึ้นจอใหญ่!'}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const team = teams[selectedTeamId];
  const mySubmission = submissions[selectedTeamId];
  const myBuzzerEntry = buzzerQueue.find((b) => b.teamId === selectedTeamId);
  const isRoundActive = round.status === 'ACTIVE';
  const isRevealed = round.status === 'REVEALED';
  const isEightDoorsGame = round.gameStage === 'POLL_MINE' && round.inputMode === 'MODE_A_CHOICE';
  const subRound = round.eightDoorsSubRound || 'SUB1_SURVIVAL';

  const appendDigit = (digit: string, current: string, setter: (v: string) => void, maxLen = 4) => {
    if (current.length >= maxLen) return;
    setter(current + digit);
  };

  return (
    <div className="min-h-screen bg-[#1e1828] text-[#EFE2D2] flex flex-col justify-between select-none pb-6 relative overflow-hidden">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/art/manor-interior.png')" }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(28,22,38,0.88) 0%, rgba(28,22,38,0.82) 50%, rgba(22,17,30,0.94) 100%)',
        }}
      />
      {/* ============================================================
          MOBILE CONTROLLER TOP STATUS BAR (Christmas Manor Theme)
      ============================================================ */}
      <header className="sticky top-0 z-30 bg-[#352D45]/95 border-b-[3px] border-[#D8C6B5]/40 px-4 py-3 backdrop-blur-md shadow-md">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setIsEditingRegistration(true)}
              className="w-12 h-12 rounded-2xl bg-[#EFE2D2] border-2 border-[#352D45] shadow-[0_3px_0_#1e1828] flex items-center justify-center p-1 shrink-0 active:scale-95 overflow-hidden"
              title="แตะเพื่อแก้ไขชื่อทีมหรือเปลี่ยนทีม"
            >
              <TeamSouthParkAvatar slotNumber={team.number} className="w-10 h-10" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-manor-display font-bold text-[#E5B86C]">
                  TEAM {team.number}
                </span>
                <span className="px-2 py-0.2 rounded-full bg-[#B94B50] text-[11px] font-manor-score font-bold text-[#EFE2D2]">
                  อันดับ #{teamRank}
                </span>
              </div>
              <div className="font-manor-display font-bold text-sm text-[#EFE2D2] truncate">
                {team.icon} {team.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="font-manor-score text-lg font-extrabold text-[#E5B86C] flex items-center justify-end gap-1 leading-tight">
                <span>{team.coins.toLocaleString()}</span>
                <span className="text-sm">🪙</span>
              </div>
              <div className="text-[11px] text-[#D8C6B5] font-bold">
                {team.shields > 0 ? `เกราะ ${'🛡️'.repeat(team.shields)}` : '👹 NAUGHTY LIST'}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ============================================================
          MAIN CONTROLLER BODY
      ============================================================ */}
      <main className="relative z-10 flex-1 max-w-lg w-full mx-auto px-4 pt-3 flex flex-col justify-between gap-4">
        {syncStalled && (
          <div className="rounded-2xl bg-amber-950/95 border-2 border-amber-400 p-3 text-xs text-amber-100 flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>ยังไม่ได้รับข้อมูลจาก Host</span>
            </div>
            <button
              type="button"
              onClick={requestManualSync}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-black shrink-0"
            >
              Reconnect / Sync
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
                กำลังส่งคำสั่งถึง Host...
                {activeOtherPending.attempts >= 2
                  ? ` (ลองซ้ำครั้งที่ ${activeOtherPending.attempts})`
                  : ''}
              </span>
            </div>
          </div>
        )}

        {/* Compact Question & Timer Card (Hidden question text while Standby IDLE!) */}
        <div className="rounded-2xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_5px_0_#352D45] p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#B94B50] border border-[#352D45] text-[#EFE2D2] font-manor-display text-[11px] font-bold truncate">
              {round.title}
            </span>
            <CountdownTimer size="sm" />
          </div>
          {round.status === 'IDLE' &&
          round.gameStage !== 'LOBBY' &&
          round.gameStage !== 'WORLD_MAP' ? (
            <p className="font-manor-display text-sm md:text-base font-bold text-[#352D45] leading-snug">
              ⏸️ เตรียมพร้อมรอสัญญาณเริ่มเกมจาก Host...
            </p>
          ) : (
            <p className="font-manor-display text-sm md:text-base font-bold text-[#352D45] leading-snug">
              {round.questionText}
            </p>
          )}
          <p className="text-xs text-[#77718B] font-bold mt-1">{round.subtitle}</p>
        </div>

        {/* Waiting / Ready Overlay if in LOBBY, WORLD_MAP, or Round is IDLE */}
        {(round.gameStage === 'LOBBY' || round.gameStage === 'WORLD_MAP') && (
          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-6 text-center my-2 space-y-4">
            <div className="w-24 h-24 rounded-3xl bg-[#E5B86C]/40 border-[3px] border-[#352D45] shadow-[0_4px_0_#352D45] flex items-center justify-center p-2">
              <TeamSouthParkAvatar slotNumber={team.number} className="w-20 h-20" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#536B59] text-[#EFE2D2] border-2 border-[#352D45] font-manor-display font-bold text-sm shadow-[0_3px_0_#352D45]">
              <CheckCircle2 className="w-4 h-4 stroke-[3] text-[#E5B86C]" />
              <span>พร้อมลุย! (แสดงบนจอ /display แล้ว)</span>
            </div>
            <div>
              <div className="font-manor-display text-xs text-[#B94B50] font-bold uppercase">
                TEAM {team.number} REGISTERED
              </div>
              <h2 className="font-manor-display text-2xl font-bold text-[#352D45] mt-0.5">
                {team.icon} {team.name}
              </h2>
              <p className="text-xs text-[#77718B] font-bold mt-1">“{team.motto}”</p>
            </div>
            <p className="text-sm text-[#352D45] font-bold bg-white/70 px-4 py-2 rounded-xl border border-[#352D45]/20">
              {round.gameStage === 'LOBBY'
                ? 'รอ GM ใหญ่กด “เริ่มเข้าสู่คฤหาสน์ (Start Game)”...'
                : 'เข้าสู่แผนที่คฤหาสน์แล้ว! รอ GM ใหญ่เลือกห้องบททดสอบ...'}
            </p>
            <button
              type="button"
              onClick={() => setIsEditingRegistration(true)}
              className="px-4 py-2 rounded-xl bg-[#352D45] hover:bg-[#493e5e] text-[#EFE2D2] border-2 border-[#352D45] text-xs font-bold"
            >
              ✏️ แก้ไขชื่อทีม / เปลี่ยน Slot ทีม
            </button>
          </div>
        )}

        {round.gameStage !== 'LOBBY' &&
          round.gameStage !== 'WORLD_MAP' &&
          round.gameStage !== 'FINALE' &&
          round.status === 'IDLE' &&
          !(
            round.gameStage === 'TIMEJINX' &&
            round.chronoSubRound === 'CHRONO_SUB2_TRAP' &&
            (round.chronoPhase === 'SPIN_WHEEL' || round.chronoPhase === 'GAME2_2_EVENT')
          ) &&
          !(
            round.gameStage === 'TRIVIA_MURDER' &&
            round.lastMan &&
            (round.lastMan.phase === 'KRAMPUS_TWIST' || round.lastMan.phase === 'PART2_CLUE')
          ) && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-[#EFE2D2] text-[#352D45] border-[3px] border-[#352D45] shadow-[0_7px_0_#352D45] p-8 text-center my-2 space-y-3">
              <TeamSouthParkAvatar slotNumber={team.number} className="w-20 h-20" />
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#352D45] text-[#E5B86C] font-manor-display text-xs font-bold">
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>STANDBY MODE</span>
              </div>
              <h2 className="font-manor-display text-xl md:text-2xl font-bold text-[#352D45]">
                รอ Host อธิบายกติกาและกดเริ่ม...
              </h2>
              <p className="text-sm font-semibold text-[#77718B]">
                เมื่อ Host กดเปิดโจทย์และเริ่มจับเวลา ปุ่มส่งคำตอบจะปรากฏขึ้นบนหน้าจอนี้ทันที!
              </p>
            </div>
          )}

        {/* ==========================================================
            ALREADY SUBMITTED STATE
        ========================================================== */}
        {round.status !== 'IDLE' &&
          round.inputMode !== 'MODE_C_BUZZER' &&
          !(round.gameStage === 'TRIVIA_MURDER' && round.lastMan) &&
          mySubmission && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-emerald-950/80 to-slate-950 border-2 border-emerald-400 p-6 text-center shadow-[0_0_30px_rgba(16,185,129,0.25)] my-2">
              <CheckCircle2 className="w-16 h-16 text-emerald-400 mb-3" />
              <div className="text-xs font-mono uppercase tracking-widest text-emerald-300 font-bold">
                LOCKED IN • ส่งคำตอบสำเร็จ
              </div>
              <h2 className="text-2xl font-black text-white mt-1">
                บันทึกคำตอบของ Team {team.number} แล้ว!
              </h2>

              <div className="my-4 px-6 py-4 rounded-2xl bg-black/60 border border-white/10 w-full">
                <div className="text-xs text-slate-300 mb-1">ข้อมูลที่ส่ง:</div>
                <div className="text-2xl md:text-3xl font-mono font-black text-amber-300">
                  {(round.inputMode === 'MODE_D_SECRET' ||
                    (isEightDoorsGame && subRound === 'SUB2_AUCTION')) &&
                  !isRevealed
                    ? '🔒 เก็บเป็นความลับ'
                    : isEightDoorsGame && subRound === 'SUB3_POLARITY'
                    ? `อันดับ #1 = [ ${mySubmission.value} ] • อันดับ #8 = [ ${mySubmission.secondaryValue} ]`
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
                <div className="text-xs font-mono text-slate-300 mt-2">
                  ความเร็ว: {(mySubmission.elapsedMs / 1000).toFixed(3)} วินาที ({mySubmission.elapsedMs} ms)
                </div>
              </div>

              <p className="text-xs text-slate-300">
                รอดูผลเฉลยพร้อมกันบนจอ Projector ใหญ่!
              </p>
            </div>
          )}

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
                SYNCING WITH HOST • กำลังส่งคำตอบ
              </div>
              <h2 className="text-2xl font-black text-white mt-1">
                กำลังส่งคำตอบ...
              </h2>
              <div className="my-4 px-6 py-4 rounded-2xl bg-black/60 border border-amber-400/30 w-full">
                <div className="text-xs text-slate-300 mb-1">คำตอบที่กำลังส่ง:</div>
                <div className="text-2xl md:text-3xl font-mono font-black text-amber-300">
                  {round.inputMode === 'MODE_D_SECRET' ||
                  (isEightDoorsGame && subRound === 'SUB2_AUCTION')
                    ? '🔒 กำลังผนึกข้อมูลลับ...'
                    : pendingSubmission?.type === 'PLACE_CHRONO_TRAPS'
                    ? '💣 กำลังวางกับดักเวลา...'
                    : String(
                        pendingSubmission?.payload?.value ??
                          pendingSubmission?.payload?.year ??
                          '...'
                      )}
                </div>
                {pendingSubmission && pendingSubmission.attempts >= 2 && (
                  <div className="text-xs font-bold text-amber-200 mt-2 animate-pulse">
                    🔄 กำลังเชื่อมต่อและส่งซ้ำอัตโนมัติ (ครั้งที่ {pendingSubmission.attempts})...
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-300">
                กรุณารอ Host ยืนยันการบันทึกสักครู่ (ปุ่มถูกล็อกป้องกันการส่งซ้ำ)
              </p>
            </div>
          )}

        {/* ==========================================================
            GAME 1: THE DOORS OF DOOM (3 SUB-ROUNDS ON MOBILE + NAUGHTY LIST BAILOUT)
        ========================================================== */}
        {round.status !== 'IDLE' && isEightDoorsGame && team.shields <= 0 && (
          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-red-950 via-red-900/80 to-black border-4 border-red-500 p-6 text-center shadow-[0_0_40px_rgba(239,68,68,0.5)] gap-4">
            <div className="w-20 h-20 rounded-full bg-red-600/30 border-2 border-red-400 flex items-center justify-center text-5xl">
              👹
            </div>
            <div>
              <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-widest">
                NAUGHTY LIST • เกราะเด็กดีหมด!
              </span>
              <h3 className="text-2xl font-black text-white mt-2">
                ทีมของคุณติดบัญชีดำ (0 🛡️)
              </h3>
              <p className="text-sm text-red-200 mt-1">
                ปุ่มเล่นเกมถูกล็อกชั่วคราว! ต้องจ่ายค่าไถ่เกราะเด็กดี +2 ดวง (สามารถติดลบได้) เพื่อกลับเข้าเล่นต่อ
              </p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-black/60 border border-red-500/40 text-xs font-mono text-amber-300">
              ยอดเงินปัจจุบัน: {team.coins.toLocaleString()} ฿ → หลังไถ่: {(team.coins - 500).toLocaleString()} ฿
            </div>
            <SafeActionButton
              type="button"
              disabled={isAnyActionPending}
              loadingText="กำลังไถ่เกราะเด็กดี..."
              onClick={() => bailoutNiceShield(selectedTeamId)}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg shadow-xl active:scale-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              🛡️ ไถ่เกราะเด็กดี +2 ดวง (ราคา 500 ฿)
            </SafeActionButton>
          </div>
        )}

        {round.status !== 'IDLE' && isEightDoorsGame && team.shields > 0 && !mySubmission && !pendingSubmission && (() => {
          const suggested = getSuggestedSafeRange(round.choiceCount, subRound);
          const safeMin = round.safeRankMin ?? suggested.min;
          const safeMax = round.safeRankMax ?? suggested.max;
          const snakeOrder = round.snakeDraftOrder || [];
          const snakeIdx = round.snakeDraftIndex ?? 0;
          const currentTurnTid = snakeIdx < snakeOrder.length ? snakeOrder[snakeIdx] : null;
          const isMySnakeTurn = currentTurnTid === selectedTeamId;
          const highestBid = TEAM_ORDER.reduce(
            (max, tid) => Math.max(max, Number(submissions[tid]?.value) || 0),
            0
          );
          const minNextBid = highestBid > 0 ? highestBid + 50 : 50;
          const cannotAffordBid = team.coins < minNextBid;

          return (
          <div className="flex-1 flex flex-col justify-between gap-3">
            {!isRoundActive ? (
              <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center">
                <Lock className="w-12 h-12 text-red-400 mb-2" />
                <h3 className="text-xl font-extrabold text-white">ปิดรับคำตอบแล้ว!</h3>
              </div>
            ) : subRound === 'SUB1_SURVIVAL' || subRound === 'SUB2_SNAKE_DRAFT' ? (
              /* ด่านย่อยที่ 1 & 2: Snake Draft (สลับคิวเปิดทันที ทีมละ 2 บาน) */
              !isMySnakeTurn ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900/95 border-2 border-amber-500/40 p-6 text-center gap-3">
                  <div className="text-4xl animate-pulse">⏳</div>
                  <h3 className="text-xl font-black text-amber-300">
                    {currentTurnTid
                      ? `รอคิวของ ${teams[currentTurnTid].icon} ${teams[currentTurnTid].name}`
                      : 'จบรอบ Snake Draft แล้ว!'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    คิวที่ {Math.min(snakeIdx + 1, snakeOrder.length)}/{snakeOrder.length} • โซนปลอดภัย: อันดับ #{safeMin}–#{safeMax} (+300 ฿/บาน • เปิดครบ 8 บานไม่เจอ -200 ฿)
                  </p>
                </div>
              ) : (
              <>
                <div className="rounded-xl bg-emerald-950/70 border-2 border-emerald-400 px-3 py-2 text-center text-xs font-black text-emerald-200">
                  🎯 ตาคุณเลือกแล้ว! (คิว {snakeIdx + 1}/{snakeOrder.length}) — หาอันดับ #{safeMin}–#{safeMax} (+300 ฿ / พลาด -1 🛡️)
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
                        selectedBadgeText={isSelected ? '🚪 เลือกบานนี้' : undefined}
                        selectedVariant="GOLD"
                        onClick={() => setDraftChoice(choice.key)}
                      />
                    );
                  })}
                </div>

                <SafeActionButton
                  type="button"
                  disabled={!draftChoice || isAnyActionPending}
                  loadingText="กำลังเปิดประตู..."
                  onClick={() => {
                    if (draftChoice) {
                      submitSnakeDraftPick(selectedTeamId, draftChoice);
                      setDraftChoice(null);
                    }
                  }}
                  className={`w-full py-4 rounded-2xl font-black text-lg uppercase tracking-wider transition-all shadow-xl flex items-center justify-center gap-2 ${
                    draftChoice
                      ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 shadow-[0_0_25px_rgba(234,179,8,0.5)] active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {draftChoice
                    ? `ยืนยันเปิดประตู [ ${draftChoice} ] ทันที!`
                    : 'กรุณาแตะเลือกประตูที่ยังไม่เปิด'}
                </SafeActionButton>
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
                      ค้นหาประตูอันดับ #{safeMin}–#{safeMax} ({round.cowardFreePick ? 'ได้ 0 ฿' : 'ถูกได้ +700 ฿'} / ผิดเสียเกราะ -1 🛡️)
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
              /* ด่านย่อยที่ 3: วัดใจขั้วตรงข้าม + เก้าอี้ 12 ตัว */
              <>
                <div className="rounded-xl bg-amber-950/70 border border-amber-400/60 px-3 py-2 text-center text-[11px] font-black text-amber-200">
                  🪑 เก้าอี้ 12 ตัวหน้ากระดาน: กลุ่มไหนมั่นใจมานั่งก่อนได้เลย (1 ที่นั่ง/กลุ่ม ห้ามซ้ำ) • ถูก 1 อันดับ +300 ฿ / ถูก 2 อันดับ +700 ฿
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActivePolaritySlot('RANK1')}
                    className={`p-3 rounded-2xl border-2 text-center transition ${
                      activePolaritySlot === 'RANK1'
                        ? 'bg-emerald-950 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                        : 'bg-slate-900 border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-emerald-300">
                      1. ประตูอันดับ #1 (มากสุด)
                    </div>
                    <div className="text-3xl font-mono font-black text-white mt-1">
                      {draftRank1Door || '?'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePolaritySlot('RANK8')}
                    className={`p-3 rounded-2xl border-2 text-center transition ${
                      activePolaritySlot === 'RANK8'
                        ? 'bg-red-950 border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.4)]'
                        : 'bg-slate-900 border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-red-300">
                      2. ประตูอันดับ #{round.choiceCount} (น้อยสุด)
                    </div>
                    <div className="text-3xl font-mono font-black text-white mt-1">
                      {draftRank8Door || '?'}
                    </div>
                  </button>
                </div>

                <div className="text-center text-xs font-bold text-amber-300">
                  กำลังเลือกช่อง:{' '}
                  {activePolaritySlot === 'RANK1'
                    ? '🌟 อันดับ #1 (คนเลือกเยอะสุด)'
                    : `💀 อันดับ #${round.choiceCount} (คนเลือกน้อยสุด)`}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {round.choices.slice(0, round.choiceCount).map((choice) => {
                    const isPicked1 = draftRank1Door === choice.key;
                    const isPicked8 = draftRank8Door === choice.key;
                    const rank = choice.rank ?? round.choiceCount;
                    const isSafe = rank === 1 || rank === round.choiceCount;
                    return (
                      <MobileMansionDoorButton
                        key={choice.key}
                        doorKey={choice.key}
                        label={choice.label}
                        isOpened={Boolean(choice.isOpened)}
                        rank={choice.rank}
                        isSafe={isSafe}
                        isSelected={isPicked1 || isPicked8}
                        selectedBadgeText={
                          isPicked1
                            ? '★ อันดับ #1'
                            : isPicked8
                            ? `💀 อันดับ #${round.choiceCount}`
                            : undefined
                        }
                        selectedVariant={isPicked1 ? 'EMERALD' : isPicked8 ? 'CRIMSON' : 'GOLD'}
                        onClick={() => {
                          if (activePolaritySlot === 'RANK1') {
                            if (draftRank8Door === choice.key) setDraftRank8Door(null);
                            setDraftRank1Door(choice.key);
                            if (!draftRank8Door) setActivePolaritySlot('RANK8');
                          } else {
                            if (draftRank1Door === choice.key) setDraftRank1Door(null);
                            setDraftRank8Door(choice.key);
                          }
                        }}
                      />
                    );
                  })}
                </div>

                <SafeActionButton
                  type="button"
                  disabled={!draftRank1Door || !draftRank8Door}
                  loadingText="กำลังส่งคำตอบ..."
                  onClick={() => {
                    if (draftRank1Door && draftRank8Door) {
                      submitTeamAnswer(selectedTeamId, draftRank1Door, draftRank8Door);
                    }
                  }}
                  className={`w-full py-4 rounded-2xl font-black text-base uppercase transition-all shadow-xl flex items-center justify-center gap-2 ${
                    draftRank1Door && draftRank8Door
                      ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {draftRank1Door && draftRank8Door
                    ? `ยืนยันส่งคู่ [ #1 = ${draftRank1Door} | #${round.choiceCount} = ${draftRank8Door} ]`
                    : `กรุณาเลือกประตูทั้งอันดับ #1 และ #${round.choiceCount}`}
                </SafeActionButton>
              </>
            )}
          </div>
          );
        })()}

        {/* ==========================================================
            STANDARD MODE A: MULTIPLE CHOICE CONTROLLER (e.g. Trivia Murder Party)
        ========================================================== */}
        {round.status !== 'IDLE' &&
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
            (round.chronoPhase === 'SPIN_WHEEL' || round.chronoPhase === 'GAME2_2_EVENT'))) &&
          round.inputMode === 'MODE_B_YEAR' &&
          !mySubmission &&
          !pendingSubmission && (() => {
            const chronoSub = round.chronoSubRound || 'CHRONO_SUB1_CLASSIC';
            const chronoPhase = round.chronoPhase || 'YEAR_GUESS';
            const minY = round.yearMin ?? (round.yearUnit === 'BE' ? 2520 : 1980);
            const maxY = round.yearMax ?? (round.yearUnit === 'BE' ? 2569 : 2026);
            const unitLabel = maxY < 1000 ? '' : round.yearUnit === 'BE' ? 'พ.ศ.' : 'ค.ศ.';
            const netTraps = chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoNetTraps(round, selectedTeamId) : 0;
            const isParityTrap = chronoSub === 'CHRONO_SUB2_TRAP' && netTraps === 1;
            const step = chronoSub === 'CHRONO_SUB2_TRAP' ? getChronoSliderStep(netTraps) : 1;
            const parityBit = draftParity === 'EVEN' ? 0 : 1;
            const sliderMin = isParityTrap
              ? minY % 2 === parityBit
                ? minY
                : minY + 1
              : step > 1
              ? Math.ceil(minY / step) * step
              : minY;
            const sliderMax = isParityTrap
              ? maxY % 2 === parityBit
                ? maxY
                : maxY - 1
              : step > 1
              ? Math.floor(maxY / step) * step
              : maxY;
            const clampedSliderYear = Math.min(
              sliderMax,
              Math.max(sliderMin, Math.round((draftSliderYear - sliderMin) / step) * step + sliderMin)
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
                /* Sub2 Phase 1: 12-Wedge Gacha Wheel Spin */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900/95 border-2 border-amber-400 p-6 text-center gap-4 my-auto">
                  <div className="text-5xl">🎡</div>
                  <div className="inline-block px-3 py-0.5 rounded-full bg-amber-400 text-black font-mono font-black text-xs uppercase">
                    GAME 2.2 • 12-WEDGE GACHA WHEEL
                  </div>
                  {mySpunWedge ? (
                    <>
                      <h3 className="text-2xl font-black text-emerald-300">
                        “{mySpunWedge.name}”
                      </h3>
                      <div className="px-5 py-3 rounded-2xl bg-black/75 border-2 border-emerald-400 text-2xl font-mono font-black text-amber-300">
                        💣 กับดัก {mySpunWedge.traps} ลูก • 🛡️ โล่ {mySpunWedge.shields} ใบ
                      </div>
                      <p className="text-xs text-slate-300">
                        บริหารเสบียงชุดนี้ให้ดีตลอดทั้ง 3 ข้อของด่านย่อย 2.2!
                      </p>
                    </>
                  ) : currentSpinTid === selectedTeamId ? (
                    <>
                      <h3 className="text-2xl font-black text-white">
                        ถึงคิวทีมคุณหมุนกงล้อเสบียงนรก!
                      </h3>
                      <p className="text-xs text-slate-300">
                        สุ่มรับเสบียงระเบิดเวลา 💣 และโล่ป้องกัน 🛡️ สำหรับใช้ตลอด 3 ข้อ
                      </p>
                      <SafeActionButton
                        type="button"
                        disabled={isAnyActionPending}
                        loadingText="กำลังหมุนกงล้อ..."
                        onClick={() => spinChronoWheel(selectedTeamId)}
                        className="w-full py-5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-xl uppercase shadow-[0_0_30px_rgba(245,158,11,0.6)] active:scale-95"
                      >
                        🎰 กดหมุนกงล้อ 12 ช่องทันที!
                      </SafeActionButton>
                    </>
                  ) : (
                    <>
                      <h3 className="text-xl font-black text-amber-300">
                        {currentSpinTid
                          ? `รอคิวของ ${teams[currentSpinTid].icon} ${teams[currentSpinTid].name} หมุนกงล้อ...`
                          : 'หมุนกงล้อครบทุกทีมแล้ว!'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        จับตาดูผลกงล้อ 12 ช่องบนหน้าจอใหญ่ (/display)
                      </p>
                    </>
                  )}
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' && chronoPhase === 'GAME2_2_EVENT' ? (
                /* Sub2 Phase 2: Brutal Pre-Tactical Event Warning Card */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-red-950 to-slate-950 border-2 border-red-500 p-6 text-center gap-3 my-auto">
                  <div className="text-5xl">{activeBrutalEvent?.icon || '⚠️'}</div>
                  <div className="inline-block px-3 py-0.5 rounded-full bg-red-600 text-white font-mono font-black text-xs uppercase">
                    BRUTAL PRE-TACTICAL EVENT
                  </div>
                  <h3 className="text-2xl font-black text-amber-300">
                    {activeBrutalEvent?.title || 'กฎพิเศษประจำข้อนี้'}
                  </h3>
                  <p className="text-sm font-bold text-white bg-black/60 border border-red-400/50 rounded-2xl p-4">
                    {activeBrutalEvent?.ruleSummary}
                  </p>
                  <div className="text-xs font-mono text-amber-200">
                    คลังเสบียงปัจจุบันของคุณ: 💣 {myQuota} ลูก • 🛡️ {myShieldInv} ใบ
                  </div>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                chronoPhase === 'GAME2_2_TACTICAL_REVEAL' ? (
                /* Sub2 Phase 4: Tactical Reveal Summary on Mobile */
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-amber-400 p-6 text-center gap-3 my-auto">
                  <div className="text-4xl">💥</div>
                  <h3 className="text-xl font-black text-amber-300">
                    สรุปผลระเบิดเวลา & โล่ป้องกันของคุณ
                  </h3>
                  <div className="p-4 rounded-2xl bg-black/70 border border-white/15 w-full space-y-1">
                    <div className="text-sm font-bold text-slate-200">
                      โดนปาทั้งหมด: {getChronoTrapsReceived(round, selectedTeamId)} 💣 | โล่ที่กันได้:{' '}
                      {round.chronoShields?.[selectedTeamId] ?? 0} 🛡️
                    </div>
                    <div className="text-xl font-black text-rose-300">
                      โดนกับดักสุทธิ: {netTraps} ลูก (
                      {netTraps === 0
                        ? 'เลื่อนได้ปกติทีละ 1 ปี'
                        : netTraps === 1
                        ? 'บังคับเลือกปีคู่/คี่'
                        : `เลื่อนได้ทีละ ${step} ปี`}
                      )
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">
                    เตรียมพร้อม! รอ Host กดเปิดแถบเลื่อนทายปี...
                  </p>
                </div>
              ) : !isRoundActive ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/40 border-2 border-red-600/60 p-6 text-center">
                  <Lock className="w-12 h-12 text-red-400 mb-2" />
                  <h3 className="text-xl font-extrabold text-white">หมดเวลารอบนี้แล้ว!</h3>
                </div>
              ) : chronoSub === 'CHRONO_SUB2_TRAP' &&
                (chronoPhase === 'TRAP_PLACEMENT' ||
                  chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE') ? (
                /* Sub2 Phase 3: Tactical Allocate (Throw Traps + Activate Shields) */
                <>
                  {activeBrutalEvent && (
                    <div className="rounded-xl bg-red-950/80 border border-red-400 px-3 py-1.5 text-center text-[11px] font-black text-amber-200">
                      {activeBrutalEvent.icon} {activeBrutalEvent.title}: {activeBrutalEvent.ruleSummary}
                    </div>
                  )}

                  <div className="rounded-2xl bg-amber-950/70 border-2 border-amber-400 p-3 text-center space-y-2">
                    <div className="text-sm font-black text-amber-300">
                      💣 คลังระเบิดคงเหลือ: {remainingQuota} / {myQuota} ลูก • 🛡️ คลังโล่: {myShieldInv} ใบ
                    </div>

                    {/* Shield Activation Control */}
                    <div className="flex items-center justify-between gap-2 bg-black/50 rounded-xl px-3 py-2 border border-sky-500/40">
                      <div className="text-left">
                        <div className="text-xs font-black text-sky-300">
                          🛡️ ยกโล่ป้องกันตัวในข้อนี้:
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {isShieldBlockedByRichestEvent
                            ? '👑 หมายหัวคนรวย: ทีมอันดับ #1 ห้ามยกโล่ในรอบนี้!'
                            : round.chronoActiveEvent === 'SHIELD_SHATTER'
                            ? '⚠️ โล่เปราะบาง: หากยกเกิน 1 ใบ โล่จะแตกทั้งหมด!'
                            : 'โล่ 1 ใบ หักล้างระเบิดที่โดนปาใส่ได้ 1 ลูก'}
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
                            <div className="font-extrabold text-sm text-white truncate">
                              {targetTeam.icon} {targetTeam.name}
                            </div>
                            <div className="text-[11px] text-slate-300">
                              เงิน: {targetTeam.coins.toLocaleString()} ฿ • คลัง 💣{targetTrapInv} 🛡️{targetShieldInv}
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
                    loadingText="กำลังส่งแผนรบ..."
                    onClick={() =>
                      placeChronoTraps(
                        selectedTeamId,
                        draftTrapAllocations,
                        draftShieldsToActivate
                      )
                    }
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg shadow-xl active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    💣 ยืนยันปาระเบิด {usedQuota} ลูก & 🛡️ ยกโล่ {draftShieldsToActivate} ใบ
                  </SafeActionButton>
                </>
              ) : chronoSub === 'CHRONO_SUB3_FAST_FINGER' ? (
                /* Sub3: สงครามแย่งปี (Exclusive Realtime Lock) */
                <>
                  <div className="rounded-xl bg-red-950/70 border-2 border-red-400 px-3 py-2 text-center text-xs font-black text-red-100">
                    ⚡ 🪑 เก้าอี้หน้ากระดานเหมือนเดิม + ใครไวใครได้! แตะเลือก 1 ปี (ล็อกทันที) — ตรงเป๊ะ +1,000 ฿ / ห่าง ≤2 ปี +400 ฿
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 my-auto">
                    {allYears.map((yr) => {
                      const claimTid = round.chronoFastFingerClaims?.[String(yr)];
                      const claimTeam = claimTid ? teams[claimTid] : null;
                      return (
                        <SafeActionButton
                          key={yr}
                          type="button"
                          disabled={Boolean(claimTid) || isAnyActionPending}
                          loadingText="กำลังแย่งล็อก..."
                          onClick={() => claimChronoYear(selectedTeamId, yr)}
                          className={`p-3 rounded-2xl border-2 text-center transition-all flex flex-col items-center justify-center ${
                            claimTeam
                              ? 'bg-slate-950 border-red-500/60 opacity-60 cursor-not-allowed'
                              : 'bg-slate-900 hover:bg-amber-500/20 border-amber-400/70 active:scale-95'
                          }`}
                        >
                          <div className="font-mono font-black text-2xl text-white">
                            {unitLabel} {yr}
                          </div>
                          {claimTeam ? (
                            <div className="text-xs font-extrabold text-amber-300 mt-0.5 truncate">
                              🔒 {claimTeam.icon} {claimTeam.name}
                            </div>
                          ) : (
                            <div className="text-[11px] font-bold text-emerald-300 mt-0.5">
                              แตะเพื่อแย่งล็อก!
                            </div>
                          )}
                        </SafeActionButton>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Sub1 & Sub2 จังหวะที่ 2: Timeline Slider */
                <>
                  {chronoSub === 'CHRONO_SUB2_TRAP' && (
                    <div
                      className={`rounded-xl px-3 py-2 text-center text-xs font-black border ${
                        netTraps >= 1
                          ? 'bg-red-950/70 border-red-400 text-red-200'
                          : 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                      }`}
                    >
                      {netTraps === 1
                        ? `⚠️ โดน 1 กับดัก! บังคับเลือกปีเลขคู่ หรือ เลขคี่ (ฝ่าสำเร็จรับรางวัล x2!)`
                        : netTraps >= 2
                        ? `⚠️ โดนกับดัก ${netTraps} ลูก! เลื่อนได้ทีละ ${step} ปี (ฝ่าสำเร็จรับรางวัล x2!)`
                        : '🛡️ ปลอดภัยจากกับดัก! เลื่อนได้ปกติทีละ 1 ปี'}
                    </div>
                  )}

                  {isParityTrap && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDraftParity('EVEN')}
                        className={`py-2.5 rounded-xl font-black text-sm border-2 transition ${
                          draftParity === 'EVEN'
                            ? 'bg-amber-400 text-black border-white'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        🔢 บังคับปีเลขคู่ (Even)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftParity('ODD')}
                        className={`py-2.5 rounded-xl font-black text-sm border-2 transition ${
                          draftParity === 'ODD'
                            ? 'bg-amber-400 text-black border-white'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        🔣 บังคับปีเลขคี่ (Odd)
                      </button>
                    </div>
                  )}

                  <div className="rounded-3xl bg-black/80 border-2 border-amber-500/60 p-5 text-center space-y-4 my-auto">
                    <div className="text-xs font-mono text-amber-400 uppercase">
                      แถบเลื่อนเลือกปี ({unitLabel}) • ช่วง {minY} – {maxY} • ขยับทีละ {step} ปี
                    </div>
                    <div className="text-5xl font-mono font-black text-white tracking-wider">
                      {unitLabel} {clampedSliderYear}
                    </div>

                    <input
                      type="range"
                      min={sliderMin}
                      max={sliderMax}
                      step={step}
                      value={clampedSliderYear}
                      onChange={(e) => setDraftSliderYear(Number(e.target.value))}
                      className="w-full h-3 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
                    />

                    <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                      <span>{sliderMin}</span>
                      <span>{sliderMax}</span>
                    </div>

                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.max(sliderMin, clampedSliderYear - step))
                        }
                        className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono font-black text-base text-white active:scale-95"
                      >
                        -{step} ปี
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSliderYear(Math.min(sliderMax, clampedSliderYear + step))
                        }
                        className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono font-black text-base text-white active:scale-95"
                      >
                        +{step} ปี
                      </button>
                    </div>
                  </div>

                  <SafeActionButton
                    type="button"
                    loadingText="กำลังส่งคำตอบ..."
                    onClick={() => submitTeamAnswer(selectedTeamId, clampedSliderYear)}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 font-black text-lg uppercase tracking-wider shadow-xl active:scale-95 flex items-center justify-center gap-2"
                  >
                    ยืนยันปี {unitLabel} {clampedSliderYear}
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
              <div className="text-center p-6 rounded-3xl bg-slate-900 border border-slate-700 w-full">
                <Lock className="w-12 h-12 text-red-400 mx-auto mb-2" />
                <div className="text-xl font-bold text-white">กระดิ่งถูกล็อกแล้ว</div>
              </div>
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
        {round.status !== 'IDLE' &&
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

            const prepRemainingSec = tf.prepEndsAt
              ? Math.max(0, Math.ceil((tf.prepEndsAt - toyNowMs) / 1000))
              : 0;
            const bufferRemainingSec = tf.bufferEndsAt
              ? Math.max(0, Math.ceil((tf.bufferEndsAt - toyNowMs) / 1000))
              : 0;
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

            const alreadyUsedShuffleQuota = tf.shuffleUsedByTeams.includes(selectedTeamId);
            const roundShuffleTaken = tf.shuffleUsedThisRound;
            const isLast15Sec = actionRemainingSec <= 15;
            const canClickShuffle =
              tf.phase === 'ACTION' &&
              isSpectator &&
              !alreadyUsedShuffleQuota &&
              !roundShuffleTaken &&
              !isLast15Sec &&
              !isAnyActionPending;

            return (
              <div className="flex-1 flex flex-col gap-3">
                {/* Round & Pairings Header */}
                <div className="rounded-2xl bg-slate-900 border-2 border-purple-500/60 p-3">
                  <div className="flex items-center justify-between text-xs font-mono text-purple-300 font-bold mb-1.5">
                    <span>
                      ROUND {tf.roundIndex}/{tf.pairings.length}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-400/50">
                      {isSorting
                        ? '🏃 ทีมจัดเรียง (Sorting)'
                        : isHolding
                        ? '📜 ทีมถือข้อมูล (Holding)'
                        : '👀 ทีมผู้ชม (Spectator)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-2">
                      <div className="text-[10px] text-emerald-300 font-bold">ทีมจัดเรียง</div>
                      <div className="font-black text-white truncate">
                        {teams[sortingTeamId]?.icon} {teams[sortingTeamId]?.name}
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 p-2">
                      <div className="text-[10px] text-amber-300 font-bold">ทีมถือข้อมูล</div>
                      <div className="font-black text-white truncate">
                        {teams[holdingTeamId]?.icon} {teams[holdingTeamId]?.name}
                      </div>
                    </div>
                  </div>
                  {activeDataset && (
                    <div className="mt-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-center">
                      <div className="text-xs font-black text-amber-300">{activeDataset.title}</div>
                      <div className="text-[11px] font-bold text-slate-300">
                        กติกา: {activeDataset.direction}
                      </div>
                    </div>
                  )}
                </div>

                {/* TOPIC_SELECT */}
                {tf.phase === 'TOPIC_SELECT' && (
                  <div className="flex-1 flex flex-col gap-2.5">
                    {isSorting ? (
                      <>
                        <div className="rounded-xl bg-emerald-950/60 border border-emerald-400 p-3 text-center">
                          <div className="text-sm font-black text-emerald-200">
                            🎯 ตาทีมคุณเลือกหัวข้อโจทย์! (เลือกได้ครั้งเดียว)
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          {datasets.map((ds) => {
                            const used = tf.usedDatasetIds.includes(ds.id);
                            return (
                              <SafeActionButton
                                key={ds.id}
                                type="button"
                                disabled={used || isAnyActionPending}
                                loadingText="กำลังเลือกโจทย์..."
                                onClick={() => selectToyFactoryDataset(selectedTeamId, ds.id)}
                                className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                                  used
                                    ? 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-55 cursor-not-allowed'
                                    : 'bg-purple-950/70 hover:bg-purple-900 border-purple-400 text-white active:scale-[0.98]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-black text-sm">{ds.title}</span>
                                  {used && (
                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold">
                                      ใช้แล้ว
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-amber-300 font-bold mt-0.5">
                                  {ds.direction}
                                </div>
                              </SafeActionButton>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-slate-700 p-6 text-center">
                        <div className="text-3xl mb-2 animate-bounce">🎲</div>
                        <h3 className="text-lg font-black text-white">
                          รอทีมจัดเรียง ({teams[sortingTeamId]?.name}) เลือกหัวข้อ...
                        </h3>
                      </div>
                    )}
                  </div>
                )}

                {/* PREP_10S (20s Window) / ACTION / SHUFFLE_BUFFER_10S */}
                {(tf.phase === 'PREP_10S' ||
                  tf.phase === 'ACTION' ||
                  tf.phase === 'SHUFFLE_BUFFER_10S') &&
                  (() => {
                    const isPeekWindowOpen = isToyFactoryPeekWindowOpen(
                      tf.phase,
                      toyNowMs,
                      tf.prepEndsAt,
                      tf.bufferEndsAt
                    );
                    const canMountSecretItems = shouldMountToyFactoryItems({
                      phase: tf.phase,
                      nowMs: toyNowMs,
                      prepEndsAt: tf.prepEndsAt,
                      bufferEndsAt: tf.bufferEndsAt,
                      isHoldingReveal: isHoldingToyReveal,
                      isWindowFocused,
                    });
                    const activePeekSeconds =
                      tf.phase === 'PREP_10S' ? prepRemainingSec : bufferRemainingSec;

                    return (
                      <div
                        className="flex-1 flex flex-col gap-3 select-none"
                        onContextMenu={(e) => e.preventDefault()}
                        style={{
                          WebkitTouchCallout: 'none',
                          WebkitUserSelect: 'none',
                          userSelect: 'none',
                        }}
                      >
                        {isHolding && (
                          <>
                            {tf.phase === 'PREP_10S' && (
                              <div
                                className={`rounded-2xl border-2 border-black p-3 text-center font-black transition-all ${
                                  prepRemainingSec > 0
                                    ? 'bg-amber-500 text-black'
                                    : 'bg-red-950 text-red-200 border-red-500'
                                }`}
                              >
                                {prepRemainingSec > 0
                                  ? `⏱️ เตรียมความพร้อม 20 วินาที! จำโพยของตัวเอง (${prepRemainingSec} วิ)`
                                  : '🔒 หมดเวลาดูโพย 20 วินาทีแล้ว! ระบบซ่อนข้อมูลอัตโนมัติ'}
                              </div>
                            )}
                            {tf.phase === 'SHUFFLE_BUFFER_10S' && (
                              <div
                                className={`rounded-2xl border-4 border-black p-3 text-center shadow-[0_0_20px_rgba(250,204,21,0.7)] ${
                                  bufferRemainingSec > 0
                                    ? 'bg-yellow-400 text-black animate-pulse'
                                    : 'bg-red-950 text-red-200 border-red-500'
                                }`}
                              >
                                <div className="text-base font-black">
                                  ⚡ โดน SHUFFLE! สลับคนถือข้อมูลแล้ว!
                                </div>
                                <div className="text-xs font-extrabold mt-0.5">
                                  {bufferRemainingSec > 0
                                    ? `รีบเช็กข้อมูลใหม่ของตัวเองภายใน ${bufferRemainingSec} วินาที!`
                                    : '🔒 หมดเวลา Buffer แล้ว! ระบบซ่อนข้อมูลอัตโนมัติ'}
                                </div>
                              </div>
                            )}

                            {isPeekWindowOpen ? (
                              <>
                                {/* Hold-to-Reveal Anti-Screenshot Button */}
                                <button
                                  type="button"
                                  onContextMenu={(e) => e.preventDefault()}
                                  onPointerDown={() => setIsHoldingToyReveal(true)}
                                  onPointerUp={() => setIsHoldingToyReveal(false)}
                                  onPointerLeave={() => setIsHoldingToyReveal(false)}
                                  onPointerCancel={() => setIsHoldingToyReveal(false)}
                                  onTouchStart={() => setIsHoldingToyReveal(true)}
                                  onTouchEnd={() => setIsHoldingToyReveal(false)}
                                  onTouchCancel={() => setIsHoldingToyReveal(false)}
                                  className={`w-full py-4 px-4 rounded-2xl border-4 border-black font-black text-base shadow-[4px_4px_0px_#000] transition-all select-none ${
                                    canMountSecretItems
                                      ? 'bg-emerald-500 text-slate-950 scale-[0.99]'
                                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950 animate-pulse'
                                  }`}
                                >
                                  {canMountSecretItems
                                    ? `👁️ กำลังเปิดดูโพยลับ (${activePeekSeconds} วิ) — ปล่อยนิ้วเพื่อซ่อนทันที`
                                    : `👆 กดค้างไว้เพื่อเปิดดูโพยลับ (Hold to Peek • ${activePeekSeconds} วิ)`}
                                </button>

                                {canMountSecretItems ? (
                                  <div
                                    className="space-y-2 overflow-y-auto max-h-[380px] pr-1 select-none"
                                    onContextMenu={(e) => e.preventDefault()}
                                  >
                                    {tf.assignments.map((a, idx) => (
                                      <div
                                        key={`${a.itemId}-${idx}`}
                                        className={`rounded-2xl p-3 border-2 transition-all ${
                                          a.changedOnShuffle
                                            ? 'bg-yellow-400/20 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.45)]'
                                            : a.isMystery
                                            ? 'bg-purple-950/70 border-purple-400'
                                            : 'bg-slate-900 border-slate-700'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-sm font-black text-amber-300">
                                            👤 {a.memberName}
                                          </span>
                                          {a.changedOnShuffle && (
                                            <span className="px-2 py-0.5 rounded bg-yellow-400 text-black text-[10px] font-black">
                                              🔄 สลับใหม่!
                                            </span>
                                          )}
                                        </div>
                                        <div className="mt-1 text-base font-black text-white">
                                          {a.isMystery ? '❓ ??? (ตัวปริศนา)' : a.label}
                                        </div>
                                        {a.isMystery && (
                                          <div className="mt-1 text-xs font-bold text-purple-200 bg-purple-900/60 rounded-lg px-2.5 py-1.5">
                                            💡 คำใบ้: {a.mysteryClue || 'ไม่มีคำใบ้'}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-950 border-2 border-amber-500/50 p-6 text-center gap-2">
                                    <div className="text-4xl">🛡️</div>
                                    <div className="text-base font-black text-amber-300">
                                      โหมดป้องกันการแคปหน้าจอ (Anti-Screenshot Shield)
                                    </div>
                                    <p className="text-xs text-slate-300 leading-relaxed">
                                      กดปุ่มสีทองด้านบนค้างไว้เพื่อดูข้อมูลของสมาชิกในทีม • ทันทีที่ปล่อยนิ้วหรือหมดเวลา 20 วินาที ข้อมูลจะถูกลบออกจากหน้าจอทันที!
                                    </p>
                                  </div>
                                )}
                              </>
                            ) : (
                              /* Auto-Hidden & Completely Unmounted from DOM once 20s timer hits 0 or during ACTION phase */
                              <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-950 border-4 border-rose-500/80 p-6 text-center gap-3 shadow-xl">
                                <Lock className="w-14 h-14 text-rose-400 animate-pulse" />
                                <h3 className="text-xl font-black text-white">
                                  🔒 ข้อมูลโพยลับถูกซ่อนแล้ว!
                                </h3>
                                <p className="text-sm font-bold text-amber-300 leading-relaxed">
                                  หมดเวลาดูโพยแล้ว — ห้ามดูหน้าจอ! ใช้ความจำของคุณในการตอบคำถามเพื่อนทีมจัดเรียงเท่านั้น!
                                </p>
                              </div>
                            )}
                          </>
                        )}

                        {isSorting && (
                          <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-emerald-950/40 border-2 border-emerald-500/60 p-5 text-center gap-3">
                            <div className="text-4xl">
                              {tf.phase === 'SHUFFLE_BUFFER_10S' ? '⏸️' : '🏃'}
                            </div>
                            <h3 className="text-xl font-black text-white">
                              {tf.phase === 'PREP_10S'
                                ? `เตรียมพร้อม! เริ่มใน ${prepRemainingSec} วิ`
                                : tf.phase === 'SHUFFLE_BUFFER_10S'
                                ? `หยุดถาม! ทีมถือข้อมูลโดน SHUFFLE (${bufferRemainingSec} วิ)`
                                : 'ตะโกนถามเพื่อน แล้ววิ่งไปเรียงลำดับหน้าเวที!'}
                            </h3>
                            <p className="text-xs text-emerald-200 font-semibold">
                              ห้ามเดินไปแอบดูมือถือทีมถือข้อมูล! ฟังคำตอบจากปากเพื่อนเท่านั้น
                            </p>
                          </div>
                        )}

                        {isSpectator && (
                          <div className="flex-1 flex flex-col justify-between gap-3">
                            <div className="rounded-2xl bg-slate-900 border border-slate-700 p-4 text-center">
                              <div className="text-xs font-bold text-slate-300">
                                {tf.phase === 'PREP_10S'
                                  ? `เตรียมพร้อม... (${prepRemainingSec} วิ)`
                                  : tf.phase === 'SHUFFLE_BUFFER_10S'
                                  ? `⏸️ SHUFFLE ทำงาน! พักเบรก ${bufferRemainingSec} วินาที`
                                  : 'จับจังหวะดีๆ แล้วกดปุ่ม SHUFFLE เพื่อสลับคนถือข้อมูล!'}
                              </div>
                            </div>

                            <SafeActionButton
                              type="button"
                              disabled={!canClickShuffle}
                              loadingText="กำลังส่ง SHUFFLE..."
                              onClick={() => triggerToyFactoryShuffle(selectedTeamId)}
                              className={`flex-1 min-h-[150px] rounded-3xl border-4 border-black p-6 flex flex-col items-center justify-center gap-2 font-black transition-all ${
                                canClickShuffle
                                  ? 'bg-red-600 hover:bg-red-500 active:scale-95 text-white shadow-[6px_6px_0px_#000] animate-pulse'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-75'
                              }`}
                            >
                              <span className="text-4xl">🔀</span>
                              <span className="text-2xl">SHUFFLE! สลับคนถือ</span>
                              <span className="text-xs font-bold">
                                {alreadyUsedShuffleQuota
                                  ? 'ทีมคุณใช้สิทธิ์ครบแล้ว (1 ครั้ง/เกม)'
                                  : roundShuffleTaken
                                  ? 'รอบนี้มีทีมกด SHUFFLE ไปแล้ว'
                                  : isLast15Sec
                                  ? 'ล็อกปุ่มอัตโนมัติใน 15 วินาทีสุดท้าย!'
                                  : tf.phase !== 'ACTION'
                                  ? 'กดได้เฉพาะช่วงเวลา Action เท่านั้น'
                                  : 'กดได้ 1 ครั้งตลอดทั้งเกม!'}
                              </span>
                            </SafeActionButton>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* REVEAL_JUDGE */}
                {tf.phase === 'REVEAL_JUDGE' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-amber-400/60 p-6 text-center gap-2">
                    <div className="text-4xl">🔍</div>
                    <h3 className="text-xl font-black text-amber-300">
                      {round.status === 'REVEALED'
                        ? 'สรุปผลรอบนี้เรียบร้อย!'
                        : 'กำลังตรวจคำตอบทีละใบที่จอใหญ่!'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      ดูผลเฉลยและคะแนน Holy Coins บนจอโปรเจกเตอร์
                    </p>
                  </div>
                )}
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
            round.lastMan.phase === 'PART2_CLUE') &&
          (() => {
            const lms = round.lastMan;
            const myState = lms.teamStates[selectedTeamId];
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

            const latestAction = lms.killFeed && lms.killFeed.length > 0 ? lms.killFeed[0] : null;

            return (
              <div className="flex-1 flex flex-col gap-3">
                {/* Single Live Action Toast Banner (One at a time, High Contrast) */}
                {latestAction && (
                  <div
                    key={latestAction.id}
                    className="rounded-2xl bg-black border-2 border-amber-400 px-3.5 py-2.5 shadow-[0_0_20px_rgba(245,158,11,0.3)] flex items-center gap-2.5"
                  >
                    <span className="text-2xl shrink-0">{latestAction.icon}</span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono font-black text-amber-400 uppercase tracking-wider">
                        ⚡ LIVE ACTION
                      </div>
                      <div className="text-sm font-black text-white leading-snug">
                        {latestAction.message}
                      </div>
                    </div>
                  </div>
                )}

                {/* Status Bar: Hearts, Zone, Shields, Jetpacks, Soul Sacrifice */}
                <div className="rounded-2xl bg-slate-950 border-2 border-rose-500/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black">
                      <span className="px-3 py-1 rounded-xl bg-rose-950 border border-rose-500/80 text-rose-200 text-base">
                        {myState.isGhost ? '👻 สถานะวิญญาณ' : `❤️ ${myState.hearts}/4 ดวง`}
                      </span>
                      {!myState.isGhost && isPart1 && (
                        <span
                          className={`px-3 py-1 rounded-xl text-xs font-black ${
                            myState.inKillingFloor
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-600 text-slate-950'
                          }`}
                        >
                          {myState.inKillingFloor ? '💀 ลานประหาร' : '🛡️ โซนปลอดภัย'}
                        </span>
                      )}
                      {lms.phase.startsWith('PART2_') && (
                        <span className="px-3 py-1 rounded-xl bg-amber-400 text-black text-sm font-black">
                          🪜 ขั้น {myState.step}/25
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      {myState.mirrorShield && (
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-black">
                          🪞 โล่กระจก
                        </span>
                      )}
                      {myState.jetpacks > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-black font-black">
                          🚀 x{myState.jetpacks}
                        </span>
                      )}
                    </div>
                  </div>

                  {isPart1 && !myState.isGhost && myState.hearts > 1 && (
                    <SafeActionButton
                      type="button"
                      disabled={isAnyActionPending}
                      loadingText="กำลังขายวิญญาณ..."
                      onClick={() => lmsSoulSacrifice(selectedTeamId)}
                      className="w-full py-2.5 rounded-xl bg-rose-950 hover:bg-rose-900 border-2 border-rose-500 text-rose-100 font-black text-xs flex items-center justify-center gap-1.5"
                    >
                      💔 ขายวิญญาณ (-1 ❤️ แลกเงินสด +500 ฿)
                    </SafeActionButton>
                  )}

                  {myCurse && (
                    <div className="rounded-xl bg-purple-950 border-2 border-purple-400 p-2.5 text-center animate-pulse">
                      <div className="text-sm font-black text-yellow-300">
                        {myCurse.icon} ทีมคุณติดคำสาป: {myCurse.name}
                      </div>
                      <div className="text-xs text-purple-100 mt-0.5">{myCurse.desc}</div>
                    </div>
                  )}
                </div>

                {/* KRAMPUS_TWIST */}
                {lms.phase === 'KRAMPUS_TWIST' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-black border-4 border-rose-500 p-6 text-center gap-3">
                    <div className="text-6xl animate-bounce">👹</div>
                    <h3 className="text-2xl font-black text-amber-300">
                      THE LAST MAN STANDING
                    </h3>
                    <p className="text-sm font-bold text-slate-100 leading-relaxed">
                      เงิน Holy Coins คือกระสุนและแต้มต่อ! เอาชีวิตรอด 4 รอบ แล้ววิ่งขึ้นบันไดหนีตาย 25 ขั้นเป็นทีมแรกเพื่อคว้าแชมป์!
                    </p>
                  </div>
                )}

                {/* PART1_TRIVIA (High-Contrast Bold Question & Choice Cards) */}
                {lms.phase === 'PART1_TRIVIA' && (
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="rounded-2xl bg-black border-2 border-slate-700 p-4 text-center">
                      <div className="text-base md:text-lg font-black text-white leading-snug">
                        {round.questionText}
                      </div>
                    </div>

                    {mySubmission ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-emerald-950/80 border-4 border-emerald-400 p-6 text-center">
                        <CheckCircle2 className="w-14 h-14 text-emerald-400 mb-2" />
                        <div className="text-2xl font-black text-white">
                          LOCKED IN • [{mySubmission.value}]
                        </div>
                        <div className="text-sm font-bold text-emerald-200 mt-1">
                          รอเฉลยพร้อมกันบนจอใหญ่...
                        </div>
                      </div>
                    ) : pendingSubmission ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/90 border-4 border-amber-400 p-6 text-center gap-2">
                        <Loader2 className="w-12 h-12 text-amber-400 animate-spin" />
                        <div className="text-xl font-black text-white">
                          กำลังส่งคำตอบ [{String(pendingSubmission.payload?.value ?? '...')}]...
                        </div>
                        {pendingSubmission.attempts >= 2 && (
                          <div className="text-xs font-bold text-amber-200 animate-pulse">
                            🔄 กำลังส่งซ้ำอัตโนมัติ (ครั้งที่ {pendingSubmission.attempts})...
                          </div>
                        )}
                      </div>
                    ) : round.status !== 'ACTIVE' ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-red-950/60 border-4 border-red-500 p-6 text-center gap-2">
                        <Lock className="w-12 h-12 text-red-400 mb-1" />
                        <div className="text-xl font-black text-white">
                          🔒 ปิดรับคำตอบแล้ว — รอ Host เฉลย!
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 my-auto">
                        {round.choices.slice(0, 4).map((c) => (
                          <SafeActionButton
                            key={c.key}
                            type="button"
                            loadingText="กำลังส่งคำตอบ..."
                            onClick={() => submitTeamAnswer(selectedTeamId, c.key)}
                            className="p-4 rounded-2xl bg-black hover:bg-slate-900 active:scale-[0.98] border-[3px] border-amber-400 text-left flex items-center gap-3.5 shadow-lg"
                          >
                            <span className="w-11 h-11 rounded-xl bg-amber-400 text-black font-mono font-black text-xl flex items-center justify-center shrink-0">
                              {c.key}
                            </span>
                            <span className="font-black text-base md:text-lg text-white leading-snug">
                              {c.label}
                            </span>
                          </SafeActionButton>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_TRIVIA_REVEAL */}
                {lms.phase === 'PART1_TRIVIA_REVEAL' && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-slate-700 p-6 text-center gap-2">
                    <div className="text-4xl">{myState.inKillingFloor ? '💀' : '🛡️'}</div>
                    <h3 className="text-xl font-black text-white">
                      {myState.isGhost
                        ? 'คุณเป็นวิญญาณ รอช่วงที่ 2!'
                        : myState.inKillingFloor
                        ? 'คุณร่วงลงลานประหาร!'
                        : 'คุณรอดอยู่โซนปลอดภัย! (+250 ฿)'}
                    </h3>
                  </div>
                )}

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
                            .filter((tid) => !lms.teamStates[tid].isGhost && !lms.teamStates[tid].inKillingFloor)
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
                                  const ts = lms.teamStates[tid];
                                  if (ts.isGhost) return false;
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
                                    {teams[tid].icon} {teams[tid].name} ({lms.teamStates[tid].hearts} ❤️)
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
                                ? active.some((tid) => !lms.teamStates[tid].isGhost && lms.teamStates[tid].inKillingFloor)
                                : item.needsTarget === 'RIVAL_LIVING'
                                ? active.some((tid) => tid !== selectedTeamId && !lms.teamStates[tid].isGhost)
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
                                className={`w-full rounded-2xl p-3 border-2 text-left transition-all ${
                                  disabled
                                    ? 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-60 cursor-not-allowed'
                                    : 'bg-slate-900 hover:bg-purple-950/60 border-purple-500/70 text-white active:scale-[0.98]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-black text-sm">
                                    {item.icon} {item.name}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-mono text-xs font-black">
                                      {item.price} ฿
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px] font-bold">
                                      เหลือ {stockLeft}
                                    </span>
                                  </div>
                                </div>
                                <div className="text-[11px] text-slate-300 mt-1">{item.description}</div>
                              </SafeActionButton>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* PART1_MINIGAME */}
                {lms.phase === 'PART1_MINIGAME' && (
                  <div className="flex-1 flex flex-col justify-center gap-3">
                    {lms.part1Round === 1 && !myState.inKillingFloor && !myState.isGhost && (
                      <div className="rounded-3xl bg-purple-950/70 border-2 border-purple-400 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-amber-300">
                          🍷 วางยาพิษใส่ถ้วย (เลือกได้ 1–2 ใบ)
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5">
                          {[1, 2, 3, 4].map((num) => {
                            const picked = lmsPoisonPicks.includes(num);
                            return (
                              <SafeActionButton
                                key={num}
                                type="button"
                                disabled={isAnyActionPending}
                                cooldownMs={350}
                                showSpinner={false}
                                onClick={() => {
                                  const next = picked
                                    ? lmsPoisonPicks.filter((x) => x !== num)
                                    : lmsPoisonPicks.length < 2
                                    ? [...lmsPoisonPicks, num]
                                    : [lmsPoisonPicks[1], num];
                                  setLmsPoisonPicks(next);
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'POISON_SET',
                                    chalices: next,
                                  });
                                }}
                                className={`py-4 rounded-2xl border-2 font-black text-base ${
                                  picked
                                    ? 'bg-purple-600 border-yellow-300 text-white'
                                    : 'bg-slate-900 border-slate-700 text-slate-300'
                                }`}
                              >
                                🍷 ถ้วย #{num}
                              </SafeActionButton>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 1 && myState.inKillingFloor && !myState.isGhost && (
                      <div className="rounded-3xl bg-red-950/70 border-2 border-red-500 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-white">
                          🍷 เลือกหยิบถ้วยดื่มเอาชีวิตรอด!
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5">
                          {[1, 2, 3, 4].map((num) => {
                            const picked = lms.chalicePicks[selectedTeamId] === num;
                            return (
                              <SafeActionButton
                                key={num}
                                type="button"
                                disabled={isAnyActionPending}
                                showSpinner={false}
                                onClick={() =>
                                  lmsMinigameAction(selectedTeamId, {
                                    subType: 'CHALICE_PICK',
                                    chalice: num,
                                  })
                                }
                                className={`py-4 rounded-2xl border-2 font-black text-base ${
                                  picked
                                    ? 'bg-amber-500 border-black text-black'
                                    : 'bg-slate-900 border-slate-700 text-white'
                                }`}
                              >
                                🍷 ดื่มถ้วย #{num}
                              </SafeActionButton>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 2 && myState.inKillingFloor && !myState.isGhost && (
                      <div className="rounded-3xl bg-slate-900 border-2 border-amber-400 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-amber-300">
                          🤝 หักหลังแบ่งสมบัติ (Split or Steal)
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending}
                            loadingText="กำลังส่งคำตอบ..."
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, {
                                subType: 'SPLIT_STEAL',
                                choice: 'SPLIT',
                              })
                            }
                            className={`py-4 rounded-2xl border-2 font-black text-base flex items-center justify-center gap-2 disabled:opacity-60 ${
                              lms.splitStealPicks[selectedTeamId] === 'SPLIT'
                                ? 'bg-emerald-500 text-black border-white'
                                : 'bg-emerald-950 text-emerald-200 border-emerald-500'
                            }`}
                          >
                            🤝 จับมือรอดไปด้วยกัน (SPLIT)
                          </SafeActionButton>
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending}
                            loadingText="กำลังส่งคำตอบ..."
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, {
                                subType: 'SPLIT_STEAL',
                                choice: 'STEAL',
                              })
                            }
                            className={`py-4 rounded-2xl border-2 font-black text-base flex items-center justify-center gap-2 disabled:opacity-60 ${
                              lms.splitStealPicks[selectedTeamId] === 'STEAL'
                                ? 'bg-red-600 text-white border-yellow-300'
                                : 'bg-red-950 text-red-200 border-red-500'
                            }`}
                          >
                            🗡️ แทงข้างหลัง! (STEAL +300 ฿)
                          </SafeActionButton>
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 3 && !myState.inKillingFloor && (
                      <div className="rounded-3xl bg-slate-900 border-2 border-rose-500 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-white">
                          🎭 โหวตชี้ชะตาทีมบนลานประหาร!
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending}
                            showSpinner={false}
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, {
                                subType: 'DARE_VOTE',
                                vote: 'SPARE',
                              })
                            }
                            className={`py-4 rounded-2xl border-2 font-black disabled:opacity-60 ${
                              lms.dareVotes[selectedTeamId] === 'SPARE'
                                ? 'bg-emerald-500 text-black border-white'
                                : 'bg-emerald-950 text-emerald-200 border-emerald-500'
                            }`}
                          >
                            💚 ไว้ชีวิต
                          </SafeActionButton>
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending}
                            showSpinner={false}
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, {
                                subType: 'DARE_VOTE',
                                vote: 'EXECUTE',
                              })
                            }
                            className={`py-4 rounded-2xl border-2 font-black disabled:opacity-60 ${
                              lms.dareVotes[selectedTeamId] === 'EXECUTE'
                                ? 'bg-red-600 text-white border-yellow-300'
                                : 'bg-red-950 text-red-200 border-red-500'
                            }`}
                          >
                            💀 ประหาร (-1 ❤️)
                          </SafeActionButton>
                        </div>
                      </div>
                    )}

                    {lms.part1Round === 4 && myState.inKillingFloor && !myState.isGhost && (
                      <div className="rounded-3xl bg-slate-900 border-2 border-orange-500 p-5 text-center space-y-3">
                        <h3 className="text-lg font-black text-amber-300">
                          🎲 ทอยเต๋าวัดดวงแข่ง Krampus!
                        </h3>
                        {lms.teamDiceRolls[selectedTeamId] ? (
                          <div className="text-5xl font-black text-white">
                            🎲 {lms.teamDiceRolls[selectedTeamId]}
                          </div>
                        ) : (
                          <SafeActionButton
                            type="button"
                            disabled={isAnyActionPending}
                            loadingText="กำลังทอยเต๋า..."
                            onClick={() =>
                              lmsMinigameAction(selectedTeamId, { subType: 'DEATH_DICE' })
                            }
                            className="w-full py-5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-black font-black text-xl border-4 border-black flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            🎲 กดทอยลูกเต๋า!
                          </SafeActionButton>
                        )}
                      </div>
                    )}

                    {((lms.part1Round !== 1 && lms.part1Round !== 3 && !myState.inKillingFloor) ||
                      (lms.part1Round === 3 && myState.inKillingFloor) ||
                      myState.isGhost) && (
                      <div className="rounded-3xl bg-slate-900 border border-slate-700 p-6 text-center text-sm font-bold text-slate-300">
                        👀 ดูเหตุการณ์สดบนหน้าเวทีและจอใหญ่!
                      </div>
                    )}
                  </div>
                )}

                {/* PART1_MINIGAME_REVEAL / PART1_GREED_TAX */}
                {(lms.phase === 'PART1_MINIGAME_REVEAL' || lms.phase === 'PART1_GREED_TAX') && (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border-2 border-amber-400/60 p-6 text-center gap-2">
                    <div className="text-4xl">
                      {lms.phase === 'PART1_GREED_TAX' ? '💸' : '⚖️'}
                    </div>
                    <h3 className="text-xl font-black text-amber-300">
                      {lms.phase === 'PART1_GREED_TAX'
                        ? 'Krampus เก็บภาษีคนงก (>1,000 ฿ หัก 50%)!'
                        : 'เฉลยผลลานประหารบนจอใหญ่แล้ว!'}
                    </h3>
                  </div>
                )}

                {/* PART2: GIANT 3-COLOR BUTTONS + JETPACK (High-Contrast Readability) */}
                {(lms.phase === 'PART2_CLUE' ||
                  lms.phase === 'PART2_QUESTION' ||
                  lms.phase === 'PART2_REVEAL' ||
                  lms.phase === 'CHAMPION') && (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    {!myState.isGhost && myState.jetpacks > 0 && lms.phase !== 'CHAMPION' && (
                      <SafeActionButton
                        type="button"
                        disabled={isAnyActionPending}
                        loadingText="กำลังจุดพลุไอพ่น..."
                        onClick={() => lmsUseJetpack(selectedTeamId)}
                        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-black font-black text-base border-4 border-black shadow-[4px_4px_0px_#000] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        🚀 จุดพลุไอพ่นหนีตาย (+3 ขั้นทันที! เหลือ {myState.jetpacks})
                      </SafeActionButton>
                    )}

                    {lms.phase !== 'CHAMPION' && round.questionText && (
                      <div className="rounded-2xl bg-black border-2 border-amber-400/70 p-4 text-center">
                        <div className="text-base md:text-lg font-black text-white leading-snug">
                          {round.questionText}
                        </div>
                      </div>
                    )}

                    {lms.phase === 'CHAMPION' ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-black border-4 border-amber-400 p-6 text-center">
                        <div className="text-6xl mb-2">🏆</div>
                        <h3 className="text-2xl font-black text-amber-300">
                          แชมป์คือ {teams[lms.winnerTeamId || 'team1']?.icon}{' '}
                          {teams[lms.winnerTeamId || 'team1']?.name}!
                        </h3>
                      </div>
                    ) : mySubmission && lms.phase === 'PART2_QUESTION' ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-emerald-950/80 border-4 border-emerald-400 p-6 text-center">
                        <CheckCircle2 className="w-14 h-14 text-emerald-400 mb-2" />
                        <div className="text-2xl font-black text-white">
                          LOCKED IN • [{mySubmission.value}]
                        </div>
                        <div className="text-sm font-bold text-emerald-200 mt-1">
                          รอเฉลยบนจอใหญ่...
                        </div>
                      </div>
                    ) : pendingSubmission && lms.phase === 'PART2_QUESTION' ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-amber-950/90 border-4 border-amber-400 p-6 text-center gap-2">
                        <Loader2 className="w-12 h-12 text-amber-400 animate-spin" />
                        <div className="text-2xl font-black text-white">
                          กำลังส่งคำตอบ [{String(pendingSubmission.payload?.value ?? '...')}]...
                        </div>
                        {pendingSubmission.attempts >= 2 && (
                          <div className="text-xs font-bold text-amber-200 animate-pulse">
                            🔄 กำลังส่งซ้ำอัตโนมัติ (ครั้งที่ {pendingSubmission.attempts})...
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 grid grid-cols-1 gap-3">
                        {(
                          [
                            {
                              key: 'A',
                              fallback: 'A สีแดง',
                              bg: 'bg-red-600 hover:bg-red-500 text-white border-white/80',
                            },
                            {
                              key: 'B',
                              fallback: 'B สีน้ำเงิน',
                              bg: 'bg-blue-600 hover:bg-blue-500 text-white border-white/80',
                            },
                            {
                              key: 'C',
                              fallback: 'C สีเหลือง',
                              bg: 'bg-yellow-400 hover:bg-yellow-300 text-black border-black',
                            },
                          ] as const
                        ).map((btn) => {
                          const unlocked =
                            lms.phase === 'PART2_QUESTION' && round.status === 'ACTIVE';
                          const choiceObj = round.choices.find((c) => c.key === btn.key);
                          const displayLabel =
                            unlocked && choiceObj?.label
                              ? `${btn.key} • ${choiceObj.label}`
                              : btn.fallback;
                          return (
                            <SafeActionButton
                              key={btn.key}
                              type="button"
                              disabled={!unlocked}
                              loadingText="กำลังส่งคำตอบ..."
                              onClick={() => submitTeamAnswer(selectedTeamId, btn.key)}
                              className={`p-4 rounded-3xl border-4 font-black text-xl md:text-2xl flex items-center justify-center gap-2 shadow-[6px_6px_0px_#000] transition-all ${
                                unlocked
                                  ? `${btn.bg} active:scale-95`
                                  : 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed opacity-70'
                              }`}
                            >
                              {unlocked ? displayLabel : `🔒 ${btn.fallback}`}
                            </SafeActionButton>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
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
    </div>
  );
};
