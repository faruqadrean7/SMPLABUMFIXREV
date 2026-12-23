'use client';

import React from 'react';
import Link from 'next/link';
import { LayoutGrid } from 'lucide-react';

export type PortalBottomNavTheme = 'guru' | 'siswa' | 'ortu';

export interface MobileBottomNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  hasDot?: boolean;
}

const THEME_STYLES: Record<
  PortalBottomNavTheme,
  {
    activeText: string;
    activePill: string;
    dotBg: string;
    menuHover: string;
  }
> = {
  guru: {
    activeText: 'text-blue-900 font-bold',
    activePill: 'bg-blue-50 text-blue-900 ring-1 ring-blue-200/80',
    dotBg: 'bg-amber-500',
    menuHover: 'hover:bg-blue-50 hover:text-blue-900',
  },
  siswa: {
    activeText: 'text-indigo-700 font-bold',
    activePill: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80',
    dotBg: 'bg-rose-500',
    menuHover: 'hover:bg-indigo-50 hover:text-indigo-700',
  },
  ortu: {
    activeText: 'text-emerald-800 font-bold',
    activePill: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80',
    dotBg: 'bg-amber-500',
    menuHover: 'hover:bg-emerald-50 hover:text-emerald-800',
  },
};

/**
 * Sticky bottom quick-navigation bar for mobile viewports (< lg).
 * Provides thumb-friendly access to primary portal routes plus the full drawer.
 */
export function MobileBottomNav({
  items,
  theme,
  onOpenMenu,
  menuOpen = false,
  menuHref,
  menuActive = false,
  ariaLabel = 'Navigasi cepat mobile',
}: {
  items: MobileBottomNavItem[];
  theme: PortalBottomNavTheme;
  onOpenMenu: () => void;
  menuOpen?: boolean;
  menuHref?: string;
  menuActive?: boolean;
  ariaLabel?: string;
}) {
  const styles = THEME_STYLES[theme];

  return (
    <nav
      aria-label={ariaLabel}
      className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center gap-0.5 px-1.5 py-1.5">
        {items.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[11px] transition-colors active:scale-95 ${
                item.isActive ? styles.activePill : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 font-medium'
              }`}
            >
              <div className="relative">
                <Icon className="w-4 h-4 shrink-0" />
                {item.hasDot && (
                  <span
                    className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full ${styles.dotBg} ring-2 ring-white`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className={`truncate max-w-full leading-tight ${item.isActive ? styles.activeText : ''}`}>
                {item.label}
              </span>
            </Link>
          );
        })}

        {menuHref ? (
          <Link
            href={menuHref}
            aria-current={menuActive ? 'page' : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-colors ${menuActive ? styles.activePill : 'text-slate-600 ' + styles.menuHover}`}
          >
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
            <span>Menu</span>
          </Link>
        ) : <button
          type="button"
          onClick={onOpenMenu}
          aria-expanded={menuOpen}
          aria-label="Menu lainnya"
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[11px] font-medium text-slate-600 transition-colors active:scale-95 ${
            menuOpen ? styles.activePill : styles.menuHover
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full leading-tight">Menu</span>
        </button>}
      </div>
    </nav>
  );
}
