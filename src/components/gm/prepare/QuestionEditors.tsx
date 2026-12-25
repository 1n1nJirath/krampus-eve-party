import React, { useState } from 'react';
import { useGame } from '../../../context/GameContext';
import { resolveChronoUnitMeta } from '../../../logic/chronoLogic';
import { getPart2Statements } from '../../../logic/game4';
import { getGuessRule } from '../../../logic/money';
import { isToyFactoryWildcard } from '../../../logic/toyFactoryLogic';
import {
  ChoiceOption,
  ChronoAnswerType,
  LastManPart1Question,
  LastManPart2Question,
  QuestionPreset,
  ToyFactoryDataset,
  YearUnit,
} from '../../../types/game';
import { Btn, Field, TextBox } from '../kit';
import { toSmallImage } from './toSmallImage';

const QuestionText: React.FC<{ value: string; onSave: (v: string) => void }> = (props) => (
  <TextBox label="คำถาม" multiline {...props} />
);

/** Room 1. Which doors are right follows from the ranks. */
export const DoorsEditor: React.FC<{ preset: QuestionPreset }> = ({ preset }) => {
  const { updatePreset } = useGame();
  const choices = preset.choices ?? [];
  const count = preset.choiceCount ?? choices.length;
  const save = (patch: Partial<QuestionPreset>) => updatePreset(preset.id, patch);
  const setChoice = (key: string, patch: Partial<ChoiceOption>) =>
    save({ choices: choices.map((c) => (c.key === key ? { ...c, ...patch } : c)) });
  /** Two answers never share a rank, so the one that had it takes the old rank */
  const setRank = (key: string, rank: number) => {
    const old = choices.find((c) => c.key === key)?.rank;
    save({
      choices: choices.map((c) =>
        c.key === key ? { ...c, rank } : c.rank === rank ? { ...c, rank: old } : c
      ),
    });
  };
  const shuffle = () => {
    const contents = choices.slice(0, count);
    for (let i = contents.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [contents[i], contents[j]] = [contents[j], contents[i]];
    }
    save({ choices: choices.map((c, i) => (i < count ? { ...contents[i], key: c.key } : c)) });
  };
  return (
    <>
      <QuestionText value={preset.questionText} onSave={(questionText) => save({ questionText })} />
      <TextBox
        label="คำอธิบายใต้คำถาม"
        value={preset.subtitle}
        onSave={(subtitle) => save({ subtitle })}
      />
      <div className="gm-between">
        <span className="gm-eyebrow">ประตูและอันดับจริง</span>
        <div className="gm-row">
          <select
            className="gm-input"
            style={{ width: 'auto' }}
            aria-label="จำนวนประตู"
            value={count}
            onChange={(e) => save({ choiceCount: Number(e.target.value) })}
          >
            {[8, 9, 10, 11, 12]
              .filter((n) => n <= choices.length)
              .map((n) => (
                <option key={n} value={n}>
                  {n} ประตู
                </option>
              ))}
          </select>
          <Btn onClick={shuffle}>สลับที่ประตู</Btn>
        </div>
      </div>
      <div className="gm-stack" style={{ gap: 6 }}>
        {choices.slice(0, count).map((c) => (
          <div key={c.key} className="gm-rankrow">
            <b>{c.key}</b>
            <TextBox
              label={`คำตอบประตู ${c.key}`}
              hideLabel
              value={c.label}
              onSave={(label) => setChoice(c.key, { label })}
            />
            <select
              className="gm-input"
              aria-label={`อันดับของประตู ${c.key}`}
              value={c.rank ?? 0}
              onChange={(e) => setRank(c.key, Number(e.target.value))}
            >
              {!c.rank && <option value={0}>ยังไม่ใส่</option>}
              {Array.from({ length: count }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </>
  );
};

/** Room 2. */
export const CinemaEditor: React.FC<{ preset: QuestionPreset }> = ({ preset }) => {
  const { updatePreset } = useGame();
  const save = (patch: Partial<QuestionPreset>) => updatePreset(preset.id, patch);
  const unit = resolveChronoUnitMeta({ ...preset, targetYear: preset.targetYear ?? 0 });
  const guess = getGuessRule(preset);
  const number = (
    key: 'targetYear' | 'yearMin' | 'yearMax' | 'nearMiss' | 'lossEvery',
    label: string,
    fallback?: number
  ) => (
    <TextBox
      label={label}
      type="number"
      value={String(preset[key] ?? fallback ?? '')}
      onSave={(v) => v.trim() !== '' && Number.isFinite(Number(v)) && save({ [key]: Number(v) })}
    />
  );
  return (
    <>
      <QuestionText value={preset.questionText} onSave={(questionText) => save({ questionText })} />
      <TextBox
        label="คำอธิบายใต้คำถาม"
        value={preset.subtitle}
        onSave={(subtitle) => save({ subtitle })}
      />
      <div className="gm-four">
        {number('targetYear', 'เฉลย')}
        {number('yearMin', 'เลขต่ำสุดที่ให้เลือก')}
        {number('yearMax', 'เลขสูงสุดที่ให้เลือก')}
        {preset.chronoSubRound !== 'CHRONO_SUB3_FAST_FINGER' && (
          <>
            {number('nearMiss', 'พลาดไม่เกินนี้ ได้ 300 ฿', guess.nearMiss)}
            {number('lossEvery', 'เกินนั้นเสีย 100 ฿ ทุกกี่หน่วย', guess.lossEvery)}
          </>
        )}
        <Field label="ชนิดคำตอบ">
          <select
            className="gm-input"
            value={unit.answerType}
            onChange={(e) => save({ answerType: e.target.value as ChronoAnswerType })}
          >
            <option value="year">ปี</option>
            <option value="year_diff">ห่างกันกี่ปี</option>
            <option value="quantity">จำนวน</option>
          </select>
        </Field>
        {unit.answerType === 'year' ? (
          <Field label="แบบปี">
            <select
              className="gm-input"
              value={preset.yearUnit ?? 'AD'}
              onChange={(e) => save({ yearUnit: e.target.value as YearUnit })}
            >
              <option value="AD">ค.ศ.</option>
              <option value="BE">พ.ศ.</option>
            </select>
          </Field>
        ) : (
          <TextBox
            label="หน่วย"
            value={preset.unitLabel ?? unit.unitLabel ?? ''}
            onSave={(unitLabel) => save({ unitLabel })}
          />
        )}
      </div>
    </>
  );
};

/** Room 3: the boxes, from the lowest value to the highest or the way the title says. */
export const BoxEditor: React.FC<{ box: ToyFactoryDataset }> = ({ box }) => {
  const { updateToyFactoryDataset } = useGame();
  const [error, setError] = useState<string | null>(null);
  const save = (patch: Partial<ToyFactoryDataset>) => updateToyFactoryDataset(box.id, patch);
  const setItem = (id: string, patch: Partial<ToyFactoryDataset['items'][number]>) =>
    save({ items: box.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) });
  return (
    <>
      <TextBox label="หัวข้อ" value={box.title} onSave={(title) => save({ title })} />
      <div className="gm-four">
        <TextBox label="เรียงจากอะไรไปอะไร" value={box.direction} onSave={(direction) => save({ direction })} />
        <TextBox label="หน่วย" value={box.unitLabel ?? ''} onSave={(unitLabel) => save({ unitLabel })} />
      </div>
      <TextBox label="ลิงก์รูปประกอบ" value={box.imageUrl ?? ''} onSave={(imageUrl) => save({ imageUrl })} />
      <div className="gm-row">
        <label className="gm-btn">
          เลือกรูปจากเครื่อง
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                save({ imageUrl: await toSmallImage(file) });
                setError(null);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'ใช้รูปนี้ไม่ได้');
              }
            }}
          />
        </label>
        {box.imageUrl && (
          <>
            <img src={box.imageUrl} alt="" style={{ height: 48, borderRadius: 6 }} />
            <Btn kind="plain" onClick={() => save({ imageUrl: '' })}>
              เอารูปออก
            </Btn>
          </>
        )}
        {error && <span className="gm-bad">{error}</span>}
      </div>
      <p className="gm-muted gm-small">เรียงตามลำดับที่ถูก ตัวป่วนควรมีกล่องละ 2 ถึง 3 ใบ</p>
      <div className="gm-stack" style={{ gap: 6 }}>
        {box.items.map((it, i) => (
          <div key={it.id} className="gm-toyrow">
            <b>{i + 1}</b>
            <TextBox label={`การ์ด ${i + 1}`} hideLabel value={it.label} onSave={(label) => setItem(it.id, { label })} />
            <TextBox
              label={`ค่าจริงของการ์ด ${i + 1}`}
              hideLabel
              value={it.realValue}
              onSave={(realValue) => setItem(it.id, { realValue })}
            />
            <Btn
              on={isToyFactoryWildcard(it)}
              onClick={() => {
                const isOn = !isToyFactoryWildcard(it);
                setItem(it.id, { isMysteryWildcard: isOn, isMystery: isOn });
              }}
            >
              ตัวป่วน
            </Btn>
          </div>
        ))}
      </div>
    </>
  );
};

/** Room 4, the killing floor. */
export const TriviaEditor: React.FC<{ question: LastManPart1Question }> = ({ question }) => {
  const { updateLastManPart1Question } = useGame();
  const save = (patch: Partial<LastManPart1Question>) =>
    updateLastManPart1Question(question.id, patch);
  return (
    <>
      <QuestionText value={question.questionText} onSave={(questionText) => save({ questionText })} />
      <div className="gm-stack" style={{ gap: 6 }}>
        {question.choices.map((c) => (
          <div key={c.key} className="gm-rankrow">
            <b>{c.key}</b>
            <TextBox
              label={`ตัวเลือก ${c.key}`}
              hideLabel
              value={c.label}
              onSave={(label) =>
                save({ choices: question.choices.map((o) => (o.key === c.key ? { ...o, label } : o)) })
              }
            />
            <Btn on={question.correctKey === c.key} onClick={() => save({ correctKey: c.key })}>
              ถูก
            </Btn>
          </div>
        ))}
      </div>
    </>
  );
};

/** Room 4, the stairs. The third statement is only for ghosts and gangs with three choices. */
export const StatementsEditor: React.FC<{ question: LastManPart2Question }> = ({ question }) => {
  const { updateLastManPart2Question } = useGame();
  const statements = getPart2Statements(question);
  const save = (patch: Partial<LastManPart2Question>) =>
    updateLastManPart2Question(question.id, patch);
  return (
    <>
      <QuestionText value={question.questionText} onSave={(questionText) => save({ questionText })} />
      <TextBox label="คำใบ้" value={question.clueText} onSave={(clueText) => save({ clueText })} />
      <div className="gm-stack" style={{ gap: 6 }}>
        {statements.map((s) => {
          const isRight = Boolean(s.isMatch ?? s.isTrue);
          return (
            <div key={s.index} className="gm-rankrow">
              <b>{s.index + 1}</b>
              <TextBox
                label={`ข้อความ ${s.index + 1}`}
                hideLabel
                value={s.text}
                onSave={(text) =>
                  save({ statements: statements.map((o) => (o.index === s.index ? { ...o, text } : o)) })
                }
              />
              <Btn
                on={isRight}
                onClick={() =>
                  save({
                    statements: statements.map((o) =>
                      o.index === s.index ? { ...o, isMatch: !isRight, isTrue: !isRight } : o
                    ),
                  })
                }
              >
                {isRight ? 'ใช่' : 'ไม่ใช่'}
              </Btn>
            </div>
          );
        })}
      </div>
    </>
  );
};
