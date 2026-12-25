import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { getActiveTeamIds } from '../../data/initialData';
import { getDisplayTeamLabel } from '../../logic/adminFlowLogic';
import {
  canBribe,
  canRun,
  getHauntTargets,
  getPullTargets,
  getRunsLeft,
  getStairsPranks,
  STAIRS_BRIBE_STEP,
  STAIRS_PULL_SECONDS,
} from '../../logic/stairsPranks';
import type { TeamId } from '../../types/game';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import { getTeamCharSrc } from '../../utils/teamCharacter';
import { useSecondsLeft } from '../../utils/useSecondsLeft';

interface Props {
  teamId: TeamId;
}

/** Other gangs to pick from. */
const Gangs: React.FC<{ ids: TeamId[]; verb: string; onPick: (tid: TeamId) => void }> = ({
  ids,
  verb,
  onPick,
}) => {
  const { teams } = useGame().state;
  return (
    <div className="flex justify-center gap-2">
      {ids.map((tid) => (
        <button
          key={tid}
          type="button"
          onClick={() => onPick(tid)}
          className="kp-btn flex-1 max-w-[120px] min-h-[84px] px-1 py-2 flex flex-col items-center justify-center gap-1 font-black text-sm touch-manipulation"
        >
          <img src={getTeamCharSrc(teams[tid], tid)} alt="" className="h-10" />
          {verb} {getDisplayTeamLabel(teams[tid])}
        </button>
      ))}
    </div>
  );
};

/** For a gang with every statement right: whom to pull down a step. */
const Pull: React.FC<Props> = ({ teamId }) => {
  const { state, getAuthoritativeNow, pullOnStairs } = useGame();
  const { round, teams } = state;
  const lms = round.lastMan!;
  const { pulls, pullEndsAt } = getStairsPranks(lms);
  const secondsLeft = useSecondsLeft(pullEndsAt, getAuthoritativeNow);
  const mine = pulls.find((p) => p.by === teamId);
  if (mine) {
    return (
      <div className="kp-inset kp-good px-4 py-3 text-center font-black kp-ok">
        ดึงขา {getDisplayTeamLabel(teams[mine.target])} ลงมา 1 ขั้นแล้ว~
      </div>
    );
  }
  const targets = getPullTargets(lms, getActiveTeamIds(teams), teamId, getAuthoritativeNow());
  if (targets.length === 0) return null;
  return (
    <div className="kp-board kp-bad p-4 space-y-3 text-center">
      <h3 className="kp-h text-xl kp-ink">ตอบถูกหมด! ดึงขาใครดี~</h3>
      <Gangs ids={targets} verb="ดึง" onPick={(tid) => pullOnStairs(teamId, tid)} />
      <p className="text-sm font-bold kp-dim">
        ร่วง 1 ขั้น เหลือเวลาเลือก {Math.min(secondsLeft, STAIRS_PULL_SECONDS)} วิ
      </p>
    </div>
  );
};

const Bribe: React.FC<Props> = ({ teamId }) => {
  const { state, setStairsBribe } = useGame();
  const { coins } = state.teams[teamId];
  const paid = getStairsPranks(state.round.lastMan).bribes[teamId] ?? 0;
  const [draft, setDraft] = useState<number | null>(null);
  const amount = Math.min(draft ?? paid, coins);
  const most = Math.floor(coins / STAIRS_BRIBE_STEP) * STAIRS_BRIBE_STEP;
  const move = (by: number) => setDraft(Math.max(0, Math.min(most, amount + by)));
  return (
    <div className="kp-board p-4 space-y-3 text-center">
      <h3 className="kp-h text-lg kp-ink">แอบยัดเงินให้ข้าไหม~</h3>
      {most === 0 ? (
        <p className="text-sm font-bold kp-dim">ไม่มีเงินให้ข้าสักบาท งั้นก็วิ่งเอานะ~</p>
      ) : (
        <>
          <div className="flex items-center justify-center gap-1.5">
            {[-500, -50].map((by) => (
              <button key={by} type="button" className="kp-btn min-h-[48px] min-w-[46px] px-1.5 text-sm font-black" onClick={() => move(by)}>
                {by}
              </button>
            ))}
            <b className="kp-h text-2xl kp-hl min-w-[84px]">{amount.toLocaleString()} ฿</b>
            {[50, 500].map((by) => (
              <button key={by} type="button" className="kp-btn min-h-[48px] min-w-[46px] px-1.5 text-sm font-black" onClick={() => move(by)}>
                +{by}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={amount === paid}
            onClick={() => setStairsBribe(teamId, amount)}
            className={`w-full min-h-[48px] font-black ${amount === paid ? 'kp-btn is-off' : 'kp-cta'}`}
          >
            {amount !== paid
              ? amount > 0
                ? `ยัดให้ ${amount.toLocaleString()} ฿`
                : 'ไม่ให้แล้ว'
              : paid > 0
              ? `รอยัดให้อยู่ ${paid.toLocaleString()} ฿`
              : 'ยังไม่ให้'}
          </button>
          <p className="text-xs font-bold kp-dim">
            จ่ายหนักสุดแก๊งเดียว ข้าไม่จับ เท่ากันไม่ช่วยใคร แต่ข้าเก็บเงินทุกแก๊งนะ ไม่มีใครรู้ว่าเจ้าให้เท่าไหร่~
          </p>
        </>
      )}
    </div>
  );
};

/** Between two questions: pull somebody down, walk or run, and money for Krampus. */
export const StairsChoicePhone: React.FC<Props> = ({ teamId }) => {
  const { state, setStairsRun } = useGame();
  const lms = state.round.lastMan!;
  const { runs, throne } = getStairsPranks(lms);
  const isRunning = runs.includes(teamId);
  const runsLeft = getRunsLeft(lms, teamId);
  const isGhost = Boolean(lms.teamStates[teamId]?.isGhost);
  return (
    <div className="relative z-10 flex-1 flex flex-col justify-center gap-3 py-3">
      <Pull teamId={teamId} />
      {throne === teamId ? (
        <ThronePhone />
      ) : (
        <div className="kp-board p-4 space-y-3 text-center">
          <h3 className="kp-h text-lg kp-ink">ข้อหน้าจะเดินหรือวิ่ง~</h3>
          <div className="grid grid-cols-2 gap-3">
            {[false, true].map((run) => (
              <button
                key={String(run)}
                type="button"
                aria-pressed={isRunning === run}
                disabled={run && !canRun(lms, teamId)}
                onClick={() => setStairsRun(teamId, run)}
                className={`min-h-[64px] py-2 font-black text-xl touch-manipulation ${
                  isRunning === run ? 'kp-cta' : run && runsLeft === 0 ? 'kp-btn is-off' : 'kp-btn'
                }`}
              >
                {run ? 'วิ่ง!' : 'เดิน'}
                <small className="block text-xs">
                  {run
                    ? runsLeft > 0
                      ? `เหลือ ${runsLeft} ครั้ง`
                      : 'หมดแรงแล้ว'
                    : 'ถูกข้อละ 1 ขั้น'}
                </small>
              </button>
            ))}
          </div>
          <p className="text-xs font-bold kp-dim">
            วิ่งแล้วถูกหมด ขึ้น {isGhost ? 6 : 4} ขั้น พลาดข้อเดียว ร่วงลง 1 ขั้น
          </p>
        </div>
      )}
      {canBribe(lms, teamId) && <Bribe key={lms.part2QuestionIndex} teamId={teamId} />}
    </div>
  );
};

/** The gang on the throne can only hope. */
export const ThronePhone: React.FC = () => (
  <div className="kp-board p-6 space-y-3 text-center">
    <img src={KRAMPUS_SPRITES.chase} alt="" className="h-20 mx-auto" />
    <h3 className="kp-h text-2xl kp-ink">เจ้านั่งบัลลังก์ของข้าอยู่!</h3>
    <p className="text-sm font-bold kp-dim">
      ไม่ต้องตอบแล้ว นั่งลุ้นไป 1 ข้อ ถ้าอีก 2 แก๊งตอบถูกหมด เจ้าโดนถีบตกแน่~
    </p>
  </div>
);

/** During a question, for a ghost that still has its haunting left. */
export const HauntPhone: React.FC<Props> = ({ teamId }) => {
  const { state, getAuthoritativeNow, hauntOnStairs } = useGame();
  const mine = getStairsPranks(state.round.lastMan).haunts.find((h) => h.by === teamId);
  // Wakes up when it is too late to haunt
  useSecondsLeft(state.round.timerEndAt, getAuthoritativeNow);
  if (mine) {
    return (
      <p className="kp-inset px-4 py-2 text-center text-sm font-black kp-ok">
        ไปบังจอ {getDisplayTeamLabel(state.teams[mine.target])} แล้ว ฮี่ ๆ~
      </p>
    );
  }
  const targets = getHauntTargets(state, teamId, getAuthoritativeNow());
  if (targets.length === 0) return null;
  return (
    <div className="kp-inset p-3 space-y-2">
      <p className="text-center text-sm font-black kp-ink">หลอกใครดี บังจอมัน 10 วิ~</p>
      <Gangs ids={targets} verb="หลอก" onPick={(tid) => hauntOnStairs(teamId, tid)} />
    </div>
  );
};

/** A ghost in front of the question. */
export const HauntedPhone: React.FC<Props> = ({ teamId }) => {
  const { state, getAuthoritativeNow } = useGame();
  const haunt = getStairsPranks(state.round.lastMan).haunts.find((h) => h.target === teamId);
  const secondsLeft = useSecondsLeft(haunt?.endsAt, getAuthoritativeNow);
  if (!haunt || secondsLeft <= 0) return null;
  const by = state.teams[haunt.by];
  return (
    <div className="lp-haunted" role="alert">
      <img src={getTeamCharSrc(by, haunt.by)} alt="" />
      <h3 className="kp-h text-3xl">แบร่!</h3>
      <p className="font-black">
        {getDisplayTeamLabel(by)} มาหลอก มองไม่เห็นล่ะสิ~
      </p>
      <b className="kp-h text-5xl">{secondsLeft}</b>
    </div>
  );
};
