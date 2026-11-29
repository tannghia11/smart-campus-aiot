'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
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
import type { AlertsResponse } from '@/types/campus';

function levelTone(level: string) {
  if (level.toLowerCase() === 'critical') return 'red' as const;
  if (level.toLowerCase() === 'warning') return 'amber' as const;
  return 'sky' as const;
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

  const query = useCampusQuery<AlertsResponse>(['alerts', level, subsystem, acknowledged], '/api/alerts', {
    level: level || undefined,
    subsystem: subsystem || undefined,
    acknowledged: acknowledged === '' ? undefined : acknowledged === 'true',
    limit: 100,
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

  return (
    <>
      <PageHeader
        title="Trung tâm Cảnh báo"
        description="Theo dõi, lọc và xác nhận cảnh báo từ ESP32 và rules engine."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone="slate">Tổng: {formatValue(counts.total)}</Badge>
        <Badge tone="amber">Chưa xác nhận: {formatValue(counts.unacknowledged)}</Badge>
        <Badge tone="red">Critical: {formatValue(counts.critical)}</Badge>
        <Badge tone="amber">Warning: {formatValue(counts.warning)}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#EF4444]" />
            Danh sách cảnh báo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              disabled={!canControl || busy}
              onClick={() => void runAction(() => api.post('/api/alerts/ack-all'), 'Đã xác nhận tất cả cảnh báo.')}
            >
              <CheckCheck className="h-4 w-4" />
              Xác nhận tất cả
            </Button>
          </div>

          {items.length === 0 ? (
            <EmptyState title="Không có cảnh báo" description="Không có cảnh báo khớp với bộ lọc hiện tại." />
          ) : (
            <div className="space-y-2">
              {items.map((alert) => (
                <div key={alert.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={levelTone(alert.level)}>{alert.level}</Badge>
                      <Badge tone={alert.acknowledged ? 'green' : 'amber'}>
                        {alert.acknowledged ? 'Đã xác nhận' : 'Chưa xác nhận'}
                      </Badge>
                      <span className="text-xs text-slate-400">{formatDate(alert.created_at)}</span>
                    </div>
                    <p className="mt-2 text-sm">{alert.message}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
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
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
