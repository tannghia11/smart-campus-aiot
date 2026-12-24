import type { WorkspaceModuleId } from './workspace';

export interface ModuleTheme {
  /** Mo ta ngan cho hero */
  title: string;
  subtitle: string;
  /** Sticker minh hoa hero */
  sticker: 'leaf' | 'drop' | 'car' | 'grade' | 'robot' | 'bell' | 'chart' | 'wifi' | 'cpu' | 'gear' | 'gate' | 'shower' | 'fan' | 'bulb' | 'pump' | 'flame' | 'shield' | 'sun';
  /** Mau overlay hero (rgba) */
  tint: string;
}

export const MODULE_THEME: Record<WorkspaceModuleId, ModuleTheme> = {
  dashboard: {
    title: 'Smart Campus Control Center',
    subtitle: 'Toàn cảnh khuôn viên: thiết bị, cảnh báo, năng lượng và hoạt động thời gian thực.',
    sticker: 'robot',
    tint: 'rgba(15,110,110,.10)',
  },
  parking: {
    title: 'Smart Parking',
    subtitle: 'Giám sát bãi xe, barie RFID, sức chứa và lịch sử phương tiện.',
    sticker: 'car',
    tint: 'rgba(183,121,31,.10)',
  },
  'swimming-pool': {
    title: 'Smart Swimming Pool',
    subtitle: 'Mực nước, cổng servo, vòi sen và hệ thống tắm tráng thông minh.',
    sticker: 'drop',
    tint: 'rgba(37,99,168,.12)',
  },
  garden: {
    title: 'Smart Garden',
    subtitle: 'Nông nghiệp thông minh: độ ẩm đất, nhiệt độ, tưới tự động và thiết bị.',
    sticker: 'leaf',
    tint: 'rgba(31,122,77,.10)',
  },
  classroom: {
    title: 'Smart Classroom A101',
    subtitle: 'Điều khiển phòng học thông minh, cảm biến môi trường và trợ lý giọng nói.',
    sticker: 'grade',
    tint: 'rgba(76,107,232,.10)',
  },
  'iot-devices': {
    title: 'Device Registry',
    subtitle: 'Danh sách thiết bị IoT, nhóm khu vực, kết nối và thông tin phần cứng.',
    sticker: 'cpu',
    tint: 'rgba(17,17,17,.06)',
  },
  telemetry: {
    title: 'Live Telemetry',
    subtitle: 'Khám phá dữ liệu cảm biến theo node, key và khoảng thời gian.',
    sticker: 'chart',
    tint: 'rgba(15,110,110,.10)',
  },
  'network-monitor': {
    title: 'MQTT & Network Monitoring',
    subtitle: 'Kết nối broker, hàng đợi xử lý, độ trễ và trạng thái các node.',
    sticker: 'wifi',
    tint: 'rgba(37,99,168,.10)',
  },
  'automation-rules': {
    title: 'Automation Rules',
    subtitle: 'Dòng điều kiện tự động hoá đang vận hành (chỉ xem).',
    sticker: 'gear',
    tint: 'rgba(15,110,110,.10)',
  },
  alerts: {
    title: 'Alert Center',
    subtitle: 'Theo dõi, lọc, xác nhận và xuất cảnh báo toàn hệ thống.',
    sticker: 'bell',
    tint: 'rgba(138,43,27,.10)',
  },
  analytics: {
    title: 'Analytics & Reports',
    subtitle: 'Tổng hợp hoạt động bãi xe, hồ bơi, vườn và cảnh báo.',
    sticker: 'chart',
    tint: 'rgba(15,110,110,.10)',
  },
  'master-control': {
    title: 'Master & Devices',
    subtitle: 'Hạ tầng hệ thống, danh sách node, lịch sử lệnh và chẩn đoán.',
    sticker: 'cpu',
    tint: 'rgba(17,17,17,.07)',
  },
  users: {
    title: 'Profiles & Access',
    subtitle: 'Hồ sơ sinh viên, nhân sự và quyền ra vào khuôn viên.',
    sticker: 'grade',
    tint: 'rgba(76,107,232,.08)',
  },
  settings: {
    title: 'System Settings',
    subtitle: 'Cấu hình ngưỡng cảnh báo, vận hành và tài khoản quản trị.',
    sticker: 'gear',
    tint: 'rgba(17,17,17,.06)',
  },
};
