'use client';

import { Sticker } from '@/components/shared/Sticker';
import { MODULE_THEME } from '@/lib/moduleTheme';
import { groupLabel, moduleMeta, type WorkspaceModuleId } from '@/lib/workspace';

/**
 * Hero banner theo tung module: nen pattern SVG/CSS rieng + sticker minh hoa
 * + tieu de/mo ta. Chi trinh bay, khong goi API, khong doi logic.
 */
export function ModuleHero({ module }: { module: WorkspaceModuleId }) {
  const theme = MODULE_THEME[module];
  const meta = moduleMeta(module);
  return (
    <section
      className="module-hero relative mb-5 overflow-hidden rounded-[18px] border border-[rgba(17,17,17,.10)] bg-white"
      data-module={module}
      aria-label={`${meta.label} hero`}
    >
      {/* Lop pattern rieng module (SVG/CSS thuan, khong tai anh nang) */}
      <div aria-hidden className="module-hero-pattern absolute inset-0" data-module={module} />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: `linear-gradient(100deg, #FFFFFF 0%, #FFFFFF 42%, ${theme.tint} 100%)` }}
      />
      <div className="relative z-10 flex items-center justify-between gap-4 px-5 py-5 sm:px-6">
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#6B6455]">
            {groupLabel(module)} · Smart Campus AIoT
          </p>
          <h2 className="mt-1 truncate text-[20px] font-extrabold leading-tight tracking-tight text-[#111111] sm:text-[24px]">
            {theme.title}
          </h2>
          <p className="mt-1 line-clamp-2 max-w-2xl text-[12.5px] font-semibold leading-snug text-[#4A4638]">
            {theme.subtitle}
          </p>
        </div>
        <div className="hidden shrink-0 sm:block">
          <div className="group relative grid h-20 w-20 place-items-center rounded-[20px] border border-white/70 bg-white/70 backdrop-blur-sm shadow-[0_8px_24px_rgba(17,17,17,.08)]">
            <Sticker name={theme.sticker} size={52} idle />
          </div>
        </div>
      </div>
    </section>
  );
}
