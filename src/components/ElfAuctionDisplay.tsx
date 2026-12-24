import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { ElfAuctionState, ElfId, TeamId } from '../types/game';
import { TEAM_ORDER } from '../data/initialData';
import { getDisplayTeamLabel } from '../logic/adminFlowLogic';
import {
  ELF_BID_STEP,
  ELF_BUDGET,
  ELF_DRAW_MS,
  ELF_ORDER,
  ELF_START_PRICE,
  ELVES,
  getElfLeftover,
  getUnsoldElves,
} from '../logic/elfAuction';
import { computeSecondsLeft } from '../logic/syncLogic';
import { ELF_AUCTION_LABEL } from '../logic/stageNames';
import { soundFX } from '../utils/sound';
import { ElfPortrait } from './ElfPortrait';
import '../styles/elfAuction.css';

/** Re-renders with the shared clock while `active`, so every screen counts the same seconds. */
function useClock(active: boolean): number {
  const { getAuthoritativeNow } = useGame();
  const [now, setNow] = useState(() => getAuthoritativeNow());
  useEffect(() => {
    if (!active) return;
    setNow(getAuthoritativeNow());
    const id = setInterval(() => setNow(getAuthoritativeNow()), 80);
    return () => clearInterval(id);
  }, [active, getAuthoritativeNow]);
  return now;
}

/** Which elf the lantern is over: quick hops that slow down and stop on the drawn one. */
function getLitElf(auction: ElfAuctionState, now: number): { elf: ElfId | null; landed: boolean } {
  const pool = getUnsoldElves(auction);
  const { current, drawnAt } = auction;
  if (!current || drawnAt === null) return { elf: null, landed: false };
  const t = Math.min(1, Math.max(0, (now - drawnAt) / ELF_DRAW_MS));
  if (t >= 1 || pool.length === 1) return { elf: current, landed: true };
  const hops = pool.length * 5;
  const hop = Math.floor(hops * (1 - Math.pow(1 - t, 2.4)));
  const first = pool.indexOf(current) + pool.length - (hops % pool.length);
  return { elf: pool[(first + hop) % pool.length], landed: false };
}

const NightScene: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1920 1080"
    preserveAspectRatio="xMidYMax slice"
    className="absolute inset-0 w-full h-full"
  >
    <defs>
      <linearGradient id="elf-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0c1220" />
        <stop offset="0.7" stopColor="#26304a" />
        <stop offset="1" stopColor="#4a4560" />
      </linearGradient>
      <radialGradient id="elf-lamp" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffd98a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </radialGradient>
      <path id="elf-pine" d="M0-300l70 110H38l58 90H56l70 100H-126l70-100h-40l58-90h-32z" />
    </defs>
    <rect width="1920" height="1080" fill="url(#elf-sky)" />
    <circle cx="1770" cy="140" r="66" fill="#f4e6c2" opacity="0.9" />
    <path d="M0 720q420-190 900-60t1020-90v510H0z" fill="#2b3450" />
    <g fill="#18233a">
      <use href="#elf-pine" x="90" y="800" />
      <use href="#elf-pine" x="290" y="770" />
      <use href="#elf-pine" x="1650" y="770" />
      <use href="#elf-pine" x="1850" y="810" />
    </g>
    <path d="M0 800q480-70 960-30t960 0v310H0z" fill="#c9cfdc" />
    <path d="M0 850q520-60 1000-20t920 0v250H0z" fill="#e6e6e8" />
    <circle cx="960" cy="560" r="620" fill="url(#elf-lamp)" />
  </svg>
);

const TeamFace: React.FC<{ teamId: TeamId; className: string }> = ({ teamId, className }) => (
  <img src={`/art/char-${teamId.replace('team', '')}.png`} alt="" className={className} />
);

/** Projector: the elf auction in the snow outside the castle. */
export const ElfAuctionDisplay: React.FC = () => {
  const { state } = useGame();
  const auction = state.elfAuction;
  const { teams } = state;
  const isDrawing = auction?.phase === 'DRAWING';
  const endsAt = auction?.countdownEndsAt ?? null;
  const now = useClock(isDrawing || endsAt !== null);
  const lit = auction && isDrawing ? getLitElf(auction, now) : null;
  const seconds = endsAt === null ? null : computeSecondsLeft(endsAt, now);

  const lastPriceRef = useRef(0);
  const price = auction?.phase === 'BIDDING' ? auction.price : 0;
  useEffect(() => {
    if (lit?.elf && !lit.landed) soundFX.playSlotReelClick(0.6);
    else if (lit?.landed) soundFX.playReveal();
  }, [lit?.elf, lit?.landed]);
  useEffect(() => {
    if (price > lastPriceRef.current) soundFX.playCoinChange(true);
    lastPriceRef.current = price;
  }, [price]);
  useEffect(() => {
    if (seconds) soundFX.playTick(seconds <= 2);
  }, [seconds]);
  useEffect(() => {
    if (auction?.phase === 'SOLD') soundFX.playWastedStamp();
    if (auction?.phase === 'DONE') soundFX.playFanfare();
  }, [auction?.phase]);

  if (!auction) return null;
  const { phase, current } = auction;
  const label = (tid: TeamId) => getDisplayTeamLabel(teams[tid]);
  const sale = current ? auction.sales[current] : undefined;

  return (
    <div className="ea">
      <NightScene />
      <div className="ea-stage">
        {(phase === 'OVERVIEW' || phase === 'DRAWING') && (
          <>
            <header className="ea-head">
              <p className="ea-where">{ELF_AUCTION_LABEL}</p>
              <h1>
                {phase === 'OVERVIEW'
                  ? 'เอลฟ์ของข้า 4 ตัว อยากได้ตัวไหนก็บิดมา~'
                  : lit?.landed && current
                  ? `${ELVES[current].name} ขึ้นแท่นมาเลย!`
                  : getUnsoldElves(auction).length === ELF_ORDER.length
                  ? 'ใครจะโดนประมูลก่อนน้า~'
                  : 'ตัวต่อไปเป็นใครน้า~'}
              </h1>
            </header>
            <div className="ea-line-up">
              {ELF_ORDER.map((id) => {
                const sold = auction.sales[id];
                return (
                  <article
                    key={id}
                    className="ea-elf"
                    data-lit={lit?.elf === id || undefined}
                    data-dim={(phase === 'DRAWING' && lit?.elf !== id) || Boolean(sold) || undefined}
                  >
                    <ElfPortrait elf={id} className="ea-body" />
                    <div className="ea-sign">
                      <h2>{ELVES[id].name}</h2>
                      {sold ? (
                        <p>ไปอยู่กับ {label(sold.teamId)} แล้ว</p>
                      ) : (
                        <>
                          <p>{ELVES[id].power}</p>
                          <p className="ea-when">{ELVES[id].when}</p>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="ea-foot">
              ข้าให้เงินทีมละ {ELF_BUDGET} ฿ เริ่มที่ {ELF_START_PRICE} ฿ จะบิดเพิ่มเท่าไหร่ก็ได้ ขั้นละ {ELF_BID_STEP} ฿
              เหลือเท่าไหร่ก็เก็บไว้เล่นต่อ
            </p>
          </>
        )}

        {(phase === 'BIDDING' || phase === 'SOLD') && current && (
          <>
            <div className="ea-block">
              <div className="ea-on-crate">
                <ElfPortrait elf={current} className="ea-body" />
                <div className="ea-crate">
                  <h2>{ELVES[current].name}</h2>
                  <p>{ELVES[current].power}</p>
                  <p className="ea-when">{ELVES[current].when}</p>
                </div>
              </div>

              {phase === 'BIDDING' ? (
                <div className="ea-price" aria-live="polite">
                  <p className="ea-say">
                    {seconds !== null
                      ? 'ไม่มีใครสู้แล้วเหรอ? ข้านับละนะ'
                      : auction.leader
                      ? `${label(auction.leader)} นำอยู่ ใครจะสู้อีก?`
                      : 'ใครจะเปิดก่อน?'}
                  </p>
                  <div key={`price-${auction.price}`} className="ea-amount">
                    {auction.price || ELF_START_PRICE} <span>฿</span>
                  </div>
                  <p className="ea-lead">
                    {auction.leader ? (
                      <>
                        <TeamFace teamId={auction.leader} className="ea-lead-face" />
                        {label(auction.leader)}
                      </>
                    ) : (
                      'ยังไม่มีใครบิด'
                    )}
                  </p>
                  {seconds !== null && (
                    <div key={`count-${seconds}`} className="ea-count">
                      {seconds}
                    </div>
                  )}
                </div>
              ) : (
                sale && (
                  <div className="ea-price">
                    <p className="ea-say">
                      {sale.how === 'BID'
                        ? 'ปิดประมูล!'
                        : sale.how === 'LAST'
                        ? 'เหลืออยู่ทีมเดียว รับไปเลย~'
                        : 'ไม่มีใครเอาเหรอ งั้นเอลฟ์เลือกเอง~'}
                    </p>
                    <div className="ea-winner">
                      <TeamFace teamId={sale.teamId} className="ea-winner-face" />
                      <div>
                        <h1>{label(sale.teamId)}</h1>
                        <p>ได้{ELVES[current].name}ไป</p>
                      </div>
                    </div>
                    <p className="ea-lead">
                      จ่าย {sale.price} ฿{' '}
                      {sale.price < ELF_BUDGET
                        ? `เหลือ ${ELF_BUDGET - sale.price} ฿ เข้ากระเป๋า`
                        : 'หมดกระเป๋าพอดี'}
                    </p>
                  </div>
                )
              )}
            </div>

            <ul className="ea-teams">
              {TEAM_ORDER.map((tid) => {
                const { elf } = teams[tid];
                const isLeader = phase === 'BIDDING' && auction.leader === tid;
                return (
                  <li key={tid} data-on={isLeader || undefined} data-dim={Boolean(elf) || undefined}>
                    <TeamFace teamId={tid} className="ea-team-face" />
                    <div>
                      <strong>{label(tid)}</strong>
                      <span>
                        {elf
                          ? `มี${ELVES[elf].name}แล้ว`
                          : isLeader
                          ? `บิดไป ${auction.price} ฿`
                          : `มี ${ELF_BUDGET} ฿`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {phase === 'DONE' && (
          <>
            <header className="ea-head">
              <p className="ea-where">{ELF_AUCTION_LABEL}</p>
              <h1>ฝากเอลฟ์ของข้าด้วยล่ะ อย่าทำหายนะ~</h1>
            </header>
            <div className="ea-line-up">
              {TEAM_ORDER.map((tid) => {
                const { elf } = teams[tid];
                return (
                  <article key={tid} className="ea-elf">
                    <div className="ea-pair">
                      <TeamFace teamId={tid} className="ea-pair-team" />
                      {elf && <ElfPortrait elf={elf} className="ea-pair-elf" />}
                    </div>
                    <div className="ea-sign">
                      <h2>{label(tid)}</h2>
                      {elf && (
                        <p>
                          {ELVES[elf].name} {ELVES[elf].power}
                        </p>
                      )}
                      <small>
                        {getElfLeftover(state, tid)
                          ? `เหลือเงินประมูล ${getElfLeftover(state, tid)} ฿ เก็บไว้เล่นต่อ`
                          : 'ใช้เงินประมูลหมดเกลี้ยง~'}
                      </small>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
