/**
 * Time-zone helpers built on the browser's Intl database.
 * No external date library, no network calls, and DST-aware.
 */

export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * MINUTE_MS;
export const DAY_MINUTES = 1_440;
export const MIN_DATE = '2000-01-01';
export const MAX_DATE = '2100-12-31';

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface ZonedParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
}

export interface ZonedDayInfo {
  /** UTC instant of local midnight at the start of the day. */
  startMs: number;
  /** UTC instant of local midnight at the start of the following day. */
  endMs: number;
  /** Length of this local day in minutes (usually 1440; 1380 or 1500 on DST days). */
  durationMinutes: number;
  /** Number of half-hour slots in this local day. */
  slots: number;
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
const timeFormatters = new Map<string, Intl.DateTimeFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const dayInfoCache = new Map<string, ZonedDayInfo>();
const offsetCache = new Map<string, number>();

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function getTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = timeFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    timeFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    dateFormatters.set(timeZone, formatter);
  }
  return formatter;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Legacy IANA links that some engines still report (for example, Chrome on
 * Windows reports "Asia/Calcutta" for Indian clocks). Mapping them to the
 * modern identifier keeps city lookup, de-duplication and search consistent.
 */
const TIME_ZONE_ALIASES: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Godthab': 'America/Nuuk',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Europe/Kiev': 'Europe/Kyiv',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
};
const canonicalZoneCache = new Map<string, string>();

/** Resolves legacy IANA aliases to their modern identifier when supported. */
export function canonicalTimeZone(timeZone: string): string {
  const cached = canonicalZoneCache.get(timeZone);
  if (cached !== undefined) return cached;
  const alias = TIME_ZONE_ALIASES[timeZone];
  const resolved = alias && isValidTimeZone(alias) ? alias : timeZone;
  canonicalZoneCache.set(timeZone, resolved);
  return resolved;
}

export function getZonedParts(date: Date | number, timeZone: string): ZonedParts {
  const d = typeof date === 'number' ? new Date(date) : date;
  const parts = getPartsFormatter(timeZone).formatToParts(d);
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }
  return { year, month, day, hour, minute, second };
}

export function compareDateParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function parseDateStr(dateStr: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function dateStrFromParts(parts: DateParts): string {
  return `${String(parts.year).padStart(4, '0')}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function isValidDateStr(dateStr: string): boolean {
  if (!parseDateStr(dateStr)) return false;
  return dateStr >= MIN_DATE && dateStr <= MAX_DATE;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const parts = parseDateStr(dateStr);
  if (!parts) throw new RangeError(`Invalid date string: ${dateStr}`);
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return dateStrFromParts({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

/** Calendar date (YYYY-MM-DD) at a given instant in a time zone. */
export function getZonedDateStr(date: Date | number, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  return dateStrFromParts(parts);
}

/**
 * Finds the first UTC instant whose local calendar date is on or after `dateStr`.
 *
 * A local day can start at :15 or :45 in zones such as Asia/Kathmandu, so we
 * scan in 15-minute steps across the full possible offset range (-12h…+14h).
 * Scanning (rather than a single guessed offset) also makes DST boundaries and
 * skipped calendar days (for example Samoa, 2011-12-30) behave correctly.
 */
export function getZonedDayStartMs(dateStr: string, timeZone: string): number {
  const cacheKey = `${timeZone}|${dateStr}`;
  const cached = dayInfoCache.get(cacheKey)?.startMs;
  if (cached !== undefined) return cached;

  const target = parseDateStr(dateStr);
  if (!target) throw new RangeError(`Invalid date string: ${dateStr}`);

  const utcMidnight = Date.UTC(target.year, target.month - 1, target.day);
  const scanStart = utcMidnight - 16 * HOUR_MS;
  const scanEnd = utcMidnight + 14 * HOUR_MS;

  for (let instant = scanStart; instant <= scanEnd; instant += 15 * MINUTE_MS) {
    if (compareDateParts(getZonedParts(instant, timeZone), target) >= 0) {
      return instant;
    }
  }

  throw new RangeError(`Could not resolve the start of ${dateStr} in ${timeZone}`);
}

/**
 * Describes the local calendar day in `timeZone`: when it starts, how long it
 * lasts (23/24/25 hours around DST), and how many half-hour slots it contains.
 * A skipped calendar date (e.g. Samoa 2011-12-30) returns zero slots.
 */
export function getZonedDayInfo(dateStr: string, timeZone: string): ZonedDayInfo {
  const cacheKey = `${timeZone}|${dateStr}`;
  const cached = dayInfoCache.get(cacheKey);
  if (cached) return cached;

  const startMs = getZonedDayStartMs(dateStr, timeZone);
  const nextDateStr = addDaysToDateStr(dateStr, 1);
  const endMs = getZonedDayStartMs(nextDateStr, timeZone);
  const durationMs = Math.max(0, endMs - startMs);
  const info: ZonedDayInfo = {
    startMs,
    endMs,
    durationMinutes: Math.round(durationMs / MINUTE_MS),
    slots: Math.round(durationMs / SLOT_MS),
  };
  dayInfoCache.set(cacheKey, info);
  return info;
}

/** Minutes that local clocks are ahead of UTC at a given instant. */
export function getTimeZoneOffsetMinutes(ms: number, timeZone: string): number {
  const cacheKey = `${timeZone}|${ms}`;
  const cached = offsetCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const parts = getZonedParts(ms, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncated = Math.floor(ms / 1000) * 1000;
  const offset = Math.round((asUtc - truncated) / MINUTE_MS);
  offsetCache.set(cacheKey, offset);
  return offset;
}

export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absolute = Math.abs(offsetMinutes);
  return `UTC${sign}${pad2(Math.floor(absolute / 60))}:${pad2(absolute % 60)}`;
}

/** 24-hour local time, e.g. "09:30". */
export function formatTime(ms: number, timeZone: string): string {
  const parts = getTimeFormatter(timeZone).formatToParts(new Date(ms));
  let hour = '00';
  let minute = '00';
  for (const part of parts) {
    if (part.type === 'hour') hour = part.value.padStart(2, '0');
    else if (part.type === 'minute') minute = part.value.padStart(2, '0');
  }
  if (hour === '24') hour = '00';
  return `${hour}:${minute}`;
}

/** Formats a minute-of-day value (0…1440). 1440 becomes "24:00". */
export function formatMinuteOfDay(totalMinutes: number): string {
  const minutes = Math.round(totalMinutes);
  if (minutes === DAY_MINUTES) return '24:00';
  const wrapped = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}

/** Minute of the local day (0…1439) at an instant. */
export function getLocalMinuteOfDay(ms: number, timeZone: string): number {
  const parts = getZonedParts(ms, timeZone);
  return parts.hour * 60 + parts.minute;
}

/** Short local calendar date, e.g. "Tue, 14 May". */
export function formatZonedDate(ms: number, timeZone: string): string {
  const parts = getDateFormatter(timeZone).formatToParts(new Date(ms));
  let weekday = '';
  let day = '';
  let month = '';
  for (const part of parts) {
    if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'day') day = part.value;
    else if (part.type === 'month') month = part.value;
  }
  return `${weekday}, ${day} ${month}`;
}

/** Whole-day difference between two local calendar dates. */
export function getCalendarDayDiff(date: DateParts, reference: DateParts): number {
  const a = Date.UTC(date.year, date.month - 1, date.day);
  const b = Date.UTC(reference.year, reference.month - 1, reference.day);
  return Math.round((a - b) / (24 * HOUR_MS));
}

/** Full, locale-stable headline for a calendar date, e.g. "Sunday, 27 December 2026". */
export function formatDateHeadline(dateStr: string): string {
  const parts = parseDateStr(dateStr);
  if (!parts) return dateStr;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(date);
  const lookup: Record<string, string> = {};
  for (const part of formatted) lookup[part.type] = part.value;
  return `${lookup.weekday}, ${lookup.day} ${lookup.month} ${lookup.year}`;
}

/** Short date + weekday without a year, e.g. "Tue, 14 May". */
export function formatDateShort(dateStr: string): string {
  const parts = parseDateStr(dateStr);
  if (!parts) return dateStr;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
  return formatZonedDate(date.getTime(), 'UTC');
}

export function formatDayOffset(offset: number): string {
  if (offset === 0) return '';
  const abs = Math.abs(offset);
  return offset > 0 ? `+${abs} day${abs === 1 ? '' : 's'}` : `-${abs} day${abs === 1 ? '' : 's'}`;
}
