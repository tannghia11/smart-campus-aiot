'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { API_BASE_URL, clearToken, getToken } from '@/lib/api';

const MAX_BACKOFF_MS = 30_000;
// Gop cac event dong thoi (vd. 1 dot telemetry) trong 250ms -> cap nhat gan nhu
// tuc thi (truoc day 1500ms nen web cham ~2s moi doi trang thai).
const INVALIDATE_DEBOUNCE_MS = 250;

/** Module nao can refetch khi nhan event (chi query dang mo moi refetch). */
function modulesForEvent(type: string): string[] | null {
  if (type.startsWith('parking.')) return ['parking', 'dashboard', 'telemetry'];
  if (type.startsWith('pool.')) return ['pool', 'dashboard', 'telemetry'];
  if (type.startsWith('garden.')) return ['garden', 'dashboard', 'telemetry'];
  if (type.startsWith('classroom.')) return ['classroom', 'dashboard', 'telemetry'];
  if (type.startsWith('alert.')) return ['alerts', 'dashboard'];
  if (type.startsWith('node.') || type === 'mqtt.status' || type.startsWith('control.') || type.startsWith('system.')) {
    return ['dashboard', 'master'];
  }
  return null;
}


interface NodeStatusEvent {
  node_id?: string;
  name?: string | null;
  role?: string;
  status?: string;
  ip?: string | null;
  rssi?: number | null;
  uptime?: number | null;
  free_heap?: number | null;
  last_seen?: string | null;
}

type NodeLike = {
  node_id: string;
  name?: string;
  role?: string;
  status?: string;
  ip_address?: string;
  rssi?: number | null;
  uptime_seconds?: number;
  free_heap?: number | null;
  last_seen?: string | null;
  [key: string]: unknown;
};

function patchNodeInList(items: NodeLike[], ev: NodeStatusEvent): { items: NodeLike[]; found: boolean } {
  let found = false;
  const next = items.map((node) => {
    if (node.node_id !== ev.node_id) return node;
    found = true;
    return {
      ...node,
      status: ev.status ?? node.status,
      name: ev.name ?? node.name,
      role: ev.role ?? node.role,
      ip_address: ev.ip ?? node.ip_address,
      rssi: ev.rssi ?? node.rssi,
      uptime_seconds: ev.uptime ?? node.uptime_seconds,
      free_heap: ev.free_heap ?? node.free_heap,
      last_seen: ev.last_seen ?? (ev.status === 'online' ? new Date().toISOString() : node.last_seen),
    };
  });
  return { items: next, found };
}

/**
 * Cap nhat TRUC TIEP cache cua dashboard/master ngay khi nhan event `node.status`
 * (khong doi refetch API) -> trang thai online/offline, RSSI, last_seen doi lien.
 * Tra ve false neu node chua co trong cache (node moi) -> caller se invalidate.
 */
function applyNodeStatusPatch(queryClient: QueryClient, event: NodeStatusEvent): boolean {
  if (!event?.node_id) return true;
  let found = false;

  const patchOne = (key: readonly unknown[]) => {
    const old = queryClient.getQueryData<Record<string, unknown>>(key);
    if (!old) return;
    const nodes = old.nodes as { items?: NodeLike[] } | undefined;
    if (!nodes || !Array.isArray(nodes.items)) return;
    const res = patchNodeInList(nodes.items, event);
    if (!res.found) return;
    found = true;
    const patch: Record<string, unknown> = { ...old, nodes: { ...nodes, items: res.items } };
    const status = old.status as Record<string, unknown> | undefined;
    if (status && !('error' in status)) {
      patch.status = {
        ...status,
        nodes_online: res.items.filter((n) => n.status === 'online').length,
        nodes_total: res.items.length,
      };
    }
    queryClient.setQueryData<Record<string, unknown>>(key, patch);
  };

  patchOne(['campus', 'dashboard']);
  patchOne(['campus', 'master']);
  return found;
}


type AnyObj = Record<string, unknown>;

function asObj(v: unknown): AnyObj | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as AnyObj) : null;
}

/** classroom.update: merge cac truong telemetry vao cache dashboard + trang Classroom. */
function patchClassroomCache(queryClient: QueryClient, payload: AnyObj): boolean {
  const { fast: _fast, ...rest } = payload;
  if (!Object.keys(rest).length) return false;
  let hit = false;

  const dash = queryClient.getQueryData<AnyObj>(['campus', 'dashboard']);
  const dashCls = dash ? asObj(dash.classroom) : null;
  if (dash && dashCls) {
    hit = true;
    queryClient.setQueryData<AnyObj>(['campus', 'dashboard'], {
      ...dash,
      classroom: { ...dashCls, ...rest },
    });
  }

  const page = queryClient.getQueryData<AnyObj>(['campus', 'classroom']);
  const pageState = page ? asObj(page.state) : null;
  if (page && pageState) {
    hit = true;
    queryClient.setQueryData<AnyObj>(['campus', 'classroom'], {
      ...page,
      state: { ...pageState, ...rest },
    });
  }
  return hit;
}

/** garden.reading: cap nhat "latest" cua zone trong dashboard + trang Garden. */
function patchGardenCache(queryClient: QueryClient, payload: AnyObj): boolean {
  const nodeId = String(payload.node_id ?? '');
  const latest: AnyObj = {
    soil_moisture: payload.soil_moisture ?? null,
    temperature: payload.temperature ?? null,
    humidity: payload.humidity ?? null,
    light_intensity: payload.light_intensity ?? null,
    water_level: payload.water_level ?? null,
    pump_state: String(payload.pump_state ?? 'off'),
    ir_detected: payload.ir_detected ?? null,
    fan_state: payload.fan_state ?? null,
    fan_reason: payload.fan_reason ?? null,
    lcd_line1: payload.lcd_line1 ?? null,
    lcd_line2: payload.lcd_line2 ?? null,
    lcd_page: payload.lcd_page ?? null,
    recorded_at: payload.recorded_at ?? null,
  };
  let hit = false;

  const patchZones = (summary: AnyObj): AnyObj => {
    const zonesRaw = Array.isArray(summary.zones) ? (summary.zones as AnyObj[]) : [];
    if (!zonesRaw.length) return summary;
    const zones = [...zonesRaw];
    let idx = zones.findIndex((z) => String(z.node_id ?? '') === nodeId);
    if (idx < 0) idx = 0;
    const zone = { ...zones[idx] };
    const prevLatest = asObj(zone.latest) ?? {};
    zone.latest = { ...prevLatest, ...latest };
    if (payload.pump_state) zone.pump_state = String(payload.pump_state);
    if (payload.mode) zone.mode = String(payload.mode);
    zones[idx] = zone;
    hit = true;
    return { ...summary, zones };
  };

  const dash = queryClient.getQueryData<AnyObj>(['campus', 'dashboard']);
  const dashGarden = dash ? asObj(dash.garden) : null;
  if (dash && dashGarden) {
    queryClient.setQueryData<AnyObj>(['campus', 'dashboard'], {
      ...dash,
      garden: patchZones(dashGarden),
    });
  }

  const page = queryClient.getQueryData<AnyObj>(['campus', 'garden']);
  const pageSummary = page ? asObj(page.summary) : null;
  if (page && pageSummary) {
    queryClient.setQueryData<AnyObj>(['campus', 'garden'], {
      ...page,
      summary: patchZones(pageSummary),
    });
  }
  return hit;
}

/** pool.shower: cap nhat voi sen / co nguoi trong dashboard + trang Pool. */
function patchPoolCache(queryClient: QueryClient, payload: AnyObj): boolean {
  const sprayer = String(payload.sprayer_state ?? 'off');
  const person = Boolean(payload.person_detected);
  let hit = false;

  const dash = queryClient.getQueryData<AnyObj>(['campus', 'dashboard']);
  const dashPool = dash ? asObj(dash.pool) : null;
  if (dash && dashPool) {
    hit = true;
    queryClient.setQueryData<AnyObj>(['campus', 'dashboard'], {
      ...dash,
      pool: { ...dashPool, sprayer_state: sprayer, person_detected: person },
    });
  }

  const page = queryClient.getQueryData<AnyObj>(['campus', 'pool']);
  const pageSummary = page ? asObj(page.summary) : null;
  if (page && pageSummary) {
    hit = true;
    queryClient.setQueryData<AnyObj>(['campus', 'pool'], {
      ...page,
      summary: { ...pageSummary, sprayer_state: sprayer, person_detected: person },
    });
  }
  return hit;
}


/** parking.lcd: danh thang man hinh LCD + anh sang LDR vao cache trang Parking (khong cho refetch). */
function patchParkingLcd(queryClient: QueryClient, payload: AnyObj) {
  const page = queryClient.getQueryData<AnyObj>(['campus', 'parking']);
  const summary = page ? asObj(page.summary) : null;
  if (!page || !summary) return false;
  const lines = Array.isArray(payload.lines) ? payload.lines : [];
  if (!lines.length) return false;
  const lcd: AnyObj = {
    node_id: payload.node_id ?? 'parking-01',
    page: Number(payload.page ?? 1),
    lines,
    light_pct: payload.light_pct ?? null,
    light_ok: payload.light_ok ?? null,
    light_level: payload.light_level ?? null,
    occupied: payload.occupied ?? null,
    available: payload.available ?? null,
    led_xanh: payload.led_xanh ?? null,
    led_do: payload.led_do ?? null,
    coi: payload.coi ?? null,
    ir_vao: payload.ir_vao ?? null,
    ir_ra: payload.ir_ra ?? null,
    registered_cards: payload.registered_cards ?? null,
    updated_at: payload.updated_at ?? new Date().toISOString(),
  };
  queryClient.setQueryData<AnyObj>(['campus', 'parking'], {
    ...page,
    summary: {
      ...summary,
      lcd,
      ...(payload.occupied != null ? { inside_now: payload.occupied } : {}),
      ...(payload.available != null && summary.capacity != null
        ? { capacity: Number(payload.occupied ?? summary.inside_now ?? 0) + Number(payload.available) }
        : {}),
    },
  });
  return true;
}

type CampusEventHandler = (type: string, payload: Record<string, unknown>) => void;
const eventHandlers = new Set<CampusEventHandler>();

export function subscribeCampusEvent(handler: CampusEventHandler): () => void {
  eventHandlers.add(handler);
  return () => {
    eventHandlers.delete(handler);
  };
}

function websocketUrl(): string {
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/ws';
  url.search = '';
  url.hash = '';
  const token = getToken();
  if (token) url.searchParams.set('token', token);
  return url.toString();
}

export function useCampusWebSocket(): { connected: boolean } {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const attemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingModulesRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let disposed = false;

    const pendingModules = pendingModulesRef.current;

    const flushInvalidations = () => {
      flushTimerRef.current = null;
      if (disposed) return;
      const modules = Array.from(pendingModules);
      pendingModules.clear();
      modules.forEach((module) => {
        void queryClient.invalidateQueries({ queryKey: ['campus', module] });
      });
    };

    const scheduleInvalidation = (modules: string[]) => {
      modules.forEach((module) => pendingModules.add(module));
      if (flushTimerRef.current) return;
      flushTimerRef.current = setTimeout(flushInvalidations, INVALIDATE_DEBOUNCE_MS);
    };

    const connect = () => {
      if (disposed) return;
      try {
        socket = new WebSocket(websocketUrl());
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        const isReconnect = attemptRef.current > 0;
        attemptRef.current = 0;
        if (!disposed) setConnected(true);
        // Ket noi lai sau khi mat mang -> dong bo lai toan bo du lieu da lo.
        if (isReconnect) void queryClient.invalidateQueries({ queryKey: ['campus'] });
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (disposed) return;
        try {
          const payload: unknown = JSON.parse(event.data);
          const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;

          const type = typeof record?.type === 'string' ? record.type : null;
          if (type && record) eventHandlers.forEach((handler) => handler(type, record));

          if (!type || !record) return;

          // node.status: va truc tiep cache (online/offline doi NGAY), chi refetch
          // khi node chua co trong cache (node moi xuat hien).
          if (type === 'node.status') {
            const data = (record.data ?? {}) as NodeStatusEvent;
            const hit = applyNodeStatusPatch(queryClient, data);
            if (!hit) scheduleInvalidation(['dashboard', 'master']);
            return;
          }

          // LCD 20x4 parking-01: cap nhat truc tiep tu payload fast-push
          if (type === 'parking.lcd') {
            const data = (record.data ?? {}) as AnyObj;
            const hit = patchParkingLcd(queryClient, data);
            if (!hit) {
              // trang Parking chua mo cache -> khong can lam gi
            }
            return;
          }

          // Telemetry co patcher truc tiep: fast-push (tu payload tho, truoc khi ghi DB)
          // chi VÁ CACHE -> hien ngay; ban day du sau khi ghi DB moi kich hoat refetch
          // de dong bo lich su/bang.
          if (type === 'classroom.update' || type === 'garden.reading' || type === 'pool.shower') {
            const data = (record.data ?? {}) as AnyObj;
            const isFast = data.fast === true;
            let hit = false;
            if (type === 'classroom.update') hit = patchClassroomCache(queryClient, data);
            else if (type === 'garden.reading') hit = patchGardenCache(queryClient, data);
            else hit = patchPoolCache(queryClient, data);
            if (!isFast) {
              const modules = modulesForEvent(type);
              if (modules) scheduleInvalidation(modules);
            } else if (!hit) {
              const modules = modulesForEvent(type);
              if (modules) scheduleInvalidation(modules);
            }
            return;
          }

          const modules = modulesForEvent(type);
          if (modules) scheduleInvalidation(modules);
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = (event: CloseEvent) => {
        if (disposed) return;
        setConnected(false);
        if (event.code === 4401) {
          if (getToken()) {
            clearToken();
            window.location.reload();
          }
          return;
        }
        scheduleReconnect();
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    const scheduleReconnect = () => {
      if (disposed || timerRef.current) return;
      const delay = Math.min(1_000 * 2 ** attemptRef.current, MAX_BACKOFF_MS);
      attemptRef.current += 1;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        connect();
      }, delay);
    };

    connect();

    return () => {
      disposed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
      pendingModules.clear();
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
    };
  }, [queryClient]);

  return { connected };
}
