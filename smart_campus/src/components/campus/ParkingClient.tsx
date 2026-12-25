'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Flame, RefreshCw, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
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
import { downloadCsv } from '@/lib/csv';
import { Sticker } from '@/components/shared/Sticker';
import { useMemo as _useMemoBar } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RadialGauge, SemiCircularGauge } from '@/components/viz/Gauge';
import { Lcd20x4Panel, TftPanel } from '@/components/viz/Displays';
import { DonutChart, EventTimeline, Sparkline } from '@/components/viz/Panels';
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
  const [logSearch, setLogSearch] = useState('');
  const [logDirection, setLogDirection] = useState('');
  const [logResult, setLogResult] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [lcdPage, setLcdPage] = useState(0);
  const [clock, setClock] = useState('');

  // Luân phiên 3 màn LCD 20×4 giống firmware parking-01 (CHÀO -> BÃI XE -> ÁNH SÁNG)
  useEffect(() => {
    const tick = setInterval(() => setLcdPage((p) => (p + 1) % 3), 4000);
    const clockTick = setInterval(() => {
      try {
        setClock(
          new Intl.DateTimeFormat('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setClock(new Date().toLocaleTimeString('vi-VN'));
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      clearInterval(clockTick);
    };
  }, []);

  const query = useCampusQuery<ParkingData>(['parking'], async () => {
    const [summary, logs, occupied, users] = await Promise.all([
      api.get<ParkingSummary>('/api/parking/summary'),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 100 }),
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

  const filteredLogs = useMemo(() => {
    const items = query.data?.logs.items ?? [];
    const q = logSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (logDirection && item.event !== logDirection) return false;
      if (logResult === 'granted' && !(item.auth_result ?? '').toLowerCase().includes('grant')) return false;
      if (logResult === 'denied' && !(item.auth_result ?? '').toLowerCase().includes('den')) return false;
      if (!q) return true;
      return (
        (item.plate_number ?? '').toLowerCase().includes(q) ||
        (item.full_name ?? '').toLowerCase().includes(q) ||
        (item.user_code ?? '').toLowerCase().includes(q) ||
        (item.rfid_uid ?? '').toLowerCase().includes(q)
      );
    });
  }, [query.data, logSearch, logDirection, logResult]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const currentPage = Math.min(logPage, totalPages);
  const pageLogs = filteredLogs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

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

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="car" size={22} />
              Xe trong bãi / sức chứa
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2.5">
            <RadialGauge
              value={summary.capacity ? (summary.inside_now / summary.capacity) * 100 : 0}
              size={116}
              color={occupancy >= 90 ? '#8A2B1B' : occupancy >= 70 ? '#B7791F' : '#0F6E6E'}
              label="Tỉ lệ lấp đầy"
            />
            <div className="space-y-1 text-[12px]">
              <p className="font-extrabold text-[#111111]">
                {formatValue(summary.inside_now)} <span className="font-semibold text-[#6B6455]">xe</span>
              </p>
              <p className="font-semibold text-[#6B6455]">Tổng: {formatValue(summary.capacity)} chỗ</p>
              <p className="font-semibold text-[#6B6455]">
                Trống: <span className="font-extrabold text-[#1F7A4D]">{formatValue(Math.max(0, summary.capacity - summary.inside_now))}</span> chỗ
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="chart" size={22} />
              Phân bố chỗ đỗ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart
              data={[
                { label: 'Đang sử dụng', value: summary.inside_now, color: '#0F6E6E' },
                { label: 'Còn trống', value: Math.max(0, summary.capacity - summary.inside_now), color: '#B7791F' },
              ]}
              centerLabel="chỗ"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="shield" size={22} />
              Lượt xe hôm nay
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[rgba(17,17,17,.10)] bg-[#FBF8F0] px-3 py-2">
              <span className="font-bold text-[#4A4638]">VÀO</span>
              <span className="text-lg font-extrabold tabular-nums text-[#1F7A4D]">{formatValue(summary.entries_today)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[rgba(17,17,17,.10)] bg-[#FBF8F0] px-3 py-2">
              <span className="font-bold text-[#4A4638]">RA</span>
              <span className="text-lg font-extrabold tabular-nums text-[#2563A8]">{formatValue(summary.exits_today)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#8A2B1B]/40 bg-[#8A2B1B]/5 px-3 py-2">
              <span className="font-bold text-[#8A2B1B]">TỪ CHỐI</span>
              <span className="text-lg font-extrabold tabular-nums text-[#8A2B1B]">{formatValue(summary.denied_today)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-2.5">
        <CardContent className="space-y-2.5 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-extrabold text-[#111111]">Tỷ lệ sử dụng bãi xe</p>
            <p className="text-sm font-extrabold tabular-nums" style={{ color: occupancy >= 90 ? '#8A2B1B' : '#0F6E6E' }}>
              {formatValue(occupancy, 1)}% · {formatValue(summary.inside_now)}/{formatValue(summary.capacity)} chỗ
            </p>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-[#EFE8D8]">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${occupancy}%`, backgroundColor: occupancy >= 90 ? '#8A2B1B' : occupancy >= 70 ? '#B7791F' : '#0F6E6E' }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-[#6B6455]">
            <span>Doanh thu hôm nay: <span className="font-extrabold text-[#111111]">{formatValue(summary.revenue_today)}</span></span>
            <span>Bãi xe {occupancy >= 90 ? 'sắp đầy — cảnh báo PARKING_NEARLY_FULL' : occupancy >= 70 ? 'đông' : 'thoáng'}</span>
          </div>
        </CardContent>
      </Card>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="cpu" size={20} />
              Màn hình LCD 20×4 — parking-01
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const PAGE_NAME = ['XIN CHÀO', 'BÃI XE', 'ÁNH SÁNG'];
              const lcd = summary.lcd;
              if (lcd && Array.isArray(lcd.lines) && lcd.lines.length > 0) {
                const pageIdx = Math.max(1, Math.min(3, Number(lcd.page) || 1)) - 1;
                return (
                  <>
                    <Lcd20x4Panel
                      title={`LCD 20×4 · parking-01 · Màn ${pageIdx + 1}/3 · ${PAGE_NAME[pageIdx]}`}
                      lines={lcd.lines}
                      footnote={`Đồng bộ trực tiếp từ firmware parking-01${lcd.updated_at ? ` · cập nhật ${formatDate(lcd.updated_at)}` : ''}. Cường độ ánh sáng LDR: ${
                        lcd.light_pct === null || lcd.light_pct === undefined ? 'N/A' : `${formatValue(lcd.light_pct)}%${lcd.light_level ? ` (${lcd.light_level})` : ''}`
                      }. Màn tự chuyển khi nhấn nút trên thiết bị hoặc khi có xe qua cổng.`}
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#6B6455]">
                      <span>
                        Ánh sáng: <span className="font-extrabold text-[#111111]">{lcd.light_pct === null || lcd.light_pct === undefined ? 'N/A' : `${formatValue(lcd.light_pct)}%`}</span>
                        {lcd.light_level ? ` · ${lcd.light_level}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0F6E6E] opacity-50" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0F6E6E]" />
                        </span>
                        Đồng bộ firmware · màn {pageIdx + 1}/3
                      </span>
                    </div>
                  </>
                );
              }
              const last = logs.items[0];
              const node01 = (summary.nodes ?? []).find((n) => n.node_id === 'parking-01');
              const online = (node01?.status ?? '').toLowerCase() === 'online';
              let lines: string[];
              if (lcdPage === 0) {
                lines = [
                  'SMART CAMPUS AIOT',
                  `GIO: ${clock || '--:--'}`,
                  online ? `NODE: ONLINE ${node01?.ip_address?.split('.').pop() ?? ''}`.slice(0, 20) : 'NODE: OFFLINE',
                  `GW ${node01?.firmware || 'N/A'}`.slice(0, 20),
                ];
              } else if (lcdPage === 1) {
                const evt = last ? (last.event === 'entry' ? 'VAO' : last.event === 'exit' ? 'RA' : String(last.event ?? '')) : '';
                const idLabel = last?.plate_number || last?.rfid_uid || '---';
                lines = [
                  `BAI XE: ${summary.inside_now}/${summary.capacity} CHO`,
                  `TRONG: ${Math.max(0, summary.capacity - summary.inside_now)} CHO`,
                  last ? `${evt} ${idLabel}`.slice(0, 20) : 'CHUA CO LUOT XE',
                  last ? `KQ: ${(last.auth_result ?? 'N/A').toUpperCase()}`.slice(0, 20) : `VAO:${summary.entries_today} RA:${summary.exits_today}`.slice(0, 20),
                ];
              } else {
                lines = ['ANH SANG: N/A (chua co firmware moi)', 'NGUONG: N/A', `VAO HOM NAY: ${summary.entries_today}`.slice(0, 20), `TU CHOI: ${summary.denied_today}`.slice(0, 20)];
              }
              return (
                <>
                  <Lcd20x4Panel
                    title={`LCD 20×4 · parking-01 · Màn ${lcdPage + 1}/3 · ${PAGE_NAME[lcdPage]}`}
                    lines={lines}
                    footnote="Chưa nhận được telemetry LCD từ firmware (cần nạp parking_01 bản mới) — đang hiển thị preview từ API."
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setLcdPage(i)}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                            lcdPage === i ? 'border-[#111111] bg-[#111111] text-[#F2ECDC]' : 'border-[rgba(17,17,17,.14)] bg-white text-[#4A4638]'
                          }`}
                        >
                          Màn {i + 1}
                        </button>
                      ))}
                    </div>
                    <span className="text-[10px] font-semibold text-[#6B6455]">Preview (chưa sync firmware)</span>
                  </div>
                </>
              );
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="flame" size={20} />
              Màn hình TFT ILI9341 — parking-02
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const fire = summary.fire;
              const unknown = !fire || fire.status === 'unknown';
              const alarm = fire?.status === 'alarm';
              const node02 = (summary.nodes ?? []).find((n) => n.node_id === 'parking-02');
              return (
                <TftPanel
                  alarm={alarm}
                  unknown={unknown}
                  heading={alarm ? 'CANH BAO CHAY / KHI!' : unknown ? 'CHUA CO DU LIEU' : 'AN TOAN'}
                  message={fire?.message || 'parking-02 chưa gửi cảnh báo cháy/khí.'}
                  updatedAt={fire?.created_at ? formatDate(fire.created_at) : null}
                  nodeOnline={(node02?.status ?? '').toLowerCase() === 'online'}
                />
              );
            })()}
          </CardContent>
        </Card>
      </div>

      {/* ---------- 2 NODE BÃI XE: parking-01 (giữ xe RFID) + parking-02 (báo cháy/khí) ---------- */}
      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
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
          <CardContent className="space-y-2.5">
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
                  className="group flex flex-col gap-2 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5 transition-colors hover:border-[rgba(17,17,17,.3)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Sticker name={info.id === 'parking-01' ? 'car' : 'flame'} size={26} idle />
                      <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#111111]">
                        {info.id} <span className="font-semibold text-[#6B6455]">· {info.role}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold leading-snug text-[#6B6455]">{info.desc}</p>
                      </div>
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
              <Sticker name="flame" size={20} />
              Cảnh báo cháy &amp; khí — parking-02
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(() => {
              const fire = summary.fire;
              const isAlarm = fire?.status === 'alarm';
              const isSafe = fire?.status === 'safe';
              return (
                <>
                  <div
                    className={`flex items-center gap-2.5 rounded-[12px] border p-4 ${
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

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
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
          <CardContent className="space-y-2.5">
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

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="chart" size={20} />
              Lượt xe VÀO/RA theo giờ (100 bản ghi gần nhất)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const buckets: Record<string, { hour: string; entry: number; exit: number }> = {};
              for (const item of logs.items) {
                const d = new Date(item.recorded_at);
                if (Number.isNaN(d.getTime())) continue;
                const key = d.toLocaleDateString('vi-VN') + ' ' + String(d.getHours()).padStart(2, '0');
                const label = `${String(d.getHours()).padStart(2, '0')}h`;
                buckets[key] = buckets[key] ?? { hour: label, entry: 0, exit: 0 };
                if (item.event === 'entry') buckets[key].entry += 1;
                else if (item.event === 'exit') buckets[key].exit += 1;
              }
              const data = Object.values(buckets).slice(-12);
              if (data.length === 0) {
                return <EmptyState title="Chưa có dữ liệu" description="Chưa có lượt xe để vẽ biểu đồ." />;
              }
              return (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                      <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={32} />
                      <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                      <Bar dataKey="entry" name="VÀO" fill="#1F7A4D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="exit" name="RA" fill="#2563A8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="car" size={20} />
              Dòng sự kiện bãi xe
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EventTimeline
              emptyText="Chưa có lượt xe nào được ghi nhận."
              items={logs.items.slice(0, 8).map((item) => ({
                title: `${item.event === 'entry' ? 'VÀO' : item.event === 'exit' ? 'RA' : item.event} · ${item.plate_number || item.rfid_uid || 'Không rõ xe'}`,
                time: formatDate(item.recorded_at),
                detail: [
                  item.full_name || item.user_code || null,
                  item.auth_result ? `Kết quả: ${item.auth_result}` : null,
                  item.face_recognized ? 'Khuôn mặt: Có' : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
                tone: /den/i.test(item.auth_result ?? '') ? 'red' : item.event === 'entry' ? 'teal' : 'slate',
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-2.5">
        <CardHeader className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sticker name="chart" size={20} />
            Lịch sử xe ra vào
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={logSearch}
              onChange={(e) => {
                setLogSearch(e.target.value);
                setLogPage(1);
              }}
              placeholder="Tìm biển số, họ tên, MSSV, RFID…"
              aria-label="Tìm lịch sử xe"
              className="h-9 w-full min-w-[220px] rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none sm:w-auto"
            />
            <select
              value={logDirection}
              onChange={(e) => {
                setLogDirection(e.target.value);
                setLogPage(1);
              }}
              aria-label="Lọc chiều xe"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value="">Vào &amp; Ra</option>
              <option value="entry">Vào</option>
              <option value="exit">Ra</option>
            </select>
            <select
              value={logResult}
              onChange={(e) => {
                setLogResult(e.target.value);
                setLogPage(1);
              }}
              aria-label="Lọc kết quả"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value="">Mọi kết quả</option>
              <option value="granted">Được phép</option>
              <option value="denied">Từ chối</option>
            </select>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadCsv(
                  'parking-history.csv',
                  ['Thời gian', 'Biển số', 'Họ tên', 'MSSV/Mã NV', 'RFID', 'Chiều', 'Kết quả'],
                  filteredLogs.map((item) => [item.recorded_at, item.plate_number, item.full_name, item.user_code, item.rfid_uid, item.event, item.auth_result])
                )
              }
            >
              <Sticker name="chart" size={14} />
              Xuất CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filteredLogs.length === 0 ? (
            <EmptyState title="Chưa có lịch sử" description="Các lượt ra vào khớp bộ lọc sẽ xuất hiện tại đây." />
          ) : (
            <>
              <div className="table-shell">
                <table className="data-table w-full min-w-[980px] text-left">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Biển số</th>
                      <th>Họ tên</th>
                      <th>MSSV/Mã NV</th>
                      <th>RFID</th>
                      <th>Chiều</th>
                      <th>Khuôn mặt</th>
                      <th>Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageLogs.map((item, index) => (
                      <tr key={item.id ?? index}>
                        <td className="whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                        <td className="font-medium">{item.plate_number || 'N/A'}</td>
                        <td>{item.full_name || 'N/A'}</td>
                        <td>{item.user_code || 'N/A'}</td>
                        <td className="font-mono text-[12px]">{item.rfid_uid || 'N/A'}</td>
                        <td>
                          <Badge tone={item.event === 'entry' ? 'sky' : 'slate'}>
                            {item.event === 'entry' ? 'VÀO' : item.event === 'exit' ? 'RA' : item.event || 'N/A'}
                          </Badge>
                        </td>
                        <td>{item.face_recognized === true || item.face_recognized === 'true' ? 'Có' : 'Không'}</td>
                        <td><Badge tone={authTone(item.auth_result)}>{item.auth_result || 'N/A'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#6B6455]">
                <span>
                  Hiển thị {formatValue(pageLogs.length)} / {formatValue(filteredLogs.length)} bản ghi (tối đa 100 bản ghi gần nhất)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setLogPage((p) => Math.max(1, p - 1))}>
                    Trước
                  </Button>
                  <span className="tabular-nums">Trang {currentPage}/{totalPages}</span>
                  <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => setLogPage((p) => Math.min(totalPages, p + 1))}>
                    Sau
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="mt-2.5">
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
