import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { SEED_DATA } from './src/data/seedData.ts';
import type { ModuleId, OpsRecord, OpsStoreData } from './src/types/data.ts';

dotenv.config();

type UserRole = 'superadmin' | 'adminstaf';

interface SessionPayload {
  username: string;
  role: UserRole;
  exp: number;
}

interface StoredHash {
  username: string;
  salt: string;
  hash: string;
}

interface AuthRequest extends Request {
  session?: SessionPayload;
}

const ALLOWED_MODULE_IDS = new Set<ModuleId>([
  'st-masuk',
  'st-keluar',
  'surat-biasa',
  'data-personel',
  'data-munisi',
  'data-materiel',
  'jadwal-dinas-dalam',
  'pam-vvip',
  'data-unras',
  'data-prcpb',
  'anggaran-makesdam',
  'anggaran-bone',
  'anggaran-kendari',
  'siap-ops',
  'jadwal-latihan',
]);

// Modules restricted from adminstaf (view-only monitoring role)
const SUPERADMIN_ONLY_MODULES = new Set<ModuleId>([
  'anggaran-makesdam',
  'anggaran-bone',
  'anggaran-kendari',
]);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

// One-time claimed hashes in memory (only used when process.env passwords are unset)
let claimedCredentials: {
  superadmin: StoredHash;
  adminstaf: StoredHash;
} | null = null;

// In-memory store for username/password sessions (populated with SEED_DATA)
let roleRecordsStore: OpsStoreData = structuredClone(SEED_DATA);

// Connected real-time SSE clients (strictly filtered by role before broadcast)
interface SseClient {
  id: string;
  role: UserRole;
  res: Response;
}
const sseClients = new Map<string, SseClient>();

function sendSseEvent(res: Response, event: string, data: unknown) {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Broken pipe cleaned up on close handler
  }
}

function broadcastEvent(
  event: string,
  payload: Record<string, unknown>,
  moduleId?: ModuleId
) {
  const isRestrictedModule = moduleId
    ? SUPERADMIN_ONLY_MODULES.has(moduleId)
    : false;

  for (const client of sseClients.values()) {
    if (isRestrictedModule && client.role !== 'superadmin') {
      continue;
    }
    if (event === 'records:reset') {
      const filteredData = filterStoreForRole(client.role);
      sendSseEvent(client.res, event, { data: filteredData });
    } else {
      sendSseEvent(client.res, event, payload);
    }
  }
}

function filterStoreForRole(role: UserRole): OpsStoreData {
  const response = {} as OpsStoreData;
  for (const moduleId of ALLOWED_MODULE_IDS) {
    if (role !== 'superadmin' && SUPERADMIN_ONLY_MODULES.has(moduleId)) {
      response[moduleId] = [];
    } else {
      response[moduleId] = roleRecordsStore[moduleId];
    }
  }
  return response;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordAgainstHash(password: string, stored: StoredHash): boolean {
  const { hash } = hashPassword(password, stored.salt);
  return safeEqualText(hash, stored.hash);
}

function getEnvConfig() {
  const superadminUsername = (process.env.SUPERADMIN_USERNAME || 'superadmin').trim();
  const superadminPassword = process.env.SUPERADMIN_PASSWORD || '';
  const staffUsername = (process.env.STAFF_USERNAME || 'adminstaf').trim();
  const staffPassword = process.env.STAFF_PASSWORD || '';
  const hasEnvPasswords = Boolean(superadminPassword && staffPassword);
  return {
    superadminUsername,
    superadminPassword,
    staffUsername,
    staffPassword,
    hasEnvPasswords,
  };
}

function isAuthConfigured(): boolean {
  return getEnvConfig().hasEnvPasswords || claimedCredentials !== null;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.username !== 'string' ||
      (parsed.role !== 'superadmin' && parsed.role !== 'adminstaf') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireRoleSession(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi diperlukan.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir.' });
    return;
  }
  req.session = payload;
  next();
}

function requireSuperAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.session || req.session.role !== 'superadmin') {
    res.status(403).json({
      error: 'Akses ditolak. Fitur ini hanya dapat dijalankan oleh Superadmin.',
    });
    return;
  }
  next();
}

function sanitizeRecordInput(raw: unknown): Omit<OpsRecord, 'id'> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > 24) return null;

  const clean: Omit<OpsRecord, 'id'> = {};
  for (const [key, val] of entries) {
    if (!/^[a-zA-Z0-9_]{1,48}$/.test(key) || key === 'id') continue;
    if (typeof val === 'number') {
      clean[key] = Number.isFinite(val) && val >= 0 ? val : 0;
    } else if (typeof val === 'string') {
      const trimmed = val.slice(0, 1000);
      if (
        key === 'driveFileUrl' &&
        trimmed !== '' &&
        !/^https:\/\/(drive|docs)\.google\.com\/.+$/.test(trimmed)
      ) {
        return null;
      }
      clean[key] = trimmed;
    } else if (val === undefined || val === null) {
      clean[key] = '';
    }
  }
  return clean;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Auth status (tells UI whether first-run setup is needed, never exposes secrets)
app.get('/api/auth/status', (_req, res) => {
  const env = getEnvConfig();
  res.json({
    configured: isAuthConfigured(),
    superadminUsername: env.superadminUsername,
    staffUsername: env.staffUsername,
    source: env.hasEnvPasswords ? 'env' : claimedCredentials ? 'claimed' : 'unconfigured',
  });
});

// One-time first-run password claim route (only works if env passwords are unset & not yet claimed)
app.post('/api/auth/bootstrap', (req, res) => {
  const env = getEnvConfig();
  if (env.hasEnvPasswords || claimedCredentials !== null) {
    res.status(409).json({
      error: 'Pengaturan awal sudah terkunci karena kata sandi telah dikonfigurasi.',
    });
    return;
  }

  const body = req.body as {
    superadminPassword?: unknown;
    staffPassword?: unknown;
  };
  const saPass = typeof body?.superadminPassword === 'string' ? body.superadminPassword : '';
  const stPass = typeof body?.staffPassword === 'string' ? body.staffPassword : '';

  if (saPass.length < 6 || saPass.length > 128) {
    res.status(400).json({
      error: 'Kata sandi Superadmin minimal 6 karakter.',
    });
    return;
  }
  if (stPass.length < 6 || stPass.length > 128) {
    res.status(400).json({
      error: 'Kata sandi Admin Staf minimal 6 karakter.',
    });
    return;
  }

  const saHash = hashPassword(saPass);
  const stHash = hashPassword(stPass);
  claimedCredentials = {
    superadmin: { username: env.superadminUsername, ...saHash },
    adminstaf: { username: env.staffUsername, ...stHash },
  };

  res.status(201).json({
    ok: true,
    superadminUsername: env.superadminUsername,
    staffUsername: env.staffUsername,
  });
});

// Login route (server-side verification only)
app.post('/api/auth/login', (req, res) => {
  const body = req.body as { username?: unknown; password?: unknown };
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
    return;
  }

  if (!isAuthConfigured()) {
    res.status(503).json({
      error: 'Kata sandi belum dikonfigurasi. Lakukan pengaturan awal terlebih dahulu.',
    });
    return;
  }

  const env = getEnvConfig();
  let matchedRole: UserRole | null = null;
  let matchedUsername = '';

  if (env.hasEnvPasswords) {
    // Environment secrets always override claimed fallback hashes
    if (
      safeEqualText(username, env.superadminUsername) &&
      safeEqualText(password, env.superadminPassword)
    ) {
      matchedRole = 'superadmin';
      matchedUsername = env.superadminUsername;
    } else if (
      safeEqualText(username, env.staffUsername) &&
      safeEqualText(password, env.staffPassword)
    ) {
      matchedRole = 'adminstaf';
      matchedUsername = env.staffUsername;
    }
  } else if (claimedCredentials) {
    if (
      safeEqualText(username, claimedCredentials.superadmin.username) &&
      verifyPasswordAgainstHash(password, claimedCredentials.superadmin)
    ) {
      matchedRole = 'superadmin';
      matchedUsername = claimedCredentials.superadmin.username;
    } else if (
      safeEqualText(username, claimedCredentials.adminstaf.username) &&
      verifyPasswordAgainstHash(password, claimedCredentials.adminstaf)
    ) {
      matchedRole = 'adminstaf';
      matchedUsername = claimedCredentials.adminstaf.username;
    }
  }

  if (!matchedRole) {
    res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
    return;
  }

  const session: SessionPayload = {
    username: matchedUsername,
    role: matchedRole,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const token = signSessionToken(session);

  res.json({
    token,
    user: {
      username: session.username,
      role: session.role,
    },
  });
});

app.get('/api/auth/me', requireRoleSession, (req: AuthRequest, res) => {
  res.json({
    authenticated: true,
    user: {
      username: req.session!.username,
      role: req.session!.role,
    },
  });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// Real-time Server-Sent Events stream (Bearer token verified, role-filtered)
app.get('/api/events', requireRoleSession, (req: AuthRequest, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const clientId = crypto.randomBytes(8).toString('hex');
  const client: SseClient = {
    id: clientId,
    role: req.session!.role,
    res,
  };
  sseClients.set(clientId, client);

  sendSseEvent(res, 'connected', {
    clientId,
    role: client.role,
    activeDevices: sseClients.size,
  });

  // Periodic lightweight heartbeat comment so proxies keep the stream open
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(clientId);
  });
});

// Read records (filters out restricted modules for adminstaf server-side)
app.get('/api/records', requireRoleSession, (req: AuthRequest, res) => {
  const role = req.session!.role;
  res.json({ data: filterStoreForRole(role), role });
});

// Create record (Superadmin only)
app.post(
  '/api/records/:moduleId',
  requireRoleSession,
  requireSuperAdmin,
  (req: AuthRequest, res) => {
    const moduleId = req.params.moduleId as ModuleId;
    if (!ALLOWED_MODULE_IDS.has(moduleId)) {
      res.status(400).json({ error: 'Modul tidak valid.' });
      return;
    }
    const clean = sanitizeRecordInput(req.body);
    if (!clean) {
      res.status(400).json({ error: 'Format data tidak valid.' });
      return;
    }
    const id = `${moduleId}-${Date.now().toString(36)}-${crypto
      .randomBytes(3)
      .toString('hex')}`;
    const record: OpsRecord = { ...clean, id };
    roleRecordsStore[moduleId] = [record, ...roleRecordsStore[moduleId]];
    broadcastEvent(
      'record:created',
      { moduleId, record, actor: req.session!.username },
      moduleId
    );
    res.status(201).json({ record });
  }
);

// Update record (Superadmin only)
app.put(
  '/api/records/:moduleId/:id',
  requireRoleSession,
  requireSuperAdmin,
  (req: AuthRequest, res) => {
    const moduleId = req.params.moduleId as ModuleId;
    const recordId = req.params.id;
    if (!ALLOWED_MODULE_IDS.has(moduleId)) {
      res.status(400).json({ error: 'Modul tidak valid.' });
      return;
    }
    const idx = roleRecordsStore[moduleId].findIndex((r) => r.id === recordId);
    if (idx === -1) {
      res.status(404).json({ error: 'Data tidak ditemukan.' });
      return;
    }
    const clean = sanitizeRecordInput(req.body);
    if (!clean) {
      res.status(400).json({ error: 'Format data tidak valid.' });
      return;
    }
    const updated: OpsRecord = { ...clean, id: recordId };
    roleRecordsStore[moduleId][idx] = updated;
    broadcastEvent(
      'record:updated',
      { moduleId, record: updated, actor: req.session!.username },
      moduleId
    );
    res.json({ record: updated });
  }
);

// Delete record (Superadmin only)
app.delete(
  '/api/records/:moduleId/:id',
  requireRoleSession,
  requireSuperAdmin,
  (req: AuthRequest, res) => {
    const moduleId = req.params.moduleId as ModuleId;
    const recordId = req.params.id;
    if (!ALLOWED_MODULE_IDS.has(moduleId)) {
      res.status(400).json({ error: 'Modul tidak valid.' });
      return;
    }
    const before = roleRecordsStore[moduleId].length;
    roleRecordsStore[moduleId] = roleRecordsStore[moduleId].filter(
      (r) => r.id !== recordId
    );
    if (roleRecordsStore[moduleId].length === before) {
      res.status(404).json({ error: 'Data tidak ditemukan.' });
      return;
    }
    broadcastEvent(
      'record:deleted',
      { moduleId, id: recordId, actor: req.session!.username },
      moduleId
    );
    res.json({ ok: true });
  }
);

// Reset to starter data (Superadmin only)
app.post(
  '/api/records/reset-sample',
  requireRoleSession,
  requireSuperAdmin,
  (_req, res) => {
    roleRecordsStore = structuredClone(SEED_DATA);
    broadcastEvent('records:reset', {});
    res.json({ data: roleRecordsStore });
  }
);

async function startServer() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Prevent @vite/client from opening a failing HMR WebSocket in proxied iframe mode
    // while keeping updateStyle/removeStyle/createHotContext fully intact.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const mod = await vite.transformRequest('/@vite/client');
        if (!mod?.code) {
          next();
          return;
        }
        const patched = mod.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR disabled */'
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIOPS LAT server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
