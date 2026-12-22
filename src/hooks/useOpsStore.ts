import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  MODULE_CONFIGS,
  MODULE_CONFIG_MAP,
  SIDEBAR_GROUPS,
} from '../data/moduleConfigs';
import { SEED_DATA } from '../data/seedData';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isValidDriveUrl } from '../lib/googleDrive';
import {
  createServerRecord,
  deleteServerRecord,
  fetchServerRecords,
  RoleSessionUser,
  subscribeServerEvents,
  updateServerRecord,
} from '../lib/roleAuth';
import {
  ModuleId,
  OpsRecord,
  OpsStoreData,
  SearchResultItem,
} from '../types/data';

function createEmptyStore(): OpsStoreData {
  const empty = {} as OpsStoreData;
  for (const cfg of MODULE_CONFIGS) {
    empty[cfg.id] = [];
  }
  return empty;
}

function clampString(val: unknown, maxLen: number): string {
  const s = val === undefined || val === null ? '' : String(val);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeFields(
  moduleId: ModuleId,
  raw: Omit<OpsRecord, 'id'>
): Record<string, string | number> {
  const cfg = MODULE_CONFIG_MAP[moduleId];
  const out: Record<string, string | number> = {};
  for (const f of cfg.fields) {
    const v = raw[f.key];
    if (f.type === 'number' || f.type === 'currency') {
      const n = Number(v);
      out[f.key] = Number.isFinite(n) && n >= 0 ? n : 0;
    } else {
      out[f.key] = clampString(v, f.type === 'textarea' ? 1000 : 240);
    }
  }
  return out;
}

function makeRecordId(moduleId: ModuleId): string {
  const raw = `${moduleId}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatRupiahCompact(value: number): string {
  const n = Number.isFinite(value) ? value : 0;
  if (n >= 1_000_000_000) {
    return `Rp ${(n / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (n >= 1_000_000) {
    return `Rp ${(n / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return formatRupiah(n);
}

export function formatDateId(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function escapeCsv(val: string | number | undefined): string {
  const s = val === undefined || val === null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const STARTER_SAMPLE: Array<{ moduleId: ModuleId; record: OpsRecord }> = [
  { moduleId: 'st-masuk', record: SEED_DATA['st-masuk'][0] },
  { moduleId: 'st-keluar', record: SEED_DATA['st-keluar'][0] },
  { moduleId: 'surat-biasa', record: SEED_DATA['surat-biasa'][0] },
  { moduleId: 'data-personel', record: SEED_DATA['data-personel'][0] },
  { moduleId: 'data-munisi', record: SEED_DATA['data-munisi'][0] },
  { moduleId: 'anggaran-makesdam', record: SEED_DATA['anggaran-makesdam'][0] },
  { moduleId: 'anggaran-bone', record: SEED_DATA['anggaran-bone'][0] },
  { moduleId: 'anggaran-kendari', record: SEED_DATA['anggaran-kendari'][0] },
  { moduleId: 'siap-ops', record: SEED_DATA['siap-ops'][0] },
  { moduleId: 'jadwal-latihan', record: SEED_DATA['jadwal-latihan'][0] },
];

export function useOpsStore(
  googleUser: User | null,
  roleUser: RoleSessionUser | null,
  onRemoteUpdate?: (message: string) => void
) {
  const uid = googleUser?.uid ?? null;
  const isRoleMode = Boolean(roleUser && !googleUser);
  const roleKey = roleUser ? `${roleUser.username}:${roleUser.role}` : null;

  const [data, setData] = useState<OpsStoreData>(() => createEmptyStore());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasSeeded, setHasSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const onRemoteUpdateRef = useRef(onRemoteUpdate);
  onRemoteUpdateRef.current = onRemoteUpdate;

  const loadData = useCallback(async () => {
    // Mode 1: Username/Password RBAC via Express server API
    if (isRoleMode) {
      setLoading(true);
      setLoadError(null);
      try {
        const serverData = await fetchServerRecords();
        setData(serverData);
        setLastSyncedAt(new Date());
        setHasSeeded(true);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data dari server.'
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // Mode 2: Google Sign-In via Firebase Firestore (manual refresh)
    if (!uid) {
      setData(createEmptyStore());
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const q = query(
        collection(db, 'users', uid, 'records'),
        where('ownerId', '==', uid),
        limit(250)
      );
      const snap = await getDocs(q);
      const next = createEmptyStore();
      snap.forEach((docSnap) => {
        const raw = docSnap.data() as {
          moduleId?: ModuleId;
          fields?: Record<string, string | number>;
          driveFileId?: string;
          driveFileName?: string;
          driveFileUrl?: string;
        };
        const mId = raw.moduleId;
        if (!mId || !MODULE_CONFIG_MAP[mId]) return;
        const fieldsObj =
          raw.fields && typeof raw.fields === 'object' ? raw.fields : {};
        next[mId].push({
          ...fieldsObj,
          id: docSnap.id,
          ...(raw.driveFileId ? { driveFileId: raw.driveFileId } : {}),
          ...(raw.driveFileName ? { driveFileName: raw.driveFileName } : {}),
          ...(raw.driveFileUrl ? { driveFileUrl: raw.driveFileUrl } : {}),
        });
      });

      setData(next);
      setLastSyncedAt(new Date());
    } catch (error) {
      setLoadError(
        'Gagal memuat data dari Firestore. Pastikan izin akun dan koneksi Anda aktif.'
      );
      console.error('loadFromFirestore error:', error);
    } finally {
      setLoading(false);
    }
  }, [isRoleMode, roleKey, uid]);

  // Real-time subscription for Server RBAC mode (SSE push + idempotent reconciliation)
  useEffect(() => {
    if (!isRoleMode) return;
    void loadData();

    const unsubscribe = subscribeServerEvents(
      (event) => {
        if (event.type === 'record:created') {
          setData((prev) => {
            const list = prev[event.moduleId] || [];
            if (list.some((item) => item.id === event.record.id)) {
              return prev;
            }
            return { ...prev, [event.moduleId]: [event.record, ...list] };
          });
          setLastSyncedAt(new Date());
          if (onRemoteUpdateRef.current && event.actor !== roleUser?.username) {
            onRemoteUpdateRef.current(
              `Data baru masuk pada ${MODULE_CONFIG_MAP[event.moduleId]?.label ?? event.moduleId}.`
            );
          }
        } else if (event.type === 'record:updated') {
          setData((prev) => {
            const list = prev[event.moduleId] || [];
            const exists = list.some((item) => item.id === event.record.id);
            return {
              ...prev,
              [event.moduleId]: exists
                ? list.map((item) =>
                    item.id === event.record.id ? event.record : item
                  )
                : [event.record, ...list],
            };
          });
          setLastSyncedAt(new Date());
          if (onRemoteUpdateRef.current && event.actor !== roleUser?.username) {
            onRemoteUpdateRef.current(
              `Data diperbarui pada ${MODULE_CONFIG_MAP[event.moduleId]?.label ?? event.moduleId}.`
            );
          }
        } else if (event.type === 'record:deleted') {
          setData((prev) => ({
            ...prev,
            [event.moduleId]: (prev[event.moduleId] || []).filter(
              (item) => item.id !== event.id
            ),
          }));
          setLastSyncedAt(new Date());
        } else if (event.type === 'records:reset') {
          setData(event.data);
          setLastSyncedAt(new Date());
        }
      },
      () => {
        // Re-sync full authoritative state after reconnect
        void loadData();
      }
    );

    return unsubscribe;
  }, [isRoleMode, roleKey, loadData, roleUser?.username]);

  // Real-time subscription for Firebase Firestore mode (onSnapshot with cleanup)
  useEffect(() => {
    if (isRoleMode) return;
    if (!uid) {
      setData(createEmptyStore());
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);

    if (googleUser?.email) {
      const profilePath = `users/${uid}/private/profile`;
      void setDoc(
        doc(db, 'users', uid, 'private', 'profile'),
        {
          uid,
          displayName: clampString(googleUser.displayName ?? '', 120),
          email: clampString(googleUser.email, 200),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      ).catch((profileErr) => {
        console.error('Profile sync error:', profilePath, profileErr);
      });
    }

    void getDoc(doc(db, 'users', uid, 'meta', 'seed'))
      .then((sentinelSnap) => {
        setHasSeeded(
          sentinelSnap.exists() && sentinelSnap.data()?.seeded === true
        );
      })
      .catch((metaErr) => {
        console.error('Meta flag read error:', metaErr);
      });

    let initialSnap = true;
    const recordsPath = `users/${uid}/records`;
    const liveQuery = query(
      collection(db, 'users', uid, 'records'),
      where('ownerId', '==', uid),
      limit(250)
    );

    const unsubscribe = onSnapshot(
      liveQuery,
      (snap) => {
        const next = createEmptyStore();
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as {
            moduleId?: ModuleId;
            fields?: Record<string, string | number>;
            driveFileId?: string;
            driveFileName?: string;
            driveFileUrl?: string;
          };
          const mId = raw.moduleId;
          if (!mId || !MODULE_CONFIG_MAP[mId]) return;
          const fieldsObj =
            raw.fields && typeof raw.fields === 'object' ? raw.fields : {};
          next[mId].push({
            ...fieldsObj,
            id: docSnap.id,
            ...(raw.driveFileId ? { driveFileId: raw.driveFileId } : {}),
            ...(raw.driveFileName ? { driveFileName: raw.driveFileName } : {}),
            ...(raw.driveFileUrl ? { driveFileUrl: raw.driveFileUrl } : {}),
          });
        });

        setData(next);
        setLastSyncedAt(new Date());
        setLoading(false);
        if (
          !initialSnap &&
          snap.docChanges().length > 0 &&
          onRemoteUpdateRef.current
        ) {
          onRemoteUpdateRef.current('Data diperbarui secara realtime.');
        }
        initialSnap = false;
      },
      (error) => {
        setLoading(false);
        setLoadError('Koneksi realtime Firestore terputus.');
        try {
          handleFirestoreError(error, OperationType.LIST, recordsPath);
        } catch {
          // Handled via inline banner
        }
      }
    );

    return unsubscribe;
  }, [isRoleMode, uid, googleUser?.displayName, googleUser?.email]);

  const addRecord = useCallback(
    async (
      moduleId: ModuleId,
      record: Omit<OpsRecord, 'id'>
    ): Promise<OpsRecord> => {
      if (isRoleMode) {
        const created = await createServerRecord(moduleId, record);
        setData((prev) => {
          const list = prev[moduleId];
          if (list.some((item) => item.id === created.id)) return prev;
          return { ...prev, [moduleId]: [created, ...list] };
        });
        return created;
      }

      if (!uid) throw new Error('Silakan masuk terlebih dahulu.');
      const cfg = MODULE_CONFIG_MAP[moduleId];
      const newId = makeRecordId(moduleId);
      const fields = sanitizeFields(moduleId, record);
      const title = clampString(record[cfg.primaryTitleField] || cfg.label, 240);
      const code = clampString(record[cfg.secondaryCodeField] ?? '', 100);
      const date = clampString(record[cfg.dateField] ?? '', 20);
      const status = clampString(record[cfg.statusField] ?? '', 60);
      const driveFileUrl = clampString(record.driveFileUrl ?? '', 500);
      if (driveFileUrl && !isValidDriveUrl(driveFileUrl)) {
        throw new Error('URL lampiran Google Drive tidak valid.');
      }

      const payload = {
        ownerId: uid,
        moduleId,
        title,
        code,
        date,
        status,
        fields,
        driveFileId: clampString(record.driveFileId ?? '', 128),
        driveFileName: clampString(record.driveFileName ?? '', 240),
        driveFileUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const path = `users/${uid}/records/${newId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'records', newId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      const localRec: OpsRecord = { ...fields, id: newId };
      if (payload.driveFileId) localRec.driveFileId = payload.driveFileId;
      if (payload.driveFileName) localRec.driveFileName = payload.driveFileName;
      if (payload.driveFileUrl) localRec.driveFileUrl = payload.driveFileUrl;

      setData((prev) => {
        const list = prev[moduleId];
        if (list.some((item) => item.id === localRec.id)) return prev;
        return {
          ...prev,
          [moduleId]: [localRec, ...list],
        };
      });
      return localRec;
    },
    [isRoleMode, uid]
  );

  const updateRecord = useCallback(
    async (
      moduleId: ModuleId,
      id: string,
      updates: Omit<OpsRecord, 'id'>
    ): Promise<void> => {
      if (isRoleMode) {
        const updated = await updateServerRecord(moduleId, id, updates);
        setData((prev) => ({
          ...prev,
          [moduleId]: prev[moduleId].map((item) =>
            item.id === id ? updated : item
          ),
        }));
        return;
      }

      if (!uid) throw new Error('Silakan masuk terlebih dahulu.');
      const cfg = MODULE_CONFIG_MAP[moduleId];
      const fields = sanitizeFields(moduleId, updates);
      const title = clampString(updates[cfg.primaryTitleField] || cfg.label, 240);
      const code = clampString(updates[cfg.secondaryCodeField] ?? '', 100);
      const date = clampString(updates[cfg.dateField] ?? '', 20);
      const status = clampString(updates[cfg.statusField] ?? '', 60);
      const driveFileUrl = clampString(updates.driveFileUrl ?? '', 500);
      if (driveFileUrl && !isValidDriveUrl(driveFileUrl)) {
        throw new Error('URL lampiran Google Drive tidak valid.');
      }

      const path = `users/${uid}/records/${id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'records', id), {
          title,
          code,
          date,
          status,
          fields,
          driveFileId: clampString(updates.driveFileId ?? '', 128),
          driveFileName: clampString(updates.driveFileName ?? '', 240),
          driveFileUrl,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }

      const updatedRec: OpsRecord = { ...fields, id };
      if (updates.driveFileId) updatedRec.driveFileId = String(updates.driveFileId);
      if (updates.driveFileName)
        updatedRec.driveFileName = String(updates.driveFileName);
      if (driveFileUrl) updatedRec.driveFileUrl = driveFileUrl;

      setData((prev) => ({
        ...prev,
        [moduleId]: prev[moduleId].map((item) =>
          item.id === id ? updatedRec : item
        ),
      }));
    },
    [isRoleMode, uid]
  );

  const deleteRecord = useCallback(
    async (moduleId: ModuleId, id: string): Promise<void> => {
      if (isRoleMode) {
        await deleteServerRecord(moduleId, id);
        setData((prev) => ({
          ...prev,
          [moduleId]: prev[moduleId].filter((item) => item.id !== id),
        }));
        return;
      }

      if (!uid) throw new Error('Silakan masuk terlebih dahulu.');
      const path = `users/${uid}/records/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'records', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }

      setData((prev) => ({
        ...prev,
        [moduleId]: prev[moduleId].filter((item) => item.id !== id),
      }));
    },
    [isRoleMode, uid]
  );

  const loadStarterSample = useCallback(async () => {
    if (!uid || hasSeeded || seeding || isRoleMode) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const added: OpsStoreData = createEmptyStore();

      for (const item of STARTER_SAMPLE) {
        const cfg = MODULE_CONFIG_MAP[item.moduleId];
        const newId = makeRecordId(item.moduleId);
        const { id: _ignored, ...rest } = item.record;
        const fields = sanitizeFields(item.moduleId, rest);
        batch.set(doc(db, 'users', uid, 'records', newId), {
          ownerId: uid,
          moduleId: item.moduleId,
          title: clampString(rest[cfg.primaryTitleField] || cfg.label, 240),
          code: clampString(rest[cfg.secondaryCodeField] ?? '', 100),
          date: clampString(rest[cfg.dateField] ?? '', 20),
          status: clampString(rest[cfg.statusField] ?? '', 60),
          fields,
          driveFileId: '',
          driveFileName: '',
          driveFileUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added[item.moduleId].push({ ...fields, id: newId });
      }

      batch.set(doc(db, 'users', uid, 'meta', 'seed'), {
        ownerId: uid,
        seeded: true,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setHasSeeded(true);
      setData((prev) => {
        const merged = { ...prev };
        for (const cfg of MODULE_CONFIGS) {
          merged[cfg.id] = [...added[cfg.id], ...prev[cfg.id]];
        }
        return merged;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/records`);
    } finally {
      setSeeding(false);
    }
  }, [uid, hasSeeded, seeding, isRoleMode]);

  const buildModuleCsv = useCallback(
    (moduleId: ModuleId): { fileName: string; csv: string } => {
      const config = MODULE_CONFIG_MAP[moduleId];
      const rows = data[moduleId];
      const headers = config.fields.map((f) => escapeCsv(f.label));
      if (config.isBudget) {
        headers.push(escapeCsv('Sisa Anggaran'));
      }
      const lines = [headers.join(',')];
      for (const row of rows) {
        const vals = config.fields.map((f) => escapeCsv(row[f.key]));
        if (config.isBudget) {
          const pagu = Number(row.pagu) || 0;
          const real = Number(row.realisasi) || 0;
          vals.push(escapeCsv(pagu - real));
        }
        lines.push(vals.join(','));
      }
      return {
        fileName: `${moduleId}-${new Date().toISOString().slice(0, 10)}.csv`,
        csv: lines.join('\n'),
      };
    },
    [data]
  );

  const exportModuleCsv = useCallback(
    (moduleId: ModuleId) => {
      const { fileName, csv } = buildModuleCsv(moduleId);
      const blob = new Blob([`\uFEFF${csv}`], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [buildModuleCsv]
  );

  const globalSearch = useCallback(
    (queryText: string): SearchResultItem[] => {
      const q = queryText.trim().toLowerCase();
      if (!q) return [];
      const groupMap = Object.fromEntries(
        SIDEBAR_GROUPS.map((g) => [g.id, g.label])
      );
      const results: SearchResultItem[] = [];

      for (const cfg of MODULE_CONFIGS) {
        const records = data[cfg.id] || [];
        for (const rec of records) {
          let matchedValue = '';
          let matchedFieldLabel = '';
          const titleStr = String(rec[cfg.primaryTitleField] ?? '');
          const codeStr = String(rec[cfg.secondaryCodeField] ?? '');
          const moduleMatches = cfg.label.toLowerCase().includes(q);

          for (const field of cfg.fields) {
            const val = rec[field.key];
            if (val === undefined || val === null) continue;
            const s = String(val);
            if (s.toLowerCase().includes(q)) {
              matchedValue = s;
              matchedFieldLabel = field.label;
              break;
            }
          }

          if (matchedValue || moduleMatches) {
            results.push({
              moduleId: cfg.id,
              moduleLabel: cfg.label,
              groupLabel: groupMap[cfg.group] || '',
              recordId: rec.id,
              title: titleStr || codeStr || cfg.label,
              subtitle: codeStr,
              status: String(rec[cfg.statusField] ?? ''),
              date: String(rec[cfg.dateField] ?? ''),
              matchSnippet: matchedValue
                ? `${matchedFieldLabel}: ${matchedValue}`
                : `Modul: ${cfg.label}`,
            });
          }
        }
      }
      return results.slice(0, 40);
    },
    [data]
  );

  const moduleCounts = useMemo(() => {
    const counts = {} as Record<ModuleId, number>;
    for (const cfg of MODULE_CONFIGS) {
      counts[cfg.id] = data[cfg.id].length;
    }
    return counts;
  }, [data]);

  const totalRecordCount = useMemo(
    () => Object.values(moduleCounts).reduce((sum, n) => sum + n, 0),
    [moduleCounts]
  );

  return {
    data,
    moduleCounts,
    totalRecordCount,
    loading,
    loadError,
    hasSeeded,
    seeding,
    lastSyncedAt,
    refreshData: loadData,
    addRecord,
    updateRecord,
    deleteRecord,
    loadStarterSample,
    buildModuleCsv,
    exportModuleCsv,
    globalSearch,
  };
}
