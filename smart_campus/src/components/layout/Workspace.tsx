'use client';

import { useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceView } from '@/components/layout/WorkspaceView';
import { useCampusWebSocket } from '@/hooks/useCampusWebSocket';
import { DEFAULT_MODULE, type WorkspaceModuleId } from '@/lib/workspace';
import { useAuth } from '@/providers/AuthProvider';

export function Workspace() {
  const [activeModule, setActiveModule] = useState<WorkspaceModuleId>(DEFAULT_MODULE);
  const { user } = useAuth();
  const { connected } = useCampusWebSocket();

  return (
    <AppShell
      userEmail={user?.email ?? ''}
      userName={user?.full_name ?? 'Người dùng Campus'}
      timezone="Asia/Ho_Chi_Minh"
      activeModule={activeModule}
      role={user?.role ?? 'student'}
      onNavigate={setActiveModule}
    >
      <WorkspaceView module={activeModule} onNavigate={setActiveModule} wsConnected={connected} />
    </AppShell>
  );
}
