'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { AlertCircle, Clock, LogOut, Menu, Moon, Search, Sun } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { WORKSPACE_MODULES, type WorkspaceModuleId } from '@/lib/workspace';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  userEmail: string;
  userName: string;
  timezone: string;
  activeModule: WorkspaceModuleId;
  onNavigate: (module: WorkspaceModuleId) => void;
}

export function Header({
  onOpenMobileMenu,
  userEmail,
  userName,
  timezone,
  onNavigate,
}: HeaderProps) {
  const { logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuickNav, setShowQuickNav] = useState(false);
  const [nowString, setNowString] = useState('');
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const updateClock = () => {
      try {
        setNowString(
          new Intl.DateTimeFormat('vi-VN', {
            timeZone: timezone || 'Asia/Ho_Chi_Minh',
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }).format(new Date())
        );
      } catch {
        setNowString(new Date().toLocaleString('vi-VN'));
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [timezone]);

  const filteredRoutes = WORKSPACE_MODULES.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const handleSignOut = () => {
    setSignOutError(null);
    try {
      logout();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Không thể đăng xuất.');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md lg:px-8 dark:border-slate-800 dark:bg-[#0B0F19]/90">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative max-w-xl flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setShowQuickNav(true)}
            onBlur={() => setTimeout(() => setShowQuickNav(false), 180)}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setShowQuickNav(true);
            }}
            placeholder="Tìm module, thiết bị, cảnh báo..."
            aria-label="Tìm kiếm toàn hệ thống"
            className="w-full rounded-lg border border-slate-200 bg-slate-100 py-2 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#6366F1] focus:outline-none dark:border-slate-800 dark:bg-[#161E2E] dark:text-[#F8FAFC]"
          />

          {showQuickNav && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-[#161E2E]">
              {filteredRoutes.length > 0 ? (
                filteredRoutes.map((route) => (
                  <button
                    key={route.id}
                    type="button"
                    onMouseDown={() => {
                      onNavigate(route.id);
                      setSearchQuery('');
                      setShowQuickNav(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span>Đi tới {route.label}</span>
                    <span className="text-xs text-slate-400">Module</span>
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-xs text-slate-400">
                  Không tìm thấy module khớp với &ldquo;{searchQuery}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs text-slate-600 md:flex dark:border-slate-800 dark:bg-[#161E2E] dark:text-slate-300">
          <Clock className="h-3.5 w-3.5 text-[#6366F1]" />
          <span className="tabular-nums">{nowString || 'Đang tải giờ...'}</span>
        </div>

        {mounted && (
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-600 hover:border-[#6366F1] dark:border-slate-800 dark:bg-[#161E2E] dark:text-slate-300"
            title={theme === 'dark' ? 'Chuyển sang Light Mode' : 'Chuyển sang Dark Mode'}
            aria-label="Đổi chủ đề"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        )}

        <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2 dark:border-slate-800">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-medium text-slate-900 dark:text-[#F8FAFC]">{userName}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-400 hover:border-[#EF4444]/40 hover:text-[#EF4444] dark:border-slate-800 dark:bg-[#161E2E]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {signOutError && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-2 rounded-lg border border-[#EF4444]/40 bg-[#161E2E] px-3 py-2 text-xs text-[#EF4444] shadow-xl">
          <AlertCircle className="h-4 w-4" />
          {signOutError}
        </div>
      )}
    </header>
  );
}
