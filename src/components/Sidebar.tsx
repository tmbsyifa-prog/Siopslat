import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  HardDrive,
  LayoutGrid,
  Lock,
  LogOut,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { MODULE_CONFIGS, SIDEBAR_GROUPS } from '../data/moduleConfigs';
import { SUPERADMIN_ONLY_MODULES, UserRole } from '../lib/roleAuth';
import { ActivePage, ModuleId } from '../types/data';
import { ModuleIcon } from './uiHelpers';

interface SidebarProps {
  activePage: ActivePage;
  onSelectPage: (page: ActivePage) => void;
  moduleCounts: Record<ModuleId, number>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  userEmail: string | null;
  userName: string | null;
  userRole: UserRole;
  onSignOut: () => void;
}

export function Sidebar({
  activePage,
  onSelectPage,
  moduleCounts,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
  userEmail,
  userName,
  userRole,
  onSignOut,
}: SidebarProps) {
  const isStaff = userRole === 'adminstaf';
  const [menuQuery, setMenuQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return SIDEBAR_GROUPS.map((group) => {
      const items = MODULE_CONFIGS.filter((m) => {
        if (m.group !== group.id) return false;
        if (!q) return true;
        return (
          m.label.toLowerCase().includes(q) ||
          m.shortLabel.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
        );
      });
      return { ...group, items };
    }).filter((g) => g.items.length > 0);
  }, [menuQuery]);

  const handleNav = (page: ActivePage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  const sidebarContent = (isMobileView: boolean) => {
    const isNarrow = collapsed && !isMobileView;

    return (
      <div className="flex h-full flex-col glass-panel-strong border-y-0 border-l-0 border-r border-[var(--border-hairline)]">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--border-hairline)] ${
            isNarrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500 rounded-lg"
            title="SIOPS LAT"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-yellow-600/15 dark:bg-yellow-500/15 border border-yellow-600/30 dark:border-yellow-500/30 text-yellow-700 dark:text-yellow-400">
              <Shield className="h-4.5 w-4.5" />
            </div>
            {!isNarrow && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                  SIOPS LAT
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                  Latihan & Operasional
                </div>
              </div>
            )}
          </button>

          {isMobileView ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          ) : !isNarrow ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Ringkas sidebar"
              title="Ringkas sidebar"
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Menu Filter inside Sidebar */}
        {!isNarrow && (
          <div className="px-3 pt-3 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Cari menu..."
                aria-label="Cari menu sidebar"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/50 dark:focus:border-yellow-500/50 focus:outline-none focus:ring-1 focus:ring-yellow-500/30 transition-colors"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery('')}
                  aria-label="Hapus pencarian menu"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Navigation */}
        <nav
          aria-label="Navigasi utama"
          className="flex-1 overflow-y-auto px-2.5 py-2 space-y-5"
        >
          {/* Overview & Drive links */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              title="Ringkasan Dashboard"
              className={`group flex w-full items-center rounded-xl border transition-all duration-150 ${
                isNarrow ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
              } ${
                activePage === 'dashboard'
                  ? 'border-yellow-600/35 dark:border-yellow-500/35 bg-yellow-600/12 dark:bg-yellow-500/14 text-yellow-800 dark:text-yellow-300 font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid
                className={`h-4 w-4 shrink-0 ${
                  activePage === 'dashboard'
                    ? 'text-yellow-700 dark:text-yellow-400'
                    : 'text-[var(--text-muted)] group-hover:text-yellow-700 dark:group-hover:text-yellow-400'
                }`}
              />
              {!isNarrow && (
                <span className="truncate text-[13px] whitespace-nowrap">
                  Ringkasan Dashboard
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('google-drive')}
              title={isStaff ? 'Arsip Google Drive (Khusus Superadmin)' : 'Arsip Google Drive'}
              className={`group flex w-full items-center rounded-xl border transition-all duration-150 ${
                isNarrow ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2'
              } ${
                activePage === 'google-drive'
                  ? 'border-yellow-600/35 dark:border-yellow-500/35 bg-yellow-600/12 dark:bg-yellow-500/14 text-yellow-800 dark:text-yellow-300 font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
              } ${isStaff ? 'opacity-65' : ''}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <HardDrive
                  className={`h-4 w-4 shrink-0 ${
                    activePage === 'google-drive'
                      ? 'text-yellow-700 dark:text-yellow-400'
                      : 'text-[var(--text-muted)] group-hover:text-yellow-700 dark:group-hover:text-yellow-400'
                  }`}
                />
                {!isNarrow && (
                  <span className="truncate text-[13px] whitespace-nowrap">
                    Arsip Google Drive
                  </span>
                )}
              </span>
              {!isNarrow && isStaff && (
                <Lock className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
              )}
            </button>
          </div>

          {/* Grouped 15 Modules */}
          {filteredGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {!isNarrow && (
                <div className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const isActive = activePage === item.id;
                const count = moduleCounts[item.id] ?? 0;
                const isRestricted =
                  isStaff && SUPERADMIN_ONLY_MODULES.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={
                      isRestricted
                        ? `${item.label} (Khusus Superadmin)`
                        : item.label
                    }
                    className={`group flex w-full items-center rounded-xl border transition-all duration-150 ${
                      isNarrow
                        ? 'justify-center px-2 py-2.5'
                        : 'justify-between gap-2 px-3 py-2'
                    } ${
                      isActive
                        ? 'border-yellow-600/35 dark:border-yellow-500/35 bg-yellow-600/12 dark:bg-yellow-500/14 text-yellow-800 dark:text-yellow-300 font-semibold'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                    } ${isRestricted ? 'opacity-65' : ''}`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <ModuleIcon
                        name={item.iconName}
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-yellow-700 dark:text-yellow-400'
                            : 'text-[var(--text-muted)] group-hover:text-yellow-700 dark:group-hover:text-yellow-400'
                        }`}
                      />
                      {!isNarrow && (
                        <span className="truncate text-[13px] whitespace-nowrap">
                          {item.shortLabel}
                        </span>
                      )}
                    </span>
                    {!isNarrow &&
                      (isRestricted ? (
                        <Lock className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <span
                          className={`shrink-0 font-mono text-[11px] tabular-nums ${
                            isActive
                              ? 'text-yellow-800 dark:text-yellow-300'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {count}
                        </span>
                      ))}
                  </button>
                );
              })}
            </div>
          ))}

          {filteredGroups.length === 0 && !isNarrow && (
            <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
              Menu tidak ditemukan.
            </div>
          )}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="shrink-0 border-t border-[var(--border-hairline)] p-3 space-y-2">
          {!isNarrow && (userName || userEmail) && (
            <div className="px-2 min-w-0">
              {userName && (
                <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {userName}
                </div>
              )}
              <div className="truncate text-[11px] font-medium text-yellow-700 dark:text-yellow-400">
                {isStaff ? 'Admin Staf · Mode Pantau' : 'Superadmin · Akses Penuh'}
              </div>
              {userEmail && userEmail !== userName && (
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {userEmail}
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onSignOut}
            title="Keluar akun"
            className={`flex w-full items-center rounded-xl py-2 text-xs text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer ${
              isNarrow ? 'justify-center px-2' : 'gap-2 px-3'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isNarrow && <span className="whitespace-nowrap">Keluar Akun</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:sticky lg:top-0 lg:block lg:h-screen shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[74px]' : 'w-[264px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Tutup navigasi"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
