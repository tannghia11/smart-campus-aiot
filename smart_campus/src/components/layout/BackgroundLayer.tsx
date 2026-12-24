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
 * Background 3D động (SVG/CSS thuan, khong tai anh) — doi theo lua chon nguoi dung
 * (localStorage) hoac tu dong theo module. Tat animation khi prefers-reduced-motion.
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

  return (
    <div aria-hidden className="bg-scene" data-scene={scene}>
      {/* San luoi 3D phoi canh (chi dien khi scene tech/campus) */}
      <div className="bg3d-floor" />
      {/* Cac mat troi / quang sang 3D trôi noi */}
      <div className="bg3d-orb bg3d-orb-1" />
      <div className="bg3d-orb bg3d-orb-2" />
      <div className="bg3d-orb bg3d-orb-3" />
      {/* Khoi lap phuong 3D xoay */}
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
      {/* Song nuoc (ocean) */}
      {scene === 'ocean' && (
        <>
          <svg className="bg3d-wave bg3d-wave-1" viewBox="0 0 1440 220" preserveAspectRatio="none">
            <path d="M0,90 C240,20 480,160 720,96 C960,32 1200,150 1440,80 L1440,220 L0,220 Z" fill="rgba(47,166,224,.18)" />
          </svg>
          <svg className="bg3d-wave bg3d-wave-2" viewBox="0 0 1440 220" preserveAspectRatio="none">
            <path d="M0,120 C220,60 460,170 720,120 C980,70 1220,160 1440,110 L1440,220 L0,220 Z" fill="rgba(15,110,110,.14)" />
          </svg>
          <div className="bg3d-bubbles">
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="bg3d-bubble" style={{ left: `${6 + i * 8}%`, animationDelay: `${(i % 6) * 0.9}s`, animationDuration: `${7 + (i % 4)}s` }} />
            ))}
          </div>
        </>
      )}
      {/* La cay roi + nang (garden) */}
      {scene === 'garden' && (
        <>
          <div className="bg3d-sun" />
          <div className="bg3d-leaves">
            {Array.from({ length: 10 }).map((_, i) => (
              <svg key={i} className="bg3d-leaf" viewBox="0 0 24 24" style={{ left: `${5 + i * 9.5}%`, animationDelay: `${i * 0.8}s`, animationDuration: `${9 + (i % 4)}s` }}>
                <path d="M3 20C3 10 10 4 21 4c0 11-7 17-15 16-1 0-2-.2-3-.6z" fill="rgba(31,122,77,.30)" />
              </svg>
            ))}
          </div>
        </>
      )}
      {/* Aurora */}
      {scene === 'aurora' && (
        <>
          <div className="bg3d-aurora bg3d-aurora-1" />
          <div className="bg3d-aurora bg3d-aurora-2" />
        </>
      )}
      {/* May troi + toa nha skyline (campus) */}
      {scene === 'campus' && (
        <>
          <svg className="bg3d-skyline" viewBox="0 0 1440 260" preserveAspectRatio="none">
            <g fill="rgba(17,17,17,.07)">
              <rect x="80" y="120" width="120" height="140" rx="6" />
              <rect x="230" y="70" width="90" height="190" rx="6" />
              <rect x="350" y="150" width="140" height="110" rx="6" />
              <rect x="620" y="90" width="110" height="170" rx="6" />
              <rect x="760" y="40" width="80" height="220" rx="6" />
              <rect x="1080" y="120" width="130" height="140" rx="6" />
              <rect x="1240" y="80" width="100" height="180" rx="6" />
            </g>
            <g fill="rgba(15,110,110,.18)">
              {Array.from({ length: 60 }).map((_, i) => (
                <rect key={i} x={96 + (i % 10) * 130 + Math.floor(i / 10) * 8} y={140 + ((i * 37) % 90)} width="8" height="10" rx="1" />
              ))}
            </g>
          </svg>
          <div className="bg3d-cloud bg3d-cloud-1" />
          <div className="bg3d-cloud bg3d-cloud-2" />
        </>
      )}
      {/* Hat sang / neural (tech) */}
      {scene === 'tech' && (
        <div className="bg3d-particles">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} className="bg3d-dot" style={{ left: `${(i * 53) % 100}%`, top: `${(i * 29) % 100}%`, animationDelay: `${(i % 7) * 0.7}s` }} />
          ))}
        </div>
      )}
      <div className="bg3d-veil" />
    </div>
  );
}
