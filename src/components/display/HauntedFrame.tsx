import React from 'react';
import { KRAMPUS_SPRITES } from '../../utils/krampusSprites';
import '../../styles/hauntedFrame.css';

/** Krampus's crest on top of a frame: two horns around his face. */
const Crest: React.FC = () => (
  <svg className="hf-crest" viewBox="0 0 120 44" aria-hidden="true">
    <path
      d="M46 40C22 40 8 26 6 4c8 12 20 16 34 18zM74 40c24 0 38-14 40-36-8 12-20 16-34 18z"
      fill="#2b2320"
      stroke="#d9a441"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <circle cx="60" cy="27" r="15" fill="#a5121e" stroke="#d9a441" strokeWidth="3" />
    <path
      d="M52 24l6 4M68 24l-6 4M53 34q7 5 14 0"
      stroke="#f6c76a"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

/** A picture in the mansion's own frame. The picture itself is shown as it is. */
export const HauntedFrame: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => (
  <div className={`hf ${className}`}>
    <Crest />
    <img src={src} alt={alt} />
    <i />
    <i />
    <i />
    <i />
  </div>
);

const Candle: React.FC = () => (
  <svg className="hf-candle" viewBox="0 0 40 120" aria-hidden="true">
    <ellipse className="hf-glow" cx="20" cy="22" rx="20" ry="24" fill="#ffb84a" opacity="0.28" />
    <path
      className="hf-flame"
      d="M20 4c7 10 9 16 9 21a9 9 0 0 1-18 0c0-5 2-11 9-21z"
      fill="#ffd45a"
      stroke="#ff8a1f"
      strokeWidth="2"
    />
    <path d="M10 38h20v54H10z" fill="#e9dcbc" stroke="#241612" strokeWidth="2" />
    <path d="M10 40c4 0 3 14 6 14s2-10 5-10 2 20 5 20 1-24 4-24" fill="#fff6e0" />
    <path d="M2 92h36l-6 10H8zM16 102h8v14h-8z" fill="#3b2b1a" stroke="#d9a441" strokeWidth="2" />
  </svg>
);

/** A picture the GM puts up: it comes down on chains onto the mansion's wall, and Krampus shows it. */
export const PictureOnWall: React.FC<{
  src: string;
  caption?: string | null;
  children?: React.ReactNode;
}> = ({ src, caption, children }) => (
  <div className="hf-wall" role="dialog" aria-label={caption || 'รูปประกอบ'}>
    <figure key={src} className="hf-hang">
      <HauntedFrame src={src} alt={caption || 'รูปประกอบ'} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
    <Candle />
    <Candle />
    <img className="hf-host" src={KRAMPUS_SPRITES.lantern} alt="" />
    {children}
  </div>
);
