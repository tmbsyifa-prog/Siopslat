import type { ModuleId, OpsRecord, OpsStoreData } from '../types/data';

export type UserRole = 'superadmin' | 'adminstaf';

export interface RoleSessionUser {
  username: string;
  role: UserRole;
}

export interface AuthStatusResponse {
  configured: boolean;
  superadminUsername: string;
  staffUsername: string;
  source: 'env' | 'claimed' | 'unconfigured';
}

// Modules restricted from adminstaf (read-only monitoring role)
export const SUPERADMIN_ONLY_MODULES: ModuleId[] = [
  'anggaran-makesdam',
  'anggaran-bone',
  'anggaran-kendari',
];

// Session token held strictly in JS memory (never localStorage / sessionStorage)
let roleSessionToken: string | null = null;

export function getRoleToken(): string | null {
  return roleSessionToken;
}

export function clearRoleToken() {
  roleSessionToken = null;
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    ...(extra || {}),
  };
  if (roleSessionToken) {
    headers.Authorization = `Bearer ${roleSessionToken}`;
  }
  return headers;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status');
  if (!res.ok) {
    throw new Error('Gagal memeriksa status autentikasi server.');
  }
  return (await res.json()) as AuthStatusResponse;
}

export async function bootstrapRolePasswords(
  superadminPassword: string,
  staffPassword: string
): Promise<void> {
  const res = await fetch('/api/auth/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ superadminPassword, staffPassword }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyimpan pengaturan kata sandi awal.');
  }
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<RoleSessionUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    user?: RoleSessionUser;
    error?: string;
  };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'Username atau kata sandi tidak sesuai.');
  }
  roleSessionToken = data.token;
  return data.user;
}

export async function logoutRoleSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
  } finally {
    roleSessionToken = null;
  }
}

export async function fetchServerRecords(): Promise<OpsStoreData> {
  const res = await fetch('/api/records', { headers: authHeaders() });
  const json = (await res.json().catch(() => ({}))) as {
    data?: OpsStoreData;
    error?: string;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error || 'Gagal memuat data dari server.');
  }
  return json.data;
}

export async function createServerRecord(
  moduleId: ModuleId,
  record: Omit<OpsRecord, 'id'>
): Promise<OpsRecord> {
  const res = await fetch(`/api/records/${encodeURIComponent(moduleId)}`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(record),
  });
  const json = (await res.json().catch(() => ({}))) as {
    record?: OpsRecord;
    error?: string;
  };
  if (!res.ok || !json.record) {
    throw new Error(json.error || 'Gagal menyimpan data baru.');
  }
  return json.record;
}

export async function updateServerRecord(
  moduleId: ModuleId,
  id: string,
  record: Omit<OpsRecord, 'id'>
): Promise<OpsRecord> {
  const res = await fetch(
    `/api/records/${encodeURIComponent(moduleId)}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(record),
    }
  );
  const json = (await res.json().catch(() => ({}))) as {
    record?: OpsRecord;
    error?: string;
  };
  if (!res.ok || !json.record) {
    throw new Error(json.error || 'Gagal memperbarui data.');
  }
  return json.record;
}

export async function deleteServerRecord(
  moduleId: ModuleId,
  id: string
): Promise<void> {
  const res = await fetch(
    `/api/records/${encodeURIComponent(moduleId)}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    }
  );
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || 'Gagal menghapus data.');
  }
}

export async function resetServerSample(): Promise<OpsStoreData> {
  const res = await fetch('/api/records/reset-sample', {
    method: 'POST',
    headers: authHeaders(),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: OpsStoreData;
    error?: string;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error || 'Gagal mereset data.');
  }
  return json.data;
}

export type ServerRealtimeEvent =
  | { type: 'connected'; activeDevices: number }
  | { type: 'record:created'; moduleId: ModuleId; record: OpsRecord; actor?: string }
  | { type: 'record:updated'; moduleId: ModuleId; record: OpsRecord; actor?: string }
  | { type: 'record:deleted'; moduleId: ModuleId; id: string; actor?: string }
  | { type: 'records:reset'; data: OpsStoreData };

export function subscribeServerEvents(
  onEvent: (event: ServerRealtimeEvent) => void,
  onReconnect?: () => void
): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let hasConnectedOnce = false;
  let attempt = 0;

  const connect = async () => {
    if (stopped || !roleSessionToken) return;
    controller = new AbortController();

    try {
      const res = await fetch('/api/events', {
        headers: authHeaders({ Accept: 'text/event-stream' }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`SSE status ${res.status}`);
      }

      if (hasConnectedOnce && onReconnect) {
        onReconnect();
      }
      hasConnectedOnce = true;
      attempt = 0;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const chunk = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');

          if (!chunk || chunk.startsWith(':')) continue;
          let eventName = '';
          let dataLine = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!eventName || !dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine) as Record<string, unknown>;
            if (eventName === 'connected') {
              onEvent({
                type: 'connected',
                activeDevices: Number(parsed.activeDevices) || 1,
              });
            } else if (eventName === 'record:created') {
              onEvent({
                type: 'record:created',
                moduleId: parsed.moduleId as ModuleId,
                record: parsed.record as OpsRecord,
                actor: typeof parsed.actor === 'string' ? parsed.actor : undefined,
              });
            } else if (eventName === 'record:updated') {
              onEvent({
                type: 'record:updated',
                moduleId: parsed.moduleId as ModuleId,
                record: parsed.record as OpsRecord,
                actor: typeof parsed.actor === 'string' ? parsed.actor : undefined,
              });
            } else if (eventName === 'record:deleted') {
              onEvent({
                type: 'record:deleted',
                moduleId: parsed.moduleId as ModuleId,
                id: String(parsed.id ?? ''),
                actor: typeof parsed.actor === 'string' ? parsed.actor : undefined,
              });
            } else if (eventName === 'records:reset') {
              onEvent({
                type: 'records:reset',
                data: parsed.data as OpsStoreData,
              });
            }
          } catch {
            // Skip malformed event payloads gracefully
          }
        }
      }
    } catch {
      // Connection dropped or aborted
    }

    if (!stopped && roleSessionToken) {
      const delay = Math.min(10000, 1000 * Math.pow(1.6, attempt));
      attempt += 1;
      retryTimer = setTimeout(() => {
        void connect();
      }, delay);
    }
  };

  void connect();

  return () => {
    stopped = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (controller) controller.abort();
  };
}

