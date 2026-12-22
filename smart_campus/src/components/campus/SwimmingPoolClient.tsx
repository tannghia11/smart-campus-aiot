'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, PersonStanding, RefreshCw, Waves } from 'lucide-react';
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
import type { CampusNode, NodesResponse, PoolLogsResponse, PoolSummary } from '@/types/campus';

interface PoolData {
  summary: PoolSummary;
  logs: PoolLogsResponse;
  nodes: CampusNode[];
}

const POOL_TYPE_LABEL: Record<string, string> = { small: 'Hồ nhỏ', large: 'Hồ lớn' };
const ACCESS_RESULT_LABEL: Record<string, string> = {
  granted: 'Được phép',
  denied_height: 'Từ chối (chiều cao)',
  denied: 'Từ chối',
};
const SPRAYER_LABEL: Record<string, string> = { on: 'Đang phun', off: 'Tắt' };
const MODE_LABEL: Record<string, string> = { auto: 'Tự động', manual: 'Thủ công' };
const GATE_LABEL: Record<string, string> = { open: 'Đang mở', closed: 'Đang đóng' };

function labelOf(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return '—';
  return map[value] ?? value;
}

export function SwimmingPoolClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [poolType, setPoolType] = useState<'small' | 'large'>('small');
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<PoolData>(['pool'], async () => {
    const [summary, logs, nodes] = await Promise.all([
      api.get<PoolSummary>('/api/pool/summary'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 30 }),
      api.get<NodesResponse>('/api/nodes'),
    ]);
    return { summary, logs, nodes: nodes.items };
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

  const { summary, logs, nodes } = query.data;
  const poolNode = nodes.find((n) => n.node_id === 'pool-01');
  const poolOnline = (poolNode?.status ?? '').toLowerCase() === 'online';
  const threshold = poolType === 'small' ? 120 : 160;
  const height = summary.last_height_cm ?? 0;
  const gauge = Math.max(0, Math.min(100, (height / 200) * 100));
  const marker = (threshold / 200) * 100;

  return (
    <>
      <PageHeader
        title="Smart Swimming Pool"
        description="Kiểm tra chiều cao (node pool-01), điều khiển cửa hồ và hệ thống tắm tráng tự động."
        action={
          <>
            <ReadOnlyBadge />
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Làm mới
            </Button>
          </>
        }
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white px-4 py-2.5 text-[11px] font-semibold text-[#6B6455]">
        <Badge tone={poolNode ? (poolOnline ? 'green' : 'red') : 'slate'} dot>
          pool-01 {poolNode ? (poolOnline ? 'Trực tuyến' : 'Ngoại tuyến') : 'chưa có dữ liệu'}
        </Badge>
        <span>ESP32-S3 · servo cổng · E3F/E18 · HC-SR04 · bơm R385 PWM · OLED · 4 nút</span>
        <span>IP {poolNode?.ip_address || '—'}</span>
        <span>FW {poolNode?.firmware || '—'}</span>
        <span>Cập nhật: {poolNode?.last_seen ? formatDate(poolNode.last_seen) : '—'}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Waves className="h-4 w-4 text-[#111111]" />
              Chiều cao đo được
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <PersonStanding className="h-8 w-8 text-[#111111]" />
              <div>
                <p className="text-3xl font-bold tabular-nums">
                  {summary.last_height_cm === null ? '—' : formatValue(summary.last_height_cm, 1)}
                  <span className="ml-1 text-sm font-normal text-slate-500">cm</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Khu vực gần nhất: {summary.last_pool_type ? labelOf(POOL_TYPE_LABEL, summary.last_pool_type) : 'Chưa có'}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#6B6455]">
                  Cảm biến siêu âm HC-SR04 trong bình · quy ước firmware pool-01: chiều cao gửi lên = mực nước × 10
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPoolType('small')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  poolType === 'small' ? 'border-[#111111] bg-[#111111]/10' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-medium">Hồ nhỏ</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tối thiểu 120 cm</p>
              </button>
              <button
                type="button"
                onClick={() => setPoolType('large')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  poolType === 'large' ? 'border-[#111111] bg-[#111111]/10' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="text-sm font-medium">Hồ lớn</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tối thiểu 160 cm</p>
              </button>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full rounded-full bg-[#111111]" style={{ width: `${gauge}%` }} />
              <div className="absolute top-0 h-full w-0.5 bg-[#8A2B1B]" style={{ left: `${marker}%` }} />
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
              <Badge tone={summary.gate_status === 'open' ? 'green' : 'slate'} dot>Cửa hồ: {labelOf(GATE_LABEL, summary.gate_status)}</Badge>
              <Badge tone={summary.person_detected ? 'amber' : 'slate'} dot>
                Có người: {summary.person_detected ? 'Có' : 'Không'}
              </Badge>
              <Badge tone={summary.sprayer_state === 'on' ? 'sky' : 'slate'} dot>
                Vòi phun: {labelOf(SPRAYER_LABEL, summary.sprayer_state)}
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
                <div key={String(label)} className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5">
                  <p className="metric-label">{label}</p>
                  <p className="metric-value mt-1.5 text-[22px]">{String(value)}</p>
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
              <div className="table-shell">
                <table className="data-table w-full min-w-[620px] text-left">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Họ tên</th>
                      <th>Chiều cao</th>
                      <th>Loại hồ</th>
                      <th>Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap">{formatDate(entry.recorded_at)}</td>
                        <td>{entry.full_name || entry.user_id || '—'}</td>
                        <td>{formatValue(entry.height_cm, 1)} cm</td>
                        <td>{labelOf(POOL_TYPE_LABEL, entry.pool_type)}</td>
                        <td>
                          <Badge tone={entry.access_result === 'granted' ? 'green' : 'red'}>
                            {labelOf(ACCESS_RESULT_LABEL, entry.access_result)}
                          </Badge>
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
              <div className="table-shell">
                <table className="data-table w-full min-w-[520px] text-left">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Có người</th>
                      <th>Vòi phun</th>
                      <th>Chế độ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.showers.map((shower) => (
                      <tr key={shower.id}>
                        <td className="whitespace-nowrap">{formatDate(shower.recorded_at)}</td>
                        <td>{shower.person_detected ? 'Có' : 'Không'}</td>
                        <td>{labelOf(SPRAYER_LABEL, shower.sprayer_state)}</td>
                        <td>{labelOf(MODE_LABEL, shower.trigger_mode)}</td>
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
