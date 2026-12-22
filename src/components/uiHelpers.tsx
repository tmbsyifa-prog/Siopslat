import React from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Coins,
  Crosshair,
  FileText,
  HeartPulse,
  Inbox,
  Landmark,
  LayoutGrid,
  Package,
  Send,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Inbox,
  Send,
  FileText,
  Users,
  Crosshair,
  Package,
  Clock,
  Shield,
  AlertTriangle,
  HeartPulse,
  Wallet,
  Landmark,
  Coins,
  ShieldCheck,
  CalendarDays,
  LayoutGrid,
};

export function ModuleIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] || FileText;
  return <Icon className={className} />;
}

export function getStatusTextClass(status: string): string {
  const s = status.toLowerCase();
  if (
    s.includes('selesai') ||
    s.includes('baik') ||
    s.includes('siap tugas') ||
    s.includes('siap penuh') ||
    s === 'siap' ||
    s.includes('terserap penuh') ||
    s.includes('terkirim') ||
    s.includes('tuntas') ||
    s.includes('diarsipkan') ||
    s === 'rendah'
  ) {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (
    s.includes('rusak berat') ||
    s.includes('perlu perhatian') ||
    s.includes('tinggi') ||
    s.includes('kilat') ||
    s.includes('ditunda')
  ) {
    return 'text-rose-700 dark:text-rose-400';
  }
  if (
    s.includes('proses') ||
    s.includes('berjalan') ||
    s.includes('berlangsung') ||
    s.includes('siaga') ||
    s.includes('terjadwal') ||
    s.includes('menunggu') ||
    s.includes('persiapan') ||
    s.includes('perlu uji') ||
    s.includes('rusak ringan') ||
    s.includes('perbaikan') ||
    s.includes('sedang') ||
    s.includes('terbatas') ||
    s.includes('rencana') ||
    s.includes('ditindaklanjuti') ||
    s.includes('segera') ||
    s.includes('pantau') ||
    s.includes('dinas luar') ||
    s.includes('pendidikan') ||
    s.includes('evaluasi')
  ) {
    return 'text-amber-700 dark:text-yellow-400';
  }
  return 'text-[var(--text-secondary)]';
}
