import React, { useEffect, useRef, useState } from 'react';
import { KrampusGameState, TeamId } from '../types/game';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import { TEAM_ORDER } from '../data/initialData';
import { KRAMPUS_SPRITES } from '../utils/krampusSprites';

interface SabotageEventData {
  key: string;
  teamId: TeamId | 'KRAMPUS';
  headline: string;
  subline: string;
  accentColor: string;
}

const TEAM_COLORS: Record<TeamId, string> = {
  team1: '#FCA5A5',
  team2: '#6EE7B7',
  team3: '#FDE68A',
  team4: '#7DD3FC',
};

function getTeamCharSrc(teamNumber: number): string {
  const slot = ((Math.max(1, teamNumber) - 1) % 4) + 1;
  return `/art/char-${slot}.png`;
}

/**
 * Dramatic Center-Stage Saboteur / Prankster Pop-Up ("ทีมที่แกล้งเด้งใหญ่ๆ")
 * Watches Game 3 Clock Blackout, Game 2 Trap attacks, and Game 4 Curses / Misery Pulls
 * without adding extra fields to the < 3KB STATE_SYNC payload.
 */
export const SaboteurPopUpOverlay: React.FC<{ state: KrampusGameState }> = ({ state }) => {
  const [activePopup, setActivePopup] = useState<SabotageEventData | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { round, teams, krampusAlertMessage } = state;

  const triggerPopup = (data: SabotageEventData) => {
    if (seenKeysRef.current.has(data.key)) return;
    seenKeysRef.current.add(data.key);
    setActivePopup(data);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setActivePopup(null);
      timerRef.current = null;
    }, 3600);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // 1. Game 3 Clock Blackout Sabotage
  useEffect(() => {
    const tf = round.toyFactory;
    if (
      round.gameStage === 'QUIXORT' &&
      tf &&
      tf.lastBlackoutTeamId &&
      typeof tf.blackoutEndAt === 'number' &&
      Date.now() < tf.blackoutEndAt
    ) {
      const tid = tf.lastBlackoutTeamId;
      const isKrampus = tid === 'KRAMPUS';
      triggerPopup({
        key: `g3-blackout:${round.id}:${tf.roundIndex}:${tid}:${tf.blackoutEndAt}`,
        teamId: tid,
        headline: isKrampus
          ? '😈 ข้าดับไฟเองก็ได้!'
          : `😈 ${getDisplayTeamLabel(teams[tid], tid)} ดับไฟนาฬิกา!`,
        subline: isKrampus
          ? 'มัวแต่เรียงกันหมด ไม่มีใครดับไฟเลยรึ มืดไป 20 วิเลย~'
          : 'มืดไป 20 วิ ฮ่าๆ เวลาเหลือเท่าไหร่ ข้าไม่บอกหรอก~',
        accentColor: isKrampus ? '#F6C76A' : TEAM_COLORS[tid],
      });
    }
  }, [
    round.gameStage,
    round.id,
    round.toyFactory?.roundIndex,
    round.toyFactory?.lastBlackoutTeamId,
    round.toyFactory?.blackoutEndAt,
    teams,
  ]);

  // 2. Game 2 Trap Attack & Game 4 Curse / Sabotage Alerts
  useEffect(() => {
    if (!krampusAlertMessage) return;
    const msg = krampusAlertMessage;
    const isSabotage =
      msg.includes('ปา') ||
      msg.includes('คำสาป') ||
      msg.includes('ลาก') ||
      msg.includes('แกล้ง') ||
      msg.includes('ดับไฟ') ||
      msg.includes('ระเบิด');
    if (!isSabotage) return;

    // Detect Team 1..4 mentioned in the alert
    let matchedTid: TeamId | null = null;
    for (const tid of TEAM_ORDER) {
      const t = teams[tid];
      if (
        msg.includes(`Team ${t.number}`) ||
        msg.includes(`ทีม ${t.number}`) ||
        msg.includes(getDisplayTeamLabel(t, tid))
      ) {
        matchedTid = tid;
        break;
      }
    }
    if (!matchedTid) return;
    const team = teams[matchedTid];
    triggerPopup({
      key: `alert:${round.id}:${msg}`,
      teamId: matchedTid,
      headline: `😈 ${getDisplayTeamLabel(team, matchedTid)} ป่วนสนาม!`,
      subline: msg,
      accentColor: TEAM_COLORS[matchedTid],
    });
  }, [krampusAlertMessage, round.id, teams]);

  if (!activePopup) return null;

  const popupTeamId = activePopup.teamId;
  const charSrc =
    popupTeamId === 'KRAMPUS'
      ? KRAMPUS_SPRITES.lantern
      : getTeamCharSrc(teams[popupTeamId]?.number ?? 1);
  const charAlt =
    popupTeamId === 'KRAMPUS' ? 'ครามปุส' : getDisplayTeamLabel(teams[popupTeamId], popupTeamId);

  return (
    <div
      onClick={() => setActivePopup(null)}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/72 backdrop-blur-sm p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-2xl w-full rounded-[2.2rem] bg-gradient-to-b from-[#4A0E17] via-[#2A080E] to-[#120D0D] border-4 border-[#F6C76A] px-8 py-7 text-center shadow-[0_0_80px_rgba(246,199,106,0.55)] cursor-default"
        style={{
          animation: 'mn-turn-char 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        }}
      >
        <div className="inline-block px-4 py-1 rounded-full bg-[#F6C76A] text-[#1A0F0A] font-black text-xs md:text-sm uppercase tracking-wider mb-3 shadow">
          ⚡ SABOTAGE ALERT!
        </div>

        <div className="flex justify-center my-2">
          <img
            src={charSrc}
            alt={charAlt}
            className="h-44 md:h-56 w-auto object-contain"
            style={{
              filter: `drop-shadow(0 0 28px ${activePopup.accentColor})`,
            }}
          />
        </div>

        <h2
          className="text-3xl md:text-5xl font-black leading-tight mt-2"
          style={{
            color: activePopup.accentColor,
            fontFamily: "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif",
            textShadow: '0 3px 12px rgba(0,0,0,0.95)',
          }}
        >
          {activePopup.headline}
        </h2>

        <p className="mt-3 rounded-2xl bg-[#F3E8D2] text-[#1E1610] border-2 border-[#C89D54] px-5 py-3 text-base md:text-xl font-extrabold leading-snug shadow-inner">
          {activePopup.subline}
        </p>
      </div>
    </div>
  );
};
