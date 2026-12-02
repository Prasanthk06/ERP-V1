import React from 'react';

/**
 * High-definition dark curved glass + intertwined metallic blue ribbon fallback
 * rendered when WebGL is unavailable, lost, or while the 3D canvas lazy-loads.
 */
export const StaticSculptureFallback: React.FC = () => {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#030303] select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="curvedGlassBg" cx="50%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#030303" />
            <stop offset="68%" stopColor="#090B10" />
            <stop offset="92%" stopColor="#16171B" />
            <stop offset="100%" stopColor="#030303" />
          </radialGradient>
          <radialGradient id="lowerBlueWash" cx="50%" cy="88%" r="48%">
            <stop offset="0%" stopColor="#2855FF" stopOpacity="0.24" />
            <stop offset="55%" stopColor="#10235F" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#030303" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ribbonBlueChrome" x1="650" y1="120" x2="960" y2="460" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C9E0FF" />
            <stop offset="35%" stopColor="#2855FF" />
            <stop offset="70%" stopColor="#10235F" />
            <stop offset="100%" stopColor="#C9E0FF" />
          </linearGradient>
        </defs>

        <rect width="1440" height="900" fill="#030303" />
        <ellipse cx="720" cy="450" rx="820" ry="395" fill="url(#curvedGlassBg)" stroke="rgba(201,224,255,0.16)" strokeWidth="1.5" />
        <rect width="1440" height="900" fill="url(#lowerBlueWash)" />

        {/* Intertwined Metallic Blue Ribbon Knot Motif at ~56% left, ~32% top */}
        <g transform="translate(806, 288)">
          <path
            d="M -115 -15 C -125 -105, -20 -155, 65 -110 C 135 -72, 145 35, 82 98 C 22 156, -85 132, -118 55"
            stroke="url(#ribbonBlueChrome)"
            strokeWidth="28"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M -68 -118 C 12 -162, 118 -112, 126 -18 C 134 72, 48 142, -45 124 C -125 108, -148 12, -98 -68"
            stroke="#244DD8"
            strokeOpacity="0.88"
            strokeWidth="22"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="0" cy="0" r="56" fill="#030303" stroke="#C9E0FF" strokeOpacity="0.45" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
};
