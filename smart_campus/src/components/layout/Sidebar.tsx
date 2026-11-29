'use client';

import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WORKSPACE_MODULES, type WorkspaceModuleId } from '@/lib/workspace';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeModule: WorkspaceModuleId;
  onNavigate: (module: WorkspaceModuleId) => void;
}

export function Sidebar({ mobileOpen, onCloseMobile, activeModule, onNavigate }: SidebarProps) {
  const handleNavigate = (module: WorkspaceModuleId) => {
    onNavigate(module);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
        <button type="button" onClick={() => handleNavigate('dashboard')} className="flex items-center gap-3 text-left">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6366F1] text-sm font-bold text-white">
            SC
          </div>
          <div>
            <span className="block text-sm font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Smart Campus AIoT OS
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
              v1.0 • AIoT OS
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng chính">
        {WORKSPACE_MODULES.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[#6366F1]/15 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-[#F8FAFC]'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5 rounded-lg bg-slate-100 px-3 py-2 dark:bg-[#161E2E]">
          <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
          <span className="text-xs text-slate-600 dark:text-slate-400">MQTT Realtime Active</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64">{navContent}</aside>
        </div>
      )}
    </>
  );
}
