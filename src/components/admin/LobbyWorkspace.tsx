import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Lock, QrCode, Trophy, Unlock, X } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { getKnocks } from '../../logic/mansionDoor';
import { AdminTabId } from '../../logic/adminFlowLogic';
import { GameStage } from '../../types/game';
import { SafeActionButton } from '../SafeActionButton';
import { ShowDirectorBar } from './ShowDirectorBar';
import { ElfAuctionPanel } from './ElfAuctionPanel';
import {
  ELF_DRAW_MS,
  ELVES,
  getLastElfPrice,
  getTeamsWithoutElf,
  getUnsoldElves,
} from '../../logic/elfAuction';

interface LobbyWorkspaceProps {
  onOpenQr: () => void;
  onJumpToGameTab: (tab: AdminTabId) => void;
}

const WORLD_STAGES: Array<{
  stage: GameStage;
  tab: AdminTabId;
  icon: string;
  title: string;
  desc: string;
}> = [
  {
    stage: 'POLL_MINE',
    tab: 'GAME1',
    icon: '🚪',
    title: 'ห้อง 1: โถงสิบสองประตู',
    desc: 'The Poll Mine (3 ข้อออนไลน์)',
  },
  {
    stage: 'TIMEJINX',
    tab: 'GAME2',
    icon: '⏳',
    title: 'ห้อง 2: โรงหนังผีสิง',
    desc: '2.1 คลาสสิก / 2.2 วงล้อกับดัก / 2.3 เก้าอี้ดนตรี',
  },
  {
    stage: 'QUIXORT',
    tab: 'GAME3',
    icon: '⚙️',
    title: 'ห้อง 3: โรงงานของเล่นต้องสาป',
    desc: 'เรียงลำดับ 12 ชิ้น 4 รอบ + ⚙️ ดับไฟนาฬิกา',
  },
  {
    stage: 'TRIVIA_MURDER',
    tab: 'GAME4',
    icon: '💀',
    title: 'ห้อง 4: ลานประหาร & บันได 25 ขั้น',
    desc: '5 รอบมินิเกมห้ามซ้ำ + ไต่บันไดสู่บัลลังก์ข้า',
  },
];

export const LobbyWorkspace: React.FC<LobbyWorkspaceProps> = ({
  onOpenQr,
  onJumpToGameTab,
}) => {
  const {
    state,
    teamHeartbeats,
    updateTeamProfile,
    resetTeamRostersToDefault,
    setProfileLocked,
    setShowLeaderboardOverlay,
    closeLeaderboardAndReturnToMap,
    startMansionGame,
    runElfAuction,
    getAuthoritativeNow,
    openMansionHall,
    switchEightDoorsSubRound,
    switchChronoSubRound,
    startToyFactoryGame,
    startLastManStandingGame,
  } = useGame();

  const { teams, round, clearedStages = [] } = state;
  const [manualOpen, setManualOpen] = useState(false);
  const [confirmEnterStage, setConfirmEnterStage] = useState(false);
  const drawnAt = state.elfAuction?.phase === 'DRAWING' ? state.elfAuction.drawnAt : null;
  const [isDrawSpinning, setIsDrawSpinning] = useState(false);
  // Holds "open bidding" back until the big screen has landed on the drawn elf.
  useEffect(() => {
    const wait = drawnAt === null ? 0 : drawnAt + ELF_DRAW_MS - getAuthoritativeNow();
    setIsDrawSpinning(wait > 0);
    if (wait <= 0) return;
    const timer = setTimeout(() => setIsDrawSpinning(false), wait);
    return () => clearTimeout(timer);
  }, [drawnAt, getAuthoritativeNow]);
  const regCount = TEAM_ORDER.filter((tid) => teams[tid].isRegistered).length;
  const now = Date.now();
  const sortedByCoins = [...TEAM_ORDER]
    .map((tid) => teams[tid])
    .sort((a, b) => (b.coins !== a.coins ? b.coins - a.coins : b.shields - a.shields));

  const handleLaunchStage = (stage: GameStage, tab: AdminTabId) => {
    setShowLeaderboardOverlay(false);
    if (stage === 'POLL_MINE') {
      switchEightDoorsSubRound('SUB1_SURVIVAL');
    } else if (stage === 'TIMEJINX') {
      switchChronoSubRound('CHRONO_SUB1_CLASSIC');
    } else if (stage === 'QUIXORT') {
      startToyFactoryGame();
    } else if (stage === 'TRIVIA_MURDER') {
      startLastManStandingGame();
    }
    onJumpToGameTab(tab);
  };

  // Chronological Stage 0 Steps
  const isAtCastleFront = round.gameStage === 'WORLD_MAP' && round.introStep === 'MANSION';
  const isAtAuction = round.gameStage === 'WORLD_MAP' && round.introStep === 'AUCTION';
  const isAtHallMap = round.gameStage === 'WORLD_MAP' && !isAtCastleFront && !isAtAuction;
  const isAuctionOver = state.elfAuction?.phase === 'DONE';
  const curStage0Idx = isAtAuction
    ? 0
    : round.gameStage === 'LOBBY'
    ? isAuctionOver
      ? 1
      : 0
    : isAtCastleFront
    ? 2
    : 3;

  const stage0Phases = [
    { id: 'AUCTION', label: '1. ประมูลเอลฟ์' },
    { id: 'LOCK', label: '2. ลงชื่อและล็อกแก๊ง' },
    { id: 'CASTLE', label: '3. หน้าปราสาท 4 มาสคอต' },
    { id: 'HALL', label: '4. เปิดประตูคฤหาสน์' },
  ];

  let nextLabel = '🧝 1. เปิดลานประมูลเอลฟ์';
  let nextAction = () => runElfAuction('START');
  let nextDisabled = false;
  let confirmWarning: string | null = null;

  if (state.showLeaderboardOverlay) {
    // The money page covers the big screen, so closing it is always the next step
    nextLabel = state.isEndOfGameLeaderboard
      ? '🗺️ ปิดตารางคะแนน แล้วกลับแผนที่'
      : '✖️ ปิดตารางคะแนน';
    nextAction = closeLeaderboardAndReturnToMap;
  } else if (round.gameStage === 'LOBBY') {
    if (isAuctionOver && !state.isProfileLocked) {
      nextLabel = '🔒 2. ล็อกรายชื่อแก๊ง';
      nextAction = () => setProfileLocked(true);
      if (regCount < 4) confirmWarning = `ลงทะเบียนแล้ว ${regCount}/4 แก๊ง`;
    } else if (isAuctionOver) {
      nextLabel = '🏰 3. เริ่มเกม (ขึ้นหน้าปราสาท 4 มาสคอต)';
      nextAction = () => startMansionGame();
    }
  } else if (isAtAuction && state.elfAuction) {
    const auction = state.elfAuction;
    const elfName = auction.current ? ELVES[auction.current].name : '';
    if (auction.phase === 'OVERVIEW') {
      nextLabel = '🎲 สุ่มเอลฟ์ตัวแรก';
      nextAction = () => runElfAuction('DRAW');
    } else if (auction.phase === 'DRAWING') {
      nextDisabled = isDrawSpinning;
      nextLabel = isDrawSpinning
        ? '🎲 กำลังสุ่ม...'
        : getTeamsWithoutElf(state).length === 1
        ? `🤝 ยก${elfName}ให้แก๊งสุดท้าย (${getLastElfPrice(state.elfAuction)} ฿)`
        : `🔔 เปิดประมูล${elfName}`;
      nextAction = () => runElfAuction('OPEN');
    } else if (auction.phase === 'BIDDING') {
      nextDisabled = auction.countdownEndsAt !== null;
      nextLabel = nextDisabled ? '⏳ กำลังนับ มีคนบิดจะนับใหม่เอง' : '⏳ นับถอยหลัง 5 วินาที';
      nextAction = () => runElfAuction('COUNTDOWN');
      if (!auction.leader) confirmWarning = 'ยังไม่มีใครบิด ถ้านับจนหมดเอลฟ์จะเลือกแก๊งเอง';
    } else if (auction.phase === 'SOLD') {
      const remaining = getUnsoldElves(auction).length;
      nextLabel = remaining ? `🎲 สุ่มเอลฟ์ตัวต่อไป (เหลือ ${remaining})` : '📜 สรุปว่าใครได้เอลฟ์ตัวไหน';
      nextAction = () => runElfAuction(remaining ? 'DRAW' : 'FINISH');
    } else {
      nextLabel = state.isProfileLocked
        ? '🏰 3. เริ่มเกม (ขึ้นหน้าปราสาท 4 มาสคอต)'
        : '📝 2. ให้เอลฟ์สแกน QR ลงชื่อแก๊ง';
      nextAction = () => runElfAuction('LEAVE');
    }
  } else if (isAtCastleFront) {
    nextLabel = '🚪 4. เปิดประตูคฤหาสน์ (เข้าแผนที่ 4 ห้อง)';
    nextAction = () => openMansionHall();
    const quiet = TEAM_ORDER.filter((tid) => !getKnocks(round, tid));
    if (quiet.length) {
      confirmWarning = `ยังไม่เคาะประตู: แก๊ง ${quiet.map((tid) => teams[tid].number).join(', ')}`;
    }
  } else {
    // At Hall Map: recommend next uncleared room
    const nextRoom =
      WORLD_STAGES.find((st) => !clearedStages.includes(st.stage)) || WORLD_STAGES[0];
    nextLabel = `▶ เข้า${nextRoom.title}`;
    nextAction = () => handleLaunchStage(nextRoom.stage, nextRoom.tab);
  }

  return (
    <div className="space-y-4">
      {/* Cumulative Scoreboard Popup Control Banner */}
      {state.showLeaderboardOverlay && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-emerald-950/80 border-2 border-amber-400 p-4 shadow-[0_0_30px_rgba(245,158,11,0.3)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-400 text-slate-950">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-mono font-black text-amber-300 uppercase">
                  CUMULATIVE SCOREBOARD ACTIVE ON /DISPLAY
                </div>
                <div className="text-sm font-black text-white">
                  กำลังแสดงตารางคะแนนสะสมหลังจบเกม — กดปิดเพื่อกลับแผนที่คฤหาสน์
                </div>
              </div>
            </div>

            <SafeActionButton
              type="button"
              showSpinner={false}
              onClick={closeLeaderboardAndReturnToMap}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shrink-0"
            >
              <X className="w-4 h-4" />
              <span>🗺️ ปิดตารางคะแนน &amp; กลับแผนที่</span>
            </SafeActionButton>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {sortedByCoins.map((t, idx) => (
              <div
                key={t.id}
                className="rounded-xl bg-slate-950/90 border border-amber-500/40 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-mono font-black text-amber-400">#{idx + 1}</span>
                  <span className="text-sm">{t.icon}</span>
                  <span className="text-xs font-black text-white truncate">{t.name}</span>
                </div>
                <span className="font-mono font-black text-xs text-amber-300 shrink-0">
                  {t.coins.toLocaleString()} ฿
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chronological ShowDirectorBar for Stage 0 */}
      <ShowDirectorBar
        phases={stage0Phases.map((p, idx) => ({
          ...p,
          active: idx === curStage0Idx,
          done: idx < curStage0Idx || (isAtHallMap && idx <= 2),
        }))}
        nextLabel={nextLabel}
        onNext={nextAction}
        nextDisabled={nextDisabled}
        confirmWarning={confirmWarning}
        statusBadge={`ลงทะเบียน ${regCount}/4 แก๊ง`}
        extraRight={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenQr}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR 4 แก๊ง</span>
            </button>
            <button
              type="button"
              onClick={() => setProfileLocked(!state.isProfileLocked)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer ${
                state.isProfileLocked
                  ? 'bg-red-950 text-red-200 border-red-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              {state.isProfileLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{state.isProfileLocked ? 'ปลดล็อกแก๊ง' : 'ล็อกแก๊ง'}</span>
            </button>
          </div>
        }
      />

      {(round.gameStage === 'LOBBY' || isAtAuction) && <ElfAuctionPanel />}

      {/* Compact 4-Team Connection & Registration Checklist */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-white">
            📋 สถานะการเชื่อมต่อ &amp; ลงทะเบียน 4 แก๊ง (คลิกเพื่อสลับสถานะลงทะเบียน)
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetTeamRostersToDefault}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
            >
              🔄 คืนค่ารายชื่อตั้งต้น
            </button>
            <span className="text-xs font-mono text-emerald-300 font-bold">
              ผ่านแล้ว {clearedStages.length}/4 ห้อง
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TEAM_ORDER.map((tid) => {
            const t = teams[tid];
            const isReg = Boolean(t.isRegistered);
            const hb = teamHeartbeats[tid];
            const isOnline = typeof hb === 'number' && now - hb <= 15000;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => updateTeamProfile(tid, { isRegistered: !isReg })}
                className={`p-3.5 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                  isReg
                    ? 'bg-emerald-950/60 border-emerald-400 text-white shadow'
                    : 'bg-slate-950/90 border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-black text-amber-400">
                    แก๊ง {t.number} {t.icon}
                  </span>
                  <span className="text-[11px] font-bold">
                    {isOnline ? '🟢 เชื่อมต่อแล้ว' : '🔴 รอเชื่อมต่อ'}
                  </span>
                </div>
                <div className="font-black text-sm text-white truncate">{t.name}</div>
                {(t.elf || t.subGm?.name) && (
                  <div className="text-[11px] font-bold text-amber-300/90 truncate">
                    {t.elf
                      ? `🧝 ${ELVES[t.elf].name}`
                      : `🛡️ Sub-GM (ไม่ลงเล่น): ${t.subGm?.name}`}
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">สมาชิก: {t.roster?.length || 0} คน</span>
                  <span
                    className={`px-2 py-0.5 rounded font-black flex items-center gap-1 ${
                      isReg ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isReg && <CheckCircle2 className="w-3 h-3" />}
                    {isReg ? 'ลงทะเบียนแล้ว' : 'ยังไม่ลง'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Manual Jump Accordion (Emergency Recovery Only) */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-black text-slate-300 hover:bg-slate-800/70 cursor-pointer"
        >
          <span>🔧 ข้ามข้อ / เลือกเข้าห้องด้วยมือ (Manual Jump)</span>
          {manualOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {manualOpen && (
          <div className="p-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-slate-800">
            {WORLD_STAGES.map((st) => {
              const cleared = clearedStages.includes(st.stage);
              const active = round.gameStage === st.stage;
              return (
                <div
                  key={st.stage}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-emerald-950/40 border-emerald-400'
                      : cleared
                      ? 'bg-slate-950/90 border-amber-500/40'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{st.icon}</span>
                      <span className="text-sm font-black text-white truncate">{st.title}</span>
                      {cleared && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400 text-amber-300 text-[10px] font-black shrink-0">
                          ✓
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{st.desc}</p>
                  </div>

                  <SafeActionButton
                    type="button"
                    loadingText="กำลังโหลด..."
                    onClick={() => {
                      if (!confirmEnterStage && round.status === 'ACTIVE') {
                        setConfirmEnterStage(true);
                        return;
                      }
                      setConfirmEnterStage(false);
                      handleLaunchStage(st.stage, st.tab);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-emerald-600 text-white border border-slate-700 font-black text-xs shrink-0 transition"
                  >
                    {active ? 'กำลังเล่น ➔' : 'เข้าห้องนี้'}
                  </SafeActionButton>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
