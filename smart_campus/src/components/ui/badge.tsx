import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'indigo' | 'sky' | 'green' | 'amber' | 'violet' | 'red' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  indigo: 'border-[#111111]/40 bg-[#111111]/10 text-[#111111]',
  sky: 'border-[#4A4638]/40 bg-[#4A4638]/10 text-[#4A4638]',
  green: 'border-[#111111]/40 bg-[#111111]/10 text-[#111111]',
  amber: 'border-[#8A2B1B]/40 bg-[#8A2B1B]/10 text-[#8A2B1B]',
  violet: 'border-[#4A4638]/40 bg-[#4A4638]/10 text-[#4A4638]',
  red: 'border-[#8A2B1B]/40 bg-[#8A2B1B]/10 text-[#8A2B1B]',
  slate: 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function Badge({ children, tone = 'slate', className }: { children: ReactNode; tone?: BadgeTone; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
