import React from 'react';

/** Steel of the execution frame, stretched to the width of its box. */
export const Blade: React.FC = () => (
  <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 0h100v40L0 27z" fill="#8d9391" />
    <path d="M0 0h100v7H0z" fill="#3a3432" />
    <path d="M0 21l100 13v6L0 27z" fill="#eef1ec" />
    <path d="M12 7h9L12 22H6zM58 7h16L62 27l-13-2z" fill="#a9afac" />
  </svg>
);

/** The same steel with its point in the middle, so nobody can argue about where the wheel stopped. */
export const BladePointer: React.FC = () => (
  <svg viewBox="0 0 40 68" aria-hidden="true">
    <path d="M2 0h36v42L20 67 2 42z" fill="#8d9391" stroke="#17100e" strokeWidth="2" strokeLinejoin="round" />
    <path d="M2 0h36v11H2z" fill="#3a3432" />
    <path d="M3 36l17 23 17-23v6L20 66 3 42z" fill="#eef1ec" />
    <path d="M9 11h7L10 36H6z" fill="#a9afac" />
  </svg>
);

/** A folded ballot. The wax keeps it secret until it is opened. */
export const BallotEnvelope: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 60 42" aria-hidden="true" className={className}>
    <path d="M2 3h56v36H2z" fill="#e6d7b2" stroke="#3a2a1c" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M2 39l22-19M58 39L36 20" fill="none" stroke="#a48d63" strokeWidth="2" />
    <path d="M2 3l28 23L58 3z" fill="#d8c598" stroke="#3a2a1c" strokeWidth="2.4" strokeLinejoin="round" />
    <path
      d="M30 15c4-1 7 1 8 4 3 2 2 7-1 8-1 4-6 4-8 3-4 1-7-2-7-5-2-3-1-6 2-7 1-2 3-3 6-3z"
      fill="#a3141f"
      stroke="#560910"
      strokeWidth="1.6"
    />
    <path d="M26 20l2 4M34 20l-2 4M27 26c2 1 4 1 6 0" stroke="#f0a89f" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
