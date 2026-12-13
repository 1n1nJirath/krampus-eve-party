import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Fixed full-screen layer that renders a strict 1920x1080 stage scaled cleanly
 * to fit any projector viewport without overflow.
 */
export const Stage1920: React.FC<{
  children: React.ReactNode;
  zIndex?: number;
  background?: string;
  className?: string;
  onClick?: () => void;
}> = ({ children, zIndex = 40, background = '#120D0D', className = '', onClick }) => {
  const [scale, setScale] = useState(() =>
    typeof window === 'undefined' ? 1 : Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
  );
  useEffect(() => {
    const onResize = () =>
      setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const node = (
    <div
      className={`fixed inset-0 overflow-hidden select-none ${className}`}
      style={{ zIndex, background }}
      onClick={onClick}
    >
      <div
        className="stage1920"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 1920,
          height: 1080,
          marginLeft: -960,
          marginTop: -540,
          transform: `scale(${scale})`,
          transformOrigin: '50% 50%',
          overflow: 'hidden',
          color: '#FFF6EA',
          fontFamily: "'IBM Plex Sans Thai Looped', sans-serif",
        }}
      >
        <style>{'.stage1920 img{max-width:none}'}</style>
        {children}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};

export const TEXT_ON_ART = '0 2px 0 rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.95)';
export const TEAM_STAGE_COLORS = ['#FCA5A5', '#6EE7B7', '#FDE68A', '#8CC8F0'] as const;
export const teamColorSlot = (teamNumber: number) => (Math.max(1, teamNumber) - 1) % 4;
export const TALL_FONT = "'Noto Serif Thai', 'IBM Plex Sans Thai Looped', serif";
export const VOICE_FONT = "'IBM Plex Sans Thai Looped', sans-serif";
