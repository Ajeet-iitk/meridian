import { describe, expect, it } from 'vitest';
import { getCityById, type City } from './cities';
import { buildInviteText, formatDurationShort, formatWorkHours, statusLabel, statusShortLabel } from './invite';
import {
  buildCityAvailability,
  findBestWindows,
  getMeetingDetails,
} from './planner';
import { getZonedDayInfo } from './time';

function city(id: string): City {
  const found = getCityById(id);
  if (!found) throw new Error(`Missing city ${id}`);
  return found;
}

describe('invite text', () => {
  it('lists every city in local time with date and availability notes', () => {
    const cities = ['bengaluru', 'london', 'new-york', 'dubai'].map(city);
    const anchorDay = getZonedDayInfo('2027-01-05', cities[0].timeZone);
    const boards = cities.map((item) =>
      buildCityAvailability(item.timeZone, anchorDay, 540, 1020),
    );
    const [best] = findBestWindows(
      boards,
      cities.map((item) => item.timeZone),
      anchorDay,
      60,
      540,
      1020,
    );
    const details = getMeetingDetails(cities, boards, cities[0].timeZone, anchorDay, best.startSlot, 60);
    const text = buildInviteText(details, 'https://ajeet-iitk.github.io/meridian/');

    expect(text).toBe(
      [
        'Meridian · Meeting time',
        'Tue, 5 Jan · 16:00–17:00 Bengaluru time (anchor)',
        '',
        '• Bengaluru — 16:00–17:00, Tue, 5 Jan · in work hours',
        '• London — 10:30–11:30, Tue, 5 Jan · in work hours',
        '• New York — 05:30–06:30, Tue, 5 Jan · outside work hours',
        '• Dubai — 14:30–15:30, Tue, 5 Jan · in work hours',
        '',
        'Open in Meridian: https://ajeet-iitk.github.io/meridian/',
      ].join('\n'),
    );
  });

  it('includes day-offset and partial-availability notes when relevant', () => {
    const anchor = city('honolulu');
    const auckland = city('auckland');
    const cities = [anchor, auckland];
    const day = getZonedDayInfo('2027-01-05', anchor.timeZone);
    const boards = cities.map((item) => buildCityAvailability(item.timeZone, day, 540, 1020));
    const details = getMeetingDetails(cities, boards, anchor.timeZone, day, 24, 60);
    const text = buildInviteText(details, 'https://example.test/');
    expect(text).toContain('• Auckland — 11:00–12:00, Wed, 6 Jan (+1 day) · ');
    expect(text).toContain('Open in Meridian: https://example.test/');
  });

  it('returns an empty string when there are no cities', () => {
    expect(
      buildInviteText(
        {
          startSlot: 0,
          endSlot: 0,
          startMs: 0,
          endMs: 0,
          cities: [],
          fullCount: 0,
          partialCount: 0,
          offCount: 0,
          coverage: 0,
        },
        'https://example.test/',
      ),
    ).toBe('');
  });
});

describe('formatting helpers', () => {
  it('formats durations', () => {
    expect(formatDurationShort(30)).toBe('30m');
    expect(formatDurationShort(45)).toBe('45m');
    expect(formatDurationShort(60)).toBe('1h');
    expect(formatDurationShort(90)).toBe('1h 30m');
    expect(formatDurationShort(120)).toBe('2h');
  });

  it('formats work hours and status labels', () => {
    expect(formatWorkHours(540, 1020)).toBe('09:00–17:00');
    expect(formatWorkHours(0, 1440)).toBe('00:00–24:00');
    expect(statusLabel('work')).toBe('in work hours');
    expect(statusLabel('partial')).toBe('partly in work hours');
    expect(statusLabel('off')).toBe('outside work hours');
    expect(statusShortLabel('work')).toBe('Work hours');
    expect(statusShortLabel('partial')).toBe('Partly free');
    expect(statusShortLabel('off')).toBe('Off hours');
  });
});
