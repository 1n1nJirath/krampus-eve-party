import React, { useMemo } from 'react';
import { MANOR_ASSETS, MANOR_TOKENS } from '../../config/manorAssets';
import '../../styles/manorElements.css';

const { gold: GOLD, cream: CREAM, soft: SOFT, lose: LOSE, textShadowOnArt: SHADOW } = MANOR_TOKENS.colors;

// ============================================================================
// 1. SHARED MANOR ATMOSPHERE PROPS
// ============================================================================

export const ManorSnowfall: React.FC<{ count?: number; seed?: number }> = ({ count = 22, seed = 0 }) => {
  const flakes = useMemo(() => {
    const rnd = (i: number, n: number) =>
      ((((Math.sin((i + seed) * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1);
    return Array.from({ length: count }, (_, i) => ({
      x: (rnd(i, 1) * 100).toFixed(1) + '%',
      s: Math.round(2 + rnd(i, 2) * 5),
      o: Number((0.2 + rnd(i, 3) * 0.45).toFixed(2)),
      d: (10 + rnd(i, 4) * 10).toFixed(1) + 's',
      delay: (-rnd(i, 5) * 20).toFixed(1) + 's',
    }));
  }, [count, seed]);

  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {flakes.map((f, i) => (
        <span
          key={i}
          className="mn-snow"
          style={{
            left: f.x,
            width: f.s,
            height: f.s,
            opacity: f.o,
            animationDuration: f.d,
            animationDelay: f.delay,
          }}
        />
      ))}
    </div>
  );
};

// ============================================================================
// 2. ROOM 2: TIME-TRAVEL CINEMA PROPS (ลำแสง, จอหนัง, ฟิล์มเกรน, เก้าอี้, นาฬิกา)
// ============================================================================

export const CINEMA_SCREEN_CLIP =
  'polygon(789px 300px, 1411px 250px, 1433px 308px, 1456px 378px, 1472px 438px, 1472px 718px, 757px 718px, 759px 480px, 772px 400px, 781px 350px)';

export const CINEMA_FRONT_SEATS = [
  { x: 291, top: 936 },
  { x: 623, top: 947 },
  { x: 987, top: 958 },
  { x: 1355, top: 972 },
] as const;

export const CINEMA_SEAT_CLIP =
  'polygon(150px 1080px, 151px 1000px, 156px 972px, 170px 956px, 190px 946px, 215px 939px, 245px 935px, 305px 936px, 335px 941px, 365px 946px, 382px 950px, 397px 958px, 410px 972px, 421px 995px, 429px 1030px, 433px 1080px, 466px 1080px, 467px 1010px, 474px 985px, 490px 966px, 510px 955px, 530px 950px, 575px 947px, 620px 946px, 650px 949px, 680px 953px, 710px 957px, 730px 965px, 748px 981px, 762px 1010px, 772px 1040px, 780px 1080px, 829px 1080px, 830px 1010px, 836px 985px, 850px 970px, 870px 961px, 905px 958px, 965px 957px, 1010px 960px, 1040px 966px, 1070px 968px, 1086px 974px, 1104px 983px, 1120px 1000px, 1133px 1030px, 1145px 1080px, 1187px 1080px, 1189px 1015px, 1196px 996px, 1210px 985px, 1230px 977px, 1265px 973px, 1355px 971px, 1400px 974px, 1450px 980px, 1476px 985px, 1497px 1000px, 1512px 1025px, 1522px 1080px)';

export const CinemaProjectorBeam: React.FC = () => (
  <div
    className="mn-beam"
    aria-hidden="true"
    style={{
      position: 'absolute',
      left: 0,
      top: 0,
      width: 1920,
      height: 1080,
      clipPath: 'polygon(428px 636px, 428px 680px, 772px 724px, 792px 296px)',
      background:
        'linear-gradient(97deg, rgba(255,232,186,0.55) 0%, rgba(255,226,176,0.16) 45%, rgba(255,226,176,0.04) 100%)',
      mixBlendMode: 'screen',
      filter: 'blur(3px)',
      pointerEvents: 'none',
    }}
  />
);

export const CinemaFilmScreen: React.FC<{
  eyebrow: string;
  question: string;
  yearDisplay: string | number;
  revealed?: boolean;
}> = ({ eyebrow, question, yearDisplay, revealed = false }) => {
  const qSize = question.length > 60 ? 44 : question.length > 44 ? 50 : question.length > 28 ? 58 : 66;
  return (
    <>
      <div
        aria-hidden="true"
        style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, clipPath: CINEMA_SCREEN_CLIP, pointerEvents: 'none' }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: revealed
              ? 'radial-gradient(ellipse 380px 260px at 1115px 500px, rgba(96,62,40,0.95) 0%, rgba(40,24,22,0.97) 60%, rgba(14,9,11,0.98) 100%)'
              : 'radial-gradient(ellipse 380px 260px at 1115px 500px, rgba(58,38,36,0.94) 0%, rgba(30,19,22,0.96) 58%, rgba(14,9,11,0.98) 100%)',
          }}
        />
        <img
          src={MANOR_ASSETS.elements.filmGrainOverlay}
          alt=""
          className="mn-grain"
          style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: 0.45, mixBlendMode: 'screen' }}
        />
        <div
          className="mn-flicker"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(ellipse 340px 230px at 1115px 500px, rgba(255,236,204,0.09) 0%, rgba(255,236,204,0) 100%)',
          }}
        />
      </div>

      <div
        className="mn-flicker"
        style={{
          position: 'absolute',
          left: 800,
          top: 300,
          width: 630,
          height: 418,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 32, lineHeight: 1.3, color: GOLD, textShadow: '0 0 16px rgba(246,199,106,0.35)' }}>
          <i aria-hidden="true" style={{ width: 56, height: 2, background: 'linear-gradient(90deg, rgba(246,199,106,0), rgba(246,199,106,0.8))' }} />
          {eyebrow}
          <i aria-hidden="true" style={{ width: 56, height: 2, background: 'linear-gradient(90deg, rgba(246,199,106,0.8), rgba(246,199,106,0))' }} />
        </span>
        <h1 style={{ marginTop: 14, fontWeight: 600, fontSize: qSize, lineHeight: 1.4, color: CREAM, textShadow: '0 0 22px rgba(255,230,190,0.32)' }}>
          {question}
        </h1>
        <span
          style={{
            marginTop: 18,
            fontSize: 92,
            lineHeight: 1.05,
            letterSpacing: '0.14em',
            paddingLeft: '0.14em',
            color: GOLD,
            fontWeight: 700,
            textShadow: '0 0 24px rgba(246,199,106,0.4)',
          }}
        >
          {yearDisplay}
        </span>
      </div>
    </>
  );
};

export const CinemaCountdownLeader: React.FC<{
  seconds: number;
  totalSeconds: number;
  active?: boolean;
}> = ({ seconds, totalSeconds, active = true }) => {
  const total = Math.max(1, totalSeconds);
  const circ = 2 * Math.PI * 85;
  const shown = (circ * Math.min(seconds, total)) / total;
  const urgent = active && seconds > 0 && seconds <= 10;

  return (
    <div style={{ position: 'relative', width: 190, height: 190 }}>
      <svg aria-hidden="true" width="190" height="190" viewBox="0 0 190 190" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.8))' }}>
        <circle cx="95" cy="95" r="85" fill="rgba(22,13,24,0.35)" stroke="rgba(255,246,234,0.55)" strokeWidth="3" />
        <circle cx="95" cy="95" r="70" fill="none" stroke="rgba(255,246,234,0.25)" strokeWidth="2" />
        <path d="M95 14 V176 M14 95 H176" stroke="rgba(255,246,234,0.18)" strokeWidth="2" />
        <circle
          cx="95"
          cy="95"
          r="85"
          fill="none"
          stroke={urgent ? LOSE : GOLD}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${shown.toFixed(1)} ${circ.toFixed(1)}`}
          transform="rotate(-90 95 95)"
          style={{ transition: 'stroke-dasharray .2s linear' }}
        />
      </svg>
      <span
        className={urgent ? 'mn-urgent' : undefined}
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 86,
          fontWeight: 700,
          color: CREAM,
          textShadow: '0 3px 14px rgba(0,0,0,0.85)',
        }}
      >
        {seconds}
      </span>
    </div>
  );
};

// ============================================================================
// 3. ROOM 3: TOY FACTORY PROPS (กล่องของขวัญ 3 สี + สายพานลำเลียง + โคมไฟ)
// ============================================================================

const GIFT_PALETTES = [
  ['#B8434A', '#F6C76A'], // แดงชาด - ริบบิ้นทอง
  ['#3F7A52', '#E9D6B8'], // เขียวสน - ริบบิ้นครีม
  ['#C9973F', '#8E2A31'], // ทอง - ริบบิ้นแดงชาด
] as const;

export const ToyGiftBox: React.FC<{
  index: number;
  open?: boolean;
  label?: string;
  value?: string;
  mystery?: boolean;
  verdict?: 'CORRECT' | 'WRONG';
}> = ({ index, open = false, label = '', value = '', mystery = false, verdict }) => {
  const [bg, ribbon] = GIFT_PALETTES[(Math.max(1, index) - 1) % 3];
  const glow =
    verdict === 'CORRECT'
      ? 'drop-shadow(0 0 18px rgba(246,199,106,0.85))'
      : verdict === 'WRONG'
      ? 'drop-shadow(0 0 18px rgba(255,90,90,0.85))'
      : 'none';

  return (
    <div
      className={open ? '' : 'mn-gift'}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, animationDelay: `${-(index * 0.37).toFixed(2)}s` }}
    >
      <div
        style={{
          minHeight: 72,
          paddingBottom: open ? 12 : 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'center',
          textAlign: 'center',
          textShadow: SHADOW,
        }}
      >
        {open ? (
          <>
            <span style={{ fontWeight: 600, fontSize: 22, lineHeight: 1.25, color: CREAM }}>{label}</span>
            {value && <span style={{ fontSize: 20, fontWeight: 700, color: GOLD }}>{value}</span>}
          </>
        ) : mystery ? (
          <span style={{ fontSize: 36, fontWeight: 700, color: GOLD }}>?</span>
        ) : null}
      </div>

      <div
        style={{
          position: 'relative',
          width: 150,
          height: 108,
          borderRadius: 12,
          background: bg,
          boxShadow: 'inset 0 -10px 0 rgba(0,0,0,0.18), 0 10px 18px rgba(0,0,0,0.45)',
          filter: glow,
          opacity: verdict === 'WRONG' ? 0.85 : 1,
        }}
      >
        {/* ฝาของขวัญ */}
        <div
          style={{
            position: 'absolute',
            left: -6,
            right: -6,
            top: -12,
            height: 26,
            borderRadius: 8,
            background: bg,
            boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.2)',
            transform: open ? 'translateY(-16px) rotate(-8deg)' : 'none',
            transition: 'transform .5s cubic-bezier(.3,1.5,.5,1)',
          }}
        />
        {/* ริบบิ้นแนวตั้ง */}
        <div style={{ position: 'absolute', top: -12, bottom: 0, left: '50%', width: 22, marginLeft: -11, background: ribbon }} />
        {/* ป้ายวงกลมตรงกลาง */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '52%',
            width: 56,
            height: 56,
            margin: '-28px 0 0 -28px',
            borderRadius: 999,
            background: CREAM,
            color: '#2B2238',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
          }}
        >
          {verdict === 'CORRECT' ? (
            <svg aria-label="ถูก" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3F7A52" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 12.5l5 5L19.5 7" />
            </svg>
          ) : verdict === 'WRONG' ? (
            <svg aria-label="ผิด" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#B8434A" strokeWidth="3.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <span style={{ fontSize: 30, fontWeight: 700 }}>{index}</span>
          )}
        </div>
      </div>
    </div>
  );
};

export const ToyConveyorBelt: React.FC<{ paused?: boolean }> = ({ paused = false }) => (
  <div
    className="mn-belt"
    aria-hidden="true"
    style={{
      height: 30,
      width: '100%',
      borderRadius: 15,
      background: 'repeating-linear-gradient(90deg, #3A2A2A 0 28px, #2A1E1E 28px 56px)',
      boxShadow: 'inset 0 0 0 2px rgba(246,199,106,0.3), 0 10px 18px rgba(0,0,0,0.5)',
      animationPlayState: paused ? 'paused' : 'running',
    }}
  />
);

// ============================================================================
// 4. ROOM 1: HALL OF DOORS PROP (บานประตูไม้โค้ง + ห่วงจับทอง + กองหิมะ)
// ============================================================================

export const ManorDoorArch: React.FC<{
  doorKey: string;
  label: string;
  open?: boolean;
  safe?: boolean;
  rank?: number;
  stripeColor?: string;
}> = ({ doorKey, label, open = false, safe = false, rank = 0, stripeColor }) => (
  <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: '100%' }}>
    <div
      style={{
        position: 'relative',
        flexGrow: 1,
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: '140px 140px 6px 6px',
        padding: '12px 12px 0',
        background: '#3A2318',
        boxShadow: '0 18px 30px rgba(0,0,0,0.55)',
      }}
    >
      {!open ? (
        <div
          style={{
            position: 'relative',
            height: '100%',
            borderRadius: '128px 128px 2px 2px',
            overflow: 'hidden',
            background: 'repeating-linear-gradient(90deg, #7A4429 0 44px, #6A3A22 44px 47px)',
            boxShadow: 'inset 0 0 0 4px rgba(0,0,0,0.25)',
          }}
        >
          <div style={{ position: 'absolute', left: 0, right: 0, top: '34%', height: 12, background: '#2A1A14' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: '78%', height: 12, background: '#2A1A14' }} />
          <div style={{ position: 'absolute', right: 22, top: '56%', width: 18, height: 18, borderRadius: 999, background: '#C9973F', boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.3)' }} />
          <div
            style={{
              position: 'absolute',
              left: 6,
              right: 6,
              top: '44%',
              transform: 'translateY(-50%)',
              color: CREAM,
              textAlign: 'center',
              textShadow: '0 2px 0 rgba(0,0,0,0.6), 0 3px 12px rgba(0,0,0,0.9)',
            }}
          >
            <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1, color: GOLD }}>{doorKey}</div>
            <div style={{ marginTop: 10, fontWeight: 600, fontSize: 24, lineHeight: 1.3 }}>{label}</div>
          </div>
        </div>
      ) : (
        <div
          style={{
            position: 'relative',
            height: '100%',
            borderRadius: '128px 128px 2px 2px',
            overflow: 'hidden',
            background: '#140B10',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <div
            className="mn-glow"
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(ellipse at 50% 70%, ${safe ? 'rgba(246,199,106,0.75)' : 'rgba(255,200,140,0.22)'} 0%, rgba(0,0,0,0) 70%)`,
            }}
          />
          <span style={{ position: 'relative', fontSize: 56, fontWeight: 700, lineHeight: 1, color: safe ? GOLD : CREAM }}>
            {rank ? `#${rank}` : doorKey}
          </span>
          <span style={{ position: 'relative', fontWeight: 500, fontSize: 22, color: SOFT, textAlign: 'center', padding: '0 10px' }}>
            {label}
          </span>
          {stripeColor && (
            <div style={{ position: 'absolute', left: 16, right: 16, bottom: 0, height: 12, borderRadius: '6px 6px 0 0', background: stripeColor }} />
          )}
        </div>
      )}
    </div>
    <div aria-hidden="true" style={{ width: '112%', height: 14, marginTop: -2, borderRadius: 999, background: '#EDE3E8', opacity: 0.85, boxShadow: '0 6px 10px rgba(0,0,0,0.4)' }} />
  </div>
);

// ============================================================================
// 5. ROOM 4: STAIRWAY TO THE THRONE PROPS (ขั้นบันไดพรมแดง + คบเพลิง + ซุ้มบัลลังก์)
// ============================================================================

export const ThronePortalArch: React.FC = () => (
  <div
    aria-hidden="true"
    className="mn-glow"
    style={{
      width: 170,
      height: 232,
      borderRadius: '85px 85px 0 0',
      background: 'radial-gradient(ellipse at 50% 80%, #FFF0C8 0%, #F6C76A 40%, #8E2A31 100%)',
      boxShadow: '0 0 80px 24px rgba(246,199,106,0.45)',
    }}
  />
);

export const StairTorch: React.FC = () => (
  <div style={{ position: 'relative', width: 26, height: 96, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    <div className="mn-flicker" style={{ width: 26, height: 30, borderRadius: 6, background: '#FFD98A', boxShadow: '0 0 26px 12px rgba(255,200,110,0.55)' }} />
    <div style={{ width: 10, height: 66, background: '#2A1E28' }} />
  </div>
);
