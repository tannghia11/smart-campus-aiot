'use client';

import { useMemo, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import {
  CartesianGrid,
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
import { RadialGauge, SemiCircularGauge, ThermometerGauge } from '@/components/viz/Gauge';
import { VerticalWaterTank } from '@/components/viz/Tank';
import type {
  ClassroomListResponse,
  ClassroomState,
  GardenHistoryResponse,
  NodesResponse,
  ParkingLogsResponse,
  PoolLogsResponse,
} from '@/types/campus';

type TelemetryNode = 'garden-01' | 'classroom_a101' | 'pool-01' | 'parking-01';

const NODE_OPTIONS: { id: TelemetryNode; label: string }[] = [
  { id: 'garden-01', label: 'garden-01 · Smart Garden' },
  { id: 'classroom_a101', label: 'classroom_a101 · Smart Classroom' },
  { id: 'pool-01', label: 'pool-01 · Smart Swimming Pool' },
  { id: 'parking-01', label: 'parking-01 · Smart Parking' },
];

const GARDEN_METRICS: { key: 'soil_moisture' | 'temperature' | 'humidity' | 'water_level'; label: string; unit: string; color: string }[] = [
  { key: 'soil_moisture', label: 'Độ ẩm đất', unit: '%', color: '#0F6E6E' },
  { key: 'temperature', label: 'Nhiệt độ', unit: '°C', color: '#8A2B1B' },
  { key: 'humidity', label: 'Độ ẩm không khí', unit: '%', color: '#2563A8' },
  { key: 'water_level', label: 'Mức nước', unit: '%', color: '#4A4638' },
];

interface TelemetryData {
  garden: GardenHistoryResponse;
  classroom: ClassroomState | null;
  pool: PoolLogsResponse;
  parking: ParkingLogsResponse;
  nodes: NodesResponse;
}

export function LiveTelemetryClient() {
  const [node, setNode] = useState<TelemetryNode>('garden-01');
  const [metric, setMetric] = useState<'soil_moisture' | 'temperature' | 'humidity' | 'water_level'>('soil_moisture');
  const [hours, setHours] = useState(24);

  const query = useCampusQuery<TelemetryData>(['telemetry', hours], async () => {
    const [garden, classrooms, pool, parking, nodes] = await Promise.all([
      api.get<GardenHistoryResponse>('/api/garden/history', { hours }),
      api.get<ClassroomListResponse>('/api/classroom'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 20 }),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 20 }),
      api.get<NodesResponse>('/api/nodes'),
    ]);
    return { garden, classroom: classrooms.items[0] ?? null, pool, parking, nodes };
  });

  const metricMeta = GARDEN_METRICS.find((m) => m.key === metric) ?? GARDEN_METRICS[0];

  const chartData = useMemo(() => {
    if (!query.data?.garden) return [];
    return [...query.data.garden.items]
      .reverse()
      .map((item) => ({
        time: formatTimeHM(item.recorded_at),
        value: item[metric],
      }))
      .filter((p) => p.value !== null && p.value !== undefined);
  }, [query.data, metric]);

  if (query.isPending) return <ModuleLoading title="Live Telemetry" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { garden, classroom, pool, parking, nodes } = query.data;
  const activeNode = nodes.items.find((n) => n.node_id === node);
  const latestGarden = garden.items[0] ?? null;

  return (
    <>
      <PageHeader
        title="Live Telemetry"
        description="Xem dữ liệu cảm biến tập trung. Tái sử dụng API và WebSocket hiện có, không mở kết nối hay tăng tần suất nhận dữ liệu."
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
        <CardContent className="flex flex-col gap-2.5 pt-5 md:flex-row md:items-center">
          <div className="flex-1">
            <label htmlFor="telemetry-node" className="metric-label mb-1.5 block">
              Node
            </label>
            <select
              id="telemetry-node"
              value={node}
              onChange={(e) => setNode(e.target.value as TelemetryNode)}
              className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm font-semibold md:max-w-sm"
            >
              {NODE_OPTIONS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>
          {node === 'garden-01' && (
            <>
              <div>
                <label htmlFor="telemetry-metric" className="metric-label mb-1.5 block">
                  Telemetry key
                </label>
                <select
                  id="telemetry-metric"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as typeof metric)}
                  className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm font-semibold md:w-52"
                >
                  {GARDEN_METRICS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label} ({m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="telemetry-range" className="metric-label mb-1.5 block">
                  Khoảng thời gian
                </label>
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
          <div className="ml-auto flex items-center gap-2">
            <Badge tone={activeNode?.status?.toLowerCase() === 'online' ? 'green' : 'red'} dot>
              {node}: {activeNode ? (activeNode.status.toLowerCase() === 'online' ? 'Trực tuyến' : 'Ngoại tuyến') : 'Chưa có dữ liệu'}
            </Badge>
          </div>
        </CardContent>
      </Card>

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
                  height={160}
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
                <EmptyState
                  title="Chưa có dữ liệu"
                  description="Chưa có bản ghi telemetry cho key này trong khoảng thời gian đã chọn."
                />
              ) : (
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(17,17,17,.1)" />
                      <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={32} />
                      <YAxis tick={{ fontSize: 10 }} width={44} />
                      <Tooltip
                        contentStyle={{
                          background: '#FFFFFF',
                          border: '1px solid rgba(17,17,17,.18)',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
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
            <CardHeader>
              <CardTitle>Bản ghi gần nhất</CardTitle>
            </CardHeader>
            <CardContent>
              {garden.items.length === 0 ? (
                <EmptyState title="Chưa có bản ghi" description="Dữ liệu sẽ hiển thị khi node garden-01 gửi telemetry." />
              ) : (
                <div className="table-shell max-h-[360px] overflow-auto">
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

      {node === 'classroom_a101' && (
        <Card>
          <CardHeader>
            <CardTitle>Telemetry phòng học A101 (giá trị hiện tại)</CardTitle>
          </CardHeader>
          <CardContent>
            {!classroom ? (
              <EmptyState title="Chưa có dữ liệu" description="Node classroom_a101 chưa gửi telemetry." />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  {[
                    ['Chất lượng không khí (MQ135)', classroom.air_quality === null ? 'N/A' : formatValue(classroom.air_quality, 1)],
                    ['Có người (PIR)', classroom.presence ? 'Có' : 'Không'],
                    ['Khoảng cách (HC-SR04)', classroom.distance_cm === null ? 'N/A' : `${formatValue(classroom.distance_cm, 1)} cm`],
                    ['Nhiệt độ', classroom.temp === null ? 'N/A' : `${formatValue(classroom.temp, 1)}°C`],
                    ['Độ ẩm', classroom.humidity === null ? 'N/A' : `${formatValue(classroom.humidity, 1)}%`],
                    ['Đèn', classroom.light_state ?? 'N/A'],
                    ['Quạt', classroom.fan_state ?? 'N/A'],
                    ['Cửa', classroom.door_state ?? 'N/A'],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5">
                      <p className="metric-label">{label}</p>
                      <p className="mt-1 text-lg font-extrabold text-[#111111]">{String(value)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#F2ECDC] px-3 py-2 text-[11.5px] font-semibold text-[#4A4638]">
                  API hiện tại chỉ lưu trạng thái mới nhất của phòng học (chưa có endpoint lịch sử telemetry). Hiển thị đúng
                  dữ liệu hiện có, không thêm API mới.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {node === 'pool-01' && (
        <>
          <div className="mb-2.5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {[
              ['Chiều cao đo gần nhất', pool.entries[0]?.height_cm != null ? `${formatValue(pool.entries[0].height_cm, 1)} cm` : 'N/A'],
              ['Loại hồ', pool.entries[0]?.pool_type ?? 'N/A'],
              ['Vòi sen gần nhất', pool.showers[0]?.sprayer_state ?? 'N/A'],
              ['Có người (E18)', pool.showers[0]?.person_detected ? 'Có' : 'Không'],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
                <p className="metric-label">{label}</p>
                <p className="metric-value mt-1.5">{String(value)}</p>
              </div>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Lịch sử vào hồ (20 bản ghi mới nhất)</CardTitle>
            </CardHeader>
            <CardContent>
              {pool.entries.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu" description="Node pool-01 chưa gửi lượt vào hồ." />
              ) : (
                <div className="table-shell max-h-[360px] overflow-auto">
                  <table className="data-table w-full min-w-[560px] text-left">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Chiều cao</th>
                        <th>Loại hồ</th>
                        <th>Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pool.entries.map((entry) => (
                        <tr key={entry.id}>
                          <td className="whitespace-nowrap">{formatDate(entry.recorded_at)}</td>
                          <td>{formatValue(entry.height_cm, 1)} cm</td>
                          <td>{entry.pool_type}</td>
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

      {node === 'parking-01' && (
        <Card>
          <CardHeader>
            <CardTitle>Lịch sử bãi xe (20 bản ghi mới nhất)</CardTitle>
          </CardHeader>
          <CardContent>
            {parking.items.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu" description="Node parking-01 chưa gửi lượt xe." />
            ) : (
              <div className="table-shell max-h-[420px] overflow-auto">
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
                    {parking.items.map((item) => (
                      <tr key={item.id}>
                        <td className="whitespace-nowrap">{formatDate(item.recorded_at)}</td>
                        <td>{item.plate_number || 'N/A'}</td>
                        <td className="font-mono text-[12px]">{item.rfid_uid || 'N/A'}</td>
                        <td>{item.event === 'entry' ? 'VÀO' : item.event === 'exit' ? 'RA' : (item.event ?? 'N/A')}</td>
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
      )}
    </>
  );
}
