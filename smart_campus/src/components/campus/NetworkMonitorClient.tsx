'use client';

import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatAgo,
  formatDate,
  formatDuration,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import type { NodesResponse, SystemStatus } from '@/types/campus';
import { DonutChart, TopologyDiagram } from '@/components/viz/Panels';
import { Sticker } from '@/components/shared/Sticker';

type MqttExtra = SystemStatus['mqtt'] & {
  workers?: number;
  queue_backlog?: number;
  handler_ms_avg?: number;
  handler_ms_max?: number;
  lag_ms_avg?: number;
  lag_ms_max?: number;
  dropped?: number;
};

interface NetworkData {
  status: SystemStatus & { mqtt: MqttExtra };
  nodes: NodesResponse;
}

export function NetworkMonitorClient() {
  const query = useCampusQuery<NetworkData>(['network'], async () => {
    const [status, nodes] = await Promise.all([
      api.get<NetworkData['status']>('/api/system/status'),
      api.get<NodesResponse>('/api/nodes'),
    ]);
    return { status, nodes };
  });

  if (query.isPending) return <ModuleLoading title="MQTT & Network Monitoring" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { status, nodes } = query.data;
  const mqtt = status.mqtt;
  const online = nodes.items.filter((n) => n.status.toLowerCase() === 'online').length;
  const gateway = nodes.items.find((n) => n.node_id === 'master');

  const rows: [string, string][] = [
    ['Client ID', mqtt.client_id ?? 'N/A'],
    ['QoS mặc định', String(mqtt.qos ?? 'N/A')],
    ['Bản tin nhận', formatValue(mqtt.received)],
    ['Bản tin gửi', formatValue(mqtt.published)],
    ['Số lần reconnect', formatValue(mqtt.reconnects)],
    ['Lỗi xử lý', formatValue(mqtt.errors)],
    ['Lỗi gần nhất', mqtt.last_error || 'Không có'],
    ['Worker xử lý', mqtt.workers === undefined ? 'N/A' : String(mqtt.workers)],
    ['Hàng đợi xử lý', mqtt.queue_backlog === undefined ? 'N/A' : String(mqtt.queue_backlog)],
    ['Độ trễ xếp hàng TB', mqtt.lag_ms_avg === undefined ? 'N/A' : `${mqtt.lag_ms_avg} ms`],
    ['Xử lý TB mỗi bản tin', mqtt.handler_ms_avg === undefined ? 'N/A' : `${mqtt.handler_ms_avg} ms`],
    ['Bản tin bị bỏ', mqtt.dropped === undefined ? 'N/A' : String(mqtt.dropped)],
  ];

  return (
    <>
      <PageHeader
        title="MQTT & Network Monitoring"
        description="Giám sát kết nối MQTT broker, đường truyền dữ liệu và trạng thái kết nối các node. Chỉ đọc — không thay đổi broker, topic hay kết nối."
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

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label flex items-center gap-1.5">
            {mqtt.connected ? (
              <Wifi className="h-3.5 w-3.5 text-[#1F7A4D]" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-[#8A2B1B]" />
            )}
            MQTT Broker
          </p>
          <p className={`metric-value mt-1.5 text-[24px] ${mqtt.connected ? 'text-[#1F7A4D]' : 'text-[#8A2B1B]'}`}>
            {mqtt.connected ? 'Đã kết nối' : 'Mất kết nối'}
          </p>
          <p className="mt-1 truncate text-[11px] text-[#6B6455]" title={mqtt.broker}>
            {mqtt.broker}
          </p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Node trực tuyến</p>
          <p className="metric-value mt-1.5">
            {online}/{nodes.items.length}
          </p>
          <p className="mt-1 text-[11px] text-[#6B6455]">Theo heartbeat hiện có</p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">WebSocket Dashboard</p>
          <p className="metric-value mt-1.5">{formatValue(status.dashboards_connected)}</p>
          <p className="mt-1 text-[11px] text-[#6B6455]">Phiên đang mở</p>
        </div>
        <div className="rounded-[16px] border border-[rgba(17,17,17,.12)] bg-white p-4">
          <p className="metric-label">Gateway (master)</p>
          <p
            className={`metric-value mt-1.5 text-[24px] ${
              gateway?.status?.toLowerCase() === 'online' ? 'text-[#1F7A4D]' : 'text-[#8A2B1B]'
            }`}
          >
            {gateway ? (gateway.status.toLowerCase() === 'online' ? 'Trực tuyến' : 'Ngoại tuyến') : 'N/A'}
          </p>
          <p className="mt-1 text-[11px] text-[#6B6455]">{gateway ? formatAgo(gateway.last_seen) : 'Chưa có dữ liệu'}</p>
        </div>
      </div>

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="wifi" size={20} />
              Sơ đồ kết nối hệ thống
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TopologyDiagram
              nodes={{ online, total: nodes.items.length }}
              mqttOnline={mqtt.connected}
              dbOk
              wsOk={status.dashboards_connected > 0}
              gatewayOnline={gateway?.status?.toLowerCase() === 'online'}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="chart" size={20} />
              Thiết bị trực tuyến / ngoại tuyến
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart
              data={[
                { label: 'Online', value: online, color: '#1F7A4D' },
                { label: 'Offline', value: nodes.items.length - online, color: '#8A2B1B' },
              ]}
              centerLabel="node"
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Thông số kết nối MQTT</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-2.5 border-b border-[rgba(17,17,17,.08)] pb-2">
                  <dt className="shrink-0 text-[#6B6455]">{label}</dt>
                  <dd className="break-all text-right font-semibold text-[#111111]">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kết nối node &amp; hạ tầng</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="space-y-2">
              {nodes.items.map((node) => {
                const isOnline = node.status.toLowerCase() === 'online';
                return (
                  <div
                    key={node.node_id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(17,17,17,.12)] px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-semibold">{node.name || node.node_id}</p>
                      <p className="text-[11px] text-[#6B6455]">
                        {node.ip_address || 'N/A'} • RSSI {node.rssi === null ? 'N/A' : node.rssi} • {formatAgo(node.last_seen)}
                      </p>
                    </div>
                    <Badge tone={isOnline ? 'green' : 'red'} dot>
                      {isOnline ? 'Online' : 'Offline'}
                    </Badge>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
                <p className="metric-label">Backend</p>
                <p className="mt-1 text-sm font-bold">Đang chạy</p>
                <p className="text-[11px] text-[#6B6455]">Uptime {formatDuration(status.uptime_seconds)}</p>
              </div>
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
                <p className="metric-label">Database (TiDB)</p>
                <p className="mt-1 text-sm font-bold">{status.database.name}</p>
                <p className="break-all text-[11px] text-[#6B6455]">{status.database.host}</p>
              </div>
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3 sm:col-span-2">
                <p className="metric-label">ESP-NOW Peer Status</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#4A4638]">
                  Chưa có API trả trạng thái peer ESP-NOW từ gateway — hiển thị N/A (không tạo dữ liệu giả).
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#6B6455]">Thời điểm server: {formatDate(status.server_time)}</p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
