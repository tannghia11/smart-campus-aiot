'use client';

import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { AIAssistantPanel } from '@/components/campus/AIAssistantPanel';
import { cn } from '@/lib/utils';

/**
 * Bong bóng trợ lý AI nổi ở góc phải dưới — hiện trên mọi module.
 * Bấm để mở/đóng panel Trợ lý AI Campus (dùng chung AIAssistantPanel với trang Tổng quan).
 */
export function FloatingAssistant() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI Campus"
          className={cn(
            'fixed z-40 overflow-hidden rounded-[16px] border border-[rgba(17,17,17,.14)] bg-white',
            'shadow-[0_16px_48px_rgba(17,17,17,.18)]',
            'bottom-[104px] right-4 left-4 sm:left-auto sm:right-6 sm:w-[420px]',
            'max-h-[calc(100vh-140px)] overflow-y-auto'
          )}
        >
          <AIAssistantPanel />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Đóng trợ lý AI' : 'Mở trợ lý AI'}
        aria-expanded={open}
        title={open ? 'Đóng trợ lý AI' : 'Hỏi trợ lý AI'}
        className={cn(
          'fixed bottom-6 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full sm:right-6',
          'bg-[#111111] text-[#F2ECDC] shadow-[0_10px_24px_rgba(17,17,17,.28)]',
          'transition-[transform,background-color] duration-150 hover:scale-105 active:scale-95'
        )}
      >
        {open ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
      </button>
    </>
  );
}
