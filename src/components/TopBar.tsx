import React from 'react';
import {
  Menu,
  Moon,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { MODULE_CONFIG_MAP, SIDEBAR_GROUPS } from '../data/moduleConfigs';
import { ActivePage } from '../types/data';

interface TopBarProps {
  activePage: ActivePage;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onOpenSearch: () => void;
  onPrimaryAdd: () => void;
  isReadOnly?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function TopBar({
  activePage,
  isDark,
  onToggleTheme,
  onOpenMobileMenu,
  sidebarCollapsed,
  onToggleSidebarCollapse,
  onOpenSearch,
  onPrimaryAdd,
  isReadOnly = false,
  onRefresh,
  isRefreshing = false,
}: TopBarProps) {
  const activeConfig =
    activePage === 'dashboard' || activePage === 'google-drive'
      ? null
      : MODULE_CONFIG_MAP[activePage];
  const groupLabel = activeConfig
    ? SIDEBAR_GROUPS.find((g) => g.id === activeConfig.group)?.label
    : null;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-hairline)] glass-panel-strong px-4 sm:px-6 lg:px-8">
      {/* Left Zone: Menu toggle + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] lg:hidden transition-colors"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        {sidebarCollapsed && (
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            aria-label="Perluas sidebar"
            title="Perluas sidebar"
            className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}

        <div className="min-w-0">
          {activeConfig ? (
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {groupLabel}
              </span>
              <span className="hidden sm:inline text-[var(--text-muted)]" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {activeConfig.label}
              </h1>
            </div>
          ) : activePage === 'google-drive' ? (
            <h1 className="truncate text-sm sm:text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
              Arsip Google Drive
            </h1>
          ) : (
            <h1 className="truncate text-sm sm:text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
              Ringkasan Latihan & Operasional
            </h1>
          )}
        </div>
      </div>

      {/* Right Zone: Search Trigger, Theme Toggle, Primary Action */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-10 items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 text-xs text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
          aria-label="Pencarian global"
        >
          <Search className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0" />
          <span className="hidden md:inline">Cari semua data...</span>
          <kbd className="hidden md:inline-block rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            Ctrl+K
          </kbd>
        </button>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Segarkan data terbaru"
            title="Segarkan data"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-yellow-700 dark:hover:text-yellow-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
            />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan tema terang' : 'Aktifkan tema malam'}
          title={isDark ? 'Tema Siang' : 'Tema Malam'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-yellow-700 dark:hover:text-yellow-400 transition-colors"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {isReadOnly ? (
          <span className="hidden sm:inline text-xs font-medium text-[var(--text-muted)] whitespace-nowrap px-2">
            Mode Pantau
          </span>
        ) : (
          <button
            type="button"
            onClick={onPrimaryAdd}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 px-3.5 sm:px-4 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Tambah Data</span>
          </button>
        )}
      </div>
    </header>
  );
}
