import { canBetOnDoor, getCurseTargets, getDoorTurnTeam } from '../../logic/doorPranks';
import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { getChronoNetTraps, TEAM_ORDER } from '../../data/initialData';
import { getUnconfirmedChairTeams } from '../../logic/adminFlowLogic';
import { isTrapPartOfRoom2 } from '../../logic/chronoLogic';
import { ELVES, getShownMoney, isBeforeStartMoney } from '../../logic/elfAuction';
import { getDragged, isBegMet } from '../../logic/ladderBargain';
import { getKnocks } from '../../logic/mansionDoor';
import { getStairsPranks } from '../../logic/stairsPranks';
import { KrampusGameState, TeamId } from '../../types/game';
import { AnswerFor } from './AnswerFor';
import { Btn, Field, Section, Sheet, Stepper } from './kit';
import { isOnStairs } from './useNextStep';

const COIN_STEPS = [50, 100, 300];
const CONNECTED_MS = 12_000;

/** Which gangs' phones were heard from in the last 12 seconds. */
export function useConnected(): (tid: TeamId) => boolean {
  const { teamHeartbeats } = useGame();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 3000);
    return () => window.clearInterval(id);
  }, []);
  return (tid) => {
    const seen = teamHeartbeats[tid];
    // The heartbeat may be newer than `now`, which only moves every 3 seconds
    return Boolean(seen && now - seen < CONNECTED_MS);
  };
}

/** What the gang has done about the thing that is up now, in a few words. */
function getAnswerLine(
  state: KrampusGameState,
  tid: TeamId
): { text: string; isDone: boolean } | null {
  const { round, submissions, teams, buzzerQueue } = state;
  const sent = submissions[tid];
  switch (round.gameStage) {
    case 'LOBBY':
      return teams[tid].isRegistered
        ? { text: 'ลงชื่อแล้ว', isDone: true }
        : { text: 'ยังไม่ลงชื่อ', isDone: false };
    case 'WORLD_MAP':
      if (round.introStep !== 'MANSION') return null;
      return getKnocks(round, tid)
        ? { text: 'เคาะประตูแล้ว', isDone: true }
        : { text: 'ยังไม่เคาะประตู', isDone: false };
    case 'FINALE':
      return null;
    case 'POLL_MINE': {
      if (!round.eightDoorsSubRound) break;
      const picks = (round.snakeDraftPicks ?? []).filter((p) => p.teamId === tid);
      if (getDoorTurnTeam(round) === tid) {
        return { text: round.doorCurse?.isRunning ? 'ตาแก๊งนี้เลือก โดนสาป' : 'ตาแก๊งนี้เลือก', isDone: false };
      }
      if (getCurseTargets(round, tid).length > 0) return { text: 'เลือกว่าจะสาปใคร', isDone: false };
      if (canBetOnDoor(round, tid)) {
        const bet = round.doorBets?.[tid];
        return bet
          ? { text: bet === 'SAFE' ? 'ทายว่ารอด' : 'ทายว่าพลาด', isDone: true }
          : { text: 'ยังไม่ทาย', isDone: false };
      }
      if (round.pollMineEliminatedTeams?.includes(tid)) return { text: 'ไฟหมดแล้ว', isDone: false };
      return picks.length
        ? { text: `เลือก ${picks.map((p) => p.doorKey).join(', ')}`, isDone: true }
        : null;
    }
    case 'TIMEJINX': {
      if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
        if (round.status === 'IDLE') return null;
        if (getUnconfirmedChairTeams(state).includes(tid)) {
          return { text: 'รอยืนยันเก้าอี้', isDone: false };
        }
        return round.chairAbsent?.includes(tid)
          ? { text: 'ไม่ได้นั่ง', isDone: true }
          : { text: 'ยืนยันเก้าอี้แล้ว', isDone: true };
      }
      if (round.chronoPhase === 'SPIN_WHEEL') {
        return round.chronoSpunWedges?.[tid] !== undefined
          ? { text: 'หมุนแล้ว', isDone: true }
          : { text: 'ยังไม่หมุน', isDone: false };
      }
      if (
        round.chronoPhase === 'TRAP_PLACEMENT' ||
        round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE'
      ) {
        return sent ? { text: 'วางแล้ว', isDone: true } : { text: 'ยังไม่วาง', isDone: false };
      }
      break;
    }
    case 'QUIXORT': {
      const tf = round.toyFactory;
      if (!tf) break;
      const pair = tf.pairings[tf.roundIndex - 1];
      if (pair?.sortingTeamId === tid) return { text: 'เรียงรอบนี้', isDone: true };
      if (pair?.holdingTeamId === tid) return { text: 'ถือการ์ดรอบนี้', isDone: true };
      return {
        text: tf.blackoutUsedByTeams?.includes(tid) ? 'ดับไฟไปแล้ว' : 'ยังดับไฟได้',
        isDone: true,
      };
    }
    case 'TRIVIA_MURDER': {
      const lms = round.lastMan;
      if (!lms) break;
      const me = lms.teamStates[tid];
      if (lms.phase === 'PART2_QUESTION' && getStairsPranks(lms).throne === tid) {
        return { text: 'นั่งบัลลังก์ ไม่ต้องตอบ', isDone: true };
      }
      if (lms.phase === 'PART1_TRIVIA' && me?.isGhost) {
        return { text: 'เป็นวิญญาณ ไม่ต้องตอบ', isDone: true };
      }
      if (lms.phase === 'PART1_BARGAIN' && lms.bargain) return getBargainLine(state, tid);
      if (lms.phase !== 'PART1_TRIVIA' && lms.phase !== 'PART2_QUESTION') {
        return !isOnStairs(lms.phase) && me?.inKillingFloor
          ? { text: 'อยู่บนลาน', isDone: true }
          : null;
      }
    }
  }
  if (round.inputMode === 'MODE_C_BUZZER') {
    const buzz = buzzerQueue.find((b) => b.teamId === tid);
    return buzz ? { text: `กดคนที่ ${buzz.rank}`, isDone: true } : { text: 'ยังไม่กด', isDone: false };
  }
  if (sent) {
    const isRow = round.lastMan && isOnStairs(round.lastMan.phase);
    const value = isRow
      ? sent.value === 'NONE'
        ? 'ไม่มีข้อที่ใช่'
        : String(sent.value)
            .split(',')
            .map((i) => `ข้อ ${Number(i) + 1}`)
            .join(' ')
      : sent.value;
    return { text: `ตอบ ${value}`, isDone: true };
  }
  return round.status === 'IDLE' ? null : { text: 'ยังไม่ส่ง', isDone: false };
}

/** The truth, which the big screen does not always tell. */
function getBargainLine({ round, teams }: KrampusGameState, tid: TeamId) {
  const bargain = round.lastMan!.bargain!;
  const { kind, step, fallen, safe, offer, answer, drags, asks, gifts } = bargain;
  if (!fallen.includes(tid)) {
    if (!safe.includes(tid)) return { text: 'เป็นวิญญาณ', isDone: true };
    if (kind === 'BEG' && step === 'GIVE') return { text: 'ยังไม่แบ่งเงิน', isDone: false };
    if (step !== 'DONE') return { text: 'รอเพื่อนตัดสินใจ', isDone: true };
    return { text: getDragged(bargain).includes(tid) ? 'โดนลากลงลาน' : 'รอด', isDone: true };
  }
  if (kind === 'BRIBE') {
    if (!answer) return { text: 'ยังไม่ตัดสินใจ', isDone: false };
    return { text: answer === 'TAKE' ? `รับจริง ${offer} ฿` : 'ไม่รับ (จอบอกว่ารับ)', isDone: true };
  }
  if (kind === 'DRAG') {
    const target = drags?.[tid];
    if (!target) return { text: 'ยังไม่เลือกเพื่อน', isDone: false };
    return { text: target === 'NOBODY' ? 'ไม่มีใครให้ลาก' : `ลากแก๊ง ${teams[target].number}`, isDone: true };
  }
  if (asks?.[tid] === undefined) return { text: 'ยังไม่ขอเงิน', isDone: false };
  const given = step === 'DONE' ? ` ได้ ${isBegMet(bargain, tid) ? gifts?.[tid] ?? 0 : 0}` : '';
  return { text: `ขอ ${asks[tid]}${given} ฿`, isDone: true };
}

/** The four gangs, next to every page. Press one to change anything about it. */
export const GangRail: React.FC<{ onOpen: (tid: TeamId) => void }> = ({ onOpen }) => {
  const { state, teamHeartbeats } = useGame();
  const { round, teams } = state;
  const isConnected = useConnected();
  const pranks = getStairsPranks(round.gameStage === 'TRIVIA_MURDER' ? round.lastMan : undefined);
  return (
    <aside className="gm-rail gm-list" aria-label="แก๊งทั้งสี่">
      {TEAM_ORDER.map((tid) => {
        const team = teams[tid];
        const answer = getAnswerLine(state, tid);
        const me = round.gameStage === 'TRIVIA_MURDER' ? round.lastMan?.teamStates[tid] : undefined;
        const things = [
          team.elf && ELVES[team.elf].name,
          round.gameStage === 'POLL_MINE' && `ไฟ ${team.shields}`,
          isTrapPartOfRoom2(round) &&
            `ระเบิด ${round.chronoQuotas?.[tid] ?? 0} โล่ ${round.chronoShieldInventory?.[tid] ?? 0}`,
          isTrapPartOfRoom2(round) &&
            getChronoNetTraps(round, tid) > 0 &&
            `โดน ${getChronoNetTraps(round, tid)} ลูก`,
          me && (me.isGhost ? 'วิญญาณ' : `หัวใจ ${me.hearts}`),
          me && isOnStairs(round.lastMan!.phase) && `ขั้น ${me.step}`,
          pranks.throne === tid && 'นั่งบัลลังก์',
          pranks.runs.includes(tid) && 'วิ่ง',
          Boolean(pranks.bribes[tid]) && `ยัดเงิน ${pranks.bribes[tid]!.toLocaleString()} ฿`,
        ].filter(Boolean);
        return (
          <button key={tid} type="button" className="gm-gang" onClick={() => onOpen(tid)}>
            <span className="gm-between" style={{ flexWrap: 'nowrap' }}>
              <span className="gm-row" style={{ flexWrap: 'nowrap', minWidth: 0, flex: 1 }}>
                <span
                  className="gm-dot"
                  data-on={isConnected(tid) || undefined}
                  role="img"
                  aria-label={isConnected(tid) ? 'มือถือต่ออยู่' : 'มือถือไม่ได้ต่อ'}
                />
                <span className="gm-gang-name">
                  {team.number}. {team.name}
                </span>
              </span>
              <span className={`gm-num ${team.coins < 0 ? 'gm-bad' : ''}`}>
                {getShownMoney(state, tid).toLocaleString()} ฿
              </span>
            </span>
            <span className="gm-between gm-small" style={{ flexWrap: 'nowrap' }}>
              <span>
                {things.length > 0 && <span className="gm-muted">{things.join(' · ')} </span>}
                {answer && (
                  <span className={answer.isDone ? 'gm-good' : 'gm-warn'}>{answer.text}</span>
                )}
                {/* It was here a moment ago, so its battery may be empty */}
                {answer && !answer.isDone && teamHeartbeats[tid] && !isConnected(tid) && (
                  <span className="gm-bad"> มือถือหลุด กดตรงนี้เพื่อตอบแทน</span>
                )}
              </span>
              <ChevronRight size={16} className="gm-muted" aria-hidden />
            </span>
          </button>
        );
      })}
    </aside>
  );
};

/** Everything a gang owns or can press, for when a phone or a sum goes wrong. */
export const GangSheet: React.FC<{ tid: TeamId; onClose: () => void }> = ({ tid, onClose }) => {
  const game = useGame();
  const { state } = game;
  const { round, teams } = state;
  const team = teams[tid];
  const isConnected = useConnected();
  const me = round.gameStage === 'TRIVIA_MURDER' ? round.lastMan?.teamStates[tid] : undefined;
  const [draft, setDraft] = useState<string | null>(null);
  const [change, setChange] = useState('');
  useEffect(() => {
    setDraft(null);
    setChange('');
  }, [tid]);
  const changeBy = Math.round(Math.abs(Number(change)));
  const canChange = Number.isFinite(changeBy) && changeBy > 0;
  const applyChange = (sign: 1 | -1) => {
    const text = `${sign > 0 ? '+' : '-'}${changeBy.toLocaleString()}`;
    game.adjustCoins(tid, sign * changeBy, `GM ปรับ ${text} ฿ (${team.name})`);
    setChange('');
  };
  const amount = Math.round(Number(draft));
  const canSet = draft !== null && draft.trim() !== '' && Number.isFinite(amount);

  return (
    <Sheet title={`แก๊ง ${team.number} ${team.name}`} onClose={onClose}>
      <p className={`gm-small ${isConnected(tid) ? 'gm-good' : 'gm-muted'}`}>
        {isConnected(tid) ? 'มือถือต่ออยู่' : 'มือถือไม่ได้ต่ออยู่ตอนนี้ กดแทนแก๊งนี้ได้ด้านล่าง'}
      </p>
      <Section title="ตอบแทน">
        <AnswerFor key={tid} tid={tid} />
        {state.submissions[tid] && (
          <div className="gm-row">
            <Btn onClick={() => game.clearTeamSubmission(tid)}>ล้างคำตอบ ให้ตอบใหม่</Btn>
          </div>
        )}
      </Section>
      <Section title="เงิน">
        <div className="gm-say gm-num">{getShownMoney(state, tid).toLocaleString()} ฿</div>
        {isBeforeStartMoney(state) && (
          <p className="gm-small gm-muted">
            เงินเริ่มต้นยังไม่เข้า จะเข้าที่หน้าสรุปเงินหลังประมูล ปรับเงินตอนนี้ได้เลย ยอดที่ปรับจะติดไปด้วย
          </p>
        )}
        <div className="gm-row">
          {COIN_STEPS.map((n) => (
            <Btn key={n} onClick={() => game.adjustCoins(tid, n, `GM ปรับ +${n} ฿ (${team.name})`)}>
              +{n}
            </Btn>
          ))}
          {COIN_STEPS.map((n) => (
            <Btn key={-n} onClick={() => game.adjustCoins(tid, -n, `GM ปรับ -${n} ฿ (${team.name})`)}>
              −{n}
            </Btn>
          ))}
        </div>
        <div className="gm-row" style={{ flexWrap: 'nowrap', alignItems: 'flex-end' }}>
          <Field label="บวกหรือลบเท่าไหร่ก็ได้">
            <input
              className="gm-input"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="เช่น 250"
              value={change}
              onChange={(e) => setChange(e.target.value)}
            />
          </Field>
          <Btn disabled={!canChange} onClick={() => applyChange(1)}>
            + บวก
          </Btn>
          <Btn disabled={!canChange} onClick={() => applyChange(-1)}>
            − ลบ
          </Btn>
        </div>
        <form
          className="gm-row"
          style={{ flexWrap: 'nowrap', alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSet) return;
            game.setExactCoins(tid, amount, `GM ตั้งเงิน ${team.name} เป็น ${amount.toLocaleString()} ฿`);
            setDraft(null);
          }}
        >
          <Field label="ตั้งเป็นจำนวนนี้พอดี">
            <input
              className="gm-input"
              type="number"
              step={50}
              value={draft ?? getShownMoney(state, tid)}
              onChange={(e) => setDraft(e.target.value)}
            />
          </Field>
          <button type="submit" className="gm-btn" disabled={!canSet}>
            ตั้งเงิน
          </button>
        </form>
        <div className="gm-row">
          {team.coins < 0 && (
            <Btn onClick={() => game.adjustCoins(tid, Math.abs(team.coins), 'GM ล้างหนี้บาป')}>
              ล้างหนี้ให้เหลือ 0
            </Btn>
          )}
          <Btn disabled={state.transactions.length === 0} onClick={game.undoLastTransaction}>
            ยกเลิกรายการเงินล่าสุดของทุกแก๊ง
          </Btn>
        </div>
      </Section>
      <Section title="ของในมือ">
        <Stepper label="ลูกไฟ" value={team.shields} onStep={(d) => game.adjustShields(tid, d)} />
        {isTrapPartOfRoom2(round) && (
          <>
            <Stepper
              label="ระเบิด"
              value={round.chronoQuotas?.[tid] ?? 0}
              onStep={(d) => game.adjustChronoItem(tid, 'TRAP', d)}
            />
            <Stepper
              label="โล่"
              value={round.chronoShieldInventory?.[tid] ?? 0}
              onStep={(d) => game.adjustChronoItem(tid, 'SHIELD', d)}
            />
          </>
        )}
        {me && (
          <>
            <Stepper
              label="หัวใจ"
              value={me.isGhost ? 'วิญญาณ' : me.hearts}
              onStep={(d) => game.adjustLmsHearts(tid, d)}
            />
            <Stepper label="ขั้นบันได" value={me.step} onStep={(d) => game.adjustLmsStep(tid, d)} />
            <div className="gm-between">
              <span>อยู่บนลานประหาร</span>
              <Btn on={me.inKillingFloor} onClick={() => game.toggleKillingFloor(tid)}>
                {me.inKillingFloor ? 'อยู่' : 'ไม่อยู่'}
              </Btn>
            </div>
          </>
        )}
      </Section>
      <Section title="มือถือ">
        <p className="gm-muted gm-small">
          ถ้าสแกนผิดแก๊งหรือเปลี่ยนเครื่อง ให้ปล่อยเครื่องเดิม แล้วสแกน QR ใหม่ คะแนนไม่หาย
        </p>
        <div className="gm-row">
          <Btn
            kind="danger"
            confirm="เครื่องเดิมจะหลุดทันที กดอีกครั้ง"
            onClick={() => game.unlockTeamDevice(tid)}
          >
            ปล่อยเครื่องเดิม
          </Btn>
        </div>
      </Section>
    </Sheet>
  );
};
