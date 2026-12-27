import { describe, expect, it } from 'vitest';
import {
  addDaysToDateStr,
  canonicalTimeZone,
  formatDateHeadline,
  formatMinuteOfDay,
  formatTime,
  formatUtcOffset,
  formatZonedDate,
  getCalendarDayDiff,
  getLocalMinuteOfDay,
  getTimeZoneOffsetMinutes,
  getZonedDateStr,
  getZonedDayInfo,
  getZonedParts,
  isValidDateStr,
  isValidTimeZone,
  parseDateStr,
} from './time';

const HOUR = 3_600_000;

describe('date string helpers', () => {
  it('parses valid dates and rejects impossible ones', () => {
    expect(parseDateStr('2026-12-27')).toEqual({ year: 2026, month: 12, day: 27 });
    expect(parseDateStr('2026-02-29')).toBeNull();
    expect(parseDateStr('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseDateStr('2026-13-01')).toBeNull();
    expect(parseDateStr('2026-1-1')).toBeNull();
    expect(parseDateStr('not-a-date')).toBeNull();
  });

  it('checks supported date bounds', () => {
    expect(isValidDateStr('2000-01-01')).toBe(true);
    expect(isValidDateStr('2100-12-31')).toBe(true);
    expect(isValidDateStr('1999-12-31')).toBe(false);
    expect(isValidDateStr('2101-01-01')).toBe(false);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDaysToDateStr('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateStr('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToDateStr('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysToDateStr('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDaysToDateStr('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysToDateStr('2026-03-01', 365)).toBe('2027-03-01');
  });
});

describe('zoned day resolution', () => {
  it('resolves an ordinary day in Asia/Kolkata', () => {
    const day = getZonedDayInfo('2026-05-14', 'Asia/Kolkata');
    expect(new Date(day.startMs).toISOString()).toBe('2026-05-13T18:30:00.000Z');
    expect(day.durationMinutes).toBe(1440);
    expect(day.slots).toBe(48);
  });

  it('handles half-hour and quarter-hour offsets', () => {
    const kathmandu = getZonedDayInfo('2026-05-14', 'Asia/Kathmandu');
    expect(new Date(kathmandu.startMs).toISOString()).toBe('2026-05-13T18:15:00.000Z');
    expect(kathmandu.slots).toBe(48);

    const chatham = getZonedDayInfo('2026-05-14', 'Pacific/Chatham');
    expect(new Date(chatham.startMs).toISOString()).toBe('2026-05-13T11:15:00.000Z');
    expect(chatham.slots).toBe(48);
  });

  it('detects a 23-hour spring-forward day', () => {
    const newYork = getZonedDayInfo('2026-03-08', 'America/New_York');
    expect(new Date(newYork.startMs).toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(new Date(newYork.endMs).toISOString()).toBe('2026-03-09T04:00:00.000Z');
    expect(newYork.durationMinutes).toBe(1380);
    expect(newYork.slots).toBe(46);

    const london = getZonedDayInfo('2026-03-29', 'Europe/London');
    expect(new Date(london.startMs).toISOString()).toBe('2026-03-29T00:00:00.000Z');
    expect(london.durationMinutes).toBe(1380);
    expect(london.slots).toBe(46);
  });

  it('detects a 25-hour fall-back day', () => {
    const newYork = getZonedDayInfo('2026-11-01', 'America/New_York');
    expect(new Date(newYork.startMs).toISOString()).toBe('2026-11-01T04:00:00.000Z');
    expect(new Date(newYork.endMs).toISOString()).toBe('2026-11-02T05:00:00.000Z');
    expect(newYork.durationMinutes).toBe(1500);
    expect(newYork.slots).toBe(50);
  });

  it('handles a 30-minute DST shift on Lord Howe Island', () => {
    const lordHowe = getZonedDayInfo('2026-04-05', 'Australia/Lord_Howe');
    expect(lordHowe.durationMinutes).toBe(1470);
    expect(lordHowe.slots).toBe(49);
  });

  it('returns zero slots for a calendar date skipped by Samoa', () => {
    const skipped = getZonedDayInfo('2011-12-30', 'Pacific/Apia');
    expect(skipped.slots).toBe(0);
    expect(skipped.startMs).toBe(skipped.endMs);

    const before = getZonedDayInfo('2011-12-29', 'Pacific/Apia');
    expect(before.slots).toBe(48);
  });

  it('handles the extreme offset range at both ends of the clock', () => {
    const kiritimati = getZonedDayInfo('2026-05-14', 'Pacific/Kiritimati'); // UTC+14
    expect(new Date(kiritimati.startMs).toISOString()).toBe('2026-05-13T10:00:00.000Z');
    const midway = getZonedDayInfo('2026-05-14', 'Pacific/Midway'); // UTC-11
    expect(new Date(midway.startMs).toISOString()).toBe('2026-05-14T11:00:00.000Z');
  });
});

describe('formatting', () => {
  it('formats local times and offsets', () => {
    const instant = Date.parse('2026-05-14T08:30:00Z');
    expect(formatTime(instant, 'Asia/Kolkata')).toBe('14:00');
    expect(formatTime(instant, 'America/New_York')).toBe('04:30');
    expect(formatTime(instant, 'Asia/Kathmandu')).toBe('14:15');
    expect(getTimeZoneOffsetMinutes(instant, 'Asia/Kolkata')).toBe(330);
    expect(getTimeZoneOffsetMinutes(instant, 'America/New_York')).toBe(-240);
    expect(getTimeZoneOffsetMinutes(instant, 'Asia/Kathmandu')).toBe(345);
    expect(formatUtcOffset(330)).toBe('UTC+05:30');
    expect(formatUtcOffset(-240)).toBe('UTC-04:00');
    expect(formatUtcOffset(0)).toBe('UTC+00:00');
  });

  it('derives local calendar dates across the date line', () => {
    const instant = Date.parse('2026-05-14T20:00:00Z');
    expect(getZonedDateStr(instant, 'Asia/Kolkata')).toBe('2026-05-15');
    expect(getZonedDateStr(instant, 'Pacific/Honolulu')).toBe('2026-05-14');
    expect(getZonedDateStr(instant, 'Pacific/Auckland')).toBe('2026-05-15');
    expect(getZonedParts(instant, 'Asia/Tokyo').day).toBe(15);
  });

  it('formats minute-of-day values, including 24:00', () => {
    expect(formatMinuteOfDay(0)).toBe('00:00');
    expect(formatMinuteOfDay(9 * 60 + 30)).toBe('09:30');
    expect(formatMinuteOfDay(1440)).toBe('24:00');
    expect(formatMinuteOfDay(1410)).toBe('23:30');
  });

  it('formats a zoned date and computes calendar day differences', () => {
    const instant = Date.parse('2026-05-14T23:30:00Z');
    expect(formatZonedDate(instant, 'Asia/Kolkata')).toBe('Fri, 15 May');
    expect(formatZonedDate(instant, 'America/New_York')).toBe('Thu, 14 May');
    expect(
      getCalendarDayDiff({ year: 2026, month: 5, day: 15 }, { year: 2026, month: 5, day: 14 }),
    ).toBe(1);
    expect(
      getCalendarDayDiff({ year: 2026, month: 1, day: 1 }, { year: 2025, month: 12, day: 31 }),
    ).toBe(1);
    expect(
      getCalendarDayDiff({ year: 2026, month: 3, day: 1 }, { year: 2026, month: 2, day: 28 }),
    ).toBe(1);
    expect(
      getCalendarDayDiff({ year: 2026, month: 5, day: 14 }, { year: 2026, month: 5, day: 14 }),
    ).toBe(0);
  });

  it('produces stable headlines and validates time zones', () => {
    expect(formatDateHeadline('2026-12-27')).toBe('Sunday, 27 December 2026');
    expect(formatDateHeadline('2026-05-14')).toBe('Thursday, 14 May 2026');
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('handles local minute-of-day', () => {
    const instant = Date.parse('2026-05-14T08:30:00Z');
    expect(getLocalMinuteOfDay(instant, 'Asia/Kolkata')).toBe(14 * 60);
    expect(getLocalMinuteOfDay(instant, 'America/New_York')).toBe(4 * 60 + 30);
    expect(new Date(instant + 90 * 60 * 1000).getTime() - instant).toBe(1.5 * HOUR);
  });

  it('resolves legacy IANA aliases to modern identifiers', () => {
    // Older ICU builds report Calcutta/Godthab/Kiev; newer ones use the names below.
    expect(canonicalTimeZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(canonicalTimeZone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(canonicalTimeZone('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(canonicalTimeZone('Asia/Saigon')).toBe('Asia/Ho_Chi_Minh');
    expect(canonicalTimeZone('Asia/Katmandu')).toBe('Asia/Kathmandu');
    expect(canonicalTimeZone('America/Godthab')).toBe('America/Nuuk');
    expect(canonicalTimeZone('America/Buenos_Aires')).toBe('America/Argentina/Buenos_Aires');
    expect(canonicalTimeZone('Mars/Olympus_Mons')).toBe('Mars/Olympus_Mons');
  });
});
