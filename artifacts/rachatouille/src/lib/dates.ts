// Local-date helpers. All "day" keys are YYYY-MM-DD in the device's local timezone.

export function toDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

export function diffDays(a: string, b: string): number {
  // a - b in whole days
  const ms = fromDateKey(a).getTime() - fromDateKey(b).getTime();
  return Math.round(ms / 86_400_000);
}

/** Days since 1970-01-01 for a local date key (stable across the whole day). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

const frLong = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const frShort = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
});

/** "vendredi 4 décembre" */
export function formatLongFr(key: string): string {
  return frLong.format(fromDateKey(key));
}

/** "ven. 4" */
export function formatShortFr(key: string): string {
  return frShort.format(fromDateKey(key));
}

/** Monday after `today` (tomorrow if today is Sunday — the check-in day). */
export function nextMonday(today: string): string {
  const dow = fromDateKey(today).getDay(); // 0 = Sunday
  return addDays(today, dow === 1 ? 7 : (8 - dow) % 7 || 7);
}
