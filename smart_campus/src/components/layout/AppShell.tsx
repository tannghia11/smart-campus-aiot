'use client';

import { useEffect, useState } from 'react';
import type { WorkspaceModuleId } from '@/lib/workspace';
import { Header } from './Header';
import { FloatingAssistant } from '@/components/campus/FloatingAssistant';
import { AlertToaster } from '@/components/campus/AlertToaster';
import { Sidebar } from './Sidebar';
import { cn } from '@/lib/utils';
import { ModuleHero } from './ModuleHero';

interface AppShellProps {
  userEmail: string;
  userName: string;
  timezone: string;
  activeModule: WorkspaceModuleId;
  onNavigate: (module: WorkspaceModuleId) => void;
  children: React.ReactNode;
}

const COLLAPSE_KEY = 'campus.sidebar.collapsed';

export function AppShell({
  userEmail,
  userName,
  timezone,
  activeModule,
  onNavigate,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-[#111111] focus:px-4 focus:py-2 focus:text-white"
      >
        Chuyển tới nội dung chính
      </a>
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        activeModule={activeModule}
        onNavigate={onNavigate}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className={cn('transition-[padding] duration-150', collapsed ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        {/* Lop nen trang rieng tung module (SVG/CSS pattern, rat nhe, khong tai anh) */}
        <div aria-hidden className="module-page-bg pointer-events-none fixed inset-0 z-0" data-module={activeModule} />
        <Header
          onOpenMobileMenu={() => setMobileOpen(true)}
          userEmail={userEmail}
          userName={userName}
          timezone={timezone}
          activeModule={activeModule}
          onNavigate={onNavigate}
        />
        <main id="main-content" className="relative z-10 px-4 py-5 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1440px]">
            <ModuleHero module={activeModule} />
            {children}
          </div>
        </main>
        <AlertToaster />
        <FloatingAssistant />
      </div>
    </div>
  );
}
