import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  HardDrive,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDateId,
  formatRupiah,
} from '../hooks/useOpsStore';
import { FieldDef, ModuleConfig, OpsRecord } from '../types/data';
import { getStatusTextClass, ModuleIcon } from './uiHelpers';

interface ModuleTableViewProps {
  config: ModuleConfig;
  records: OpsRecord[];
  highlightedId: string | null;
  onAdd: () => void;
  onView: (record: OpsRecord) => void;
  onEdit: (record: OpsRecord) => void;
  onDelete: (record: OpsRecord) => void;
  onExportCsv: () => void;
  onSaveToDrive?: () => void;
  readOnly?: boolean;
}

function renderCellValue(field: FieldDef, record: OpsRecord): string {
  const val = record[field.key];
  if (val === undefined || val === null || val === '') return '-';
  if (field.type === 'currency') return formatRupiah(Number(val) || 0);
  if (field.type === 'date') return formatDateId(String(val));
  if (field.type === 'number') {
    const formatted = Number(val).toLocaleString('id-ID');
    return field.suffix ? `${formatted} ${field.suffix}` : formatted;
  }
  return String(val);
}

export function ModuleTableView({
  config,
  records,
  highlightedId,
  onAdd,
  onView,
  onEdit,
  onDelete,
  onExportCsv,
  onSaveToDrive,
  readOnly = false,
}: ModuleTableViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const visibleColumns = useMemo(
    () => config.fields.filter((f) => f.tableVisible),
    [config]
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (
        statusFilter !== 'ALL' &&
        String(rec[config.statusField] ?? '') !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return config.fields.some((f) => {
        const val = rec[f.key];
        return val !== undefined && String(val).toLowerCase().includes(q);
      });
    });
  }, [records, query, statusFilter, config]);

  const budgetStats = useMemo(() => {
    if (!config.isBudget) return null;
    const pagu = filteredRecords.reduce((s, r) => s + (Number(r.pagu) || 0), 0);
    const realisasi = filteredRecords.reduce(
      (s, r) => s + (Number(r.realisasi) || 0),
      0
    );
    const sisa = Math.max(0, pagu - realisasi);
    const persen = pagu > 0 ? Math.round((realisasi / pagu) * 100) : 0;
    return { pagu, realisasi, sisa, persen };
  }, [config.isBudget, filteredRecords]);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5 max-w-2xl">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-yellow-600/30 dark:border-yellow-500/30 bg-yellow-600/12 dark:bg-yellow-500/12 text-yellow-700 dark:text-yellow-400">
            <ModuleIcon name={config.iconName} className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {config.label}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              {config.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          {!readOnly && onSaveToDrive && (
            <button
              type="button"
              onClick={onSaveToDrive}
              disabled={records.length === 0}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] glass-panel px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <HardDrive className="h-3.5 w-3.5 text-yellow-700 dark:text-yellow-400" />
              Simpan ke Drive
            </button>
          )}
          <button
            type="button"
            onClick={onExportCsv}
            disabled={records.length === 0}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] glass-panel px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={onAdd}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tambah Data
            </button>
          )}
        </div>
      </div>

      {/* Budget KPI Summary Strip (only for budget modules) */}
      {budgetStats && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="glass-panel rounded-2xl p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Pagu</div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {formatRupiah(budgetStats.pagu)}
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Realisasi</span>
              <span className="font-mono font-semibold tabular-nums text-yellow-700 dark:text-yellow-400">
                {budgetStats.persen}%
              </span>
            </div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-yellow-700 dark:text-yellow-400">
              {formatRupiah(budgetStats.realisasi)}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full rounded-full bg-yellow-700 dark:bg-yellow-500 transition-all duration-300"
                style={{ width: `${Math.min(100, budgetStats.persen)}%` }}
              />
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <div className="text-xs text-[var(--text-muted)]">Sisa Anggaran</div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {formatRupiah(budgetStats.sisa)}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="glass-panel rounded-2xl p-3 sm:p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari di ${config.label}...`}
            aria-label={`Cari di ${config.label}`}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2 pl-9 pr-8 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/50 dark:focus:border-yellow-500/50 focus:outline-none focus:ring-1 focus:ring-yellow-500/30 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-yellow-700/15 dark:bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border border-yellow-600/35 dark:border-yellow-500/35'
                : 'border border-transparent bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Semua ({records.length})
          </button>
          {config.statusOptions.map((st) => {
            const count = records.filter(
              (r) => String(r[config.statusField] ?? '') === st
            ).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-yellow-700/15 dark:bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border border-yellow-600/35 dark:border-yellow-500/35'
                    : 'border border-transparent bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Data Table Card */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {filteredRecords.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
              <ModuleIcon name={config.iconName} className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {records.length === 0
                  ? `Belum ada data pada ${config.label}`
                  : 'Tidak ada data yang cocok dengan filter'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {records.length === 0
                  ? 'Tambahkan catatan pertama untuk mulai mengelola data modul ini.'
                  : 'Coba ubah kata kunci pencarian atau pilih filter status lain.'}
              </p>
            </div>
            {records.length === 0 && !readOnly ? (
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 py-2 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Tambah Data Pertama
              </button>
            ) : records.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('ALL');
                }}
                className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Reset Filter
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                  {visibleColumns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 text-[11px] font-semibold tracking-wide text-[var(--text-muted)] whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                  {config.isBudget && (
                    <th className="px-4 py-3 text-right text-[11px] font-semibold tracking-wide text-[var(--text-muted)] whitespace-nowrap">
                      Sisa
                    </th>
                  )}
                  <th className="px-4 py-3 text-right text-[11px] font-semibold tracking-wide text-[var(--text-muted)] whitespace-nowrap">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredRecords.map((record) => {
                  const isHighlighted = highlightedId === record.id;
                  return (
                    <tr
                      key={record.id}
                      onClick={() => onView(record)}
                      className={`group cursor-pointer transition-colors ${
                        isHighlighted
                          ? 'bg-yellow-500/14'
                          : 'hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {visibleColumns.map((col) => {
                        const isStatusCol = col.key === config.statusField;
                        const isPrimaryCol = col.key === config.primaryTitleField;
                        const rawText = renderCellValue(col, record);
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-3.5 text-[13px] align-middle ${
                              col.align === 'right' ? 'text-right' : 'text-left'
                            } ${col.mono ? 'font-mono text-xs tabular-nums' : ''} ${
                              isStatusCol
                                ? `font-semibold whitespace-nowrap ${getStatusTextClass(
                                    String(record[col.key] ?? '')
                                  )}`
                                : isPrimaryCol
                                ? 'font-medium text-[var(--text-primary)] max-w-[260px]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            <span
                              className={
                                isPrimaryCol ? 'line-clamp-2' : 'whitespace-nowrap'
                              }
                            >
                              {rawText}
                            </span>
                          </td>
                        );
                      })}
                      {config.isBudget && (
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {formatRupiah(
                            Math.max(
                              0,
                              (Number(record.pagu) || 0) -
                                (Number(record.realisasi) || 0)
                            )
                          )}
                        </td>
                      )}
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onView(record)}
                            aria-label="Lihat detail"
                            title="Detail"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {!readOnly && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEdit(record)}
                                aria-label="Edit data"
                                title="Edit"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-yellow-500/15 hover:text-yellow-700 dark:hover:text-yellow-400 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDelete(record)}
                                aria-label="Hapus data"
                                title="Hapus"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-400 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] px-4 py-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
          <span>
            Menampilkan {filteredRecords.length} dari {records.length} catatan
          </span>
          <span>
            {readOnly
              ? 'Mode pantau · Klik baris untuk melihat rincian'
              : 'Klik baris untuk melihat rincian lengkap'}
          </span>
        </div>
      </div>
    </div>
  );
}
