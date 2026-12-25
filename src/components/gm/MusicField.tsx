import React, { useEffect, useState } from 'react';
import { parseYouTubeLink } from '../../logic/questionMusic';
import { withPlanValue } from '../../logic/gmPlan';
import { Btn, Field } from './kit';
import { useGmPlan } from './useGmPlan';

/** A YouTube link that plays instead of the game's own music while this question is up. */
export const MusicField: React.FC<{ musicKey: string; label?: string }> = ({
  musicKey,
  label = 'เพลงจาก YouTube แทนเพลงเกม',
}) => {
  const [plan, setPlan] = useGmPlan();
  const saved = plan.music[musicKey] ?? '';
  const [draft, setDraft] = useState(saved);
  const [isTrying, setIsTrying] = useState(false);
  useEffect(() => {
    setDraft(saved);
    setIsTrying(false);
  }, [saved, musicKey]);

  const video = parseYouTubeLink(draft);
  const isWrong = Boolean(draft.trim()) && !video;
  const change = (text: string) => {
    setDraft(text);
    if (text.trim() && !parseYouTubeLink(text)) return;
    setPlan({ ...plan, music: withPlanValue(plan.music, musicKey, text.trim() || undefined) });
  };
  return (
    <div className="gm-stack" style={{ gap: 6 }}>
      <Field label={label}>
        <input
          className="gm-input"
          type="url"
          inputMode="url"
          placeholder="วางลิงก์ ถ้าว่างไว้จะใช้เพลงเดิม"
          value={draft}
          onChange={(e) => change(e.target.value)}
        />
      </Field>
      {isWrong && <p className="gm-bad gm-small">ลิงก์นี้ไม่ใช่วิดีโอ YouTube</p>}
      {video && (
        <div className="gm-row">
          <Btn on={isTrying} onClick={() => setIsTrying(!isTrying)}>
            {isTrying ? 'ปิดตัวอย่าง' : 'ลองฟัง'}
          </Btn>
          <Btn kind="plain" onClick={() => change('')}>
            เอาเพลงออก
          </Btn>
        </div>
      )}
      {video && isTrying && (
        <>
          <iframe
            title="ตัวอย่างเพลง"
            width={320}
            height={200}
            style={{ border: 0, maxWidth: '100%' }}
            src={`https://www.youtube.com/embed/${video.id}?start=${video.start}`}
            allow="autoplay; encrypted-media"
          />
          <p className="gm-muted gm-small">ถ้าตรงนี้เล่นไม่ได้ จอใหญ่ก็เล่นไม่ได้ และจะใช้เพลงเกมแทน</p>
        </>
      )}
    </div>
  );
};
