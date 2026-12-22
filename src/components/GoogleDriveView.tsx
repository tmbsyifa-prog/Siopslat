import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  File,
  Folder,
  HardDrive,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteDriveFile,
  DriveAuthError,
  DriveFileItem,
  formatFileSize,
  isValidDriveUrl,
  listDriveFiles,
  uploadDriveFile,
} from '../lib/googleDrive';
import { ConfirmDialog } from './ConfirmDialog';

interface GoogleDriveViewProps {
  accessToken: string | null;
  onReconnectGoogle: () => Promise<string | null>;
  onToast: (msg: string) => void;
}

export function GoogleDriveView({
  accessToken,
  onReconnectGoogle,
  onToast,
}: GoogleDriveViewProps) {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(!accessToken);
  const [deleteTarget, setDeleteTarget] = useState<DriveFileItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = useCallback(
    async (tokenOverride?: string | null, searchOverride?: string) => {
      const token = tokenOverride ?? accessToken;
      if (!token) {
        setNeedsReauth(true);
        setFiles([]);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      setNeedsReauth(false);
      try {
        const list = await listDriveFiles(token, searchOverride ?? query);
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setNeedsReauth(true);
          setErrorMsg(err.message);
        } else {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Gagal memuat file dari Google Drive.'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [accessToken, query]
  );

  useEffect(() => {
    void fetchFiles(accessToken, '');
  }, [accessToken]);

  const handleReconnect = async () => {
    const newToken = await onReconnectGoogle();
    if (newToken) {
      await fetchFiles(newToken, query);
    }
  };

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;

    let token = accessToken;
    if (!token) {
      token = await onReconnectGoogle();
      if (!token) return;
    }

    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadDriveFile(token, selected);
      setFiles((prev) => [uploaded, ...prev]);
      onToast(`File "${uploaded.name}" berhasil diunggah ke Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah file ke Google Drive.'
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    let token = accessToken;
    if (!token) {
      token = await onReconnectGoogle();
      if (!token) return;
    }

    try {
      await deleteDriveFile(token, target.id);
      setFiles((prev) => prev.filter((f) => f.id !== target.id));
      onToast(`File "${target.name}" telah dihapus dari Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsReauth(true);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal menghapus file dari Google Drive.'
        );
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5 max-w-2xl">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-yellow-600/30 dark:border-yellow-500/30 bg-yellow-600/12 dark:bg-yellow-500/12 text-yellow-700 dark:text-yellow-400">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Arsip Google Drive
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Telusuri, unggah, buka, dan kelola dokumen ST, surat, maupun laporan operasional yang tersimpan di Google Drive Anda.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleUploadChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => void fetchFiles()}
            disabled={loading || needsReauth}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] glass-panel px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {uploading ? 'Mengunggah...' : 'Unggah File'}
          </button>
        </div>
      </div>

      {/* Inline Re-auth Prompt */}
      {needsReauth && (
        <div className="glass-panel rounded-2xl border border-yellow-600/40 dark:border-yellow-500/40 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Hubungkan Ulang Google Drive
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Token akses sementara perlu diperbarui agar daftar file Google Drive dapat dimuat secara aman.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleReconnect()}
            className="rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            Sambungkan Google Drive
          </button>
        </div>
      )}

      {errorMsg && !needsReauth && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void fetchFiles()}
            className="underline whitespace-nowrap"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchFiles(accessToken, query);
        }}
        className="glass-panel rounded-2xl p-3 sm:p-4 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama file di Google Drive..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2 pl-9 pr-8 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/50 dark:focus:border-yellow-500/50 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                void fetchFiles(accessToken, '');
              }}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading || needsReauth}
          className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          Cari di Drive
        </button>
      </form>

      {/* File Table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-[var(--border-hairline)] p-2">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="flex items-center gap-3 flex-1">
                  <div className="h-4 w-4 rounded bg-[var(--surface-subtle)] animate-pulse" />
                  <div className="h-3.5 w-1/2 rounded bg-[var(--surface-subtle)] animate-pulse" />
                </div>
                <div className="h-3 w-20 rounded bg-[var(--surface-subtle)] animate-pulse" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2">
            <HardDrive className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {needsReauth
                ? 'Google Drive belum tersambung'
                : query.trim()
                ? `Tidak ada file cocok dengan "${query}"`
                : 'Belum ada file di Google Drive'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {needsReauth
                ? 'Klik Sambungkan Google Drive di atas untuk melihat file Anda.'
                : 'Unggah dokumen PDF, spreadsheet, atau CSV laporan menggunakan tombol Unggah File.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                  <th className="px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)]">
                    Nama File
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)]">
                    Diperbarui
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold text-[var(--text-muted)]">
                    Ukuran
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold text-[var(--text-muted)]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {files.map((file) => {
                  const isFolder =
                    file.mimeType === 'application/vnd.google-apps.folder';
                  const safeUrl =
                    file.webViewLink && isValidDriveUrl(file.webViewLink)
                      ? file.webViewLink
                      : null;
                  const modifiedLabel = file.modifiedTime
                    ? new Intl.DateTimeFormat('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      }).format(new Date(file.modifiedTime))
                    : '-';

                  return (
                    <tr
                      key={file.id}
                      className="hover:bg-[var(--surface-subtle)] transition-colors"
                    >
                      <td className="px-4 py-3.5 text-[13px] font-medium text-[var(--text-primary)]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isFolder ? (
                            <Folder className="h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400" />
                          ) : (
                            <File className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                          )}
                          <span className="truncate max-w-[360px]">
                            {file.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {modifiedLabel}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {isFolder ? '-' : formatFileSize(file.size)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di Google Drive"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-yellow-700 dark:hover:text-yellow-400 transition-colors"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(file)}
                            aria-label={`Hapus ${file.name}`}
                            title="Hapus dari Drive"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Dialog for Drive Deletion */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus File dari Google Drive?"
        description={
          deleteTarget
            ? `File "${deleteTarget.name}" akan dihapus permanen dari Google Drive Anda. Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Ya, Hapus dari Drive"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
