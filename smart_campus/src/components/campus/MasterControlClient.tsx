'use client';

import { Cpu, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import type { ControlLogResponse, NodesResponse, SystemStatus } from '@/types/campus';

interface MasterData {
  status: SystemStatus;
  nodes: NodesResponse;
  control: ControlLogResponse;
}

export function MasterControlClient() {
  const query = useCampusQuery<MasterData>(['master'], async () => {
    const [status, nodes, control] = await Promise.all([
      api.get<SystemStatus>('/api/system/status'),
      api.get<NodesResponse>('/api/nodes'),
      api.get<ControlLogResponse>('/api/control/log', { limit: 30 }),
    ]);
    return { status, nodes, control };
  });

  if (query.isPending) return <ModuleLoading title="Master & Thiết bị" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { status, nodes, control } = query.data;

  return (
    <>
      <PageHeader
        title="Master & Thiết bị"
        description="Trạng thái ESP32 Master/ Slave, MQTT và lịch sử lệnh điều khiển."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">MQTT Broker</p>
          <p className="mt-2 text-lg font-semibold">{status.mqtt.broker}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {status.mqtt.connected ? 'Da ket noi' : 'Chua ket noi'}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Database</p>
          <p className="mt-2 text-lg font-semibold">{status.database.name}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {status.database.user}@{status.database.host}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Uptime server</p>
          <p className="mt-2 text-lg font-semibold">{formatValue(status.uptime_seconds)} s</p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Dashboard kết nối</p>
          <p className="mt-2 text-lg font-semibold">{formatValue(status.dashboards_connected)}</p>
        </CardContent></Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#6366F1]" />
            Danh sách node ({formatValue(nodes.items.length)})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {nodes.items.length === 0 ? (
            <EmptyState title="Không có node" description="Chưa có ESP32 nào gửi heartbeat về hệ thống." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="text-slate-500 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3">Node</th>
                    <th className="py-2 pr-3">Vai trò</th>
                    <th className="py-2 pr-3">Vị trí</th>
                    <th className="py-2 pr-3">RSSI</th>
                    <th className="py-2 pr-3">Uptime</th>
                    <th className="py-2 pr-3">Free Heap</th>
                    <th className="py-2 pr-3">IP</th>
                    <th className="py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {nodes.items.map((node) => (
                    <tr key={node.node_id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      <td className="py-2 pr-3 font-medium">{node.name}</td>
                      <td className="py-2 pr-3">{node.role}</td>
                      <td className="py-2 pr-3">{node.location || '—'}</td>
                      <td className="py-2 pr-3">{formatValue(node.rssi)} dBm</td>
                      <td className="py-2 pr-3">{formatValue(node.uptime_seconds)} s</td>
                      <td className="py-2 pr-3">{formatValue(node.free_heap)} B</td>
                      <td className="py-2 pr-3">{node.ip_address || '—'}</td>
                      <td className="py-2">
                        <Badge tone={node.status?.toLowerCase() === 'online' ? 'green' : 'red'}>{node.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#6366F1]" />
            Lịch sử lệnh điều khiển
          </CardTitle>
        </CardHeader>
        <CardContent>
          {control.items.length === 0 ? (
            <EmptyState title="Chưa có lệnh" description="Các lệnh gửi xuống thiết bị sẽ hiển thị tại đây." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="text-slate-500 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3">Thời gian</th>
                    <th className="py-2 pr-3">Node</th>
                    <th className="py-2 pr-3">Lệnh</th>
                    <th className="py-2 pr-3">Payload</th>
                    <th className="py-2 pr-3">Nguồn</th>
                    <th className="py-2">Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {control.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(item.issued_at)}</td>
                      <td className="py-2 pr-3">{item.node_id}</td>
                      <td className="py-2 pr-3 font-medium">{item.command}</td>
                      <td className="py-2 pr-3">{typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload ?? {})}</td>
                      <td className="py-2 pr-3">{item.source}</td>
                      <td className="py-2"><Badge tone={item.result === 'ok' || item.result === 'success' ? 'green' : 'slate'}>{item.result}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
