'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cpu, RefreshCw, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/Feedback';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatAgo,
  formatBytes,
  formatDate,
  formatDuration,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { subscribeCampusEvent } from '@/hooks/useCampusWebSocket';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
import type { CampusNode, NodesResponse } from '@/types/campus';
import { RadialGauge } from '@/components/viz/Gauge';
import { DonutChart, TopologyDiagram } from '@/components/viz/Panels';

const GROUP_LABEL: Record<string, string> = {
  master: 'Gateway',
  garden: 'Smart Garden',
  classroom: 'Smart Classroom',
  parking: 'Smart Parking',
  pool: 'Smart Swimming Pool',
  expansion: 'Mở rộng',
};

const GROUP_ORDER = ['all', 'Gateway', 'Smart Garden', 'Smart Classroom', 'Smart Parking', 'Smart Swimming Pool', 'Mở rộng'];

export function IoTDevicesClient() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('all');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<CampusNode | null>(null);

  const query = useCampusQuery<NodesResponse>(['devices'], '/api/nodes');

  // dong bo realtime khi co heartbeat/trang thai node (khong mo ket noi moi)
  useEffect(
    () =>
      subscribeCampusEvent((type) => {
        if (type === 'node.status') {
          void queryClient.invalidateQueries({ queryKey: ['campus', 'devices'] });
        }
      }),
    [queryClient]
  );

  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((node) => {
      const grp = GROUP_LABEL[node.role] ?? node.role;
      if (group !== 'all' && grp !== group) return false;
      const isOnline = node.status.toLowerCase() === 'online';
      if (status === 'online' && !isOnline) return false;
      if (status === 'offline' && isOnline) return false;
      if (!q) return true;
      return (
        node.node_id.toLowerCase().includes(q) ||
        (node.name ?? '').toLowerCase().includes(q) ||
        (node.mac_address ?? '').toLowerCase().includes(q) ||
        (node.ip_address ?? '').toLowerCase().includes(q) ||
        (node.firmware ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, search, group, status]);

  if (query.isPending) return <ModuleLoading title="Thiết bị (Device Registry)" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const onlineCount = items.filter((n) => n.status.toLowerCase() === 'online').length;

  return (
    <>
      <PageHeader
        title="Thiết bị (Device Registry)"
        description="Danh sách thiết bị IoT của campus: định danh node_id, nhóm khu vực, kết nối, firmware và thông tin phần cứng."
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

      <div className="mb-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="cpu" size={20} />
              Tổng quan thiết bị
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2.5">
            <RadialGauge
              value={items.length ? (onlineCount / items.length) * 100 : 0}
              size={112}
              label="Tỉ lệ online"
            />
            <div className="space-y-1 text-[12px]">
              <p className="font-bold text-[#111111]">Tổng: {formatValue(items.length)} node</p>
              <p className="font-bold text-[#1F7A4D]">Trực tuyến: {formatValue(onlineCount)}</p>
              <p className="font-bold text-[#8A2B1B]">Ngoại tuyến: {formatValue(items.length - onlineCount)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="chart" size={20} />
              Phân bố theo nhóm
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart
              data={[
                { label: 'Online', value: onlineCount, color: '#1F7A4D' },
                { label: 'Offline', value: items.length - onlineCount, color: '#8A2B1B' },
              ]}
              centerLabel="node"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="wifi" size={20} />
              Sơ đồ kết nối
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TopologyDiagram
              nodes={{ online: onlineCount, total: items.length }}
              mqttOnline={onlineCount > 0}
              dbOk
              wsOk
              gatewayOnline={items.find((n) => n.node_id === 'master')?.status.toLowerCase() === 'online'}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#111111]" />
            Device Registry
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6455]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên, node_id, MAC, IP, firmware…"
                aria-label="Tìm thiết bị"
                className="h-9 w-full min-w-[240px] rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white py-1.5 pl-9 pr-3 text-sm focus:border-[#111111] focus:outline-none"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Lọc trạng thái"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value="">Mọi trạng thái</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {GROUP_ORDER.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-bold transition-colors ${
                  group === g
                    ? 'border-[#111111] bg-[#111111] text-[#F2ECDC]'
                    : 'border-[rgba(17,17,17,.14)] bg-white text-[#4A4638] hover:border-[#111111]'
                }`}
              >
                {g === 'all' ? 'Tất cả' : g}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Không có thiết bị phù hợp" description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[920px] text-left">
                <thead>
                  <tr>
                    <th>Thiết bị</th>
                    <th>Node ID</th>
                    <th>Nhóm</th>
                    <th>Trạng thái</th>
                    <th>Firmware</th>
                    <th>IP</th>
                    <th>RSSI</th>
                    <th>Last seen</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((node) => {
                    const online = node.status.toLowerCase() === 'online';
                    return (
                      <tr
                        key={node.node_id}
                        onClick={() => setSelected(node)}
                        className="cursor-pointer transition-colors hover:bg-[#FBF8F0]"
                      >
                        <td className="font-semibold">{node.name || node.node_id}</td>
                        <td className="font-mono text-[12px] text-[#4A4638]">{node.node_id}</td>
                        <td>{GROUP_LABEL[node.role] ?? node.role}</td>
                        <td>
                          <Badge tone={online ? 'green' : 'red'} dot>
                            {online ? 'Online' : 'Offline'}
                          </Badge>
                        </td>
                        <td className="font-mono text-[12px]">{node.firmware || '—'}</td>
                        <td className="font-mono text-[12px]">{node.ip_address || 'N/A'}</td>
                        <td className="tabular-nums">{node.rssi === null ? 'N/A' : `${node.rssi} dBm`}</td>
                        <td className="text-[12px] text-[#6B6455]">
                          {formatAgo(node.last_seen)}
                          {node.last_seen ? ` • ${formatDate(node.last_seen)}` : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Đóng chi tiết"
            className="absolute inset-0 bg-[#111111]/40 backdrop-blur-sm"
            onClick={() => setSelected(null)}
          />
          <aside className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-[rgba(17,17,17,.14)] bg-white p-5 shadow-xl">
            <div className="mb-2.5 flex items-start justify-between gap-2.5">
              <div>
                <p className="metric-label">Thiết bị</p>
                <h2 className="mt-1 text-lg font-extrabold text-[#111111]">{selected.name || selected.node_id}</h2>
                <p className="font-mono text-xs text-[#6B6455]">{selected.node_id}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setSelected(null)}>
                Đóng
              </Button>
            </div>

            <div className="mb-2.5 flex flex-wrap gap-2">
              <Badge tone={selected.status.toLowerCase() === 'online' ? 'green' : 'red'} dot>
                {selected.status}
              </Badge>
              <Badge tone="slate">{GROUP_LABEL[selected.role] ?? selected.role}</Badge>
            </div>

            <dl className="space-y-2.5 text-sm">
              {[
                ['Vị trí', selected.location || 'N/A'],
                ['Firmware', selected.firmware || 'N/A'],
                ['Địa chỉ IP', selected.ip_address || 'N/A'],
                ['MAC', selected.mac_address || 'N/A'],
                ['RSSI', selected.rssi === null ? 'N/A' : `${selected.rssi} dBm`],
                ['Uptime', formatDuration(selected.uptime_seconds)],
                ['Free heap', formatBytes(selected.free_heap)],
                ['Last seen', selected.last_seen ? `${formatDate(selected.last_seen)} (${formatAgo(selected.last_seen)})` : 'chưa từng kết nối'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-2.5 border-b border-[rgba(17,17,17,.08)] pb-2">
                  <dt className="shrink-0 text-[#6B6455]">{label}</dt>
                  <dd className="text-right font-semibold text-[#111111] break-all">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-2.5 text-[11px] text-[#6B6455]">
              Thông tin hiển thị từ API <code>/api/nodes</code> hiện có. Không tạo API hay dữ liệu mới.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
