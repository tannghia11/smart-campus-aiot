'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, clearToken, getToken } from '@/lib/api';

const MAX_BACKOFF_MS = 30_000;
// Telemetry ESP32 ve vai giay/lan; gop cac event trong 1.5s de khong refetch
// lien tuc (moi lan refetch dashboard la 1 round-trip DB).
const INVALIDATE_DEBOUNCE_MS = 1_500;

/** Module nao can refetch khi nhan event (chi query dang mo moi refetch). */
function modulesForEvent(type: string): string[] | null {
  if (type.startsWith('parking.')) return ['parking', 'dashboard'];
  if (type.startsWith('pool.')) return ['pool', 'dashboard'];
  if (type.startsWith('garden.')) return ['garden', 'dashboard'];
  if (type.startsWith('classroom.')) return ['classroom', 'dashboard'];
  if (type.startsWith('alert.')) return ['alerts', 'dashboard'];
  if (type.startsWith('node.') || type === 'mqtt.status' || type.startsWith('control.')) {
    return ['dashboard', 'master'];
  }
  return null;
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
        attemptRef.current = 0;
        if (!disposed) setConnected(true);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        if (disposed) return;
        try {
          const payload: unknown = JSON.parse(event.data);
          const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;

          const type = typeof record?.type === 'string' ? record.type : null;
          if (type && record) eventHandlers.forEach((handler) => handler(type, record));

          if (!type) return;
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
