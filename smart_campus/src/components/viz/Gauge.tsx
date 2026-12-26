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

export function ratioOf(value: number | null | undefined, min: number, max: number): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export interface Threshold {
  at: number;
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

/**
 * Gauge nua vong tron 3D: bezel kim loai, ranh khum (inner shadow), cung gradient + glow,
 * kim 3D co bong, truc kim hinh cau, vet kinh phan chieu va vach chia do.
 */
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
  size = 168,
}: SemiGaugeProps) {
  const uid = useId().replace(/:/g, '');
  const cx = 100;
  const cy = 102;
  const r = 76;
  const ratio = ratioOf(value, min, max);
  const shown = ratio === null ? 0 : ratio;
  const arc = arcPath(cx, cy, r, 0, 180);
  const len = Math.PI * r;
  const arcColor = (() => {
    if (ratio === null || thresholds.length === 0) return color;
    const sorted = [...thresholds].sort((a, b) => a.at - b.at);
    const v = value as number;
    if (v >= sorted[sorted.length - 1].at) return sorted[sorted.length - 1].color;
    return color;
  })();
  const angle = shown * 180;
  const needleLen = r - 22;
  const needleBase = 6;

  return (
    <div className="relative flex flex-col items-center" style={{ width: size }}>
      <svg viewBox="0 0 200 126" width={size} height={size * 0.63} role="img" aria-label={`${label ?? 'Gauge'} ${value ?? 'N/A'} ${unit}`}>
        <defs>
          <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={arcColor} stopOpacity="0.72" />
            <stop offset="0.5" stopColor={arcColor} />
            <stop offset="1" stopColor={arcColor} stopOpacity="0.86" />
          </linearGradient>
          <linearGradient id={`bezel-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.45" stopColor="#E7E0CF" />
            <stop offset="1" stopColor="#B9B19C" />
          </linearGradient>
          <linearGradient id={`trough-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#CFC6B2" />
            <stop offset="0.55" stopColor="#EDE6D6" />
            <stop offset="1" stopColor="#FAF6EC" />
          </linearGradient>
          <radialGradient id={`hub-${uid}`} cx="0.34" cy="0.30" r="0.8">
            <stop offset="0" stopColor="#F7F3E8" />
            <stop offset="0.5" stopColor="#4A4638" />
            <stop offset="1" stopColor="#111111" />
          </radialGradient>
          <linearGradient id={`needle-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3A372F" />
            <stop offset="0.6" stopColor="#111111" />
            <stop offset="1" stopColor="#8A2B1B" />
          </linearGradient>
          <filter id={`glow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor={arcColor} floodOpacity="0.35" />
          </filter>
          <filter id={`needleShadow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#111111" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* bezel ngoai kim loai + ranh khum */}
        <path d={arc} fill="none" stroke={`url(#bezel-${uid})`} strokeWidth="22" strokeLinecap="round" />
        <path d={arc} fill="none" stroke={`url(#trough-${uid})`} strokeWidth="15" strokeLinecap="round" />
        <path d={arc} fill="none" stroke="rgba(17,17,17,.16)" strokeWidth="15" strokeLinecap="round" opacity="0.25" transform="translate(0 1.4)" />

        {/* vach chia do */}
        {Array.from({ length: 11 }).map((_, i) => {
          const deg = (i / 10) * 180;
          const p1 = polar(cx, cy, r - 9, deg);
          const p2 = polar(cx, cy, r - (i % 5 === 0 ? 20 : 16), deg);
          return (
            <line
              key={`t-${i}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={i % 5 === 0 ? 'rgba(17,17,17,.45)' : 'rgba(17,17,17,.22)'}
              strokeWidth={i % 5 === 0 ? 1.9 : 1.1}
              strokeLinecap="round"
            />
          );
        })}

        {/* nguong canh bao */}
        {thresholds.map((t, i) => {
          const ratioT = ratioOf(t.at, min, max);
          if (ratioT === null) return null;
          const p1 = polar(cx, cy, r - 11, ratioT * 180);
          const p2 = polar(cx, cy, r + 11, ratioT * 180);
          return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={t.color} strokeWidth="3" strokeLinecap="round" />;
        })}

        {/* cung gia tri 3D + glow */}
        <path
          d={arc}
          fill="none"
          stroke={`url(#g-${uid})`}
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - shown)}
          className="viz-gauge-arc"
          filter={`url(#glow-${uid})`}
        />
        {/* highlight kinh phia tren cung */}
        <path
          d={arc}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.4"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - shown)}
          transform="translate(0 -4)"
          className="viz-gauge-arc"
        />

        {/* kim 3D */}
        {ratio !== null && (
          <g
            className="viz-gauge-needle"
            style={{ transformOrigin: `${cx}px ${cy}px`, transform: `rotate(${angle - 90}deg)` }}
            filter={`url(#needleShadow-${uid})`}
          >
            <polygon
              points={`${cx - needleBase},${cy + 5} ${cx},${cy - needleLen} ${cx + needleBase},${cy + 5}`}
              fill={`url(#needle-${uid})`}
            />
            <polygon
              points={`${cx - 1.6},${cy + 2} ${cx},${cy - needleLen + 8} ${cx + 1.4},${cy + 2}`}
              fill="#FFFFFF"
              opacity="0.35"
            />
          </g>
        )}

        {/* truc kim hinh cau 3D */}
        <circle cx={cx} cy={cy} r="9.5" fill={`url(#hub-${uid})`} />
        <circle cx={cx} cy={cy} r="4" fill="#F2ECDC" opacity="0.85" />
        <circle cx={cx - 2.4} cy={cy - 2.6} r="1.6" fill="#FFFFFF" opacity="0.8" />
      </svg>

      <div className="relative z-10 mt-1.5 flex flex-col items-center gap-0.5 text-center">
        <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#111111]">
          {ratio === null ? emptyText : value?.toFixed(decimals)}
          {ratio !== null && unit ? <span className="ml-0.5 text-[12px] font-bold text-[#6B6455]">{unit}</span> : null}
        </p>
        {label && <p className="max-w-full truncate px-1 text-[10px] font-extrabold uppercase tracking-wide text-[#6B6455]">{label}</p>}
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

/** Gauge vong tron 3D: bezel, highlight kinh, gradient + glow, tam cau noi. */
export function RadialGauge({
  value,
  min = 0,
  max = 100,
  size = 120,
  stroke = 13,
  color = '#0F6E6E',
  trackColor = '#E2DAC9',
  label,
  showValue = true,
  unit = '%',
}: RadialGaugeProps) {
  const uid = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = ratioOf(value, min, max) ?? 0;
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <defs>
            <linearGradient id={`rg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.7" />
              <stop offset="0.55" stopColor={color} />
              <stop offset="1" stopColor={color} stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id={`rgtrack-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#C9C1AE" />
              <stop offset="0.5" stopColor={trackColor} />
              <stop offset="1" stopColor="#FAF6EC" />
            </linearGradient>
            <radialGradient id={`rgHub-${uid}`} cx="0.34" cy="0.3" r="0.85">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="0.65" stopColor="#EFE8D8" />
              <stop offset="1" stopColor="#CFC6B2" />
            </radialGradient>
            <filter id={`rgGlow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor={color} floodOpacity="0.35" />
            </filter>
          </defs>
          {/* ranh khum */}
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#rgtrack-${uid})`} strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(17,17,17,.12)" strokeWidth={stroke} opacity="0.35" transform="translate(0 1.5)" />
          <circle cx={size / 2} cy={size / 2} r={r - stroke / 2 - 4} fill="none" stroke="rgba(17,17,17,.10)" strokeWidth="1.4" strokeDasharray="2 5" />
          {/* cung gia tri + gloss */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#rg-${uid})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - ratio)}
            className="viz-gauge-arc"
            filter={`url(#rgGlow-${uid})`}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.42"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - ratio)}
            transform={`rotate(0 ${size / 2} ${size / 2}) translate(0 -${stroke / 3})`}
            className="viz-gauge-arc"
          />
          {/* tam trong noi khoi */}
          <circle cx={size / 2} cy={size / 2} r={r - stroke / 2 - 3} fill={`url(#rgHub-${uid})`} opacity="0.35" />
        </svg>
        {showValue && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="grid h-[58%] w-[58%] place-items-center rounded-full border border-white/70 bg-white/85 shadow-[inset_0_2px_6px_rgba(17,17,17,.08),0_3px_8px_rgba(17,17,17,.08)]">
              <p className="text-[19px] font-extrabold leading-none tabular-nums text-[#111111]">
                {Math.round(value)}
                <span className="text-[10.5px] font-bold text-[#6B6455]">{unit}</span>
              </p>
            </div>
          </div>
        )}
      </div>
      {label && <p className="mt-1 max-w-full truncate px-1 text-[10px] font-bold text-[#6B6455]" title={label}>{label}</p>}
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

/** Nhiet ke 3D: ong thuy tinh co phan chieu, cot thuy ngan gradient, bong den 3D. */
export function ThermometerGauge({ value, min = 0, max = 50, unit = '°C', label = 'Nhiệt độ' }: ThermometerProps) {
  const uid = useId().replace(/:/g, '');
  const ratio = ratioOf(value, min, max);
  const h = 92;
  const fillH = ratio === null ? 0 : ratio * h;
  const color = ratio === null ? '#8A8371' : ratio >= 0.72 ? '#8A2B1B' : ratio >= 0.5 ? '#B7791F' : '#0F6E6E';
  const fillY = 10 + (h - fillH);
  return (
    <div className="flex items-center gap-3">
      <svg width="46" height="140" viewBox="0 0 46 140" role="img" aria-label={`${label} ${value ?? 'N/A'} ${unit}`}>
        <defs>
          <linearGradient id={`tube-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.45" stopColor="#EDE6D6" />
            <stop offset="1" stopColor="#C7BFA9" />
          </linearGradient>
          <linearGradient id={`mercury-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="0.4" stopColor={color} />
            <stop offset="1" stopColor={color} />
          </linearGradient>
          <radialGradient id={`bulb-${uid}`} cx="0.34" cy="0.3" r="0.85">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.35" stopColor={color} />
            <stop offset="1" stopColor={color} />
          </radialGradient>
          <filter id={`tShadow-${uid}`} x="-30%" y="-20%" width="160%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#111111" floodOpacity="0.22" />
          </filter>
        </defs>
        <g filter={`url(#tShadow-${uid})`}>
          {/* ong thuy tinh */}
          <rect x="13" y="8" width="16" height="98" rx="8" fill={`url(#tube-${uid})`} stroke="rgba(17,17,17,.2)" strokeWidth="1.4" />
          {/* cot thuy ngan */}
          <clipPath id={`tubeClip-${uid}`}>
            <rect x="15.5" y="10.5" width="11" height="93" rx="5.5" />
          </clipPath>
          <g clipPath={`url(#tubeClip-${uid})`}>
            <rect x="15.5" y={fillY} width="11" height={h + 40} fill={`url(#mercury-${uid})`} className="viz-gauge-arc" />
            <rect x="18" y={fillY + 4} width="2" height={Math.max(0, h + 30)} fill="#FFFFFF" opacity="0.35" />
          </g>
          {/* vet kinh doc ong */}
          <rect x="16.4" y="12" width="2" height="88" rx="1" fill="#FFFFFF" opacity="0.65" />
          {/* vach chia do */}
          {Array.from({ length: 9 }).map((_, i) => (
            <line key={i} x1="32" y1={14 + i * 11} x2={i % 2 === 0 ? 39 : 36} y2={14 + i * 11} stroke="rgba(17,17,17,.35)" strokeWidth="1.2" strokeLinecap="round" />
          ))}
          {/* bong den 3D */}
          <circle cx="21" cy="118" r="14" fill="#EFE8D8" stroke="rgba(17,17,17,.18)" strokeWidth="1.4" />
          <circle cx="21" cy="118" r="10" fill={`url(#bulb-${uid})`} />
          <circle cx="16.6" cy="113.4" r="3" fill="#FFFFFF" opacity="0.6" />
        </g>
      </svg>
      <div>
        <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#111111]">
          {ratio === null ? 'N/A' : `${value?.toFixed(1)}${unit}`}
        </p>
        <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wide text-[#6B6455]">{label}</p>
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
  /** Vach moc (vd. nguong phat hien nguoi <= 120 cm) ve truc tiep tren thanh. */
  markers?: { at: number; label?: string; color?: string }[];
  /** An dong chu (label + so) o tren thanh — dung khi da co so lon rieng. */
  hideValue?: boolean;
  size?: 'sm' | 'md';
}

/** Thanh ngang 3D: ranh khum + fill gradient + vet sang. */
export function LinearGauge({
  value,
  min = 0,
  max = 100,
  unit = '%',
  label,
  color = '#0F6E6E',
  thresholds = [],
  markers = [],
  hideValue = false,
  size = 'md',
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
      {!hideValue && (label || ratio !== null) && (
        <div className="mb-1.5 flex min-w-0 items-center justify-between gap-2 text-[11px] font-bold">
          <span className="min-w-0 truncate text-[#4A4638]" title={label}>{label}</span>
          <span className="shrink-0 whitespace-nowrap tabular-nums text-[#111111]">{ratio === null ? 'N/A' : `${(value as number).toFixed(0)}${unit}`}</span>
        </div>
      )}
      <div
        className={`relative w-full overflow-hidden rounded-full border border-[rgba(17,17,17,.10)] bg-gradient-to-b from-[#DCD4C2] via-[#EFE8D8] to-[#FAF6EC] shadow-[inset_0_2px_4px_rgba(17,17,17,.16)] ${
          size === 'sm' ? 'h-2' : 'h-3'
        }`}
      >
        <div
          className="relative h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: ratio === null ? '#D8D0BC' : activeColor,
            backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,.45), rgba(255,255,255,0) 55%, rgba(17,17,17,.12))',
            boxShadow: `0 0 8px ${activeColor}55`,
          }}
        />
        {markers.map((m) => {
          const mp = ratioOf(m.at, min, max);
          if (mp === null) return null;
          return (
            <span
              key={`tick-${m.at}`}
              aria-hidden
              className="absolute inset-y-0 w-[2px] -translate-x-1/2"
              style={{ left: `${mp * 100}%`, backgroundColor: m.color ?? '#8A2B1B', opacity: 0.75 }}
            />
          );
        })}
      </div>
      {markers.length > 0 && (
        <div className="relative mt-1 h-3">
          {markers.map((m) => {
            const mp = ratioOf(m.at, min, max);
            if (mp === null) return null;
            return (
              <span
                key={`label-${m.at}`}
                className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[9.5px] font-bold leading-none"
                style={{ left: `${Math.min(96, Math.max(4, mp * 100))}%`, color: m.color ?? '#8A2B1B' }}
              >
                {m.label ?? m.at}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
