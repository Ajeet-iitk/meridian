import { describe, expect, it } from 'vitest';
import { getCityById, type City } from './cities';
import {
  buildCityAvailability,
  clampStartSlot,
  findBestWindows,
  getCityMeetingStatus,
  getLastStartSlot,
  getMeetingDetails,
  getOccupiedSlots,
  getSlotAvailability,
  scoreWindow,
  type SlotAvailability,
} from './planner';
import { getZonedDayInfo } from './time';

const WORK_START = 9 * 60;
const WORK_END = 17 * 60;

function city(id: string): City {
  const found = getCityById(id);
  if (!found) throw new Error(`Missing test city ${id}`);
  return found;
}

/** Build availability arrays from compact "work slot" ranges. */
function syntheticBoard(workRanges: Array<[number, number]>, slots = 48): SlotAvailability[][] {
  return workRanges.map(([from, to]) =>
    Array.from({ length: slots }, (_, index) =>
      index >= from && index <= to ? 'work' : 'off',
    ),
  );
}

describe('slot classification', () => {
  it('prefers work hours over sleep when they overlap', () => {
    expect(getSlotAvailability(9 * 60, WORK_START, WORK_END)).toBe('work');
    expect(getSlotAvailability(23 * 60, WORK_START, WORK_END)).toBe('sleep');
    expect(getSlotAvailability(0, WORK_START, WORK_END)).toBe('sleep');
    expect(getSlotAvailability(6 * 60 + 30, WORK_START, WORK_END)).toBe('sleep');
    expect(getSlotAvailability(7 * 60, WORK_START, WORK_END)).toBe('off');
    expect(getSlotAvailability(17 * 60, WORK_START, WORK_END)).toBe('off');
    expect(getSlotAvailability(22 * 60 + 30, WORK_START, WORK_END)).toBe('off');
    expect(getSlotAvailability(23 * 60, 23 * 60, 24 * 60)).toBe('work');
  });

  it('builds a full UTC day correctly', () => {
    const day = getZonedDayInfo('2026-05-14', 'UTC');
    const slots = buildCityAvailability('UTC', day, WORK_START, WORK_END);
    expect(slots).toHaveLength(48);
    expect(slots[17]).toBe('off'); // 08:30
    expect(slots[18]).toBe('work'); // 09:00
    expect(slots[33]).toBe('work'); // 16:30
    expect(slots[34]).toBe('off'); // 17:00
    expect(slots[46]).toBe('sleep'); // 23:00
    expect(slots.filter((value) => value === 'work')).toHaveLength(16);
  });

  it('accounts for fractional-hour offsets when anchoring in UTC', () => {
    const day = getZonedDayInfo('2026-05-14', 'UTC');
    const slots = buildCityAvailability('Asia/Kolkata', day, WORK_START, WORK_END);
    expect(slots[0]).toBe('sleep'); // 05:30 IST
    expect(slots[2]).toBe('sleep'); // 06:30 IST
    expect(slots[3]).toBe('off'); // 07:00 IST
    expect(slots[7]).toBe('work'); // 09:00 IST
    expect(slots[22]).toBe('work'); // 16:30 IST
    expect(slots[23]).toBe('off'); // 17:00 IST
  });

  it('maps work starts and ends across a 23-hour DST day', () => {
    const newYork = getZonedDayInfo('2026-03-08', 'America/New_York');
    const slots = buildCityAvailability('America/New_York', newYork, WORK_START, WORK_END);
    expect(slots).toHaveLength(46);
    expect(slots[15]).toBe('off'); // 08:30 EST
    expect(slots[16]).toBe('work'); // 09:00 EDT (clocks have already shifted)
    expect(slots[31]).toBe('work'); // 16:30 EDT
    expect(slots[32]).toBe('off'); // 17:00 EDT
  });
});

describe('duration limits', () => {
  const normalDay = getZonedDayInfo('2026-05-14', 'UTC');

  it('rounds occupied slots up to the next half hour', () => {
    expect(getOccupiedSlots(30)).toBe(1);
    expect(getOccupiedSlots(45)).toBe(2);
    expect(getOccupiedSlots(60)).toBe(2);
    expect(getOccupiedSlots(90)).toBe(3);
    expect(getOccupiedSlots(120)).toBe(4);
  });

  it('computes the latest valid start slot', () => {
    expect(getLastStartSlot(normalDay, 30)).toBe(47);
    expect(getLastStartSlot(normalDay, 45)).toBe(46);
    expect(getLastStartSlot(normalDay, 60)).toBe(46);
    expect(getLastStartSlot(normalDay, 90)).toBe(45);
    expect(getLastStartSlot(normalDay, 120)).toBe(44);
  });

  it('accounts for shorter and longer DST days', () => {
    const shortDay = getZonedDayInfo('2026-03-08', 'America/New_York');
    const longDay = getZonedDayInfo('2026-11-01', 'America/New_York');
    expect(getLastStartSlot(shortDay, 60)).toBe(44);
    expect(getLastStartSlot(longDay, 60)).toBe(48);

    const skipped = getZonedDayInfo('2011-12-30', 'Pacific/Apia');
    expect(getLastStartSlot(skipped, 30)).toBe(-1);
    expect(getLastStartSlot(skipped, 60)).toBe(-1);
  });

  it('clamps slots into the valid range', () => {
    expect(clampStartSlot(-5, normalDay, 60)).toBe(0);
    expect(clampStartSlot(10, normalDay, 60)).toBe(10);
    expect(clampStartSlot(99, normalDay, 60)).toBe(46);
    expect(clampStartSlot(Number.NaN, normalDay, 60)).toBe(0);
    expect(clampStartSlot(3, getZonedDayInfo('2011-12-30', 'Pacific/Apia'), 60)).toBe(0);
  });
});

describe('window scoring', () => {
  it('requires every occupied slot to be in work hours', () => {
    // Slots 16, 17, 18 are work; 19 is off.
    const citySlots: SlotAvailability[] = [
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'off',
      'work',
      'work',
      'work',
      'off',
    ];

    expect(getCityMeetingStatus(citySlots.slice(16, 17), 1)).toMatchObject({
      status: 'work',
      workSlots: 1,
      ratio: 1,
    });
    expect(getCityMeetingStatus(citySlots.slice(17, 19), 2)).toMatchObject({
      status: 'work',
      workSlots: 2,
      ratio: 1,
    });
    expect(getCityMeetingStatus(citySlots.slice(18, 20), 2)).toMatchObject({
      status: 'partial',
      workSlots: 1,
      ratio: 0.5,
    });
    expect(getCityMeetingStatus(citySlots.slice(19, 21), 2)).toMatchObject({
      status: 'off',
      workSlots: 0,
      ratio: 0,
    });
    expect(getCityMeetingStatus(citySlots.slice(16, 16), 0).status).toBe('off');
  });

  it('scores a window across all cities', () => {
    const board: SlotAvailability[][] = [
      ['off', 'work', 'work'],
      ['off', 'work', 'off'],
      ['off', 'off', 'off'],
    ];
    const score = scoreWindow(board, 1, 2);
    expect(score.workSlotTotal).toBe(3);
    expect(score.fullCount).toBe(1);
    expect(score.partialCount).toBe(1);
    expect(score.offCount).toBe(1);
    expect(score.coverage).toBeCloseTo(0.5);
    expect(scoreWindow(board, 0, 2).workSlotTotal).toBe(2);
    expect(scoreWindow([], 0, 2).coverage).toBe(0);
  });
});

describe('best window suggestions', () => {
  const day = getZonedDayInfo('2026-05-14', 'UTC');

  it('collapses an equal-quality overlap into its central representative', () => {
    // Both cities are free from slot 20 through slot 33 (7 hours).
    const board = syntheticBoard([
      [18, 33],
      [20, 35],
    ]);
    const best = findBestWindows(board, ['UTC', 'UTC'], day, 60, WORK_START, WORK_END, 3);
    expect(best.length).toBe(3);
    expect(best[0]?.startSlot).toBe(26); // (20 + 32) / 2
    expect(best[0]).toMatchObject({
      workSlotTotal: 4,
      fullCount: 2,
      partialCount: 0,
      offCount: 0,
      coverage: 1,
      neededSlots: 2,
    });
    // Alternatives are kept apart from the central pick and from each other.
    const slots = best.map((item) => item.startSlot);
    expect(new Set(slots).size).toBe(3);
    for (let i = 1; i < slots.length; i += 1) {
      expect(Math.abs((slots[i] as number) - (slots[i - 1] as number))).toBeGreaterThanOrEqual(2);
    }
  });

  it('returns a single option for the shortest meeting on a single full day', () => {
    const board = syntheticBoard([[0, 47]]);
    const best = findBestWindows(board, ['UTC'], day, 30, WORK_START, WORK_END, 3);
    // Equal plateau covers all 48 possible starts; representative is the center.
    expect(best).toHaveLength(1);
    expect(best[0]?.startSlot).toBe(23);
  });

  it('never suggests a start that runs past the end of the day', () => {
    const board = syntheticBoard([[0, 47]]);
    const lastStart = getLastStartSlot(day, 120);
    const windows = findBestWindows(board, ['UTC'], day, 120, 0, 1440, 3);
    expect(windows.every((item) => item.startSlot <= lastStart)).toBe(true);
    expect(findBestWindows(board, ['UTC'], day, 30, 0, 1440, 50).every((item) => item.startSlot <= 47)).toBe(
      true,
    );
  });

  it('handles all-off boards without throwing', () => {
    expect(findBestWindows([], [], day, 60, WORK_START, WORK_END)).toEqual([]);

    const offBoard: SlotAvailability[][] = [
      Array.from({ length: 48 }, () => 'off'),
      Array.from({ length: 48 }, () => 'sleep'),
    ];
    const best = findBestWindows(offBoard, ['UTC', 'UTC'], day, 60, WORK_START, WORK_END);
    expect(best.length).toBeGreaterThan(0);
    expect(best[0]?.fullCount).toBe(0);
    expect(best[0]?.coverage).toBe(0);
  });

  it('returns nothing when the meeting cannot fit', () => {
    const skipped = getZonedDayInfo('2011-12-30', 'Pacific/Apia');
    expect(findBestWindows(syntheticBoard([[0, 10]], 12), ['Pacific/Apia'], skipped, 30, 540, 1020)).toEqual(
      [],
    );
  });

  it('finds the 3-of-4 overlap for the default India / UK / US / UAE team', () => {
    const anchor = city('bengaluru');
    const others = [city('london'), city('new-york'), city('dubai')];
    const anchorDay = getZonedDayInfo('2027-01-05', anchor.timeZone);
    expect(anchorDay.startMs).toBe(Date.parse('2027-01-04T18:30:00Z'));

    const allCities = [anchor, ...others];
    const allZones = allCities.map((item) => item.timeZone);
    const boards = allCities.map((item) =>
      buildCityAvailability(item.timeZone, anchorDay, WORK_START, WORK_END),
    );

    const best = findBestWindows(boards, allZones, anchorDay, 60, WORK_START, WORK_END, 3);
    expect(best).toHaveLength(3);
    // The shared 09:00–11:30 UTC window is a tie for three full cities; the
    // representative nearest New York's work hours wins the inconvenience tie-break.
    expect(best[0]).toMatchObject({
      startSlot: 32, // 16:00 IST = 10:30 UTC
      workSlotTotal: 6,
      fullCount: 3,
      partialCount: 0,
      offCount: 1,
    });
    expect(best[0]?.coverage).toBeCloseTo(0.75);
    expect(best[1]?.startSlot).toBe(28);

    const details = getMeetingDetails(allCities, boards, anchor.timeZone, anchorDay, 32, 60);
    expect(details.startMs).toBe(Date.parse('2027-01-05T10:30:00Z'));
    expect(details.fullCount).toBe(3);
    expect(details.partialCount).toBe(0);
    expect(details.offCount).toBe(1);
    expect(details.coverage).toBeCloseTo(0.75);

    const [blr, ldn, nyc, dxb] = details.cities;
    expect(blr).toMatchObject({
      startTime: '16:00',
      endTime: '17:00',
      startDateLabel: 'Tue, 5 Jan',
      startDayOffset: 0,
      status: 'work',
      endsNextDay: false,
    });
    expect(ldn).toMatchObject({
      startTime: '10:30',
      endTime: '11:30',
      startDateLabel: 'Tue, 5 Jan',
      status: 'work',
      startDayOffset: 0,
    });
    expect(nyc).toMatchObject({
      startTime: '05:30',
      endTime: '06:30',
      startDateLabel: 'Tue, 5 Jan',
      status: 'off',
      startDayOffset: 0,
    });
    expect(dxb).toMatchObject({
      startTime: '14:30',
      endTime: '15:30',
      startDateLabel: 'Tue, 5 Jan',
      status: 'work',
      startDayOffset: 0,
    });
  });

  it('tracks day offsets for cities on the other side of the date line', () => {
    const anchor = city('auckland');
    const honolulu = city('honolulu');
    const anchorDay = getZonedDayInfo('2027-01-05', anchor.timeZone);
    const cities = [anchor, honolulu];
    const boards = cities.map((item) =>
      buildCityAvailability(item.timeZone, anchorDay, WORK_START, WORK_END),
    );
    // Start at 14:00 in Auckland on 5 Jan = 01:00 UTC = 15:00 previous day in Honolulu.
    const details = getMeetingDetails(cities, boards, anchor.timeZone, anchorDay, 28, 60);
    expect(details.cities[0]).toMatchObject({ startTime: '14:00', endTime: '15:00', startDayOffset: 0 });
    expect(details.cities[1]).toMatchObject({
      startTime: '15:00',
      endTime: '16:00',
      startDateLabel: 'Mon, 4 Jan',
      startDayOffset: -1,
    });
  });

  it('reports a +1 day offset for cities ahead of the anchor', () => {
    const anchor = city('honolulu');
    const auckland = city('auckland');
    const anchorDay = getZonedDayInfo('2027-01-05', anchor.timeZone);
    const cities = [anchor, auckland];
    const boards = cities.map((item) =>
      buildCityAvailability(item.timeZone, anchorDay, WORK_START, WORK_END),
    );
    // 12:00 in Honolulu on 5 Jan = 22:00 UTC = 11:00 next day in Auckland (NZDT).
    const details = getMeetingDetails(cities, boards, anchor.timeZone, anchorDay, 24, 60);
    expect(details.cities[0]).toMatchObject({ startTime: '12:00', endTime: '13:00', startDayOffset: 0 });
    expect(details.cities[1]).toMatchObject({
      startTime: '11:00',
      endTime: '12:00',
      startDateLabel: 'Wed, 6 Jan',
      startDayOffset: 1,
    });
  });

  it('marks a meeting that crosses local midnight as ending the next day', () => {
    const anchor = city('auckland');
    const anchorDay = getZonedDayInfo('2027-01-05', anchor.timeZone);
    const cities = [anchor];
    const boards = [buildCityAvailability(anchor.timeZone, anchorDay, WORK_START, WORK_END)];
    // 23:30 in Auckland for 60 minutes ends at 00:30 the next day.
    const details = getMeetingDetails(cities, boards, anchor.timeZone, anchorDay, 47, 60);
    expect(details.cities[0]).toMatchObject({
      startTime: '23:30',
      endTime: '00:30',
      startDateLabel: 'Tue, 5 Jan',
      endDateLabel: 'Wed, 6 Jan',
      endsNextDay: true,
    });
  });

  it('stays within the 25-hour fall-back day', () => {
    const anchor = city('new-york');
    const dayInfo = getZonedDayInfo('2026-11-01', anchor.timeZone);
    expect(dayInfo.slots).toBe(50);
    const boards = [buildCityAvailability(anchor.timeZone, dayInfo, WORK_START, WORK_END)];
    const windows = findBestWindows(boards, [anchor.timeZone], dayInfo, 60, WORK_START, WORK_END);
    expect(windows.length).toBeGreaterThan(0);
    expect(windows.every((item) => item.startSlot >= 0 && item.startSlot <= 48)).toBe(true);
    // The fall-back hour repeats 01:00, so slot 5 (01:30 EST) still exists.
    const details = getMeetingDetails([anchor], boards, anchor.timeZone, dayInfo, 2, 60);
    expect(details.cities[0]?.startTime).toBe('01:00');
  });
});
