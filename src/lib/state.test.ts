import { describe, expect, it } from 'vitest';
import { getCityById, type City } from './cities';
import {
  DEFAULT_DURATION,
  DEFAULT_WORK_END,
  DEFAULT_WORK_START,
  MAX_CITIES,
  addCityToState,
  createDefaultState,
  describeWorkHours,
  getResolvedCities,
  parseStateFromParams,
  removeCityFromState,
  resolveInitialState,
  serializeStateToParams,
  setAnchorInState,
  setDateInState,
  setDurationInState,
  setWorkHoursInState,
  shiftDateInState,
  workHourOptions,
  type PlannerState,
} from './state';
import { getZonedDayInfo } from './time';

const NOW = new Date('2026-12-27T15:25:00Z'); // 20:55 in Kolkata

function city(id: string): City {
  const found = getCityById(id);
  if (!found) throw new Error(`Missing test city ${id}`);
  return found;
}

function defaultState(): PlannerState {
  return createDefaultState('Asia/Kolkata', NOW);
}

describe('default state', () => {
  it('uses the local date and time zone of the visitor', () => {
    const state = defaultState();
    expect(state).toEqual({
      cityIds: ['bengaluru', 'london', 'new-york', 'dubai'],
      date: '2026-12-27',
      duration: DEFAULT_DURATION,
      workStart: DEFAULT_WORK_START,
      workEnd: DEFAULT_WORK_END,
      pinnedStart: null,
    });
    expect(createDefaultState('Pacific/Honolulu', NOW).date).toBe('2026-12-27');
    expect(createDefaultState('Pacific/Auckland', NOW).date).toBe('2026-12-28');
  });

  it('resolves cities in order and identifies the anchor', () => {
    const resolved = getResolvedCities(defaultState());
    expect(resolved.map((entry) => entry.city.id)).toEqual([
      'bengaluru',
      'london',
      'new-york',
      'dubai',
    ]);
    expect(resolved.map((entry) => entry.isAnchor)).toEqual([true, false, false, false]);
    expect(resolved.map((entry) => entry.index)).toEqual([0, 1, 2, 3]);
  });

  it('ignores unknown and duplicate-zone ids when resolving', () => {
    const resolved = getResolvedCities({
      ...defaultState(),
      cityIds: ['london', 'missing', 'edinburgh', 'mumbai', 'tz:Not/Real', 'new-york'],
    });
    expect(resolved.map((entry) => entry.city.id)).toEqual(['london', 'mumbai', 'new-york']);
  });
});

describe('city management', () => {
  it('adds a city with a new time zone', () => {
    const next = addCityToState(defaultState(), city('tokyo'));
    expect(next.cityIds).toEqual(['bengaluru', 'london', 'new-york', 'dubai', 'tokyo']);
  });

  it('refuses duplicate time zones', () => {
    const state = defaultState();
    expect(addCityToState(state, city('mumbai'))).toBe(state);
    expect(addCityToState(state, city('edinburgh'))).toBe(state);
  });

  it('enforces the eight-city limit', () => {
    let state = defaultState();
    for (const id of ['tokyo', 'sydney', 'sao-paulo', 'lagos', 'singapore']) {
      state = addCityToState(state, city(id));
    }
    expect(state.cityIds).toHaveLength(MAX_CITIES);
    expect(addCityToState(state, city('mumbai'))).toBe(state); // same zone, but also full
    expect(addCityToState(state, city('cairo'))).toBe(state);
  });

  it('keeps at least one city', () => {
    const oneCity: PlannerState = { ...defaultState(), cityIds: ['london'] };
    expect(removeCityFromState(oneCity, 'london')).toBe(oneCity);
  });

  it('resets a pinned time when the anchor is removed', () => {
    const state = { ...defaultState(), pinnedStart: 12 };
    const removedNonAnchor = removeCityFromState(state, 'dubai');
    expect(removedNonAnchor.pinnedStart).toBe(12);
    expect(removedNonAnchor.cityIds[0]).toBe('bengaluru');

    const removedAnchor = removeCityFromState(state, 'bengaluru');
    expect(removedAnchor.cityIds[0]).toBe('london');
    expect(removedAnchor.pinnedStart).toBeNull();
  });

  it('promotes a city to anchor and resets manual selection', () => {
    const state = { ...defaultState(), pinnedStart: 12 };
    const anchored = setAnchorInState(state, 'dubai');
    expect(anchored.cityIds).toEqual(['dubai', 'bengaluru', 'london', 'new-york']);
    expect(anchored.pinnedStart).toBeNull();
    expect(setAnchorInState(anchored, 'dubai')).toBe(anchored);
    expect(setAnchorInState(anchored, 'missing')).toBe(anchored);
  });
});

describe('schedule changes', () => {
  const day = getZonedDayInfo('2026-12-27', 'Asia/Kolkata');

  it('changes the date and validates it', () => {
    const state = { ...defaultState(), pinnedStart: 45 };
    expect(setDateInState(state, '2027-01-05', day).date).toBe('2027-01-05');
    expect(setDateInState(state, 'not-a-date', day)).toBe(state);
    expect(setDateInState(state, '2027-02-30', day)).toBe(state);
  });

  it('shifts the date across month and year boundaries', () => {
    const state = defaultState();
    expect(shiftDateInState(state, 1).date).toBe('2026-12-28');
    expect(shiftDateInState(state, 5).date).toBe('2027-01-01');
    expect(shiftDateInState(state, -27).date).toBe('2026-11-30');

    const maxed = { ...state, date: '2100-12-31' };
    expect(shiftDateInState(maxed, 1)).toBe(maxed);
    const minned = { ...state, date: '2000-01-01' };
    expect(shiftDateInState(minned, -1)).toBe(minned);
  });

  it('clamps a pinned slot when the new day is shorter or the meeting is longer', () => {
    const pinned = { ...defaultState(), pinnedStart: 46 };
    expect(setDurationInState(pinned, 120, day).pinnedStart).toBe(44);
    expect(setDurationInState(pinned, 90, day).pinnedStart).toBe(45);
    expect(setDurationInState(pinned, 60, day).pinnedStart).toBe(46);
    expect(setDurationInState(pinned, 45, day).pinnedStart).toBe(46);
    expect(setDurationInState(pinned, 30, day).pinnedStart).toBe(46);

    const shortDay = getZonedDayInfo('2026-03-08', 'America/New_York');
    const ny = { ...defaultState(), cityIds: ['new-york', 'london'], pinnedStart: 46 };
    expect(setDateInState(ny, '2026-03-08', shortDay).pinnedStart).toBe(44);
  });

  it('keeps auto mode untouched and drops pinned times on skipped days', () => {
    const auto = defaultState();
    expect(setDurationInState(auto, 120, day).pinnedStart).toBeNull();
    expect(setDurationInState(auto, 70, day)).toBe(auto); // unsupported duration

    const skippedDay = getZonedDayInfo('2011-12-30', 'Pacific/Apia');
    const apia = { ...defaultState(), cityIds: ['tz:Pacific/Apia'], pinnedStart: 10 };
    expect(setDateInState(apia, '2011-12-30', skippedDay).pinnedStart).toBeNull();
  });

  it('validates working hours strictly', () => {
    const state = defaultState();
    expect(setWorkHoursInState(state, 8 * 60, 16 * 60)).toMatchObject({
      workStart: 480,
      workEnd: 960,
    });
    expect(setWorkHoursInState(state, 17 * 60, 17 * 60)).toBe(state);
    expect(setWorkHoursInState(state, 18 * 60, 9 * 60)).toBe(state);
    expect(setWorkHoursInState(state, -30, 540)).toBe(state);
    expect(setWorkHoursInState(state, 0, 1470)).toBe(state);
    expect(setWorkHoursInState(state, 545, 1020)).toBe(state);
  });

  it('offers half-hour work-hour options', () => {
    const { start, end } = workHourOptions();
    expect(start[0]).toBe(0);
    expect(start[start.length - 1]).toBe(1410);
    expect(end[0]).toBe(30);
    expect(end[end.length - 1]).toBe(1440);
    expect(start).toHaveLength(48);
    expect(end).toHaveLength(48);
    expect(describeWorkHours(540, 1020)).toBe('09:00–17:00');
  });
});

describe('URL and storage serialization', () => {
  it('round-trips a complete state', () => {
    const state: PlannerState = {
      ...defaultState(),
      cityIds: ['london', 'tz:Asia/Kathmandu', 'tokyo'],
      date: '2027-03-14',
      duration: 90,
      workStart: 480,
      workEnd: 1020,
      pinnedStart: 20,
    };
    const params = serializeStateToParams(state);
    const parsed = parseStateFromParams(params, defaultState());
    expect(parsed).toEqual(state);
    expect(params.get('cities')).toBe('london,tz:Asia/Kathmandu,tokyo');
    expect(params.get('w')).toBe('480-1020');
    expect(params.get('t')).toBe('20');
  });

  it('omits t in auto mode', () => {
    const params = serializeStateToParams(defaultState());
    expect(params.has('t')).toBe(false);
    expect(parseStateFromParams(params, defaultState())).toEqual(defaultState());
  });

  it('ignores unrelated query parameters', () => {
    expect(parseStateFromParams(new URLSearchParams('utm_source=github'), defaultState())).toBeNull();
    expect(parseStateFromParams(new URLSearchParams(''), defaultState())).toBeNull();
  });

  it('falls back field by field for invalid values', () => {
    const fallback = defaultState();
    const parsed = parseStateFromParams(
      new URLSearchParams('cities=atlantis,atlantis&date=2026-02-30&d=999&w=600-300&t=999'),
      fallback,
    );
    expect(parsed).toEqual({ ...fallback, pinnedStart: null });
  });

  it('deduplicates cities, drops unknown ids and caps at eight', () => {
    const parsed = parseStateFromParams(
      new URLSearchParams(
        'cities=london,edinburgh,nowhere,tokyo,tokyo,cairo,nairobi,lagos,sydney,perth,lima,rome,bogota,seoul,delhi',
      ),
      defaultState(),
    );
    expect(parsed?.cityIds).toHaveLength(MAX_CITIES);
    expect(parsed?.cityIds.slice(0, 4)).toEqual(['london', 'tokyo', 'cairo', 'nairobi']);
    expect(new Set(parsed?.cityIds).size).toBe(MAX_CITIES);

    const onlyBad = parseStateFromParams(new URLSearchParams('cities=nowhere'), defaultState());
    expect(onlyBad?.cityIds).toEqual(defaultState().cityIds);
  });

  it('accepts custom work hours at the edges of the day', () => {
    expect(
      parseStateFromParams(new URLSearchParams('w=0-1440'), defaultState()),
    ).toMatchObject({ workStart: 0, workEnd: 1440 });
    expect(
      parseStateFromParams(new URLSearchParams('w=0-30'), defaultState()),
    ).toMatchObject({ workStart: 0, workEnd: 30 });
    const nonAligned = parseStateFromParams(new URLSearchParams('w=545-1020'), defaultState());
    expect(nonAligned).toMatchObject({ workStart: 540, workEnd: 1020 });
  });

  it('only restores a pinned time that still fits the schedule', () => {
    expect(
      parseStateFromParams(new URLSearchParams('cities=london&date=2027-01-05&d=60&t=46'), defaultState())
        ?.pinnedStart,
    ).toBe(46);
    expect(
      parseStateFromParams(new URLSearchParams('cities=london&date=2027-01-05&d=60&t=47'), defaultState())
        ?.pinnedStart,
    ).toBeNull();
    expect(
      parseStateFromParams(new URLSearchParams('cities=london&date=2027-01-05&d=60&t=-1'), defaultState())
        ?.pinnedStart,
    ).toBeNull();
    expect(
      parseStateFromParams(new URLSearchParams('cities=london&date=2027-01-05&d=60&t=1.5'), defaultState())
        ?.pinnedStart,
    ).toBeNull();
    expect(
      parseStateFromParams(new URLSearchParams('cities=london&date=2027-01-05&d=60&t=abc'), defaultState())
        ?.pinnedStart,
    ).toBeNull();
  });
});

describe('initial state precedence', () => {
  it('prefers explicit URL state over stored state', () => {
    const stored = 'cities=tokyo&date=2027-02-02&d=30&w=540-1020&t=5';
    const state = resolveInitialState({
      search: '?cities=london,new-york&date=2027-03-03&d=90&w=480-960',
      stored,
      timeZone: 'Asia/Kolkata',
      now: NOW,
    });
    expect(state.cityIds).toEqual(['london', 'new-york']);
    expect(state.date).toBe('2027-03-03');
    expect(state.duration).toBe(90);
    expect(state.workStart).toBe(480);
    expect(state.pinnedStart).toBeNull();
  });

  it('uses stored state when the URL has no planner params', () => {
    const stored = serializeStateToParams({
      ...defaultState(),
      cityIds: ['tokyo', 'london'],
      duration: 45,
      pinnedStart: 10,
    }).toString();
    const state = resolveInitialState({
      search: '?utm_source=newsletter',
      stored,
      timeZone: 'Asia/Kolkata',
      now: NOW,
    });
    expect(state.cityIds).toEqual(['tokyo', 'london']);
    expect(state.duration).toBe(45);
    expect(state.pinnedStart).toBe(10);
  });

  it('falls back to defaults for corrupt stored state', () => {
    const state = resolveInitialState({
      search: '',
      stored: 'cities=bogus&date=garbage&d=oops&w=bad',
      timeZone: 'Asia/Kolkata',
      now: NOW,
    });
    expect(state).toEqual(createDefaultState('Asia/Kolkata', NOW));
  });
});
