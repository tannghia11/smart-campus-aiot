'use client';

import { useMemo, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/Feedback';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatTimeHM,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { LinearGauge, RadialGauge, SemiCircularGauge, ThermometerGauge } from '@/components/viz/Gauge';
import { VerticalWaterTank } from '@/components/viz/Tank';
import {
  BinarySensor,
  BuzzerIndicator,
  DonutChart,
  DoorIndicator,
  FanIndicator,
  LedIndicator,
  LightIndicator,
} from '@/components/viz/Panels';
import { Lcd20x4Panel } from '@/components/viz/Displays';
import type {
  ClassroomListResponse,
  ClassroomState,
  GardenHistoryResponse,
  NodesResponse,
  ParkingLogsResponse,
  ParkingSummary,
  PoolLogsResponse,
} from '@/types/campus';

type TelemetryNode = 'garden-01' | 'classroom_a101' | 'pool-01' | 'parking-01' | 'parking-02';

const NODE_OPTIONS: { id: TelemetryNode; label: string }[] = [
  { id: 'garden-01', label: 'garden-01 · Smart Garden' },
  { id: 'classroom_a101', label: 'classroom_a101 · Smart Classroom' },
  { id: 'pool-01', label: 'pool-01 · Bồn nước cấp' },
  { id: 'parking-01', label: 'parking-01 · Smart Parking (RFID)' },
  { id: 'parking-02', label: 'parking-02 · Cảnh báo cháy & khí' },
];

const GARDEN_METRICS: {
  key: 'soil_moisture' | 'temperature' | 'humidity' | 'water_level';
  label: string;
  unit: string;
  color: string;
}[] = [
  { key: 'soil_moisture', label: 'Độ ẩm đất', unit: '%', color: '#0F6E6E' },
  { key: 'temperature', label: 'Nhiệt độ', unit: '°C', color: '#8A2B1B' },
  { key: 'humidity', label: 'Độ ẩm không khí', unit: '%', color: '#2563A8' },
  { key: 'water_level', label: 'Mức nước', unit: '%', color: '#4A4638' },
];

const BAR_COLORS = ['#0F6E6E', '#2563A8', '#B7791F', '#8A2B1B', '#4A4638'];

function MiniBarChart({ data }: { data: { name: string; value: number | null }[] }) {
  const rows = data.filter((d) => d.value !== null && d.value !== undefined && !Number.isNaN(d.value)) as {
    name: string;
    value: number;
  }[];
  if (rows.length === 0) {
    return <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu để vẽ biểu đồ.</p>;
  }
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} width={36} />
          <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
          <Line type="monotone" dataKey="value" name="Giá trị" stroke="#0F6E6E" strokeWidth={2.2} dot={{ r: 3, fill: '#0F6E6E' }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface TelemetryData {
  garden: GardenHistoryResponse;
  classroom: ClassroomState | null;
  pool: PoolLogsResponse;
  parking: ParkingLogsResponse;
  summary: ParkingSummary;
  nodes: NodesResponse;
}

export function LiveTelemetryClient() {
  const [node, setNode] = useState<TelemetryNode>('garden-01');
  const [metric, setMetric] = useState<'soil_moisture' | 'temperature' | 'humidity' | 'water_level'>('soil_moisture');
  const [hours, setHours] = useState(24);

  const query = useCampusQuery<TelemetryData>(['telemetry', hours], async () => {
    const [garden, classrooms, pool, parking, summary, nodes] = await Promise.all([
      api.get<GardenHistoryResponse>('/api/garden/history', { hours }),
      api.get<ClassroomListResponse>('/api/classroom'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 30 }),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 100 }),
      api.get<ParkingSummary>('/api/parking/summary'),
      api.get<NodesResponse>('/api/nodes'),
    ]);
    return { garden, classroom: classrooms.items[0] ?? null, pool, parking, summary, nodes };
  });

  const metricMeta = GARDEN_METRICS.find((m) => m.key === metric) ?? GARDEN_METRICS[0];

  const chartData = useMemo(() => {
    if (!query.data?.garden) return [];
    return [...query.data.garden.items]
      .reverse()
      .map((item) => ({ time: formatTimeHM(item.recorded_at), value: item[metric] }))
      .filter((p) => p.value !== null && p.value !== undefined);
  }, [query.data, metric]);

  const parkingChart = useMemo(() => {
    if (!query.data?.parking) return [];
    const buckets: Record<string, { hour: string; entry: number; exit: number }> = {};
    for (const it of query.data.parking.items) {
      const d = new Date(it.event_time ?? it.recorded_at ?? '');
      if (Number.isNaN(d.getTime())) continue;
      const h = String(d.getHours()).padStart(2, '0') + 'h';
      buckets[h] = buckets[h] ?? { hour: h, entry: 0, exit: 0 };
      if (it.event === 'entry') buckets[h].entry += 1;
      else if (it.event === 'exit') buckets[h].exit += 1;
    }
    return Object.values(buckets).slice(-12);
  }, [query.data]);

  if (query.isPending) return <ModuleLoading title="Live Telemetry" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { garden, classroom, pool, parking, summary, nodes } = query.data;
  const activeNode = nodes.items.find((n) => n.node_id === node);
  const latestGarden = garden.items[0] ?? null;
  const lcd = summary.lcd;
  const p02 = summary.parking02;

  return (
    <>
      <PageHeader
        title="Live Telemetry"
        description="Xem dữ liệu cảm biến tập trung theo từng module: visualization + biểu đồ. Tái sử dụng API/WebSocket hiện có."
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

      <Card className="mb-2.5">
        <CardContent className="flex flex-col gap-3 pt-3.5 md:flex-row md:items-center">
          <div className="flex-1">
            <label htmlFor="telemetry-node" className="metric-label mb-1.5 block">Node / Module</label>
            <select
              id="telemetry-node"
              value={node}
              onChange={(e) => setNode(e.target.value as TelemetryNode)}
              className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm font-semibold md:max-w-sm"
            >
              {NODE_OPTIONS.map((n) => (
                <option key={n.id} value={n.id}>{n.label}</option>
              ))}
            </select>
          </div>
          {node === 'garden-01' && (
            <>
              <div>
                <label htmlFor="telemetry-metric" className="metric-label mb-1.5 block">Telemetry key</label>
                <select
                  id="telemetry-metric"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as typeof metric)}
                  className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm font-semibold md:w-52"
                >
                  {GARDEN_METRICS.map((m) => (
                    <option key={m.key} value={m.key}>{m.label} ({m.unit})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="telemetry-range" className="metric-label mb-1.5 block">Khoảng thời gian</label>
                <select
                  id="telemetry-range"
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm font-semibold md:w-36"
                >
                  <option value={1}>1 giờ</option>
                  <option value={6}>6 giờ</option>
                  <option value={24}>24 giờ</option>
                  <option value={72}>72 giờ</option>
                </select>
              </div>
            </>
          )}
          <div className="ml-auto">
            <Badge tone={activeNode?.status?.toLowerCase() === 'online' ? 'green' : 'red'} dot>
              {node}: {activeNode ? (activeNode.status.toLowerCase() === 'online' ? 'Trực tuyến' : 'Ngoại tuyến') : 'Chưa có dữ liệu'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* ================= GARDEN ================= */}
      {node === 'garden-01' && (
        <>
          <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Độ ẩm đất</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <SemiCircularGauge value={latestGarden?.soil_moisture ?? null} min={0} max={100} unit="%" decimals={1} label="Soil Moisture" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Nhiệt độ</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <ThermometerGauge value={latestGarden?.temperature ?? null} min={0} max={50} unit="°C" label="Temperature" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Độ ẩm không khí</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <RadialGauge
                  value={latestGarden?.humidity ?? 0}
                  min={0}
                  max={100}
                  size={126}
                  showValue={latestGarden?.humidity !== null && latestGarden?.humidity !== undefined}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Mực nước bồn</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <VerticalWaterTank
                  level={latestGarden?.water_level ?? null}
                  valueText={latestGarden?.water_level != null ? `${formatValue(latestGarden.water_level, 1)}%` : undefined}
                  label="Water Level"
                  height={150}
                />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4" style={{ color: metricMeta.color }} />
                {metricMeta.label} · {hours} giờ gần nhất
              </CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Chưa có bản ghi telemetry cho key này trong khoảng thời gian đã chọn." />
              ) : (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                      <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={32} />
                      <YAxis tick={{ fontSize: 10 }} width={44} />
                      <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={`${metricMeta.label} (${metricMeta.unit})`}
                        stroke={metricMeta.color}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="mt-2.5">
            <CardHeader><CardTitle>Bản ghi gần nhất</CardTitle></CardHeader>
            <CardContent>
              {garden.items.length === 0 ? (
                <EmptyState title="Chưa có bản ghi" description="Dữ liệu sẽ hiển thị khi node garden-01 gửi telemetry." />
              ) : (
                <div className="table-shell max-h-[340px] overflow-auto">
                  <table className="data-table w-full min-w-[680px] text-left">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Độ ẩm đất</th>
                        <th>Nhiệt độ</th>
                        <th>Độ ẩm KK</th>
                        <th>Mức nước</th>
                        <th>Bơm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {garden.items.slice(0, 30).map((item) => (
                        <tr key={item.id}>
                          <td className="whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                          <td>{item.soil_moisture === null ? 'N/A' : `${formatValue(item.soil_moisture, 1)}%`}</td>
                          <td>{item.temperature === null ? 'N/A' : `${formatValue(item.temperature, 1)}°C`}</td>
                          <td>{item.humidity === null ? 'N/A' : `${formatValue(item.humidity, 1)}%`}</td>
                          <td>{item.water_level === null ? 'N/A' : `${formatValue(item.water_level, 1)}%`}</td>
                          <td>
                            <Badge tone={item.pump_state === 'on' ? 'sky' : 'slate'}>{item.pump_state ?? '—'}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* ================= CLASSROOM ================= */}
      {node === 'classroom_a101' && (
        <>
          {!classroom ? (
            <Card><CardContent className="pt-3.5"><EmptyState title="Chưa có dữ liệu" description="Node classroom_a101 chưa gửi telemetry." /></CardContent></Card>
          ) : (
            <>
              <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5 [&>*]:min-w-0">
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Không khí (MQ135)</CardTitle></CardHeader>
                  <CardContent className="flex justify-center">
                    <SemiCircularGauge value={classroom.air_quality == null ? null : Number(classroom.air_quality)} min={0} max={100} label="0–100" size={150} />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Nhiệt độ / Độ ẩm</CardTitle></CardHeader>
                  <CardContent className="flex flex-col items-center gap-1">
                    <RadialGauge value={classroom.temp == null ? 0 : Number(classroom.temp)} min={0} max={50} size={104} unit="°C" label="Nhiệt độ" showValue={classroom.temp != null} />
                    <RadialGauge value={classroom.humidity == null ? 0 : Number(classroom.humidity)} min={0} max={100} size={104} unit="%" label="Độ ẩm" showValue={classroom.humidity != null} color="#2563A8" />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Khoảng cách (HC-SR04)</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    <SemiCircularGauge
                      value={classroom.distance_cm == null ? null : Number(classroom.distance_cm)}
                      min={0}
                      max={400}
                      unit=" cm"
                      label="Khoảng cách trước cửa"
                      decimals={0}
                    />
                    <LinearGauge value={classroom.distance_cm == null ? null : Number(classroom.distance_cm)} min={0} max={400} unit=" cm" color="#2563A8" />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Hiện diện & báo cháy</CardTitle></CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <BinarySensor
                      label="Có người (PIR HC-SR501)"
                      detected={Boolean(classroom.presence)}
                      activeLabel="Có người"
                      idleLabel="Không"
                      hint={classroom.person_near ? 'HC-SR04 phát hiện người ở gần cửa' : 'PIR chưa phát hiện chuyển động'}
                    />
                    <BinarySensor
                      label="Cảm biến lửa"
                      detected={Boolean(classroom.flame_detected)}
                      activeLabel="CÓ CHÁY!"
                      idleLabel="An toàn"
                      tone="red"
                      hint="Cảm biến lửa tại phòng A101"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Thiết bị</CardTitle></CardHeader>
                  <CardContent className="grid grid-cols-1 gap-2">
                    <LightIndicator on={(classroom.light_state ?? '').toLowerCase() === 'on'} />
                    <FanIndicator on={(classroom.fan_state ?? '').toLowerCase() === 'on'} />
                    <DoorIndicator open={(classroom.door_state ?? '').toLowerCase() === 'open'} />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#0F6E6E]" />
                    Biểu đồ chỉ số hiện tại — classroom_a101
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <MiniBarChart
                    data={[
                      { name: 'Không khí', value: classroom.air_quality == null ? null : Number(classroom.air_quality) },
                      { name: 'Nhiệt độ', value: classroom.temp == null ? null : Number(classroom.temp) },
                      { name: 'Độ ẩm (%)', value: classroom.humidity == null ? null : Number(classroom.humidity) },
                      { name: 'K.cách (cm)', value: classroom.distance_cm == null ? null : Number(classroom.distance_cm) },
                    ]}
                  />
                  <p className="mt-2 text-[11px] text-[#6B6455]">
                    API hiện chỉ lưu trạng thái mới nhất (chưa có endpoint lịch sử classroom). Cập nhật lúc {classroom.updated_at ? formatDate(classroom.updated_at) : '—'}.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}

      {/* ================= POOL ================= */}
      {node === 'pool-01' && (
        <>
          <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Mực nước gần nhất</CardTitle></CardHeader>
              <CardContent className="flex justify-center">
                <VerticalWaterTank
                  level={pool.entries[0]?.height_cm != null ? (Number(pool.entries[0].height_cm) / 10 / 20) * 100 : null}
                  valueText={pool.entries[0]?.height_cm != null ? `${formatValue(Number(pool.entries[0].height_cm) / 10, 1)} cm` : undefined}
                  label="Bồn nước cấp (20 cm)"
                  height={150}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Vòi sen gần nhất</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <BinarySensor label="Có người (E18)" detected={Boolean(pool.showers[0]?.person_detected)} activeLabel="Có vật cản" idleLabel="Không" tone="amber" />
                <div className="flex items-center justify-between rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-2 text-[12px] font-bold">
                  <span className="text-[#4A4638]">Trạng thái vòi sen</span>
                  <Badge tone={pool.showers[0]?.sprayer_state === 'on' ? 'green' : 'slate'}>
                    {pool.showers[0]?.sprayer_state === 'on' ? 'ON' : 'OFF'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Kết quả cấp nước</CardTitle></CardHeader>
              <CardContent>
                {pool.entries.length === 0 ? (
                  <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu.</p>
                ) : (
                  <DonutChart
                    centerLabel="lượt"
                    data={[
                      { label: 'Được phép', value: pool.entries.filter((e) => e.access_result === 'granted').length, color: '#1F7A4D' },
                      { label: 'Từ chối', value: pool.entries.filter((e) => e.access_result !== 'granted').length, color: '#8A2B1B' },
                    ]}
                  />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Thông số bồn</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-[12px] font-semibold text-[#4A4638]">
                <p>Bồn sâu: <span className="font-extrabold text-[#111111]">20 cm</span></p>
                <p>Ngưỡng cửa E3F / servo MG90S: <span className="font-extrabold text-[#111111]">10 cm</span></p>
                <p>Số lượt ghi nhận: <span className="font-extrabold text-[#111111]">{formatValue(pool.entries.length)}</span></p>
                <p className="text-[11px] font-normal text-[#6B6455]">Mực nước thực = giá trị HC-SR04 ÷ 10</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#0F6E6E]" />
                Biểu đồ mực nước các lượt — pool-01 (cm thực)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pool.entries.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Node pool-01 chưa gửi lượt cấp nước." />
              ) : (
                <MiniBarChart
                  data={pool.entries.slice(0, 12).map((e, i) => ({
                    name: `#${i + 1}`,
                    value: e.height_cm == null ? null : Number(e.height_cm) / 10,
                  }))}
                />
              )}
            </CardContent>
          </Card>

          <Card className="mt-2.5">
            <CardHeader><CardTitle>Lịch sử cấp nước (30 lượt gần nhất)</CardTitle></CardHeader>
            <CardContent>
              {pool.entries.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Node pool-01 chưa gửi lượt cấp nước." />
              ) : (
                <div className="table-shell max-h-[340px] overflow-auto">
                  <table className="data-table w-full min-w-[560px] text-left">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Mực nước</th>
                        <th>Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pool.entries.map((entry) => (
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
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* ================= PARKING-01 ================= */}
      {node === 'parking-01' && (
        <>
          <div className="mb-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle className="text-[13px]">
                  LCD 20×4 · parking-01 · Màn {Number(lcd?.page) || 1}/3{lcd?.updated_at ? ` · ${formatDate(lcd.updated_at)}` : ''}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lcd && Array.isArray(lcd.lines) && lcd.lines.length > 0 ? (
                  <Lcd20x4Panel title="LCD 20×4 · parking-01" lines={lcd.lines} footnote="Đồng bộ trực tiếp từ firmware parking-01 (campus/parking/lcd)." />
                ) : (
                  <EmptyState title="Chưa nhận được LCD" description="Cần firmware parking-01 bản mới để đồng bộ màn hình." />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-[13px]">Thiết bị parking-01</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <LedIndicator label="LED đỏ" color="red" on={lcd?.led_do == null ? undefined : Boolean(lcd.led_do)} unknown={lcd?.led_do == null} />
                  <LedIndicator label="LED xanh" color="green" on={lcd?.led_xanh == null ? undefined : Boolean(lcd.led_xanh)} unknown={lcd?.led_xanh == null} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <BuzzerIndicator on={lcd?.coi == null ? undefined : Boolean(lcd.coi)} unknown={lcd?.coi == null} />
                  <div className="flex flex-col items-center justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-2 py-2">
                    <RadialGauge value={lcd?.light_pct == null ? 0 : Number(lcd.light_pct)} size={86} label="Ánh sáng LDR" showValue={lcd?.light_pct != null} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <BinarySensor label="IR cổng VÀO" detected={Boolean(lcd?.ir_vao)} unknown={lcd?.ir_vao == null} activeLabel="Có xe" idleLabel="Trống" />
                  <BinarySensor label="IR cổng RA" detected={Boolean(lcd?.ir_ra)} unknown={lcd?.ir_ra == null} activeLabel="Có xe" idleLabel="Trống" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#0F6E6E]" />
                Biểu đồ xe VÀO/RA theo giờ — parking-01
              </CardTitle>
            </CardHeader>
            <CardContent>
              {parkingChart.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Chưa có lượt xe để vẽ biểu đồ." />
              ) : (
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={parkingChart} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                      <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={32} />
                      <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid rgba(17,17,17,.18)', borderRadius: 10, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                      <Line type="monotone" dataKey="entry" name="VÀO" stroke="#1F7A4D" strokeWidth={2.2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="exit" name="RA" stroke="#2563A8" strokeWidth={2.2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="mt-2.5">
            <CardHeader><CardTitle>Lịch sử bãi xe (30 bản ghi mới nhất)</CardTitle></CardHeader>
            <CardContent>
              {parking.items.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Node parking-01 chưa gửi lượt xe." />
              ) : (
                <div className="table-shell max-h-[340px] overflow-auto">
                  <table className="data-table w-full min-w-[620px] text-left">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Biển số</th>
                        <th>RFID</th>
                        <th>Chiều</th>
                        <th>Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parking.items.slice(0, 30).map((item) => (
                        <tr key={item.id}>
                          <td className="whitespace-nowrap">{formatDate(item.event_time ?? item.recorded_at)}</td>
                          <td>{item.plate_number || 'N/A'}</td>
                          <td className="font-mono text-[12px]">{item.rfid_uid || 'N/A'}</td>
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
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* ================= PARKING-02 ================= */}
      {node === 'parking-02' && (
        <>
          {!p02 ? (
            <Card><CardContent className="pt-3.5"><EmptyState title="Chưa có dữ liệu" description="Node parking-02 chưa gửi telemetry (cần nạp firmware mới)." /></CardContent></Card>
          ) : (
            <>
              <div className="mb-2.5 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                <Card>
                  <CardContent className="pt-3.5">
                    <p className="metric-label">Nhiệt độ (DHT11)</p>
                    <p className="metric-value mt-1.5">{p02.temp_ok === false || p02.temp == null ? 'N/A' : `${formatValue(Number(p02.temp), 1)}°C`}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-3.5">
                    <p className="metric-label">Độ ẩm (DHT11)</p>
                    <p className="metric-value mt-1.5">{p02.hum_ok === false || p02.hum == null ? 'N/A' : `${formatValue(Number(p02.hum), 1)}%`}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-3.5">
                    <p className="metric-label">Khí gas (MQ-2)</p>
                    <p className={`metric-value mt-1.5 ${p02.gas_detected ? 'text-[#8A2B1B]' : ''}`}>{p02.gas == null ? 'N/A' : formatValue(Number(p02.gas))}</p>
                    <p className="mt-1 text-[10.5px] font-semibold text-[#6B6455]">ngưỡng {formatValue(p02.gas_threshold ?? 600)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-3.5">
                    <p className="metric-label">Cảm biến lửa</p>
                    <p className={`metric-value mt-1.5 ${p02.flame ? 'text-[#8A2B1B]' : 'text-[#1F7A4D]'}`}>{p02.flame == null ? 'N/A' : p02.flame ? 'DETECTED!' : 'SAFE'}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5 [&>*]:min-w-0">
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Nhiệt độ</CardTitle></CardHeader>
                  <CardContent className="flex justify-center">
                    <ThermometerGauge value={p02.temp_ok === false || p02.temp == null ? null : Number(p02.temp)} min={0} max={50} unit="°C" label="DHT11" />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Độ ẩm</CardTitle></CardHeader>
                  <CardContent className="flex justify-center">
                    <RadialGauge value={p02.hum_ok === false || p02.hum == null ? 0 : Number(p02.hum)} min={0} max={100} size={120} label="DHT11" showValue={p02.hum_ok !== false && p02.hum != null} />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Cảm biến lửa</CardTitle></CardHeader>
                  <CardContent className="flex justify-center">
                    <div className="w-full">
                      <BinarySensor
                        label="Flame sensor"
                        detected={Boolean(p02.flame)}
                        activeLabel="CÓ LỬA!"
                        idleLabel="An toàn"
                        tone="red"
                      />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Gauge gas MQ-2</CardTitle></CardHeader>
                  <CardContent className="flex justify-center">
                    <SemiCircularGauge
                      value={p02.gas == null ? null : Number(p02.gas)}
                      min={0}
                      max={1023}
                      label={`Ngưỡng ${formatValue(p02.gas_threshold ?? 600)}`}
                      thresholds={[{ at: Number(p02.gas_threshold ?? 600), color: '#8A2B1B' }]}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">LED & còi</CardTitle></CardHeader>
                  <CardContent className="grid grid-cols-3 gap-2">
                    <LedIndicator label="LED đỏ" color="red" on={p02.led_red} unknown={p02.led_red == null} />
                    <LedIndicator label="LED xanh" color="green" on={p02.led_green} unknown={p02.led_green == null} />
                    <BuzzerIndicator on={p02.buzzer} unknown={p02.buzzer == null} />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-[13px]">Cảnh báo gần nhất</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    <Badge tone={p02.alarm ? 'red' : 'green'} dot>
                      {p02.alarm ? 'CẢNH BÁO CHÁY / KHÍ' : 'AN TOÀN'}
                    </Badge>
                    <p className="text-[12px] font-semibold text-[#111111]">
                      {summary.fire?.message || (summary.fire?.status === 'safe' ? 'Khu vực an toàn' : 'Chưa có bản ghi cảnh báo')}
                    </p>
                    {summary.fire?.created_at && <p className="text-[11px] text-[#6B6455]">{formatDate(summary.fire.created_at)}</p>}
                    {p02.updated_at && <p className="text-[11px] text-[#6B6455]">Cập nhật: {formatDate(p02.updated_at)}</p>}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#0F6E6E]" />
                    Biểu đồ cảm biến hiện tại — parking-02
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <MiniBarChart
                    data={[
                      { name: 'Gas', value: p02.gas == null ? null : Number(p02.gas) },
                      { name: 'Ngưỡng', value: p02.gas_threshold == null ? null : Number(p02.gas_threshold) },
                      { name: 'Nhiệt độ (°C)', value: p02.temp == null ? null : Number(p02.temp) },
                      { name: 'Độ ẩm (%)', value: p02.hum == null ? null : Number(p02.hum) },
                    ]}
                  />
                  <p className="mt-2 text-[11px] text-[#6B6455]">
                    parking-02 gửi telemetry DHT11/MQ-2/lửa mỗi 2 giây (MQTT campus/parking/telemetry). Lịch sử theo thời gian chưa có API.
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </>
  );
}
