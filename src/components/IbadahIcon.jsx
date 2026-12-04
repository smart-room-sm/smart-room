import React from 'react';

/**
 * Clean, crisp vector SVG line icon for Ibadah depicting a kneeling/praying figure
 * raising hands in dua (hollow circular ring head above kneeling body contour).
 * Built on viewBox="0 0 48 48" with strokeWidth="4" (exact visual parity with 24x24
 * Lucide 2px stroke icons) and stroke="currentColor" for theme/state inheritance.
 */
export default function IbadahIcon({ className = 'w-5 h-5', ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Hollow circular ring head */}
      <circle cx="23" cy="11" r="6" />
      {/* Kneeling posture, shoulder curve, and raised/angled arm */}
      <path d="M11 42.5h21a3.5 3.5 0 0 0 0-7H20a3.5 3.5 0 0 1-3.5-3.5v-5.5a4 4 0 0 1 4-4h2.2c2 0 3.3 1 4.4 3L31.5 32l7-7" />
      {/* Vertical front torso contour */}
      <path d="M25 23.5V31" />
    </svg>
  );
}
