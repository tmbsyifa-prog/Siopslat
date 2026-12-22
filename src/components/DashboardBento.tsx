import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Crosshair,
  FileText,
  Lock,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BUDGET_MODULE_IDS, MODULE_CONFIGS } from '../data/moduleConfigs';
import {
  formatDateId,
  formatRupiah,
  formatRupiahCompact,
} from '../hooks/useOpsStore';
import { SUPERADMIN_ONLY_MODULES } from '../lib/roleAuth';
import { ModuleId, OpsStoreData } from '../types/data';
import { getStatusTextClass, ModuleIcon } from './uiHelpers';

interface DashboardBentoProps {
  data: OpsStoreData;
  isDark: boolean;
  onNavigateModule: (moduleId: ModuleId, highlightRecordId?: string) => void;
  onOpenSearch: () => void;
  isReadOnly?: boolean;
}

export function DashboardBento({
  data,
  isDark,
  onNavigateModule,
  onOpenSearch,
  isReadOnly = false,
}: DashboardBentoProps) {
  const budgetSummary = useMemo(() => {
    const items = [
      { id: 'anggaran-makesdam' as ModuleId, name: 'Makesdam' },
      { id: 'anggaran-bone' as ModuleId, name: 'Denk. Bone' },
      { id: 'anggaran-kendari' as ModuleId, name: 'Denk. Kendari' },
    ].map(({ id, name }) => {
      const rows = data[id] || [];
      const pagu = rows.reduce((sum, r) => sum + (Number(r.pagu) || 0), 0);
      const realisasi = rows.reduce((sum, r) => sum + (Number(r.realisasi) || 0), 0);
      return {
        id,
        name,
        pagu,
        realisasi,
        sisa: Math.max(0, pagu - realisasi),
        persen: pagu > 0 ? Math.round((realisasi / pagu) * 100) : 0,
      };
    });

    const totalPagu = items.reduce((s, i) => s + i.pagu, 0);
    const totalRealisasi = items.reduce((s, i) => s + i.realisasi, 0);
    const totalPersen = totalPagu > 0 ? Math.round((totalRealisasi / totalPagu) * 100) : 0;

    return { items, totalPagu, totalRealisasi, totalPersen };
  }, [data]);

  const readinessSummary = useMemo(() => {
    const rows = data['siap-ops'] || [];
    if (rows.length === 0) {
      return { avg: 0, pers: 0, mat: 0, bekal: 0, readyCount: 0, total: 0 };
    }
    const pers = Math.round(
      rows.reduce((s, r) => s + (Number(r.persenPers) || 0), 0) / rows.length
    );
    const mat = Math.round(
      rows.reduce((s, r) => s + (Number(r.persenMat) || 0), 0) / rows.length
    );
    const bekal = Math.round(
      rows.reduce((s, r) => s + (Number(r.persenBekal) || 0), 0) / rows.length
    );
    const avg = Math.round((pers + mat + bekal) / 3);
    const readyCount = rows.filter((r) => String(r.status).toLowerCase() === 'siap').length;
    return { avg, pers, mat, bekal, readyCount, total: rows.length };
  }, [data]);

  const totalLetters =
    data['st-masuk'].length + data['st-keluar'].length + data['surat-biasa'].length;
  const totalMunisiButir = data['data-munisi'].reduce(
    (s, r) => s + (Number(r.jumlah) || 0),
    0
  );
  const personelSiap = data['data-personel'].filter(
    (r) => String(r.status) === 'Siap Tugas'
  ).length;
  const totalPrcpbPers = data['data-prcpb'].reduce(
    (s, r) => s + (Number(r.jumlahPersonel) || 0),
    0
  );
  const activeVvip = data['pam-vvip'].filter(
    (r) => String(r.status) !== 'Selesai'
  ).length;
  const activeUnras = data['data-unras'].filter(
    (r) => String(r.status) !== 'Tuntas'
  ).length;

  const upcomingAgenda = useMemo(() => {
    const items: Array<{
      id: string;
      moduleId: ModuleId;
      moduleLabel: string;
      title: string;
      date: string;
      location: string;
      status: string;
    }> = [];

    for (const r of data['jadwal-latihan']) {
      if (String(r.status) === 'Selesai') continue;
      items.push({
        id: r.id,
        moduleId: 'jadwal-latihan',
        moduleLabel: 'Latihan',
        title: String(r.namaLatihan ?? ''),
        date: String(r.tanggalMulai ?? ''),
        location: String(r.lokasi ?? ''),
        status: String(r.status ?? ''),
      });
    }
    for (const r of data['pam-vvip']) {
      if (String(r.status) === 'Selesai') continue;
      items.push({
        id: r.id,
        moduleId: 'pam-vvip',
        moduleLabel: 'PAM VVIP',
        title: String(r.namaKegiatan ?? ''),
        date: String(r.tanggal ?? ''),
        location: String(r.lokasi ?? ''),
        status: String(r.status ?? ''),
      });
    }
    for (const r of data['data-unras']) {
      if (String(r.status) === 'Tuntas') continue;
      items.push({
        id: r.id,
        moduleId: 'data-unras',
        moduleLabel: 'UNRAS',
        title: String(r.isuKegiatan ?? ''),
        date: String(r.tanggal ?? ''),
        location: String(r.lokasi ?? ''),
        status: String(r.status ?? ''),
      });
    }

    return items
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [data]);

  const recentLetters = useMemo(() => {
    const list: Array<{
      id: string;
      moduleId: ModuleId;
      label: string;
      code: string;
      title: string;
      date: string;
      status: string;
    }> = [];

    for (const r of data['st-masuk']) {
      list.push({
        id: r.id,
        moduleId: 'st-masuk',
        label: 'ST Masuk',
        code: String(r.nomorSt ?? ''),
        title: String(r.perihal ?? ''),
        date: String(r.tanggal ?? ''),
        status: String(r.status ?? ''),
      });
    }
    for (const r of data['st-keluar']) {
      list.push({
        id: r.id,
        moduleId: 'st-keluar',
        label: 'ST Keluar',
        code: String(r.nomorSt ?? ''),
        title: String(r.perihal ?? ''),
        date: String(r.tanggal ?? ''),
        status: String(r.status ?? ''),
      });
    }
    for (const r of data['surat-biasa']) {
      list.push({
        id: r.id,
        moduleId: 'surat-biasa',
        label: 'Surat Biasa',
        code: String(r.nomorSurat ?? ''),
        title: String(r.perihal ?? ''),
        date: String(r.tanggal ?? ''),
        status: String(r.status ?? ''),
      });
    }
    return list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [data]);

  const axisColor = isDark ? '#9e9580' : '#6b6252';
  const gridColor = isDark ? 'rgba(255,247,214,0.07)' : 'rgba(28,25,20,0.08)';
  const paguBarColor = isDark ? '#4a3d1a' : '#e5dcc3';
  const realisasiBarColor = isDark ? '#eab308' : '#a16207';

  return (
    <div className="space-y-6">
      {/* Intro Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400">
            Ringkasan Terpadu · 15 Modul Aktif
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Pusat Data Latihan & Operasional
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Pantau administrasi surat, kekuatan personel, munisi, materiel, PAM VVIP, UNRAS, PRCPB, serta serapan anggaran latihan Makesdam dan Denkesyah jajaran.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] glass-panel px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
        >
          <Search className="h-3.5 w-3.5 text-yellow-700 dark:text-yellow-400" />
          Pencarian Lintas Modul
        </button>
      </div>

      {/* Bento Row 1: Budget Absorption Chart (8) + Siap Ops (4) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <section className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between gap-5">
          {isReadOnly ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-yellow-600/30 dark:border-yellow-500/30 bg-yellow-600/12 dark:bg-yellow-500/12 text-yellow-700 dark:text-yellow-400">
                <Lock className="h-5 w-5" />
              </div>
              <div className="max-w-md">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Ringkasan Anggaran Terbatas
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Anda masuk sebagai <strong>Admin Staf (Mode Pantau)</strong>. Data anggaran latihan Makesdam, Denkesyah Bone, dan Denkesyah Kendari serta fitur perubahan data hanya tersedia untuk Superadmin.
                </p>
              </div>
            </div>
          ) : (
            <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Serapan Anggaran Latihan Gabungan
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                  {formatRupiah(budgetSummary.totalRealisasi)}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-yellow-700 dark:text-yellow-400">
                  {budgetSummary.totalPersen}% terserap
                </span>
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                Dari total pagu {formatRupiah(budgetSummary.totalPagu)} · Sisa{' '}
                {formatRupiah(budgetSummary.totalPagu - budgetSummary.totalRealisasi)}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BUDGET_MODULE_IDS.map((id, idx) => {
                const labels = ['Makesdam', 'Bone', 'Kendari'];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigateModule(id)}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-yellow-600/40 dark:hover:border-yellow-500/40 hover:text-yellow-700 dark:hover:text-yellow-300 transition-colors whitespace-nowrap"
                  >
                    {labels[idx]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={budgetSummary.items}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1_000_000)} jt`}
                  width={54}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(234,179,8,0.06)' : 'rgba(161,98,7,0.06)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#1a1711' : '#fffdf8',
                    borderColor: isDark ? 'rgba(234,179,8,0.35)' : 'rgba(161,98,7,0.28)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: isDark ? '#f7f4eb' : '#1a1712',
                  }}
                  formatter={(value, name) => [
                    formatRupiah(Number(value)),
                    name === 'pagu' ? 'Pagu' : 'Realisasi',
                  ]}
                />
                <Bar
                  dataKey="pagu"
                  name="pagu"
                  fill={paguBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="realisasi"
                  name="realisasi"
                  fill={realisasiBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: realisasiBarColor }}
                />
                Realisasi
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: paguBarColor }}
                />
                Pagu Anggaran
              </span>
            </div>
            <span className="tabular-nums">
              3 satuan anggaran · Total {budgetSummary.items.map((i) => `${i.name} ${i.persen}%`).join(' · ')}
            </span>
          </div>
            </>
          )}
        </section>

        {/* Siap Ops Hero Card */}
        <section
          onClick={() => onNavigateModule('siap-ops')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigateModule('siap-ops')}
          role="button"
          tabIndex={0}
          className="glass-panel glass-panel-hover rounded-2xl p-5 sm:p-6 lg:col-span-4 flex flex-col justify-between gap-5 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Kesiapan Operasional (Siap Ops)
              </div>
              <div className="mt-2 font-mono text-5xl font-bold tracking-tight tabular-nums text-yellow-700 dark:text-yellow-400">
                {readinessSummary.avg}%
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                {readinessSummary.readyCount} dari {readinessSummary.total} unsur berstatus Siap penuh
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </div>

          <div className="space-y-4">
            {[
              { label: 'Personel', val: readinessSummary.pers },
              { label: 'Materiel & Alkes', val: readinessSummary.mat },
              { label: 'Perbekalan', val: readinessSummary.bekal },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{bar.label}</span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                    {bar.val}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full bg-yellow-700 dark:bg-yellow-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, bar.val))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
            <span>PRCPB Siaga: {totalPrcpbPers} personel</span>
            <span className="font-medium text-yellow-700 dark:text-yellow-400">
              Buka Siap Ops
            </span>
          </div>
        </section>
      </div>

      {/* Bento Row 2: 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateModule('st-masuk')}
          className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-medium">Administrasi Surat</span>
            <FileText className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0" />
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
            {totalLetters}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
            {data['st-masuk'].length} ST Masuk · {data['st-keluar'].length} ST Keluar ·{' '}
            {data['surat-biasa'].length} Biasa
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('data-personel')}
          className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-medium">Data Personel</span>
            <Users className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0" />
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
            {data['data-personel'].length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
            {personelSiap} personel berstatus Siap Tugas
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('data-munisi')}
          className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-medium">Stok Munisi</span>
            <Crosshair className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0" />
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
            {totalMunisiButir.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
            Butir tersedia · {data['data-munisi'].length} lot tercatat
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('pam-vvip')}
          className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[var(--text-muted)]">
            <span className="text-xs font-medium">Ops Aktif</span>
            <Shield className="h-4 w-4 text-yellow-700 dark:text-yellow-400 shrink-0" />
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
            {activeVvip + activeUnras}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
            {activeVvip} PAM VVIP · {activeUnras} pantauan UNRAS
          </div>
        </button>
      </div>

      {/* Bento Row 3: Agenda Mendatang (7) + Surat Terbaru (5) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <section className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-yellow-700 dark:text-yellow-400" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Agenda Latihan, PAM VVIP & UNRAS
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('jadwal-latihan')}
              className="text-xs font-medium text-yellow-700 dark:text-yellow-400 hover:underline whitespace-nowrap"
            >
              Lihat jadwal
            </button>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] flex-1">
            {upcomingAgenda.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                Belum ada agenda aktif yang dijadwalkan.
              </div>
            ) : (
              upcomingAgenda.map((item) => (
                <button
                  key={`${item.moduleId}-${item.id}`}
                  type="button"
                  onClick={() => onNavigateModule(item.moduleId, item.id)}
                  className="flex w-full items-start justify-between gap-4 py-3.5 text-left hover:bg-[var(--surface-subtle)] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {item.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                      <span>{item.moduleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateId(item.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.location}</span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium whitespace-nowrap ${getStatusTextClass(
                      item.status
                    )}`}
                  >
                    {item.status}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-yellow-700 dark:text-yellow-400" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Surat & Telegram Terbaru
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('st-masuk')}
              className="text-xs font-medium text-yellow-700 dark:text-yellow-400 hover:underline whitespace-nowrap"
            >
              Semua surat
            </button>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] flex-1">
            {recentLetters.map((item) => (
              <button
                key={`${item.moduleId}-${item.id}`}
                type="button"
                onClick={() => onNavigateModule(item.moduleId, item.id)}
                className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-[var(--surface-subtle)] -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] line-clamp-1">
                    {item.title}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--text-muted)]">
                    <span>{item.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDateId(item.date)}
                    </span>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-medium whitespace-nowrap ${getStatusTextClass(
                    item.status
                  )}`}
                >
                  {item.status}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Bento Row 4: Akses Cepat Seluruh 15 Modul */}
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Direktori Modul (1–15)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Akses cepat ke setiap halaman data latihan dan operasional.
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {isReadOnly ? (
              'Mode pantau · Beberapa modul terkunci'
            ) : (
              <>
                Total anggaran:{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {formatRupiahCompact(budgetSummary.totalPagu)}
                </strong>
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {MODULE_CONFIGS.map((mod) => {
            const count = data[mod.id]?.length ?? 0;
            const restricted = isReadOnly && SUPERADMIN_ONLY_MODULES.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigateModule(mod.id)}
                className={`glass-panel glass-panel-hover group flex flex-col justify-between gap-3 rounded-2xl p-4 text-left cursor-pointer ${
                  restricted ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-yellow-600/12 dark:bg-yellow-500/12 text-yellow-700 dark:text-yellow-400">
                    <ModuleIcon name={mod.iconName} className="h-4 w-4" />
                  </span>
                  {restricted ? (
                    <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  ) : (
                    <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {String(mod.order).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[var(--text-primary)] group-hover:text-yellow-700 dark:group-hover:text-yellow-300 transition-colors">
                    {mod.shortLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                    {restricted ? 'Khusus Superadmin' : `${count} data tercatat`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
