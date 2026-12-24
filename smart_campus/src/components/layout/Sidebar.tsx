'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_GROUPS, WORKSPACE_MODULES, type WorkspaceModuleId } from '@/lib/workspace';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeModule: WorkspaceModuleId;
  role: string;
  onNavigate: (module: WorkspaceModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
  activeModule,
  role,
  onNavigate,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const handleNavigate = (module: WorkspaceModuleId) => {
    onNavigate(module);
    onCloseMobile();
  };

  const navContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col border-r border-[rgba(17,17,17,.14)] bg-white">
      <div
        className={cn(
          'flex h-16 items-center border-b border-[rgba(17,17,17,.14)]',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-5'
        )}
      >
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-3 rounded-lg text-left"
          title="Smart Campus AIoT Platform"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#111111] text-[13px] font-extrabold text-[#F2ECDC]">
            SC
          </div>
          {!isCollapsed && (
            <div>
              <span className="block text-sm font-extrabold tracking-tight text-[#111111]">
                Smart Campus AIoT
              </span>
              <span className="block text-[11px] font-semibold text-[#6B6455]">
                Platform • Master Control
              </span>
            </div>
          )}
        </button>
        {!isCollapsed && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-2 text-[#4A4638] hover:bg-[#FBF8F0] lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4" aria-label="Điều hướng chính">
        {NAV_GROUPS.map((group) => {
          const items = WORKSPACE_MODULES.filter(
            (m) => m.group === group.id && (!('adminOnly' in m && m.adminOnly) || role === 'admin')
          );
          if (items.length === 0) return null;
          return (
            <div key={group.id} className="mb-4 last:mb-0">
              {isCollapsed ? (
                <div className="mx-3 mb-2 h-px bg-[rgba(17,17,17,.1)]" aria-hidden />
              ) : (
                <p className="mb-1.5 px-3 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#6B6455]">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      title={isCollapsed ? item.label : undefined}
                      className={cn(
                        'relative flex h-10 w-full items-center rounded-[10px] text-left text-[13.5px] transition-[background-color,color,transform] duration-150 active:scale-[.98]',
                        isCollapsed ? 'justify-center px-0' : 'gap-3 px-3',
                        isActive
                          ? 'bg-[#111111] font-extrabold text-[#F2ECDC]'
                          : 'font-semibold text-[#4A4638] hover:bg-[#FBF8F0] hover:text-[#111111]'
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#0F6E6E]"
                        />
                      )}
                      <Icon className={cn('h-4 w-4 shrink-0 transition-transform', isActive && 'scale-110')} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[rgba(17,17,17,.14)] p-2">
        {!isCollapsed && (
          <div className="mb-2 flex items-center gap-2.5 rounded-[10px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] px-3 py-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0F6E6E] opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0F6E6E]" />
            </span>
            <span className="text-[11.5px] font-bold text-[#4A4638]">Realtime • MQTT + WebSocket</span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[rgba(17,17,17,.12)] bg-white text-[11.5px] font-bold text-[#4A4638] hover:border-[#111111] hover:text-[#111111] lg:flex"
          title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && 'Thu gọn'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:flex-col',
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        )}
      >
        {navContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            className="fixed inset-0 bg-[#111111]/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64">{navContent(false)}</aside>
        </div>
      )}
    </>
  );
}
