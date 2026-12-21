import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'indigo' | 'sky' | 'green' | 'amber' | 'violet' | 'red' | 'slate';

// Toi gian den-trang-kem: ok = nen den chu kem, danger/alert = gach, con lai = vien muc
const TONE_CLASSES: Record<BadgeTone, string> = {
  indigo: 'border-[#111111] bg-[#111111] text-[#F2ECDC]',
  sky: 'border-[rgba(17,17,17,.25)] bg-white text-[#111111]',
  green: 'border-[#111111] bg-[#111111] text-[#F2ECDC]',
  amber: 'border-[#8A2B1B] bg-white text-[#8A2B1B]',
  violet: 'border-[rgba(17,17,17,.25)] bg-[#FBF8F0] text-[#4A4638]',
  red: 'border-[#8A2B1B] bg-[#8A2B1B] text-white',
  slate: 'border-[rgba(17,17,17,.18)] bg-[#FBF8F0] text-[#4A4638]',
};

export function Badge({
  children,
  tone = 'slate',
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-bold leading-none tracking-[0.01em]',
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}
