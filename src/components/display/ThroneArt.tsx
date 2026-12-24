import React from 'react';

type Point = [number, number];

const INK = '#1f100b';

/** A point on the cubic curve a-b-c-d. */
const onCurve = ([a, b, c, d]: Point[], t: number): Point => {
  const u = 1 - t;
  return [0, 1].map(
    (i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]
  ) as Point;
};

/* The outer and inner edge of the right horn, from the root to the tip. */
const HORN_OUTER: Point[] = [[30, 82], [78, 92], [118, 58], [92, 6]];
const HORN_INNER: Point[] = [[32, 50], [62, 58], [90, 40], [92, 6]];
const HORN_RIDGES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map((t) => {
  const [x1, y1] = onCurve(HORN_OUTER, t);
  const [x2, y2] = onCurve(HORN_INNER, t);
  return `M${x1} ${y1}Q${(x1 + x2) / 2 + 5} ${(y1 + y2) / 2 + 3} ${x2} ${y2}`;
}).join('');
const HORN = 'M30 82C78 92 118 58 92 6C90 40 62 58 32 50Z';

const BACK = 'M0 26C10 40 44 42 52 68C58 88 52 122 55 176H-55C-52 122 -58 88 -52 68C-44 42 -10 40 0 26Z';
const VELVET = 'M0 46C8 54 34 56 41 76C46 92 41 124 43 172H-43C-41 124 -46 92 -41 76C-34 56 -8 54 0 46Z';
const BUTTONS: Point[] = [[0, 78], [-22, 92], [22, 92], [0, 106], [-22, 120], [22, 120], [0, 134], [-22, 148], [22, 148]];

const Horn: React.FC = () => (
  <g>
    <path d={HORN} fill="url(#th-horn)" />
    <path d="M36 78C76 84 106 58 94 22C104 56 74 76 36 70Z" fill="#6b4a30" opacity="0.55" />
    <path d={HORN_RIDGES} fill="none" stroke="#5b3d27" strokeWidth="2.2" strokeLinecap="round" />
    <path d={HORN} fill="none" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
  </g>
);

const Arm: React.FC = () => (
  <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
    {/* the post, with its shaded side turned to the seat */}
    <path d="M60 158L84 158L88 240H58Z" fill="url(#th-gold)" />
    <path d="M60 158L67 158L68 240H58Z" fill="#6d4314" stroke="none" />
    <path d="M71 176Q77 168 82 176L84 222Q78 230 72 222Z" fill="#7d0f1c" strokeWidth="2" />
    <path d="M74 178Q77 173 79 178L80 206" fill="none" stroke="#c8414a" strokeWidth="2" />
    {/* the arm coming forward from the back */}
    <path d="M48 130Q62 126 74 136L92 150L64 162L50 146Z" fill="url(#th-gold)" />
    <path d="M52 132Q64 130 72 138L82 146L68 151Q60 140 52 138Z" fill="#a51d2b" strokeWidth="2" />
    <path d="M56 134Q64 133 70 140" fill="none" stroke="#e0646a" strokeWidth="2.2" />
    {/* the scroll at the front of the arm */}
    <circle cx="76" cy="157" r="15" fill="url(#th-gold)" />
    <path d="M76 148a9 9 0 1 1-8 12a6 6 0 1 1 9 2" fill="none" strokeWidth="2.6" />
    <path d="M66 148Q73 142 82 145" fill="none" stroke="#fff0b4" strokeWidth="2.6" strokeLinecap="round" />
    {/* claw foot */}
    <path d="M55 236H90Q96 246 98 254Q92 258 88 252Q85 260 78 254Q73 261 67 254Q61 259 53 254Q53 245 55 236Z" fill="url(#th-gold)" />
    <path d="M57 238H89" stroke="#fff0b4" strokeWidth="2" />
  </g>
);

/** Krampus's own chair: ram horns, buttoned red velvet, carved gold and a goat skull on top. */
export const ThroneArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="-112 0 224 286" aria-hidden="true" className={`st-throne ${className}`}>
    <defs>
      <linearGradient id="th-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f6cf6c" />
        <stop offset="0.5" stopColor="#c98b2c" />
        <stop offset="1" stopColor="#7d4c17" />
      </linearGradient>
      <linearGradient id="th-horn" x1="0" y1="1" x2="0.7" y2="0">
        <stop offset="0" stopColor="#77543a" />
        <stop offset="0.6" stopColor="#d1b083" />
        <stop offset="1" stopColor="#f6e7c4" />
      </linearGradient>
      <radialGradient id="th-velvet" cx="0.4" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#c42b38" />
        <stop offset="0.6" stopColor="#8a1220" />
        <stop offset="1" stopColor="#4a0812" />
      </radialGradient>
      <linearGradient id="th-stone" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8d7b6d" />
        <stop offset="1" stopColor="#4a3d37" />
      </linearGradient>
    </defs>

    {/* stone platform */}
    <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
      <path d="M-100 262L-88 238H88L100 262V282H-100Z" fill="#40342f" />
      <path d="M-100 262L-88 238H88L100 262Z" fill="url(#th-stone)" />
      <path d="M-52 262L-46 238H46L52 262V282H-52Z" fill="#8a1220" />
      <path d="M-52 262H52V282H-52Z" fill="#5c0b16" />
      <path d="M-46 264V280M46 264V280" stroke="#d9a441" strokeWidth="3" />
      <path d="M-76 264l-3 9 5 8M78 264l4 7-3 10" fill="none" strokeWidth="2" />
    </g>
    <ellipse cx="4" cy="250" rx="92" ry="9" fill="#140a08" opacity="0.5" />

    <Horn />
    <g transform="scale(-1 1)">
      <Horn />
    </g>

    {/* back: a dark edge for its thickness, then the carved frame and the velvet */}
    <path d={BACK} transform="translate(6 3)" fill="#5b3510" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
    <path d={BACK} fill="url(#th-gold)" stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
    <path d="M-2 33C-12 45 -42 47 -48 70C-52 88 -48 116 -50 150" fill="none" stroke="#fff0b4" strokeWidth="2.6" strokeLinecap="round" />
    <path d={VELVET} fill="url(#th-velvet)" stroke={INK} strokeWidth="2.8" />
    <path d="M0 46C8 54 34 56 41 76C46 92 41 124 43 172H34C32 124 37 94 32 80C26 64 6 62 0 56Z" fill="#2e040b" opacity="0.5" />
    <g fill="none" stroke="#4a0812" strokeWidth="2.2" strokeLinecap="round">
      <path d="M0 78Q-13 82 -22 92Q-13 102 0 106Q13 102 22 92Q13 82 0 78M0 106Q-13 110 -22 120Q-13 130 0 134Q13 130 22 120Q13 110 0 106M0 134Q-13 138 -22 148Q-13 158 0 164Q13 158 22 148Q13 138 0 134" />
      <path d="M-22 92L-40 82M22 92L40 82M-22 120L-41 108M22 120L41 108M-22 92L-42 102M22 92L42 102M-22 120L-42 132M22 120L42 132M-22 148L-42 138M22 148L42 138M0 78V58" />
    </g>
    <g fill="none" stroke="#e25e62" strokeWidth="2.4" strokeLinecap="round" opacity="0.8">
      <path d="M-12 88Q-6 83 2 85M-12 116Q-6 111 2 113M-12 144Q-6 139 2 141M-35 98Q-32 92 -28 94M-35 126Q-32 120 -28 122M10 101Q14 97 19 98M10 129Q14 125 19 126" />
    </g>
    {BUTTONS.map(([x, y]) => (
      <g key={`${x} ${y}`}>
        <circle cx={x} cy={y} r="3.6" fill="#e7b04a" stroke={INK} strokeWidth="1.8" />
        <circle cx={x - 1} cy={y - 1.2} r="1.1" fill="#fff6d2" />
      </g>
    ))}

    {/* seat */}
    <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
      <path d="M-58 206H58L56 240Q34 224 0 230Q-34 224 -56 240Z" fill="url(#th-gold)" />
      <path d="M-44 214Q-22 226 0 215Q22 226 44 214" fill="none" stroke="#6d4314" />
      <path d="M0 209l8 9-8 10-8-10Z" fill="#c31f2e" strokeWidth="2.4" />
      <path d="M-46 168H46L60 190H-60Z" fill="#8a1220" />
      <path d="M-46 168H46L51 176H-51Z" fill="#2e040b" stroke="none" opacity="0.6" />
      <path d="M-60 188Q0 178 60 188Q68 198 60 209Q0 215 -60 209Q-68 198 -60 188Z" fill="url(#th-velvet)" />
      <path d="M-52 193Q-20 187 16 188" fill="none" stroke="#ee7a7a" strokeWidth="3" strokeLinecap="round" />
      <path d="M-61 204Q0 211 61 204" fill="none" stroke="#e7b04a" strokeWidth="2.4" />
    </g>

    <Arm />
    <g transform="scale(-1 1)">
      <Arm />
    </g>

    {/* goat skull */}
    <g stroke={INK} strokeWidth="2.8" strokeLinejoin="round">
      <path d="M-19 24Q-20 6 0 5Q20 6 19 24Q18 34 11 38L8 56Q0 62 -8 56L-11 38Q-18 34 -19 24Z" fill="#eedfb9" />
      <path d="M8 8Q20 10 19 24Q18 34 11 38L8 56Q4 59 1 59Q8 40 10 28Q12 16 8 8Z" fill="#a98c64" stroke="none" opacity="0.7" />
      <path d="M-14 24Q-10 17 -4 25Q-6 33 -11 32ZM14 24Q10 17 4 25Q6 33 11 32Z" fill="#2a0b0b" strokeWidth="2" />
      <path d="M-3 47L-1 53M3 47L1 53M0 10V18" fill="none" strokeWidth="2" strokeLinecap="round" />
      <circle cx="-9" cy="26" r="2.2" fill="#ff5a2c" stroke="none" />
      <circle cx="9" cy="26" r="2.2" fill="#ff5a2c" stroke="none" />
    </g>
  </svg>
);
