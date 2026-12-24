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
import { IoTDevicesClient } from '@/components/campus/IoTDevicesClient';
import { LiveTelemetryClient } from '@/components/campus/LiveTelemetryClient';
import { NetworkMonitorClient } from '@/components/campus/NetworkMonitorClient';
import { AutomationRulesClient } from '@/components/campus/AutomationRulesClient';
import { AnalyticsClient } from '@/components/campus/AnalyticsClient';
import { AccountsClient } from '@/components/campus/AccountsClient';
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
    case 'iot-devices':
      return <IoTDevicesClient />;
    case 'telemetry':
      return <LiveTelemetryClient />;
    case 'network-monitor':
      return <NetworkMonitorClient />;
    case 'automation-rules':
      return <AutomationRulesClient />;
    case 'analytics':
      return <AnalyticsClient />;
    case 'accounts':
      return <AccountsClient />;
  }
}
