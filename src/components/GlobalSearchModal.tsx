import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { MODULE_CONFIGS, MODULE_CONFIG_MAP } from '../data/moduleConfigs';
import { ModuleId, SearchResultItem } from '../types/data';
import { formatDateId } from '../hooks/useOpsStore';
import { getStatusTextClass, ModuleIcon } from './uiHelpers';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  globalSearch: (query: string) => SearchResultItem[];
  onSelectResult: (moduleId: ModuleId, recordId?: string) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  globalSearch,
  onSelectResult,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => globalSearch(query), [globalSearch, query]);

  const matchedModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MODULE_CONFIGS.slice(0, 6);
    return MODULE_CONFIGS.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm px-4 pt-[10vh] sm:pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian global lintas modul"
    >
      <button
        type="button"
        aria-label="Tutup pencarian"
        onClick={onClose}
        className="fixed inset-0"
      />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl glass-panel-strong border border-[var(--border-gold)] shadow-2xl">
        {/* Input Bar */}
        <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-yellow-700 dark:text-yellow-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nomor ST, nama personel, lokasi, munisi, anggaran, atau nama modul..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Bersihkan kata kunci"
              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-hairline)] px-2 py-1 font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            Esc
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {matchedModules.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {query.trim() ? 'Modul Terkait' : 'Pintasan Modul'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      onSelectResult(mod.id);
                      onClose();
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-transparent bg-[var(--surface-subtle)] px-3 py-2.5 text-left hover:border-yellow-600/35 dark:hover:border-yellow-500/35 transition-colors"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <ModuleIcon
                        name={mod.iconName}
                        className="h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400"
                      />
                      <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {mod.label}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {query.trim() && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                Hasil Data ({results.length})
              </div>
              {results.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-hairline)] py-8 text-center text-xs text-[var(--text-muted)]">
                  Tidak ada catatan yang cocok dengan &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="space-y-1">
                  {results.map((item) => {
                    const mod = MODULE_CONFIG_MAP[item.moduleId];
                    return (
                      <button
                        key={`${item.moduleId}-${item.recordId}`}
                        type="button"
                        onClick={() => {
                          onSelectResult(item.moduleId, item.recordId);
                          onClose();
                        }}
                        className="flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <ModuleIcon
                            name={mod.iconName}
                            className="mt-0.5 h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                              <span>{item.moduleLabel}</span>
                              {item.subtitle && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {item.subtitle}
                                  </span>
                                </>
                              )}
                              {item.date && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {formatDateId(item.date)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        {item.status && (
                          <span
                            className={`shrink-0 text-[11px] font-medium whitespace-nowrap ${getStatusTextClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
