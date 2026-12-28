import type { AdherenceSummary, DoseLog, Medicine, ScheduledDose } from '../types';
import { getMonthDateKeys } from './dates';
import { getScheduledDosesForDate } from './schedule';

export function summarizeDoses(doses: ScheduledDose[]): AdherenceSummary {
  let taken = 0;
  let missed = 0;
  let skipped = 0;
  let snoozed = 0;
  let upcoming = 0;
  let due = 0;
  let prnTaken = 0;

  for (const dose of doses) {
    if (dose.isPrn) {
      if (dose.status === 'taken') prnTaken++;
      continue;
    }
    switch (dose.status) {
      case 'taken':
        taken++;
        break;
      case 'missed':
        missed++;
        break;
      case 'skipped':
        skipped++;
        break;
      case 'snoozed':
        snoozed++;
        break;
      case 'due':
        due++;
        break;
      case 'upcoming':
        upcoming++;
        break;
    }
  }

  const totalScheduled = taken + missed + skipped + snoozed + due + upcoming;
  const elapsedScheduled = taken + missed + skipped;
  const adherencePercent =
    elapsedScheduled > 0 ? Math.round((taken / elapsedScheduled) * 100) : null;

  return {
    totalScheduled,
    elapsedScheduled,
    taken,
    missed,
    skipped,
    snoozed,
    upcoming,
    due,
    prnTaken,
    adherencePercent,
  };
}

export interface DailyReportRow {
  dateKey: string;
  taken: number;
  missed: number;
  skipped: number;
  upcoming: number;
  total: number;
  adherencePercent: number | null;
}

export interface MedicineReportRow {
  medicine: Medicine;
  taken: number;
  missed: number;
  skipped: number;
  elapsed: number;
  adherencePercent: number | null;
}

export interface PeriodReport {
  summary: AdherenceSummary;
  dailyRows: DailyReportRow[];
  byMedicine: MedicineReportRow[];
  allDoses: ScheduledDose[];
}

export function buildPeriodReport(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  dateKeys: string[],
  nowMs: number = Date.now(),
  missedGraceMinutes = 60
): PeriodReport {
  const allDoses: ScheduledDose[] = [];
  const dailyRows: DailyReportRow[] = [];
  const medCounts = new Map<string, { medicine: Medicine; taken: number; missed: number; skipped: number }>();

  for (const med of medicines) {
    medCounts.set(med.id, { medicine: med, taken: 0, missed: 0, skipped: 0 });
  }

  for (const dateKey of dateKeys) {
    const dayDoses = getScheduledDosesForDate(medicines, doseLogs, dateKey, nowMs, missedGraceMinutes);
    allDoses.push(...dayDoses);
    const s = summarizeDoses(dayDoses);
    dailyRows.push({
      dateKey,
      taken: s.taken,
      missed: s.missed,
      skipped: s.skipped,
      upcoming: s.upcoming + s.due + s.snoozed,
      total: s.totalScheduled,
      adherencePercent: s.adherencePercent,
    });

    for (const d of dayDoses) {
      if (d.isPrn) continue;
      const bucket = medCounts.get(d.medicine.id);
      if (!bucket) continue;
      if (d.status === 'taken') bucket.taken++;
      else if (d.status === 'missed') bucket.missed++;
      else if (d.status === 'skipped') bucket.skipped++;
    }
  }

  const byMedicine: MedicineReportRow[] = Array.from(medCounts.values())
    .filter((b) => b.taken + b.missed + b.skipped > 0 || b.medicine.active)
    .map((b) => {
      const elapsed = b.taken + b.missed + b.skipped;
      return {
        medicine: b.medicine,
        taken: b.taken,
        missed: b.missed,
        skipped: b.skipped,
        elapsed,
        adherencePercent: elapsed > 0 ? Math.round((b.taken / elapsed) * 100) : null,
      };
    })
    .sort((a, b) => (a.adherencePercent ?? 101) - (b.adherencePercent ?? 101));

  return {
    summary: summarizeDoses(allDoses),
    dailyRows,
    byMedicine,
    allDoses,
  };
}

export function buildMonthlyReport(
  medicines: Medicine[],
  doseLogs: DoseLog[],
  monthKey: string,
  nowMs: number = Date.now(),
  missedGraceMinutes = 60
): PeriodReport {
  return buildPeriodReport(
    medicines,
    doseLogs,
    getMonthDateKeys(monthKey),
    nowMs,
    missedGraceMinutes
  );
}
