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

// Nhom muc theo chuc nang — giu nguyen route/id, chi them nhan nhom
const NAV_GROUPS: { label: string; ids: WorkspaceModuleId[] }[] = [
  { label: 'Giám sát', ids: ['dashboard', 'parking', 'swimming-pool', 'garden', 'classroom'] },
  { label: 'Điều khiển', ids: ['master-control', 'alerts'] },
  { label: 'Hệ thống', ids: ['users', 'settings'] },
];

export function Sidebar({ mobileOpen, onCloseMobile, activeModule, onNavigate }: SidebarProps) {
  const handleNavigate = (module: WorkspaceModuleId) => {
    onNavigate(module);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-[rgba(17,17,17,.14)] bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[rgba(17,17,17,.14)] px-5">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-3 rounded-lg text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#111111] text-[13px] font-extrabold text-[#F2ECDC]">
            SC
          </div>
          <div>
            <span className="block text-sm font-extrabold tracking-tight text-[#111111]">
              Smart Campus AIoT OS
            </span>
            <span className="block text-[11px] font-semibold text-[#8A8371]">v1.0 • AIoT OS</span>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-2 text-[#4A4638] hover:bg-[#FBF8F0] lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng chính">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-3 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#8A8371]">
              {group.label}
            </p>
            <div className="space-y-1">
              {WORKSPACE_MODULES.filter((m) => group.ids.includes(m.id)).map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[13.5px] transition-[background-color,color,transform] duration-150 active:scale-[.98]',
                      isActive
                        ? 'bg-[#111111] font-extrabold text-[#F2ECDC]'
                        : 'font-semibold text-[#4A4638] hover:bg-[#FBF8F0] hover:text-[#111111]'
                    )}
                  >
                    {isActive && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#F2ECDC]"
                      />
                    )}
                    <Icon className={cn('h-4 w-4 shrink-0 transition-transform', isActive && 'scale-110')} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[rgba(17,17,17,.14)] p-3">
        <div className="flex items-center gap-2.5 rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#111111] opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#111111]" />
          </span>
          <span className="text-[11.5px] font-bold text-[#4A4638]">MQTT Realtime Active</span>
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
            className="fixed inset-0 bg-[#111111]/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64">{navContent}</aside>
        </div>
      )}
    </>
  );
}
