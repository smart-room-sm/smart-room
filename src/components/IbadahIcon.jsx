import React from 'react';

/**
 * Clean, minimal Lucide-matched outline line icon depicting a child/person raising a hand.
 * Uses uniform stroke width (2px), round caps/joins, and stroke="currentColor" with no fills
 * so it inherits active/inactive colors identically across all nav bars, cards, and headers.
 */
export default function IbadahIcon({ className = 'w-5 h-5', ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Head */}
      <circle cx="11" cy="6" r="2.5" />
      {/* Left side, shoulder, and raised right arm */}
      <path d="M6 20.5v-4.5a4 4 0 0 1 4-4h2c3.5 0 6-2.5 6-6V3.5" />
      {/* Inner torso strokes */}
      <path d="M9 16.5v4" />
      <path d="M14 14.5v6" />
    </svg>
  );
}
