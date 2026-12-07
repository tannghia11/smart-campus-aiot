'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, Leaf, Lightbulb, Thermometer, Waves } from 'lucide-react';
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
  const chartData = history.items.map((item) => ({
    time: formatDate(item.recorded_at).slice(-8),
    soil: item.soil_moisture,
    temperature: item.temperature,
  }));

  const sensors = [
    { label: 'Độ ẩm đất', value: latest?.soil_moisture, unit: '%', icon: Droplets, accent: '#6366F1' },
    { label: 'Nhiệt độ', value: latest?.temperature, unit: '°C', icon: Thermometer, accent: '#F59E0B' },
    { label: 'Độ ẩm không khí', value: latest?.humidity, unit: '%', icon: Waves, accent: '#0EA5E9' },
    { label: 'Ánh sáng', value: latest?.light_intensity, unit: 'lux', icon: Lightbulb, accent: '#A855F7' },
    { label: 'Mực nước bồn', value: latest?.water_level, unit: '%', icon: Leaf, accent: '#22C55E' },
  ];

  return (
    <>
      <PageHeader
        title="Smart Garden"
        description="Giám sát 5 cảm biến môi trường, biểu đồ 24h và điều khiển máy bơm tưới."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {sensors.map((sensor) => {
          const Icon = sensor.icon;
          return (
            <Card key={sensor.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{sensor.label}</span>
                  <Icon className="h-4 w-4" style={{ color: sensor.accent }} />
                </div>
                <p className="mt-3 text-2xl font-bold">
                  {formatValue(sensor.value, sensor.value !== null && sensor.value !== undefined && sensor.value < 100 ? 1 : 0)}
                  <span className="ml-1 text-sm font-normal text-slate-500">{sensor.unit}</span>
                </p>
              </CardContent>
            </Card>
          );
        })}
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
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={32} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#161E2E', border: '1px solid #1E293B', borderRadius: 8 }} />
                  <Legend />
                  <Line type="monotone" dataKey="soil" name="Độ ẩm đất (%)" stroke="#6366F1" dot={false} />
                  <Line type="monotone" dataKey="temperature" name="Nhiệt độ (°C)" stroke="#F59E0B" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-[#6366F1]" />
            Điều khiển máy bơm {zone ? `• ${zone.zone_name}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!zone ? (
            <EmptyState title="Chưa có khu vườn" description="Chưa tìm thấy node garden-01 trong hệ thống." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isAuto ? 'indigo' : 'amber'}>{isAuto ? 'Chế độ Auto' : 'Chế độ Manual'}</Badge>
                <Badge tone={isPumpOn ? 'green' : 'slate'}>Máy bơm: {zone.pump_state}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleControl({ auto_mode: true }, 'bật Auto')}>
                  Auto
                </Button>
                <Button size="sm" variant={!isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleControl({ auto_mode: false }, 'chuyển Manual')}>
                  Manual
                </Button>
                <Button size="sm" variant="outline" disabled={!canControl || busy !== null || isAuto} onClick={() => void handleControl({ pump: isPumpOn ? 'off' : 'on', pump_duration: 30 }, isPumpOn ? 'tắt máy bơm' : 'bật máy bơm')}>
                  {isPumpOn ? 'Tắt máy bơm' : 'Bật máy bơm'}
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
