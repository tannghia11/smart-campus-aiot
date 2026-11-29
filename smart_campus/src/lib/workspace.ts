import {
  BellRing,
  CarFront,
  Cpu,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  Settings,
  Users,
  Waves,
} from 'lucide-react';

export const WORKSPACE_MODULES = [
  { id: 'dashboard', label: 'Tổng quan Campus', icon: LayoutDashboard },
  { id: 'parking', label: 'Smart Parking', icon: CarFront },
  { id: 'swimming-pool', label: 'Smart Swimming Pool', icon: Waves },
  { id: 'garden', label: 'Smart Garden', icon: Leaf },
  { id: 'classroom', label: 'Smart Classroom', icon: GraduationCap },
  { id: 'master-control', label: 'Master & Thiết bị', icon: Cpu },
  { id: 'alerts', label: 'Trung tâm Cảnh báo', icon: BellRing },
  { id: 'users', label: 'Hồ sơ Sinh viên & Nhân sự', icon: Users },
  { id: 'settings', label: 'Cấu hình Hệ thống', icon: Settings },
] as const;

export type WorkspaceModuleId = (typeof WORKSPACE_MODULES)[number]['id'];

export const DEFAULT_MODULE: WorkspaceModuleId = 'dashboard';
