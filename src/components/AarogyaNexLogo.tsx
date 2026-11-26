import React, { useId, useState } from 'react';
import {
  AAROGYANEX_ECG_PATH,
  AAROGYANEX_LOGO_ASSET_PATH,
  AAROGYANEX_LOGO_VIEWBOX,
  AAROGYANEX_LOGO_WORDMARK,
  getLogoSizeSpec,
  type AarogyaNexLogoSize
} from '../utils/logoConfig';

export interface AarogyaNexLogoProps {
  size?: AarogyaNexLogoSize;
  animated?: boolean;
  className?: string;
  title?: string;
}

/**
 * Animated AarogyaNex Brand Logo wrapping the official user-uploaded shield emblem
 * with GPU-composited levitation, pulsing cyan-emerald plasma aura, orbital care ring,
 * live sweeping ECG energy beam, corrected glowing AAROGYANEX wordmark, metallic glass sheen,
 * and full prefers-reduced-motion support.
 */
export const AarogyaNexLogo: React.FC<AarogyaNexLogoProps> = ({
  size = 'md',
  animated = true,
  className = '',
  title = 'AarogyaNex — Intelligent Health Care Management System'
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const spec = getLogoSizeSpec(size);

  const ringGradId = `anx-ring-${uid}`;
  const ecgGradId = `anx-ecg-${uid}`;
  const wordGradId = `anx-word-${uid}`;
  const glowFilterId = `anx-glow-${uid}`;
  const wordGlowId = `anx-word-glow-${uid}`;

  if (spec.isWideShowcase) {
    return (
      <div
        data-testid={`aarogyanex-logo-${size}`}
        data-animated={animated ? 'true' : 'false'}
        className={`relative inline-flex items-center justify-center shrink-0 select-none group ${
          animated ? 'anx-logo-float' : ''
        } ${className}`}
        style={{ width: spec.width, height: spec.height }}
        title={title}
      >
        {/* Outer breathing plasma aura synced to the shield's cyan-emerald glow */}
        {spec.showOuterHalo && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-2.5 rounded-3xl bg-gradient-to-r from-cyan-500/35 via-teal-400/25 to-sky-500/35 blur-xl ${
              animated ? 'anx-aura-breathe' : 'opacity-45'
            }`}
          />
        )}

        {/* Animated Luminous Border Container (exact 3:2 match to 1599x1066 logo) */}
        <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#030A13] border border-cyan-400/40 shadow-[0_0_28px_rgba(34,211,238,0.28)] transition-all duration-300 ease-out group-hover:scale-[1.03] group-hover:border-cyan-300/75 group-hover:shadow-[0_0_38px_rgba(34,211,238,0.45)]">
          {/* Official Uploaded AarogyaNex Shield Logo */}
          {!imgFailed ? (
            <img
              src={AAROGYANEX_LOGO_ASSET_PATH}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-transform duration-500 ${
                animated ? 'anx-logo-energy-pulse' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-teal-950 to-cyan-950 text-cyan-300 font-black tracking-widest text-lg">
              {AAROGYANEX_LOGO_WORDMARK}
            </div>
          )}

          {/* Seamless dark obsidian blend over the old misspelled bottom text, preserving the shield apex */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[19.5%]"
            style={{
              background:
                'linear-gradient(to bottom, rgba(3, 10, 19, 0) 0%, rgba(3, 10, 19, 0.94) 18%, #030A13 30%, #030A13 100%)'
            }}
          />

          {/* Corrected Luminous Futuristic "AAROGYANEX" Wordmark (with "A" after "Y") */}
          <div
            data-testid="aarogyanex-logo-wordmark"
            className="pointer-events-none absolute inset-x-0 bottom-[2.2%] flex items-center justify-center px-3 z-10"
          >
            <svg
              viewBox="0 0 240 28"
              className={`w-[86%] h-[22px] overflow-visible ${
                animated ? 'anx-logo-energy-pulse' : ''
              }`}
              role="img"
              aria-label={AAROGYANEX_LOGO_WORDMARK}
            >
              <defs>
                <linearGradient id={wordGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#8EF9FF" />
                  <stop offset="48%" stopColor="#46D6FF" />
                  <stop offset="100%" stopColor="#2692F0" />
                </linearGradient>
                <filter id={wordGlowId} x="-15%" y="-35%" width="130%" height="170%">
                  <feGaussianBlur stdDeviation="1.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <text
                x="120"
                y="22"
                textAnchor="middle"
                fill={`url(#${wordGradId})`}
                filter={`url(#${wordGlowId})`}
                fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
                fontWeight="800"
                fontSize="21.5"
                letterSpacing="3.2"
              >
                {AAROGYANEX_LOGO_WORDMARK}
              </text>
            </svg>
          </div>

          {/* Synchronized Live ECG Laser Energy Sweep directly over the shield's heartbeat line */}
          {animated && (
            <svg
              aria-hidden="true"
              viewBox="0 0 120 40"
              preserveAspectRatio="none"
              className="pointer-events-none absolute left-0 right-0 w-full h-[30%] mix-blend-screen"
              style={{ top: '26.5%' }}
            >
              <defs>
                <linearGradient id={ecgGradId} x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0" />
                  <stop offset="35%" stopColor="#67E8F9" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#FFFFFF" stopOpacity="1" />
                  <stop offset="80%" stopColor="#2DD4BF" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                </linearGradient>
                <filter id={glowFilterId} x="-20%" y="-40%" width="140%" height="180%">
                  <feGaussianBlur stdDeviation="1.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path
                d={AAROGYANEX_ECG_PATH}
                fill="none"
                stroke={`url(#${ecgGradId})`}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#${glowFilterId})`}
                pathLength={100}
                strokeDasharray="28 72"
                className="anx-ecg-sweep"
              />
            </svg>
          )}

          {/* Radial center pulse glow behind the medical cross */}
          {animated && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full bg-cyan-400/25 blur-xl mix-blend-screen anx-cross-breathe"
            />
          )}

          {/* Diagonal Metallic Specular Glass Sheen */}
          {animated && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-24deg] bg-gradient-to-r from-transparent via-cyan-100/30 to-transparent mix-blend-screen anx-hero-sheen"
            />
          )}

          {/* Crisp inner glass bevel highlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-cyan-200/20"
          />
        </div>
      </div>
    );
  }

  // Compact animated shield medallion for Top Navbar (md), Sidebar (sm), Synopsis (md), and Letterheads (lg)
  return (
    <div
      data-testid={`aarogyanex-logo-${size}`}
      data-animated={animated ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center shrink-0 select-none group ${className}`}
      style={{ width: spec.width, height: spec.height }}
      title={title}
    >
      {/* Subtle breathing plasma glow */}
      {spec.showOuterHalo && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-cyan-500/40 via-teal-400/25 to-sky-400/40 blur-md ${
            animated ? 'anx-aura-breathe' : 'opacity-40'
          }`}
        />
      )}

      {/* Rotating Luminous Orbital Care Ring around the shield medallion */}
      {spec.showOrbitRing && (
        <svg
          aria-hidden="true"
          viewBox={AAROGYANEX_LOGO_VIEWBOX}
          className={`pointer-events-none absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] overflow-visible z-20 ${
            animated ? 'anx-orbit-spin' : ''
          }`}
        >
          <defs>
            <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="50%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke={`url(#${ringGradId})`}
            strokeWidth="2.4"
            strokeOpacity="0.72"
            strokeDasharray="48 24 14 24"
            strokeLinecap="round"
          />
          <circle cx="60" cy="4" r="3.6" fill="#67E8F9" />
          <circle cx="60" cy="116" r="2.8" fill="#5EEAD4" />
        </svg>
      )}

      {/* Circular Shield Medallion tightly framing the uploaded shield crest (1599x1066) */}
      <div className="relative z-10 w-full h-full rounded-full overflow-hidden bg-[#030914] border border-cyan-400/45 shadow-lg shadow-cyan-500/25 transition-transform duration-300 ease-out group-hover:scale-105">
        {!imgFailed ? (
          <img
            src={AAROGYANEX_LOGO_ASSET_PATH}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover ${
              animated ? 'anx-medallion-pulse' : ''
            }`}
            style={{
              transform: 'scale(1.26) translateY(6.4%)'
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-cyan-700 to-emerald-600 text-white font-black text-xs">
            AN
          </div>
        )}

        {/* Sweeping metallic light sheen across the medallion */}
        {animated && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-full w-full skew-x-[-24deg] bg-gradient-to-r from-transparent via-cyan-100/35 to-transparent mix-blend-screen anx-hero-sheen"
          />
        )}
      </div>
    </div>
  );
};
