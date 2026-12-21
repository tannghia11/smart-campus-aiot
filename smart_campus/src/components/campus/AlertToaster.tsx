'use client';

import { useEffect, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { subscribeCampusEvent } from '@/hooks/useCampusWebSocket';

interface AlertToast {
  id: number;
  level: string;
  message: string;
  time: string;
}

/** Toast cảnh báo realtime: lắng nghe WS event `alert.new` và hiện thông báo góc trái dưới. */
export function AlertToaster() {
  const [toasts, setToasts] = useState<AlertToast[]>([]);
  const seqRef = useRef(1);

  useEffect(() => {
    return subscribeCampusEvent((type, payload) => {
      if (type !== 'alert.new') return;
      const message = String(payload.message || '').trim();
      if (!message) return;
      const level = String(payload.level || 'info').toLowerCase();
      const id = seqRef.current++;
      const time = new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      setToasts((prev) => [{ id, level, message, time }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 7000);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Cảnh báo mới"
      className="pointer-events-none fixed bottom-6 left-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2 sm:left-6"
    >
      {toasts.map((t) => {
        const isDanger = t.level === 'critical' || t.level === 'warning';
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-[12px] border border-[rgba(17,17,17,.14)] border-l-[4px] bg-white p-3 shadow-[0_10px_28px_rgba(17,17,17,.16)]"
            style={{ borderLeftColor: isDanger ? '#8A2B1B' : '#111111' }}
          >
            <span
              className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border"
              style={{
                borderColor: isDanger ? '#8A2B1B' : '#111111',
                color: isDanger ? '#8A2B1B' : '#111111',
              }}
            >
              <BellRing className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide"
                 style={{ color: isDanger ? '#8A2B1B' : '#111111' }}>
                Cảnh báo mới • {t.level}
                <span className="font-mono text-[10px] font-semibold text-[#6B6455]">{t.time}</span>
              </p>
              <p className="mt-0.5 line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#111111]">
                {t.message}
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[#6B6455] hover:bg-[#FBF8F0] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
