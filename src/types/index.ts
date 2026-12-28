export type MedicineForm =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'injection'
  | 'drops'
  | 'inhaler'
  | 'cream'
  | 'patch'
  | 'powder'
  | 'other';

export type FrequencyType =
  | 'once_daily'
  | 'twice_daily'
  | 'three_daily'
  | 'four_daily'
  | 'every_n_hours'
  | 'specific_days'
  | 'as_needed';

export type DoseStatus = 'taken' | 'skipped' | 'snoozed';

export type ResolvedDoseStatus = 'taken' | 'skipped' | 'snoozed' | 'missed' | 'due' | 'upcoming';

export type TabId = 'today' | 'meds' | 'calendar' | 'inventory' | 'settings';

export interface Medicine {
  id: string;
  name: string;
  strength: string; // e.g., "500 mg"
  dosageAmount: number; // numeric units deducted per dose (e.g., 1, 2, 5)
  dosageLabel: string; // e.g., "1 tablet", "5 mL"
  form: MedicineForm;
  frequency: FrequencyType;
  intervalHours?: number; // used when frequency === 'every_n_hours'
  daysOfWeek?: number[]; // 0=Sun..6=Sat, used when frequency === 'specific_days'
  times: string[]; // "HH:mm" 24-hour local times
  startDate: string; // "YYYY-MM-DD"
  endDate?: string; // "YYYY-MM-DD" optional
  instructions?: string;
  color: string; // accent tag hex chosen from curated turquoise/blue/teal/slate palette
  active: boolean;
  discontinuedAt?: string; // ISO string
  // Inventory
  stockQuantity: number;
  stockUnit: string; // e.g., "tablets", "capsules", "mL", "doses", "puffs"
  lowStockThreshold: number;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DoseLog {
  id: string; // `${medicineId}::${dateKey}::${scheduledTime}` or PRN id
  medicineId: string;
  dateKey: string; // "YYYY-MM-DD"
  scheduledTime: string; // "HH:mm"
  status: DoseStatus;
  actualTime?: string; // "YYYY-MM-DDTHH:mm" local ISO-like timestamp when taken
  snoozedUntil?: string; // ISO timestamp when snooze expires
  snoozeMinutes?: number;
  note?: string;
  stockDeducted?: number; // units subtracted from medicine stock
  isPrn?: boolean;
  updatedAt: string;
}

export interface StockAdjustment {
  id: string;
  medicineId: string;
  delta: number; // positive = refill/add, negative = deduct/waste/dose
  newQuantity: number;
  reason: 'refill' | 'manual_set' | 'dose_taken' | 'dose_undo' | 'expired' | 'correction';
  note?: string;
  timestamp: string; // ISO string
}

export interface AppSettings {
  id: 'app';
  missedGraceMinutes: number; // minutes after scheduled time before marked missed
  notificationsEnabled: boolean;
  reminderLeadMinutes: number; // notify X minutes before dose
  defaultSnoozeMinutes: number;
  privacyAcknowledged: boolean;
  sampleDataLoaded: boolean;
  autoDeductStock: boolean;
  use24HourTime: boolean;
}

export interface ScheduledDose {
  id: string; // matches DoseLog.id
  medicine: Medicine;
  dateKey: string;
  scheduledTime: string; // "HH:mm"
  scheduledTimestamp: number; // ms epoch in local timezone
  status: ResolvedDoseStatus;
  log?: DoseLog;
  isPrn?: boolean;
}

export interface BackupPayload {
  app: 'MEDTRACK';
  schemaVersion: number;
  exportedAt: string;
  data: {
    medicines: Medicine[];
    doseLogs: DoseLog[];
    stockAdjustments: StockAdjustment[];
    settings: AppSettings;
  };
}

export interface AdherenceSummary {
  totalScheduled: number;
  elapsedScheduled: number;
  taken: number;
  missed: number;
  skipped: number;
  snoozed: number;
  upcoming: number;
  due: number;
  prnTaken: number;
  adherencePercent: number | null; // null if 0 elapsed countable doses
}

export const MEDICINE_FORMS: { value: MedicineForm; label: string; defaultUnit: string }[] = [
  { value: 'tablet', label: 'Tablet', defaultUnit: 'tablets' },
  { value: 'capsule', label: 'Capsule', defaultUnit: 'capsules' },
  { value: 'syrup', label: 'Syrup / Liquid', defaultUnit: 'mL' },
  { value: 'injection', label: 'Injection', defaultUnit: 'doses' },
  { value: 'drops', label: 'Drops', defaultUnit: 'drops' },
  { value: 'inhaler', label: 'Inhaler', defaultUnit: 'puffs' },
  { value: 'cream', label: 'Cream / Ointment', defaultUnit: 'applications' },
  { value: 'patch', label: 'Patch', defaultUnit: 'patches' },
  { value: 'powder', label: 'Powder / Sachet', defaultUnit: 'sachets' },
  { value: 'other', label: 'Other', defaultUnit: 'units' },
];

export const FREQUENCY_OPTIONS: { value: FrequencyType; label: string; defaultTimes: string[] }[] = [
  { value: 'once_daily', label: 'Once daily', defaultTimes: ['08:00'] },
  { value: 'twice_daily', label: 'Twice daily', defaultTimes: ['08:00', '20:00'] },
  { value: 'three_daily', label: 'Three times daily', defaultTimes: ['08:00', '14:00', '20:00'] },
  { value: 'four_daily', label: 'Four times daily', defaultTimes: ['07:00', '12:00', '17:00', '22:00'] },
  { value: 'every_n_hours', label: 'Every N hours', defaultTimes: ['08:00'] },
  { value: 'specific_days', label: 'Specific days of week', defaultTimes: ['08:00'] },
  { value: 'as_needed', label: 'As needed (PRN)', defaultTimes: [] },
];

export const MEDICINE_COLORS = [
  '#2dd4bf', // turquoise
  '#38bdf8', // electric sky
  '#3b82f6', // electric blue
  '#14b8a6', // teal
  '#06b6d4', // cyan
  '#60a5fa', // soft blue
  '#34d399', // mint emerald
  '#94a3b8', // cool slate
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  missedGraceMinutes: 60,
  notificationsEnabled: false,
  reminderLeadMinutes: 0,
  defaultSnoozeMinutes: 15,
  privacyAcknowledged: false,
  sampleDataLoaded: false,
  autoDeductStock: true,
  use24HourTime: false,
};
