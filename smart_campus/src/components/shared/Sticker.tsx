'use client';

import { cn } from '@/lib/utils';

type StickerName =
  | 'leaf'
  | 'drop'
  | 'car'
  | 'grade'
  | 'robot'
  | 'bell'
  | 'chart'
  | 'wifi'
  | 'cpu'
  | 'gear'
  | 'gate'
  | 'shower'
  | 'fan'
  | 'bulb'
  | 'pump'
  | 'flame'
  | 'shield'
  | 'sun';

/**
 * Bộ sticker 3D động (SVG gradient bóng khối + highlight + shadow).
 * - Hover/nhấn vào nút cha (.group, button) -> sticker nảy lên, nghiêng nhẹ.
 * - `idle` bật animation lơ lửng nhẹ (tắt khi prefers-reduced-motion).
 * Không dùng ảnh ngoài / không thêm thư viện.
 */
export function Sticker({
  name,
  size = 28,
  idle = false,
  className,
}: {
  name: StickerName;
  size?: number;
  idle?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn('sticker', idle && 'sticker-idle', className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {renderSticker(name)}
    </span>
  );
}

function renderSticker(name: StickerName) {
  switch (name) {
    case 'leaf':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-leaf-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6BE0A8" />
              <stop offset="0.55" stopColor="#1F9D63" />
              <stop offset="1" stopColor="#0E6B43" />
            </linearGradient>
            <linearGradient id="sk-leaf-b" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#D8FFE8" />
              <stop offset="1" stopColor="#7BE8A8" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="10" ry="2.6" fill="#111111" opacity="0.16" />
          <path d="M7 27C7 13 16 5 32 5c0 16-8 25-21 25-1.6 0-3-.3-4-1z" fill="url(#sk-leaf-a)" />
          <path d="M11 24C15 15 22 10 30 8c-5 6-9 11-15 18-1.4-.5-2.7-1-4-2z" fill="url(#sk-leaf-b)" opacity="0.85" />
          <path d="M8 30c4-9 12-16 22-21" stroke="#0B5B39" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
          <ellipse cx="14" cy="12" rx="3.2" ry="1.7" fill="#FFFFFF" opacity="0.55" transform="rotate(-32 14 12)" />
        </svg>
      );
    case 'drop':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-drop-a" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9BE7FF" />
              <stop offset="0.5" stopColor="#2FA6E0" />
              <stop offset="1" stopColor="#0F5E9C" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.4" fill="#111111" opacity="0.16" />
          <path d="M20 4c5 7.5 11 13 11 20a11 11 0 0 1-22 0C9 17 15 11.5 20 4z" fill="url(#sk-drop-a)" />
          <ellipse cx="15" cy="19" rx="3.2" ry="5" fill="#FFFFFF" opacity="0.55" transform="rotate(18 15 19)" />
          <circle cx="25" cy="29" r="2" fill="#BFEFFF" opacity="0.7" />
        </svg>
      );
    case 'car':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-car-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F2A03D" />
              <stop offset="1" stopColor="#C4531B" />
            </linearGradient>
            <linearGradient id="sk-car-b" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#BFE9FF" />
              <stop offset="1" stopColor="#4D9FD0" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="34" rx="13" ry="2.8" fill="#111111" opacity="0.18" />
          <path d="M5 24l2.4-6.4C8.2 15.4 10.6 14 13.4 14h12c2.8 0 5.2 1.4 6 3.6L34 24v5.4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V24z" fill="url(#sk-car-a)" />
          <path d="M11 20.5c.6-1.8 2-2.7 3.8-2.7h9.4c1.8 0 3.2.9 3.8 2.7l.6 2H10.4l.6-2z" fill="url(#sk-car-b)" />
          <circle cx="12" cy="30" r="4" fill="#22201A" />
          <circle cx="12" cy="30" r="1.6" fill="#D8D0BC" />
          <circle cx="28" cy="30" r="4" fill="#22201A" />
          <circle cx="28" cy="30" r="1.6" fill="#D8D0BC" />
          <ellipse cx="13" cy="17" rx="5" ry="1.3" fill="#FFFFFF" opacity="0.45" />
        </svg>
      );
    case 'grade':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-grade-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4C6BE8" />
              <stop offset="1" stopColor="#23308F" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="34" rx="12" ry="2.5" fill="#111111" opacity="0.16" />
          <path d="M4 15L20 7l16 8-16 8L4 15z" fill="url(#sk-grade-a)" />
          <path d="M20 7l16 8-16 8V7z" fill="#FFFFFF" opacity="0.18" />
          <path d="M11 20.5v6.2c0 2.6 4 4.6 9 4.6s9-2 9-4.6v-6.2l-9 4.5-9-4.5z" fill="#2E3FAD" />
          <path d="M33 16v8" stroke="#F2A03D" strokeWidth="2" strokeLinecap="round" />
          <circle cx="33" cy="26" r="2.2" fill="#F2A03D" />
          <ellipse cx="15" cy="12.6" rx="4" ry="1.2" fill="#FFFFFF" opacity="0.45" />
        </svg>
      );
    case 'robot':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-robot-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#E9F2FF" />
              <stop offset="0.55" stopColor="#9FB6D8" />
              <stop offset="1" stopColor="#5B7296" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="10" ry="2.4" fill="#111111" opacity="0.16" />
          <path d="M20 4v5" stroke="#5B7296" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="4" r="2.6" fill="#3DD6C5" />
          <rect x="8" y="9" width="24" height="20" rx="7" fill="url(#sk-robot-a)" />
          <rect x="12" y="14" width="16" height="8" rx="4" fill="#111111" />
          <circle cx="16" cy="18" r="2" fill="#3DD6C5" />
          <circle cx="24" cy="18" r="2" fill="#3DD6C5" />
          <rect x="11" y="25" width="18" height="2.2" rx="1.1" fill="#4A4638" opacity="0.55" />
          <rect x="4" y="16" width="3.4" height="7" rx="1.7" fill="#7A93B8" />
          <rect x="32.6" y="16" width="3.4" height="7" rx="1.7" fill="#7A93B8" />
          <ellipse cx="14" cy="11.5" rx="5" ry="1.3" fill="#FFFFFF" opacity="0.6" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-bell-a" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFD86B" />
              <stop offset="0.6" stopColor="#F0A62B" />
              <stop offset="1" stopColor="#B96A10" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.4" fill="#111111" opacity="0.16" />
          <path d="M20 5a2.4 2.4 0 0 1 2.4 2.4V9c5.2 1.3 8.6 5.8 8.6 11.4V26l2.2 3.2c.6.9 0 2.1-1.1 2.1H7.9c-1.1 0-1.7-1.2-1.1-2.1L9 26v-5.6C9 14.8 12.4 10.3 17.6 9V7.4A2.4 2.4 0 0 1 20 5z" fill="url(#sk-bell-a)" />
          <circle cx="20" cy="33" r="3" fill="#8A4B08" />
          <ellipse cx="15.5" cy="14.5" rx="3.4" ry="5" fill="#FFFFFF" opacity="0.5" transform="rotate(18 15.5 14.5)" />
        </svg>
      );
    case 'chart':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-chart-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5FE3C8" />
              <stop offset="1" stopColor="#0F6E6E" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="12" ry="2.4" fill="#111111" opacity="0.16" />
          <rect x="7" y="23" width="6" height="9" rx="2.4" fill="#8FE9D8" />
          <rect x="16" y="16" width="6" height="16" rx="2.4" fill="#3CC7B5" />
          <rect x="25" y="9" width="6" height="23" rx="2.4" fill="url(#sk-chart-a)" />
          <path d="M8 19l8-6 8-3 8-5" stroke="#F2A03D" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="5" r="2.4" fill="#F2A03D" />
        </svg>
      );
    case 'wifi':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-wifi-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7FDBFF" />
              <stop offset="1" stopColor="#1B6FB0" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.2" fill="#111111" opacity="0.15" />
          <path d="M7 16.5a19 19 0 0 1 26 0" stroke="url(#sk-wifi-a)" strokeWidth="4.2" fill="none" strokeLinecap="round" />
          <path d="M11.5 22.5a12.5 12.5 0 0 1 17 0" stroke="url(#sk-wifi-a)" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M16 28.5a6 6 0 0 1 8 0" stroke="#1B6FB0" strokeWidth="3.6" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="33" r="2.6" fill="#F2A03D" />
          <path d="M12 12a15 15 0 0 1 10-4" stroke="#FFFFFF" strokeWidth="1.6" fill="none" opacity="0.5" strokeLinecap="round" />
        </svg>
      );
    case 'cpu':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-cpu-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6B7FA0" />
              <stop offset="0.5" stopColor="#33405C" />
              <stop offset="1" stopColor="#151C2C" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="11" ry="2.4" fill="#111111" opacity="0.18" />
          <rect x="10" y="10" width="20" height="20" rx="4.5" fill="url(#sk-cpu-a)" />
          <rect x="14" y="14" width="12" height="12" rx="2.6" fill="#3DD6C5" />
          <rect x="16.4" y="16.4" width="7.2" height="7.2" rx="1.6" fill="#0F6E6E" opacity="0.7" />
          {[14, 18.4, 22.8, 27].map((p) => (
            <g key={p} stroke="#C9D5EA" strokeWidth="1.8" strokeLinecap="round">
              <line x1={p} y1="4.6" x2={p} y2="9" />
              <line x1={p} y1="31" x2={p} y2="35.4" />
              <line x1="4.6" y1={p} x2="9" y2={p} />
              <line x1="31" y1={p} x2="35.4" y2={p} />
            </g>
          ))}
          <ellipse cx="15" cy="13" rx="4" ry="1.2" fill="#FFFFFF" opacity="0.35" />
        </svg>
      );
    case 'gear':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-gear-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#D8D0BC" />
              <stop offset="0.6" stopColor="#8A8371" />
              <stop offset="1" stopColor="#4A4638" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="10" ry="2.4" fill="#111111" opacity="0.16" />
          <path
            d="M17 5h6l.8 4.3 3 1.2 3.3-2.7 4.2 4.2-2.7 3.3 1.2 3L37 19v6l-4.3.8-1.2 3 2.7 3.3-4.2 4.2-3.3-2.7-3 1.2L23 39h-6l-.8-4.3-3-1.2-3.3 2.7-4.2-4.2 2.7-3.3-1.2-3L3 25v-6l4.3-.8 1.2-3-2.7-3.3 4.2-4.2 3.3 2.7 3-1.2L17 5z"
            fill="url(#sk-gear-a)"
          />
          <circle cx="20" cy="22" r="6.4" fill="#FBF8F0" />
          <circle cx="20" cy="22" r="3" fill="#0F6E6E" />
          <ellipse cx="14.5" cy="11" rx="3.4" ry="1.2" fill="#FFFFFF" opacity="0.5" transform="rotate(-30 14.5 11)" />
        </svg>
      );
    case 'gate':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-gate-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F2A03D" />
              <stop offset="1" stopColor="#A8430F" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="12" ry="2.4" fill="#111111" opacity="0.16" />
          <rect x="6" y="8" width="5" height="26" rx="2" fill="url(#sk-gate-a)" />
          <rect x="29" y="8" width="5" height="26" rx="2" fill="url(#sk-gate-a)" />
          <rect x="6" y="8" width="28" height="5" rx="2" fill="#D0691F" />
          <rect x="12" y="19" width="16" height="3.2" rx="1.6" fill="#F6C177" />
          <rect x="12" y="25" width="16" height="3.2" rx="1.6" fill="#F6C177" />
          <circle cx="24" cy="14" r="2" fill="#3DD6C5" />
          <ellipse cx="9" cy="12" rx="1.2" ry="3" fill="#FFFFFF" opacity="0.45" />
        </svg>
      );
    case 'shower':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-shower-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#C9D5EA" />
              <stop offset="1" stopColor="#5B7296" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.2" fill="#111111" opacity="0.15" />
          <path d="M11 7h7a6 6 0 0 1 6 6v3" stroke="url(#sk-shower-a)" strokeWidth="3.6" fill="none" strokeLinecap="round" />
          <path d="M20 16l9 4c1.6.7 2.4 2 2 3.6H18c-.4-1.6.4-2.9 2-3.6z" fill="url(#sk-shower-a)" />
          <g stroke="#3FB7E8" strokeWidth="2.2" strokeLinecap="round">
            <line x1="21" y1="27" x2="18.6" y2="31.6" />
            <line x1="25.4" y1="27" x2="23.6" y2="32" />
            <line x1="29.6" y1="27" x2="28.6" y2="31.4" />
          </g>
          <ellipse cx="21" cy="19.5" rx="4" ry="1.1" fill="#FFFFFF" opacity="0.5" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-fan-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8FE9D8" />
              <stop offset="1" stopColor="#0F6E6E" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.2" fill="#111111" opacity="0.15" />
          <g className="sticker-spin">
            <path d="M20 20C13 17 10 10 13 6c4 1 7 5 8 10z" fill="url(#sk-fan-a)" />
            <path d="M20 20c3-7 10-10 14-7-1 4-5 7-10 8z" fill="url(#sk-fan-a)" />
            <path d="M20 20c7 3 10 10 7 14-4-1-7-5-8-10z" fill="url(#sk-fan-a)" />
            <path d="M20 20c-3 7-10 10-14 7 1-4 5-7 10-8z" fill="url(#sk-fan-a)" />
          </g>
          <circle cx="20" cy="20" r="4" fill="#D8D0BC" stroke="#4A4638" strokeWidth="1.4" />
          <circle cx="20" cy="20" r="1.6" fill="#4A4638" />
        </svg>
      );
    case 'bulb':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <radialGradient id="sk-bulb-a" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#FFF3B0" />
              <stop offset="0.55" stopColor="#FFD447" />
              <stop offset="1" stopColor="#D98A0B" />
            </radialGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="8" ry="2.2" fill="#111111" opacity="0.15" />
          <path d="M20 5c6.6 0 11 4.6 11 10.4 0 4.2-2 6.6-3.8 8.8-1 1.2-1.6 2.2-1.6 3.8H14.4c0-1.6-.6-2.6-1.6-3.8C11 22 9 19.6 9 15.4 9 9.6 13.4 5 20 5z" fill="url(#sk-bulb-a)" />
          <rect x="14.6" y="29.5" width="10.8" height="2.6" rx="1.3" fill="#8A8371" />
          <rect x="15.6" y="32.6" width="8.8" height="2.4" rx="1.2" fill="#5A5447" />
          <ellipse cx="15.6" cy="12.6" rx="3.4" ry="4.6" fill="#FFFFFF" opacity="0.55" transform="rotate(20 15.6 12.6)" />
        </svg>
      );
    case 'pump':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-pump-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6B7FA0" />
              <stop offset="1" stopColor="#1E283D" />
            </linearGradient>
            <linearGradient id="sk-pump-b" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9BE7FF" />
              <stop offset="1" stopColor="#1B6FB0" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="12" ry="2.4" fill="#111111" opacity="0.16" />
          <rect x="8" y="18" width="18" height="12" rx="4" fill="url(#sk-pump-a)" />
          <circle cx="27" cy="24" r="6" fill="#3A4A66" />
          <circle cx="27" cy="24" r="2.6" fill="#3DD6C5" />
          <rect x="10" y="12" width="4.4" height="7" rx="2" fill="url(#sk-pump-b)" />
          <rect x="32" y="21" width="4" height="6" rx="1.6" fill="#3FB7E8" />
          <ellipse cx="14" cy="20.5" rx="4" ry="1.2" fill="#FFFFFF" opacity="0.35" />
          <path d="M8 24H4" stroke="#3FB7E8" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-flame-a" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFD86B" />
              <stop offset="0.5" stopColor="#FF8A2B" />
              <stop offset="1" stopColor="#C4311A" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="8" ry="2.2" fill="#111111" opacity="0.15" />
          <path d="M21 4c1 6 8 8.6 8 17.4C29 27 25 32 20 32s-9-4.4-9-10.2c0-4.2 2-6 3.6-8.4C16 11 17 8 17 4c1.6 1 3 3 4 0z" fill="url(#sk-flame-a)" />
          <path d="M20 18c.8 3 4 4.4 4 8.2 0 3-1.8 5.2-4 5.2s-4-2.2-4-5.2c0-2.6 1.6-3.6 4-8.2z" fill="#FFE9A8" opacity="0.9" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <linearGradient id="sk-shield-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7BE8A8" />
              <stop offset="1" stopColor="#0E6B43" />
            </linearGradient>
          </defs>
          <ellipse cx="20" cy="35" rx="9" ry="2.2" fill="#111111" opacity="0.15" />
          <path d="M20 4l13 4.6v9.6c0 8-5.4 13.6-13 17.8-7.6-4.2-13-9.8-13-17.8V8.6L20 4z" fill="url(#sk-shield-a)" />
          <path d="M14 19.6l4.2 4.4 8-8.6" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="13.6" cy="12" rx="4" ry="1.4" fill="#FFFFFF" opacity="0.45" transform="rotate(-24 13.6 12)" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <defs>
            <radialGradient id="sk-sun-a" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#FFF3B0" />
              <stop offset="0.6" stopColor="#FFC53D" />
              <stop offset="1" stopColor="#D98A0B" />
            </radialGradient>
          </defs>
          <g stroke="#F2A03D" strokeWidth="2.4" strokeLinecap="round">
            <line x1="20" y1="4" x2="20" y2="8" />
            <line x1="20" y1="32" x2="20" y2="36" />
            <line x1="4" y1="20" x2="8" y2="20" />
            <line x1="32" y1="20" x2="36" y2="20" />
            <line x1="8.6" y1="8.6" x2="11.4" y2="11.4" />
            <line x1="28.6" y1="28.6" x2="31.4" y2="31.4" />
            <line x1="8.6" y1="31.4" x2="11.4" y2="28.6" />
            <line x1="28.6" y1="11.4" x2="31.4" y2="8.6" />
          </g>
          <circle cx="20" cy="20" r="9" fill="url(#sk-sun-a)" />
          <ellipse cx="16.4" cy="16" rx="3" ry="2.2" fill="#FFFFFF" opacity="0.55" />
        </svg>
      );
  }
}
