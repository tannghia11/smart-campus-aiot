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
  if (type.startsWith('parking.')) return ['parking', 'dashboard'];
  if (type.startsWith('pool.')) return ['pool', 'dashboard'];
  if (type.startsWith('garden.')) return ['garden', 'dashboard'];
  if (type.startsWith('classroom.')) return ['classroom', 'dashboard'];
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
