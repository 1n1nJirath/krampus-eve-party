import React from 'react';

export type ChaliceVisualVariant = 'normal' | 'selected' | 'poisoned' | 'safe' | 'dimmed' | 'empty';

interface GothicWineChaliceProps {
  numeral: number;
  variant?: ChaliceVisualVariant;
  className?: string;
  showBaseNumeral?: boolean;
}

/**
 * Bespoke illustrated crystal-and-gold Gothic wine goblet used on both `/display`
 * (colossal banquet chalices) and `/play` (tactile 2x2 velvet tray).
 */
export const GothicWineChalice: React.FC<GothicWineChaliceProps> = ({
  numeral,
  variant = 'normal',
  className = 'w-full h-full',
  showBaseNumeral = true,
}) => {
  const uid = `chalice-${numeral}-${variant}`;
  const isPoison = variant === 'poisoned';
  const isSafe = variant === 'safe';
  const isSelected = variant === 'selected';
  const isEmpty = variant === 'empty';

  const wineTop = isPoison ? '#34D399' : isSafe ? '#FDE68A' : '#B91C1C';
  const wineBottom = isPoison ? '#065F46' : isSafe ? '#D97706' : '#450A0A';
  const rimHighlight = isPoison ? '#6EE7B7' : isSafe ? '#FEF3C7' : '#FCA5A5';
  const goldLight = isSelected || isSafe ? '#FDE68A' : '#F6C76A';
  const goldMid = '#C89D54';
  const goldDark = '#78501A';

  return (
    <svg
      viewBox="0 0 180 240"
      className={`${className} overflow-visible select-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-wine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={wineTop} stopOpacity="0.96" />
          <stop offset="55%" stopColor={wineBottom} stopOpacity="0.98" />
          <stop offset="100%" stopColor="#14070A" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF6EA" stopOpacity="0.34" />
          <stop offset="35%" stopColor="#E6D8C6" stopOpacity="0.08" />
          <stop offset="80%" stopColor="#1E1418" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F6C76A" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={goldDark} />
          <stop offset="32%" stopColor={goldLight} />
          <stop offset="55%" stopColor={goldMid} />
          <stop offset="82%" stopColor={goldLight} />
          <stop offset="100%" stopColor={goldDark} />
        </linearGradient>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="45%" r="50%">
          <stop
            offset="0%"
            stopColor={isPoison ? '#10B981' : isSafe ? '#FBBF24' : '#F6C76A'}
            stopOpacity={isPoison ? '0.65' : isSelected || isSafe ? '0.45' : '0.18'}
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient Aura Behind Bowl */}
      <ellipse cx="90" cy="72" rx="74" ry="58" fill={`url(#${uid}-aura)`} />

      {/* Curling Mist / Toxic Flame Wisps Above Rim */}
      {isEmpty ? null : isPoison ? (
        <g className="animate-pulse">
          <path
            d="M54 36 C44 18, 66 8, 60 -6 C74 4, 72 22, 68 36 Z"
            fill="#34D399"
            opacity="0.72"
          />
          <path
            d="M90 34 C80 10, 108 2, 96 -14 C112 2, 106 20, 100 34 Z"
            fill="#6EE7B7"
            opacity="0.82"
          />
          <path
            d="M122 36 C116 20, 134 10, 126 -4 C140 8, 136 22, 130 36 Z"
            fill="#10B981"
            opacity="0.68"
          />
          <circle cx="72" cy="14" r="3.5" fill="#A7F3D0" opacity="0.9" />
          <circle cx="110" cy="10" r="2.8" fill="#A7F3D0" opacity="0.85" />
          <circle cx="92" cy="2" r="2.2" fill="#ECFDF5" opacity="0.9" />
        </g>
      ) : (
        <g opacity={isSelected || isSafe ? 0.7 : 0.38}>
          <path
            d="M64 36 C58 24, 72 18, 68 6"
            fill="none"
            stroke={isSafe ? '#FDE68A' : '#E6D8C6'}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M114 36 C120 24, 106 16, 112 4"
            fill="none"
            stroke={isSafe ? '#FDE68A' : '#E6D8C6'}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Crystal Bowl Outer Silhouette */}
      <path
        d="M36 42 H144 L136 86 C130 120, 110 132, 90 134 C70 132, 50 120, 44 86 Z"
        fill={`url(#${uid}-glass)`}
        stroke={isSelected ? '#FFF6EA' : goldLight}
        strokeWidth={isSelected ? '3.5' : '2.8'}
        strokeLinejoin="round"
      />

      {/* Luminous Wine Liquid Inside Bowl (Omitted when Empty / Already Drunk) */}
      {!isEmpty ? (
        <>
          <path
            d="M42 62 Q90 54 138 62 L133 85 C128 114, 109 126, 90 128 C71 126, 52 114, 47 85 Z"
            fill={`url(#${uid}-wine)`}
          />

          {/* Liquid Surface Elliptical Shimmer */}
          <ellipse
            cx="90"
            cy="62"
            rx="47"
            ry="7.5"
            fill={wineTop}
            opacity="0.85"
            stroke={rimHighlight}
            strokeWidth="1.5"
          />
          <path
            d="M58 62 Q90 67 122 62"
            fill="none"
            stroke="#FFF6EA"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      ) : (
        /* Subtle empty-glass interior sheen */
        <path
          d="M52 96 Q90 124 128 96"
          fill="none"
          stroke="#FFF6EA"
          strokeOpacity="0.22"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* Effervescent Bubbles */}
      {isPoison ? (
        <g fill="#A7F3D0">
          <circle cx="72" cy="84" r="3.2" opacity="0.9" />
          <circle cx="96" cy="76" r="4" opacity="0.85" />
          <circle cx="112" cy="92" r="2.6" opacity="0.8" />
          <circle cx="84" cy="102" r="2.2" opacity="0.75" />
        </g>
      ) : isSafe ? (
        <g fill="#FEF3C7">
          <circle cx="76" cy="82" r="2.5" opacity="0.9" />
          <circle cx="104" cy="78" r="3" opacity="0.85" />
          <circle cx="90" cy="94" r="2" opacity="0.8" />
        </g>
      ) : null}

      {/* Specular Glass Vertical Highlights */}
      <path
        d="M48 48 L53 86 C56 104, 65 114, 74 119"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M132 50 L128 84"
        fill="none"
        stroke="#F6C76A"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Gilded Bowl Rim & Filigree Collar */}
      <ellipse
        cx="90"
        cy="42"
        rx="54"
        ry="8.5"
        fill="none"
        stroke={`url(#${uid}-gold)`}
        strokeWidth="3.5"
      />
      <path
        d="M72 132 Q90 140 108 132 L102 142 H78 Z"
        fill={`url(#${uid}-gold)`}
        stroke="#2B1B12"
        strokeWidth="1.5"
      />

      {/* Faceted Antique-Gold Stem & Knops */}
      <rect
        x="82"
        y="141"
        width="16"
        height="58"
        rx="4"
        fill={`url(#${uid}-gold)`}
        stroke="#2B1B12"
        strokeWidth="1.5"
      />
      <ellipse
        cx="90"
        cy="160"
        rx="16"
        ry="7"
        fill={`url(#${uid}-gold)`}
        stroke="#2B1B12"
        strokeWidth="1.5"
      />
      <ellipse
        cx="90"
        cy="182"
        rx="13"
        ry="5.5"
        fill={`url(#${uid}-gold)`}
        stroke="#2B1B12"
        strokeWidth="1.5"
      />

      {/* Ornate Pedestal Base */}
      <path
        d="M42 222 C48 205, 66 198, 90 198 C114 198, 132 205, 138 222 L144 230 H36 Z"
        fill={`url(#${uid}-gold)`}
        stroke="#2B1B12"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="34"
        y="227"
        width="112"
        height="8"
        rx="4"
        fill={goldDark}
        stroke={goldLight}
        strokeWidth="1.2"
      />

      {/* Embossed Numeral Medallion Integrated on Base */}
      {showBaseNumeral && (
        <g>
          <circle
            cx="90"
            cy="214"
            r="14"
            fill="#1E1014"
            stroke={goldLight}
            strokeWidth="2.5"
          />
          <text
            x="90"
            y="220"
            textAnchor="middle"
            fill={goldLight}
            fontSize="18"
            fontWeight="900"
            fontFamily="'IBM Plex Sans Thai Looped', serif"
          >
            {numeral}
          </text>
        </g>
      )}
    </svg>
  );
};
