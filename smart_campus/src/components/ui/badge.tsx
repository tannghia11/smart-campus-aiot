import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'indigo' | 'sky' | 'green' | 'amber' | 'violet' | 'red' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  indigo: 'border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]',
  sky: 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]',
  green: 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]',
  amber: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]',
  violet: 'border-[#A855F7]/40 bg-[#A855F7]/10 text-[#A855F7]',
  red: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]',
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
