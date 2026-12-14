import React from 'react';

/** Five pick-box colours (Room 3 category boxes) — each box clearly different. */
export const PICK_BOX_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['#D64545', '#FFE08A'], // Box 1: crimson red + yellow ribbon
  ['#2F9E62', '#FFF6EA'], // Box 2: emerald/teal + cream ribbon
  ['#3F6FD8', '#FFD24A'], // Box 3: royal blue + yellow ribbon
  ['#9B4DCA', '#7CF0C8'], // Box 4: vivid purple + mint ribbon
  ['#F08A24', '#3A1F14'], // Box 5: warm orange + dark brown ribbon
];

export const pickBoxColor = (n: number) =>
  PICK_BOX_COLORS[(Math.max(1, n) - 1) % PICK_BOX_COLORS.length];

/**
 * Wrapped gift box with lid, ribbon, bow, and a circular number badge.
 * `isOpen` smoothly tilts/pops the lid open for the 2-step draft selection state.
 */
export const GiftBox: React.FC<{
  n: number | string;
  bg: string;
  ribbon: string;
  size?: string;
  lidClassName?: string;
  showBow?: boolean;
  glow?: boolean;
  isOpen?: boolean;
}> = ({
  n,
  bg,
  ribbon,
  size = '96px',
  lidClassName = '',
  showBow = true,
  glow = false,
  isOpen = false,
}) => {
  const u = (k: number) => `calc(${size} * ${k})`;
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: u(0.78),
        borderRadius: u(0.08),
        background: bg,
        boxShadow: glow
          ? 'inset 0 -10px 0 rgba(0,0,0,0.22), 0 0 28px rgba(251,191,36,0.45)'
          : 'inset 0 -10px 0 rgba(0,0,0,0.22), 0 10px 20px rgba(0,0,0,0.45)',
      }}
    >
      <div
        className={lidClassName}
        style={{
          position: 'absolute',
          left: u(-0.05),
          right: u(-0.05),
          top: u(-0.1),
          height: u(0.2),
          borderRadius: u(0.06),
          background: bg,
          boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.22)',
          zIndex: 1,
          transformOrigin: 'left bottom',
          transform: isOpen ? 'translateY(-18%) rotate(-9deg)' : 'translateY(0) rotate(0deg)',
          transition: 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: '50%',
            width: u(0.15),
            marginLeft: u(-0.075),
            background: ribbon,
          }}
        />
        {showBow && (
          <svg
            aria-hidden="true"
            viewBox="0 0 50 28"
            style={{
              position: 'absolute',
              left: '50%',
              top: u(-0.25),
              width: u(0.5),
              height: u(0.28),
              marginLeft: u(-0.25),
            }}
          >
            <path
              d="M25 26 C 10 26, 2 6, 12 4 C 20 2, 24 16, 25 26 C 26 16, 30 2, 38 4 C 48 6, 40 26, 25 26 Z"
              fill={ribbon}
            />
          </svg>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: '50%',
          width: u(0.15),
          marginLeft: u(-0.075),
          background: ribbon,
        }}
      />
      <span
        style={{
          position: 'absolute',
          left: '50%',
          top: '56%',
          width: u(0.4),
          height: u(0.4),
          margin: `${u(-0.2)} 0 0 ${u(-0.2)}`,
          borderRadius: 999,
          background: '#FFF6EA',
          color: '#2B2238',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'Fredoka', 'IBM Plex Sans Thai Looped', sans-serif",
          fontWeight: 700,
          fontSize: u(0.23),
          lineHeight: 1,
        }}
      >
        {n}
      </span>
    </div>
  );
};
