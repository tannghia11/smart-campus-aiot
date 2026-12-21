'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cpu, Eye, EyeOff, Radio, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import {
  ModuleError,
  ModuleLoading,
  formatBytes,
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

const ROLE_LABEL: Record<string, string> = {
  master: 'Gateway',
  parking: 'Bãi xe',
  pool: 'Hồ bơi',
  garden: 'Vườn',
  expansion: 'Mở rộng',
};
const NODE_STATUS_LABEL: Record<string, string> = { online: 'Trực tuyến', offline: 'Ngoại tuyến' };
const RESULT_LABEL: Record<string, { label: string; tone: 'green' | 'red' | 'slate' }> = {
  ok: { label: 'Thành công', tone: 'green' },
  success: { label: 'Thành công', tone: 'green' },
  sent: { label: 'Đã gửi', tone: 'slate' },
  failed: { label: 'Thất bại', tone: 'red' },
};
const SOURCE_LABEL: Record<string, string> = {
  dashboard: 'Giao diện',
  voice_assistant: 'Giọng nói',
  'auto-irrigation': 'Tưới tự động',
  ai_assistant: 'Trợ lý AI',
  master: 'Hệ thống',
};
const COMMAND_LABEL: Record<string, string> = {
  pump: 'Máy bơm',
  fan: 'Quạt',
  light: 'Đèn',
  door: 'Cửa',
  mode: 'Chế độ',
  gate: 'Barie / cổng',
  sprayer: 'Vòi phun',
  config: 'Cấu hình',
  reboot: 'Khởi động lại',
};

function shortPayload(payload: string | Record<string, unknown> | null): string {
  if (payload === null || payload === undefined) return '—';
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

interface MasterData {
  status: SystemStatus;
  nodes: NodesResponse;
  control: ControlLogResponse;
}

export function MasterControlClient() {
  const queryClient = useQueryClient();
  const [showInfra, setShowInfra] = useState(false);
  const [confirmClearLog, setConfirmClearLog] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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

  const clearControlLog = async () => {
    setClearing(true);
    setNotice(null);
    try {
      const res = await api.delete<{ deleted: number }>('/api/control/log');
      setNotice(`Đã xóa ${res.deleted} lệnh điều khiển.`);
      await queryClient.invalidateQueries({ queryKey: ['campus'] });
    } catch (err) {
      setNotice(toErrorMessage(err));
    } finally {
      setClearing(false);
      setConfirmClearLog(false);
    }
  };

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

      {notice && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-[12px] border border-[#111111] bg-[#111111] px-4 py-2.5 text-sm font-semibold text-[#F2ECDC]">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-bold underline">
            Đóng
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5">
          <p className="metric-label">MQTT Broker</p>
          <p className="mt-2 break-all font-mono text-sm font-bold">
            {showInfra ? status.mqtt.broker : maskAddress(status.mqtt.broker)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#6B6455]">
            {status.mqtt.connected ? 'Đã kết nối' : 'Chưa kết nối'}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-5">
          <p className="metric-label">Database</p>
          <p className="mt-2 text-lg font-extrabold">{status.database.name}</p>
          <p className="mt-1 break-all font-mono text-xs text-[#6B6455]">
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
          <p className="mt-1 text-xs font-semibold text-[#6B6455]">phiên WebSocket</p>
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
                      <td>{ROLE_LABEL[node.role] ?? node.role}</td>
                      <td>{node.location || '—'}</td>
                      <td>{formatValue(node.rssi)} dBm</td>
                      <td>{formatDuration(node.uptime_seconds)}</td>
                      <td>{formatBytes(node.free_heap)}</td>
                      <td>{node.ip_address || '—'}</td>
                      <td>
                        <Badge tone={node.status?.toLowerCase() === 'online' ? 'green' : 'red'} dot>
                          {NODE_STATUS_LABEL[(node.status || '').toLowerCase()] ?? node.status}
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

      <Card className="mt-4">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#111111]" />
              Lịch sử lệnh điều khiển
              <span className="text-xs font-semibold text-[#6B6455]">({formatValue(control.items.length)} mục gần nhất)</span>
            </CardTitle>
            {control.items.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="border-[#8A2B1B]/50 text-[#8A2B1B] hover:border-[#8A2B1B] hover:bg-[#8A2B1B] hover:text-white"
                disabled={clearing}
                onClick={() => setConfirmClearLog(true)}
              >
                <Trash2 className="h-4 w-4" />
                Xóa tất cả
              </Button>
            )}
          </div>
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
                      <td className="font-medium">{COMMAND_LABEL[item.command] ?? item.command}</td>
                      <td className="max-w-[260px] truncate font-mono text-[11.5px]" title={typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload ?? {})}>
                        {shortPayload(item.payload)}
                      </td>
                      <td>{SOURCE_LABEL[item.source] ?? item.source}</td>
                      <td>
                        <Badge tone={(RESULT_LABEL[item.result] ?? { tone: 'slate' }).tone}>
                          {(RESULT_LABEL[item.result] ?? { label: item.result }).label}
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

      <ConfirmDialog
        open={confirmClearLog}
        onClose={() => setConfirmClearLog(false)}
        onConfirm={() => void clearControlLog()}
        title="Xóa tất cả lịch sử lệnh?"
        description="Toàn bộ lịch sử lệnh điều khiển sẽ bị xóa khỏi cơ sở dữ liệu. Hành động này không thể hoàn tác."
        confirmLabel="Xóa tất cả"
        isPending={clearing}
      />
    </>
  );
}
