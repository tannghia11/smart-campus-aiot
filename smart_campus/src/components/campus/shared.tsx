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
    // Luoi an toan: WS day su kien la chinh (cap nhat ~0.3s), polling chi de
    // dong bo bo sung khi WS bi chan / mat ket noi (tab an thi React Query tu tam dung).
    refetchInterval: 15_000,
  });
}

export function ModuleLoading({ title }: { title?: string }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Đang tải dữ liệu">
      {title && (
        <div className="space-y-2 border-b border-[rgba(17,17,17,.14)] pb-5">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-[16px]" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-[16px]" />
    </div>
  );
}

export function ModuleError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border-[#8A2B1B]/50 bg-white">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-center gap-2.5 text-[#8A2B1B]">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-[#8A2B1B]/40 bg-[#8A2B1B]/10">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <h2 className="text-base font-extrabold">Không thể tải dữ liệu module</h2>
        </div>
        <p className="text-sm text-[#4A4638]">{message}</p>
        <Button type="button" variant="outline" onClick={onRetry}>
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
      <h2 className="section-title">{children}</h2>
      {extra}
    </div>
  );
}

const VN_TZ = 'Asia/Ho_Chi_Minh';

/** Backend tra ISO naive (UTC) -> them 'Z' de JS hieu dung, hien thi theo gio Viet Nam. */
function parseServerDate(value: string): Date {
  let s = String(value).trim();
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) s = s.replace(' ', 'T') + 'Z';
  return new Date(s);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = parseServerDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

/** Gio:phut:giay (gio Viet Nam) */
export function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = parseServerDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/** Gio:phut (gio Viet Nam) - dung cho nhan truc bieu do */
export function formatTimeHM(value: string | null | undefined): string {
  if (!value) return '—';
  const date = parseServerDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** Thoi gian tuong doi: "vua xong", "3 phut truoc", "2 gio truoc"... (theo gio VN) */
export function formatAgo(value: string | null | undefined): string {
  if (!value) return 'chưa từng kết nối';
  const date = parseServerDate(value);
  if (Number.isNaN(date.getTime())) return '';
  const sec = Math.round((Date.now() - date.getTime()) / 1000);
  if (sec < 60) return 'vừa xong';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} phút trước`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  return `${Math.round(hr / 24)} ngày trước`;
}

/** Dung luong byte -> B/KB/MB */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  const n = Number(bytes);
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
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
  const pct = progress === undefined ? undefined : Math.max(0, Math.min(100, progress));
  const barColor = pct !== undefined && pct >= 90 ? '#8A2B1B' : accent;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4 text-left shadow-[0_1px_2px_rgba(17,17,17,.04)] transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[rgba(17,17,17,.35)] hover:shadow-[0_6px_18px_rgba(17,17,17,.06)] active:translate-y-0 active:scale-[.97]"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="metric-label pt-1">{label}</span>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0]">
          <Icon className="h-4 w-4" style={{ color: accent }} />
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="metric-value">{value}</p>
        <span className="inline-flex shrink-0 items-center text-[11.5px] font-bold text-[#6B6455] transition-[color,opacity] duration-150 group-hover:text-[#111111]">
          Chi tiết <ArrowUpRight className="ml-0.5 h-3.5 w-3.5" />
        </span>
      </div>
      {subtitle && (
        <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-[#6B6455]">{subtitle}</p>
      )}
      {pct !== undefined && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8D8]">
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%`, backgroundColor: barColor }}
          />
        </div>
      )}
    </button>
  );
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '—';
  const total = Math.max(0, Math.round(seconds));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (d > 0) return `${d} ngày ${h} giờ`;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${sec} giây`;
  return `${sec} giây`;
}

export function formatValue(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
