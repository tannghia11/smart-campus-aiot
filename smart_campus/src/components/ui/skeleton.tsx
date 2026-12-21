import { cn } from '@/lib/utils';

// Shimmer kem -> kem nhat (khong dung xam xanh)
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden rounded-lg bg-[#EFE8D8]',
        'after:absolute after:inset-0 after:-translate-x-full after:animate-[shimmer_1.4s_infinite]',
        'after:bg-gradient-to-r after:from-transparent after:via-white/70 after:to-transparent',
        className
      )}
    />
  );
}
