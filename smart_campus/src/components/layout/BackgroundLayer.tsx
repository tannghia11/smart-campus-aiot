'use client';

import { useEffect, useState } from 'react';
import {
  BG_EVENT,
  readPreset,
  sceneForModule,
  type BackgroundPresetId,
} from '@/lib/backgroundPresets';
import type { WorkspaceModuleId } from '@/lib/workspace';

/**
 * Background 3D động — ảnh nền 3D (AI-rendered, /images/backgrounds) + lớp bóng/ánh sáng
 * chuyển động nhẹ (SVG/CSS). Người dùng chọn cảnh ở Header (lưu localStorage) hoặc
 * để "Tự động theo module". Tất cả animation tắt theo prefers-reduced-motion.
 */
export function BackgroundLayer({ module }: { module: WorkspaceModuleId }) {
  const [preset, setPreset] = useState<BackgroundPresetId>('auto');

  useEffect(() => {
    setPreset(readPreset());
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<BackgroundPresetId>).detail;
      setPreset(detail ?? readPreset());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'campus.background.preset') setPreset(readPreset());
    };
    window.addEventListener(BG_EVENT, onChange as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(BG_EVENT, onChange as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const scene = preset === 'auto' ? sceneForModule(module) : preset;
  if (scene === 'minimal') return <div aria-hidden className="bg-scene bg-scene-minimal" />;

  const hasPhoto = scene === 'campus' || scene === 'ocean' || scene === 'garden' || scene === 'tech' || scene === 'aurora';

  return (
    <div aria-hidden className="bg-scene" data-scene={scene}>
      {/* Ảnh nền 3D (Ken Burns chậm) */}
      {hasPhoto && <div className="bg3d-photo" data-scene={scene} />}

      {/* Lớp sáng/khối 3D nổi tinh tế phía trên ảnh */}
      {hasPhoto ? (
        <>
          <div className="bg3d-orb bg3d-orb-1" />
          <div className="bg3d-orb bg3d-orb-3" />
          {scene === 'ocean' && (
            <div className="bg3d-bubbles">
              {Array.from({ length: 10 }).map((_, i) => (
                <span
                  key={i}
                  className="bg3d-bubble"
                  style={{ left: `${8 + i * 9}%`, animationDelay: `${(i % 5) * 0.9}s`, animationDuration: `${7 + (i % 4)}s` }}
                />
              ))}
            </div>
          )}
          {scene === 'garden' && (
            <div className="bg3d-leaves">
              {Array.from({ length: 8 }).map((_, i) => (
                <svg
                  key={i}
                  className="bg3d-leaf"
                  viewBox="0 0 24 24"
                  style={{ left: `${6 + i * 12}%`, animationDelay: `${i * 0.9}s`, animationDuration: `${10 + (i % 4)}s` }}
                >
                  <path d="M3 20C3 10 10 4 21 4c0 11-7 17-15 16-1 0-2-.2-3-.6z" fill="rgba(31,122,77,.35)" />
                </svg>
              ))}
            </div>
          )}
          {scene === 'tech' && (
            <div className="bg3d-particles">
              {Array.from({ length: 14 }).map((_, i) => (
                <span
                  key={i}
                  className="bg3d-dot"
                  style={{ left: `${(i * 53) % 100}%`, top: `${(i * 29) % 100}%`, animationDelay: `${(i % 7) * 0.7}s` }}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="bg3d-floor" />
          <div className="bg3d-orb bg3d-orb-1" />
          <div className="bg3d-orb bg3d-orb-2" />
          <div className="bg3d-orb bg3d-orb-3" />
          <div className="bg3d-cube bg3d-cube-1">
            <span className="bg3d-face bg3d-face-front" />
            <span className="bg3d-face bg3d-face-back" />
            <span className="bg3d-face bg3d-face-left" />
            <span className="bg3d-face bg3d-face-right" />
            <span className="bg3d-face bg3d-face-top" />
            <span className="bg3d-face bg3d-face-bottom" />
          </div>
          <div className="bg3d-cube bg3d-cube-2">
            <span className="bg3d-face bg3d-face-front" />
            <span className="bg3d-face bg3d-face-back" />
            <span className="bg3d-face bg3d-face-left" />
            <span className="bg3d-face bg3d-face-right" />
            <span className="bg3d-face bg3d-face-top" />
            <span className="bg3d-face bg3d-face-bottom" />
          </div>
        </>
      )}
      <div className="bg3d-veil" />
    </div>
  );
}
