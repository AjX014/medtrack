/**
 * Local-timezone date utilities designed to prevent UTC off-by-one drift.
 */

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function toMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getMonthDateKeys(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const keys: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    keys.push(`${y}-${pad2(m)}-${pad2(d)}`);
  }
  return keys;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function getWeekStart(dateKey: string, weekStartsOn: 0 | 1 = 1): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return toDateKey(d);
}

export function getWeekDateKeys(dateKey: string, weekStartsOn: 0 | 1 = 1): string[] {
  const start = getWeekStart(dateKey, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function toTimeHHMM(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function toLocalDateTimeInput(date: Date): string {
  return `${toDateKey(date)}T${toTimeHHMM(date)}`;
}

export function combineDateAndTime(dateKey: string, timeHHMM: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function formatTime(timeHHMM: string, use24Hour = false): string {
  const [hhRaw, mmRaw] = timeHHMM.split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? hhRaw : 0;
  const mm = Number.isFinite(mmRaw) ? mmRaw : 0;
  if (use24Hour) {
    return `${pad2(hh)}:${pad2(mm)}`;
  }
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${pad2(mm)} ${suffix}`;
}

export function formatActualTimestamp(isoOrLocal: string | undefined, use24Hour = false): string {
  if (!isoOrLocal) return '';
  if (isoOrLocal.includes('T')) {
    const timePart = isoOrLocal.split('T')[1]?.slice(0, 5);
    if (timePart) return formatTime(timePart, use24Hour);
  }
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) return isoOrLocal;
  return formatTime(toTimeHHMM(d), use24Hour);
}

export function formatDisplayDate(dateKey: string, options?: Intl.DateTimeFormatOptions): string {
  return parseDateKey(dateKey).toLocaleDateString(
    undefined,
    options || { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
  );
}

export function formatShortDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function getWeekdayShort(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, { weekday: 'short' });
}

export function getTodayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b);
}
