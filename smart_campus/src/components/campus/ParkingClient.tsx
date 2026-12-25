'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Trash2, Volume2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { subscribeCampusEvent } from '@/hooks/useCampusWebSocket';
import { api, toErrorMessage } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { Sticker } from '@/components/shared/Sticker';
import { Lcd20x4Panel, TftPanel } from '@/components/viz/Displays';
import { BinarySensor, BuzzerIndicator, LedIndicator } from '@/components/viz/Panels';
import { RadialGauge } from '@/components/viz/Gauge';
import { SemiCircularGauge } from '@/components/viz/Gauge';
import { useAuth } from '@/providers/AuthProvider';
import type {
  ParkingCardsResponse,
  ParkingLogsResponse,
  ParkingSummary,
} from '@/types/campus';

interface ParkingData {
  summary: ParkingSummary;
  logs: ParkingLogsResponse;
  cards: ParkingCardsResponse;
}

const PAGE_NAME = ['XIN CHÀO', 'BÃI XE', 'ÁNH SÁNG'];

function localDateKey(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
}

interface HistoryRow {
  key: string;
  entry: string;
  exit: string;
  plate: string;
  uid: string;
  sortTs: number;
  dateKey: string;
}

export function ParkingClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ackMsg, setAckMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uid, setUid] = useState('');
  const [plate, setPlate] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{ uid: string; plate: string } | null>(null);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [cfgSang, setCfgSang] = useState('30');
  const [cfgDoi, setCfgDoi] = useState('10');
  const [cfgSangSec, setCfgSangSec] = useState('5');
  const [cfgBaiSec, setCfgBaiSec] = useState('5');
  const [cfgCoiDem, setCfgCoiDem] = useState(true);
  const pendingReqRef = useRef<string | null>(null);
  const ackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = useCampusQuery<ParkingData>(['parking'], async () => {
    const [summary, logs, cards] = await Promise.all([
      api.get<ParkingSummary>('/api/parking/summary'),
      api.get<ParkingLogsResponse>('/api/parking/logs', { limit: 200 }),
      api.get<ParkingCardsResponse>('/api/parking/cards'),
    ]);
    return { summary, logs, cards };
  });

  // Lang nghe ack tu mach + tu dien ma the cho dang ky
  useEffect(
    () =>
      subscribeCampusEvent((type, payload) => {
        if (type === 'parking.ack') {
          const data = (payload.data ?? payload) as Record<string, unknown>;
          const reqId = String(data.request_id ?? '');
          if (!pendingReqRef.current || reqId !== pendingReqRef.current) return;
          pendingReqRef.current = null;
          if (ackTimerRef.current) clearTimeout(ackTimerRef.current);
          const ok = String(data.result ?? '').toUpperCase() === 'SUCCESS';
          setAckMsg({ ok, text: String(data.message ?? (ok ? 'Thành công' : 'Thất bại')) });
          setBusy(null);
          void queryClient.invalidateQueries({ queryKey: ['campus', 'parking'] });
        }
      }),
    [queryClient]
  );

  // Dong bo cau hinh tu mach
  useEffect(() => {
    const c = query.data?.summary.config;
    if (!c) return;
    if (c.nguong_sang != null) setCfgSang(String(c.nguong_sang));
    if (c.nguong_doi != null) setCfgDoi(String(c.nguong_doi));
    if (c.tg_hien_sang != null) setCfgSangSec(String(c.tg_hien_sang));
    if (c.tg_giu_bai != null) setCfgBaiSec(String(c.tg_giu_bai));
    if (c.coi_dem != null) setCfgCoiDem(Boolean(c.coi_dem));
  }, [query.data?.summary.config]);

  // Tu dien ma the vua quet khi mach bao the la
  useEffect(() => {
    const pending = query.data?.cards.pending_uid;
    if (pending) setUid(pending);
  }, [query.data?.cards.pending_uid]);

  const summary = query.data?.summary;
  const lcd = summary?.lcd;
  const node01 = (summary?.nodes ?? []).find((n) => n.node_id === 'parking-01');
  const node02 = (summary?.nodes ?? []).find((n) => n.node_id === 'parking-02');
  const online = (node01?.status ?? '').toLowerCase() === 'online';
  const canSend = canControl && online && busy === null;

  const sendCommand = async (
    keyLabel: string,
    body: { cmd: string; params?: Record<string, unknown> },
    waitAck = false
  ) => {
    setBusy(keyLabel);
    setSuccess(null);
    setError(null);
    setAckMsg(null);
    const requestId = `web-${Date.now()}`;
    try {
      await api.post('/api/nodes/parking-01/command', {
        cmd: body.cmd,
        reason: `Smart Parking web: ${keyLabel}`,
        params: { request_id: requestId, ...(body.params ?? {}) },
      });
      setSuccess(`Đã gửi lệnh ${keyLabel} tới parking-01.`);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'parking'] });
      if (waitAck) {
        pendingReqRef.current = requestId;
        if (ackTimerRef.current) clearTimeout(ackTimerRef.current);
        ackTimerRef.current = setTimeout(() => {
          if (pendingReqRef.current !== requestId) return;
          pendingReqRef.current = null;
          setBusy(null);
          setAckMsg({ ok: false, text: 'Mạch không phản hồi, hãy thử lại.' });
        }, 8000);
      } else {
        setBusy(null);
      }
    } catch (cause) {
      setBusy(null);
      setError(toErrorMessage(cause));
    }
  };

  const registerCard = () => {
    if (!uid.trim() || !plate.trim()) {
      setAckMsg({ ok: false, text: 'Nhập đủ Mã RFID và Biển số.' });
      return;
    }
    void sendCommand(
      'đăng ký thẻ',
      { cmd: 'register_card', params: { uid: uid.trim().toUpperCase(), plate: plate.trim() } },
      true
    ).then(() => {
      setPlate('');
    });
  };

  const deleteCard = (card: { uid: string; plate: string }) => {
    setConfirmDelete(null);
    void sendCommand('xóa thẻ', { cmd: 'delete_card', params: { uid: card.uid } }, true);
  };

  const rows = useMemo<HistoryRow[]>(() => {
    const items = query.data?.logs.items ?? [];
    const out: HistoryRow[] = [];
    const granted = items.filter((i) => (i.auth_result ?? '').toLowerCase().includes('grant'));
    const entryWithExit = new Set<string>();
    for (const it of granted) {
      if (it.event === 'entry' && it.exit_time) {
        entryWithExit.add(`${it.plate_number ?? ''}|${it.rfid_uid ?? ''}|${it.event_time}`);
      }
    }
    for (const it of granted) {
      if (it.event === 'entry' && it.exit_time) continue;
      if (it.event === 'exit') {
        out.push({
          key: `exit-${it.id}`,
          entry: it.entry_time ? formatDate(it.entry_time) : 'Không rõ',
          exit: it.exit_time ? formatDate(it.exit_time) : 'Đang gửi',
          plate: it.plate_number || 'N/A',
          uid: it.rfid_uid || 'N/A',
          sortTs: new Date(it.exit_time || it.event_time).getTime() || 0,
          dateKey: localDateKey(it.exit_time || it.event_time),
        });
      } else if (it.event === 'entry') {
        out.push({
          key: `entry-${it.id}`,
          entry: formatDate(it.event_time),
          exit: 'Đang gửi',
          plate: it.plate_number || 'N/A',
          uid: it.rfid_uid || 'N/A',
          sortTs: new Date(it.event_time).getTime() || 0,
          dateKey: localDateKey(it.event_time),
        });
      }
    }
    void entryWithExit;
    const q = search.trim().toLowerCase();
    return out
      .filter((r) => {
        if (dateFilter && r.dateKey !== dateFilter) return false;
        if (!q) return true;
        return r.plate.toLowerCase().includes(q) || r.uid.toLowerCase().includes(q);
      })
      .sort((a, b) => b.sortTs - a.sortTs);
  }, [query.data, search, dateFilter]);

  if (query.isPending) return <ModuleLoading title="Smart Parking" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { summary: s, cards } = query.data;
  const inside = s.inside_now;
  const capacity = s.capacity;
  const free = Math.max(0, capacity - inside);
  const full = capacity > 0 && inside >= capacity;
  const occupancy = capacity ? Math.min(100, (inside / capacity) * 100) : 0;
  const fire = s.fire;
  const fireUnknown = !fire || fire.status === 'unknown';
  const fireAlarm = fire?.status === 'alarm';
  const cardList = cards.cards ?? [];
  const pageIdx = Math.max(1, Math.min(3, Number(lcd?.page) || 1)) - 1;

  return (
    <>
      <PageHeader
        title="Smart Parking"
        description="Quản lý thẻ RFID, số chỗ trống và lịch sử xe ra vào."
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
      {!online && (
        <p className="mb-2.5 rounded-[10px] border border-[#8A2B1B]/40 bg-[#8A2B1B]/5 px-3 py-2 text-[11.5px] font-semibold text-[#8A2B1B]">
          Mạch parking-01 đang ngoại tuyến, chưa gửi được lệnh.
        </p>
      )}

      {/* KPI 4 o */}
      <div className="mb-2.5 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="metric-label pt-1">Xe trong bãi</p>
              <Sticker name="car" size={24} idle />
            </div>
            <p className="metric-value mt-1.5">
              {formatValue(inside)} <span className="text-[12px] font-bold text-[#6B6455]">/ {formatValue(capacity)}</span>
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge tone={full ? 'red' : occupancy >= 70 ? 'amber' : 'green'} dot>
                {full ? 'ĐẦY' : occupancy >= 70 ? 'ĐÔNG' : 'THOÁNG'}
              </Badge>
              <span className="text-[10.5px] font-semibold text-[#6B6455]">{formatValue(occupancy, 0)}%</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="metric-label pt-1">Còn trống</p>
              <Sticker name="gate" size={24} idle />
            </div>
            <p className="metric-value mt-1.5 text-[#1F7A4D]">{formatValue(free)}</p>
            <p className="mt-1.5 text-[10.5px] font-semibold text-[#6B6455]">chỗ khả dụng</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="metric-label pt-1">Vào hôm nay</p>
              <Sticker name="chart" size={24} idle />
            </div>
            <p className="metric-value mt-1.5">{formatValue(s.entries_today)}</p>
            <p className="mt-1.5 text-[10.5px] font-semibold text-[#6B6455]">lượt entry</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="metric-label pt-1">Ra hôm nay</p>
              <Sticker name="shield" size={24} idle />
            </div>
            <p className="metric-value mt-1.5">{formatValue(s.exits_today)}</p>
            <p className="mt-1.5 text-[10.5px] font-semibold text-[#6B6455]">lượt exit</p>
          </CardContent>
        </Card>
      </div>

      {/* KPI cam bien parking-02 */}
      {(() => {
        const p02 = s.parking02;
        const gasVal = p02?.gas;
        const gasTh = p02?.gas_threshold ?? 600;
        const items = [
          {
            label: 'Nhiệt độ (DHT11)',
            value: p02?.temp_ok === false || p02?.temp == null ? 'N/A' : `${formatValue(Number(p02.temp), 1)}°C`,
            hint: p02 ? 'Cảm biến DHT11 · parking-02' : 'Chưa có dữ liệu từ mạng',
            sticker: 'sun' as const,
            color: '#B7791F',
          },
          {
            label: 'Độ ẩm (DHT11)',
            value: p02?.hum_ok === false || p02?.hum == null ? 'N/A' : `${formatValue(Number(p02.hum), 1)}%`,
            hint: p02 ? 'Cảm biến DHT11 · parking-02' : 'Chưa có dữ liệu từ mạng',
            sticker: 'drop' as const,
            color: '#2563A8',
          },
          {
            label: 'Khí gas (MQ-2)',
            value: gasVal == null ? 'N/A' : formatValue(Number(gasVal)),
            hint: `Ngưỡng ${formatValue(gasTh)} · ${p02?.gas_detected ? 'VƯỢT NGƯỠNG!' : 'bình thường'}`,
            sticker: 'bell' as const,
            color: p02?.gas_detected ? '#8A2B1B' : '#0F6E6E',
          },
          {
            label: 'Cảm biến lửa',
            value: p02?.flame == null ? 'N/A' : p02.flame ? 'DETECTED!' : 'SAFE',
            hint: p02?.['flame'] ? 'Có lửa — cảnh báo ngay' : p02 ? 'Không phát hiện lửa' : 'Chưa có dữ liệu từ mạng',
            sticker: 'flame' as const,
            color: p02?.flame ? '#8A2B1B' : '#1F7A4D',
          },
        ];
        return (
          <div className="mb-2.5 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
            {items.map((it) => (
              <Card key={it.label}>
                <CardContent className="pt-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="metric-label pt-1">{it.label}</p>
                    <Sticker name={it.sticker} size={24} idle />
                  </div>
                  <p className="metric-value mt-1.5 break-words text-[20px] leading-tight" style={{ color: it.color }}>
                    {it.value}
                  </p>
                  <p className="mt-1 text-[10.5px] font-semibold text-[#6B6455]">{it.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        );
      })()}

      {/* parking-02: 2 node + canh bao chay khi */}
      <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="cpu" size={20} />
              Trạng thái node bãi xe
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { id: 'parking-01', role: 'Giữ xe (RFID) — LCD 20×4' },
              { id: 'parking-02', role: 'Cảnh báo cháy & khí — TFT + LED đỏ/xanh' },
            ].map((n) => {
              const node = (s.nodes ?? []).find((x) => x.node_id === n.id);
              const on = (node?.status ?? '').toLowerCase() === 'online';
              return (
                <div key={n.id} className="flex items-center justify-between gap-2 rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-extrabold text-[#111111]">{n.id} <span className="font-semibold text-[#6B6455]">· {n.role}</span></p>
                    <p className="text-[10.5px] font-semibold text-[#6B6455]">
                      {node?.ip_address || 'N/A'} · FW {node?.firmware || 'N/A'} · {node?.last_seen ? formatDate(node.last_seen) : 'chưa kết nối'}
                    </p>
                  </div>
                  <Badge tone={on ? 'green' : 'red'} dot>{on ? 'Trực tuyến' : 'Ngoại tuyến'}</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="flame" size={20} />
              Cảnh báo cháy &amp; khí — parking-02
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(() => {
              const p02 = s.parking02;
              const alarm = p02?.alarm === true || fireAlarm;
              const gasVal = p02?.gas;
              const gasTh = p02?.gas_threshold ?? 600;
              const tiles = [
                {
                  label: 'Nhiệt độ',
                  value: p02?.temp_ok === false || p02?.temp == null ? 'N/A' : `${formatValue(Number(p02.temp), 1)}°C`,
                  tone: 'teal' as const,
                },
                {
                  label: 'Độ ẩm',
                  value: p02?.hum_ok === false || p02?.hum == null ? 'N/A' : `${formatValue(Number(p02.hum), 1)}%`,
                  tone: 'sky' as const,
                },
                {
                  label: 'Khí gas (MQ-2)',
                  value: gasVal == null ? 'N/A' : `${formatValue(Number(gasVal))}`,
                  hint: `ngưỡng ${formatValue(gasTh)}`,
                  tone: p02?.gas_detected ? ('red' as const) : ('slate' as const),
                },
                {
                  label: 'Cảm biến lửa',
                  value: p02?.flame == null ? 'N/A' : p02.flame ? 'DETECTED!' : 'SAFE',
                  tone: p02?.flame ? ('red' as const) : ('green' as const),
                },
              ];
              return (
                <>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <LedIndicator label="LED đỏ" color="red" on={p02?.led_red} unknown={!p02} />
                    <LedIndicator label="LED xanh" color="green" on={p02?.led_green} unknown={!p02} />
                    <BuzzerIndicator on={p02?.buzzer} unknown={!p02} />
                    <div className="flex flex-col items-center justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-1 py-1">
                      <SemiCircularGauge
                        value={p02?.gas == null ? null : Number(p02.gas)}
                        min={0}
                        max={1023}
                        label={`Gas · ngưỡng ${formatValue(p02?.gas_threshold ?? 600)}`}
                        size={132}
                        thresholds={[{ at: Number(p02?.gas_threshold ?? 600), color: '#8A2B1B' }]}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <Badge tone={alarm ? 'red' : p02 ? 'green' : 'slate'} dot>
                      {p02 ? (alarm ? 'CẢNH BÁO' : 'AN TOÀN') : 'Chưa có dữ liệu'}
                    </Badge>
                    <span className="text-[#6B6455]">Gas: {gasVal == null ? 'N/A' : formatValue(Number(gasVal))}/{formatValue(gasTh)}</span>
                    {p02?.updated_at && <span className="text-[#6B6455]">· {formatDate(p02.updated_at)}</span>}
                  </div>
                </>
              );
            })()}
            <TftPanel
              alarm={fireAlarm}
              unknown={fireUnknown}
              heading={fireAlarm ? 'CANH BAO CHAY / KHI!' : fireUnknown ? 'CHUA CO DU LIEU' : 'AN TOAN'}
              message={fire?.message || 'parking-02 chưa gửi cảnh báo cháy/khí.'}
              updatedAt={fire?.created_at ? formatDate(fire.created_at) : null}
              nodeOnline={(node02?.status ?? '').toLowerCase() === 'online'}
            />
            <p className="mt-2 text-[10.5px] text-[#6B6455]">
              parking-02: TFT ILI9341 + còi + LED đỏ (cảnh báo) / LED xanh (an toàn). Khi mất Internet, cảnh báo gửi qua ESP-NOW tới gateway và tự bù lên web khi có mạng lại.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* LCD + Dang ky the */}
      <div className="mb-2.5 grid grid-cols-1 gap-2.5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="cpu" size={20} />
              Màn hình LCD 20×4 — parking-01
              {lcd && <Badge tone="slate">Màn {pageIdx + 1}/3 · {PAGE_NAME[pageIdx]}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lcd && Array.isArray(lcd.lines) && lcd.lines.length > 0 ? (
              <>
                <Lcd20x4Panel
                  title={`LCD 20×4 · parking-01 · Màn ${pageIdx + 1}/3`}
                  lines={lcd.lines}
                  footnote={`Đồng bộ trực tiếp từ firmware parking-01${lcd.updated_at ? ` · ${formatDate(lcd.updated_at)}` : ''}. Khi có xe che cảm biến, mạch luôn ưu tiên màn BÃI XE.`}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="outline" disabled={!canSend} onClick={() => void sendCommand('đổi màn', { cmd: 'screen', params: { page: 'next' } })}>
                      Đổi màn
                    </Button>
                    <Button
                      size="sm"
                      variant={pageIdx === 0 ? 'default' : 'outline'}
                      disabled={!canSend}
                      onClick={() => void sendCommand('màn xin chào', { cmd: 'screen', params: { page: 1 } })}
                    >
                      Xin chào
                    </Button>
                    <Button
                      size="sm"
                      variant={pageIdx === 1 ? 'default' : 'outline'}
                      disabled={!canSend}
                      onClick={() => void sendCommand('màn bãi xe', { cmd: 'screen', params: { page: 2 } })}
                    >
                      Bãi xe
                    </Button>
                    <Button
                      size="sm"
                      variant={pageIdx === 2 ? 'default' : 'outline'}
                      disabled={!canSend}
                      onClick={() => void sendCommand('màn ánh sáng', { cmd: 'screen', params: { page: 3 } })}
                    >
                      Ánh sáng
                    </Button>
                    <Button size="sm" variant="outline" disabled={!canSend} onClick={() => void sendCommand('bật còi', { cmd: 'buzzer', params: {} })}>
                      <Volume2 className="h-3.5 w-3.5" />
                      Bật còi
                    </Button>
                  </div>
                  <span className="text-[11px] font-semibold text-[#6B6455]">
                    Ánh sáng:{' '}
                    <span className="font-extrabold text-[#111111]">
                      {lcd.light_pct === null || lcd.light_pct === undefined ? 'N/A' : `${formatValue(lcd.light_pct)}%`}
                    </span>
                    {lcd.light_level ? ` · ${lcd.light_level}` : ''}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                  <LedIndicator label="LED đỏ" color="red" on={lcd.led_do == null ? undefined : Boolean(lcd.led_do)} unknown={lcd.led_do == null} />
                  <LedIndicator label="LED xanh" color="green" on={lcd.led_xanh == null ? undefined : Boolean(lcd.led_xanh)} unknown={lcd.led_xanh == null} />
                  <BuzzerIndicator on={lcd.coi == null ? undefined : Boolean(lcd.coi)} unknown={lcd.coi == null} />
                  <div className="flex flex-col justify-center gap-2 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-2">
                    <BinarySensor label="IR cổng VÀO" detected={Boolean(lcd.ir_vao)} unknown={lcd.ir_vao == null} activeLabel="Có xe" idleLabel="Trống" />
                    <BinarySensor label="IR cổng RA" detected={Boolean(lcd.ir_ra)} unknown={lcd.ir_ra == null} activeLabel="Có xe" idleLabel="Trống" />
                  </div>
                  <div className="flex flex-col items-center justify-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-2 py-2">
                    <RadialGauge
                      value={lcd.light_pct == null ? 0 : Number(lcd.light_pct)}
                      size={92}
                      label={`Ánh sáng${lcd.light_level ? ` · ${lcd.light_level}` : ''}`}
                      showValue={lcd.light_pct != null}
                    />
                  </div>
                </div>
              </>
            ) : (
              <EmptyState title="Chưa nhận được LCD" description="Cần nạp firmware parking_01 bản mới để đồng bộ màn hình." />
            )}
          </CardContent>
        </Card>

        <div className="space-y-2.5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sticker name="grade" size={20} />
                Đăng ký thẻ
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px]">
              {cards.pending_uid && (
                <p className="rounded-[8px] border border-[#B7791F]/50 bg-[#B7791F]/10 px-2.5 py-1.5 font-bold text-[#B7791F]">
                  Thẻ đang chờ đăng ký: <span className="font-mono">{cards.pending_uid}</span>
                </p>
              )}
              <div>
                <label htmlFor="reg-uid" className="metric-label mb-1 block">Mã RFID</label>
                <input
                  id="reg-uid"
                  value={uid}
                  onChange={(e) => setUid(e.target.value.toUpperCase())}
                  placeholder={cards.pending_uid ? cards.pending_uid : 'Hãy quẹt thẻ cần đăng ký'}
                  disabled={!canSend}
                  className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 font-mono text-[12.5px] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-plate" className="metric-label mb-1 block">Biển số</label>
                <input
                  id="reg-plate"
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  placeholder="51K - 12345"
                  disabled={!canSend}
                  className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-[12.5px] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <Button size="sm" className="w-full" disabled={!canSend || !uid.trim() || !plate.trim()} onClick={registerCard}>
                {busy === 'đăng ký thẻ' ? 'Đang gửi…' : 'Đăng ký'}
              </Button>
              {ackMsg && (
                <p className={`rounded-[8px] border px-2.5 py-1.5 font-bold ${ackMsg.ok ? 'border-[#1F7A4D]/40 bg-[#1F7A4D]/10 text-[#1F7A4D]' : 'border-[#8A2B1B]/40 bg-[#8A2B1B]/10 text-[#8A2B1B]'}`}>
                  {ackMsg.text}
                </p>
              )}
              <p className="text-[10.5px] text-[#6B6455]">
                Quẹt thẻ chưa đăng ký ở cổng → mã tự điền vào ô Mã RFID → nhập biển số dạng <code>51K - 12345</code> → bấm Đăng ký.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sticker name="gear" size={20} />
                Cấu hình mạch
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12px]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cfg-sang" className="metric-label mb-1 block">Ngưỡng tối (%) · 5–95</label>
                  <input id="cfg-sang" type="number" min={5} max={95} value={cfgSang} onChange={(e) => setCfgSang(e.target.value)} disabled={!canSend} className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-[12.5px]" />
                </div>
                <div>
                  <label htmlFor="cfg-doi" className="metric-label mb-1 block">Ngưỡng đổi (%) · 2–50</label>
                  <input id="cfg-doi" type="number" min={2} max={50} value={cfgDoi} onChange={(e) => setCfgDoi(e.target.value)} disabled={!canSend} className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-[12.5px]" />
                </div>
                <div>
                  <label htmlFor="cfg-sangsec" className="metric-label mb-1 block">Hiện màn sáng (s) · 1–60</label>
                  <input id="cfg-sangsec" type="number" min={1} max={60} value={cfgSangSec} onChange={(e) => setCfgSangSec(e.target.value)} disabled={!canSend} className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-[12.5px]" />
                </div>
                <div>
                  <label htmlFor="cfg-baisec" className="metric-label mb-1 block">Giữ màn bãi xe (s) · 1–60</label>
                  <input id="cfg-baisec" type="number" min={1} max={60} value={cfgBaiSec} onChange={(e) => setCfgBaiSec(e.target.value)} disabled={!canSend} className="h-9 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-[12.5px]" />
                </div>
              </div>
              <label className="flex items-center gap-2 font-bold text-[#4A4638]">
                <input type="checkbox" checked={cfgCoiDem} onChange={(e) => setCfgCoiDem(e.target.checked)} disabled={!canSend} />
                Còi ban đêm (bật)
              </label>
              <Button
                size="sm"
                className="w-full"
                disabled={!canSend}
                onClick={() => {
                  const sang = Number(cfgSang);
                  const doi = Number(cfgDoi);
                  const hs = Number(cfgSangSec);
                  const gb = Number(cfgBaiSec);
                  if (!(sang >= 5 && sang <= 95) || !(doi >= 2 && doi <= 50) || !(hs >= 1 && hs <= 60) || !(gb >= 1 && gb <= 60)) {
                    setAckMsg({ ok: false, text: 'Giá trị ngoài giới hạn cho phép.' });
                    return;
                  }
                  void sendCommand('lưu cấu hình', {
                    cmd: 'config',
                    params: {
                      nguong_sang: sang,
                      nguong_doi: doi,
                      tg_hien_sang: hs,
                      tg_giu_bai: gb,
                      coi_dem: cfgCoiDem,
                    },
                  });
                }}
              >
                Lưu cấu hình
              </Button>
              <p className="text-[10.5px] text-[#6B6455]">Cấu hình hiện tại lấy từ mạch (gửi khi kết nối). Giá trị ngoài giới hạn sẽ bị chặn.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Danh sach the */}
      <Card className="mb-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="cpu" size={20} />
            Thẻ đã đăng ký ({cardList.length}/{cards.max_cards || 50})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cardList.length === 0 ? (
            <EmptyState title="Chưa có thẻ nào" description="Đăng ký thẻ đầu tiên ở khung Đăng ký thẻ phía trên." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[560px] text-left">
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Biển số</th>
                    <th>Mã RFID</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {cardList.map((c, i) => (
                    <tr key={c.uid}>
                      <td>{i + 1}</td>
                      <td className="font-semibold">{c.plate || 'N/A'}</td>
                      <td className="font-mono text-[12px]">{c.uid}</td>
                      <td>
                        <Badge tone={c.inside ? 'amber' : 'slate'} dot>
                          {c.inside ? 'Trong bãi' : 'Ngoài bãi'}
                        </Badge>
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-[#8A2B1B]/50 text-[#8A2B1B] hover:border-[#8A2B1B] hover:bg-[#8A2B1B] hover:text-white"
                          disabled={!canSend || c.inside}
                          title={c.inside ? 'Xe đang trong bãi, cho xe ra trước' : 'Xóa thẻ'}
                          onClick={() => setConfirmDelete({ uid: c.uid, plate: c.plate })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lich su 4 cot */}
      <Card className="mb-2.5">
        <CardHeader className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sticker name="chart" size={20} />
            Lịch sử ra vào
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm biển số / mã RFID…"
              aria-label="Tìm lịch sử"
              className="h-9 w-full min-w-[200px] rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none sm:w-auto"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Lọc theo ngày"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadCsv(
                  'parking-history.csv',
                  ['Giờ vào', 'Giờ ra', 'Biển số', 'Mã RFID'],
                  rows.map((r) => [r.entry, r.exit, r.plate, r.uid])
                )
              }
            >
              <Sticker name="chart" size={14} />
              Xuất CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <EmptyState title="Chưa có lịch sử" description="Các lượt xe vào/ra sẽ hiện tại đây." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[620px] text-left">
                <thead>
                  <tr>
                    <th>Giờ vào</th>
                    <th>Giờ ra</th>
                    <th>Biển số</th>
                    <th>Mã RFID</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 100).map((r) => (
                    <tr key={r.key}>
                      <td className="whitespace-nowrap">{r.entry}</td>
                      <td className="whitespace-nowrap">
                        {r.exit === 'Đang gửi' ? <Badge tone="amber" dot>Đang gửi</Badge> : r.exit}
                      </td>
                      <td className="font-semibold">{r.plate}</td>
                      <td className="font-mono text-[12px]">{r.uid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Xóa thẻ?"
        description={
          confirmDelete
            ? `Xóa thẻ ${confirmDelete.uid} (${confirmDelete.plate || 'chưa có biển số'})? Xe này sẽ không vào bãi được nữa. Lịch sử cũ vẫn được giữ.`
            : ''
        }
        confirmLabel="Xóa thẻ"
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteCard(confirmDelete)}
      />
    </>
  );
}
