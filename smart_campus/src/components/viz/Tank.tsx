'use client';

import { useId } from 'react';

interface VerticalWaterTankProps {
  level: number | null | undefined;
  valueText?: string;
  label?: string;
  lowMark?: number | null;
  highMark?: number | null;
  height?: number;
}

/**
 * Bon nuoc doc 3D: hinh tru thuy tinh co mieng ellipse, thanh tru trong suot,
 * nuoc gradient 3D + song 2 lop + bong bong, vet sang kinh va chan de do bong.
 */
export function VerticalWaterTank({
  level,
  valueText,
  label = 'Mực nước',
  lowMark = null,
  highMark = null,
  height = 190,
}: VerticalWaterTankProps) {
  const uid = useId().replace(/:/g, '');
  const pct = level === null || level === undefined || Number.isNaN(level) ? null : Math.max(0, Math.min(100, level));
  const filled = pct ?? 0;
  const innerTop = 14;
  const innerBottom = 100;
  const innerH = innerBottom - innerTop;
  const waterTop = innerBottom - (filled / 100) * innerH;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ height }}>
        <svg
          viewBox="0 0 110 124"
          className="h-full drop-shadow-[0_10px_14px_rgba(17,17,17,.16)]"
          style={{ width: (height * 110) / 124 }}
          role="img"
          aria-label={`${label} ${pct === null ? 'N/A' : `${pct}%`}`}
        >
          <defs>
            <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="0.18" stopColor="#F6F2E7" stopOpacity="0.55" />
              <stop offset="0.55" stopColor="#E7E0CF" stopOpacity="0.25" />
              <stop offset="0.86" stopColor="#B9B19C" stopOpacity="0.55" />
              <stop offset="1" stopColor="#8A8371" stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id={`water-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#BFEFFF" />
              <stop offset="0.25" stopColor="#5CC3E8" />
              <stop offset="0.65" stopColor="#1E94C8" />
              <stop offset="1" stopColor="#0C5E8F" />
            </linearGradient>
            <linearGradient id={`waterDeep-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0F6E6E" stopOpacity="0.25" />
              <stop offset="1" stopColor="#0B3F63" stopOpacity="0.55" />
            </linearGradient>
            <radialGradient id={`cap-${uid}`} cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.55" stopColor="#DDD5C3" />
              <stop offset="1" stopColor="#8A8371" />
            </radialGradient>
            <clipPath id={`clip-${uid}`}>
              <path d="M18 16 Q55 6 92 16 L92 98 Q55 112 18 98 Z" />
            </clipPath>
          </defs>

          {/* chan de do bong */}
          <ellipse cx="55" cy="113" rx="38" ry="6" fill="rgba(17,17,17,.14)" />
          {/* than tru thuy tinh */}
          <path d="M18 16 Q55 6 92 16 L92 98 Q55 112 18 98 Z" fill={`url(#glass-${uid})`} stroke="rgba(17,17,17,.22)" strokeWidth="1.6" />

          {/* nuoc */}
          <g clipPath={`url(#clip-${uid})`}>
            {pct !== null && pct > 0 && (
              <>
                <rect x="10" y={waterTop} width="90" height={innerBottom - waterTop + 20} fill={`url(#water-${uid})`} />
                <rect x="10" y={waterTop} width="90" height={innerBottom - waterTop + 20} fill={`url(#waterDeep-${uid})`} />
                {/* song 2 lop */}
                <g className="viz-wave">
                  <path
                    d={`M -10 ${waterTop} q 12 -4 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 V 130 H -10 Z`}
                    fill="#9BE7FF"
                    opacity="0.55"
                  />
                  <path
                    d={`M -10 ${waterTop + 4} q 12 4 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 V 130 H -10 Z`}
                    fill="#0F6E6E"
                    opacity="0.3"
                  />
                </g>
                {/* bong bong */}
                {[0, 1, 2, 3, 4].map((i) => (
                  <circle
                    key={i}
                    cx={26 + i * 13}
                    cy={innerBottom - 8 - ((i * 19) % Math.max(10, filled * 0.8))}
                    r={1.8 + (i % 3) * 0.7}
                    fill="#FFFFFF"
                    opacity="0.6"
                    className="viz-tank-bubble"
                    style={{ animationDelay: `${i * 0.65}s` }}
                  />
                ))}
              </>
            )}
          </g>

          {/* vach do */}
          {[20, 40, 60, 80, 100].map((v) => {
            const y = innerBottom - (v / 100) * innerH;
            return <line key={v} x1="86" y1={y} x2="97" y2={y} stroke="rgba(17,17,17,.35)" strokeWidth="1" strokeLinecap="round" />;
          })}
          {lowMark !== null && lowMark >= 0 && lowMark <= 100 && (
            <line
              x1="18"
              y1={innerBottom - (lowMark / 100) * innerH}
              x2="92"
              y2={innerBottom - (lowMark / 100) * innerH}
              stroke="#8A2B1B"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
          )}
          {highMark !== null && highMark >= 0 && highMark <= 100 && (
            <line
              x1="18"
              y1={innerBottom - (highMark / 100) * innerH}
              x2="92"
              y2={innerBottom - (highMark / 100) * innerH}
              stroke="#0F6E6E"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
          )}

          {/* vet sang kinh doc + mieng bon ellipse */}
          <path d="M26 20 L26 94" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
          <path d="M30 22 L30 90" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="55" cy="16" rx="37" ry="8" fill="none" stroke="rgba(17,17,17,.18)" strokeWidth="1.4" />
          <ellipse cx="55" cy="16" rx="30" ry="5" fill={`url(#cap-${uid})`} opacity="0.55" />
        </svg>

        <div className="absolute inset-x-0 top-[44%] text-center">
          <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#111111] drop-shadow-[0_1px_0_rgba(255,255,255,.85)]">
            {pct === null ? 'N/A' : `${pct.toFixed(0)}%`}
          </p>
          {valueText && (
            <p className="mt-1 rounded-full bg-white/80 px-2 py-0.5 text-[10.5px] font-extrabold text-[#0F5E7A] shadow-sm inline-block">
              {valueText}
            </p>
          )}
        </div>
      </div>
      <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[#6B6455]">{label}</p>
    </div>
  );
}
