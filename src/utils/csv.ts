import type { Medicine, ScheduledDose } from '../types';
import { getInventoryInfo } from './inventory';

/**
 * RFC-4180 compliant CSV cell escaper with formula-injection protection.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildDosesCsv(doses: ScheduledDose[]): string {
  const header = [
    'Date',
    'Scheduled Time',
    'Medicine',
    'Strength',
    'Dosage',
    'Form',
    'Status',
    'Actual Time Taken',
    'Type',
    'Notes',
  ];

  const rows = doses.map((d) => [
    d.dateKey,
    d.scheduledTime,
    d.medicine.name,
    d.medicine.strength,
    d.medicine.dosageLabel,
    d.medicine.form,
    d.status,
    d.log?.actualTime || '',
    d.isPrn ? 'PRN' : 'Scheduled',
    d.log?.note || '',
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildInventoryCsv(medicines: Medicine[]): string {
  const header = [
    'Medicine',
    'Strength',
    'Form',
    'Status',
    'Remaining Quantity',
    'Unit',
    'Low-Stock Threshold',
    'Daily Usage',
    'Estimated Days Remaining',
    'Alert Level',
  ];

  const rows = medicines.map((m) => {
    const inv = getInventoryInfo(m);
    return [
      m.name,
      m.strength,
      m.form,
      m.active ? 'Active' : 'Discontinued',
      inv.quantity,
      inv.unit,
      m.lowStockThreshold,
      Number(inv.dailyUsage.toFixed(2)),
      inv.daysRemaining === null ? 'N/A' : inv.daysRemaining,
      inv.level,
    ];
  });

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
