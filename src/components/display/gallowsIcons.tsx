import React from 'react';

/** Drawn signs of the killing floor. They take the size of the text around them. */
const Icon: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <svg
    viewBox="0 0 40 40"
    aria-hidden="true"
    className={className}
    style={{ width: '1.2em', height: '1.2em', flex: 'none', display: 'inline-block', verticalAlign: '-0.22em' }}
  >
    {children}
  </svg>
);

export const SkullIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <path
      d="M20 3C10 3 4 9 4 18c0 5 2 8 6 10v6c0 2 1 3 3 3h14c2 0 3-1 3-3v-6c4-2 6-5 6-10C36 9 30 3 20 3z"
      fill="#efe4cc"
      stroke="#241513"
      strokeWidth="2"
    />
    <path d="M9 19c0-4 8-4 8 0s-8 6-8 0zM23 19c0-4 8-4 8 0s-8 6-8 0zM20 23l3 5h-6z" fill="#241513" />
    <path d="M16 31v6M20 31v6M24 31v6" stroke="#241513" strokeWidth="2" />
  </Icon>
);

export const HeartIcon: React.FC<{ className?: string; isEmpty?: boolean }> = ({
  className,
  isEmpty,
}) => (
  <Icon className={className}>
    <path
      d="M20 36C8 27 3 21 3 14 3 8 7 4 12 4c4 0 6 2 8 5 2-3 4-5 8-5 5 0 9 4 9 10 0 7-5 13-17 22z"
      fill={isEmpty ? '#2a2220' : '#d32231'}
      stroke={isEmpty ? '#6d5f58' : '#4d070d'}
      strokeWidth="2.4"
    />
    {!isEmpty && <path d="M9 13c0-3 2-4 4-4" fill="none" stroke="#ff9d94" strokeWidth="2.6" strokeLinecap="round" />}
  </Icon>
);

export const CandleIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <path d="M20 2c5 6 6 8 6 11a6 6 0 0 1-12 0c0-3 3-5 6-11z" fill="#ffb52e" stroke="#7a3a08" strokeWidth="1.6" />
    <path d="M13 21h14v12H13z" fill="#f3e7c9" stroke="#3a2a1c" strokeWidth="2" />
    <path d="M7 33h26l-3 5H10z" fill="#8a6a35" stroke="#3a2a1c" strokeWidth="2" />
  </Icon>
);

export const CrownIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <path
      d="M5 33 3 11l10 8 7-14 7 14 10-8-2 22z"
      fill="#f2b933"
      stroke="#5a3606"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M6 27h28" stroke="#5a3606" strokeWidth="2" />
    <circle cx="20" cy="22" r="2.6" fill="#b5121f" />
  </Icon>
);

export const AxeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <path d="M18 3h5v35h-5z" fill="#7b5532" stroke="#2c1a0e" strokeWidth="1.8" />
    <path d="M23 7c6 0 10-3 13-5 2 8 2 14 0 20-3-2-7-5-13-5zM18 8l-7 2v5l7 2z" fill="#c3c8c6" stroke="#23201e" strokeWidth="2" strokeLinejoin="round" />
  </Icon>
);

export const CoinsIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <g fill="#f2b933" stroke="#5a3606" strokeWidth="2">
      <ellipse cx="13" cy="33" rx="10" ry="4.5" />
      <ellipse cx="13" cy="27" rx="10" ry="4.5" />
      <ellipse cx="27" cy="31" rx="10" ry="4.5" />
      <ellipse cx="27" cy="25" rx="10" ry="4.5" />
      <ellipse cx="27" cy="19" rx="10" ry="4.5" />
      <ellipse cx="19" cy="11" rx="10" ry="4.5" />
    </g>
  </Icon>
);

export const LockIcon: React.FC<{ className?: string }> = ({ className }) => (
  <Icon className={className}>
    <path d="M12 19v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#b9bdb9" strokeWidth="4" />
    <path d="M7 18h26v18H7z" fill="#8d9490" stroke="#1d1a19" strokeWidth="2" />
    <path d="M20 23a3 3 0 0 1 2 5l1 5h-6l1-5a3 3 0 0 1 2-5z" fill="#1d1a19" />
  </Icon>
);
