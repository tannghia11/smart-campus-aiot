'use client';

import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, ArrowUpRight, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';

type QueryParams = Record<string, string | number | boolean | undefined | null>;

export function useCampusQuery<T>(
  key: readonly unknown[],
  source: string | (() => Promise<T>),
  params?: QueryParams
) {
  return useQuery<T>({
    queryKey: ['campus', ...key],
    queryFn: typeof source === 'string' ? () => api.get<T>(source, params) : source,
    staleTime: 30_000,
  });
}

export function ModuleLoading({ title }: { title?: string }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Đang tải dữ liệu">
      {title && <Skeleton className="h-8 w-64" />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

export function ModuleError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border-[#EF4444]/40 bg-[#EF4444]/10">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-center gap-2 text-[#EF4444]">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-base font-semibold">Không thể tải dữ liệu module</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <Button type="button" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </Button>
      </CardContent>
    </Card>
  );
}

export function ReadOnlyBadge() {
  const { canControl } = useAuth();
  if (canControl) return null;
  return <Badge tone="amber">Chỉ xem</Badge>;
}

export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">{children}</h2>
      {extra}
    </div>
  );
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function StatCard({
  label,
  value,
  onOpen,
  icon: Icon,
  accent,
  subtitle,
  progress,
}: {
  label: string;
  value: string;
  onOpen: () => void;
  icon: LucideIcon;
  accent: string;
  subtitle?: string;
  progress?: number;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-[#6366F1]/60 dark:border-slate-800 dark:bg-[#161E2E]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <Icon className="h-4 w-4" style={{ color: accent }} />
      </div>
      <div className="mt-3 flex items-baseline justify-between">
        <p className="text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">{value}</p>
        <span className="inline-flex items-center text-xs text-[#6366F1]">
          Chi tiết <ArrowUpRight className="ml-0.5 h-3.5 w-3.5" />
        </span>
      </div>
      {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      {progress !== undefined && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%`, backgroundColor: accent }}
          />
        </div>
      )}
    </button>
  );
}

export function formatValue(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
