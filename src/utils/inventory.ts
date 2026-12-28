import type { Medicine } from '../types';
import { getAverageDailyDoses } from './schedule';

export type StockLevel = 'out' | 'critical' | 'low' | 'ok' | 'prn';

export interface InventoryInfo {
  quantity: number;
  unit: string;
  dailyUsage: number;
  daysRemaining: number | null; // null for PRN or inactive
  level: StockLevel;
  needsRefill: boolean;
}

export function getInventoryInfo(medicine: Medicine): InventoryInfo {
  const quantity = Math.max(0, Number(medicine.stockQuantity) || 0);
  const threshold = Math.max(0, Number(medicine.lowStockThreshold) || 0);
  const unitPerDose = Math.max(0, Number(medicine.dosageAmount) || 1);
  const dailyDoses = getAverageDailyDoses(medicine);
  const dailyUsage = dailyDoses * unitPerDose;

  let daysRemaining: number | null = null;
  if (dailyUsage > 0) {
    daysRemaining = Math.floor(quantity / dailyUsage);
  }

  let level: StockLevel = 'ok';
  if (quantity <= 0) {
    level = 'out';
  } else if (medicine.frequency === 'as_needed') {
    level = quantity <= threshold ? 'low' : 'prn';
  } else if (daysRemaining !== null && daysRemaining <= 2) {
    level = 'critical';
  } else if (quantity <= threshold || (daysRemaining !== null && daysRemaining <= 5)) {
    level = 'low';
  }

  return {
    quantity,
    unit: medicine.stockUnit || 'units',
    dailyUsage,
    daysRemaining,
    level,
    needsRefill: medicine.active && (level === 'out' || level === 'critical' || level === 'low'),
  };
}

export function formatQuantity(qty: number, unit: string): string {
  const rounded = Number.isInteger(qty) ? String(qty) : qty.toFixed(1).replace(/\.0$/, '');
  return `${rounded} ${unit}`;
}
