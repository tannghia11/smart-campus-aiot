'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, CarFront, Cpu, Flame, LockKeyhole, RefreshCw, ShieldCheck, UnlockKeyhole, Wifi, WifiOff } from 'lucide-react';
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
  formatAgo,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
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
        description="Giám sát barie (node parking-01 / parking-02), nhận diện thẻ RFID và lịch sử xe ra vào."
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
            <p className="mt-2 text-2xl font-bold text-[#8A2B1B]">{formatValue(summary.denied_today)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Doanh thu hôm nay</p>
            <p className="mt-2 text-2xl font-bold text-[#111111]">{formatValue(summary.revenue_today)}</p>
          </CardContent>
        </Card>
      </div>

      {/* ---------- 2 NODE BÃI XE: parking-01 (giữ xe RFID) + parking-02 (báo cháy/khí) ---------- */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="cpu" size={20} />
              Hai node bãi xe
              <span className="ml-2 normal-case tracking-normal text-[11px] font-semibold text-[#6B6455]">
                2 ESP: giữ xe RFID + cảnh báo cháy/khí
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {([
              {
                id: 'parking-01',
                role: 'Giữ xe (RFID)',
                desc: 'MFRC522 · LCD 20x4 3 màn · IR vào/ra · cảm biến ánh sáng · LED đỏ/xanh · còi · lưu NVS',
              },
              {
                id: 'parking-02',
                role: 'Cảnh báo cháy & khí',
                desc: 'TFT ILI9341 · DHT11 · MQ-2 (khí gas) · cảm biến lửa · còi báo động tại chỗ',
              },
            ] as const).map((info) => {
              const node = (summary.nodes ?? []).find((n) => n.node_id === info.id);
              const online = (node?.status ?? '').toLowerCase() === 'online';
              return (
                <div
                  key={info.id}
                  className="flex flex-col gap-2 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#111111]">
                        {info.id} <span className="font-semibold text-[#6B6455]">· {info.role}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold leading-snug text-[#6B6455]">{info.desc}</p>
                    </div>
                    <Badge tone={node ? (online ? 'green' : 'red') : 'slate'} dot>
                      {node ? (online ? 'Trực tuyến' : 'Ngoại tuyến') : 'Chưa có dữ liệu'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#6B6455]">
                    <span className="inline-flex items-center gap-1">
                      {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                      {node?.ip_address || '—'}
                    </span>
                    <span>FW {node?.firmware || '—'}</span>
                    <span>RSSI {node?.rssi != null ? `${node.rssi} dBm` : '—'}</span>
                    <span>Cập nhật: {node?.last_seen ? `${formatDate(node.last_seen)} (${formatAgo(node.last_seen)})` : '—'}</span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#8A2B1B]" />
              Cảnh báo cháy &amp; khí — parking-02
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(() => {
              const fire = summary.fire;
              const isAlarm = fire?.status === 'alarm';
              const isSafe = fire?.status === 'safe';
              return (
                <>
                  <div
                    className={`flex items-center gap-3 rounded-[12px] border p-4 ${
                      isAlarm
                        ? 'border-[#8A2B1B] bg-[#8A2B1B]/10'
                        : isSafe
                          ? 'border-[#111111] bg-[#111111]/5'
                          : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]'
                    }`}
                  >
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${
                        isAlarm ? 'border-[#8A2B1B] text-[#8A2B1B]' : 'border-[#111111] text-[#111111]'
                      }`}
                    >
                      {isAlarm ? <Flame className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-lg font-extrabold ${isAlarm ? 'text-[#8A2B1B]' : 'text-[#111111]'}`}>
                        {isAlarm ? 'CẢNH BÁO CHÁY / KHÍ!' : isSafe ? 'AN TOÀN' : 'Chưa có dữ liệu cảnh báo'}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#4A4638]">
                        {fire?.message || 'Thiết bị parking-02 sẽ gửi cảnh báo khi phát hiện lửa hoặc khí vượt ngưỡng.'}
                      </p>
                      {fire?.created_at && (
                        <p className="mt-1 font-mono text-[11px] text-[#6B6455]">{formatDate(fire.created_at)}</p>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] font-semibold leading-relaxed text-[#6B6455]">
                    TFT + còi báo động tại chỗ của parking-02 luôn chạy độc lập kể cả khi mất mạng. Khi mất
                    Internet, cảnh báo được gửi qua ESP-NOW tới gateway và tự bù lên web khi có mạng trở lại.
                  </p>
                </>
              );
            })()}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="car" size={20} />
              Barie &amp; công suất bãi
              <span className="ml-2 normal-case tracking-normal text-[11px] font-semibold text-[#6B6455]">
                gửi tới node parking-01 qua MQTT
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(summary.nodes ?? []).find((n) => n.node_id === 'parking-01')?.status !== 'online' && (
              <p className="rounded-[10px] border border-[#8A2B1B]/40 bg-[#8A2B1B]/5 px-3 py-2 text-[11px] font-semibold text-[#8A2B1B]">
                parking-01 đang ngoại tuyến — lệnh barie có thể không tới được thiết bị.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl('open')}>
                <Sticker name="gate" size={16} /> Mở barie
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl('closed')}>
                <Sticker name="gate" size={16} /> Đóng barie
              </Button>
              <Button size="sm" variant="danger" disabled={!canControl || busy !== null} onClick={() => void handleControl('deny')}>
                <Sticker name="shield" size={16} /> Từ chối
              </Button>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Công suất sử dụng</span>
                <span>{formatValue(occupancy, 1)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-[#111111]" style={{ width: `${occupancy}%` }} />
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
            <div className="table-shell">
              <table className="data-table w-full min-w-[900px] text-left">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Biển số</th>
                    <th>Họ tên</th>
                    <th>MSSV/Mã NV</th>
                    <th>Khoa/Bộ môn</th>
                    <th>RFID</th>
                    <th>Khuôn mặt</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.items.map((item, index) => (
                    <tr key={item.id ?? index}>
                      <td className="whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                      <td className="font-medium">{item.plate_number || '—'}</td>
                      <td>{item.full_name || '—'}</td>
                      <td>{item.user_code || '—'}</td>
                      <td>{item.department || '—'}</td>
                      <td>{item.rfid_uid || '—'}</td>
                      <td>
                        {item.face_recognized === true || item.face_recognized === 'true' ? 'Có' : 'Không'}
                      </td>
                      <td><Badge tone={authTone(item.auth_result)}>{item.auth_result || '—'}</Badge></td>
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
