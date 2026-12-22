import React, { useEffect } from 'react';
import { ExternalLink, HardDrive, Pencil, Trash2, X } from 'lucide-react';
import { formatDateId, formatRupiah } from '../hooks/useOpsStore';
import { isValidDriveUrl } from '../lib/googleDrive';
import { ModuleConfig, OpsRecord } from '../types/data';
import { getStatusTextClass, ModuleIcon } from './uiHelpers';

interface DetailDrawerProps {
  config: ModuleConfig;
  record: OpsRecord | null;
  onClose: () => void;
  onEdit: (record: OpsRecord) => void;
  onDelete: (record: OpsRecord) => void;
  readOnly?: boolean;
}

export function DetailDrawer({
  config,
  record,
  onClose,
  onEdit,
  onDelete,
  readOnly = false,
}: DetailDrawerProps) {
  useEffect(() => {
    if (!record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  const pagu = Number(record.pagu) || 0;
  const realisasi = Number(record.realisasi) || 0;
  const sisa = Math.max(0, pagu - realisasi);
  const persen = pagu > 0 ? Math.round((realisasi / pagu) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Rincian ${config.label}`}
    >
      <button
        type="button"
        aria-label="Tutup rincian"
        onClick={onClose}
        className="fixed inset-0"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col glass-panel-strong border-y-0 border-r-0 border-l border-[var(--border-gold)] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] p-5">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-600/15 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-400">
              <ModuleIcon name={config.iconName} className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                {config.label}
              </div>
              <h3 className="mt-0.5 text-base font-bold text-[var(--text-primary)] leading-snug">
                {String(record[config.primaryTitleField] ?? '-')}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {config.isBudget && (
            <div className="rounded-2xl border border-yellow-600/25 dark:border-yellow-500/25 bg-yellow-600/8 dark:bg-yellow-500/8 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Tingkat Penyerapan</span>
                <span className="font-mono font-bold tabular-nums text-yellow-700 dark:text-yellow-400">
                  {persen}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className="h-full rounded-full bg-yellow-700 dark:bg-yellow-500"
                  style={{ width: `${Math.min(100, persen)}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>Sisa anggaran</span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {formatRupiah(sisa)}
                </span>
              </div>
            </div>
          )}

          <dl className="divide-y divide-[var(--border-hairline)]">
            {config.fields.map((field) => {
              const raw = record[field.key];
              let display = '-';
              if (raw !== undefined && raw !== null && raw !== '') {
                if (field.type === 'currency') display = formatRupiah(Number(raw) || 0);
                else if (field.type === 'date') display = formatDateId(String(raw));
                else if (field.type === 'number') {
                  display = `${Number(raw).toLocaleString('id-ID')}${
                    field.suffix ? ` ${field.suffix}` : ''
                  }`;
                } else display = String(raw);
              }
              const isStatus = field.key === config.statusField;
              return (
                <div key={field.key} className="py-3 space-y-1">
                  <dt className="text-[11px] font-medium text-[var(--text-muted)]">
                    {field.label}
                  </dt>
                  <dd
                    className={`text-sm leading-relaxed whitespace-pre-wrap ${
                      field.mono ? 'font-mono tabular-nums' : ''
                    } ${
                      isStatus
                        ? `font-semibold ${getStatusTextClass(display)}`
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {display}
                  </dd>
                </div>
              );
            })}
          </dl>

          {record.driveFileUrl &&
            isValidDriveUrl(String(record.driveFileUrl)) && (
              <a
                href={String(record.driveFileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-2xl border border-yellow-600/30 dark:border-yellow-500/30 bg-yellow-600/8 dark:bg-yellow-500/8 px-4 py-3 text-xs hover:border-yellow-600/60 dark:hover:border-yellow-500/60 transition-colors"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <HardDrive className="h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400" />
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {record.driveFileName
                      ? String(record.driveFileName)
                      : 'Lampiran Google Drive'}
                  </span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-yellow-700 dark:text-yellow-400" />
              </a>
            )}
        </div>

        {readOnly ? (
          <div className="border-t border-[var(--border-hairline)] p-4 text-center text-xs text-[var(--text-muted)]">
            Mode pantau (Admin Staf) · Perubahan data hanya tersedia untuk Superadmin.
          </div>
        ) : (
          <div className="flex items-center gap-2.5 border-t border-[var(--border-hairline)] p-4">
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 py-2.5 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Data
            </button>
            <button
              type="button"
              onClick={() => onDelete(record)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
