import React from 'react';

/**
 * Clean, minimal Lucide-matched outline line icon depicting a kneeling/sitting
 * person raising their hands in dua/ibadah.
 * Uses uniform 2px stroke weight, round caps/joins, and stroke="currentColor"
 * with no solid fills so it harmonizes with Home, Homework, Attendance, and Menu.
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
      <circle cx="10.75" cy="5.5" r="2.5" />
      {/* Kneeling leg, back, shoulder, and bent arm raised in dua */}
      <path d="M5.75 20.25h8.75a1.75 1.75 0 0 0 0-3.5h-4.25a2 2 0 0 1-2-2V12.5a2.25 2.25 0 0 1 2.25-2.25h.75c.85 0 1.45.55 1.95 1.55L15 15l3.25-3.25" />
      {/* Front torso line */}
      <path d="M12.25 11.2v4.2" />
    </svg>
  );
}
