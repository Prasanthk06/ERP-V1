import React from 'react';
import type { CorporateService } from '@/types/domain.types';

interface ServiceCardVisualProps {
  serviceId: string;
  iconName: CorporateService['iconName'];
  serviceName: string;
  webglActive?: boolean;
}

/**
 * Renders an obsidian-slate architectural studio showcase bay for the live
 * shared WebGL floating 3D metallic sculpture (falling back cleanly to SVG
 * sculptures when WebGL is unavailable).
 */
export const ServiceCardVisual: React.FC<ServiceCardVisualProps> = ({
  serviceId,
  iconName,
  serviceName,
  webglActive = false,
}) => {
  const uid = serviceId.replace(/[^a-zA-Z0-9]/g, '');

  const renderSculpture = () => {
    // 1. Corporate Operations Advisory: Intertwined silver & glass ribbon
    if (serviceId.includes('advisory') || iconName === 'compass') {
      return (
        <g>
          <path
            d="M 55 155 C 55 85, 115 48, 165 78 C 205 102, 200 164, 150 176 C 102 186, 75 138, 108 98"
            stroke={`url(#silverMetal-${uid})`}
            strokeWidth="22"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 96 62 C 152 38, 212 72, 204 134 C 196 184, 128 192, 92 146"
            stroke={`url(#glassBlue-${uid})`}
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 64 148 C 68 88, 118 56, 162 80"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    }

    // 2. Client Intake & Compliance Readiness: Transparent architectural glass shield
    if (serviceId.includes('compliance') || iconName === 'shield') {
      return (
        <g>
          <path
            d="M 130 42 L 198 68 V 118 C 198 158, 166 186, 130 198 C 94 186, 62 158, 62 118 V 68 L 130 42 Z"
            fill={`url(#glassPlane-${uid})`}
            stroke={`url(#silverMetal-${uid})`}
            strokeWidth="4"
          />
          <path
            d="M 130 58 L 182 78 V 116 C 182 148, 156 170, 130 180 C 104 170, 78 148, 78 116 V 78 L 130 58 Z"
            fill={`url(#glassBlue-${uid})`}
            fillOpacity="0.45"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1.5"
          />
          <path
            d="M 108 118 L 124 134 L 154 98"
            stroke="#14243B"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    // 3. Enterprise Workflow Modernization: Interconnected metallic pathways & glass bridges
    if (serviceId.includes('workflow') || iconName === 'workflow') {
      return (
        <g>
          <rect
            x="56"
            y="62"
            width="148"
            height="34"
            rx="17"
            transform="rotate(-12 130 79)"
            fill={`url(#glassPlane-${uid})`}
            stroke={`url(#silverMetal-${uid})`}
            strokeWidth="3"
          />
          <rect
            x="56"
            y="104"
            width="148"
            height="34"
            rx="17"
            transform="rotate(8 130 121)"
            fill={`url(#glassBlue-${uid})`}
            fillOpacity="0.6"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <rect
            x="64"
            y="142"
            width="132"
            height="30"
            rx="15"
            transform="rotate(-6 130 157)"
            fill={`url(#silverMetal-${uid})`}
            fillOpacity="0.85"
          />
          <circle cx="90" cy="84" r="9" fill="#2855FF" />
          <circle cx="172" cy="126" r="9" fill="#14243B" />
        </g>
      );
    }

    // 4. Executive Reporting & CRM Alignment: Transparent glass analytics sculpture
    if (serviceId.includes('analytics') || iconName === 'barChart') {
      return (
        <g>
          <rect
            x="66"
            y="112"
            width="30"
            height="68"
            rx="8"
            fill={`url(#glassPlane-${uid})`}
            stroke={`url(#silverMetal-${uid})`}
            strokeWidth="2.5"
          />
          <rect
            x="114"
            y="84"
            width="32"
            height="96"
            rx="8"
            fill={`url(#glassBlue-${uid})`}
            fillOpacity="0.7"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <rect
            x="164"
            y="54"
            width="32"
            height="126"
            rx="8"
            fill={`url(#silverMetal-${uid})`}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <path
            d="M 56 108 C 94 102, 134 78, 198 46"
            stroke="#2855FF"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="198" cy="46" r="5.5" fill="#2855FF" />
        </g>
      );
    }

    // 5. Dedicated Corporate Service Desk: Interconnected silver & glass rings
    if (serviceId.includes('retainer') || iconName === 'briefcase') {
      return (
        <g>
          <circle
            cx="112"
            cy="118"
            r="46"
            fill={`url(#glassPlane-${uid})`}
            fillOpacity="0.55"
            stroke={`url(#silverMetal-${uid})`}
            strokeWidth="12"
          />
          <circle
            cx="150"
            cy="110"
            r="44"
            fill="none"
            stroke={`url(#glassBlue-${uid})`}
            strokeWidth="11"
          />
          <circle
            cx="150"
            cy="110"
            r="44"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.8"
            strokeWidth="2"
          />
        </g>
      );
    }

    // 6. Multi-Entity Transformation Program: Architectural glass towers
    return (
      <g>
        <path
          d="M 66 178 V 96 L 98 80 V 178 Z"
          fill={`url(#glassPlane-${uid})`}
          stroke={`url(#silverMetal-${uid})`}
          strokeWidth="2.5"
        />
        <path
          d="M 106 178 V 54 L 146 38 V 178 Z"
          fill={`url(#glassBlue-${uid})`}
          fillOpacity="0.72"
          stroke="#FFFFFF"
          strokeWidth="2.2"
        />
        <path
          d="M 154 178 V 74 L 194 60 V 178 Z"
          fill={`url(#silverMetal-${uid})`}
          fillOpacity="0.9"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
      </g>
    );
  };

  return (
    <div
      className="relative flex h-[138px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1E293B] bg-[radial-gradient(ellipse_at_50%_18%,#1C2B4B_0%,#0E1629_58%,#060A13_100%)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_12px_28px_-14px_rgba(15,23,42,0.5)] sm:h-[148px]"
      aria-label={`${serviceName} visual sculpture`}
    >
      {/* Ambient studio pedestal rim & spotlight reflection */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-2 mx-auto h-7 w-3/5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(56,118,255,0.34)_0%,rgba(40,85,255,0.08)_55%,transparent_80%)] blur-md"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-4 left-1/2 h-4 w-36 -translate-x-1/2 rounded-[100%] border border-white/10 bg-white/[0.02]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,0.08),transparent_48%)]"
        aria-hidden="true"
      />

      {!webglActive && (
        <svg
          viewBox="0 0 260 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 h-full w-auto max-w-[220px]"
        >
          <defs>
            <linearGradient id={`silverMetal-${uid}`} x1="40" y1="30" x2="220" y2="190" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="32%" stopColor="#DCE5F0" />
              <stop offset="68%" stopColor="#94A7C2" />
              <stop offset="100%" stopColor="#E6EDF6" />
            </linearGradient>

            <linearGradient id={`glassBlue-${uid}`} x1="50" y1="40" x2="210" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DCE5F0" />
              <stop offset="48%" stopColor="#6D94F5" />
              <stop offset="100%" stopColor="#2855FF" />
            </linearGradient>

            <linearGradient id={`glassPlane-${uid}`} x1="60" y1="40" x2="200" y2="190" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#E5ECF6" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#CBD7E8" stopOpacity="0.72" />
            </linearGradient>

            <radialGradient id={`studioFloorShadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2855FF" stopOpacity="0.35" />
              <stop offset="65%" stopColor="#1E3A8A" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft studio contact shadow */}
          <ellipse cx="130" cy="196" rx="76" ry="12" fill={`url(#studioFloorShadow-${uid})`} />

          {renderSculpture()}
        </svg>
      )}
    </div>
  );
};
