import React, { useEffect, useState } from 'react';
import type { ChoiceOption } from '../../types/game';

/** Stand-in crests for apps without a logo, or whose logo does not load. */
const MONOGRAMS: Array<{ match: RegExp; text: string; background: string }> = [
  { match: /courseville/i, text: 'mCV', background: '#1e3a8a' },
  { match: /cu ?nex/i, text: 'CU', background: '#9d174d' },
  { match: /line/i, text: 'LINE', background: '#14703a' },
  { match: /youtube/i, text: 'YT', background: '#b91c1c' },
  { match: /tiktok/i, text: 'TT', background: '#26262b' },
  { match: /instagram|^ig\b/i, text: 'IG', background: '#a3246f' },
  { match: /facebook/i, text: 'FB', background: '#1d4fbf' },
  { match: /gpt/i, text: 'GPT', background: '#0f6b62' },
  { match: /ธนาคาร|bank|สแกนจ่าย/i, text: '฿', background: '#05603f' },
];

/** Colour and letters that stand in for an app's logo. */
export function getChoiceCrest(label: string): { text: string; background: string } {
  return (
    MONOGRAMS.find(({ match }) => match.test(label)) ?? {
      text: label.trim().slice(0, 2).toUpperCase(),
      background: '#5b1018',
    }
  );
}

/** The logo of a choice, or a crest with its initials. */
export const ChoiceEmblem: React.FC<{ choice: ChoiceOption }> = ({ choice }) => {
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => setHasFailed(false), [choice.logoUrl]);

  if (choice.logoUrl && !hasFailed) {
    return (
      <span className="dr-emblem">
        <img src={choice.logoUrl} alt="" onError={() => setHasFailed(true)} />
      </span>
    );
  }
  const crest = getChoiceCrest(choice.label);
  return (
    <span className="dr-emblem is-crest" style={{ background: crest.background }}>
      {crest.text}
    </span>
  );
};
