'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, Eye, Leaf, Monitor, Thermometer, Waves } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatTime,
  formatTimeHM,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import type { GardenHistoryResponse, GardenSummary } from '@/types/campus';

interface GardenData {
  summary: GardenSummary;
  history: GardenHistoryResponse;
}

export function GardenClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState<string>('');

  const query = useCampusQuery<GardenData>(['garden'], async () => {
    const [summary, history] = await Promise.all([
      api.get<GardenSummary>('/api/garden/summary'),
      api.get<GardenHistoryResponse>('/api/garden/history', { hours: 24 }),
    ]);
    return { summary, history };
  });

  const handleControl = async (payload: Record<string, unknown>, label: string) => {
    const zone = query.data?.summary.zones[0];
    if (!zone) return;
    const prev = queryClient.getQueryData<GardenData>(['campus', 'garden']);
    queryClient.setQueryData<GardenData>(['campus', 'garden'], (old) => {
      if (!old) return old;
      return {
        ...old,
        summary: {
          ...old.summary,
          zones: old.summary.zones.map((z, i) => i !== 0 ? z : {
            ...z,
            mode: typeof payload.auto_mode === 'boolean' ? (payload.auto_mode ? 'auto' : 'manual') : z.mode,
            pump_state: typeof payload.pump === 'string' ? (payload.pump === 'toggle' ? (z.pump_state === 'on' ? 'off' : 'on') : payload.pump) : z.pump_state,
            soil_threshold: typeof payload.soil_threshold === 'number' ? payload.soil_threshold : z.soil_threshold,
          }),
        },
      };
    });
    setBusy(label);
    setSuccess(null);
    setError(null);
    try {
      await api.post('/api/garden/control', { node_id: zone.node_id, ...payload });
      setSuccess(`Lệnh ${label} đã được gửi tới ${zone.node_id}.`);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'garden'] });
    } catch (cause) {
      queryClient.setQueryData(['campus', 'garden'], prev);
      setError(toErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  if (query.isPending) return <ModuleLoading title="Smart Garden" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { summary, history } = query.data;
  const zone = summary.zones[0];
  const latest = zone?.latest ?? null;
  const effectiveThreshold = threshold || String(zone?.soil_threshold ?? summary.thresholds.soil_min ?? 30);
  const isAuto = zone?.mode?.toLowerCase() === 'auto';
  const isPumpOn = zone?.pump_state?.toLowerCase() === 'on';
  const fanState = (latest?.fan_state ?? '').toLowerCase();
  const isFanOn = fanState === 'on';
  const fanReason = (latest?.fan_reason ?? '').toLowerCase() === 'manual' ? 'Thủ công' : 'Tự động';
  const irDetected = latest?.ir_detected ?? null;
  const lcdLine1 = latest?.lcd_line1 ?? '';
  const lcdLine2 = latest?.lcd_line2 ?? '';
  const lcdPage = latest?.lcd_page ?? null;
  const lcdPages = ['CẢM BIẾN', 'IR + KẾT NỐI', 'ÁNH SÁNG + CHẾ ĐỘ', 'MẠNG'];
  const lcdPageName = lcdPage && lcdPage >= 1 && lcdPage <= lcdPages.length ? lcdPages[lcdPage - 1] : null;
  const hasLcdData = Boolean(lcdLine1 || lcdLine2);
  const chartData = history.items.map((item) => ({
    time: formatTimeHM(item.recorded_at),
    soil: item.soil_moisture,
    temperature: item.temperature,
  }));

  const sensors = [
    { label: 'Độ ẩm đất', value: latest?.soil_moisture, unit: '%', icon: Droplets, accent: '#111111' },
    { label: 'Nhiệt độ', value: latest?.temperature, unit: '°C', icon: Thermometer, accent: '#8A2B1B' },
    { label: 'Độ ẩm không khí', value: latest?.humidity, unit: '%', icon: Waves, accent: '#4A4638' },
    { label: 'Mực nước bồn', value: latest?.water_level, unit: '%', icon: Leaf, accent: '#111111' },
  ];

  return (
    <>
      <PageHeader
        title="Smart Garden"
        description="Giám sát 4 cảm biến môi trường (đất, nhiệt độ, độ ẩm KK, mực nước), biểu đồ 24h và điều khiển máy bơm tưới."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {sensors.map((sensor) => {
          const Icon = sensor.icon;
          return (
            <Card key={sensor.label} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="metric-label pt-1">{sensor.label}</span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0]">
                  <Icon className="h-4 w-4" style={{ color: sensor.accent }} />
                </span>
              </div>
              <p className="metric-value mt-2.5 text-[26px]">
                {formatValue(sensor.value, sensor.value !== null && sensor.value !== undefined && sensor.value < 100 ? 1 : 0)}
                <span className="ml-1 text-sm font-bold text-[#6B6455]">{sensor.unit}</span>
              </p>
              {sensor.value === null || sensor.value === undefined ? (
                <p className="mt-1 text-[11px] font-semibold text-[#6B6455]">Chưa có dữ liệu từ node</p>
              ) : null}
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <Monitor className="h-4 w-4 text-[#111111]" />
              Màn hình LCD 16x2 trên thiết bị
              {lcdPageName ? (
                <Badge tone="slate">Trang {lcdPage}/4 · {lcdPageName}</Badge>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {hasLcdData ? (
              <>
                <div className="rounded-[12px] border border-[#111111] bg-[#111111] px-4 py-4 font-mono text-[15px] leading-6 tracking-[0.12em] text-[#F2ECDC]">
                  <div className="whitespace-pre">{lcdLine1 || ' '.repeat(16)}</div>
                  <div className="whitespace-pre">{lcdLine2 || ' '.repeat(16)}</div>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Bản sao nội dung LCD đang hiển thị trên node (đổi trang bằng nút nhấn GPIO39; vẫy tay trước IR thì LCD
                  tự nhảy sang trang IR 4 giây).
                  {latest?.recorded_at ? ` Cập nhật lúc ${formatTime(latest.recorded_at)}.` : ''}
                </p>
              </>
            ) : (
              <EmptyState
                title="Chưa có dữ liệu LCD"
                description="Node sẽ gửi 2 dòng LCD kèm telemetry (10s/lần) khi tìm thấy module LCD I2C ở địa chỉ 0x27/0x3F."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#8A2B1B]" />
              Cảm biến hồng ngoại (LM393)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">Phát hiện người / vật cản</span>
              <Badge tone={irDetected === null ? 'slate' : irDetected ? 'amber' : 'green'} dot>
                {irDetected === null ? 'Chưa có dữ liệu' : irDetected ? 'Có người' : 'Không có'}
              </Badge>
            </div>
            <p className={`mt-3 text-[26px] font-extrabold tracking-tight ${irDetected === null ? 'text-[#6B6455]' : irDetected ? 'text-[#8A2B1B]' : 'text-[#111111]'}`}>
              {irDetected === null ? '--' : irDetected ? 'CÓ NGƯỜI' : 'KHÔNG CÓ'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Vẫy tay cách module 2–10 cm: LED module bật, LCD nhảy trang IR, buzzer bíp ngắn và telemetry gửi{' '}
              <code className="mx-1 rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] text-[#111111]">ir_detected = true</code>.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Lịch sử cảm biến 24 giờ</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu cảm biến" description="Biểu đồ sẽ cập nhật khi garden-01 gửi dữ liệu." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="#D8D0BC" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={32} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                  <Line type="monotone" dataKey="soil" name="Độ ẩm đất (%)" stroke="#111111" dot={false} />
                  <Line type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#8A2B1B" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-[#111111]" />
            Điều khiển máy bơm {zone ? `• ${zone.zone_name}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!zone ? (
            <EmptyState title="Chưa có khu vườn" description="Chưa tìm thấy node garden-01 trong hệ thống." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isAuto ? 'indigo' : 'amber'} dot>{isAuto ? 'Chế độ Auto' : 'Chế độ Manual'}</Badge>
                <Badge tone={isPumpOn ? 'green' : 'slate'} dot>Máy bơm: {isPumpOn ? 'BẬT' : 'TẮT'}</Badge>
                <Badge tone={isFanOn ? 'green' : 'slate'} dot>Quạt: {latest?.fan_state ? `${isFanOn ? 'BẬT' : 'TẮT'} (${fanReason})` : 'chưa có dữ liệu'}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleControl({ auto_mode: true }, 'bật Auto')}>
                  Auto
                </Button>
                <Button size="sm" variant={!isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleControl({ auto_mode: false }, 'chuyển Manual')}>
                  Manual
                </Button>
                <Button size="sm" variant="outline" disabled={!canControl || busy !== null || (isAuto && !isPumpOn)} onClick={() => void handleControl({ pump: isPumpOn ? 'off' : 'on', pump_duration: 30 }, isPumpOn ? 'tắt máy bơm' : 'bật máy bơm')}>
                  {isPumpOn ? 'Tắt máy bơm' : 'Bật máy bơm'}
                </Button>
                <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl({ fan: isFanOn ? 'off' : 'on', fan_duration: 60 }, isFanOn ? 'tắt quạt' : 'bật quạt')}>
                  {isFanOn ? 'Tắt quạt' : 'Bật quạt'}
                </Button>
              </div>
              <div className="max-w-sm space-y-1.5">
                <Label htmlFor="soil-threshold">Ngưỡng độ ẩm đất (%)</Label>
                <div className="flex gap-2">
                  <Input id="soil-threshold" type="number" min={0} max={100} value={effectiveThreshold} onChange={(event) => setThreshold(event.target.value)} disabled={!canControl} />
                  <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl({ soil_threshold: Number(effectiveThreshold) }, 'cập nhật ngưỡng độ ẩm')}>
                    Lưu
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
