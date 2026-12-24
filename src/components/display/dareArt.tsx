import React from 'react';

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
