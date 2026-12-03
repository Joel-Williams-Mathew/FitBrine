import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  formatDistanceToNowStrict,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns";

export const DATE_KEY_FORMAT = "yyyy-MM-dd";

/** Local-time calendar key. Never use toISOString() for workout dates. */
export function dateKey(date: Date): string {
  return format(date, DATE_KEY_FORMAT);
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function keyToDate(key: string): Date {
  return parseISO(key);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = parseISO(key);
  return isValid(date) && dateKey(date) === key;
}

export function isFutureDateKey(key: string): boolean {
  return key > todayKey();
}

export function formatDateKey(key: string): string {
  if (!isValidDateKey(key)) return key;
  return format(keyToDate(key), "MMM d, yyyy");
}

export function formatDateKeyShort(key: string): string {
  if (!isValidDateKey(key)) return key;
  return format(keyToDate(key), "MMM d");
}

export function formatWeekday(key: string): string {
  return format(keyToDate(key), "EEE");
}

export function formatDayNumber(key: string): string {
  return format(keyToDate(key), "d");
}

export function formatMonthShort(key: string): string {
  return format(keyToDate(key), "MMM");
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, "MMM d, yyyy · h:mm a");
}

export function formatLongDate(key: string): string {
  if (!isValidDateKey(key)) return key;
  return format(keyToDate(key), "EEEE, MMMM d, yyyy");
}

export function relativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatDistanceToNowStrict(date)} ago`;
}

export function lastNDayKeys(count: number, endKey = todayKey()): string[] {
  const end = keyToDate(endKey);
  const start = subDays(end, Math.max(1, count) - 1);
  return eachDayOfInterval({ start, end }).map(dateKey);
}

export function dateRangeKeys(startKey: string, endKey: string): string[] {
  const start = keyToDate(startKey);
  const end = keyToDate(endKey);
  if (!isValid(start) || !isValid(end) || differenceInCalendarDays(end, start) < 0) return [];
  return eachDayOfInterval({ start, end }).map(dateKey);
}

export function monthKeyOf(date: Date): string {
  return format(date, "yyyy-MM");
}

export function monthKeyFromKey(key: string): string {
  return key.slice(0, 7);
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return format(date, "MMM yyyy");
}

export function monthRange(monthKey: string): { start: string; end: string } {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year!, (month ?? 1) - 1, 1);
  return { start: dateKey(startOfMonth(date)), end: dateKey(endOfMonth(date)) };
}

export function weekStartKey(key = todayKey()): string {
  return dateKey(startOfWeek(keyToDate(key), { weekStartsOn: 1 }));
}

export function addDaysKey(key: string, days: number): string {
  return dateKey(addDays(keyToDate(key), days));
}

export function daysBetweenKeys(a: string, b: string): number {
  return differenceInCalendarDays(keyToDate(b), keyToDate(a));
}

export function todayLabel(): string {
  return format(new Date(), "EEEE · MMM d, yyyy");
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "The night is yours";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function futureDateLimit(): string {
  return todayKey();
}
