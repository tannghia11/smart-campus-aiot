'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/Feedback';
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
import { DonutChart } from '@/components/viz/Panels';
import type {
  AlertsResponse,
  GardenHistoryResponse,
  ParkingLogsResponse,
  PoolLogsResponse,
} from '@/types/campus';

interface AnalyticsData {
  parking: ParkingLogsResponse;
  pool: PoolLogsResponse;
  garden: GardenHistoryResponse;
  alerts: AlertsResponse;
}

function bucketByHour(dates: string[], hours: number): { label: string; count: number }[] {
  const now = Date.now();
  const start = now - hours * 3600_000;
  const buckets = new Map<number, number>();
  for (const value of dates) {
    const t = new Date(value).getTime();
    if (Number.isNaN(t) || t < start) continue;
    const h = Math.floor((t - start) / 3600_000);
    buckets.set(h, (buckets.get(h) ?? 0) + 1);
  }
  const out: { label: string; count: number }[] = [];
  for (let i = 0; i < hours; i += 1) {
    const d = new Date(start + i * 3600_000);
    const label = `${String(d.getHours()).padStart(2, '0')}h`;
    out.push({ label, count: buckets.get(i) ?? 0 });
  }
  return out;
}

export function AnalyticsClient() {
  const [hours, setHours] = useState(24);

  const query = useCampusQuery<AnalyticsData>(['analytics', hours], async () => {
    const [parking, pool, garden, alerts] = await Promise.all([
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 200 }),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 200 }),
      api.get<GardenHistoryResponse>('/api/garden/history', { hours }),
      api.get<AlertsResponse>('/api/alerts', { limit: 200 }),
    ]);
    return { parking, pool, garden, alerts };
  });

  const parkingSeries = useMemo(
    () => bucketByHour((query.data?.parking.items ?? []).map((p) => p.event_time ?? p.recorded_at ?? ''), Math.min(hours, 24)),
    [query.data, hours]
  );
  const poolSeries = useMemo(
    () => bucketByHour((query.data?.pool.entries ?? []).map((p) => p.recorded_at), Math.min(hours, 24)),
    [query.data, hours]
  );
  const alertSeries = useMemo(
    () => bucketByHour((query.data?.alerts.items ?? []).map((a) => a.created_at), Math.min(hours, 24)),
    [query.data, hours]
  );

  if (query.isPending) return <ModuleLoading title="Thống kê & Báo cáo" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { parking, pool, garden, alerts } = query.data;
  const gardenItems = garden.items;
  const soilValues = gardenItems.map((g) => g.soil_moisture).filter((v): v is number => v !== null && v !== undefined);
  const soilAvg = soilValues.length ? soilValues.reduce((a, b) => a + b, 0) / soilValues.length : null;
  const grantedPool = pool.entries.filter((e) => e.access_result === 'granted').length;

  const exportParking = () => {
    downloadCsv(
      `parking-${hours}h.csv`,
      ['Thời gian', 'Biển số', 'RFID', 'Chiều', 'Kết quả'],
      parking.items.map((p) => [p.event_time ?? p.recorded_at, p.plate_number, p.rfid_uid, p.event, p.auth_result])
    );
  };
  const exportPool = () => {
    downloadCsv(
      `pool-${hours}h.csv`,
      ['Thời gian', 'Họ tên', 'Chiều cao (cm)', 'Loại hồ', 'Kết quả'],
      pool.entries.map((e) => [e.recorded_at, e.full_name, e.height_cm, e.pool_type, e.access_result])
    );
  };
  const exportAlerts = () => {
    downloadCsv(
      `alerts-${hours}h.csv`,
      ['Thời gian', 'Mức độ', 'Mã', 'Phân hệ', 'Node', 'Nội dung'],
      alerts.items.map((a) => [a.created_at, a.level, a.code, a.subsystem, a.node_id, a.message])
    );
  };

  return (
    <>
      <PageHeader
        title="Thống kê & Báo cáo"
        description="Tổng hợp từ dữ liệu lịch sử hiện có của Parking, Pool, Garden và Cảnh báo. Không tính toán các chỉ số chưa có nguồn dữ liệu."
        action={
          <>
            <ReadOnlyBadge />
            <select
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              aria-label="Khoảng thời gian"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value={6}>6 giờ</option>
              <option value={24}>24 giờ</option>
              <option value={72}>72 giờ</option>
            </select>
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Làm mới
            </Button>
          </>
        }
      />

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Lượt xe ghi nhận</p>
          <p className="metric-value mt-1.5">{formatValue(parking.items.length)}</p>
          <p className="mt-1 text-[11px] text-[#6B6455]">Tối đa 200 bản ghi gần nhất</p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Lượt vào hồ</p>
          <p className="metric-value mt-1.5">{formatValue(pool.entries.length)}</p>
          <p className="mt-1 text-[11px] text-[#6B6455]">Được phép: {formatValue(grantedPool)}</p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Độ ẩm đất TB (Garden)</p>
          <p className="metric-value mt-1.5">{soilAvg === null ? 'N/A' : `${formatValue(soilAvg, 1)}%`}</p>
          <p className="mt-1 text-[11px] text-[#6B6455]">{gardenItems.length} mẫu trong {hours} giờ</p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Cảnh báo ghi nhận</p>
          <p className="metric-value mt-1.5">{formatValue(alerts.items.length)}</p>
          <p className="mt-1 text-[11px] text-[#6B6455]">
            Critical {formatValue(alerts.counts.critical)} · Warning {formatValue(alerts.counts.warning)}
          </p>
        </div>
      </div>

      <Card className="mb-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[13px]">
            <BarChart3 className="h-4 w-4 text-[#0F6E6E]" />
            Kết quả vào hồ bơi ({pool.entries.length} lượt gần nhất)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pool.entries.length === 0 ? (
            <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu lượt vào hồ.</p>
          ) : (
            <DonutChart
              centerLabel="lượt"
              data={[
                { label: 'Được phép', value: pool.entries.filter((e) => e.access_result === 'granted').length, color: '#1F7A4D' },
                { label: 'Từ chối (chiều cao)', value: pool.entries.filter((e) => e.access_result === 'denied_height').length, color: '#B7791F' },
                { label: 'Từ chối khác', value: pool.entries.filter((e) => !['granted', 'denied_height'].includes(e.access_result)).length, color: '#8A2B1B' },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#0F6E6E]" />
              Lượt xe theo giờ
            </CardTitle>
            <Button size="sm" variant="outline" onClick={exportParking}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </CardHeader>
          <CardContent>
            {parking.items.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu" description="Chưa có lượt xe trong khoảng thời gian đã chọn." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={parkingSeries} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={36} />
                    <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="count" name="Lượt xe" fill="#0F6E6E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#2563A8]" />
              Lượt vào hồ theo giờ
            </CardTitle>
            <Button size="sm" variant="outline" onClick={exportPool}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </CardHeader>
          <CardContent>
            {pool.entries.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu" description="Chưa có lượt vào hồ trong khoảng thời gian đã chọn." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={poolSeries} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={36} />
                    <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="count" name="Lượt vào hồ" fill="#2563A8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#8A2B1B]" />
              Cảnh báo theo giờ
            </CardTitle>
            <Button size="sm" variant="outline" onClick={exportAlerts}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </CardHeader>
          <CardContent>
            {alerts.items.length === 0 ? (
              <EmptyState title="Chưa có cảnh báo" description="Không có cảnh báo trong khoảng thời gian đã chọn." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={alertSeries} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={36} />
                    <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                    <Bar dataKey="count" name="Cảnh báo" fill="#8A2B1B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tình trạng thiết bị &amp; dữ liệu</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between border-b border-[rgba(17,17,17,.08)] pb-2">
              <span className="text-[#6B6455]">Mẫu telemetry Garden ({hours} giờ)</span>
              <span className="font-semibold">{formatValue(gardenItems.length)}</span>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(17,17,17,.08)] pb-2">
              <span className="text-[#6B6455]">Bản ghi vòi sen (gần nhất)</span>
              <span className="font-semibold">{formatValue(pool.showers.length)}</span>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(17,17,17,.08)] pb-2">
              <span className="text-[#6B6455]">Cảnh báo chưa xác nhận</span>
              <span className="font-semibold">{formatValue(alerts.counts.unacknowledged)}</span>
            </div>
            <p className="pt-1 text-[11px] text-[#6B6455]">
              Thống kê tính trực tiếp từ dữ liệu API hiện có (giới hạn 200 bản ghi gần nhất). Không có doanh thu hay
              chỉ số suy diễn ngoài dữ liệu thật.
            </p>
            {gardenItems[0] && (
              <p className="text-[11px] text-[#6B6455]">Mẫu Garden mới nhất: {formatDate(gardenItems[0].recorded_at)}</p>
            )}
            <Badge tone="slate">Chỉ đọc</Badge>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
