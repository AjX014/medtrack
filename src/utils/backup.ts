import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayload,
  type DoseLog,
  type Medicine,
  type StockAdjustment,
} from '../types';
import { triggerFileDownload } from './csv';
import { getTodayKey } from './dates';

export const BACKUP_SCHEMA_VERSION = 1;

export function createBackupPayload(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  stockAdjustments: StockAdjustment[],
  settings: AppSettings
): BackupPayload {
  return {
    app: 'MEDTRACK',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      medicines,
      doseLogs,
      stockAdjustments,
      settings,
    },
  };
}

export function downloadBackupJson(payload: BackupPayload): void {
  const filename = `medtrack-backup-${getTodayKey()}.json`;
  triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8');
}

export interface ParsedBackupResult {
  ok: true;
  payload: BackupPayload;
}

export interface ParsedBackupError {
  ok: false;
  error: string;
}

export function validateBackupJson(rawText: string): ParsedBackupResult | ParsedBackupError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup format is invalid.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'MEDTRACK' || typeof obj.data !== 'object' || !obj.data) {
    return { ok: false, error: 'This file is not a valid MEDTRACK backup.' };
  }

  const data = obj.data as Record<string, unknown>;
  if (!Array.isArray(data.medicines) || !Array.isArray(data.doseLogs)) {
    return { ok: false, error: 'Backup is missing required medicine or dose log records.' };
  }

  const medicines = data.medicines.filter(
    (m): m is Medicine =>
      Boolean(m && typeof m === 'object' && typeof (m as Medicine).id === 'string' && typeof (m as Medicine).name === 'string')
  );

  const doseLogs = data.doseLogs.filter(
    (l): l is DoseLog =>
      Boolean(l && typeof l === 'object' && typeof (l as DoseLog).id === 'string' && typeof (l as DoseLog).medicineId === 'string')
  );

  const stockAdjustments = Array.isArray(data.stockAdjustments)
    ? data.stockAdjustments.filter(
        (s): s is StockAdjustment =>
          Boolean(s && typeof s === 'object' && typeof (s as StockAdjustment).id === 'string')
      )
    : [];

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(data.settings && typeof data.settings === 'object' ? (data.settings as Partial<AppSettings>) : {}),
    id: 'app',
  };

  return {
    ok: true,
    payload: {
      app: 'MEDTRACK',
      schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : BACKUP_SCHEMA_VERSION,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      data: { medicines, doseLogs, stockAdjustments, settings },
    },
  };
}
