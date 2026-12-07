'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, CarFront, LockKeyhole, UnlockKeyhole } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  SectionTitle,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import type {
  OccupiedResponse,
  ParkingLogsResponse,
  ParkingSummary,
  ParkingUsersResponse,
} from '@/types/campus';

interface ParkingData {
  summary: ParkingSummary;
  logs: ParkingLogsResponse;
  occupied: OccupiedResponse;
  users: ParkingUsersResponse;
}

function authTone(result: string | null | undefined) {
  if (!result) return 'slate' as const;
  const value = result.toLowerCase();
  if (value.includes('granted') || value.includes('allowed') || value === 'success') return 'green' as const;
  if (value.includes('denied') || value.includes('failed')) return 'red' as const;
  return 'amber' as const;
}

export function ParkingClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<ParkingData>(['parking'], async () => {
    const [summary, logs, occupied, users] = await Promise.all([
      api.get<ParkingSummary>('/api/parking/summary'),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 30 }),
      api.get<OccupiedResponse>('/api/parking/occupied'),
      api.get<ParkingUsersResponse>('/api/parking/users', { limit: 10 }),
    ]);
    return { summary, logs, occupied, users };
  });

  const handleControl = async (gate: 'open' | 'closed' | 'deny') => {
    setBusy(gate);
    setSuccess(null);
    setError(null);
    try {
      await api.post('/api/parking/control', { gate });
      setSuccess(`Lệnh barie "${gate}" đã được gửi tới parking-01.`);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'parking'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  if (query.isPending) return <ModuleLoading title="Smart Parking" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { summary, logs, occupied, users } = query.data;
  const occupancy = Math.max(0, Math.min(100, summary.occupancy_pct || 0));

  return (
    <>
      <PageHeader
        title="Smart Parking"
        description="Giám sát barie, nhận diện khuôn mặt/biển số và lịch sử xe ra vào."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Xe trong bãi</p>
            <p className="mt-2 text-2xl font-bold">{formatValue(summary.inside_now)}</p>
            <p className="mt-1 text-xs text-slate-500">/ {formatValue(summary.capacity)} chỗ</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Vào / Ra hôm nay</p>
            <p className="mt-2 text-2xl font-bold">
              {formatValue(summary.entries_today)} / {formatValue(summary.exits_today)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Lượt từ chối</p>
            <p className="mt-2 text-2xl font-bold text-[#EF4444]">{formatValue(summary.denied_today)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Doanh thu hôm nay</p>
            <p className="mt-2 text-2xl font-bold text-[#22C55E]">{formatValue(summary.revenue_today)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CarFront className="h-4 w-4 text-[#6366F1]" />
              Barie &amp; công suất bãi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl('open')}>
                <UnlockKeyhole className="h-4 w-4" /> Mở barie
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl('closed')}>
                <LockKeyhole className="h-4 w-4" /> Đóng barie
              </Button>
              <Button size="sm" variant="danger" disabled={!canControl || busy !== null} onClick={() => void handleControl('deny')}>
                <Ban className="h-4 w-4" /> Từ chối
              </Button>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Công suất sử dụng</span>
                <span>{formatValue(occupancy, 1)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${occupancy}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(summary.by_user_type ?? {}).map(([type, count]) => (
                <Badge key={type} tone="indigo">{type}: {formatValue(count)}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Xe đang ở trong bãi ({formatValue(occupied.total)})</CardTitle>
          </CardHeader>
          <CardContent>
            {occupied.items.length === 0 ? (
              <EmptyState title="Bãi trống" description="Chưa có phương tiện nào được ghi nhận vào bãi." />
            ) : (
              <div className="space-y-2">
                {occupied.items.slice(0, 6).map((item, index) => (
                  <div key={item.id ?? index} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <span className="text-sm font-medium">{item.plate_number || 'Không rõ biển số'}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{item.full_name || item.user_code || '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Lịch sử xe ra vào</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.items.length === 0 ? (
            <EmptyState title="Chưa có lịch sử" description="Các lượt ra vào sẽ xuất hiện tại đây." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="text-slate-500 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3">Thời gian</th>
                    <th className="py-2 pr-3">Biển số</th>
                    <th className="py-2 pr-3">Họ tên</th>
                    <th className="py-2 pr-3">MSSV/Mã NV</th>
                    <th className="py-2 pr-3">Khoa/Bộ môn</th>
                    <th className="py-2 pr-3">RFID</th>
                    <th className="py-2 pr-3">Khuôn mặt</th>
                    <th className="py-2">Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.items.map((item, index) => (
                    <tr key={item.id ?? index} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                      <td className="py-2 pr-3 font-medium">{item.plate_number || '—'}</td>
                      <td className="py-2 pr-3">{item.full_name || '—'}</td>
                      <td className="py-2 pr-3">{item.user_code || '—'}</td>
                      <td className="py-2 pr-3">{item.department || '—'}</td>
                      <td className="py-2 pr-3">{item.rfid_uid || '—'}</td>
                      <td className="py-2 pr-3">
                        {item.face_recognized === true || item.face_recognized === 'true' ? 'Có' : 'Không'}
                      </td>
                      <td className="py-2"><Badge tone={authTone(item.auth_result)}>{item.auth_result || '—'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <SectionTitle>Danh sách người dùng nhanh</SectionTitle>
        </CardHeader>
        <CardContent>
          {users.items.length === 0 ? (
            <EmptyState title="Không có người dùng" description="Dữ liệu hồ sơ sẽ hiển thị tại đây." />
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {users.items.map((user) => (
                <div key={user.id} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                  <p className="text-sm font-medium">{user.full_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {user.user_code} • {user.department || 'Chưa cập nhật'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
