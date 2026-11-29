'use client';

import { Loader2 } from 'lucide-react';
import { UnifiedAuth } from '@/components/auth/UnifiedAuth';
import { Workspace } from '@/components/layout/Workspace';
import { useAuth } from '@/providers/AuthProvider';

export default function HomePage() {
  const { ready, token } = useAuth();

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-xl dark:border-slate-800 dark:bg-[#161E2E] dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
          Đang khởi tạo Smart Campus AIoT OS...
        </div>
      </main>
    );
  }

  if (!token) return <UnifiedAuth />;
  return <Workspace />;
}
