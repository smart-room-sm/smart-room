import React from 'react';

/**
 * SMART ROOM 6-ray radial star mark:
 * - Left ray is a ">" chevron pointing towards the center
 * - Other rays are rounded pills radiating outwards (top, bottom, top-right, bottom-right)
 * - Color: #22C55E / #10B981
 */
export function BrandIcon({ size = 40, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Top Pill (12 o'clock) */}
      <rect
        x="92"
        y="22"
        width="16"
        height="44"
        rx="8"
        fill="#22C55E"
      />
      {/* Bottom Pill (6 o'clock) */}
      <rect
        x="92"
        y="134"
        width="16"
        height="44"
        rx="8"
        fill="#22C55E"
      />
      {/* Top-Right Pill (~2 o'clock / 30 deg) */}
      <rect
        x="130"
        y="50"
        width="16"
        height="44"
        rx="8"
        transform="rotate(60 138 72)"
        fill="#22C55E"
      />
      {/* Bottom-Right Pill (~4 o'clock / 120 deg) */}
      <rect
        x="130"
        y="106"
        width="16"
        height="44"
        rx="8"
        transform="rotate(120 138 128)"
        fill="#22C55E"
      />
      {/* Chevron ">" on the left: rounded thick stroke pointing into center */}
      <path
        d="M 52 68 L 94 100 L 52 132"
        stroke="#22C55E"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({ size = 38, variant = 'dark', showSubtext = true, className = '' }) {
  const isDarkBg = variant === 'dark'; // on dark backgrounds: SMART is white, ROOM is green

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <div className="relative flex items-center justify-center">
        <BrandIcon size={size} />
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-center tracking-tight font-extrabold text-xl sm:text-2xl font-['Outfit']">
          <span className={isDarkBg ? 'text-white' : 'text-[#071326]'}>SMART&nbsp;</span>
          <span className="text-[#22C55E]">ROOM</span>
        </div>
        {showSubtext && (
          <span className={`text-[10px] uppercase font-semibold tracking-widest ${isDarkBg ? 'text-emerald-400/80' : 'text-emerald-700/80'}`}>
            Madrasa System
          </span>
        )}
      </div>
    </div>
  );
}

export default BrandLogo;
