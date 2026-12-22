export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Sesi akses Google Drive berakhir. Silakan sambungkan kembali.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function isValidDriveUrl(url: string): boolean {
  if (!url) return true;
  if (url.length > 500) return false;
  return /^https:\/\/(drive|docs)\.google\.com\/.+$/.test(url);
}

function escapeDriveQuery(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function formatFileSize(bytes?: string): string {
  const n = Number(bytes);
  if (!bytes || Number.isNaN(n) || n <= 0) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function listDriveFiles(
  accessToken: string,
  searchQuery = '',
  pageSize = 40
): Promise<DriveFileItem[]> {
  const qParts = ['trashed = false'];
  const trimmed = searchQuery.trim();
  if (trimmed) {
    qParts.push(`name contains '${escapeDriveQuery(trimmed)}'`);
  }

  const params = new URLSearchParams({
    pageSize: String(pageSize),
    orderBy: 'modifiedTime desc',
    q: qParts.join(' and '),
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Gagal memuat daftar file Drive (${res.status}).`);
  }

  const json = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(json.files) ? json.files : [];
}

export async function uploadDriveFile(
  accessToken: string,
  file: File,
  description = 'Diunggah dari SIOPS LAT'
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    description,
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Gagal mengunggah file ke Google Drive (${res.status}).`);
  }

  return (await res.json()) as DriveFileItem;
}

export async function uploadCsvToDrive(
  accessToken: string,
  fileName: string,
  csvContent: string
): Promise<DriveFileItem> {
  const file = new File([`\uFEFF${csvContent}`], fileName, {
    type: 'text/csv;charset=utf-8;',
  });
  return uploadDriveFile(accessToken, file, 'Ekspor laporan CSV dari SIOPS LAT');
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Gagal menghapus file dari Google Drive (${res.status}).`);
  }
}
