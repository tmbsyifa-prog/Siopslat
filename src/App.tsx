import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Database,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardBento } from './components/DashboardBento';
import { DetailDrawer } from './components/DetailDrawer';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { GoogleDriveView } from './components/GoogleDriveView';
import { ModuleTableView } from './components/ModuleTableView';
import { PullToRefresh } from './components/PullToRefresh';
import { RecordModal } from './components/RecordModal';
import { Sidebar } from './components/Sidebar';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TopBar } from './components/TopBar';
import { ModuleIcon } from './components/uiHelpers';
import { MODULE_CONFIGS, MODULE_CONFIG_MAP } from './data/moduleConfigs';
import { useOpsStore } from './hooks/useOpsStore';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebase';
import { DriveAuthError, uploadCsvToDrive } from './lib/googleDrive';
import {
  clearRoleToken,
  logoutRoleSession,
  RoleSessionUser,
  SUPERADMIN_ONLY_MODULES,
  UserRole,
} from './lib/roleAuth';
import { ActivePage, ModuleId, OpsRecord } from './types/data';

const THEME_KEY = 'siops-lat-theme';

function loadInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light') return false;
    return true;
  } catch {
    return true;
  }
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => loadInitialDark());
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [roleUser, setRoleUser] = useState<RoleSessionUser | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<ActivePage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [viewRecord, setViewRecord] = useState<OpsRecord | null>(null);
  const [formState, setFormState] = useState<{
    open: boolean;
    moduleId: ModuleId;
    record: OpsRecord | null;
  }>({ open: false, moduleId: 'st-masuk', record: null });

  const [quickAddPickerOpen, setQuickAddPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    moduleId: ModuleId;
    record: OpsRecord;
  } | null>(null);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(
    null
  );
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const showToast = (msg: string, isError = false) => setToast({ msg, isError });

  const {
    data,
    moduleCounts,
    totalRecordCount,
    loading,
    loadError,
    hasSeeded,
    seeding,
    refreshData,
    addRecord,
    updateRecord,
    deleteRecord,
    loadStarterSample,
    buildModuleCsv,
    exportModuleCsv,
    globalSearch,
  } = useOpsStore(googleUser, roleUser, (msg) => showToast(msg));

  const isAuthenticated = Boolean(googleUser || roleUser);
  const userRole: UserRole = googleUser
    ? 'superadmin'
    : roleUser?.role ?? 'adminstaf';
  const isReadOnly = userRole === 'adminstaf';

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setRoleUser(null);
        clearRoleToken();
        if (token) setDriveToken(token);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setDriveToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleManualRefresh = async () => {
    setManualRefreshing(true);
    try {
      await refreshData();
      showToast('Data terbaru telah disinkronkan.');
    } finally {
      setManualRefreshing(false);
    }
  };

  const handleGoogleLogin = async (): Promise<string | null> => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setRoleUser(null);
        clearRoleToken();
        setDriveToken(result.accessToken);
        return result.accessToken;
      }
      return null;
    } catch (err) {
      console.error('Login failed:', err);
      setAuthNotice(
        'Proses masuk dibatalkan atau diblokir oleh peramban. Mohon izinkan jendela pop-up dan coba lagi.'
      );
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRoleSignIn = (sessionUser: RoleSessionUser) => {
    setRoleUser(sessionUser);
    setGoogleUser(null);
    setDriveToken(null);
    setActivePage('dashboard');
    setViewRecord(null);
    showToast(
      sessionUser.role === 'superadmin'
        ? `Masuk sebagai Superadmin (${sessionUser.username}).`
        : `Masuk sebagai Admin Staf (${sessionUser.username}) · Mode Pantau.`
    );
  };

  const handleSignOut = async () => {
    if (googleUser) {
      await logout();
      clearAccessToken();
    }
    if (roleUser) {
      await logoutRoleSession();
    }
    setGoogleUser(null);
    setRoleUser(null);
    setDriveToken(null);
    setActivePage('dashboard');
    setViewRecord(null);
    setFormState((s) => ({ ...s, open: false }));
  };

  const handleSelectPage = (page: ActivePage) => {
    setActivePage(page);
    setViewRecord(null);
    setHighlightedId(null);
  };

  const handleNavigateModule = (moduleId: ModuleId, recordId?: string) => {
    setActivePage(moduleId);
    if (recordId) {
      const found = data[moduleId].find((r) => r.id === recordId) || null;
      setHighlightedId(recordId);
      setViewRecord(found);
    } else {
      setHighlightedId(null);
      setViewRecord(null);
    }
  };

  const handlePrimaryAdd = () => {
    if (isReadOnly) return;
    if (activePage === 'dashboard' || activePage === 'google-drive') {
      setQuickAddPickerOpen(true);
    } else {
      setFormState({ open: true, moduleId: activePage, record: null });
    }
  };

  const handleSaveModuleToDrive = async (moduleId: ModuleId) => {
    if (isReadOnly) return;
    let token = driveToken;
    if (!token) {
      token = await handleGoogleLogin();
      if (!token) {
        showToast(
          'Hubungkan akun Google terlebih dahulu untuk menyimpan ke Drive.',
          true
        );
        return;
      }
    }
    try {
      const { fileName, csv } = buildModuleCsv(moduleId);
      await uploadCsvToDrive(token, fileName, csv);
      showToast(`Laporan "${fileName}" berhasil disimpan ke Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearAccessToken();
        setDriveToken(null);
        showToast('Sesi Drive berakhir. Silakan sambungkan kembali.', true);
      } else {
        showToast(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan CSV ke Google Drive.',
          true
        );
      }
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="app-backdrop flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-yellow-700 dark:text-yellow-400" />
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Memeriksa sesi akun...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <SignedOutLanding
        onGoogleSignIn={() => void handleGoogleLogin()}
        onRoleSignIn={handleRoleSignIn}
        isSigningIn={isSigningIn}
        notice={authNotice}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />
    );
  }

  const activeModuleConfig =
    activePage === 'dashboard' || activePage === 'google-drive'
      ? null
      : MODULE_CONFIG_MAP[activePage];
  const formModuleConfig = MODULE_CONFIG_MAP[formState.moduleId];

  const isCurrentPageRestricted =
    isReadOnly &&
    (activePage === 'google-drive' ||
      (activeModuleConfig !== null &&
        SUPERADMIN_ONLY_MODULES.includes(activeModuleConfig.id)));

  const displayName = googleUser?.displayName || roleUser?.username || 'Pengguna';
  const displayEmail = googleUser?.email || roleUser?.username || null;

  return (
    <div className="app-backdrop flex min-h-screen w-full text-[var(--text-primary)] transition-colors duration-200">
      <Sidebar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        moduleCounts={moduleCounts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        userEmail={displayEmail}
        userName={displayName}
        userRole={userRole}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={activePage}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenSearch={() => setSearchOpen(true)}
          onPrimaryAdd={handlePrimaryAdd}
          isReadOnly={isReadOnly}
          onRefresh={() => void handleManualRefresh()}
          isRefreshing={manualRefreshing}
        />

        <PullToRefresh onRefresh={handleManualRefresh}>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-5">
          {loadError && (
            <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="inline-flex items-center gap-1 underline whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" />
                Coba Lagi
              </button>
            </div>
          )}

          {!loading &&
            !loadError &&
            Boolean(googleUser) &&
            totalRecordCount === 0 &&
            !hasSeeded &&
            activePage === 'dashboard' && (
              <div className="glass-panel rounded-2xl border border-[var(--border-gold)] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-600/15 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-400">
                    <Database className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Ruang Kerja Cloud Anda Masih Kosong
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Mulai dengan menambah data baru atau muat 10 catatan contoh awal ke database Firestore pribadi Anda.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => {
                    void loadStarterSample()
                      .then(() =>
                        showToast(
                          '10 catatan contoh berhasil disimpan ke Firestore.'
                        )
                      )
                      .catch((err) =>
                        showToast(
                          err instanceof Error
                            ? err.message
                            : 'Gagal memuat contoh.',
                          true
                        )
                      );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {seeding ? 'Memuat...' : 'Muat Data Contoh'}
                </button>
              </div>
            )}

          {loading ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="glass-panel h-[320px] rounded-2xl lg:col-span-8 animate-pulse" />
              <div className="glass-panel h-[320px] rounded-2xl lg:col-span-4 animate-pulse" />
              <div className="glass-panel h-[110px] rounded-2xl lg:col-span-3 animate-pulse" />
              <div className="glass-panel h-[110px] rounded-2xl lg:col-span-3 animate-pulse" />
              <div className="glass-panel h-[110px] rounded-2xl lg:col-span-3 animate-pulse" />
              <div className="glass-panel h-[110px] rounded-2xl lg:col-span-3 animate-pulse" />
            </div>
          ) : isCurrentPageRestricted ? (
            <section className="glass-panel rounded-2xl border border-[var(--border-gold)] px-6 py-16 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-yellow-600/35 dark:border-yellow-500/35 bg-yellow-600/12 dark:bg-yellow-500/12 text-yellow-700 dark:text-yellow-400">
                <Lock className="h-6 w-6" />
              </div>
              <div className="mx-auto max-w-md space-y-1.5">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Akses Dibatasi untuk Admin Staf
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Modul ini hanya dapat dibuka oleh akun <strong>Superadmin</strong>. Akun <strong>Admin Staf</strong> hanya memiliki izin melihat dan memantau modul operasional yang tersedia.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectPage('dashboard')}
                className="inline-flex items-center rounded-xl bg-yellow-700 dark:bg-yellow-500 px-4 py-2.5 text-xs font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 transition-colors cursor-pointer"
              >
                Kembali ke Ringkasan
              </button>
            </section>
          ) : activePage === 'dashboard' ? (
            <DashboardBento
              data={data}
              isDark={isDark}
              onNavigateModule={handleNavigateModule}
              onOpenSearch={() => setSearchOpen(true)}
              isReadOnly={isReadOnly}
            />
          ) : activePage === 'google-drive' ? (
            <GoogleDriveView
              accessToken={driveToken}
              onReconnectGoogle={handleGoogleLogin}
              onToast={(msg) => showToast(msg)}
            />
          ) : activeModuleConfig ? (
            <ModuleTableView
              config={activeModuleConfig}
              records={data[activeModuleConfig.id]}
              highlightedId={highlightedId}
              readOnly={isReadOnly}
              onAdd={() =>
                setFormState({
                  open: true,
                  moduleId: activeModuleConfig.id,
                  record: null,
                })
              }
              onView={(record) => setViewRecord(record)}
              onEdit={(record) =>
                setFormState({
                  open: true,
                  moduleId: activeModuleConfig.id,
                  record,
                })
              }
              onDelete={(record) =>
                setDeleteTarget({ moduleId: activeModuleConfig.id, record })
              }
              onExportCsv={() => {
                exportModuleCsv(activeModuleConfig.id);
                showToast(
                  `File CSV ${activeModuleConfig.label} berhasil diunduh.`
                );
              }}
              onSaveToDrive={
                isReadOnly
                  ? undefined
                  : () => void handleSaveModuleToDrive(activeModuleConfig.id)
              }
            />
          ) : null}
        </main>

        <footer className="border-t border-[var(--border-hairline)] px-4 py-4 sm:px-6 lg:px-8 text-[11px] text-[var(--text-muted)]">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>SIOPS LAT · Manajemen Data Latihan & Operasional</span>
            <span>
              {isReadOnly
                ? 'Peran aktif: Admin Staf (hanya lihat & pantau)'
                : googleUser
                ? 'Tersinkron realtime dengan Firebase Firestore & Google Drive'
                : 'Peran aktif: Superadmin (akses penuh & sinkron realtime)'}
            </span>
          </div>
        </footer>
        </PullToRefresh>
      </div>

      {/* Global Search Palette */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        globalSearch={globalSearch}
        onSelectResult={(moduleId, recordId) =>
          handleNavigateModule(moduleId, recordId)
        }
      />

      {/* Quick Add Module Picker (Superadmin only) */}
      {!isReadOnly && quickAddPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pilih modul untuk menambah data"
        >
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => setQuickAddPickerOpen(false)}
            className="fixed inset-0"
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl glass-panel-strong border border-[var(--border-gold)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Tambah Data Baru
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Pilih salah satu dari 15 modul tujuan pencatatan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickAddPickerOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid max-h-[60vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {MODULE_CONFIGS.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setQuickAddPickerOpen(false);
                    setActivePage(mod.id);
                    setFormState({ open: true, moduleId: mod.id, record: null });
                  }}
                  className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2.5 text-left text-xs font-medium text-[var(--text-primary)] hover:border-yellow-600/45 dark:hover:border-yellow-500/45 transition-colors"
                >
                  <ModuleIcon
                    name={mod.iconName}
                    className="h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400"
                  />
                  <span className="truncate">{mod.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {activeModuleConfig && !isCurrentPageRestricted && (
        <DetailDrawer
          config={activeModuleConfig}
          record={viewRecord}
          readOnly={isReadOnly}
          onClose={() => setViewRecord(null)}
          onEdit={(record) => {
            if (isReadOnly) return;
            setViewRecord(null);
            setFormState({
              open: true,
              moduleId: activeModuleConfig.id,
              record,
            });
          }}
          onDelete={(record) => {
            if (isReadOnly) return;
            setViewRecord(null);
            setDeleteTarget({ moduleId: activeModuleConfig.id, record });
          }}
        />
      )}

      {/* Add / Edit Record Modal (Superadmin only) */}
      {!isReadOnly && (
        <RecordModal
          open={formState.open}
          config={formModuleConfig}
          initialRecord={formState.record}
          onClose={() => setFormState((s) => ({ ...s, open: false }))}
          onSubmit={(values) => {
            if (formState.record) {
              void updateRecord(formState.moduleId, formState.record.id, values)
                .then(() =>
                  showToast(
                    `Perubahan pada ${formModuleConfig.label} berhasil disimpan.`
                  )
                )
                .catch((err) =>
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal memperbarui data.',
                    true
                  )
                );
            } else {
              void addRecord(formState.moduleId, values)
                .then((created) => {
                  setHighlightedId(created.id);
                  showToast(
                    `Data baru berhasil disimpan ke ${formModuleConfig.label}.`
                  );
                })
                .catch((err) =>
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal menyimpan data baru.',
                    true
                  )
                );
            }
          }}
        />
      )}

      {/* Delete Confirmation (Superadmin only) */}
      {!isReadOnly && (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Hapus Data Ini?"
          description={
            deleteTarget
              ? `Catatan "${
                  deleteTarget.record[
                    MODULE_CONFIG_MAP[deleteTarget.moduleId].primaryTitleField
                  ] ?? ''
                }" akan dihapus secara permanen dari ${
                  MODULE_CONFIG_MAP[deleteTarget.moduleId].label
                }.`
              : ''
          }
          confirmLabel="Ya, Hapus"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (!deleteTarget) return;
            const target = deleteTarget;
            setDeleteTarget(null);
            void deleteRecord(target.moduleId, target.record.id)
              .then(() =>
                showToast(
                  `Data dari ${
                    MODULE_CONFIG_MAP[target.moduleId].label
                  } telah dihapus.`
                )
              )
              .catch((err) =>
                showToast(
                  err instanceof Error ? err.message : 'Gagal menghapus data.',
                  true
                )
              );
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-xl border glass-panel-strong px-4 py-3 text-xs font-medium text-[var(--text-primary)] shadow-xl ${
            toast.isError
              ? 'border-rose-500/45 text-rose-700 dark:text-rose-300'
              : 'border-yellow-600/40 dark:border-yellow-500/40'
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.isError
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-yellow-700 dark:text-yellow-400'
            }`}
          />
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
