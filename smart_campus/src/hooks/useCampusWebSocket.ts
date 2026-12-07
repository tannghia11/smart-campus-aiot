'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, clearToken, getToken } from '@/lib/api';

const MAX_BACKOFF_MS = 30_000;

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

  useEffect(() => {
    let socket: WebSocket | null = null;
    let disposed = false;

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
          const candidates = record
            ? [record.type, record.event, record.topic, record.subsystem]
                .filter((value): value is string => typeof value === 'string')
                .map((value) => value.toLowerCase())
            : [String(event.data).toLowerCase()];

          const type = typeof record?.type === 'string' ? record.type : null;
          const data = record && typeof record.data === 'object' && record.data ? (record.data as Record<string, unknown>) : record;
          const roomId = data && typeof data.room_id === 'string' ? data.room_id : (data && typeof data.room === 'string' ? data.room : 'A101');
          if (type && record) eventHandlers.forEach((handler) => handler(type, record));

          if (!type) return;
          if (type.startsWith('parking.')) {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'parking'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard'] });
            return;
          }
          if (type.startsWith('pool.')) {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'pool'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard'] });
            return;
          }
          if (type.startsWith('garden.')) {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'garden'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard'] });
            return;
          }
          if (type.startsWith('classroom.') || type === 'classroom.update') {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'classroom'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard', 'classroom'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard', 'status'] });
            if (typeof roomId === 'string' && roomId) {
              void queryClient.invalidateQueries({ queryKey: ['campus', 'classroom'] });
            }
            return;
          }
          if (type.startsWith('alert.')) {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard', 'alerts'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'alerts'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard', 'status'] });
            return;
          }
          if (type.startsWith('node.') || type === 'mqtt.status' || type.startsWith('control.')) {
            void queryClient.invalidateQueries({ queryKey: ['campus', 'dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['campus', 'master'] });
            return;
          }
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
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
    };
  }, [queryClient]);

  return { connected };
}
