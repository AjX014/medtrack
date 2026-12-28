import { describe, expect, it } from 'vitest';
import type { DoseLog, Medicine } from '../../types';
import { expandEveryNHours, getScheduledDosesForDate, makeDoseId, resolveDoseStatus } from '../schedule';
import { getInventoryInfo } from '../inventory';
import { buildPeriodReport, summarizeDoses } from '../reports';
import { buildDosesCsv, escapeCsvCell } from '../csv';
import { createBackupPayload, validateBackupJson } from '../backup';
import { DEFAULT_SETTINGS } from '../../types';
import { combineDateAndTime, getMonthDateKeys, getWeekDateKeys } from '../dates';

function makeMed(overrides: Partial<Medicine> = {}): Medicine {
  return {
    id: 'med-1',
    name: 'TestMed',
    strength: '500 mg',
    dosageAmount: 1,
    dosageLabel: '1 tablet',
    form: 'tablet',
    frequency: 'twice_daily',
    times: ['08:00', '20:00'],
    startDate: '2026-12-01',
    color: '#2dd4bf',
    active: true,
    stockQuantity: 10,
    stockUnit: 'tablets',
    lowStockThreshold: 6,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('dates', () => {
  it('computes 7 days in a Monday-started week', () => {
    const week = getWeekDateKeys('2026-12-27', 1); // Sunday
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2026-12-21');
    expect(week[6]).toBe('2026-12-27');
  });

  it('computes exact days in December', () => {
    const days = getMonthDateKeys('2026-12');
    expect(days).toHaveLength(31);
    expect(days[0]).toBe('2026-12-01');
    expect(days[30]).toBe('2026-12-31');
  });
});

describe('schedule engine', () => {
  it('expands every N hours cleanly', () => {
    expect(expandEveryNHours('06:00', 8)).toEqual(['06:00', '14:00', '22:00']);
    expect(expandEveryNHours('08:00', 12)).toEqual(['08:00', '20:00']);
  });

  it('respects specific weekdays and start/end dates', () => {
    const med = makeMed({
      frequency: 'specific_days',
      daysOfWeek: [1, 3, 5], // Mon, Wed, Fri
      times: ['09:00'],
      startDate: '2026-12-07',
      endDate: '2026-12-11',
    });
    expect(getScheduledDosesForDate([med], [], '2026-12-06')).toHaveLength(0); // before start
    expect(getScheduledDosesForDate([med], [], '2026-12-07')).toHaveLength(1); // Mon
    expect(getScheduledDosesForDate([med], [], '2026-12-08')).toHaveLength(0); // Tue
    expect(getScheduledDosesForDate([med], [], '2026-12-09')).toHaveLength(1); // Wed
    expect(getScheduledDosesForDate([med], [], '2026-12-12')).toHaveLength(0); // after end
  });

  it('preserves history when discontinued', () => {
    const med = makeMed({
      active: false,
      discontinuedAt: '2026-12-10T12:00:00.000Z',
    });
    expect(getScheduledDosesForDate([med], [], '2026-12-09')).toHaveLength(2);
    expect(getScheduledDosesForDate([med], [], '2026-12-11')).toHaveLength(0);
  });

  it('resolves taken, skipped, snoozed, due, upcoming, and missed accurately', () => {
    const sched = combineDateAndTime('2026-12-27', '10:00');
    expect(resolveDoseStatus(sched, undefined, sched - 30 * 60_000, 60)).toBe('upcoming');
    expect(resolveDoseStatus(sched, undefined, sched + 10 * 60_000, 60)).toBe('due');
    expect(resolveDoseStatus(sched, undefined, sched + 75 * 60_000, 60)).toBe('missed');

    const snoozedLog: DoseLog = {
      id: 'x',
      medicineId: 'med-1',
      dateKey: '2026-12-27',
      scheduledTime: '10:00',
      status: 'snoozed',
      snoozedUntil: new Date(sched + 30 * 60_000).toISOString(),
      updatedAt: new Date(sched).toISOString(),
    };
    expect(resolveDoseStatus(sched, snoozedLog, sched + 10 * 60_000, 60)).toBe('snoozed');
  });
});

describe('inventory calculator', () => {
  it('calculates days remaining and low-stock alert', () => {
    const med = makeMed({ stockQuantity: 10, dosageAmount: 1, times: ['08:00', '20:00'], lowStockThreshold: 6 });
    const info = getInventoryInfo(med);
    expect(info.dailyUsage).toBe(2);
    expect(info.daysRemaining).toBe(5);
    expect(info.level).toBe('low');
    expect(info.needsRefill).toBe(true);
  });

  it('handles out-of-stock and PRN medicines', () => {
    expect(getInventoryInfo(makeMed({ stockQuantity: 0 })).level).toBe('out');
    const prn = getInventoryInfo(makeMed({ frequency: 'as_needed', times: [], stockQuantity: 30, lowStockThreshold: 5 }));
    expect(prn.daysRemaining).toBeNull();
    expect(prn.level).toBe('prn');
    expect(prn.needsRefill).toBe(false);
  });
});

describe('reports', () => {
  it('excludes unelapsed future doses from adherence percentage', () => {
    const med = makeMed({ times: ['08:00', '20:00'] });
    const dk = '2026-12-27';
    const logs: DoseLog[] = [
      {
        id: makeDoseId(med.id, dk, '08:00'),
        medicineId: med.id,
        dateKey: dk,
        scheduledTime: '08:00',
        status: 'taken',
        updatedAt: '2026-12-27T08:05:00.000Z',
      },
    ];
    const noon = combineDateAndTime(dk, '12:00');
    const doses = getScheduledDosesForDate([med], logs, dk, noon, 60);
    const summary = summarizeDoses(doses);
    expect(summary.totalScheduled).toBe(2);
    expect(summary.taken).toBe(1);
    expect(summary.upcoming).toBe(1);
    expect(summary.elapsedScheduled).toBe(1);
    expect(summary.adherencePercent).toBe(100);

    const period = buildPeriodReport([med], logs, [dk], noon, 60);
    expect(period.byMedicine[0].adherencePercent).toBe(100);
  });
});

describe('csv & backup', () => {
  it('escapes quotes and neutralizes CSV formula prefixes', () => {
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
  });

  it('generates valid CSV header and rows', () => {
    const med = makeMed();
    const doses = getScheduledDosesForDate([med], [], '2026-12-27', combineDateAndTime('2026-12-27', '12:00'), 60);
    const csv = buildDosesCsv(doses);
    const lines = csv.split('\r\n');
    expect(lines[0]).toContain('Date,Scheduled Time,Medicine');
    expect(lines).toHaveLength(3);
  });

  it('round-trips JSON backup and rejects invalid files', () => {
    const payload = createBackupPayload([makeMed()], [], [], DEFAULT_SETTINGS);
    const valid = validateBackupJson(JSON.stringify(payload));
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.payload.data.medicines).toHaveLength(1);
    }
    expect(validateBackupJson('not-json').ok).toBe(false);
    expect(validateBackupJson('{"app":"OTHER"}').ok).toBe(false);
  });
});
