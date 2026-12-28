import type {
  DoseLog,
  FrequencyType,
  Medicine,
  ResolvedDoseStatus,
  ScheduledDose,
} from '../types';
import { combineDateAndTime, pad2, parseDateKey, toDateKey } from './dates';

export function makeDoseId(medicineId: string, dateKey: string, scheduledTime: string): string {
  return `${medicineId}::${dateKey}::${scheduledTime}`;
}

export function expandEveryNHours(startTime: string, intervalHours: number): string[] {
  const safeInterval = Math.max(1, Math.min(24, Math.floor(intervalHours || 8)));
  const [startH, startM] = startTime.split(':').map(Number);
  const baseMinutes = (Number.isFinite(startH) ? startH : 8) * 60 + (Number.isFinite(startM) ? startM : 0);
  const step = safeInterval * 60;
  const times: string[] = [];
  let cursor = baseMinutes % 1440;
  const seen = new Set<string>();
  while (times.length < 24) {
    const h = Math.floor(cursor / 60) % 24;
    const m = cursor % 60;
    const label = `${pad2(h)}:${pad2(m)}`;
    if (seen.has(label)) break;
    seen.add(label);
    times.push(label);
    cursor = (cursor + step) % 1440;
  }
  return times.sort();
}

export function getScheduledTimesForMedicine(medicine: Medicine, dateKey: string): string[] {
  if (medicine.frequency === 'as_needed') return [];
  if (dateKey < medicine.startDate) return [];
  if (medicine.endDate && dateKey > medicine.endDate) return [];

  // Respect discontinuation timestamp so past history stays intact while future doses stop.
  if (!medicine.active && medicine.discontinuedAt) {
    const discontinuedKey = toDateKey(new Date(medicine.discontinuedAt));
    if (dateKey > discontinuedKey) return [];
  } else if (!medicine.active) {
    return [];
  }

  if (medicine.frequency === 'specific_days') {
    const dayOfWeek = parseDateKey(dateKey).getDay();
    const allowed = medicine.daysOfWeek || [];
    if (!allowed.includes(dayOfWeek)) return [];
  }

  if (medicine.frequency === 'every_n_hours') {
    const base = medicine.times[0] || '08:00';
    return expandEveryNHours(base, medicine.intervalHours || 8);
  }

  return [...new Set(medicine.times.filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
}

export function resolveDoseStatus(
  scheduledTimestamp: number,
  log: DoseLog | undefined,
  nowMs: number,
  missedGraceMinutes: number
): ResolvedDoseStatus {
  if (log?.status === 'taken') return 'taken';
  if (log?.status === 'skipped') return 'skipped';

  if (log?.status === 'snoozed') {
    const snoozedUntilMs = log.snoozedUntil ? new Date(log.snoozedUntil).getTime() : 0;
    if (snoozedUntilMs > nowMs) return 'snoozed';
    // Once snooze expires, if past grace period show due so user sees reminder, otherwise missed after extra grace
    const snoozeGraceMs = snoozedUntilMs + Math.max(30, missedGraceMinutes) * 60_000;
    return nowMs > snoozeGraceMs ? 'missed' : 'due';
  }

  const graceMs = Math.max(15, missedGraceMinutes) * 60_000;
  if (nowMs > scheduledTimestamp + graceMs) return 'missed';
  if (nowMs >= scheduledTimestamp - 15 * 60_000) return 'due';
  return 'upcoming';
}

export function getScheduledDosesForDate(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  dateKey: string,
  nowMs: number = Date.now(),
  missedGraceMinutes = 60
): ScheduledDose[] {
  const logMap = new Map<string, DoseLog>();
  for (const log of doseLogs) {
    if (log.dateKey === dateKey) {
      logMap.set(log.id, log);
    }
  }

  const medMap = new Map<string, Medicine>();
  const doses: ScheduledDose[] = [];

  for (const med of medicines) {
    medMap.set(med.id, med);
    const times = getScheduledTimesForMedicine(med, dateKey);
    for (const time of times) {
      const id = makeDoseId(med.id, dateKey, time);
      const log = logMap.get(id);
      const ts = combineDateAndTime(dateKey, time);
      // If a discontinued medicine had a dose slot on the exact discontinuation day without a log after stop, keep logged ones cleanly
      if (!med.active && med.discontinuedAt && dateKey === toDateKey(new Date(med.discontinuedAt))) {
        const stopMs = new Date(med.discontinuedAt).getTime();
        if (ts > stopMs && !log) continue;
      }
      doses.push({
        id,
        medicine: med,
        dateKey,
        scheduledTime: time,
        scheduledTimestamp: ts,
        status: resolveDoseStatus(ts, log, nowMs, missedGraceMinutes),
        log,
      });
    }
  }

  // Append PRN (as-needed) taken logs for this date so history is complete
  for (const log of doseLogs) {
    if (log.dateKey === dateKey && log.isPrn) {
      const med = medMap.get(log.medicineId);
      if (!med) continue;
      doses.push({
        id: log.id,
        medicine: med,
        dateKey,
        scheduledTime: log.scheduledTime,
        scheduledTimestamp: combineDateAndTime(dateKey, log.scheduledTime),
        status: 'taken',
        log,
        isPrn: true,
      });
    }
  }

  return doses.sort((a, b) => {
    if (a.scheduledTimestamp !== b.scheduledTimestamp) {
      return a.scheduledTimestamp - b.scheduledTimestamp;
    }
    return a.medicine.name.localeCompare(b.medicine.name);
  });
}

export function getFrequencyLabel(
  frequency: FrequencyType,
  intervalHours?: number,
  daysOfWeek?: number[]
): string {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  switch (frequency) {
    case 'once_daily':
      return 'Once daily';
    case 'twice_daily':
      return 'Twice daily';
    case 'three_daily':
      return '3× daily';
    case 'four_daily':
      return '4× daily';
    case 'every_n_hours':
      return `Every ${intervalHours || 8} hours`;
    case 'specific_days':
      if (!daysOfWeek || daysOfWeek.length === 0) return 'Specific days';
      return daysOfWeek
        .slice()
        .sort((a, b) => a - b)
        .map((d) => dayNames[d])
        .join(', ');
    case 'as_needed':
      return 'As needed (PRN)';
  }
}

export function getAverageDailyDoses(medicine: Medicine): number {
  if (!medicine.active || medicine.frequency === 'as_needed') return 0;
  if (medicine.frequency === 'every_n_hours') {
    const base = medicine.times[0] || '08:00';
    return expandEveryNHours(base, medicine.intervalHours || 8).length;
  }
  const perScheduledDay = medicine.times.length;
  if (medicine.frequency === 'specific_days') {
    const days = medicine.daysOfWeek?.length || 0;
    return (perScheduledDay * days) / 7;
  }
  return perScheduledDay;
}
