'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCheck, ChevronDown, Download, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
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
import { downloadCsv } from '@/lib/csv';
import { Sticker } from '@/components/shared/Sticker';
import { useAuth } from '@/providers/AuthProvider';
import type { AlertsResponse } from '@/types/campus';
import { DonutChart, Sparkline } from '@/components/viz/Panels';

function levelTone(level: string) {
  if (level.toLowerCase() === 'critical') return 'red' as const;
  if (level.toLowerCase() === 'warning') return 'amber' as const;
  return 'sky' as const;
}

function levelBorder(level: string) {
  const l = level.toLowerCase();
  if (l === 'critical') return '#8A2B1B';
  if (l === 'warning') return '#4A4638';
  return '#111111';
}

export function AlertsClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [level, setLevel] = useState('');
  const [subsystem, setSubsystem] = useState('');
  const [acknowledged, setAcknowledged] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(100);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Doi bo loc thi quay ve trang dau (100 muc)
  useEffect(() => {
    setLimit(100);
  }, [level, subsystem, acknowledged]);

  const query = useCampusQuery<AlertsResponse>(['alerts', level, subsystem, acknowledged, limit], '/api/alerts', {
    level: level || undefined,
    subsystem: subsystem || undefined,
    acknowledged: acknowledged === '' ? undefined : acknowledged === 'true',
    limit,
  });

  const runAction = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setSuccess(null);
    setError(null);
    try {
      await action();
      setSuccess(message);
      void queryClient.invalidateQueries({ queryKey: ['campus'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (query.isPending) return <ModuleLoading title="Trung tâm Cảnh báo" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { counts, items } = query.data;
  const filteredTotal = query.data.filtered ?? items.length;
  const hasMore = items.length < filteredTotal && limit < 500;

  return (
    <>
      <PageHeader
        title="Trung tâm Cảnh báo"
        description="Theo dõi, lọc và xác nhận cảnh báo từ ESP32 và rules engine."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="mb-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: 'Tổng cảnh báo', value: counts.total, tone: 'slate' as const },
          { label: 'Chưa xác nhận', value: counts.unacknowledged, tone: 'indigo' as const },
          { label: 'Critical', value: counts.critical, tone: 'red' as const },
          { label: 'Warning', value: counts.warning, tone: 'amber' as const },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(17,17,17,.04)]"
          >
            <p className="metric-label">{item.label}</p>
            <div className="mt-1.5 flex items-end justify-between">
              <p className="metric-value text-[26px]">{formatValue(item.value)}</p>
              <Badge tone={item.tone} dot>{item.label}</Badge>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="chart" size={20} />
              Phân bố cảnh báo theo mức độ (trang hiện tại)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu cảnh báo.</p>
            ) : (
              <DonutChart
                centerLabel="cảnh báo"
                data={[
                  { label: 'Critical', value: items.filter((a) => a.level.toLowerCase() === 'critical').length, color: '#8A2B1B' },
                  { label: 'Warning', value: items.filter((a) => a.level.toLowerCase() === 'warning').length, color: '#B7791F' },
                  { label: 'Info', value: items.filter((a) => !['critical', 'warning'].includes(a.level.toLowerCase())).length, color: '#0F6E6E' },
                ]}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="bell" size={20} />
              Xu hướng cảnh báo 12 giờ
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const buckets: number[] = [];
              const now = Date.now();
              for (let i = 11; i >= 0; i -= 1) {
                const start = now - (i + 1) * 3600_000;
                const end = now - i * 3600_000;
                buckets.push(
                  items.filter((a) => {
                    const t = new Date(a.created_at).getTime();
                    return !Number.isNaN(t) && t >= start && t < end;
                  }).length
                );
              }
              return (
                <div className="flex items-center justify-between gap-2.5">
                  <Sparkline values={buckets} width={260} height={54} color="#0F6E6E" />
                  <div className="text-[11px] text-[#6B6455]">
                    <p>12h gần nhất: {buckets.reduce((a, b) => a + b, 0)} cảnh báo</p>
                    <p>Tổng chưa xác nhận: {formatValue(counts.unacknowledged)}</p>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="bell" size={22} />
            Danh sách cảnh báo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Select value={level} onChange={(event) => setLevel(event.target.value)} aria-label="Lọc theo mức độ">
              <option value="">Tất cả mức độ</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </Select>
            <Select value={subsystem} onChange={(event) => setSubsystem(event.target.value)} aria-label="Lọc theo phân hệ">
              <option value="">Tất cả phân hệ</option>
              <option value="parking">Parking</option>
              <option value="pool">Pool</option>
              <option value="garden">Garden</option>
              <option value="system">System</option>
            </Select>
            <Select value={acknowledged} onChange={(event) => setAcknowledged(event.target.value)} aria-label="Lọc theo trạng thái xác nhận">
              <option value="">Tất cả trạng thái</option>
              <option value="false">Chưa xác nhận</option>
              <option value="true">Đã xác nhận</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#6B6455]">
              Hiển thị {formatValue(items.length)} / {formatValue(filteredTotal)} cảnh báo khớp bộ lọc
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadCsv(
                    'canh-bao.csv',
                    ['ID', 'Thời gian', 'Mức độ', 'Phân hệ', 'Node', 'Mã', 'Nội dung', 'Đã xác nhận'],
                    items.map((a) => [
                      a.id,
                      formatDate(a.created_at),
                      a.level,
                      a.subsystem,
                      a.node_id,
                      a.code,
                      a.message,
                      a.acknowledged ? 'Có' : 'Chưa',
                    ])
                  )
                }
              >
                <Sticker name="chart" size={15} />
                Xuất CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!canControl || busy}
                onClick={() => setConfirmAllOpen(true)}
              >
                <Sticker name="shield" size={15} />
                Xác nhận tất cả
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-[#8A2B1B]/50 text-[#8A2B1B] hover:border-[#8A2B1B] hover:bg-[#8A2B1B] hover:text-white"
                disabled={!canControl || busy || counts.total === 0}
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Xóa tất cả
              </Button>
            </div>
          </div>

          {items.length === 0 ? (
            <EmptyState title="Không có cảnh báo" description="Không có cảnh báo khớp với bộ lọc hiện tại." />
          ) : (
            <div className="space-y-2">
              {items.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col gap-2.5 rounded-[12px] border border-[rgba(17,17,17,.12)] border-l-[3px] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  style={{ borderLeftColor: levelBorder(alert.level) }}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={levelTone(alert.level)}>{alert.level}</Badge>
                      <Badge tone={alert.acknowledged ? 'green' : 'amber'} dot>
                        {alert.acknowledged ? 'Đã xác nhận' : 'Chưa xác nhận'}
                      </Badge>
                      <span className="font-mono text-[11px] text-[#6B6455]">{formatDate(alert.created_at)}</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#111111]">{alert.message}</p>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#6B6455]">
                      {alert.subsystem} • {alert.node_id}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!canControl || busy || alert.acknowledged}
                    onClick={() => void runAction(() => api.post(`/api/alerts/${alert.id}/ack`), 'Đã xác nhận cảnh báo.')}
                  >
                    Xác nhận
                  </Button>
                </div>
              ))}
              {hasMore && (
                <div className="pt-1 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLimit((v) => Math.min(500, v + 100))}
                  >
                    <ChevronDown className="h-4 w-4" />
                    Tải thêm 100 cảnh báo
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmAllOpen}
        onClose={() => setConfirmAllOpen(false)}
        onConfirm={() => {
          setConfirmAllOpen(false);
          void runAction(() => api.post('/api/alerts/ack-all'), 'Đã xác nhận tất cả cảnh báo.');
        }}
        title="Xác nhận tất cả cảnh báo?"
        description="Toàn bộ cảnh báo chưa xác nhận sẽ được đánh dấu đã xử lý. Hành động này không thể hoàn tác."
        confirmLabel="Xác nhận tất cả"
        isPending={busy}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          void runAction(
            () => api.delete<{ deleted: number }>('/api/alerts'),
            'Đã xóa toàn bộ cảnh báo.'
          ).then(() => setLimit(100));
        }}
        title="Xóa tất cả cảnh báo?"
        description="Toàn bộ cảnh báo (cả lịch sử) sẽ bị xóa khỏi cơ sở dữ liệu. Hành động này không thể hoàn tác."
        confirmLabel="Xóa tất cả"
        isPending={busy}
      />
    </>
  );
}
