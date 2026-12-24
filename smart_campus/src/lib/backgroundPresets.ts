export type BackgroundPresetId = 'auto' | 'campus' | 'ocean' | 'garden' | 'tech' | 'aurora' | 'minimal';

export interface BackgroundPreset {
  id: BackgroundPresetId;
  label: string;
  hint: string;
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { id: 'auto', label: 'Tự động theo module', hint: 'Mỗi trang một cảnh 3D riêng' },
  { id: 'campus', label: 'Campus 3D', hint: 'Ảnh 3D khuôn viên + bóng nổi' },
  { id: 'ocean', label: 'Đại dương 3D', hint: 'Ảnh 3D hồ bơi + bong bóng' },
  { id: 'garden', label: 'Vườn 3D', hint: 'Ảnh 3D nhà kính + lá rơi' },
  { id: 'tech', label: 'Tech 3D', hint: 'Ảnh 3D công nghệ + hạt sáng' },
  { id: 'aurora', label: 'Aurora 3D', hint: 'Ảnh 3D dải sáng mềm' },
  { id: 'minimal', label: 'Tối giản', hint: 'Nền kem trơn' },
];

export const BG_STORAGE_KEY = 'campus.background.preset';
export const BG_EVENT = 'campus-background-change';

export function readPreset(): BackgroundPresetId {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(BG_STORAGE_KEY);
    if (raw && BACKGROUND_PRESETS.some((p) => p.id === raw)) return raw as BackgroundPresetId;
  } catch {
    // ignore
  }
  return 'auto';
}

export function writePreset(id: BackgroundPresetId): void {
  try {
    window.localStorage.setItem(BG_STORAGE_KEY, id);
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(BG_EVENT, { detail: id }));
}

/** Khi chon "auto": map module -> canh 3D phu hop. */
export function sceneForModule(module: string): Exclude<BackgroundPresetId, 'auto'> {
  switch (module) {
    case 'dashboard':
    case 'master-control':
      return 'campus';
    case 'parking':
      return 'tech';
    case 'swimming-pool':
      return 'ocean';
    case 'garden':
      return 'garden';
    case 'alerts':
      return 'aurora';
    case 'settings':
    case 'users':
      return 'minimal';
    default:
      return 'tech';
  }
}
