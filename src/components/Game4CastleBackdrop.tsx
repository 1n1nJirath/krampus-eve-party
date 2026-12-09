import React from 'react';
import { MANOR_ASSETS } from '../config/manorAssets';

interface Game4CastleBackdropProps {
  /** Slightly stronger vignette for text-heavy screens */
  intensity?: 'normal' | 'deep';
}

/**
 * Unified Boxless Dark Gothic Castle Grand Staircase Backdrop for Game 4.
 * Provides #120D0D shadows, warm lantern glow, crimson carpet runner, and golden arched doorway.
 */
export const Game4CastleBackdrop: React.FC<Game4CastleBackdropProps> = ({
  intensity = 'normal',
}) => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#120D0D]"
    >
      {/* Castle Grand Staircase Artwork */}
      <img
        src={MANOR_ASSETS.backgrounds.game4Stairs}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
      />

      {/* Deep Mahogany & Obsidian Atmospheric Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            intensity === 'deep'
              ? 'radial-gradient(ellipse 80% 70% at 50% 35%, rgba(18,13,13,0.68) 0%, rgba(18,13,13,0.88) 65%, rgba(10,6,8,0.97) 100%)'
              : 'radial-gradient(ellipse 80% 70% at 50% 38%, rgba(22,14,16,0.52) 0%, rgba(18,13,13,0.82) 65%, rgba(10,6,8,0.95) 100%)',
        }}
      />

      {/* Subtle Golden Arched Doorway Glow at Top Center-Right */}
      <div
        className="absolute top-[6%] right-[12%] w-[26vw] h-[36vh] rounded-t-full opacity-25 blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 50% 60%, rgba(246,199,106,0.7) 0%, rgba(142,42,49,0.35) 55%, transparent 80%)',
        }}
      />

      {/* Warm Left Lantern Glow */}
      <div
        className="absolute top-[18%] left-[4%] w-[22vw] h-[32vh] rounded-full opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(255,196,107,0.75) 0%, transparent 70%)',
        }}
      />

      {/* Subtle Crimson Carpet Runner Floor Wash */}
      <div
        className="absolute inset-x-0 bottom-0 h-[22vh] opacity-35"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(74,14,23,0.65) 60%, rgba(18,13,13,0.95) 100%)',
        }}
      />
    </div>
  );
};
