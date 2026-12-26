'use client';

import { useId, useMemo } from 'react';
import { Sticker } from '@/components/shared/Sticker';

/* ============================== Donut ============================== */
export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  data,
  size = 136,
  thickness = 18,
  centerLabel,
  centerValue,
}: {
  data: DonutDatum[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0 drop-shadow-[0_8px_10px_rgba(17,17,17,.14)]" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <defs>
            <linearGradient id={`dn-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#D4CCBA" />
              <stop offset="0.5" stopColor="#EFE8D8" />
              <stop offset="1" stopColor="#FBF7EC" />
            </linearGradient>
            <filter id={`dnSh-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="2.4" stdDeviation="1.8" floodColor="#111111" floodOpacity="0.28" />
            </filter>
          </defs>
          {/* ranh khum */}
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#dn-${uid})`} strokeWidth={thickness} />
          <circle cx={size / 2} cy={size / 2} r={r + thickness / 2 - 1.6} fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="2" />
          {/* cac mieng 3D */}
          {total > 0 &&
            data.map((d) => {
              const frac = Math.max(0, d.value) / total;
              const dash = frac * c;
              const el = (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${Math.max(0, dash - 1.5)} ${c - dash + 1.5}`}
                  strokeDashoffset={-offset}
                  filter={`url(#dnSh-${uid})`}
                />
              );
              // gloss highlight phia tren mieng
              const gloss = total > 0 && (
                <circle
                  key={`g-${d.label}`}
                  cx={size / 2}
                  cy={size / 2}
                  r={r - thickness * 0.22}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.30"
                  strokeWidth={thickness * 0.24}
                  strokeDasharray={`${Math.max(0, dash - 3)} ${c - dash + 3}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += dash;
              return (
                <g key={`seg-${d.label}`}>
                  {el}
                  {gloss}
                </g>
              );
            })}
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div
            className="grid h-[52%] w-[52%] place-items-center rounded-full border border-white/80 bg-gradient-to-b from-white to-[#F0E9DA] shadow-[inset_0_2px_6px_rgba(17,17,17,.10),0_3px_8px_rgba(17,17,17,.10)]"
          >
            <div className="text-center">
              <p className="text-[19px] font-extrabold leading-none tabular-nums text-[#111111]">
                {centerValue ?? total}
              </p>
              {centerLabel && <p className="mt-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-[#6B6455]">{centerLabel}</p>}
            </div>
          </div>
        </div>
      </div>
      <ul className="min-w-0 space-y-1.5 text-[12px]">
        {data.map((d) => (
          <li key={d.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#4A4638]">
              <span
                aria-hidden
                className="h-3 w-3 shrink-0 rounded-full border border-white/70 shadow-[0_1px_2px_rgba(17,17,17,.25)]"
                style={{ backgroundColor: d.color, backgroundImage: 'linear-gradient(150deg, rgba(255,255,255,.55), rgba(255,255,255,0) 55%)' }}
              />
              <span className="truncate">{d.label}</span>
            </span>
            <span className="shrink-0 font-extrabold tabular-nums text-[#111111]">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ============================== Sparkline ============================== */
export function Sparkline({
  values,
  width = 110,
  height = 30,
  color = '#0F6E6E',
}: {
  values: (number | null | undefined)[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const nums = values.map((v) => (typeof v === 'number' && !Number.isNaN(v) ? v : null));
  const real = nums.filter((v): v is number => v !== null);
  if (real.length < 2) {
    return <span className="text-[11px] font-semibold text-[#6B6455]">Chưa đủ dữ liệu</span>;
  }
  const min = Math.min(...real);
  const max = Math.max(...real);
  const span = max - min || 1;
  const step = width / (nums.length - 1);
  const pts: string[] = [];
  nums.forEach((v, i) => {
    if (v === null) return;
    const x = i * step;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Sparkline">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ============================== Equipment indicators ============================== */
function EquipmentShell({
  title,
  stateText,
  active,
  tone = 'teal',
  sticker,
  hint,
  spin,
  waves,
}: {
  title: string;
  stateText: string;
  active: boolean;
  tone?: 'teal' | 'amber' | 'red' | 'slate';
  sticker: 'pump' | 'fan' | 'bulb' | 'gate' | 'shower' | 'drop' | 'robot' | 'shield' | 'flame' | 'gear';
  hint?: string;
  spin?: boolean;
  waves?: boolean;
}) {
  const toneClass =
    tone === 'red'
      ? 'border-[#8A2B1B] bg-[#8A2B1B]/5'
      : tone === 'amber'
        ? 'border-[#B7791F] bg-[#B7791F]/5'
        : active
          ? 'border-[#0F6E6E] bg-[#E4F1EF]'
          : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]';
  return (
    <div className={`rounded-[12px] border p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_2px_6px_rgba(17,17,17,.06)] transition-colors ${toneClass}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={spin && active ? 'sticker-spin-wrap' : undefined}>
            <Sticker name={sticker} size={28} idle={active} className={spin && active ? 'viz-fan-spin' : undefined} />
          </span>
          <p className="min-w-0 text-[12.5px] font-extrabold leading-tight text-[#111111]">{title}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide ${
            tone === 'red'
              ? 'bg-[#8A2B1B] text-white'
              : tone === 'amber'
                ? 'bg-[#B7791F] text-white'
                : active
                  ? 'bg-[#0F6E6E] text-white'
                  : 'bg-[#E9E2D1] text-[#4A4638]'
          }`}
        >
          {stateText}
        </span>
      </div>
      {waves && active && (
        <div className="mt-2 flex items-end gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="viz-water-drop h-1.5 w-1.5 rounded-full bg-[#2FA6E0]" style={{ animationDelay: `${i * 0.12}s` }} />
          ))}
        </div>
      )}
      {hint && <p className="mt-2 text-[11px] leading-snug text-[#6B6455]">{hint}</p>}
    </div>
  );
}

export function PumpIndicator({ on, hint }: { on: boolean; hint?: string }) {
  return <EquipmentShell title="Máy bơm" stateText={on ? 'ON' : 'OFF'} active={on} sticker="pump" hint={hint} spin />;
}
export function FanIndicator({ on, hint }: { on: boolean; hint?: string }) {
  return <EquipmentShell title="Quạt" stateText={on ? 'ON' : 'OFF'} active={on} sticker="fan" hint={hint} spin />;
}
export function LightIndicator({ on, hint }: { on: boolean; hint?: string }) {
  return <EquipmentShell title="Đèn" stateText={on ? 'ON' : 'OFF'} active={on} sticker="bulb" hint={hint} />;
}
export function DoorIndicator({ open, hint }: { open: boolean; hint?: string }) {
  return <EquipmentShell title="Cửa / Servo" stateText={open ? 'OPEN' : 'CLOSED'} active={open} sticker="gate" hint={hint} />;
}
export function ShowerIndicator({ on, hint }: { on: boolean; hint?: string }) {
  return <EquipmentShell title="Vòi sen (Motor 1)" stateText={on ? 'ON' : 'OFF'} active={on} sticker="shower" hint={hint} waves />;
}

/* ============================== Binary sensor ============================== */
export function BinarySensor({
  label,
  detected,
  unknown,
  activeLabel = 'Detected',
  idleLabel = 'Not Detected',
  hint,
  tone = 'teal',
}: {
  label: string;
  detected: boolean;
  unknown?: boolean;
  activeLabel?: string;
  idleLabel?: string;
  hint?: string;
  tone?: 'teal' | 'amber' | 'red';
}) {
  const on = detected && !unknown;
  const color = unknown ? '#8A8371' : on ? (tone === 'red' ? '#8A2B1B' : tone === 'amber' ? '#B7791F' : '#0F6E6E') : '#8A8371';
  return (
    <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-extrabold text-[#111111]" title={label}>{label}</p>
        {hint && <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#6B6455]">{hint}</p>}
      </div>
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-extrabold uppercase" style={{ color }}>
        <span className="relative flex h-2.5 w-2.5">
          {on && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50" style={{ backgroundColor: color }} />}
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
        </span>
        {unknown ? 'Unknown' : on ? activeLabel : idleLabel}
      </span>
    </div>
  );
}

/* ============================== OLED Panel ============================== */
export function OledPanel({
  title = 'OLED PREVIEW',
  lines,
  footnote,
}: {
  title?: string;
  lines: { label: string; value: string }[];
  footnote?: string;
}) {
  return (
    <div>
      <div className="rounded-[10px] border border-[#22201A] bg-[#0B0B0A] p-3 font-mono text-[12px] leading-relaxed text-[#D8F3EF] shadow-inner">
        <div className="flex justify-between border-b border-[#22201A] pb-1 text-[11px] tracking-wide">
          <span>{title}</span>
          <span>{new Date().toLocaleTimeString('vi-VN', { hour12: false })}</span>
        </div>
        <div className="mt-2 space-y-1">
          {lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3">
              <span className="text-[#9FD4CE]">{l.label}</span>
              <span>{l.value}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[10.5px] text-[#6B6455]">
        {footnote ?? 'Mô phỏng từ telemetry frontend đang nhận — không phải dữ liệu đọc trực tiếp từ màn hình OLED.'}
      </p>
    </div>
  );
}

/* ============================== Automation Flow ============================== */
export interface FlowStep {
  label: string;
  detail?: string;
  state?: 'idle' | 'active' | 'done' | 'error';
}

export function AutomationFlow({ steps }: { steps: FlowStep[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {steps.map((s, i) => {
        const cls =
          s.state === 'error'
            ? 'border-[#8A2B1B] bg-[#8A2B1B]/10 text-[#8A2B1B]'
            : s.state === 'active'
              ? 'border-[#0F6E6E] bg-[#E4F1EF] text-[#0F6E6E]'
              : s.state === 'done'
                ? 'border-[#1F7A4D] bg-[#1F7A4D]/10 text-[#1F7A4D]'
                : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0] text-[#4A4638]';
        return (
          <div key={`${s.label}-${i}`} className="flex items-center gap-2">
            <div className={`rounded-[10px] border px-2.5 py-1.5 text-[11.5px] font-extrabold ${cls}`}>
              {s.label}
              {s.detail && <span className="block text-[10px] font-semibold opacity-80">{s.detail}</span>}
            </div>
            {i < steps.length - 1 && (
              <span aria-hidden className="text-[14px] font-black text-[#8A8371]">
                →
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ============================== Event Timeline ============================== */
export interface TimelineItem {
  title: string;
  time?: string | null;
  detail?: string;
  tone?: 'teal' | 'amber' | 'red' | 'slate';
}

export function EventTimeline({ items, emptyText = 'Chưa có sự kiện' }: { items: TimelineItem[]; emptyText?: string }) {
  if (items.length === 0) {
    return <p className="rounded-[10px] border border-dashed border-[rgba(17,17,17,.18)] px-3 py-4 text-center text-[12px] font-semibold text-[#6B6455]">{emptyText}</p>;
  }
  return (
    <ol className="relative space-y-3 pl-4">
      <span aria-hidden className="absolute left-[5px] top-1 bottom-1 w-px bg-[rgba(17,17,17,.14)]" />
      {items.map((item, i) => {
        const dot = item.tone === 'red' ? '#8A2B1B' : item.tone === 'amber' ? '#B7791F' : item.tone === 'teal' ? '#0F6E6E' : '#8A8371';
        return (
          <li key={i} className="relative">
            <span aria-hidden className="absolute -left-4 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white" style={{ backgroundColor: dot }} />
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <p className="text-[12.5px] font-bold text-[#111111]">{item.title}</p>
              {item.time && <span className="text-[10.5px] font-semibold tabular-nums text-[#6B6455]">{item.time}</span>}
            </div>
            {item.detail && <p className="mt-0.5 text-[11.5px] text-[#6B6455]">{item.detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}

/* ============================== Topology / System diagram ============================== */
export function TopologyDiagram({
  nodes,
  mqttOnline,
  dbOk,
  wsOk,
  gatewayOnline,
}: {
  nodes: { online: number; total: number };
  mqttOnline: boolean;
  dbOk: boolean;
  wsOk: boolean;
  gatewayOnline: boolean;
}) {
  const items = useMemo(
    () => [
      { label: 'Frontend (Next.js)', ok: true },
      { label: 'Backend FastAPI', ok: true },
      { label: 'MQTT Broker', ok: mqttOnline },
      { label: 'Gateway (master)', ok: gatewayOnline },
      { label: `ESP32 Nodes ${nodes.online}/${nodes.total}`, ok: nodes.online > 0 },
    ],
    [mqttOnline, gatewayOnline, nodes.online, nodes.total]
  );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((it, i) => (
          <div key={it.label} className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-[11.5px] font-extrabold ${
                it.ok ? 'border-[#1F7A4D] bg-[#1F7A4D]/10 text-[#1F7A4D]' : 'border-[#8A2B1B] bg-[#8A2B1B]/10 text-[#8A2B1B]'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${it.ok ? 'bg-[#1F7A4D]' : 'bg-[#8A2B1B]'}`} />
              {it.label}
            </span>
            {i < items.length - 1 && <span aria-hidden className="text-[#8A8371]">→</span>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-[10.5px] font-semibold text-[#6B6455]">
        <span>DB TiDB: {dbOk ? 'OK' : 'Lỗi'}</span>
        <span>WebSocket: {wsOk ? 'Kết nối' : 'Chưa kết nối'}</span>
      </div>
    </div>
  );
}

/* ============================== LED indicator (3D) ============================== */
export function LedIndicator({
  label,
  color,
  on,
  unknown,
}: {
  label: string;
  color: 'red' | 'green';
  on: boolean | null | undefined;
  unknown?: boolean;
}) {
  const base = color === 'red' ? '#8A2B1B' : '#1F7A4D';
  const light = color === 'red' ? '#FF8A6B' : '#7BE8A8';
  const lit = on === true;
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-3">
      <div className="relative h-14 w-14">
        {lit && (
          <span
            className="absolute inset-0 animate-ping rounded-full opacity-40"
            style={{ backgroundColor: base }}
          />
        )}
        <span
          className="absolute inset-0 rounded-full border-2 transition-[background,box-shadow] duration-300"
          style={{
            borderColor: lit ? base : 'rgba(17,17,17,.18)',
            background: lit
              ? `radial-gradient(circle at 34% 30%, #FFFFFF 0%, ${light} 35%, ${base} 100%)`
              : 'radial-gradient(circle at 34% 30%, #F7F3E8 0%, #D8D0BC 60%, #B9B19C 100%)',
            boxShadow: lit ? `0 0 18px ${base}aa, inset -4px -5px 8px rgba(0,0,0,.25)` : 'inset -4px -5px 8px rgba(0,0,0,.12)',
          }}
        />
        <span className="absolute left-[28%] top-[24%] h-2.5 w-2.5 rounded-full bg-white/80" />
      </div>
      <p className="truncate text-[11px] font-extrabold text-[#111111]" title={label}>{label}</p>
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
        style={{
          backgroundColor: unknown ? '#E9E2D1' : lit ? base : '#E9E2D1',
          color: unknown ? '#6B6455' : lit ? '#FFFFFF' : '#4A4638',
        }}
      >
        {unknown ? 'No data' : lit ? 'SÁNG' : 'TẮT'}
      </span>
    </div>
  );
}

/* ============================== Buzzer indicator ============================== */
export function BuzzerIndicator({ on, unknown }: { on: boolean | null | undefined; unknown?: boolean }) {
  const lit = on === true;
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-3">
      <div className="relative grid h-14 w-14 place-items-center">
        {lit && (
          <>
            <span className="viz-buzzer-ring absolute inset-0 rounded-full border-2 border-[#8A2B1B]" />
            <span className="viz-buzzer-ring absolute inset-0 rounded-full border-2 border-[#8A2B1B]" style={{ animationDelay: '.6s' }} />
          </>
        )}
        <span
          className="relative grid h-10 w-10 place-items-center rounded-full border-2"
          style={{
            borderColor: lit ? '#8A2B1B' : 'rgba(17,17,17,.18)',
            background: lit
              ? 'radial-gradient(circle at 35% 30%, #FFE3D6, #E8A88F 45%, #8A2B1B)'
              : 'radial-gradient(circle at 35% 30%, #FFFFFF, #E0D8C6 60%, #B9B19C)',
          }}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={lit ? '#fff' : '#6B6455'} strokeWidth="2" strokeLinecap="round">
            <path d="M4 9h3l5-4v14l-5-4H4z" fill={lit ? '#fff' : 'none'} fillOpacity={lit ? 0.9 : 0} />
            <path d="M16 8a6 6 0 0 1 0 8" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
        </span>
      </div>
      <p className="truncate text-[11px] font-extrabold text-[#111111]">Còi báo</p>
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
        style={{ backgroundColor: unknown ? '#E9E2D1' : lit ? '#8A2B1B' : '#E9E2D1', color: unknown ? '#6B6455' : lit ? '#FFFFFF' : '#4A4638' }}
      >
        {unknown ? 'No data' : lit ? 'ON' : 'TẮT'}
      </span>
    </div>
  );
}
