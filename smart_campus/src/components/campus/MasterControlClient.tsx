'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cpu, Download, Eye, EyeOff, Power, Radio, Trash2, X } from 'lucide-react';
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
import { Sticker } from '@/components/shared/Sticker';
import { downloadCsv } from '@/lib/csv';
import type { CampusNode, ControlLogResponse, NodesResponse, SystemStatus } from '@/types/campus';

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
  const [selectedNode, setSelectedNode] = useState<CampusNode | null>(null);
  const [confirmReboot, setConfirmReboot] = useState(false);
  const [rebooting, setRebooting] = useState(false);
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

  const rebootNode = async () => {
    if (!selectedNode) return;
    setRebooting(true);
    setNotice(null);
    try {
      await api.post(`/api/nodes/${encodeURIComponent(selectedNode.node_id)}/command`, {
        cmd: 'reboot',
        reason: 'Khoi dong lai tu Dashboard',
      });
      setNotice(`Đã gửi lệnh khởi động lại tới ${selectedNode.node_id}.`);
    } catch (err) {
      setNotice(toErrorMessage(err));
    } finally {
      setRebooting(false);
      setConfirmReboot(false);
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
        <div className="mb-2.5 flex items-center justify-between gap-2.5 rounded-[12px] border border-[#111111] bg-[#111111] px-4 py-2.5 text-sm font-semibold text-[#F2ECDC]">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-bold underline">
            Đóng
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="metric-label pt-1">MQTT Broker</p>
            <Sticker name="wifi" size={26} idle />
          </div>
          <p className="mt-2 break-all font-mono text-sm font-bold">
            {showInfra ? status.mqtt.broker : maskAddress(status.mqtt.broker)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#6B6455]">
            {status.mqtt.connected ? 'Đã kết nối' : 'Chưa kết nối'}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="metric-label pt-1">Database</p>
            <Sticker name="cpu" size={26} idle />
          </div>
          <p className="mt-2 text-lg font-extrabold">{status.database.name}</p>
          <p className="mt-1 break-all font-mono text-xs text-[#6B6455]">
            {showInfra
              ? `${status.database.user}@${status.database.host}`
              : maskAddress(status.database.host)}
          </p>
        </CardContent></Card>
        <Card><CardContent className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="metric-label pt-1">Uptime server</p>
            <Sticker name="chart" size={26} idle />
          </div>
          <p className="mt-2 text-lg font-extrabold">{formatDuration(status.uptime_seconds)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="metric-label pt-1">Dashboard đang mở</p>
            <Sticker name="robot" size={26} idle />
          </div>
          <p className="mt-2 text-lg font-extrabold">{formatValue(status.dashboards_connected)}</p>
          <p className="mt-1 text-xs font-semibold text-[#6B6455]">phiên WebSocket</p>
        </CardContent></Card>
      </div>

      <Card className="mt-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="cpu" size={20} />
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
                    <tr key={node.node_id} className="cursor-pointer" onClick={() => setSelectedNode(node)} title="Bấm để xem chi tiết node">
                      <td className="font-medium">
                        {node.name}
                        {!node.last_seen && (
                          <span className="ml-2 rounded-full border border-[rgba(17,17,17,.14)] bg-[#FBF8F0] px-1.5 py-0.5 text-[10px] font-bold text-[#6B6455]">
                            chưa kết nối
                          </span>
                        )}
                      </td>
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

      <Card className="mt-2.5">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Sticker name="gear" size={20} />
              Lịch sử lệnh điều khiển
              <span className="text-xs font-semibold text-[#6B6455]">({formatValue(control.items.length)} mục gần nhất)</span>
            </CardTitle>
            {control.items.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadCsv(
                      'lich-su-lenh.csv',
                      ['Thời gian', 'Node', 'Lệnh', 'Payload', 'Nguồn', 'Kết quả'],
                      control.items.map((item) => [
                        formatDate(item.issued_at),
                        item.node_id,
                        COMMAND_LABEL[item.command] ?? item.command,
                        typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload ?? {}),
                        SOURCE_LABEL[item.source] ?? item.source,
                        (RESULT_LABEL[item.result] ?? { label: item.result }).label,
                      ])
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  Xuất CSV
                </Button>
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
              </div>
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

      {selectedNode && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Đóng chi tiết node"
            className="fixed inset-0 bg-[#111111]/40 backdrop-blur-sm"
            onClick={() => setSelectedNode(null)}
          />
          <aside
            role="dialog"
            aria-label={`Chi tiết node ${selectedNode.node_id}`}
            className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-[rgba(17,17,17,.14)] bg-white shadow-[0_0_40px_rgba(17,17,17,.2)]"
          >
            <div className="flex items-center justify-between border-b border-[rgba(17,17,17,.14)] px-5 py-4">
              <div className="min-w-0">
                <p className="metric-label">Chi tiết node</p>
                <h2 className="truncate text-lg font-extrabold">{selectedNode.name}</h2>
                <p className="truncate font-mono text-xs text-[#6B6455]">{selectedNode.node_id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                aria-label="Đóng"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[rgba(17,17,17,.14)] hover:bg-[#FBF8F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={selectedNode.status?.toLowerCase() === 'online' ? 'green' : 'red'} dot>
                  {NODE_STATUS_LABEL[(selectedNode.status || '').toLowerCase()] ?? selectedNode.status}
                </Badge>
                <Badge tone="slate">{ROLE_LABEL[selectedNode.role] ?? selectedNode.role}</Badge>
                {!selectedNode.last_seen && <Badge tone="amber">chưa từng kết nối</Badge>}
              </div>

              <dl className="grid grid-cols-2 gap-2.5">
                {[
                  ['Vị trí', selectedNode.location || '—'],
                  ['Firmware', selectedNode.firmware || '—'],
                  ['IP', selectedNode.ip_address || '—'],
                  ['MAC', selectedNode.mac_address || '—'],
                  ['RSSI', selectedNode.rssi != null ? `${selectedNode.rssi} dBm` : '—'],
                  ['Uptime', formatDuration(selectedNode.uptime_seconds)],
                  ['Free heap', formatBytes(selectedNode.free_heap)],
                  ['Cập nhật lúc', selectedNode.last_seen ? formatDate(selectedNode.last_seen) : '—'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
                    <dt className="metric-label">{label}</dt>
                    <dd className="mt-1 break-all font-mono text-xs font-bold text-[#111111]">{value}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <p className="section-title mb-2">Lệnh gần đây của node</p>
                {control.items.filter((i) => i.node_id === selectedNode.node_id).length === 0 ? (
                  <p className="text-xs font-semibold text-[#6B6455]">Chưa có lệnh nào trong 30 mục gần nhất.</p>
                ) : (
                  <div className="table-shell">
                    <table className="data-table w-full min-w-[420px] text-left">
                      <thead>
                        <tr>
                          <th>Thời gian</th>
                          <th>Lệnh</th>
                          <th>Kết quả</th>
                        </tr>
                      </thead>
                      <tbody>
                        {control.items
                          .filter((i) => i.node_id === selectedNode.node_id)
                          .slice(0, 8)
                          .map((item) => (
                            <tr key={item.id}>
                              <td className="whitespace-nowrap">{formatDate(item.issued_at)}</td>
                              <td>{COMMAND_LABEL[item.command] ?? item.command}</td>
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
              </div>

              <Button
                variant="outline"
                className="w-full border-[#8A2B1B]/50 text-[#8A2B1B] hover:border-[#8A2B1B] hover:bg-[#8A2B1B] hover:text-white"
                disabled={!selectedNode.last_seen}
                onClick={() => setConfirmReboot(true)}
              >
                <Sticker name="flame" size={16} />
                Khởi động lại node
              </Button>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmReboot}
        onClose={() => setConfirmReboot(false)}
        onConfirm={() => void rebootNode()}
        title={`Khởi động lại ${selectedNode?.node_id ?? ''}?`}
        description="Node sẽ nhận lệnh reboot qua MQTT và khởi động lại sau vài giây. Telemetry tạm gián đoạn."
        confirmLabel="Khởi động lại"
        isPending={rebooting}
      />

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
