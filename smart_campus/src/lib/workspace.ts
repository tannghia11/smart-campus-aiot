import {
  Activity,
  BarChart3,
  BellRing,
  CarFront,
  Cpu,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  Network,
  Settings,
  SlidersHorizontal,
  UserCog,
  Users,
  Waves,
  Workflow,
} from 'lucide-react';

export type NavGroupId = 'overview' | 'campus' | 'iot-core' | 'monitoring' | 'admin';

export const NAV_GROUPS: { id: NavGroupId; label: string }[] = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'campus', label: 'Campus Modules' },
  { id: 'iot-core', label: 'IoT Core' },
  { id: 'monitoring', label: 'Monitoring' },
  { id: 'admin', label: 'Administration' },
];

export const WORKSPACE_MODULES = [
  { id: 'dashboard', label: 'Tổng quan Campus', shortLabel: 'Tổng quan', icon: LayoutDashboard, group: 'overview' },
  { id: 'parking', label: 'Smart Parking', shortLabel: 'Parking', icon: CarFront, group: 'campus' },
  { id: 'swimming-pool', label: 'Smart Swimming Pool', shortLabel: 'Pool', icon: Waves, group: 'campus' },
  { id: 'garden', label: 'Smart Garden', shortLabel: 'Garden', icon: Leaf, group: 'campus' },
  { id: 'classroom', label: 'Smart Classroom', shortLabel: 'Classroom', icon: GraduationCap, group: 'campus' },
  { id: 'iot-devices', label: 'Thiết bị (Device Registry)', shortLabel: 'Thiết bị', icon: Cpu, group: 'iot-core' },
  { id: 'telemetry', label: 'Live Telemetry', shortLabel: 'Telemetry', icon: Activity, group: 'iot-core' },
  { id: 'network-monitor', label: 'MQTT & Network Monitoring', shortLabel: 'MQTT & Mạng', icon: Network, group: 'monitoring' },
  { id: 'automation-rules', label: 'Automation Rules', shortLabel: 'Luật tự động', icon: Workflow, group: 'monitoring' },
  { id: 'alerts', label: 'Trung tâm Cảnh báo', shortLabel: 'Cảnh báo', icon: BellRing, group: 'monitoring' },
  { id: 'analytics', label: 'Thống kê & Báo cáo', shortLabel: 'Thống kê', icon: BarChart3, group: 'monitoring' },
  { id: 'master-control', label: 'Master & Thiết bị', shortLabel: 'Master', icon: SlidersHorizontal, group: 'admin' },
  { id: 'accounts', label: 'Quản lý tài khoản', shortLabel: 'Tài khoản', icon: UserCog, group: 'admin', adminOnly: true },
  { id: 'users', label: 'Hồ sơ Sinh viên & Nhân sự', shortLabel: 'Hồ sơ', icon: Users, group: 'admin' },
  { id: 'settings', label: 'Cấu hình Hệ thống', shortLabel: 'Cấu hình', icon: Settings, group: 'admin' },
] as const;

export type WorkspaceModuleId = (typeof WORKSPACE_MODULES)[number]['id'];

export const DEFAULT_MODULE: WorkspaceModuleId = 'dashboard';

export function moduleMeta(id: WorkspaceModuleId) {
  return WORKSPACE_MODULES.find((m) => m.id === id) ?? WORKSPACE_MODULES[0];
}

export function groupLabel(id: WorkspaceModuleId): string {
  const meta = moduleMeta(id);
  return NAV_GROUPS.find((g) => g.id === meta.group)?.label ?? '';
}
