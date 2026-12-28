import type { DoseLog, Medicine, StockAdjustment } from '../types';
import { addDays, getTodayKey, pad2 } from '../utils/dates';
import { makeDoseId } from '../utils/schedule';

/**
 * Development / demonstration sample dataset ONLY.
 * Users can clear this dataset at any time in Settings or on first launch.
 */
export function buildSampleDataset(now: Date = new Date()): {
  medicines: Medicine[];
  doseLogs: DoseLog[];
  stockAdjustments: StockAdjustment[];
} {
  const today = getTodayKey(now);
  const startDate = addDays(today, -12);
  const createdAt = new Date(now.getTime() - 12 * 86_400_000).toISOString();
  const nowHour = now.getHours();

  const medicines: Medicine[] = [
    {
      id: 'sample-metformin',
      name: 'Metformin (Sample)',
      strength: '500 mg',
      dosageAmount: 1,
      dosageLabel: '1 tablet',
      form: 'tablet',
      frequency: 'twice_daily',
      times: ['08:00', '20:00'],
      startDate,
      instructions: 'Take with morning and evening meals.',
      color: '#2dd4bf',
      active: true,
      stockQuantity: 42,
      stockUnit: 'tablets',
      lowStockThreshold: 14,
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: 'sample-vitd3',
      name: 'Vitamin D3 (Sample)',
      strength: '2000 IU',
      dosageAmount: 1,
      dosageLabel: '1 capsule',
      form: 'capsule',
      frequency: 'once_daily',
      times: ['09:00'],
      startDate,
      instructions: 'Take with breakfast for better absorption.',
      color: '#38bdf8',
      active: true,
      stockQuantity: 5,
      stockUnit: 'capsules',
      lowStockThreshold: 10,
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: 'sample-amox',
      name: 'Cetirizine (Sample)',
      strength: '10 mg',
      dosageAmount: 1,
      dosageLabel: '1 tablet',
      form: 'tablet',
      frequency: 'once_daily',
      times: ['21:30'],
      startDate,
      endDate: addDays(today, 14),
      instructions: 'Take in the evening if directed.',
      color: '#3b82f6',
      active: true,
      stockQuantity: 3,
      stockUnit: 'tablets',
      lowStockThreshold: 7,
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: 'sample-salbutamol',
      name: 'Rescue Inhaler (Sample)',
      strength: '100 mcg',
      dosageAmount: 2,
      dosageLabel: '2 puffs',
      form: 'inhaler',
      frequency: 'as_needed',
      times: [],
      startDate,
      instructions: 'Only as prescribed for sudden symptoms.',
      color: '#34d399',
      active: true,
      stockQuantity: 118,
      stockUnit: 'puffs',
      lowStockThreshold: 20,
      isSample: true,
      createdAt,
      updatedAt: createdAt,
    },
  ];

  const doseLogs: DoseLog[] = [];

  // Populate past 12 days of deterministic demo history
  for (let offset = -12; offset < 0; offset++) {
    const dk = addDays(today, offset);
    for (const med of medicines) {
      if (med.frequency === 'as_needed') continue;
      for (const time of med.times) {
        const seed = Math.abs(offset * 7 + med.name.length + Number(time.slice(0, 2)));
        if (seed % 11 === 0) {
          // Leave as missed (no taken log)
          continue;
        }
        if (seed % 13 === 0) {
          doseLogs.push({
            id: makeDoseId(med.id, dk, time),
            medicineId: med.id,
            dateKey: dk,
            scheduledTime: time,
            status: 'skipped',
            note: 'Skipped in demo history',
            updatedAt: new Date().toISOString(),
          });
          continue;
        }
        const [hh, mm] = time.split(':').map(Number);
        const actualMin = Math.min(59, mm + (seed % 18));
        doseLogs.push({
          id: makeDoseId(med.id, dk, time),
          medicineId: med.id,
          dateKey: dk,
          scheduledTime: time,
          status: 'taken',
          actualTime: `${dk}T${pad2(hh)}:${pad2(actualMin)}`,
          stockDeducted: med.dosageAmount,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  // Mark early morning doses today thoughtfully so user sees Taken + Upcoming + Missed states immediately
  if (nowHour >= 9) {
    doseLogs.push({
      id: makeDoseId('sample-metformin', today, '08:00'),
      medicineId: 'sample-metformin',
      dateKey: today,
      scheduledTime: '08:00',
      status: 'taken',
      actualTime: `${today}T08:11`,
      stockDeducted: 1,
      updatedAt: now.toISOString(),
    });
  }

  const stockAdjustments: StockAdjustment[] = [
    {
      id: 'sample-adj-1',
      medicineId: 'sample-metformin',
      delta: 60,
      newQuantity: 60,
      reason: 'refill',
      note: 'Initial sample refill',
      timestamp: createdAt,
    },
    {
      id: 'sample-adj-2',
      medicineId: 'sample-vitd3',
      delta: 30,
      newQuantity: 30,
      reason: 'refill',
      note: 'Initial sample bottle',
      timestamp: createdAt,
    },
  ];

  return { medicines, doseLogs, stockAdjustments };
}
