'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, CarFront, Flame, GraduationCap, Leaf, Ruler, UserCheck, Waves } from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LinearGauge } from '@/components/viz/Gauge';
import { EmptyState } from '@/components/shared/Feedback';
import {
  formatDate,
  formatTimeHM,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { subscribeCampusEvent } from '@/hooks/useCampusWebSocket';
import { api, toErrorMessage } from '@/lib/api';
import type {
  ClassroomListResponse,
  ClassroomState,
  GardenHistoryResponse,
  ParkingLogsResponse,
  ParkingSummary,
  PoolLogsResponse,
} from '@/types/campus';

const SAMPLE_MAX = 240;
const SAMPLE_MIN_GAP_MS = 700;

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

function clockLabel(ts: number): string {
  return new Date(ts).toLocaleTimeString('vi-VN', { hour12: false });
}

function pushSample<T extends { ts: number }>(prev: T[], next: T): T[] {
  const last = prev[prev.length - 1];
  if (last && next.ts - last.ts < SAMPLE_MIN_GAP_MS) return prev;
  return [...prev, next].slice(-SAMPLE_MAX);
}

interface ClsSample {
  t: string;
  ts: number;
  temp: number | null;
  hum: number | null;
  air: number | null;
}

interface P02Sample {
  t: string;
  ts: number;
  temp: number | null;
  hum: number | null;
  gas: number | null;
}

interface LineSeriesDef {
  key: string;
  name: string;
  color: string;
  yAxisId?: string;
}

interface YAxisDef {
  id: string;
  orientation?: 'left' | 'right';
  domain?: [number, number];
  width?: number;
}

function TelemetryLineChart<T extends object>({
  data,
  xKey,
  series,
  yAxes,
  height = 210,
}: {
  data: T[];
  xKey: string;
  series: LineSeriesDef[];
  yAxes?: YAxisDef[];
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <EmptyState
        title="Chưa có dữ liệu"
        description="Chưa có bản ghi telemetry để vẽ biểu đồ đường."
      />
    );
  }
  const axes: YAxisDef[] = yAxes ?? [{ id: 'left', width: 40 }];
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -14 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
          <XAxis dataKey={xKey} tick={{ fontSize: 10 }} minTickGap={28} />
          {axes.map((axis) => (
            <YAxis
              key={axis.id}
              yAxisId={axis.id}
              orientation={axis.orientation ?? 'left'}
              domain={axis.domain}
              width={axis.width ?? 40}
              tick={{ fontSize: 10 }}
            />
          ))}
          <Tooltip
            contentStyle={{
              background: '#FFFFFF',
              border: '1px solid rgba(17,17,17,.18)',
              borderRadius: 10,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
          {series.map((s) => (
            <Line
              key={s.key}
              yAxisId={s.yAxisId ?? axes[0].id}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              dot={data.length <= 2 ? { r: 2.5, fill: s.color } : false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function ModuleCard({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-[13px]">
          {icon}
          {title}
        </CardTitle>
        <p className="text-[11px] font-semibold text-[#6B6455]">{subtitle}</p>
      </CardHeader>
      <CardContent className="space-y-2.5">{children}</CardContent>
    </Card>
  );
}

function SensorVisual({
  label,
  value,
  active,
  tone,
  icon,
}: {
  label: string;
  value: string;
  active: boolean;
  tone: 'amber' | 'red' | 'teal';
  icon: React.ReactNode;
}) {
  const color = active
    ? tone === 'red'
      ? '#8A2B1B'
      : tone === 'amber'
        ? '#B7791F'
        : '#0F6E6E'
    : '#8A8371';
  const bg = active ? `${color}14` : '#FBF8F0';
  return (
    <div
      className="flex items-center gap-2.5 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white px-3 py-2.5"
      aria-label={label}
      title={label}
    >
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border"
        style={{ color, borderColor: `${color}55`, backgroundColor: bg }}
      >
        {icon}
      </span>
      <p className="min-w-0 flex-1 truncate text-[14px] font-extrabold leading-tight" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

interface OverviewData {
  garden: GardenHistoryResponse;
  classroom: ClassroomState | null;
  pool: PoolLogsResponse;
  parking: ParkingLogsResponse;
  summary: ParkingSummary;
}

export function TelemetryOverview({
  hours = 24,
  only,
}: {
  hours?: number;
  /** Lọc module theo node_id, vd. ['pool-01']. Bỏ trống = hiển thị cả 5 module. */
  only?: string[];
}) {
  const showNode = (id: string) => !only || only.length === 0 || only.includes(id);
  const singleModule = !!only && only.length === 1;
  const [clsSamples, setClsSamples] = useState<ClsSample[]>([]);
  const [p02Samples, setP02Samples] = useState<P02Sample[]>([]);

  useEffect(() => {
    return subscribeCampusEvent((type, payload) => {
      const data = (
        payload.data && typeof payload.data === 'object' ? payload.data : payload
      ) as Record<string, unknown>;
      const ts = Date.now();

      if (type === 'parking.telemetry') {
        if (String(data.node_id ?? 'parking-02') !== 'parking-02') return;
        const temp = numOrNull(data.temp);
        const hum = numOrNull(data.hum);
        const gas = numOrNull(data.gas);
        if (temp === null && hum === null && gas === null) return;
        setP02Samples((prev) =>
          pushSample(prev, { t: clockLabel(ts), ts, temp, hum, gas }),
        );
        return;
      }

      if (type === 'classroom.update') {
        const temp = numOrNull(data.temp);
        const hum = numOrNull(data.humidity);
        const air = numOrNull(data.air_quality);
        if (temp === null && hum === null && air === null) return;
        setClsSamples((prev) =>
          pushSample(prev, { t: clockLabel(ts), ts, temp, hum, air }),
        );
      }
    });
  }, []);

  const query = useCampusQuery<OverviewData>(['telemetry-overview', hours], async () => {
    const [garden, classrooms, pool, parking, summary] = await Promise.all([
      api.get<GardenHistoryResponse>('/api/garden/history', { hours }),
      api.get<ClassroomListResponse>('/api/classroom'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 30 }),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 100 }),
      api.get<ParkingSummary>('/api/parking/summary'),
    ]);
    return { garden, classroom: classrooms.items[0] ?? null, pool, parking, summary };
  });

  const classroom = query.data?.classroom ?? null;
  const p02 = query.data?.summary.parking02 ?? null;

  useEffect(() => {
    if (!classroom) return;
    const at = classroom.updated_at ? new Date(classroom.updated_at).getTime() : Date.now();
    const ts = Number.isNaN(at) ? Date.now() : at;
    const seed: ClsSample = {
      t: clockLabel(ts),
      ts,
      temp: numOrNull(classroom.temp),
      hum: numOrNull(classroom.humidity),
      air: numOrNull(classroom.air_quality),
    };
    if (seed.temp === null && seed.hum === null && seed.air === null) return;
    setClsSamples((prev) => (prev.length ? prev : [seed]));
  }, [classroom]);

  useEffect(() => {
    if (!p02) return;
    const at = p02.updated_at ? new Date(p02.updated_at).getTime() : Date.now();
    const ts = Number.isNaN(at) ? Date.now() : at;
    const seed: P02Sample = {
      t: clockLabel(ts),
      ts,
      temp: numOrNull(p02.temp),
      hum: numOrNull(p02.hum),
      gas: numOrNull(p02.gas),
    };
    if (seed.temp === null && seed.hum === null && seed.gas === null) return;
    setP02Samples((prev) => (prev.length ? prev : [seed]));
  }, [p02]);

  const gardenData = useMemo(() => {
    if (!query.data?.garden) return [];
    return query.data.garden.items.map((item) => ({
      time: formatTimeHM(item.recorded_at),
      soil_moisture: item.soil_moisture,
      temperature: item.temperature,
      humidity: item.humidity,
      water_level: item.water_level,
    }));
  }, [query.data]);

  const poolData = useMemo(() => {
    if (!query.data?.pool) return [];
    return [...query.data.pool.entries]
      .reverse()
      .map((e) => ({
        time: formatTimeHM(e.recorded_at),
        height: e.height_cm == null ? null : Number(e.height_cm) / 10,
      }));
  }, [query.data]);

  const parkingData = useMemo(() => {
    if (!query.data?.parking) return [];
    const buckets = new Map<number, { hour: string; entry: number; exit: number }>();
    for (const it of query.data.parking.items) {
      const d = new Date(it.event_time ?? it.recorded_at ?? '');
      if (Number.isNaN(d.getTime())) continue;
      d.setMinutes(0, 0, 0);
      const key = d.getTime();
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}h`;
      const bucket = buckets.get(key) ?? { hour: label, entry: 0, exit: 0 };
      if (it.event === 'entry') bucket.entry += 1;
      else if (it.event === 'exit') bucket.exit += 1;
      buckets.set(key, bucket);
    }
    return [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  }, [query.data]);

  if (query.isPending) {
    return (
      <Card>
        <CardContent className="pt-3.5">
          <p className="text-[12px] font-semibold text-[#6B6455]">Đang tải telemetry 5 module…</p>
        </CardContent>
      </Card>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Card>
        <CardContent className="pt-3.5">
          <p className="text-[12px] font-semibold text-[#8A2B1B]">
            Không tải được telemetry: {toErrorMessage(query.error)}
          </p>
        </CardContent>
      </Card>
    );
  }

  const { garden, pool, parking } = query.data;

  return (
    <div className={`grid grid-cols-1 gap-2.5 ${singleModule ? '' : 'xl:grid-cols-2'}`}>
      {/* GARDEN-01 */}
      {showNode('garden-01') && (
      <ModuleCard
        title="garden-01 · Smart Garden"
        subtitle={`${garden.items.length} bản ghi · ${hours} giờ gần nhất`}
        icon={<Leaf className="h-4 w-4 text-[#0F6E6E]" />}
      >
        <TelemetryLineChart
          data={gardenData}
          xKey="time"
          yAxes={[
            { id: 'left', domain: [0, 100], width: 40 },
            { id: 'temp', orientation: 'right', domain: [0, 50], width: 38 },
          ]}
          series={[
            { key: 'soil_moisture', name: 'Độ ẩm đất (%)', color: '#0F6E6E', yAxisId: 'left' },
            { key: 'humidity', name: 'Độ ẩm KK (%)', color: '#2563A8', yAxisId: 'left' },
            { key: 'water_level', name: 'Mức nước (%)', color: '#4A4638', yAxisId: 'left' },
            { key: 'temperature', name: 'Nhiệt độ (°C)', color: '#8A2B1B', yAxisId: 'temp' },
          ]}
        />
        <div className="table-shell max-h-[200px] overflow-auto">
          <table className="data-table w-full min-w-[560px] text-left">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Đất</th>
                <th>Nhiệt độ</th>
                <th>Độ ẩm KK</th>
                <th>Mực nước</th>
                <th>Bơm</th>
              </tr>
            </thead>
            <tbody>
              {[...garden.items].reverse().slice(0, 10).map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                  <td>{item.soil_moisture == null ? 'N/A' : `${formatValue(item.soil_moisture, 1)}%`}</td>
                  <td>{item.temperature == null ? 'N/A' : `${formatValue(item.temperature, 1)}°C`}</td>
                  <td>{item.humidity == null ? 'N/A' : `${formatValue(item.humidity, 1)}%`}</td>
                  <td>{item.water_level == null ? 'N/A' : `${formatValue(item.water_level, 1)}%`}</td>
                  <td>
                    <Badge tone={item.pump_state === 'on' ? 'sky' : 'slate'}>
                      {item.pump_state ?? '—'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModuleCard>
      )}

      {/* CLASSROOM_A101 */}
      {showNode('classroom_a101') && (
      <ModuleCard
        title="classroom_a101 · Smart Classroom"
        subtitle={`${clsSamples.length} mẫu trong bộ đệm · cập nhật ${classroom?.updated_at ? formatDate(classroom.updated_at) : '—'}`}
        icon={<GraduationCap className="h-4 w-4 text-[#0F6E6E]" />}
      >
        {classroom && (
          <div className="grid grid-cols-3 gap-2">
            <div
              className="flex items-center gap-2.5 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white px-3 py-2.5"
              aria-label="HC-SR04"
              title="Khoảng cách HC-SR04"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] text-[#2563A8]">
                <Ruler className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-extrabold leading-tight text-[#111111]">
                  {classroom.distance_cm == null ? 'N/A' : `${formatValue(Number(classroom.distance_cm), 0)} cm`}
                </p>
                <LinearGauge
                  hideValue
                  size="sm"
                  value={classroom.distance_cm == null ? null : Number(classroom.distance_cm)}
                  min={0}
                  max={400}
                  color={classroom.person_near ? '#B7791F' : '#2563A8'}
                />
              </div>
            </div>
            <SensorVisual
              label="Hiện diện"
              value={classroom.presence || classroom.person_near ? 'Có người' : 'Không'}
              active={Boolean(classroom.presence || classroom.person_near)}
              tone="amber"
              icon={<UserCheck className="h-4 w-4" />}
            />
            <SensorVisual
              label="Cảm biến lửa"
              value={classroom.flame_detected ? 'CÓ CHÁY' : 'An toàn'}
              active={Boolean(classroom.flame_detected)}
              tone="red"
              icon={<Flame className="h-4 w-4" />}
            />
          </div>
        )}
        <TelemetryLineChart
          data={clsSamples}
          xKey="t"
          yAxes={[
            { id: 'air', domain: [0, 100], width: 40 },
            { id: 'dht', orientation: 'right', domain: [0, 100], width: 38 },
          ]}
          series={[
            { key: 'air', name: 'Không khí MQ135', color: '#0F6E6E', yAxisId: 'air' },
            { key: 'temp', name: 'Nhiệt độ (°C)', color: '#8A2B1B', yAxisId: 'dht' },
            { key: 'hum', name: 'Độ ẩm (%)', color: '#2563A8', yAxisId: 'dht' },
          ]}
        />
        <div className="table-shell max-h-[200px] overflow-auto">
          <table className="data-table w-full min-w-[460px] text-left">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Nhiệt độ</th>
                <th>Độ ẩm</th>
                <th>Không khí</th>
              </tr>
            </thead>
            <tbody>
              {[...clsSamples].reverse().slice(0, 10).map((s) => (
                <tr key={s.ts}>
                  <td className="whitespace-nowrap tabular-nums">{s.t}</td>
                  <td>{s.temp == null ? 'N/A' : `${formatValue(s.temp, 1)}°C`}</td>
                  <td>{s.hum == null ? 'N/A' : `${formatValue(s.hum, 1)}%`}</td>
                  <td>{s.air == null ? 'N/A' : formatValue(s.air)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModuleCard>
      )}

      {/* POOL-01 */}
      {showNode('pool-01') && (
      <ModuleCard
        title="pool-01 · Smart Swimming Pool"
        subtitle={`${pool.entries.length} lượt cấp nước · mực nước thực (cm)`}
        icon={<Waves className="h-4 w-4 text-[#0F6E6E]" />}
      >
        <TelemetryLineChart
          data={poolData}
          xKey="time"
          series={[
            { key: 'height', name: 'Mực nước (cm)', color: '#2563A8' },
          ]}
        />
        <div className="table-shell max-h-[200px] overflow-auto">
          <table className="data-table w-full min-w-[420px] text-left">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Mực nước</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {pool.entries.slice(0, 10).map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap">{formatDate(entry.recorded_at)}</td>
                  <td>{entry.height_cm == null ? 'N/A' : `${formatValue(Number(entry.height_cm) / 10, 1)} cm`}</td>
                  <td>
                    <Badge tone={entry.access_result === 'granted' ? 'green' : 'red'}>
                      {entry.access_result === 'granted' ? 'Được phép' : 'Từ chối'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModuleCard>
      )}

      {/* PARKING-01 */}
      {showNode('parking-01') && (
      <ModuleCard
        title="parking-01 · Smart Parking"
        subtitle={`${parking.items.length} lượt xe · tổng hợp theo giờ`}
        icon={<CarFront className="h-4 w-4 text-[#0F6E6E]" />}
      >
        <TelemetryLineChart
          data={parkingData}
          xKey="hour"
          series={[
            { key: 'entry', name: 'VÀO', color: '#1F7A4D' },
            { key: 'exit', name: 'RA', color: '#2563A8' },
          ]}
        />
        <div className="table-shell max-h-[200px] overflow-auto">
          <table className="data-table w-full min-w-[520px] text-left">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Biển số</th>
                <th>Chiều</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {parking.items.slice(0, 10).map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap">{formatDate(item.event_time ?? item.recorded_at)}</td>
                  <td>{item.plate_number || 'N/A'}</td>
                  <td>{item.event === 'entry' ? 'VÀO' : item.event === 'exit' ? 'RA' : item.event ?? 'N/A'}</td>
                  <td>
                    <Badge tone={/ok|success|grant/i.test(item.auth_result ?? '') ? 'green' : 'red'}>
                      {item.auth_result ?? 'N/A'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModuleCard>
      )}

      {/* PARKING-02 */}
      {showNode('parking-02') && (
      <ModuleCard
        title="parking-02 · Cảnh báo cháy & khí"
        subtitle={`${p02Samples.length} mẫu trong bộ đệm`}
        icon={<Activity className="h-4 w-4 text-[#0F6E6E]" />}
      >
        <TelemetryLineChart
          data={p02Samples}
          xKey="t"
          yAxes={[
            { id: 'gas', domain: [0, 1023], width: 44 },
            { id: 'dht', orientation: 'right', domain: [0, 100], width: 38 },
          ]}
          series={[
            { key: 'gas', name: 'Khí gas MQ-2', color: '#B7791F', yAxisId: 'gas' },
            { key: 'temp', name: 'Nhiệt độ (°C)', color: '#8A2B1B', yAxisId: 'dht' },
            { key: 'hum', name: 'Độ ẩm (%)', color: '#2563A8', yAxisId: 'dht' },
          ]}
        />
        <div className="table-shell max-h-[200px] overflow-auto">
          <table className="data-table w-full min-w-[420px] text-left">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Nhiệt độ</th>
                <th>Độ ẩm</th>
                <th>Khí gas</th>
              </tr>
            </thead>
            <tbody>
              {[...p02Samples].reverse().slice(0, 10).map((s) => (
                <tr key={s.ts}>
                  <td className="whitespace-nowrap tabular-nums">{s.t}</td>
                  <td>{s.temp == null ? 'N/A' : `${formatValue(s.temp, 1)}°C`}</td>
                  <td>{s.hum == null ? 'N/A' : `${formatValue(s.hum, 1)}%`}</td>
                  <td>{s.gas == null ? 'N/A' : formatValue(s.gas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModuleCard>
      )}
    </div>
  );
}
