import React, { useEffect, useState } from 'react';

interface Dice3DCubeProps {
  value: number | null | undefined;
  size?: number;
  label?: string;
  isKrampus?: boolean;
}

const FACE_TRANSFORMS: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 90, ry: 0 },
  3: { rx: 0, ry: -90 },
  4: { rx: 0, ry: 90 },
  5: { rx: -90, ry: 0 },
  6: { rx: 180, ry: 0 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/**
 * True 3D CSS 6-sided tumbling die rendered simultaneously on /play and /display.
 * Tumbles dynamically across X, Y, Z axes before landing squarely on the rolled face.
 */
export const Dice3DCube: React.FC<Dice3DCubeProps> = ({
  value,
  size = 84,
  label,
  isKrampus = false,
}) => {
  const [rot, setRot] = useState<{ rx: number; ry: number; rz: number }>({
    rx: -18,
    ry: 24,
    rz: 0,
  });
  const [bouncing, setBouncing] = useState(false);

  useEffect(() => {
    if (typeof value === 'number' && value >= 1 && value <= 6) {
      const target = FACE_TRANSFORMS[value] || FACE_TRANSFORMS[1];
      setBouncing(true);
      setRot((prev) => ({
        rx: prev.rx + 720 + ((target.rx - (prev.rx % 360) + 360) % 360),
        ry: prev.ry + 1080 + ((target.ry - (prev.ry % 360) + 360) % 360),
        rz: 360,
      }));
      const timer = window.setTimeout(() => setBouncing(false), 1600);
      return () => window.clearTimeout(timer);
    } else {
      setRot({ rx: -22, ry: 28, rz: 0 });
    }
  }, [value]);

  const half = size / 2;
  const faceBg = isKrampus
    ? 'linear-gradient(145deg, #4A0E17 0%, #1E090D 100%)'
    : 'linear-gradient(145deg, #F3E8D2 0%, #D9C49E 100%)';
  const pipColor = isKrampus ? '#F6C76A' : '#4A0E17';
  const borderColor = isKrampus ? '#C89D54' : '#3A2318';

  const renderFace = (faceNum: number, transform: string) => {
    const pips = PIP_LAYOUTS[faceNum] || [];
    return (
      <div
        key={faceNum}
        className="absolute inset-0 grid grid-cols-3 grid-rows-3 p-2.5 rounded-2xl backface-hidden"
        style={{
          transform,
          background: faceBg,
          border: `3px solid ${borderColor}`,
          boxShadow: 'inset 0 0 14px rgba(0,0,0,0.45)',
        }}
      >
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-center">
            {pips.includes(idx) && (
              <span
                className="rounded-full block shadow-sm"
                style={{
                  width: Math.max(8, size * 0.16),
                  height: Math.max(8, size * 0.16),
                  background: faceNum === 1 ? '#C89D54' : pipColor,
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="inline-flex flex-col items-center gap-2 select-none">
      <div
        style={{
          width: size,
          height: size,
          perspective: size * 5,
        }}
        className={bouncing ? 'animate-bounce' : ''}
      >
        <div
          className="relative w-full h-full"
          style={{
            transformStyle: 'preserve-3d',
            transition: 'transform 1.55s cubic-bezier(0.18, 0.89, 0.32, 1.15)',
            transform: `rotateX(${rot.rx}deg) rotateY(${rot.ry}deg) rotateZ(${rot.rz}deg)`,
          }}
        >
          {renderFace(1, `translateZ(${half}px)`)}
          {renderFace(6, `rotateX(180deg) translateZ(${half}px)`)}
          {renderFace(3, `rotateY(90deg) translateZ(${half}px)`)}
          {renderFace(4, `rotateY(-90deg) translateZ(${half}px)`)}
          {renderFace(5, `rotateX(90deg) translateZ(${half}px)`)}
          {renderFace(2, `rotateX(-90deg) translateZ(${half}px)`)}
        </div>
      </div>
      {label && (
        <span className="text-xs font-mono font-black text-[#F6C76A]">{label}</span>
      )}
    </div>
  );
};
