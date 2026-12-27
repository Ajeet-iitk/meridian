import {
  getBrowserTimeZone,
  getCityById,
  getDefaultCityIds,
  type City,
} from './cities';
import { getLastStartSlot } from './planner';
import {
  SLOT_MINUTES,
  addDaysToDateStr,
  formatMinuteOfDay,
  getZonedDateStr,
  getZonedDayInfo,
  isValidDateStr,
  type ZonedDayInfo,
} from './time';

export const DURATION_OPTIONS = [30, 45, 60, 90, 120] as const;
export const MAX_CITIES = 8;
export const DEFAULT_WORK_START = 9 * 60;
export const DEFAULT_WORK_END = 17 * 60;
export const DEFAULT_DURATION = 60;
export const STORAGE_KEY = 'meridian:planner:v1';

export interface PlannerState {
  /** Ordered list of places. The first entry is the anchor time zone. */
  cityIds: string[];
  /** Calendar date (YYYY-MM-DD) of the anchor's local day. */
  date: string;
  duration: number;
  workStart: number;
  workEnd: number;
  /** Chosen start slot, or null when Meridian should auto-pick the best one. */
  pinnedStart: number | null;
}

export interface ResolvedCity {
  city: City;
  index: number;
  isAnchor: boolean;
}

export function getResolvedCities(state: PlannerState): ResolvedCity[] {
  const seenZones = new Set<string>();
  const result: ResolvedCity[] = [];
  for (const id of state.cityIds) {
    const city = getCityById(id);
    if (!city || seenZones.has(city.timeZone)) continue;
    seenZones.add(city.timeZone);
    result.push({ city, index: result.length, isAnchor: result.length === 0 });
  }
  return result;
}

export function createDefaultState(
  timeZone: string = getBrowserTimeZone(),
  now: Date = new Date(),
): PlannerState {
  const today = getZonedDateStr(now, timeZone);
  return {
    cityIds: getDefaultCityIds(timeZone),
    date: isValidDateStr(today) ? today : '2026-01-01',
    duration: DEFAULT_DURATION,
    workStart: DEFAULT_WORK_START,
    workEnd: DEFAULT_WORK_END,
    pinnedStart: null,
  };
}

function parseHourParam(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes % SLOT_MINUTES !== 0) return null;
  return minutes;
}

export function serializeStateToParams(state: PlannerState): URLSearchParams {
  const params = new URLSearchParams();
  params.set('cities', state.cityIds.join(','));
  params.set('date', state.date);
  params.set('d', String(state.duration));
  params.set('w', `${state.workStart}-${state.workEnd}`);
  if (state.pinnedStart !== null) params.set('t', String(state.pinnedStart));
  return params;
}

/**
 * Reads planner state from query parameters. Returns null when none of the
 * planner parameters are present, so unrelated tracking params do not
 * override locally saved preferences. Invalid fields fall back safely.
 */
export function parseStateFromParams(
  params: URLSearchParams,
  fallback: PlannerState,
): PlannerState | null {
  const plannerKeys = ['cities', 'date', 'd', 'w', 't'];
  if (!plannerKeys.some((key) => params.has(key))) return null;

  // Cities: keep known, distinct time zones, capped at MAX_CITIES.
  const requestedCities = (params.get('cities') ?? '').split(',');
  const cityIds: string[] = [];
  const seenZones = new Set<string>();
  for (const rawId of requestedCities) {
    const id = rawId.trim();
    const city = id ? getCityById(id) : null;
    if (!city || seenZones.has(city.timeZone)) continue;
    seenZones.add(city.timeZone);
    cityIds.push(city.id);
    if (cityIds.length >= MAX_CITIES) break;
  }
  const nextCityIds = cityIds.length > 0 ? cityIds : fallback.cityIds;

  const rawDate = params.get('date') ?? '';
  const date = isValidDateStr(rawDate) ? rawDate : fallback.date;

  const durationRaw = Number(params.get('d'));
  const duration = (DURATION_OPTIONS as readonly number[]).includes(durationRaw)
    ? durationRaw
    : fallback.duration;

  // Work hours: half-hour aligned, start < end, within a single day.
  let workStart = fallback.workStart;
  let workEnd = fallback.workEnd;
  const workMatch = /^(\d+)-(\d+)$/.exec(params.get('w') ?? '');
  if (workMatch) {
    const start = parseHourParam(workMatch[1] ?? null);
    const end = parseHourParam(workMatch[2] ?? null);
    if (
      start !== null &&
      end !== null &&
      start >= 0 &&
      end <= 24 * 60 &&
      start < end
    ) {
      workStart = start;
      workEnd = end;
    }
  }

  // Pinned start: only valid when Meridian can actually place the meeting.
  let pinnedStart: number | null = null;
  if (params.has('t')) {
    const rawStart = Number(params.get('t'));
    if (Number.isInteger(rawStart)) {
      const anchor = getCityById(nextCityIds[0] ?? '');
      if (anchor) {
        const dayInfo = getZonedDayInfo(date, anchor.timeZone);
        const lastStart = getLastStartSlot(dayInfo, duration);
        if (rawStart >= 0 && rawStart <= lastStart) pinnedStart = rawStart;
      }
    }
  }

  return {
    cityIds: nextCityIds,
    date,
    duration,
    workStart,
    workEnd,
    pinnedStart,
  };
}

export function resolveInitialState(options?: {
  search?: string;
  stored?: string | null;
  timeZone?: string;
  now?: Date;
}): PlannerState {
  const timeZone = options?.timeZone ?? getBrowserTimeZone();
  const fallback = createDefaultState(timeZone, options?.now ?? new Date());

  const fromUrl = parseStateFromParams(new URLSearchParams(options?.search ?? ''), fallback);
  if (fromUrl) return fromUrl;

  if (options?.stored) {
    const fromStorage = parseStateFromParams(new URLSearchParams(options.stored), fallback);
    if (fromStorage) return fromStorage;
  }

  return fallback;
}

export function addCityToState(state: PlannerState, city: City): PlannerState {
  if (state.cityIds.length >= MAX_CITIES) return state;
  const existingZones = new Set(
    state.cityIds.map((id) => getCityById(id)?.timeZone).filter(Boolean),
  );
  if (existingZones.has(city.timeZone)) return state;
  return { ...state, cityIds: [...state.cityIds, city.id] };
}

export function removeCityFromState(state: PlannerState, id: string): PlannerState {
  if (state.cityIds.length <= 1) return state;
  const index = state.cityIds.indexOf(id);
  if (index === -1) return state;
  const wasAnchor = index === 0;
  return {
    ...state,
    cityIds: state.cityIds.filter((cityId) => cityId !== id),
    pinnedStart: wasAnchor ? null : state.pinnedStart,
  };
}

/** Promote a city to anchor (first row). The timeline reorients and auto-picks. */
export function setAnchorInState(state: PlannerState, id: string): PlannerState {
  if (!state.cityIds.includes(id) || state.cityIds[0] === id) return state;
  return {
    ...state,
    cityIds: [id, ...state.cityIds.filter((cityId) => cityId !== id)],
    pinnedStart: null,
  };
}

function clampPinned(
  pinnedStart: number | null,
  dayInfo: ZonedDayInfo,
  duration: number,
): number | null {
  if (pinnedStart === null) return null;
  const lastStart = getLastStartSlot(dayInfo, duration);
  if (lastStart < 0) return null;
  return Math.min(Math.max(0, pinnedStart), lastStart);
}

export function setDateInState(
  state: PlannerState,
  date: string,
  dayInfo: ZonedDayInfo,
): PlannerState {
  if (!isValidDateStr(date)) return state;
  return {
    ...state,
    date,
    pinnedStart: clampPinned(state.pinnedStart, dayInfo, state.duration),
  };
}

export function shiftDateInState(state: PlannerState, days: number): PlannerState {
  const date = addDaysToDateStr(state.date, days);
  if (!isValidDateStr(date)) return state;
  const anchor = getCityById(state.cityIds[0] ?? '');
  if (!anchor) return state;
  const dayInfo = getZonedDayInfo(date, anchor.timeZone);
  return setDateInState(state, date, dayInfo);
}

export function setDurationInState(
  state: PlannerState,
  duration: number,
  dayInfo: ZonedDayInfo,
): PlannerState {
  if (!(DURATION_OPTIONS as readonly number[]).includes(duration)) return state;
  return {
    ...state,
    duration,
    pinnedStart: clampPinned(state.pinnedStart, dayInfo, duration),
  };
}

export function setWorkHoursInState(
  state: PlannerState,
  workStart: number,
  workEnd: number,
): PlannerState {
  if (
    !Number.isInteger(workStart) ||
    !Number.isInteger(workEnd) ||
    workStart % SLOT_MINUTES !== 0 ||
    workEnd % SLOT_MINUTES !== 0 ||
    workStart < 0 ||
    workEnd > 24 * 60 ||
    workStart >= workEnd
  ) {
    return state;
  }
  return { ...state, workStart, workEnd };
}

export function workHourOptions(): { start: number[]; end: number[] } {
  const start: number[] = [];
  const end: number[] = [];
  for (let minute = 0; minute < 24 * 60; minute += SLOT_MINUTES) {
    start.push(minute);
    end.push(minute + SLOT_MINUTES);
  }
  return { start, end };
}

export function describeWorkHours(workStart: number, workEnd: number): string {
  return `${formatMinuteOfDay(workStart)}–${formatMinuteOfDay(workEnd)}`;
}
