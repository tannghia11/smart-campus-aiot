'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, PersonStanding, Waves } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import type { PoolLogsResponse, PoolSummary } from '@/types/campus';

interface PoolData {
  summary: PoolSummary;
  logs: PoolLogsResponse;
}

export function SwimmingPoolClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [poolType, setPoolType] = useState<'small' | 'large'>('small');
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<PoolData>(['pool'], async () => {
    const [summary, logs] = await Promise.all([
      api.get<PoolSummary>('/api/pool/summary'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 30 }),
    ]);
    return { summary, logs };
  });

  const handleControl = async (payload: { gate?: 'open' | 'closed'; sprayer?: 'on' | 'off' }, label: string) => {
    const prev = queryClient.getQueryData<PoolData>(['campus', 'pool']);
    queryClient.setQueryData<PoolData>(['campus', 'pool'], (old) =>
      old ? { ...old, summary: { ...old.summary, ...(payload.gate ? { gate_status: payload.gate } : {}), ...(payload.sprayer ? { sprayer_state: payload.sprayer } : {}) } } : old
    );
    setBusy(label);
    setSuccess(null);
    setError(null);
    try {
      await api.post('/api/pool/control', payload);
      setSuccess(`Lệnh ${label} đã được gửi tới pool-01.`);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'pool'] });
    } catch (cause) {
      queryClient.setQueryData(['campus', 'pool'], prev);
      setError(toErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  if (query.isPending) return <ModuleLoading title="Smart Swimming Pool" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { summary, logs } = query.data;
  const threshold = poolType === 'small' ? 120 : 160;
  const height = summary.last_height_cm ?? 0;
  const gauge = Math.max(0, Math.min(100, (height / 200) * 100));
  const marker = (threshold / 200) * 100;

  return (
    <>
      <PageHeader
        title="Smart Swimming Pool"
        description="Kiểm tra chiều cao, điều khiển cửa hồ và hệ thống tắm tráng tự động."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Waves className="h-4 w-4 text-[#6366F1]" />
              Chiều cao đo được
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <PersonStanding className="h-8 w-8 text-[#6366F1]" />
              <div>
                <p className="text-3xl font-bold tabular-nums">
                  {summary.last_height_cm === null ? '—' : formatValue(summary.last_height_cm, 1)}
                  <span className="ml-1 text-sm font-normal text-slate-500">cm</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Khu vực gần nhất: {summary.last_pool_type || 'Chưa có'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPoolType('small')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  poolType === 'small' ? 'border-[#6366F1] bg-[#6366F1]/10' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-medium">Hồ nhỏ</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tối thiểu 120 cm</p>
              </button>
              <button
                type="button"
                onClick={() => setPoolType('large')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  poolType === 'large' ? 'border-[#6366F1] bg-[#6366F1]/10' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-medium">Hồ lớn</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tối thiểu 160 cm</p>
              </button>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${gauge}%` }} />
              <div className="absolute top-0 h-full w-0.5 bg-[#F59E0B]" style={{ left: `${marker}%` }} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ngưỡng {poolType === 'small' ? 'hồ nhỏ' : 'hồ lớn'}: {threshold} cm •{' '}
              {height >= threshold ? 'Đạt điều kiện' : 'Chưa đạt chiều cao'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Trạng thái thiết bị</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={summary.gate_status === 'open' ? 'green' : 'slate'}>Cửa hồ: {summary.gate_status}</Badge>
              <Badge tone={summary.person_detected ? 'amber' : 'slate'}>
                Có người: {summary.person_detected ? 'Có' : 'Không'}
              </Badge>
              <Badge tone={summary.sprayer_state === 'on' ? 'sky' : 'slate'}>
                Vòi phun: {summary.sprayer_state}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl({ gate: 'open' }, 'mở cửa hồ')}>
                Mở cửa hồ
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl({ gate: 'closed' }, 'đóng cửa hồ')}>
                Đóng cửa hồ
              </Button>
              <Button size="sm" variant={summary.sprayer_state === 'on' ? 'danger' : 'default'} disabled={!canControl || busy !== null} onClick={() => void handleControl({ sprayer: summary.sprayer_state === 'on' ? 'off' : 'on' }, summary.sprayer_state === 'on' ? 'tắt vòi phun' : 'bật vòi phun')}>
                <Droplets className="h-4 w-4" />
                {summary.sprayer_state === 'on' ? 'Tắt vòi phun' : 'Bật vòi phun'}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Lượt vào', summary.entries_today],
                ['Được phép', summary.granted_today],
                ['Từ chối', summary.denied_today],
                ['Hồ nhỏ/lớn', `${summary.small_today}/${summary.large_today}`],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-1 text-lg font-semibold">{String(value)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Lịch sử vào hồ</CardTitle></CardHeader>
          <CardContent>
            {logs.entries.length === 0 ? (
              <EmptyState title="Chưa có lượt vào hồ" description="Dữ liệu đo chiều cao sẽ hiển thị tại đây." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="text-slate-500 dark:text-slate-400">
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-3">Thời gian</th>
                      <th className="py-2 pr-3">Họ tên</th>
                      <th className="py-2 pr-3">Chiều cao</th>
                      <th className="py-2 pr-3">Loại hồ</th>
                      <th className="py-2">Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.entries.map((entry) => (
                      <tr key={entry.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                        <td className="py-2 pr-3 whitespace-nowrap">{formatDate(entry.recorded_at)}</td>
                        <td className="py-2 pr-3">{entry.full_name || entry.user_id || '—'}</td>
                        <td className="py-2 pr-3">{formatValue(entry.height_cm, 1)} cm</td>
                        <td className="py-2 pr-3">{entry.pool_type}</td>
                        <td className="py-2">
                          <Badge tone={entry.access_result === 'granted' ? 'green' : 'red'}>{entry.access_result}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Lịch sử tắm tráng</CardTitle></CardHeader>
          <CardContent>
            {logs.showers.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu tắm tráng" description="Trạng thái cảm biến và vòi phun sẽ hiển thị tại đây." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="text-slate-500 dark:text-slate-400">
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 pr-3">Thời gian</th>
                      <th className="py-2 pr-3">Có người</th>
                      <th className="py-2 pr-3">Vòi phun</th>
                      <th className="py-2">Chế độ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.showers.map((shower) => (
                      <tr key={shower.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                        <td className="py-2 pr-3 whitespace-nowrap">{formatDate(shower.recorded_at)}</td>
                        <td className="py-2 pr-3">{shower.person_detected ? 'Có' : 'Không'}</td>
                        <td className="py-2 pr-3">{shower.sprayer_state}</td>
                        <td className="py-2">{shower.trigger_mode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
