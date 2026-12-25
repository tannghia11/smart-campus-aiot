'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, Eye, Leaf, Monitor, Thermometer, Waves } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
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
import { Sticker } from '@/components/shared/Sticker';
import { RadialGauge, SemiCircularGauge, ThermometerGauge } from '@/components/viz/Gauge';
import { VerticalWaterTank } from '@/components/viz/Tank';
import { AutomationFlow, BinarySensor, FanIndicator, LedIndicator, PumpIndicator } from '@/components/viz/Panels';
import { LcdPanel } from '@/components/viz/Displays';
import type { CampusSettings, GardenHistoryResponse, GardenSummary } from '@/types/campus';

interface GardenData {
  summary: GardenSummary;
  history: GardenHistoryResponse;
  settings: CampusSettings;
}

export function GardenClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState<string>('');

  const query = useCampusQuery<GardenData>(['garden'], async () => {
    const [summary, history, settings] = await Promise.all([
      api.get<GardenSummary>('/api/garden/summary'),
      api.get<GardenHistoryResponse>('/api/garden/history', { hours: 24 }),
      api.get<CampusSettings>('/api/settings'),
    ]);
    return { summary, history, settings };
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

  const { summary, history, settings } = query.data;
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
    { label: 'Độ ẩm đất', value: latest?.soil_moisture, unit: '%', sticker: 'drop' as const, accent: '#111111' },
    { label: 'Nhiệt độ', value: latest?.temperature, unit: '°C', sticker: 'sun' as const, accent: '#8A2B1B' },
    { label: 'Độ ẩm không khí', value: latest?.humidity, unit: '%', sticker: 'leaf' as const, accent: '#4A4638' },
    { label: 'Mực nước bồn', value: latest?.water_level, unit: '%', sticker: 'pump' as const, accent: '#111111' },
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

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="drop" size={22} />
              Độ ẩm đất
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <SemiCircularGauge
              value={latest?.soil_moisture ?? null}
              min={0}
              max={100}
              unit="%"
              label={`Ngưỡng tưới ${settings.garden_soil_min}%`}
              decimals={1}
              thresholds={[
                { at: settings.garden_soil_min, color: '#B7791F' },
                { at: settings.garden_soil_max, color: '#1F7A4D' },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="sun" size={22} />
              Nhiệt độ
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
            <ThermometerGauge value={latest?.temperature ?? null} min={0} max={50} unit="°C" label="Nhiệt độ không khí" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="leaf" size={22} />
              Độ ẩm không khí
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <RadialGauge
              value={latest?.humidity === null || latest?.humidity === undefined ? 0 : latest.humidity}
              min={0}
              max={100}
              size={132}
              label={latest?.humidity === null || latest?.humidity === undefined ? 'N/A' : undefined}
              showValue={latest?.humidity !== null && latest?.humidity !== undefined}
            />
            <p className="mt-2 text-[11px] font-semibold text-[#6B6455]">
              {latest?.humidity === null || latest?.humidity === undefined
                ? 'N/A — chưa có dữ liệu từ node'
                : `${formatValue(latest.humidity, 1)}%`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="pump" size={22} />
              Mực nước bồn
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <VerticalWaterTank
              level={latest?.water_level ?? null}
              valueText={latest?.water_level === null || latest?.water_level === undefined ? undefined : `${formatValue(latest.water_level, 1)}%`}
              label="Bồn nước tưới"
              lowMark={settings.garden_water_low}
              highMark={settings.garden_water_high}
              height={168}
            />
          </CardContent>
        </Card>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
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
                <LcdPanel
                  line1={lcdLine1}
                  line2={lcdLine2}
                  title={`LCD 16x2 · Trang ${lcdPage ?? 1}/4${lcdPageName ? ` (${lcdPageName})` : ''}`}
                  footnote={`Bản sao nội dung LCD đang hiển thị trên node (đổi trang bằng nút nhấn GPIO39; vẫy tay trước IR thì LCD tự nhảy sang trang IR 4 giây).${
                    latest?.recorded_at ? ` Cập nhật lúc ${formatTime(latest.recorded_at)}.` : ''
                  }`}
                />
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
            <p className={`mt-2.5 text-[26px] font-extrabold tracking-tight ${irDetected === null ? 'text-[#6B6455]' : irDetected ? 'text-[#8A2B1B]' : 'text-[#111111]'}`}>
              {irDetected === null ? '--' : irDetected ? 'CÓ NGƯỜI' : 'KHÔNG CÓ'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Vẫy tay cách module 2–10 cm: LED module bật, LCD nhảy trang IR, buzzer bíp ngắn và telemetry gửi{' '}
              <code className="mx-1 rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] text-[#111111]">ir_detected = true</code>.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
        <PumpIndicator on={isPumpOn} hint={`Chế độ ${zone?.mode ?? 'N/A'} · ngưỡng ${effectiveThreshold}%`} />
        <FanIndicator on={isFanOn} hint={latest?.fan_state ? `Chế độ quạt: ${fanReason}` : 'Chưa có dữ liệu quạt'} />
        <div className="flex flex-col justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2.5">
          <BinarySensor
            label="Cảm biến hồng ngoại LM393"
            detected={Boolean(irDetected)}
            unknown={irDetected === null}
            activeLabel="Có người"
            idleLabel="Không có"
            hint="Vẫy tay 2–10 cm: LCD nhảy trang IR, buzzer bíp"
          />
        </div>
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2.5">
          <LedIndicator label="LED báo quạt" color="green" on={isFanOn} unknown={!latest?.fan_state} />
        </div>
      </div>

      <Card className="mt-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="robot" size={22} />
            Decision Engine — điều kiện tưới tự động
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-2.5 rounded-[12px] border border-[rgba(17,17,17,.10)] bg-white p-3">
            <p className="mb-2 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#6B6455]">
              Automation Flow (logic hiện có)
            </p>
            <AutomationFlow
              steps={[
                { label: 'Soil Moisture', detail: latest?.soil_moisture != null ? `${formatValue(latest.soil_moisture, 1)}%` : 'N/A', state: 'done' },
                { label: 'Evaluate Threshold', detail: `< ${settings.garden_soil_min}%`, state: 'active' },
                { label: 'Check Water Level', detail: latest?.water_level != null ? `${formatValue(latest.water_level, 1)}%` : 'N/A', state: (latest?.water_level ?? 100) <= settings.garden_water_low ? 'error' : 'done' },
                { label: 'Cooldown', detail: `${settings.garden_pump_cooldown}s`, state: 'idle' },
                { label: 'Pump Action', detail: isPumpOn ? 'ON' : 'OFF', state: isPumpOn ? 'active' : 'idle' },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {[
              {
                title: 'Đất khô → bật bơm',
                active:
                  isAuto &&
                  latest?.soil_moisture !== null &&
                  latest?.soil_moisture !== undefined &&
                  latest.soil_moisture < settings.garden_soil_min &&
                  (latest?.water_level ?? 100) > settings.garden_water_low,
                cond: `Độ ẩm đất < ${settings.garden_soil_min}% và mực nước > ${settings.garden_water_low}%`,
                now: `Hiện tại: đất ${latest?.soil_moisture ?? '—'}% · nước ${latest?.water_level ?? '—'}%`,
                sticker: 'drop' as const,
              },
              {
                title: 'Đất đủ ẩm → tắt bơm',
                active:
                  isAuto &&
                  latest?.soil_moisture !== null &&
                  latest?.soil_moisture !== undefined &&
                  latest.soil_moisture >= settings.garden_soil_max,
                cond: `Độ ẩm đất ≥ ${settings.garden_soil_max}%`,
                now: `Hiện tại: ${latest?.soil_moisture ?? '—'}%`,
                sticker: 'leaf' as const,
              },
              {
                title: 'Hết nước → dừng bơm',
                active:
                  latest?.water_level !== null &&
                  latest?.water_level !== undefined &&
                  latest.water_level <= settings.garden_water_low,
                cond: `Mực nước ≤ ${settings.garden_water_low}%`,
                now: `Hiện tại: ${latest?.water_level ?? '—'}%`,
                sticker: 'shield' as const,
              },
            ].map((rule) => (
              <div
                key={rule.title}
                className={`rounded-[12px] border p-3.5 transition-colors ${
                  rule.active ? 'border-[#0F6E6E] bg-[#E4F1EF]' : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[13px] font-extrabold text-[#111111]">
                    <Sticker name={rule.sticker} size={20} />
                    {rule.title}
                  </p>
                  <Badge tone={rule.active ? 'green' : 'slate'} dot>
                    {rule.active ? 'Đang đúng' : 'Chưa đúng'}
                  </Badge>
                </div>
                <p className="mt-2 text-[12px] font-semibold text-[#111111]">IF: {rule.cond}</p>
                <p className="mt-1 text-[11px] text-[#6B6455]">{rule.now}</p>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-[#6B6455]">
            Thời lượng bơm tối đa {settings.garden_pump_max_seconds}s · cooldown {settings.garden_pump_cooldown}s.
            Hiển thị điều kiện theo ngưỡng backend; quyết định thực tế do backend + firmware thực thi.
          </p>
        </CardContent>
      </Card>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-3">
      <Card className="h-full xl:col-span-2">
        <CardHeader>
          <CardTitle>Lịch sử cảm biến 24 giờ</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu cảm biến" description="Biểu đồ sẽ cập nhật khi garden-01 gửi dữ liệu." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                  <defs>
                    <linearGradient id="gSoil" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0F6E6E" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#0F6E6E" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gTemp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8A2B1B" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#8A2B1B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#D8D0BC" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={32} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
                  <Area type="monotone" dataKey="soil" name="Độ ẩm đất (%)" stroke="#0F6E6E" strokeWidth={1.8} fill="url(#gSoil)" dot={false} />
                  <Area type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#8A2B1B" strokeWidth={1.8} fill="url(#gTemp)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="h-full xl:col-span-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[12.5px]">
            <Droplets className="h-4 w-4 text-[#111111]" />
            Điều khiển máy bơm {zone ? `• ${zone.zone_name}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!zone ? (
            <EmptyState title="Chưa có khu vườn" description="Chưa tìm thấy node garden-01 trong hệ thống." />
          ) : (
            <div className="space-y-2.5">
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
                  <Sticker name="gear" size={16} />
                  Manual
                </Button>
                <Button size="sm" variant="outline" disabled={!canControl || busy !== null || (isAuto && !isPumpOn)} onClick={() => void handleControl({ pump: isPumpOn ? 'off' : 'on', pump_duration: 30 }, isPumpOn ? 'tắt máy bơm' : 'bật máy bơm')}>
                  <Sticker name="pump" size={16} />
                  {isPumpOn ? 'Tắt máy bơm' : 'Bật máy bơm'}
                </Button>
                <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleControl({ fan: isFanOn ? 'off' : 'on', fan_duration: 60 }, isFanOn ? 'tắt quạt' : 'bật quạt')}>
                  <Sticker name="fan" size={16} />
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
      </div>
    </>
  );
}
