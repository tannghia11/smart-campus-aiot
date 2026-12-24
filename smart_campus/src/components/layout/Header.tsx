'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, BellRing, Check, Clock, LogOut, Menu, Palette, Search, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { WORKSPACE_MODULES, groupLabel, moduleMeta, type WorkspaceModuleId } from '@/lib/workspace';
import { api } from '@/lib/api';
import type { AlertsResponse, SystemStatus } from '@/types/campus';
import { BACKGROUND_PRESETS, readPreset, writePreset, type BackgroundPresetId } from '@/lib/backgroundPresets';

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
  activeModule,
  onNavigate,
}: HeaderProps) {
  const { logout } = useAuth();
  const statusQ = useQuery<SystemStatus>({
    queryKey: ['campus', 'header-status'],
    queryFn: () => api.get<SystemStatus>('/api/system/status'),
    staleTime: 15_000,
    refetchInterval: 20_000,
  });
  const current = moduleMeta(activeModule);
  const mqttOk = statusQ.data?.mqtt.connected === true;
  const mqttKnown = statusQ.data !== undefined;
  const alertsQ = useQuery<AlertsResponse>({
    queryKey: ['campus', 'header-alerts'],
    queryFn: () => api.get<AlertsResponse>('/api/alerts', { limit: 1 }),
    staleTime: 15_000,
    refetchInterval: 20_000,
  });
  const unack = alertsQ.data?.counts.unacknowledged ?? 0;
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuickNav, setShowQuickNav] = useState(false);
  const [nowString, setNowString] = useState('');
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [bgOpen, setBgOpen] = useState(false);
  const [bgPreset, setBgPreset] = useState<BackgroundPresetId>('auto');

  useEffect(() => {
    setBgPreset(readPreset());
  }, []);

  const chooseBackground = (id: BackgroundPresetId) => {
    writePreset(id);
    setBgPreset(id);
    setBgOpen(false);
  };
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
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

  // Phim tat '/' de focus o tim kiem
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/') return;
      const el = event.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      if (el?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSignOut = () => {
    setSignOutError(null);
    try {
      logout();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Không thể đăng xuất.');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[rgba(17,17,17,.14)] bg-[#F2ECDC]/95 px-4 backdrop-blur-md lg:px-8">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white p-2 text-[#4A4638] hover:border-[#111111] hover:text-[#111111] lg:hidden"
          aria-label="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 shrink-0 items-center gap-1.5 text-xs font-semibold text-[#6B6455] sm:flex">
          <span className="truncate">{groupLabel(activeModule)}</span>
          <span aria-hidden>/</span>
          <span className="truncate font-extrabold text-[#111111]">{current.shortLabel}</span>
        </div>

        <div className="relative max-w-xl flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6455]" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onFocus={() => setShowQuickNav(true)}
            onBlur={() => setTimeout(() => setShowQuickNav(false), 180)}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setShowQuickNav(true);
            }}
            placeholder="Tìm module… (nhấn / để tìm nhanh)"
            aria-label="Tìm kiếm toàn hệ thống"
            className="h-10 w-full rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white py-2 pl-9 pr-12 text-sm text-[#111111] placeholder:text-[#6B6455] transition-[border-color] hover:border-[rgba(17,17,17,.4)] focus:border-[#111111] focus:outline-none"
          />
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[rgba(17,17,17,.15)] bg-[#FBF8F0] px-1.5 py-0.5 text-[10px] font-bold text-[#6B6455] sm:block"
          >
            /
          </kbd>

          {showQuickNav && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 overflow-hidden rounded-[12px] border border-[rgba(17,17,17,.14)] bg-white p-1.5 shadow-[0_8px_24px_rgba(17,17,17,.08)]">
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
                    className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-sm font-semibold text-[#111111] hover:bg-[#FBF8F0]"
                  >
                    <span>Đi tới {route.label}</span>
                    <span className="text-[11px] font-bold text-[#6B6455]">Module</span>
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-xs text-[#6B6455]">
                  Không tìm thấy module khớp với &ldquo;{searchQuery}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          className="hidden items-center gap-2 rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4638] md:flex"
          title="Trạng thái kết nối MQTT broker (từ /api/system/status)"
        >
          {mqttOk ? (
            <Wifi className="h-3.5 w-3.5 text-[#1F7A4D]" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-[#8A2B1B]" />
          )}
          <span className={mqttOk ? 'text-[#1F7A4D]' : 'text-[#8A2B1B]'}>
            MQTT {!mqttKnown ? '…' : mqttOk ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setBgOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white text-[#4A4638] transition-colors hover:border-[#111111] hover:text-[#111111] active:scale-[.96]"
            title="Đổi nền 3D"
            aria-label="Đổi nền 3D"
            aria-expanded={bgOpen}
          >
            <Palette className="h-4 w-4" />
          </button>
          {bgOpen && (
            <>
              <button
                type="button"
                aria-label="Đóng chọn nền"
                className="fixed inset-0 cursor-default"
                onClick={() => setBgOpen(false)}
              />
              <div className="absolute right-0 mt-1.5 w-64 overflow-hidden rounded-[12px] border border-[rgba(17,17,17,.14)] bg-white p-1.5 shadow-[0_10px_28px_rgba(17,17,17,.12)]">
                <p className="px-2.5 pb-1.5 pt-1 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#6B6455]">
                  Nền 3D động
                </p>
                {BACKGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => chooseBackground(preset.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left transition-colors ${
                      bgPreset === preset.id ? 'bg-[#111111] text-[#F2ECDC]' : 'text-[#111111] hover:bg-[#FBF8F0]'
                    }`}
                  >
                    <span>
                      <span className="block text-[12.5px] font-bold">{preset.label}</span>
                      <span className={`block text-[10.5px] font-semibold ${bgPreset === preset.id ? 'text-[#F2ECDC]/80' : 'text-[#6B6455]'}`}>
                        {preset.hint}
                      </span>
                    </span>
                    {bgPreset === preset.id && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className="relative grid h-9 w-9 place-items-center rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white text-[#4A4638] transition-colors hover:border-[#111111] hover:text-[#111111] active:scale-[.96]"
          title="Trung tâm Cảnh báo"
          aria-label="Trung tâm Cảnh báo"
        >
          <BellRing className="h-4 w-4" />
          {unack > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#8A2B1B] px-1 text-[9px] font-extrabold text-white">
              {unack}
            </span>
          )}
        </button>

        <div className="hidden items-center gap-2 rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4638] md:flex">
          <Clock className="h-3.5 w-3.5 text-[#111111]" />
          <span className="tabular-nums">{nowString || 'Đang tải giờ...'}</span>
        </div>

        <div className="flex items-center gap-2.5 border-l border-[rgba(17,17,17,.14)] pl-3">
          <div
            aria-hidden
            className="grid h-8 w-8 place-items-center rounded-full bg-[#111111] text-[11px] font-extrabold uppercase text-[#F2ECDC]"
          >
            {(userName || userEmail || '?').trim().charAt(0)}
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-xs font-extrabold leading-tight text-[#111111]">{userName}</p>
            <p className="text-[11px] leading-tight text-[#6B6455]">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[rgba(17,17,17,.14)] bg-white text-[#4A4638] hover:border-[#8A2B1B] hover:text-[#8A2B1B]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {signOutError && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-2 rounded-[10px] border border-[#8A2B1B] bg-white px-3 py-2 text-xs font-semibold text-[#8A2B1B] shadow-[0_8px_24px_rgba(17,17,17,.08)]">
          <AlertCircle className="h-4 w-4" />
          {signOutError}
        </div>
      )}
    </header>
  );
}
