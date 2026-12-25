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
import { LinearGauge, RadialGauge, SemiCircularGauge } from '@/components/viz/Gauge';
import { BinarySensor, DoorIndicator, FanIndicator, LightIndicator } from '@/components/viz/Panels';
import { ThermometerGauge } from '@/components/viz/Gauge';
import { VerticalWaterTank } from '@/components/viz/Tank';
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
  { id: 'pool-01', label: 'pool-01 · Smart Swimming Pool' },
  { id: 'parking-01', label: 'parking-01 · Smart Parking (RFID)' },
  { id: 'parking-02', label: 'parking-02 · Cảnh báo cháy & khí' },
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
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 20 }),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 20 }),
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

  const { garden, classroom, pool, parking, summary, nodes } = query.data;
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
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
                  <div className="flex flex-col items-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2">
                    <SemiCircularGauge value={classroom.air_quality == null ? null : Number(classroom.air_quality)} min={0} max={100} label="Không khí MQ135" size={140} />
                  </div>
                  <div className="flex flex-col gap-2 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
                    <LinearGauge label="Khoảng cách HC-SR04" value={classroom.distance_cm == null ? null : Number(classroom.distance_cm)} min={0} max={400} unit=" cm" color="#2563A8" />
                    <BinarySensor label="Có người (PIR)" detected={Boolean(classroom.presence)} activeLabel="Có người" idleLabel="Không" />
                    <BinarySensor label="Cảm biến lửa" detected={Boolean(classroom.flame_detected)} activeLabel="CÓ CHÁY!" idleLabel="An toàn" tone="red" />
                  </div>
                  <div className="flex flex-col justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2.5">
                    <RadialGauge value={classroom.temp == null ? 0 : Number(classroom.temp)} min={0} max={50} size={110} unit="°C" label="Nhiệt độ" showValue={classroom.temp != null} />
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <LightIndicator on={(classroom.light_state ?? '').toLowerCase() === 'on'} />
                    <FanIndicator on={(classroom.fan_state ?? '').toLowerCase() === 'on'} />
                    <DoorIndicator open={(classroom.door_state ?? '').toLowerCase() === 'open'} />
                  </div>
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
                        <td className="whitespace-nowrap">{formatDate(item.event_time ?? item.recorded_at)}</td>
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
      {node === 'parking-02' && (
        <>
          {(() => {
            const p02 = summary.parking02;
            const gasVal = p02?.gas;
            const gasTh = p02?.gas_threshold ?? 600;
            const bad = p02?.alarm === true;
            return (
              <>
                <div className="mb-2.5 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label">Nhiệt độ (DHT11)</p>
                    <p className="metric-value mt-1.5">{p02?.temp_ok === false || p02?.temp == null ? 'N/A' : `${formatValue(Number(p02.temp), 1)}°C`}</p>
                  </div>
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label">Độ ẩm (DHT11)</p>
                    <p className="metric-value mt-1.5">{p02?.hum_ok === false || p02?.hum == null ? 'N/A' : `${formatValue(Number(p02.hum), 1)}%`}</p>
                  </div>
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label">Khí gas (MQ-2)</p>
                    <p className={`metric-value mt-1.5 ${p02?.gas_detected ? 'text-[#8A2B1B]' : ''}`}>{gasVal == null ? 'N/A' : formatValue(Number(gasVal))}</p>
                    <p className="mt-1 text-[10.5px] font-semibold text-[#6B6455]">ngưỡng {formatValue(gasTh)}</p>
                  </div>
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label">Cảm biến lửa</p>
                    <p className={`metric-value mt-1.5 ${p02?.flame ? 'text-[#8A2B1B]' : 'text-[#1F7A4D]'}`}>{p02?.flame == null ? 'N/A' : p02.flame ? 'DETECTED!' : 'SAFE'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-3">
                  <div className="flex flex-col items-center rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3">
                    <SemiCircularGauge value={gasVal == null ? null : Number(gasVal)} min={0} max={1023} label="Gas MQ-2" thresholds={[{ at: Number(gasTh), color: '#8A2B1B' }]} />
                  </div>
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label mb-2">Trạng thái cảnh báo</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={bad ? 'red' : p02 ? 'green' : 'slate'} dot>{p02 ? (bad ? 'CẢNH BÁO CHÁY / KHÍ' : 'AN TOÀN') : 'Chưa có dữ liệu'}</Badge>
                      <Badge tone={p02?.led_red ? 'red' : 'slate'} dot>LED đỏ {p02?.led_red ? 'SÁNG' : 'TẮT'}</Badge>
                      <Badge tone={p02?.led_green ? 'green' : 'slate'} dot>LED xanh {p02?.led_green ? 'SÁNG' : 'TẮT'}</Badge>
                      <Badge tone={p02?.buzzer ? 'amber' : 'slate'} dot>Còi {p02?.buzzer ? 'ON' : 'OFF'}</Badge>
                    </div>
                    {p02?.updated_at && <p className="mt-2 text-[11px] text-[#6B6455]">Cập nhật: {formatDate(p02.updated_at)}</p>}
                    <p className="mt-2 text-[11px] leading-snug text-[#6B6455]">
                      parking-02 gửi telemetry DHT11/MQ-2/lửa mỗi 2 giây lên MQTT campus/parking/telemetry. Lịch sử theo thời gian chưa có API.
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
                    <p className="metric-label mb-2">Cảnh báo gần nhất (Alert Center)</p>
                    <p className="text-[12px] font-semibold text-[#111111]">{summary.fire?.message || (summary.fire?.status === 'safe' ? 'Khu vực an toàn' : 'Chưa có bản ghi cảnh báo')}</p>
                    {summary.fire?.created_at && <p className="mt-1 text-[11px] text-[#6B6455]">{formatDate(summary.fire.created_at)}</p>}
                  </div>
                </div>
              </>
            );
          })()}
        </>
      )}
    </>
  );
}
