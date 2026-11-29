'use client';

import { AlertsClient } from '@/components/campus/AlertsClient';
import { ClassroomClient } from '@/components/campus/ClassroomClient';
import { DashboardClient } from '@/components/campus/DashboardClient';
import { GardenClient } from '@/components/campus/GardenClient';
import { MasterControlClient } from '@/components/campus/MasterControlClient';
import { ParkingClient } from '@/components/campus/ParkingClient';
import { SettingsClient } from '@/components/campus/SettingsClient';
import { SwimmingPoolClient } from '@/components/campus/SwimmingPoolClient';
import { UsersClient } from '@/components/campus/UsersClient';
import type { WorkspaceModuleId } from '@/lib/workspace';

interface WorkspaceViewProps {
  module: WorkspaceModuleId;
  onNavigate: (module: WorkspaceModuleId) => void;
  wsConnected: boolean;
}

export function WorkspaceView({ module, onNavigate, wsConnected }: WorkspaceViewProps) {
  switch (module) {
    case 'dashboard':
      return <DashboardClient onNavigate={onNavigate} wsConnected={wsConnected} />;
    case 'parking':
      return <ParkingClient />;
    case 'swimming-pool':
      return <SwimmingPoolClient />;
    case 'garden':
      return <GardenClient />;
    case 'classroom':
      return <ClassroomClient />;
    case 'master-control':
      return <MasterControlClient />;
    case 'alerts':
      return <AlertsClient />;
    case 'users':
      return <UsersClient />;
    case 'settings':
      return <SettingsClient />;
  }
}
