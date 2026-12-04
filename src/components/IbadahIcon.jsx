import React from 'react';

/**
 * Clean, minimal Lucide-matched outline line icon depicting a child sitting
 * and raising both hands in dua/prayer.
 * Uses uniform 2px stroke weight, round caps/joins, and stroke="currentColor"
 * with no solid fills so it matches Home, Homework, Attendance, and Menu icons.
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
      <circle cx="12" cy="5.75" r="2.25" />
      {/* Both hands raised upward in dua */}
      <path d="M5.5 5.5C5.5 9.5 6.8 11.5 9.5 11.5h5c2.7 0 4-2 4-6" />
      {/* Sitting torso and folded legs */}
      <path d="M9.5 11.5v4.2l-3.2 2.4c-.9.7-.4 2.1.7 2.1h10c1.1 0 1.6-1.4.7-2.1l-3.2-2.4v-4.2" />
      {/* Seated lap line */}
      <path d="M9.5 16.2c1.6.9 3.4.9 5 0" />
    </svg>
  );
}
