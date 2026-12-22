export type ModuleId =
  | 'st-masuk'
  | 'st-keluar'
  | 'surat-biasa'
  | 'data-personel'
  | 'data-munisi'
  | 'data-materiel'
  | 'jadwal-dinas-dalam'
  | 'pam-vvip'
  | 'data-unras'
  | 'data-prcpb'
  | 'anggaran-makesdam'
  | 'anggaran-bone'
  | 'anggaran-kendari'
  | 'siap-ops'
  | 'jadwal-latihan';

export type ActivePage = 'dashboard' | 'google-drive' | ModuleId;

export type SidebarGroupId =
  | 'administrasi'
  | 'personel-logistik'
  | 'operasi'
  | 'latihan-anggaran';

export type FieldType =
  | 'text'
  | 'date'
  | 'number'
  | 'currency'
  | 'select'
  | 'textarea';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  mono?: boolean;
  align?: 'left' | 'right';
  tableVisible?: boolean;
  colWidth?: string;
  suffix?: string;
}

export interface ModuleConfig {
  id: ModuleId;
  order: number;
  label: string;
  shortLabel: string;
  group: SidebarGroupId;
  description: string;
  iconName: string;
  statusField: string;
  statusOptions: string[];
  primaryTitleField: string;
  secondaryCodeField: string;
  dateField: string;
  isBudget?: boolean;
  fields: FieldDef[];
}

export interface SidebarGroup {
  id: SidebarGroupId;
  label: string;
}

export interface OpsRecord {
  id: string;
  [key: string]: string | number | undefined;
}

export type OpsStoreData = Record<ModuleId, OpsRecord[]>;

export interface SearchResultItem {
  moduleId: ModuleId;
  moduleLabel: string;
  groupLabel: string;
  recordId: string;
  title: string;
  subtitle: string;
  status: string;
  date: string;
  matchSnippet: string;
}
