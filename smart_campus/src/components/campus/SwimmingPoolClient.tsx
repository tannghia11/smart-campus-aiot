'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Droplets, Gauge, PersonStanding, RefreshCw, ShowerHead, Waves } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { Sticker } from '@/components/shared/Sticker';
import { RadialGauge, SemiCircularGauge } from '@/components/viz/Gauge';
import { VerticalWaterTank } from '@/components/viz/Tank';
import { BinarySensor, DonutChart, DoorIndicator, OledPanel, ShowerIndicator } from '@/components/viz/Panels';
import { TelemetryOverview } from '@/components/campus/TelemetryOverview';
import type { CampusNode, CampusSettings, NodesResponse, PoolLogsResponse, PoolSummary } from '@/types/campus';

interface PoolData {
  summary: PoolSummary;
  logs: PoolLogsResponse;
  nodes: CampusNode[];
  settings: CampusSettings;
}

const POOL_TYPE_LABEL: Record<string, string> = { small: 'Hồ nhỏ', large: 'Hồ lớn' };
const ACCESS_RESULT_LABEL: Record<string, string> = {
  granted: 'Được phép',
  denied_height: 'Từ chối (chiều cao)',
  denied: 'Từ chối',
};
const SPRAYER_LABEL: Record<string, string> = { on: 'Đang phun', off: 'Tắt' };
const MODE_LABEL: Record<string, string> = { auto: 'Tự động', manual: 'Thủ công' };
const GATE_LABEL: Record<string, string> = { open: 'Đang mở', closed: 'Đang đóng' };

function labelOf(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return 'N/A';
  return map[value] ?? value;
}

function NaValue({ note = 'Telemetry chưa hỗ trợ' }: { note?: string }) {
  return (
    <div>
      <p className="metric-value text-[30px] text-[#8A8371]">N/A</p>
      <p className="mt-0.5 text-[11px] font-semibold text-[#6B6455]">{note}</p>
    </div>
  );
}

export function SwimmingPoolClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultFilter, setResultFilter] = useState('');
  const [entrySearch, setEntrySearch] = useState('');

  const query = useCampusQuery<PoolData>(['pool'], async () => {
    const [summary, logs, nodes, settings] = await Promise.all([
      api.get<PoolSummary>('/api/pool/summary'),
      api.get<PoolLogsResponse>('/api/pool/logs', { limit: 30 }),
      api.get<NodesResponse>('/api/nodes'),
      api.get<CampusSettings>('/api/settings'),
    ]);
    return { summary, logs, nodes: nodes.items, settings };
  });

  const handleControl = async (
    payload: { gate?: 'open' | 'closed'; sprayer?: 'on' | 'off'; mode?: 'auto' | 'manual' },
    label: string
  ) => {
    const prev = queryClient.getQueryData<PoolData>(['campus', 'pool']);
    queryClient.setQueryData<PoolData>(['campus', 'pool'], (old) =>
      old
        ? {
            ...old,
            summary: {
              ...old.summary,
              ...(payload.gate ? { gate_status: payload.gate } : {}),
              ...(payload.sprayer ? { sprayer_state: payload.sprayer } : {}),
              ...(payload.mode ? { mode: payload.mode } : {}),
            },
          }
        : old
    );
    setBusy(label);
    setSuccess(null);
    setError(null);
    try {
      await api.post('/api/pool/control', payload);
      setSuccess(`Lệnh ${label} đã được gửi tới pool-01.`);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'pool'] });
    } catch (cause) {
      queryClient.setQueryData(['campus', 'pool'], prev);
      setError(toErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  const filteredEntries = useMemo(() => {
    const items = query.data?.logs.entries ?? [];
    const q = entrySearch.trim().toLowerCase();
    return items.filter((entry) => {
      if (resultFilter && entry.access_result !== resultFilter) return false;
      if (!q) return true;
      return (
        (entry.full_name ?? '').toLowerCase().includes(q) ||
        String(entry.user_id ?? '').toLowerCase().includes(q) ||
        String(entry.height_cm ?? '').includes(q)
      );
    });
  }, [query.data, resultFilter, entrySearch]);

  if (query.isPending) return <ModuleLoading title="Smart Swimming Pool" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { summary, logs, nodes, settings } = query.data;
  const poolNode = nodes.find((n) => n.node_id === 'pool-01');
  const poolOnline = (poolNode?.status ?? '').toLowerCase() === 'online';
  const TANK_DEPTH_CM = 20;      // bồn chứa nước sâu 20 cm (HC-SR04 gắn trên miệng bồn)
  const SCALE = 10;              // firmware gửi chiều cao = mực nước thực (cm) x 10
  const threshold = 10;          // ngưỡng 10 cm cho cảm biến E3F + servo MG90S
  const height = summary.last_height_cm ?? null;
  const heightNum = height ?? 0;
  const levelCm = height === null ? null : heightNum / SCALE;
  const gauge = levelCm === null ? 0 : Math.max(0, Math.min(100, (levelCm / TANK_DEPTH_CM) * 100));
  const marker = (threshold / TANK_DEPTH_CM) * 100;
  const latestShower = logs.showers[0];
  const mode = (summary.mode ?? latestShower?.trigger_mode ?? null) as 'auto' | 'manual' | null;
  const e3fDetected = summary.gate_status === 'open';
  const e18Detected = summary.person_detected;

  return (
    <>
      <PageHeader
        title="Smart Swimming Pool"
        description="Giám sát mực nước, cổng servo MG90S, vòi sen và cảm biến E3F/E18. Toàn bộ lệnh điều khiển giữ nguyên API và handler hiện có."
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
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="mb-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white px-4 py-2.5 text-[11px] font-semibold text-[#6B6455]">
        <Badge tone={poolNode ? (poolOnline ? 'green' : 'red') : 'slate'} dot>
          pool-01 {poolNode ? (poolOnline ? 'Trực tuyến' : 'Ngoại tuyến') : 'chưa có dữ liệu'}
        </Badge>
        <span>HC-SR04 · E3F · E18 · Servo MG90S · Motor 1 (5V) · Motor 2 (R385 PWM) · OLED</span>
        <span>IP {poolNode?.ip_address || 'N/A'}</span>
        <span>FW {poolNode?.firmware || 'N/A'}</span>
        <span>Cập nhật: {poolNode?.last_seen ? formatDate(poolNode.last_seen) : 'N/A'}</span>
      </div>

      {/* ============ KPI - LIVE MONITORING (4 cards) ============ */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="drop" size={22} />
              WATER LEVEL
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:items-start sm:justify-center">
              <VerticalWaterTank
                level={height === null ? null : gauge}
                valueText={levelCm === null ? undefined : `${formatValue(levelCm, 1)} cm`}
                label={`Bồn nước cấp (sâu ${TANK_DEPTH_CM} cm)`}
                highMark={marker}
                height={168}
              />
              <div className="w-full space-y-2 sm:max-w-[190px]">
                <div className="rounded-lg border border-[rgba(17,17,17,.14)] bg-[#FBF8F0] px-2.5 py-1.5 text-center">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#6B6455]">Ngưỡng cửa E3F · servo MG90S</p>
                  <p className="text-[14px] font-extrabold text-[#111111]">{threshold} cm</p>
                </div>
              </div>
            </div>
            <p className="text-[11px] font-semibold text-[#6B6455]">
              Bồn nước cấp ·{' '}
              {levelCm === null ? 'Chưa có dữ liệu' : levelCm >= threshold ? 'Đạt ngưỡng' : 'Chưa đạt ngưỡng'}
            </p>
            <p className="text-[10.5px] text-[#6B6455]">
              Mực nước thực = giá trị HC-SR04 (firmware gửi ×10) · thang % theo bồn sâu 20 cm · ngưỡng cửa E3F 10 cm.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="pump" size={22} />
              MOTOR 2 — PUMP 385
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex justify-center">
              <SemiCircularGauge value={null} min={0} max={255} unit="PWM" label="0–255" size={176} emptyText="N/A" />
            </div>
            <dl className="space-y-1 text-[11.5px]">
              <div className="flex justify-between">
                <dt className="text-[#6B6455]">PWM hiện tại</dt>
                <dd className="font-semibold text-[#8A8371]">N/A</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B6455]">Công suất (PWM/255)</dt>
                <dd className="font-semibold text-[#8A8371]">N/A</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B6455]">Trạng thái motor</dt>
                <dd className="font-semibold text-[#8A8371]">N/A</dd>
              </div>
            </dl>
            <p className="text-[10.5px] text-[#6B6455]">
              API hiện tại chưa trả PWM Motor 2 — hiển thị N/A, không vẽ kim giả.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="gate" size={22} />
              ENTRY GATE — SERVO MG90S
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <DoorIndicator
              open={summary.gate_status === 'open'}
              hint={`${labelOf(GATE_LABEL, summary.gate_status)} · Góc servo: N/A (chưa có telemetry góc)`}
            />
            <BinarySensor
              label="Sensor 1 — E3F"
              detected={e3fDetected}
              unknown={!summary.gate_status}
              activeLabel="Detected"
              idleLabel="Not Detected"
              hint="Ngưỡng cửa E3F / servo MG90S: 10 cm → mở cửa; dưới ngưỡng → không mở."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="shower" size={22} />
              SHOWER — MOTOR 1
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ShowerIndicator
              on={summary.sprayer_state === 'on'}
              hint={`Chế độ: ${mode ? labelOf(MODE_LABEL, mode) : 'N/A'}`}
            />
            <BinarySensor
              label="Sensor 2 — E18"
              detected={e18Detected}
              activeLabel="Có vật cản"
              idleLabel="Không vật cản"
              tone="amber"
              hint="Firmware: có vật cản → bật vòi sen; không có → tắt vòi sen."
            />
          </CardContent>
        </Card>
      </div>

      {/* ============ REMOTE CONTROL PANEL ============ */}
      <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Remote Control Panel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ErrorBanner message={canControl ? null : 'Tài khoản của bạn chỉ có quyền xem, không thể gửi lệnh điều khiển.'} />

            {/* A. Operating mode */}
            <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5">
              <p className="metric-label mb-2">OPERATING MODE</p>
              <div className="flex items-center gap-2">
                <Badge tone={mode === 'manual' ? 'amber' : 'sky'} dot>
                  {mode === 'manual' ? 'MANUAL' : mode === 'auto' ? 'AUTO' : 'Chưa rõ'}
                </Badge>
                <span className="text-[11.5px] font-semibold text-[#6B6455]">
                  {mode === 'manual'
                    ? 'Chế độ thủ công đang bật theo bản ghi vòi sen gần nhất.'
                    : mode === 'auto'
                      ? 'Hệ thống chạy theo cảm biến và logic firmware hiện có.'
                      : 'Chưa có bản ghi chế độ từ pool-01.'}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={mode === 'auto' ? 'default' : 'outline'}
                  disabled={!canControl || busy !== null || mode === 'auto'}
                  onClick={() => void handleControl({ mode: 'auto' }, 'chuyển chế độ AUTO')}
                >
                  Chế độ AUTO
                </Button>
                <Button
                  size="sm"
                  variant={mode === 'manual' ? 'default' : 'outline'}
                  disabled={!canControl || busy !== null || mode === 'manual'}
                  onClick={() => void handleControl({ mode: 'manual' }, 'chuyển chế độ MANUAL')}
                >
                  Chế độ MANUAL
                </Button>
              </div>
              <p className="mt-2 text-[10.5px] text-[#6B6455]">
                AUTO: firmware tự điều khiển bơm theo HC-SR04 + setpoint. MANUAL: khoá tự động, chỉ nghe lệnh cửa / vòi sen từ web hoặc nút nhấn.
              </p>
            </div>

            {/* C. Gate servo */}
            <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="metric-label">GATE SERVO — MG90S</p>
                <Badge tone={summary.gate_status === 'open' ? 'green' : 'slate'} dot>
                  {labelOf(GATE_LABEL, summary.gate_status)}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!canControl || busy !== null}
                  onClick={() => void handleControl({ gate: 'open' }, 'mở cửa hồ')}
                >
                  <Sticker name="gate" size={16} />
                  Mở cửa (OPEN)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!canControl || busy !== null}
                  onClick={() => void handleControl({ gate: 'closed' }, 'đóng cửa hồ')}
                >
                  <Sticker name="gate" size={16} />
                  Đóng cửa (CLOSED)
                </Button>
              </div>
            </div>

            {/* D. Motor 1 shower */}
            <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="metric-label">MOTOR 1 — 5V SHOWER PUMP</p>
                <Badge tone={summary.sprayer_state === 'on' ? 'green' : 'slate'} dot>
                  {labelOf(SPRAYER_LABEL, summary.sprayer_state)}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={summary.sprayer_state === 'on' ? 'danger' : 'default'}
                  disabled={!canControl || busy !== null}
                  onClick={() =>
                    void handleControl(
                      { sprayer: summary.sprayer_state === 'on' ? 'off' : 'on' },
                      summary.sprayer_state === 'on' ? 'tắt vòi phun' : 'bật vòi phun'
                    )
                  }
                >
                  <Sticker name="shower" size={16} />
                  {summary.sprayer_state === 'on' ? 'Tắt vòi phun' : 'Bật vòi phun'}
                </Button>
              </div>
            </div>

            {/* B + E: setpoint & PWM */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-[12px] border border-dashed border-[rgba(17,17,17,.18)] bg-[#FBF8F0] p-3.5">
                <p className="metric-label">TARGET WATER LEVEL</p>
                <p className="mt-1.5 text-[12.5px] font-semibold text-[#4A4638]">
                  N/A — API hiện tại không có lệnh/setpoint mực nước và không có telemetry mực nước đặt.
                </p>
              </div>
              <div className="rounded-[12px] border border-dashed border-[rgba(17,17,17,.18)] bg-[#FBF8F0] p-3.5">
                <p className="metric-label">MOTOR 2 — PUMP 385 PWM (0–255)</p>
                <p className="mt-1.5 text-[12.5px] font-semibold text-[#4A4638]">
                  N/A — chưa có API điều khiển/đọc PWM Motor 2. Không gửi lệnh ngoài phạm vi hiện có.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-2.5">
          {/* OLED DISPLAY */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[12.5px]">OLED Display (mô phỏng)</CardTitle>
            </CardHeader>
            <CardContent>
              <OledPanel
                title="POOL MONITOR"
                lines={[
                  { label: 'Water', value: levelCm === null ? 'N/A' : `${formatValue(levelCm, 1)} cm` },
                  { label: 'Gate', value: summary.gate_status === 'open' ? 'OPEN' : summary.gate_status === 'closed' ? 'CLOSED' : 'N/A' },
                  { label: 'Shower', value: summary.sprayer_state === 'on' ? 'ON' : summary.sprayer_state === 'off' ? 'OFF' : 'N/A' },
                ]}
                footnote={`OLED preview từ telemetry frontend (${poolNode ? (poolOnline ? 'pool-01 online' : 'pool-01 offline') : 'chưa có dữ liệu'}).`}
              />
            </CardContent>
          </Card>

          {/* SENSOR MONITORING */}
          <Card>
            <CardHeader>
              <CardTitle>Sensor Monitoring</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] p-3">
                <p className="metric-label">SENSOR 1 — E3F</p>
                <p className="mt-1 font-extrabold">
                  {e3fDetected ? 'Detected' : 'Not Detected'} · Gate {summary.gate_status === 'open' ? 'OPEN' : 'CLOSED'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B6455]">Ngưỡng cửa E3F / servo MG90S: 10 cm → mở cửa.</p>
              </div>
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] p-3">
                <p className="metric-label">SENSOR 2 — E18</p>
                <p className="mt-1 font-extrabold">
                  {e18Detected ? 'Obstacle Detected' : 'No Obstacle'} · Shower {summary.sprayer_state === 'on' ? 'ON' : 'OFF'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B6455]">Firmware: có vật cản bật vòi sen, không có thì tắt.</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Lượt vào', summary.entries_today],
                  ['Được phép', summary.granted_today],
                  ['Từ chối', summary.denied_today],
                  ['Đạt chuẩn', formatValue(summary.granted_today)],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2.5">
                    <p className="metric-label">{label}</p>
                    <p className="mt-1 text-lg font-extrabold">{String(value)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="chart" size={20} />
              Kết quả cấp nước (30 lượt gần nhất)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {logs.entries.length === 0 ? (
              <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có dữ liệu lượt cấp nước.</p>
            ) : (
              <DonutChart
                data={[
                  {
                    label: 'Được phép',
                    value: logs.entries.filter((e) => e.access_result === 'granted').length,
                    color: '#1F7A4D',
                  },
                  {
                    label: 'Từ chối',
                    value: logs.entries.filter((e) => e.access_result !== 'granted').length,
                    color: '#8A2B1B',
                  },
                ]}
                centerLabel="lượt"
              />
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[13px]">
              <Sticker name="shower" size={20} />
              Hoạt động vòi sen gần nhất
            </CardTitle>
          </CardHeader>
          <CardContent>
            {logs.showers.length === 0 ? (
              <p className="text-[12px] font-semibold text-[#6B6455]">Chưa có bản ghi vòi sen.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {logs.showers.slice(0, 8).map((sh) => (
                  <span
                    key={sh.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      sh.sprayer_state === 'on'
                        ? 'border-[#0F6E6E] bg-[#E4F1EF] text-[#0F6E6E]'
                        : 'border-[rgba(17,17,17,.14)] bg-[#FBF8F0] text-[#4A4638]'
                    }`}
                  >
                    {formatDate(sh.recorded_at)} · {sh.sprayer_state === 'on' ? 'ON' : 'OFF'}
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ============ HISTORY ============ */}
      <div className="mt-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Lịch sử cấp nước</CardTitle>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={entrySearch}
                onChange={(e) => setEntrySearch(e.target.value)}
                placeholder="Tìm tên, chiều cao…"
                aria-label="Tìm lịch sử cấp nước"
                className="h-8 rounded-[10px] border border-[rgba(17,17,17,.18)] px-2.5 text-xs focus:border-[#111111] focus:outline-none"
              />
              <select
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value)}
                aria-label="Lọc kết quả"
                className="h-8 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2 text-xs font-semibold"
              >
                <option value="">Mọi kết quả</option>
                <option value="granted">Được phép</option>
                <option value="denied_height">Từ chối (chiều cao)</option>
                <option value="denied">Từ chối</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredEntries.length === 0 ? (
              <EmptyState title="Chưa có lượt cấp nước" description="Dữ liệu đo chiều cao sẽ hiển thị tại đây." />
            ) : (
              <div className="table-shell max-h-[380px] overflow-auto">
                <table className="data-table w-full min-w-[620px] text-left">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Họ tên</th>
                      <th>Mực nước (cm)</th>
                      <th>Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap">{formatDate(entry.recorded_at)}</td>
                        <td>{entry.full_name || entry.user_id || 'N/A'}</td>
                        <td>{formatValue(entry.height_cm / SCALE, 1)} cm</td>
                        <td>
                          <Badge tone={entry.access_result === 'granted' ? 'green' : 'red'}>
                            {labelOf(ACCESS_RESULT_LABEL, entry.access_result)}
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

        <Card>
          <CardHeader>
            <CardTitle>Lịch sử tắm tráng</CardTitle>
          </CardHeader>
          <CardContent>
            {logs.showers.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu tắm tráng" description="Trạng thái cảm biến và vòi phun sẽ hiển thị tại đây." />
            ) : (
              <div className="table-shell max-h-[380px] overflow-auto">
                <table className="data-table w-full min-w-[520px] text-left">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Có người</th>
                      <th>Vòi phun</th>
                      <th>Chế độ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.showers.map((shower) => (
                      <tr key={shower.id}>
                        <td className="whitespace-nowrap">{formatDate(shower.recorded_at)}</td>
                        <td>{shower.person_detected ? 'Có' : 'Không'}</td>
                        <td>{labelOf(SPRAYER_LABEL, shower.sprayer_state)}</td>
                        <td>{labelOf(MODE_LABEL, shower.trigger_mode)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-2.5 space-y-2.5">
        <div>
          <h2 className="section-title">Telemetry pool-01 — biểu đồ đường &amp; bảng ghi</h2>
          <p className="mt-1 text-[11.5px] font-semibold text-[#6B6455]">
            Biểu đồ đường mực nước thực (cm) theo thời gian và bảng ghi các lượt cấp nước của pool-01.
          </p>
        </div>
        <TelemetryOverview only={['pool-01']} />
      </div>
    </>
  );
}
