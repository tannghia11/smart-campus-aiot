'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, BellRing, CarFront, Cpu, GraduationCap, Leaf, Waves, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AIAssistantPanel } from '@/components/campus/AIAssistantPanel';
import { EmptyState } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  StatCard,
  formatDate,
  formatValue,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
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

const NODE_IDS = ['master', 'parking-01', 'pool-01', 'garden-01', 'classroom_a101'] as const;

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="ESP32 Online"
          value={`${formatValue(status?.nodes_online ?? 0)}/${formatValue(status?.nodes_total ?? 0)}`}
          onOpen={() => onNavigate('master-control')}
          icon={Cpu}
          accent="#111111"
          subtitle={`MQTT ${status?.mqtt.connected ? 'online' : 'offline'} • ${status?.mqtt.broker ?? '--'}`}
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
          subtitle={`${formatValue(pool?.small_today ?? 0)} hồ nhỏ • ${formatValue(pool?.large_today ?? 0)} hồ lớn`}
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

      <div className="mt-6">
        <AIAssistantPanel />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#111111]" />
              Trạng thái 5 thiết bị ESP32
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
                      {node?.location ?? 'Chưa đăng ký'} • RSSI {formatValue(node?.rssi)}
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
              <div className="space-y-2">
                {(alerts?.items ?? []).map((alert) => (
                  <div key={alert.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={levelTone(alert.level)}>{alert.level}</Badge>
                      <span className="text-[11px] text-slate-400">{formatDate(alert.created_at)}</span>
                    </div>
                    <p className="mt-2 text-sm">{alert.message}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {alert.subsystem} • {alert.node_id}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Truy cập nhanh</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onNavigate('parking')}>Smart Parking</Button>
          <Button variant="outline" onClick={() => onNavigate('swimming-pool')}>Smart Swimming Pool</Button>
          <Button variant="outline" onClick={() => onNavigate('garden')}>Smart Garden</Button>
          <Button variant="outline" onClick={() => onNavigate('classroom')}>Smart Classroom</Button>
          <Button variant="outline" onClick={() => onNavigate('alerts')}>Trung tâm Cảnh báo</Button>
        </CardContent>
      </Card>
    </>
  );
}
