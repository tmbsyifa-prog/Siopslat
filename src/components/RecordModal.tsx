import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { isValidDriveUrl } from '../lib/googleDrive';
import { ModuleConfig, OpsRecord } from '../types/data';
import { ModuleIcon } from './uiHelpers';

interface RecordModalProps {
  open: boolean;
  config: ModuleConfig;
  initialRecord: OpsRecord | null;
  onClose: () => void;
  onSubmit: (values: Omit<OpsRecord, 'id'>) => void;
}

export function RecordModal({
  open,
  config,
  initialRecord,
  onClose,
  onSubmit,
}: RecordModalProps) {
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    const today = new Date().toISOString().slice(0, 10);
    const next: Record<string, string> = {};
    for (const field of config.fields) {
      if (initialRecord && initialRecord[field.key] !== undefined) {
        next[field.key] = String(initialRecord[field.key]);
      } else if (field.type === 'date') {
        next[field.key] = today;
      } else if (field.type === 'select' && field.options?.length) {
        next[field.key] = field.options[0];
      } else {
        next[field.key] = '';
      }
    }
    next.driveFileName = initialRecord?.driveFileName
      ? String(initialRecord.driveFileName)
      : '';
    next.driveFileUrl = initialRecord?.driveFileUrl
      ? String(initialRecord.driveFileUrl)
      : '';
    next.driveFileId = initialRecord?.driveFileId
      ? String(initialRecord.driveFileId)
      : '';
    setFormValues(next);
    setErrorMsg('');
  }, [open, config, initialRecord]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<OpsRecord, 'id'> = {};

    for (const field of config.fields) {
      const raw = (formValues[field.key] ?? '').trim();
      if (field.required && !raw) {
        setErrorMsg(`Kolom "${field.label}" wajib diisi.`);
        return;
      }
      if (field.type === 'number' || field.type === 'currency') {
        const parsed = Number(raw);
        if (raw && (Number.isNaN(parsed) || parsed < 0)) {
          setErrorMsg(`Kolom "${field.label}" harus berupa angka valid (>= 0).`);
          return;
        }
        payload[field.key] = raw ? parsed : 0;
      } else {
        payload[field.key] = raw;
      }
    }

    const driveUrl = (formValues.driveFileUrl ?? '').trim();
    if (driveUrl && !isValidDriveUrl(driveUrl)) {
      setErrorMsg(
        'Tautan lampiran harus berupa URL valid dari https://drive.google.com/ atau https://docs.google.com/.'
      );
      return;
    }
    payload.driveFileUrl = driveUrl;
    payload.driveFileName = (formValues.driveFileName ?? '').trim();
    payload.driveFileId = (formValues.driveFileId ?? '').trim();

    onSubmit(payload);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initialRecord ? `Edit ${config.label}` : `Tambah ${config.label}`}
    >
      <button
        type="button"
        aria-label="Tutup form"
        onClick={onClose}
        className="fixed inset-0"
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl glass-panel-strong border border-[var(--border-gold)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-yellow-600/15 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-400">
              <ModuleIcon name={config.iconName} className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                {initialRecord ? `Edit Data · ${config.label}` : `Tambah Data · ${config.label}`}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Lengkapi informasi di bawah lalu simpan perubahan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {config.fields.map((field) => {
                const isWide = field.type === 'textarea';
                return (
                  <div
                    key={field.key}
                    className={isWide ? 'sm:col-span-2' : undefined}
                  >
                    <label
                      htmlFor={`field-${field.key}`}
                      className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {field.label}
                      {field.required && (
                        <span className="ml-1 text-yellow-700 dark:text-yellow-400">
                          *
                        </span>
                      )}
                    </label>

                    {field.type === 'select' ? (
                      <select
                        id={`field-${field.key}`}
                        value={formValues[field.key] ?? ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none focus:ring-1 focus:ring-yellow-500/30 transition-colors"
                      >
                        {(field.options || []).map((opt) => (
                          <option
                            key={opt}
                            value={opt}
                            className="bg-neutral-100 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
                          >
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        id={`field-${field.key}`}
                        rows={3}
                        value={formValues[field.key] ?? ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none focus:ring-1 focus:ring-yellow-500/30 transition-colors"
                      />
                    ) : (
                      <input
                        id={`field-${field.key}`}
                        type={
                          field.type === 'currency' || field.type === 'number'
                            ? 'number'
                            : field.type === 'date'
                            ? 'date'
                            : 'text'
                        }
                        min={
                          field.type === 'currency' || field.type === 'number'
                            ? 0
                            : undefined
                        }
                        step={
                          field.type === 'currency'
                            ? '1000'
                            : field.type === 'number'
                            ? 'any'
                            : undefined
                        }
                        value={formValues[field.key] ?? ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className={`w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none focus:ring-1 focus:ring-yellow-500/30 transition-colors ${
                          field.mono ? 'font-mono tabular-nums' : ''
                        }`}
                      />
                    )}
                  </div>
                );
              })}

              <div className="sm:col-span-2 pt-3 border-t border-[var(--border-hairline)] space-y-3">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Lampiran Dokumen Google Drive (Opsional)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="field-driveFileName"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      Nama Dokumen
                    </label>
                    <input
                      id="field-driveFileName"
                      type="text"
                      value={formValues.driveFileName ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({
                          ...prev,
                          driveFileName: e.target.value,
                        }))
                      }
                      placeholder="Scan ST/142/XII/2026.pdf"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="field-driveFileUrl"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      URL Google Drive
                    </label>
                    <input
                      id="field-driveFileUrl"
                      type="url"
                      value={formValues.driveFileUrl ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({
                          ...prev,
                          driveFileUrl: e.target.value,
                        }))
                      }
                      placeholder="https://drive.google.com/file/d/..."
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-hairline)] px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-yellow-700 dark:bg-yellow-500 px-5 py-2 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors cursor-pointer"
            >
              {initialRecord ? 'Simpan Perubahan' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
