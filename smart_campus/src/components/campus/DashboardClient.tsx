'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, BellRing, CarFront, Cpu, GraduationCap, Waves, Wifi, WifiOff } from 'lucide-react';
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
  alerts: AlertsResponse;
}

const NODE_IDS = ['master', 'parking-01', 'pool-01', 'garden-01', 'classroom_a101'] as const;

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
  const statusQ = useQuery<SystemStatus>({ queryKey: ['campus', 'dashboard', 'status'], queryFn: () => api.get('/api/system/status'), staleTime: 30_000 });
  const nodesQ = useQuery<NodesResponse>({ queryKey: ['campus', 'dashboard', 'nodes'], queryFn: () => api.get('/api/nodes'), staleTime: 30_000 });
  const parkingQ = useQuery<ParkingSummary>({ queryKey: ['campus', 'dashboard', 'parking'], queryFn: () => api.get('/api/parking/summary'), staleTime: 30_000 });
  const poolQ = useQuery<PoolSummary>({ queryKey: ['campus', 'dashboard', 'pool'], queryFn: () => api.get('/api/pool/summary'), staleTime: 30_000 });
  const classroomQ = useQuery<ClassroomState>({ queryKey: ['campus', 'dashboard', 'classroom'], queryFn: () => api.classroom.get('A101'), staleTime: 30_000 });
  const alertsQ = useQuery<AlertsResponse>({ queryKey: ['campus', 'dashboard', 'alerts'], queryFn: () => api.get('/api/alerts', { limit: 5 }), staleTime: 30_000 });

  const queries = [statusQ, nodesQ, parkingQ, poolQ, classroomQ, alertsQ];
  const hasAnyData = queries.some((q) => q.data);
  const firstError = queries.find((q) => q.isError)?.error;

  if (!hasAnyData && queries.some((q) => q.isPending)) return <ModuleLoading title="Tổng quan Campus" />;
  if (firstError && !hasAnyData) {
    return <ModuleError message={toErrorMessage(firstError)} onRetry={() => { void statusQ.refetch(); void nodesQ.refetch(); void parkingQ.refetch(); void poolQ.refetch(); void classroomQ.refetch(); void alertsQ.refetch(); }} />;
  }

  const status = statusQ.data;
  const nodes = nodesQ.data;
  const parking = parkingQ.data;
  const pool = poolQ.data;
  const classroom = classroomQ.data;
  const alerts = alertsQ.data;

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="ESP32 Online"
          value={`${formatValue(status?.nodes_online ?? 0)}/${formatValue(status?.nodes_total ?? 0)}`}
          onOpen={() => onNavigate('master-control')}
          icon={Cpu}
          accent="#6366F1"
          subtitle={`MQTT ${status?.mqtt.connected ? 'online' : 'offline'} • ${status?.mqtt.broker ?? '--'}`}
          progress={status?.nodes_total ? ((status.nodes_online ?? 0) / status.nodes_total) * 100 : 0}
        />
        <StatCard
          label="Xe trong bãi"
          value={formatValue(parking?.inside_now ?? 0)}
          onOpen={() => onNavigate('parking')}
          icon={CarFront}
          accent="#0EA5E9"
          subtitle={`Sức chứa ${formatValue(parking?.capacity ?? 0)} chỗ`}
          progress={parking?.capacity ? ((parking.inside_now ?? 0) / parking.capacity) * 100 : 0}
        />
        <StatCard
          label="Lượt vào hồ hôm nay"
          value={formatValue(pool?.entries_today ?? 0)}
          onOpen={() => onNavigate('swimming-pool')}
          icon={Waves}
          accent="#22C55E"
          subtitle={`${formatValue(pool?.small_today ?? 0)} hồ nhỏ • ${formatValue(pool?.large_today ?? 0)} hồ lớn`}
        />
        <StatCard
          label="Lớp học A101"
          value={classroom?.status ?? '—'}
          onOpen={() => onNavigate('classroom')}
          icon={GraduationCap}
          accent="#A855F7"
          subtitle={`${classroom?.subject ?? '--'} • ${classroom?.students ?? '--'}`}
        />
        <StatCard
          label="Cảnh báo chưa xác nhận"
          value={formatValue(alerts?.counts.unacknowledged ?? 0)}
          onOpen={() => onNavigate('alerts')}
          icon={BellRing}
          accent="#EF4444"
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
              <Activity className="h-4 w-4 text-[#6366F1]" />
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
              <BellRing className="h-4 w-4 text-[#EF4444]" />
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
