'use client';

import { useId } from 'react';

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 180) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const s = polar(cx, cy, r, endDeg);
  const e = polar(cx, cy, r, startDeg);
  const large = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`;
}

/** Tien ich: chuan hoa gia tri ve [0,1], tra ve null neu khong co du lieu that. */
export function ratioOf(value: number | null | undefined, min: number, max: number): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export interface Threshold {
  at: number; // gia tri that (cung don vi value)
  color: string;
}

interface SemiGaugeProps {
  value: number | null | undefined;
  min: number;
  max: number;
  unit?: string;
  label?: string;
  decimals?: number;
  color?: string;
  thresholds?: Threshold[];
  emptyText?: string;
  size?: number;
}

/** Gauge nua vong tron (semi-circular) dung SVG thuan, animation stroke-dashoffset. */
export function SemiCircularGauge({
  value,
  min,
  max,
  unit = '',
  label,
  decimals = 0,
  color = '#0F6E6E',
  thresholds = [],
  emptyText = 'N/A',
  size = 160,
}: SemiGaugeProps) {
  const uid = useId().replace(/:/g, '');
  const cx = 100;
  const cy = 100;
  const r = 78;
  const ratio = ratioOf(value, min, max);
  const shown = ratio === null ? 0 : ratio;
  // nua duong tron: 180deg (trai) -> 360deg (phai)
  const arc = arcPath(cx, cy, r, 0, 180);
  const len = Math.PI * r;
  const arcColor = (() => {
    if (ratio === null || thresholds.length === 0) return color;
    const sorted = [...thresholds].sort((a, b) => a.at - b.at);
    const v = value as number;
    if (v >= sorted[sorted.length - 1].at) return sorted[sorted.length - 1].color;
    return color;
  })();

  return (
    <div className="relative flex flex-col items-center" style={{ width: size }}>
      <svg viewBox="0 0 200 118" width={size} height={size * 0.59} role="img" aria-label={`${label ?? 'Gauge'} ${value ?? 'N/A'} ${unit}`}>
        <defs>
          <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={arcColor} stopOpacity="0.75" />
            <stop offset="1" stopColor={arcColor} />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke="#E9E2D1" strokeWidth="14" strokeLinecap="round" />
        {/* vach chia do (tick) — chi de doc, khong phai du lieu */}
        {Array.from({ length: 11 }).map((_, i) => {
          const deg = (i / 10) * 180;
          const p1 = polar(cx, cy, r - 13, deg);
          const p2 = polar(cx, cy, r - (i % 5 === 0 ? 21 : 18), deg);
          return (
            <line
              key={`t-${i}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={i % 5 === 0 ? 'rgba(17,17,17,.40)' : 'rgba(17,17,17,.20)'}
              strokeWidth={i % 5 === 0 ? 1.8 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {thresholds.map((t, i) => {
          const ratioT = ratioOf(t.at, min, max);
          if (ratioT === null) return null;
          const p1 = polar(cx, cy, r - 10, ratioT * 180);
          const p2 = polar(cx, cy, r + 10, ratioT * 180);
          return (
            <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={t.color} strokeWidth="2.5" strokeLinecap="round" />
          );
        })}
        <path
          d={arc}
          fill="none"
          stroke={`url(#g-${uid})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - shown)}
          className="viz-gauge-arc"
          style={{ filter: 'drop-shadow(0 2px 4px rgba(15,110,110,.25))' }}
        />
        {/* needle */}
        {ratio !== null && (
          <g className="viz-gauge-needle" style={{ transformOrigin: '100px 100px' }}>
            {(() => {
              const ang = shown * 180 * Math.PI;
              const nx = cx + (r - 20) * Math.cos(Math.PI - ang);
              const ny = cy - (r - 20) * Math.sin(Math.PI - ang);
              return (
                <>
                  <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx={cx} cy={cy} r="5" fill="#111111" />
                </>
              );
            })()}
          </g>
        )}
      </svg>
      <div className="-mt-9 text-center">
        <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#111111]">
          {ratio === null ? emptyText : value?.toFixed(decimals)}
          {ratio !== null && unit ? <span className="ml-0.5 text-[12px] font-bold text-[#6B6455]">{unit}</span> : null}
        </p>
        {label && <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#6B6455]">{label}</p>}
      </div>
    </div>
  );
}

interface RadialGaugeProps {
  value: number;
  min?: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  showValue?: boolean;
  unit?: string;
}

/** Gauge vong tron (radial/circular) 360 do. */
export function RadialGauge({
  value,
  min = 0,
  max = 100,
  size = 120,
  stroke = 12,
  color = '#0F6E6E',
  trackColor = '#E9E2D1',
  label,
  showValue = true,
  unit = '%',
}: RadialGaugeProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = ratioOf(value, min, max) ?? 0;
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r - stroke / 2 - 4} fill="none" stroke="rgba(17,17,17,.08)" strokeWidth="1.5" strokeDasharray="3 5" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - ratio)}
            className="viz-gauge-arc"
            style={{ filter: 'drop-shadow(0 2px 5px rgba(15,110,110,.28))' }}
          />
        </svg>
        {showValue && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <p className="text-[20px] font-extrabold leading-none tabular-nums text-[#111111]">
                {Math.round(value)}
                <span className="text-[11px] font-bold text-[#6B6455]">{unit}</span>
              </p>
            </div>
          </div>
        )}
      </div>
      {label && <p className="mt-1 text-[11px] font-bold text-[#6B6455]">{label}</p>}
    </div>
  );
}

interface ThermometerProps {
  value: number | null | undefined;
  min?: number;
  max?: number;
  unit?: string;
  label?: string;
}

/** Nhiet ke dung SVG, vung mau theo nhiet do. */
export function ThermometerGauge({ value, min = 0, max = 50, unit = '°C', label = 'Nhiệt độ' }: ThermometerProps) {
  const ratio = ratioOf(value, min, max);
  const h = 92;
  const fillH = ratio === null ? 0 : ratio * h;
  const color = ratio === null ? '#8A8371' : ratio >= 0.72 ? '#8A2B1B' : ratio >= 0.5 ? '#B7791F' : '#0F6E6E';
  return (
    <div className="flex items-center gap-3">
      <svg width="34" height="128" viewBox="0 0 34 128" role="img" aria-label={`${label} ${value ?? 'N/A'} ${unit}`}>
        <rect x="11" y="6" width="12" height="96" rx="6" fill="#FBF8F0" stroke="rgba(17,17,17,.18)" strokeWidth="1.5" />
        <rect x="13.5" y={6 + (h - fillH) + 6} width="7" height={fillH} rx="3.5" fill={color} className="viz-gauge-arc" />
        <circle cx="17" cy="108" r="11" fill="#FBF8F0" stroke="rgba(17,17,17,.18)" strokeWidth="1.5" />
        <circle cx="17" cy="108" r="7" fill={color} />
      </svg>
      <div>
        <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#111111]">
          {ratio === null ? 'N/A' : `${value?.toFixed(1)}${unit}`}
        </p>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#6B6455]">{label}</p>
        <p className="text-[10.5px] text-[#6B6455]">
          {min}–{max}
          {unit}
        </p>
      </div>
    </div>
  );
}

interface LinearGaugeProps {
  value: number | null | undefined;
  min?: number;
  max?: number;
  unit?: string;
  label?: string;
  color?: string;
  thresholds?: Threshold[];
}

/** Thanh ngang tuyen tinh (danh cho occupancy, pin, phan tram). */
export function LinearGauge({
  value,
  min = 0,
  max = 100,
  unit = '%',
  label,
  color = '#0F6E6E',
  thresholds = [],
}: LinearGaugeProps) {
  const ratio = ratioOf(value, min, max);
  const pct = ratio === null ? 0 : ratio * 100;
  const activeColor = (() => {
    if (ratio === null || thresholds.length === 0) return color;
    const v = value as number;
    const sorted = [...thresholds].sort((a, b) => a.at - b.at);
    if (v >= sorted[sorted.length - 1].at) return sorted[sorted.length - 1].color;
    return color;
  })();
  return (
    <div className="w-full">
      {(label || ratio !== null) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px] font-bold">
          <span className="text-[#4A4638]">{label}</span>
          <span className="tabular-nums text-[#111111]">
            {ratio === null ? 'N/A' : `${(value as number).toFixed(0)}${unit}`}
          </span>
        </div>
      )}
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#EFE8D8]">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, backgroundColor: ratio === null ? '#D8D0BC' : activeColor }}
        />
      </div>
    </div>
  );
}
