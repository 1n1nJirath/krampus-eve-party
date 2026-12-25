import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import { AMIDAKUJI_LANES, getRopeOwner } from '../../logic/amidakuji';
import { getPart2EligibleIndices, getPart2Statements, isTeamTwoChoiceRestricted } from '../../logic/game4';
import {
  getBargainDeciders,
  getBegLimit,
  getFreeFriends,
  getGiftBudget,
  hasDecided,
} from '../../logic/ladderBargain';
import { getKnocks } from '../../logic/mansionDoor';
import { getPollMinePickBlockReason } from '../../logic/pollMine';
import { TeamId } from '../../types/game';
import { Btn, Seg } from './kit';
import { isOnStairs } from './useNextStep';
import { useLastManQuestions } from './useQuestions';

interface Props {
  tid: TeamId;
}

const Hint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="gm-muted gm-small">{children}</p>
);

/** Everything a gang could press on its own phone right now, for when the phone fails. */
export const AnswerFor: React.FC<Props> = ({ tid }) => {
  const game = useGame();
  const { state } = game;
  const { round, teams, submissions } = state;
  const team = teams[tid];
  const lms = round.lastMan;

  if (round.gameStage === 'LOBBY') {
    return team.isRegistered ? (
      <Hint>แก๊งนี้ลงชื่อแล้ว</Hint>
    ) : (
      <Btn
        onClick={() =>
          game.registerTeam(tid, team.name, team.icon, team.motto, team.roster, team.members)
        }
      >
        ลงชื่อแทน ใช้ชื่อและสมาชิกที่มีอยู่
      </Btn>
    );
  }
  if (round.gameStage === 'WORLD_MAP') {
    if (round.introStep !== 'MANSION') return <Hint>ตอนนี้แก๊งไม่ต้องกดอะไร</Hint>;
    return getKnocks(round, tid) ? (
      <Hint>เคาะประตูแล้ว</Hint>
    ) : (
      <Btn onClick={() => game.knockMansionDoor(tid)}>เคาะประตูแทน</Btn>
    );
  }
  if (round.gameStage === 'FINALE') return <Hint>ตอนนี้แก๊งไม่ต้องกดอะไร</Hint>;
  if (round.inputMode === 'MODE_C_BUZZER' && !round.toyFactory) {
    return <Btn onClick={() => game.pressTeamBuzzer(tid)}>กดกระดิ่งแทน</Btn>;
  }
  if (round.gameStage === 'POLL_MINE' && round.eightDoorsSubRound) return <DoorPick tid={tid} />;
  if (round.gameStage === 'TIMEJINX') {
    if (round.chronoPhase === 'SPIN_WHEEL') {
      return <Btn onClick={() => game.spinChronoWheel(tid)}>หมุนวงล้อแทน</Btn>;
    }
    if (round.chronoPhase === 'TRAP_PLACEMENT' || round.chronoPhase === 'GAME2_2_TACTICAL_ALLOCATE') {
      return <Traps tid={tid} />;
    }
    if (round.chronoSubRound === 'CHRONO_SUB3_FAST_FINGER') {
      return <Hint>ข้อนี้แก๊งวิ่งไปนั่งเก้าอี้ ใส่เก้าอี้ได้ที่หน้าคุมสด</Hint>;
    }
    return <Year tid={tid} />;
  }
  if (round.toyFactory) return <Toys tid={tid} />;
  if (lms) {
    if (lms.phase === 'PART1_MINIGAME') return <Minigame tid={tid} />;
    if (lms.phase === 'PART1_BARGAIN' && lms.bargain) return <Bargain tid={tid} />;
    if (isOnStairs(lms.phase)) {
      return lms.phase === 'PART2_QUESTION' ? (
        <Statements tid={tid} />
      ) : (
        <Hint>รอคำถามข้อถัดไป</Hint>
      );
    }
    if (lms.phase !== 'PART1_TRIVIA') return <Hint>ตอนนี้แก๊งไม่ต้องกดอะไร</Hint>;
    if (lms.teamStates[tid]?.isGhost) return <Hint>เป็นวิญญาณแล้ว ไม่ต้องตอบข้อนี้</Hint>;
  }
  if (round.inputMode === 'MODE_B_YEAR') return <Year tid={tid} />;
  const mine = submissions[tid]?.value;
  return (
    <div className="gm-row">
      {round.choices.slice(0, round.choiceCount).map((c) => (
        <Btn
          key={c.key}
          on={mine === c.key}
          title={c.label}
          onClick={() => game.submitTeamAnswer(tid, c.key, undefined, { force: true })}
        >
          {c.key}
        </Btn>
      ))}
    </div>
  );
};

const DoorPick: React.FC<Props> = ({ tid }) => {
  const { state, submitPollMinePick, undoTeamSnakePick, bailoutNiceShield } = useGame();
  const { round, teams } = state;
  const turn = round.snakeDraftOrder?.[round.snakeDraftIndex ?? 0];
  const block = getPollMinePickBlockReason(round);
  const picks = (round.snakeDraftPicks ?? []).filter((p) => p.teamId === tid);
  const isOut = round.pollMineEliminatedTeams?.includes(tid);
  return (
    <div className="gm-stack">
      {turn !== tid ? (
        <Hint>{turn ? `ตอนนี้ตาแก๊ง ${teams[turn].number}` : 'ยังไม่ถึงตาใคร'}</Hint>
      ) : block ? (
        <Hint>{block}</Hint>
      ) : (
        <div className="gm-row">
          {round.choices.slice(0, round.choiceCount).map((c) => (
            <Btn
              key={c.key}
              title={c.label}
              disabled={c.isOpened || (round.snakeDraftPicks ?? []).some((p) => p.doorKey === c.key && p.applied === false)}
              onClick={() => submitPollMinePick(tid, c.key)}
            >
              {c.key}
            </Btn>
          ))}
        </div>
      )}
      <div className="gm-row">
        {picks.length > 0 && (
          <Btn onClick={() => undoTeamSnakePick(tid)}>ยกเลิกประตูล่าสุด</Btn>
        )}
        {teams[tid].shields <= 0 && !isOut && (
          <Btn onClick={() => bailoutNiceShield(tid)}>จ่าย 500 ฿ แลกไฟ 2 ดวง</Btn>
        )}
      </div>
    </div>
  );
};

const Traps: React.FC<Props> = ({ tid }) => {
  const { state, placeChronoTraps } = useGame();
  const { round, teams } = state;
  const placed = round.chronoTrapsPlaced?.[tid] ?? {};
  const quota = round.chronoQuotas?.[tid] ?? 0;
  const shields = round.chronoShields?.[tid] ?? 0;
  const inventory = round.chronoShieldInventory?.[tid] ?? 0;
  const used = Object.values(placed).reduce((sum, n) => sum + (n || 0), 0);
  return (
    <div className="gm-stack">
      <Hint>
        วางกับดักแล้ว {used} จาก {quota} ลูก กดซ้ำเพื่อเพิ่ม พอเกินจะกลับเป็น 0
      </Hint>
      <div className="gm-row">
        {TEAM_ORDER.filter((other) => other !== tid).map((other) => {
          const n = placed[other] ?? 0;
          return (
            <Btn
              key={other}
              disabled={quota === 0}
              onClick={() =>
                placeChronoTraps(tid, { ...placed, [other]: used >= quota ? 0 : n + 1 }, shields)
              }
            >
              แก๊ง {teams[other].number}: {n}
            </Btn>
          );
        })}
        <Btn onClick={() => placeChronoTraps(tid, {}, shields)}>ไม่วาง</Btn>
      </div>
      {inventory > 0 && (
        <div className="gm-between">
          <span>ยกโล่</span>
          <Seg
            label="ยกโล่"
            value={shields}
            options={Array.from({ length: inventory + 1 }, (_, n) => [n, String(n)] as const)}
            onChange={(n) => placeChronoTraps(tid, placed, n)}
          />
        </div>
      )}
    </div>
  );
};

const Year: React.FC<Props> = ({ tid }) => {
  const { state, submitTeamAnswer } = useGame();
  const { round, submissions } = state;
  const sent = submissions[tid]?.value;
  const [draft, setDraft] = useState('');
  useEffect(() => setDraft(sent === undefined ? '' : String(sent)), [sent, round.id]);
  const amount = Number(draft);
  const isValid = draft.trim() !== '' && Number.isFinite(amount);
  return (
    <form
      className="gm-row"
      style={{ flexWrap: 'nowrap' }}
      onSubmit={(e) => {
        e.preventDefault();
        if (isValid) submitTeamAnswer(tid, amount, undefined, { force: true });
      }}
    >
      <input
        className="gm-input"
        type="number"
        aria-label="คำตอบของแก๊งนี้"
        placeholder={`${round.yearMin ?? 1980} ถึง ${round.yearMax ?? 2026}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button type="submit" className="gm-btn" disabled={!isValid} style={{ flex: 'none' }}>
        ส่งแทน
      </button>
    </form>
  );
};

const Toys: React.FC<Props> = ({ tid }) => {
  const { state, triggerToyFactoryBlackout } = useGame();
  const tf = state.round.toyFactory!;
  const pair = tf.pairings[tf.roundIndex - 1];
  if (pair?.sortingTeamId === tid) return <Hint>เป็นแก๊งเรียง เลือกกล่องแทนได้ที่หน้าคุมสด</Hint>;
  if (pair?.holdingTeamId === tid) return <Hint>เป็นแก๊งถือการ์ด ไม่ต้องกดอะไร</Hint>;
  return (
    <Btn
      disabled={tf.phase !== 'ACTION' || tf.blackoutUsedByTeams?.includes(tid)}
      onClick={() => triggerToyFactoryBlackout(tid)}
    >
      {tf.blackoutUsedByTeams?.includes(tid) ? 'ดับไฟไปแล้ว' : 'ดับไฟแทน'}
    </Btn>
  );
};

const Bargain: React.FC<Props> = ({ tid }) => {
  const { state, lmsMinigameAction } = useGame();
  const { teams } = state;
  const bargain = state.round.lastMan!.bargain!;
  const [amounts, setAmounts] = useState<Partial<Record<TeamId, string>>>({});
  if (!getBargainDeciders(bargain).includes(tid)) return <Hint>ตอนนี้แก๊งนี้ไม่ต้องกดอะไร</Hint>;
  if (hasDecided(bargain, tid)) return <Hint>ตัดสินใจไปแล้ว เปลี่ยนไม่ได้</Hint>;
  if (bargain.kind === 'BRIBE') {
    return (
      <div className="gm-row">
        <Btn onClick={() => lmsMinigameAction(tid, { subType: 'BARGAIN_ANSWER', answer: 'TAKE' })}>
          รับ {bargain.offer} ฿
        </Btn>
        <Btn onClick={() => lmsMinigameAction(tid, { subType: 'BARGAIN_ANSWER', answer: 'REFUSE' })}>
          ไม่รับ
        </Btn>
      </div>
    );
  }
  if (bargain.kind === 'DRAG') {
    return (
      <div className="gm-row">
        <span>ลาก</span>
        {getFreeFriends(bargain).map((target) => (
          <Btn key={target} onClick={() => lmsMinigameAction(tid, { subType: 'BARGAIN_DRAG', target })}>
            แก๊ง {teams[target].number}
          </Btn>
        ))}
      </div>
    );
  }
  const isGiving = bargain.step === 'GIVE';
  const rows = isGiving ? bargain.fallen : [tid];
  const values = rows.map((id) => Number(amounts[id] || 0));
  const isValid = isGiving
    ? values.reduce((sum, n) => sum + n, 0) <= getGiftBudget(teams[tid].coins)
    : values[0] <= getBegLimit(teams[tid].coins);
  return (
    <form
      className="gm-stack"
      onSubmit={(e) => {
        e.preventDefault();
        lmsMinigameAction(
          tid,
          isGiving
            ? { subType: 'BARGAIN_GIVE', gifts: Object.fromEntries(rows.map((id, i) => [id, values[i]])) }
            : { subType: 'BARGAIN_ASK', amount: values[0] }
        );
      }}
    >
      <Hint>
        {isGiving
          ? `ให้รวมกันได้ไม่เกิน ${getGiftBudget(teams[tid].coins)} ฿`
          : `ขอได้ไม่เกิน ${getBegLimit(teams[tid].coins)} ฿`}
      </Hint>
      {rows.map((id) => (
        <label key={id} className="gm-between">
          <span>{isGiving ? `ให้แก๊ง ${teams[id].number}` : 'ขอ'}</span>
          <input
            className="gm-input"
            inputMode="numeric"
            placeholder="0"
            value={amounts[id] ?? ''}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 5);
              setAmounts((prev) => ({ ...prev, [id]: digits }));
            }}
          />
        </label>
      ))}
      <button type="submit" className="gm-btn" disabled={!isValid}>
        ส่งแทน
      </button>
    </form>
  );
};

const Minigame: React.FC<Props> = ({ tid }) => {
  const { state, lmsMinigameAction } = useGame();
  const lms = state.round.lastMan!;
  const me = lms.teamStates[tid];
  const isOnFloor = Boolean(me?.inKillingFloor && !me.isGhost);

  switch (lms.activeMinigame) {
    case 'DEATH_DICE':
      return isOnFloor ? (
        <div className="gm-stack">
          <Hint>แต้มที่ทอยได้: {lms.teamDiceRolls?.[tid] ?? 'ยังไม่ทอย'}</Hint>
          <div className="gm-row">
            <Btn
              disabled={Boolean(lms.krampusRolled) || lms.teamDiceRolls?.[tid] !== undefined}
              onClick={() => lmsMinigameAction(tid, { subType: 'DEATH_DICE' })}
            >
              ทอยแทน
            </Btn>
            {[1, 2, 3, 4, 5, 6].map((value) => (
              <Btn
                key={value}
                disabled={Boolean(lms.krampusRolled)}
                on={lms.teamDiceRolls?.[tid] === value}
                onClick={() => lmsMinigameAction(tid, { subType: 'DEATH_DICE', value })}
              >
                {value}
              </Btn>
            ))}
          </div>
        </div>
      ) : (
        <div className="gm-row">
          <span>โหวตเต๋าครามปุส</span>
          {([1, -1] as const).map((modifier) => (
            <Btn
              key={modifier}
              disabled={Boolean(lms.krampusRolled)}
              onClick={() => lmsMinigameAction(tid, { subType: 'DEATH_DICE_VOTE', modifier })}
            >
              {modifier > 0 ? 'เพิ่ม 1' : 'ลด 1'}
            </Btn>
          ))}
        </div>
      );
    case 'POISONED_WINE': {
      const poisoned = lms.poisonedChalices ?? [];
      return (
        <div className="gm-row">
          <span>{isOnFloor ? 'ดื่มแก้ว' : 'แก้วที่มีพิษ'}</span>
          {[1, 2, 3, 4].map((cup) => (
            <Btn
              key={cup}
              on={isOnFloor ? lms.chalicePicks?.[tid] === cup : poisoned.includes(cup)}
              onClick={() =>
                isOnFloor
                  ? lmsMinigameAction(tid, { subType: 'CHALICE_PICK', chalice: cup })
                  : lmsMinigameAction(tid, {
                      subType: 'POISON_SET',
                      chalices: poisoned.includes(cup)
                        ? poisoned.filter((n) => n !== cup)
                        : [...poisoned, cup].slice(-3),
                    })
              }
            >
              {cup}
            </Btn>
          ))}
        </div>
      );
    }
    case 'AMIDAKUJI': {
      if (!isOnFloor) return <Hint>ไม่ได้ลงลาน รอดูบนจอใหญ่</Hint>;
      return (
        <div className="gm-row">
          <span>เลือกเส้น</span>
          {Array.from({ length: AMIDAKUJI_LANES }, (_, i) => (
            <Btn
              key={i}
              on={lms.amidakuji?.lanePicks?.[tid] === i + 1}
              disabled={(getRopeOwner(lms.amidakuji?.lanePicks, i + 1) ?? tid) !== tid}
              onClick={() => lmsMinigameAction(tid, { subType: 'AMIDAKUJI_PICK_LANE', lane: i + 1 })}
            >
              {i + 1}
            </Btn>
          ))}
        </div>
      );
    }
    case 'DARE_VOTE':
      if (isOnFloor) return <Hint>อยู่บนลานประหาร รอแก๊งอื่นโหวต</Hint>;
      return (
        <div className="gm-row">
          {(['SPARE', 'EXECUTE'] as const).map((vote) => (
            <Btn key={vote} onClick={() => lmsMinigameAction(tid, { subType: 'DARE_VOTE', vote })}>
              {vote === 'SPARE' ? 'ไว้ชีวิต' : 'ประหาร'}
            </Btn>
          ))}
        </div>
      );
    case 'SPLIT_OR_STEAL':
      return (
        <div className="gm-row">
          {isOnFloor
            ? (['SPLIT', 'STEAL'] as const).map((choice) => (
                <Btn key={choice} onClick={() => lmsMinigameAction(tid, { subType: 'SPLIT_STEAL', choice })}>
                  {choice === 'SPLIT' ? 'แบ่ง' : 'แย่ง'}
                </Btn>
              ))
            : (
                [
                  ['ALL_SPLIT', 'ทายว่าแบ่งหมด'],
                  ['MIXED', 'ทายว่ามีคนหักหลัง'],
                  ['ALL_STEAL', 'ทายว่าแย่งหมด'],
                ] as const
              ).map(([prediction, label]) => (
                <Btn
                  key={prediction}
                  onClick={() => lmsMinigameAction(tid, { subType: 'SPLIT_STEAL_PREDICT', prediction })}
                >
                  {label}
                </Btn>
              ))}
        </div>
      );
    default:
      return <Hint>ตอนนี้แก๊งไม่ต้องกดอะไร</Hint>;
  }
};

const Statements: React.FC<Props> = ({ tid }) => {
  const { state, submitTeamAnswer } = useGame();
  const { now2 } = useLastManQuestions();
  const lms = state.round.lastMan!;
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [now2?.id]);
  if (!now2) return null;
  // The same statements as on the gang's own phone, which are the ones scored
  const eligible = getPart2EligibleIndices(!isTeamTwoChoiceRestricted(lms, tid));
  return (
    <div className="gm-stack">
      {getPart2Statements(now2)
        .filter((s) => eligible.includes(s.index))
        .map((s) => (
          <Btn
            key={s.index}
            on={picked.includes(s.index)}
            style={{ justifyContent: 'flex-start', textAlign: 'left' }}
            onClick={() =>
              setPicked((now) =>
                now.includes(s.index) ? now.filter((i) => i !== s.index) : [...now, s.index].sort()
              )
            }
          >
            {s.index + 1}. {s.text}
          </Btn>
        ))}
      <Btn
        kind="primary"
        onClick={() =>
          submitTeamAnswer(tid, picked.length ? picked.join(',') : 'NONE', undefined, { force: true })
        }
      >
        {picked.length ? `ส่งแทน ${picked.length} ข้อ` : 'ส่งแทนว่าไม่มีข้อที่ใช่'}
      </Btn>
    </div>
  );
};
