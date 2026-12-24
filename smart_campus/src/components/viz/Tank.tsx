'use client';

import { useId } from 'react';

interface VerticalWaterTankProps {
  /** Phan tram 0-100 (null = khong co du lieu) */
  level: number | null | undefined;
  /** Nhan gia tri thuc te, vd "10.9 cm" */
  valueText?: string;
  label?: string;
  lowMark?: number | null;
  highMark?: number | null;
  height?: number;
}

/** Bon nuoc doc co song nuoc nhe (SVG + CSS animation), chi ve muc that. */
export function VerticalWaterTank({ level, valueText, label = 'Mực nước', lowMark = null, highMark = null, height = 190 }: VerticalWaterTankProps) {
  const uid = useId().replace(/:/g, '');
  const pct = level === null || level === undefined || Number.isNaN(level) ? null : Math.max(0, Math.min(100, level));
  const filled = pct ?? 0;
  const topY = 100 - filled; // he toa do 0..100

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ height }}>
        <svg viewBox="0 0 100 112" className="h-full" style={{ width: (height * 100) / 112 }} role="img" aria-label={`${label} ${pct === null ? 'N/A' : `${pct}%`}`}>
          <defs>
            <linearGradient id={`wt-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7FD9E8" stopOpacity="0.92" />
              <stop offset="1" stopColor="#0F6E6E" stopOpacity="0.95" />
            </linearGradient>
            <clipPath id={`clip-${uid}`}>
              <rect x="12" y="8" width="76" height="94" rx="10" />
            </clipPath>
          </defs>
          {/* than bon */}
          <rect x="12" y="8" width="76" height="94" rx="10" fill="#FBF8F0" stroke="rgba(17,17,17,.22)" strokeWidth="2" />
          {/* nuoc */}
          <g clipPath={`url(#clip-${uid})`}>
            {pct !== null && pct > 0 && (
              <g className="viz-wave">
                <path
                  d={`M -10 ${topY} q 15 -4 30 0 t 30 0 t 30 0 t 30 0 t 30 0 V 120 H -10 Z`}
                  fill={`url(#wt-${uid})`}
                />
                <path
                  d={`M -10 ${topY + 4} q 15 4 30 0 t 30 0 t 30 0 t 30 0 t 30 0 V 120 H -10 Z`}
                  fill="#0F6E6E"
                  opacity="0.25"
                />
              </g>
            )}
          </g>
          {/* Bong bong nuoc + anh sang mat kinh */}
          {pct !== null && pct > 0 && (
            <g clipPath={`url(#clip-${uid})`}>
              {[0, 1, 2, 3].map((i) => (
                <circle
                  key={i}
                  cx={26 + i * 16}
                  cy={102 - ((i * 23) % 70)}
                  r={2 + (i % 2)}
                  fill="#FFFFFF"
                  opacity="0.55"
                  className="viz-tank-bubble"
                  style={{ animationDelay: `${i * 0.7}s` }}
                />
              ))}
            </g>
          )}
          <path d="M19 14c0 26 0 54 0 78" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
          {/* vach muc */}
          {[20, 40, 60, 80, 100].map((v) => {
            const y = 102 - (v / 100) * 94;
            return (
              <g key={v}>
                <line x1="78" y1={y} x2="88" y2={y} stroke="rgba(17,17,17,.35)" strokeWidth="1" />
              </g>
            );
          })}
          {/* low mark */}
          {lowMark !== null && lowMark >= 0 && lowMark <= 100 && (
            <g>
              <line x1="12" y1={102 - (lowMark / 100) * 94} x2="88" y2={102 - (lowMark / 100) * 94} stroke="#8A2B1B" strokeWidth="2" strokeDasharray="4 3" />
            </g>
          )}
          {highMark !== null && highMark >= 0 && highMark <= 100 && (
            <g>
              <line x1="12" y1={102 - (highMark / 100) * 94} x2="88" y2={102 - (highMark / 100) * 94} stroke="#0F6E6E" strokeWidth="2" strokeDasharray="4 3" />
            </g>
          )}
        </svg>
        <div className="absolute inset-x-0 top-[42%] text-center">
          <p className="text-[20px] font-extrabold leading-none tabular-nums text-[#111111] drop-shadow-[0_1px_0_rgba(255,255,255,.7)]">
            {pct === null ? 'N/A' : `${pct.toFixed(0)}%`}
          </p>
          {valueText && <p className="mt-1 text-[10.5px] font-bold text-[#4A4638]">{valueText}</p>}
        </div>
      </div>
      <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#6B6455]">{label}</p>
    </div>
  );
}
