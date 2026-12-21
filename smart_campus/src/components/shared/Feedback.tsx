import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Inbox } from 'lucide-react';

export function SuccessBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-[12px] border border-[#111111] bg-[#111111] px-4 py-3 text-sm font-semibold text-[#F2ECDC]">
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-[12px] border border-[#8A2B1B] bg-white px-4 py-3 text-sm font-semibold text-[#8A2B1B]">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[rgba(17,17,17,.22)] bg-[#FBF8F0] px-6 py-12 text-center">
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-full border border-[rgba(17,17,17,.15)] bg-white">
        <Inbox className="h-5 w-5 text-[#8A8371]" />
      </span>
      <p className="text-sm font-extrabold text-[#111111]">{title}</p>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#6B6455]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
