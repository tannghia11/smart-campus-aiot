'use client';

import { useState } from 'react';
import { Cpu, Eye, EyeOff, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import {
  ModuleError,
  ModuleLoading,
  formatDate,
  formatDuration,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import type { ControlLogResponse, NodesResponse, SystemStatus } from '@/types/campus';

/** Che bot thong tin ha tang (broker/host DB) — chi hien day du khi bam "Hien chi tiet ky thuat". */
function maskAddress(value: string | null | undefined): string {
  if (!value) return '—';
  const text = String(value);
  if (text.length <= 12) return '••••••';
  return `${text.slice(0, 4)}••••••${text.slice(-6)}`;
}

interface MasterData {
  status: SystemStatus;
  nodes: NodesResponse;
  control: ControlLogResponse;
}

export function MasterControlClient() {
  const [showInfra, setShowInfra] = useState(false);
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
        description="Trạng thái gateway trung tâm, kết nối MQTT, các node ESP32 và lịch sử lệnh điều khiển."
        action={
          <Button variant="outline" size="sm" onClick={() => setShowInfra((v) => !v)}>
            {showInfra ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showInfra ? 'Ẩn thông tin kỹ thuật' : 'Hiện thông tin kỹ thuật'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5">
          <p className="metric-label">MQTT Broker</p>
          <p className="mt-2 break-all font-mono text-sm font-bold">
            {showInfra ? status.mqtt.broker : maskAddress(status.mqtt.broker)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#8A8371]">
            {status.mqtt.connected ? 'Đã kết nối' : 'Chưa kết nối'}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="metric-label">Database</p>
          <p className="mt-2 text-lg font-extrabold">{status.database.name}</p>
          <p className="mt-1 break-all font-mono text-xs text-[#8A8371]">
            {showInfra
              ? `${status.database.user}@${status.database.host}`
              : maskAddress(status.database.host)}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="metric-label">Uptime server</p>
          <p className="mt-2 text-lg font-extrabold">{formatDuration(status.uptime_seconds)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="metric-label">Dashboard đang mở</p>
          <p className="mt-2 text-lg font-extrabold">{formatValue(status.dashboards_connected)}</p>
          <p className="mt-1 text-xs font-semibold text-[#8A8371]">phiên WebSocket</p>
        </CardContent></Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#111111]" />
            Danh sách node ({formatValue(nodes.items.length)})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {nodes.items.length === 0 ? (
            <EmptyState title="Không có node" description="Chưa có ESP32 nào gửi heartbeat về hệ thống." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[900px] text-left">
                <thead>
                  <tr>
                    <th>Node</th>
                    <th>Vai trò</th>
                    <th>Vị trí</th>
                    <th>RSSI</th>
                    <th>Uptime</th>
                    <th>Free Heap</th>
                    <th>IP</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {nodes.items.map((node) => (
                    <tr key={node.node_id}>
                      <td className="font-medium">{node.name}</td>
                      <td>{node.role}</td>
                      <td>{node.location || '—'}</td>
                      <td>{formatValue(node.rssi)} dBm</td>
                      <td>{formatValue(node.uptime_seconds)} s</td>
                      <td>{formatValue(node.free_heap)} B</td>
                      <td>{node.ip_address || '—'}</td>
                      <td>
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
            <Radio className="h-4 w-4 text-[#111111]" />
            Lịch sử lệnh điều khiển
          </CardTitle>
        </CardHeader>
        <CardContent>
          {control.items.length === 0 ? (
            <EmptyState title="Chưa có lệnh" description="Các lệnh gửi xuống thiết bị sẽ hiển thị tại đây." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[700px] text-left">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Node</th>
                    <th>Lệnh</th>
                    <th>Payload</th>
                    <th>Nguồn</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {control.items.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap">{formatDate(item.issued_at)}</td>
                      <td>{item.node_id}</td>
                      <td className="font-medium">{item.command}</td>
                      <td>{typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload ?? {})}</td>
                      <td>{item.source}</td>
                      <td><Badge tone={item.result === 'ok' || item.result === 'success' ? 'green' : 'slate'}>{item.result}</Badge></td>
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
