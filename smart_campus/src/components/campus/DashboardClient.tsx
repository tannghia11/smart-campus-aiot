'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, BellRing, CarFront, Cpu, GraduationCap, Leaf, Waves, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  StatCard,
  formatAgo,
  formatDate,
  formatValue,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
import { RadialGauge, SemiCircularGauge } from '@/components/viz/Gauge';
import { DonutChart, EventTimeline, TopologyDiagram } from '@/components/viz/Panels';
import type { WorkspaceModuleId } from '@/lib/workspace';
import type {
  AlertsResponse,
  ClassroomState,
  GardenSummary,
  NodesResponse,
  ParkingSummary,
  PoolSummary,
  SystemStatus,
} from '@/types/campus';

interface DashboardData {
  status: SystemStatus;
  nodes: NodesResponse;
  parking: ParkingSummary;
  pool: PoolSummary;
  classroom: ClassroomState;
  garden?: GardenSummary;
  alerts: AlertsResponse;
}

const NODE_IDS = ['master', 'classroom_a101', 'garden-01', 'parking-01', 'parking-02', 'pool-01'] as const;

/** Khoi loi cua 1 vung khi backend khong tra ve duoc. */
type DashboardBlockError = { error: string };

function isBlockError(block: unknown): block is DashboardBlockError {
  return !!block && typeof block === 'object' && typeof (block as { error?: unknown }).error === 'string';
}

function levelTone(level: string): 'red' | 'amber' | 'sky' {
  if (level.toLowerCase() === 'critical') return 'red';
  if (level.toLowerCase() === 'warning') return 'amber';
  return 'sky';
}

export function DashboardClient({
  onNavigate,
  wsConnected,
}: {
  onNavigate: (module: WorkspaceModuleId) => void;
  wsConnected: boolean;
}) {
  // 1 request duy nhat: backend chay 7 khoi song song (~0.5s) thay vi 7 request
  // rieng tu trinh duyet (moi request 1 ket noi TLS + CORS = ~2.5-3s).
  const dashboardQ = useQuery<DashboardData>({
    queryKey: ['campus', 'dashboard'],
    queryFn: () => api.get('/api/dashboard'),
    staleTime: 30_000,
    refetchInterval: 15_000,
  });

  if (dashboardQ.isPending) return <ModuleLoading title="Tổng quan Campus" />;
  if (dashboardQ.isError && !dashboardQ.data) {
    return <ModuleError message={toErrorMessage(dashboardQ.error)} onRetry={() => void dashboardQ.refetch()} />;
  }

  const raw = dashboardQ.data;
  const status = isBlockError(raw?.status) ? undefined : raw?.status;
  const nodes = isBlockError(raw?.nodes) ? undefined : raw?.nodes;
  const parking = isBlockError(raw?.parking) ? undefined : raw?.parking;
  const pool = isBlockError(raw?.pool) ? undefined : raw?.pool;
  const classroom = isBlockError(raw?.classroom) ? undefined : raw?.classroom;
  const garden = isBlockError(raw?.garden) ? undefined : raw?.garden;
  const alerts = isBlockError(raw?.alerts) ? undefined : raw?.alerts;
  const gardenZone = garden?.zones.find((z) => z.node_id === 'garden-01') ?? garden?.zones[0];
  const gardenLatest = gardenZone?.latest ?? null;
  const gardenSoil = gardenLatest?.soil_moisture ?? null;
  const gardenWater = gardenLatest?.water_level ?? null;
  const gardenPump = (gardenZone?.pump_state ?? 'off').toLowerCase() === 'on';
  const gardenSubtitle = gardenZone
    ? `Nước ${formatValue(gardenWater, 0)}% • Bơm ${gardenPump ? 'ON' : 'OFF'} • ${gardenZone.mode === 'manual' ? 'Thủ công' : 'Tự động'}`
    : 'Chưa có dữ liệu vườn';

  return (
    <>
      <PageHeader
        title="Tổng quan Campus"
        description="Trạng thái toàn hệ thống AIoT, thiết bị ESP32 và luồng dữ liệu realtime."
        action={
          <Badge tone={wsConnected ? 'green' : 'red'}>
            {wsConnected ? <Wifi className="mr-1 h-3 w-3" /> : <WifiOff className="mr-1 h-3 w-3" />}
            {wsConnected ? 'WebSocket đã kết nối' : 'WebSocket chưa kết nối'}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="ESP32 Online"
          value={`${formatValue(status?.nodes_online ?? 0)}/${formatValue(status?.nodes_total ?? 0)}`}
          onOpen={() => onNavigate('master-control')}
          icon={Cpu}
          accent="#111111"
          subtitle={`MQTT ${status?.mqtt.connected ? 'đang kết nối' : 'mất kết nối'}`}
          progress={status?.nodes_total ? ((status.nodes_online ?? 0) / status.nodes_total) * 100 : 0}
        />
        <StatCard
          label="Xe trong bãi"
          value={formatValue(parking?.inside_now ?? 0)}
          onOpen={() => onNavigate('parking')}
          icon={CarFront}
          accent="#4A4638"
          subtitle={`Sức chứa ${formatValue(parking?.capacity ?? 0)} chỗ`}
          progress={parking?.capacity ? ((parking.inside_now ?? 0) / parking.capacity) * 100 : 0}
        />
        <StatCard
          label="Lượt vào hồ hôm nay"
          value={formatValue(pool?.entries_today ?? 0)}
          onOpen={() => onNavigate('swimming-pool')}
          icon={Waves}
          accent="#111111"
          subtitle={`Hồ bơi trung tâm • ${formatValue(pool?.granted_today ?? 0)} lượt hợp lệ`}
        />
        <StatCard
          label="Lớp học A101"
          value={classroom?.status ?? '—'}
          onOpen={() => onNavigate('classroom')}
          icon={GraduationCap}
          accent="#4A4638"
          subtitle={`${classroom?.subject ?? '--'} • ${classroom?.students ?? '--'}`}
        />
        <StatCard
          label="Vườn thông minh"
          value={gardenSoil != null ? `${formatValue(gardenSoil, 0)}%` : '—'}
          onOpen={() => onNavigate('garden')}
          icon={Leaf}
          accent="#111111"
          subtitle={gardenSubtitle}
          progress={gardenSoil ?? undefined}
        />
        <StatCard
          label="Cảnh báo chưa xác nhận"
          value={formatValue(alerts?.counts.unacknowledged ?? 0)}
          onOpen={() => onNavigate('alerts')}
          icon={BellRing}
          accent="#8A2B1B"
          subtitle={`${formatValue(alerts?.counts.critical ?? 0)} critical • ${formatValue(alerts?.counts.warning ?? 0)} warning`}
        />
      </div>

      

            <div className="mb-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="cpu" size={20} />
              Tình trạng thiết bị
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2.5">
            <RadialGauge
              value={status?.nodes_total ? ((status.nodes_online ?? 0) / status.nodes_total) * 100 : 0}
              size={116}
              label="Tỉ lệ online"
            />
            <div className="space-y-1.5 text-[12px]">
              <p className="font-bold text-[#111111]">
                Online: <span className="text-[#1F7A4D]">{formatValue(status?.nodes_online ?? 0)}</span>
              </p>
              <p className="font-bold text-[#111111]">
                Offline: <span className="text-[#8A2B1B]">{formatValue(Math.max(0, (status?.nodes_total ?? 0) - (status?.nodes_online ?? 0)))}</span>
              </p>
              <p className="font-semibold text-[#6B6455]">Tổng: {formatValue(status?.nodes_total ?? 0)} node</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="car" size={20} />
              Công suất bãi xe
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2.5">
            <SemiCircularGauge
              value={parking?.occupancy_pct ?? null}
              min={0}
              max={100}
              unit="%"
              label="Tỷ lệ sử dụng"
              size={150}
              thresholds={[{ at: 70, color: '#B7791F' }, { at: 90, color: '#8A2B1B' }]}
            />
            <div className="space-y-1.5 text-[12px]">
              <p className="font-bold text-[#111111]">Trong bãi: {formatValue(parking?.inside_now ?? 0)}</p>
              <p className="font-semibold text-[#6B6455]">Sức chứa: {formatValue(parking?.capacity ?? 0)} chỗ</p>
              <p className="font-semibold text-[#6B6455]">Vào/ra hôm nay: {formatValue(parking?.entries_today ?? 0)}/{formatValue(parking?.exits_today ?? 0)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="wifi" size={20} />
              Phân bố thiết bị theo khu vực
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const rollup: Record<string, { label: string; color: string }> = {
                master: { label: 'Gateway', color: '#111111' },
                garden: { label: 'Garden', color: '#1F7A4D' },
                classroom: { label: 'Classroom', color: '#4C6BE8' },
                parking: { label: 'Parking', color: '#B7791F' },
                pool: { label: 'Pool', color: '#2FA6E0' },
                expansion: { label: 'Khác', color: '#8A8371' },
              };
              const counts: Record<string, number> = {};
              for (const node of nodes?.items ?? []) {
                const key = rollup[node.role] ? node.role : 'expansion';
                counts[key] = (counts[key] ?? 0) + 1;
              }
              const data = Object.entries(counts).map(([role, value]) => ({
                label: rollup[role].label,
                value,
                color: rollup[role].color,
              }));
              if (data.length === 0) {
                return <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu thiết bị.</p>;
              }
              return <DonutChart data={data} centerLabel="node" />;
            })()}
          </CardContent>
        </Card>
      </div>

      <Card className="mb-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#0F6E6E]" />
            System Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
            {[
              { label: 'Backend FastAPI', ok: true, note: status ? 'Đang phản hồi' : 'Chưa có dữ liệu' },
              { label: 'MQTT Broker', ok: status?.mqtt.connected === true, note: status?.mqtt.connected ? `${status.mqtt.received} tin nhận` : 'Mất kết nối' },
              { label: 'Database TiDB', ok: status?.nodes_total !== undefined, note: status?.database.name ?? 'N/A' },
              { label: 'WebSocket', ok: wsConnected, note: wsConnected ? `${status?.dashboards_connected ?? 0} phiên` : 'Chưa kết nối' },
              {
                label: 'Gateway (master)',
                ok: (nodes?.items ?? []).find((n) => n.node_id === 'master')?.status?.toLowerCase() === 'online',
                note: formatAgo((nodes?.items ?? []).find((n) => n.node_id === 'master')?.last_seen),
              },
            ].map((item) => (
              <div key={item.label} className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="metric-label">{item.label}</p>
                  <span
                    aria-hidden
                    className={`h-2 w-2 rounded-full ${item.ok ? 'bg-[#1F7A4D]' : 'bg-[#8A2B1B]'}`}
                  />
                </div>
                <p className={`mt-1.5 text-sm font-extrabold ${item.ok ? 'text-[#1F7A4D]' : 'text-[#8A2B1B]'}`}>
                  {item.ok ? 'Hoạt động' : 'Kiểm tra'}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[#6B6455]">{item.note}</p>
              </div>
            ))}
          </div>
          <div className="mt-2.5 rounded-[12px] border border-[rgba(17,17,17,.10)] bg-[#FBF8F0] p-3">
            <p className="mb-2 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#6B6455]">
              Sơ đồ kết nối hệ thống
            </p>
            <TopologyDiagram
              nodes={{ online: status?.nodes_online ?? 0, total: status?.nodes_total ?? 0 }}
              mqttOnline={status?.mqtt.connected === true}
              dbOk
              wsOk={wsConnected}
              gatewayOnline={
                (nodes?.items ?? []).find((n) => n.node_id === 'master')?.status?.toLowerCase() === 'online'
              }
            />
          </div>
        </CardContent>
      </Card>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#111111]" />
              Trạng thái {NODE_IDS.length} thiết bị ESP32
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {NODE_IDS.map((id) => {
              const node = (nodes?.items ?? []).find((item) => item.node_id === id);
              const online = node?.status?.toLowerCase() === 'online';
              return (
                <div
                  key={id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-medium">{node?.name ?? id}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {node?.location ?? 'Chưa đăng ký'} • RSSI {formatValue(node?.rssi)} • {formatAgo(node?.last_seen)}
                    </p>
                  </div>
                  <Badge tone={online ? 'green' : 'red'}>{online ? 'Online' : 'Offline'}</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#8A2B1B]" />
              Cảnh báo gần đây
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(alerts?.items?.length ?? 0) === 0 ? (
              <EmptyState title="Không có cảnh báo" description="Hệ thống đang hoạt động ổn định." />
            ) : (
              <EventTimeline
                items={(alerts?.items ?? []).map((alert) => ({
                  title: `${alert.level.toUpperCase()} · ${alert.message}`,
                  time: formatDate(alert.created_at),
                  detail: `${alert.subsystem} • ${alert.node_id}`,
                  tone: alert.level.toLowerCase() === 'critical' ? 'red' : alert.level.toLowerCase() === 'warning' ? 'amber' : 'teal',
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-2.5">
        <CardHeader>
          <CardTitle>Truy cập nhanh</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
            {([
              { id: 'parking', label: 'Smart Parking', sticker: 'car', hint: 'Bãi xe RFID' },
              { id: 'swimming-pool', label: 'Smart Pool', sticker: 'drop', hint: 'Hồ bơi & vòi sen' },
              { id: 'garden', label: 'Smart Garden', sticker: 'leaf', hint: 'Tưới & cảm biến' },
              { id: 'classroom', label: 'Smart Classroom', sticker: 'grade', hint: 'Phòng A101' },
              { id: 'alerts', label: 'Cảnh báo', sticker: 'bell', hint: 'Trung tâm cảnh báo' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex items-center gap-2.5 rounded-[14px] border border-[rgba(17,17,17,.14)] bg-[#FBF8F0] px-3.5 py-3 text-left transition-[transform,border-color,box-shadow,background-color] duration-150 hover:-translate-y-0.5 hover:border-[#111111] hover:bg-white hover:shadow-[0_6px_18px_rgba(17,17,17,.08)] active:translate-y-0 active:scale-[.97]"
              >
                <Sticker name={item.sticker} size={34} idle />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-extrabold text-[#111111]">{item.label}</span>
                  <span className="block truncate text-[11px] font-semibold text-[#6B6455]">{item.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
