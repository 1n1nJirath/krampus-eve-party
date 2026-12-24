import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { soundFX } from '../utils/sound';
import { getChoiceCrest } from './display/ChoiceEmblem';

export interface MobileMansionDoorButtonProps {
  doorKey: string;
  label: string;
  logoUrl?: string;
  /** Draws the big screen's crest when there is no logo, or it does not load */
  hasCrest?: boolean;
  isOpened: boolean;
  rank?: number;
  isSafe?: boolean;
  isSelected?: boolean;
  isPickedLocked?: boolean;
  pickedByLabel?: string;
  selectedBadgeText?: string;
  selectedVariant?: 'GOLD' | 'EMERALD' | 'CRIMSON';
  hideDoorKey?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function renderSplitAppLabel(label: string) {
  if (label.includes('แอปธนาคาร') && label.includes('(')) {
    const idx = label.indexOf('(');
    const line1 = label.slice(0, idx).trim();
    const line2 = label.slice(idx).trim();
    return (
      <>
        <span className="block">{line1}</span>
        <span className="block text-[13px] font-medium opacity-80 whitespace-nowrap">
          {line2}
        </span>
      </>
    );
  }
  return label;
}

/**
 * Mobile /play full-width answer row, drawn as a door plank (see playRooms.css).
 */
export const MobileMansionDoorButton: React.FC<MobileMansionDoorButtonProps> = ({
  doorKey,
  label,
  logoUrl,
  hasCrest = false,
  isOpened,
  rank,
  isSafe = false,
  isSelected = false,
  isPickedLocked = false,
  pickedByLabel,
  selectedBadgeText,
  hideDoorKey = false,
  disabled = false,
  onClick,
}) => {
  const prevOpenedRef = useRef<boolean>(isOpened);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    if (!prevOpenedRef.current && isOpened) {
      soundFX.play(isSafe ? 'door-safe' : 'door-doom');
    }
    prevOpenedRef.current = isOpened;
  }, [isOpened, isSafe]);

  const crest = hasCrest && (!logoUrl || logoError) ? getChoiceCrest(label) : null;

  return (
    <button
      type="button"
      disabled={disabled || isOpened || isPickedLocked}
      onClick={onClick}
      className={`kp-choice kp-plank w-full min-h-[64px] pl-5 pr-4 py-3 text-left transition-all flex items-center gap-3 touch-manipulation ${
        isOpened
          ? `is-open ${isSafe ? 'kp-good' : 'kp-bad'} cursor-not-allowed`
          : isPickedLocked
          ? 'is-off cursor-not-allowed'
          : isSelected
          ? 'is-on'
          : ''
      }`}
    >
      {!hideDoorKey && (
        <span
          className="kp-key w-10 h-10 font-black text-xl flex items-center justify-center shrink-0"
        >
          {doorKey}
        </span>
      )}

      {crest && (
        <span
          aria-hidden="true"
          className={`w-9 h-9 flex items-center justify-center shrink-0 text-white font-bold leading-none ${
            crest.text.length > 2 ? 'text-[13px]' : 'text-xl'
          }`}
          style={{ background: crest.background }}
        >
          {crest.text}
        </span>
      )}

      {logoUrl && !logoError && (
        <img
          src={logoUrl}
          alt=""
          onError={() => setLogoError(true)}
          className="w-9 h-9 object-contain bg-[#FFF6EA] p-1 shrink-0"
        />
      )}

      <div className="flex-1 min-w-0 font-bold text-base leading-snug break-words">
        {renderSplitAppLabel(label)}
      </div>

      {isOpened ? (
        <span
          className="kp-tag px-2 py-1 font-black text-sm shrink-0"
        >
          {typeof rank === 'number' ? `${isSafe ? 'ถูก' : 'กับดัก'} · ที่ ${rank}` : 'เปิดแล้ว'}
        </span>
      ) : isPickedLocked ? (
        <span className="kp-tag px-2 py-1 font-black text-xs flex items-center gap-1 shrink-0">
          <Lock className="w-3 h-3 shrink-0" />
          <span>{pickedByLabel || 'เลือกแล้ว'}</span>
        </span>
      ) : selectedBadgeText ? (
        <span className="kp-tag px-2 py-1 font-black text-xs shrink-0">
          {selectedBadgeText}
        </span>
      ) : null}
    </button>
  );
};
