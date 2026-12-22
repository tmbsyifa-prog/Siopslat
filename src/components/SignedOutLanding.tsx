import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  Moon,
  Shield,
  Sun,
} from 'lucide-react';
import {
  AuthStatusResponse,
  bootstrapRolePasswords,
  fetchAuthStatus,
  loginWithCredentials,
  RoleSessionUser,
} from '../lib/roleAuth';

interface SignedOutLandingProps {
  onGoogleSignIn: () => void;
  onRoleSignIn: (user: RoleSessionUser) => void;
  isSigningIn: boolean;
  notice: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function SignedOutLanding({
  onGoogleSignIn,
  onRoleSignIn,
  isSigningIn,
  notice,
  isDark,
  onToggleTheme,
}: SignedOutLandingProps) {
  const [tab, setTab] = useState<'credentials' | 'google'>('credentials');
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [setupSaPass, setSetupSaPass] = useState('');
  const [setupStaffPass, setSetupStaffPass] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [setupSuccess, setSetupSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((status) => {
        if (active) setAuthStatus(status);
      })
      .catch(() => {
        if (active) {
          setFormError('Gagal terhubung ke server autentikasi.');
        }
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSetupSuccess(null);
    if (!username.trim() || !password) {
      setFormError('Username dan kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const roleUser = await loginWithCredentials(username.trim(), password);
      onRoleSignIn(roleUser);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal masuk dengan akun tersebut.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSetupSuccess(null);
    if (setupSaPass.length < 6 || setupStaffPass.length < 6) {
      setFormError('Masing-masing kata sandi minimal 6 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      await bootstrapRolePasswords(setupSaPass, setupStaffPass);
      const refreshed = await fetchAuthStatus();
      setAuthStatus(refreshed);
      setSetupSaPass('');
      setSetupStaffPass('');
      setUsername(refreshed.superadminUsername);
      setSetupSuccess(
        'Kata sandi awal berhasil disimpan di server. Silakan masuk menggunakan akun Superadmin atau Admin Staf.'
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan awal.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const needsSetup = authStatus && !authStatus.configured;

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-yellow-600/35 dark:border-yellow-500/35 bg-yellow-600/15 dark:bg-yellow-500/15 text-yellow-700 dark:text-yellow-400">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <span className="text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            SIOPS LAT
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan tema terang' : 'Aktifkan tema malam'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] glass-panel text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-yellow-700 dark:hover:text-yellow-400 transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-4">
        <div className="glass-panel-strong w-full max-w-xl rounded-3xl border border-[var(--border-gold)] p-6 sm:p-9 shadow-2xl space-y-6">
          <div className="space-y-2 text-center sm:text-left">
            <p className="text-xs font-semibold text-yellow-700 dark:text-yellow-400">
              Data Latihan & Operasional
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
              Masuk ke Ruang Kerja SIOPS LAT
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Pilih akses menggunakan akun peran (Superadmin / Admin Staf) atau masuk dengan Google untuk sinkronisasi Firestore & Google Drive.
            </p>
          </div>

          {/* Segmented Auth Mode Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-subtle)] p-1 border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => {
                setTab('credentials');
                setFormError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                tab === 'credentials'
                  ? 'bg-yellow-700 dark:bg-yellow-500 text-white dark:text-neutral-950 shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Superadmin / Staf
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('google');
                setFormError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                tab === 'google'
                  ? 'bg-yellow-700 dark:bg-yellow-500 text-white dark:text-neutral-950 shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Google & Cloud
            </button>
          </div>

          {(formError || notice) && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError || notice}
            </div>
          )}

          {setupSuccess && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {setupSuccess}
            </div>
          )}

          {tab === 'credentials' ? (
            loadingStatus ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                Memeriksa konfigurasi autentikasi...
              </div>
            ) : needsSetup ? (
              <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                <div className="rounded-2xl border border-yellow-600/30 dark:border-yellow-500/30 bg-yellow-600/8 dark:bg-yellow-500/8 p-4 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-yellow-800 dark:text-yellow-300">
                    <KeyRound className="h-4 w-4 shrink-0" />
                    Pengaturan Awal Kata Sandi
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    Tetapkan kata sandi awal untuk akun{' '}
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {authStatus.superadminUsername}
                    </span>{' '}
                    (akses penuh) dan{' '}
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {authStatus.staffUsername}
                    </span>{' '}
                    (hanya lihat & pantau). Kata sandi disimpan ter-hash di server.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="setup-superadmin-pass"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Kata Sandi {authStatus.superadminUsername} (Superadmin)
                  </label>
                  <input
                    id="setup-superadmin-pass"
                    type="password"
                    value={setupSaPass}
                    onChange={(e) => setSetupSaPass(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-staff-pass"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Kata Sandi {authStatus.staffUsername} (Admin Staf)
                  </label>
                  <input
                    id="setup-staff-pass"
                    type="password"
                    value={setupStaffPass}
                    onChange={(e) => setSetupStaffPass(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-yellow-700 dark:bg-yellow-500 text-sm font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Aktifkan Akun'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Username
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="superadmin atau adminstaf"
                    autoComplete="username"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] py-2.5 pl-3.5 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-yellow-600/60 dark:focus:border-yellow-500/60 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-yellow-700 dark:bg-yellow-500 text-sm font-semibold text-white dark:text-neutral-950 hover:bg-yellow-800 dark:hover:bg-yellow-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Lock className="h-4 w-4" />
                  {submitting ? 'Memverifikasi...' : 'Masuk'}
                </button>

                <div className="grid grid-cols-1 gap-2 pt-2 text-[11px] text-[var(--text-muted)] sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2">
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {authStatus?.superadminUsername || 'superadmin'}
                    </span>{' '}
                    · Akses penuh seluruh fitur & anggaran
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-2">
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {authStatus?.staffUsername || 'adminstaf'}
                    </span>{' '}
                    · Hanya melihat & memantau data operasional
                  </div>
                </div>
              </form>
            )
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 space-y-1.5">
                  <Database className="h-4 w-4 text-yellow-700 dark:text-yellow-400" />
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Firebase Firestore
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Sinkronisasi 15 modul data latihan & operasional secara privat per akun Google.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 space-y-1.5">
                  <HardDrive className="h-4 w-4 text-yellow-700 dark:text-yellow-400" />
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Google Drive
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Telusuri, unggah, ekspor CSV laporan, dan lampirkan dokumen arsip langsung dari Drive.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#131314] px-5 text-sm font-medium text-[#1f1f1f] dark:text-[#e3e3e3] hover:bg-neutral-50 dark:hover:bg-[#1e1f20] active:scale-[0.99] transition-all shadow-sm disabled:opacity-60 cursor-pointer"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
                <span>
                  {isSigningIn ? 'Menghubungkan akun...' : 'Sign in with Google'}
                </span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Cloud className="h-3.5 w-3.5 shrink-0" />
                <span>Data terisolasi privat dan hanya diakses dengan izin Anda.</span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
