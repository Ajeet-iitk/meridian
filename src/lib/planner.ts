import type { City } from './cities';
import {
  SLOT_MINUTES,
  SLOT_MS,
  getCalendarDayDiff,
  getLocalMinuteOfDay,
  getZonedParts,
  formatTime,
  formatZonedDate,
  type DateParts,
  type ZonedDayInfo,
} from './time';

export type SlotAvailability = 'work' | 'off' | 'sleep';
export type MeetingAvailability = 'work' | 'partial' | 'off';

export const SLEEP_START_MINUTE = 23 * 60;
export const SLEEP_END_MINUTE = 7 * 60;

export interface ScoredWindow {
  startSlot: number;
  neededSlots: number;
  /** Total occupied slots that fall inside work hours, summed across cities. */
  workSlotTotal: number;
  coverage: number;
  fullCount: number;
  partialCount: number;
  offCount: number;
  /** Work-hour slots occupied by the meeting, one value per city. */
  cityWorkSlots: number[];
  /** Sum of each city's distance (in minutes) from work hours at the meeting midpoint. */
  inconvenience: number;
}

export interface CityMeetingStatus {
  status: MeetingAvailability;
  workSlots: number;
  neededSlots: number;
  ratio: number;
}

export interface CityMeetingDetail extends CityMeetingStatus {
  city: City;
  startTime: string;
  endTime: string;
  startDateLabel: string;
  endDateLabel: string;
  startDayOffset: number;
  endsNextDay: boolean;
}

export interface MeetingDetails {
  startSlot: number;
  endSlot: number;
  startMs: number;
  endMs: number;
  cities: CityMeetingDetail[];
  fullCount: number;
  partialCount: number;
  offCount: number;
  coverage: number;
}

export function getSlotAvailability(
  localMinute: number,
  workStart: number,
  workEnd: number,
): SlotAvailability {
  if (localMinute >= workStart && localMinute < workEnd) return 'work';
  if (localMinute >= SLEEP_START_MINUTE || localMinute < SLEEP_END_MINUTE) return 'sleep';
  return 'off';
}

/** Availability for every half-hour slot of the anchor's day, in one city. */
export function buildCityAvailability(
  timeZone: string,
  day: ZonedDayInfo,
  workStart: number,
  workEnd: number,
): SlotAvailability[] {
  const result: SlotAvailability[] = [];
  for (let slot = 0; slot < day.slots; slot += 1) {
    const instant = day.startMs + slot * SLOT_MS;
    const minute = getLocalMinuteOfDay(instant, timeZone);
    result.push(getSlotAvailability(minute, workStart, workEnd));
  }
  return result;
}

export function getOccupiedSlots(durationMinutes: number): number {
  return Math.ceil(durationMinutes / SLOT_MINUTES);
}

export function getLastStartSlot(dayInfo: ZonedDayInfo, durationMinutes: number): number {
  if (dayInfo.slots === 0 || dayInfo.durationMinutes < durationMinutes) return -1;
  return Math.floor((dayInfo.durationMinutes - durationMinutes) / SLOT_MINUTES);
}

/** Clamp a requested start slot to the latest valid start for the current day and duration. */
export function clampStartSlot(
  startSlot: number,
  dayInfo: ZonedDayInfo,
  durationMinutes: number,
): number {
  const last = getLastStartSlot(dayInfo, durationMinutes);
  if (last < 0) return 0;
  const rounded = Number.isFinite(startSlot) ? Math.round(startSlot) : 0;
  return Math.min(Math.max(rounded, 0), last);
}

function distanceFromWork(localMinute: number, workStart: number, workEnd: number): number {
  if (localMinute < workStart) return workStart - localMinute;
  if (localMinute >= workEnd) return localMinute - workEnd;
  return 0;
}

export function scoreWindow(
  availabilities: SlotAvailability[][],
  startSlot: number,
  neededSlots: number,
): ScoredWindow {
  let workSlotTotal = 0;
  let fullCount = 0;
  let partialCount = 0;
  let offCount = 0;
  let ratioSum = 0;
  const cityWorkSlots: number[] = [];

  const cityCount = availabilities.length;
  for (const slots of availabilities) {
    let workSlots = 0;
    for (let offset = 0; offset < neededSlots; offset += 1) {
      if (slots[startSlot + offset] === 'work') workSlots += 1;
    }
    cityWorkSlots.push(workSlots);
    workSlotTotal += workSlots;
    ratioSum += neededSlots > 0 ? workSlots / neededSlots : 0;
    if (neededSlots > 0 && workSlots === neededSlots) fullCount += 1;
    else if (workSlots > 0) partialCount += 1;
    else offCount += 1;
  }

  return {
    startSlot,
    neededSlots,
    workSlotTotal,
    coverage: cityCount > 0 ? ratioSum / cityCount : 0,
    fullCount,
    partialCount,
    offCount,
    cityWorkSlots,
    inconvenience: 0,
  };
}

function compareWindows(a: ScoredWindow, b: ScoredWindow): number {
  return (
    b.workSlotTotal - a.workSlotTotal ||
    b.fullCount - a.fullCount ||
    a.inconvenience - b.inconvenience ||
    a.startSlot - b.startSlot
  );
}

/**
 * Finds the best windows on the board.
 *
 * Every possible start slot is scored, rides of equal quality are collapsed
 * to one representative (so a three-hour overlap does not produce six
 * near-identical suggestions), and the remaining peaks are picked from most
 * to least comfortable while keeping suggested windows apart.
 */
export function findBestWindows(
  availabilities: SlotAvailability[][],
  cityTimeZones: string[],
  dayInfo: ZonedDayInfo,
  durationMinutes: number,
  workStart: number,
  workEnd: number,
  limit = 3,
): ScoredWindow[] {
  const neededSlots = getOccupiedSlots(durationMinutes);
  const lastStart = getLastStartSlot(dayInfo, durationMinutes);
  if (lastStart < 0 || availabilities.length === 0) return [];

  const all: ScoredWindow[] = [];
  for (let startSlot = 0; startSlot <= lastStart; startSlot += 1) {
    const scored = scoreWindow(availabilities, startSlot, neededSlots);
    const midpoint = dayInfo.startMs + startSlot * SLOT_MS + (durationMinutes * 60_000) / 2;
    let inconvenience = 0;
    for (const zone of cityTimeZones) {
      const minute = getLocalMinuteOfDay(midpoint, zone);
      inconvenience += distanceFromWork(minute, workStart, workEnd);
    }
    all.push({ ...scored, inconvenience });
  }

  // Collapse consecutive equal-quality runs into a single representative.
  interface Group {
    best: ScoredWindow;
    center: number;
    from: number;
    to: number;
  }
  const groups: Group[] = [];
  let runStart = 0;
  while (runStart < all.length) {
    const first = all[runStart] as ScoredWindow;
    let runEnd = runStart;
    while (runEnd + 1 < all.length) {
      const next = all[runEnd + 1] as ScoredWindow;
      if (
        next.workSlotTotal !== first.workSlotTotal ||
        next.fullCount !== first.fullCount
      ) {
        break;
      }
      runEnd += 1;
    }
    const center = Math.floor((runStart + runEnd) / 2);
    let best = all[runStart] as ScoredWindow;
    let bestDistanceToCenter = Math.abs(best.startSlot - center);
    for (let i = runStart + 1; i <= runEnd; i += 1) {
      const candidate = all[i] as ScoredWindow;
      const distanceToCenter = Math.abs(candidate.startSlot - center);
      if (
        candidate.inconvenience < best.inconvenience ||
        (candidate.inconvenience === best.inconvenience && distanceToCenter < bestDistanceToCenter)
      ) {
        best = candidate;
        bestDistanceToCenter = distanceToCenter;
      }
    }
    groups.push({ best, center, from: runStart, to: runEnd });
    runStart = runEnd + 1;
  }

  groups.sort((a, b) => compareWindows(a.best, b.best));

  const minimumGap = Math.max(2, neededSlots);
  const chosen: ScoredWindow[] = [];
  for (const group of groups) {
    if (chosen.length >= limit) break;
    const slot = group.best.startSlot;
    if (chosen.every((other) => Math.abs(other.startSlot - slot) >= minimumGap)) {
      chosen.push(group.best);
    }
  }
  return chosen;
}

export function getCityMeetingStatus(
  slots: SlotAvailability[],
  neededSlots: number,
): CityMeetingStatus {
  if (neededSlots <= 0) {
    return { status: 'off', workSlots: 0, neededSlots: 0, ratio: 0 };
  }
  let workSlots = 0;
  for (let offset = 0; offset < neededSlots; offset += 1) {
    if (slots[offset] === 'work') workSlots += 1;
  }
  const ratio = workSlots / neededSlots;
  return {
    status: workSlots === neededSlots ? 'work' : workSlots > 0 ? 'partial' : 'off',
    workSlots,
    neededSlots,
    ratio,
  };
}

export function describeWindow(cities: City[], window: ScoredWindow): string {
  const total = cities.length;
  if (window.fullCount === total) return 'Everyone is inside work hours';
  if (window.fullCount === 0) return 'No one is fully inside work hours';
  return `${window.fullCount} of ${total} fully inside work hours`;
}

/**
 * Local details for every city at a chosen meeting start. Day offsets are
 * measured against the anchor's calendar date at the same instant.
 */
export function getMeetingDetails(
  cities: City[],
  availabilities: SlotAvailability[][],
  anchorTimeZone: string,
  dayInfo: ZonedDayInfo,
  startSlot: number,
  durationMinutes: number,
): MeetingDetails {
  const occupied = getOccupiedSlots(durationMinutes);
  const startMs = dayInfo.startMs + startSlot * SLOT_MS;
  const endMs = startMs + durationMinutes * 60_000;
  const anchorStartParts = getZonedParts(startMs, anchorTimeZone);
  const anchorDate: DateParts = {
    year: anchorStartParts.year,
    month: anchorStartParts.month,
    day: anchorStartParts.day,
  };

  let fullCount = 0;
  let partialCount = 0;
  let offCount = 0;
  const ratioSum: number[] = [];

  const details: CityMeetingDetail[] = cities.map((city, index) => {
    const slots = availabilities[index] ?? [];
    const windowSlots = slots.slice(startSlot, startSlot + occupied);
    const status = getCityMeetingStatus(windowSlots, occupied);
    if (status.status === 'work') fullCount += 1;
    else if (status.status === 'partial') partialCount += 1;
    else offCount += 1;
    ratioSum.push(status.ratio);

    const localStart = getZonedParts(startMs, city.timeZone);
    const localEnd = getZonedParts(endMs, city.timeZone);
    const startParts: DateParts = {
      year: localStart.year,
      month: localStart.month,
      day: localStart.day,
    };
    const endParts: DateParts = {
      year: localEnd.year,
      month: localEnd.month,
      day: localEnd.day,
    };

    return {
      city,
      ...status,
      startTime: formatTime(startMs, city.timeZone),
      endTime: formatTime(endMs, city.timeZone),
      startDateLabel: formatZonedDate(startMs, city.timeZone),
      endDateLabel: formatZonedDate(endMs, city.timeZone),
      startDayOffset: getCalendarDayDiff(startParts, anchorDate),
      endsNextDay: getCalendarDayDiff(endParts, startParts) > 0,
    };
  });

  return {
    startSlot,
    endSlot: startSlot + occupied,
    startMs,
    endMs,
    cities: details,
    fullCount,
    partialCount,
    offCount,
    coverage: details.length > 0 ? ratioSum.reduce((sum, value) => sum + value, 0) / details.length : 0,
  };
}
