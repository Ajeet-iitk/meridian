import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { MeetingSummary, type CopyFeedback } from './components/MeetingSummary';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { SuggestionList } from './components/SuggestionList';
import { TimelineBoard } from './components/TimelineBoard';
import { copyTextToClipboard } from './lib/clipboard';
import type { City } from './lib/cities';
import { getBrowserTimeZone, getCityById, getLocalCity } from './lib/cities';
import { buildInviteText } from './lib/invite';
import {
  buildCityAvailability,
  clampStartSlot,
  findBestWindows,
  getLastStartSlot,
  getMeetingDetails,
} from './lib/planner';
import {
  MAX_CITIES,
  STORAGE_KEY,
  addCityToState,
  getResolvedCities,
  removeCityFromState,
  resolveInitialState,
  serializeStateToParams,
  setAnchorInState,
  setDateInState,
  setDurationInState,
  setWorkHoursInState,
  shiftDateInState,
  type PlannerState,
} from './lib/state';
import {
  DAY_MINUTES,
  SLOT_MINUTES,
  getZonedDateStr,
  getZonedDayInfo,
  isValidDateStr,
} from './lib/time';

function loadInitialState(): PlannerState {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  return resolveInitialState({
    search: window.location.search,
    stored,
    timeZone: getBrowserTimeZone(),
    now: new Date(),
  });
}

function getAnchorCity(state: PlannerState): City {
  return (
    getCityById(state.cityIds[0] ?? '') ??
    getLocalCity(getBrowserTimeZone())
  );
}

function getDayInfoForState(state: PlannerState) {
  return getZonedDayInfo(state.date, getAnchorCity(state).timeZone);
}

export default function App() {
  const [state, setState] = useState<PlannerState>(loadInitialState);
  const [copy, setCopy] = useState<CopyFeedback>({ target: null, ok: true });
  const copyTimer = useRef<number | null>(null);

  const cities = useMemo(() => {
    const resolved = getResolvedCities({ cityIds: state.cityIds } as PlannerState).map(
      (entry) => entry.city,
    );
    return resolved.length > 0 ? resolved : [getLocalCity(getBrowserTimeZone())];
  }, [state.cityIds]);

  const anchor = cities[0] ?? getLocalCity(getBrowserTimeZone());

  const dayInfo = useMemo(
    () => getZonedDayInfo(state.date, anchor.timeZone),
    [state.date, anchor.timeZone],
  );

  const availabilities = useMemo(
    () =>
      cities.map((city) =>
        buildCityAvailability(city.timeZone, dayInfo, state.workStart, state.workEnd),
      ),
    [cities, dayInfo, state.workStart, state.workEnd],
  );

  const timeZones = useMemo(() => cities.map((city) => city.timeZone), [cities]);

  const suggestions = useMemo(
    () =>
      findBestWindows(
        availabilities,
        timeZones,
        dayInfo,
        state.duration,
        state.workStart,
        state.workEnd,
        3,
      ),
    [availabilities, timeZones, dayInfo, state.duration, state.workStart, state.workEnd],
  );

  const lastStart = useMemo(
    () => getLastStartSlot(dayInfo, state.duration),
    [dayInfo, state.duration],
  );
  const hasValidDay = dayInfo.slots > 0 && lastStart >= 0;

  const autoStart = suggestions[0]?.startSlot ?? 0;
  const effectiveStart = hasValidDay
    ? state.pinnedStart !== null
      ? clampStartSlot(state.pinnedStart, dayInfo, state.duration)
      : autoStart
    : 0;

  const details = useMemo(
    () =>
      hasValidDay
        ? getMeetingDetails(
            cities,
            availabilities,
            anchor.timeZone,
            dayInfo,
            effectiveStart,
            state.duration,
          )
        : null,
    [hasValidDay, cities, availabilities, anchor.timeZone, dayInfo, effectiveStart, state.duration],
  );

  const isOptimal =
    hasValidDay && suggestions.length > 0 && effectiveStart === suggestions[0]?.startSlot;

  const todayInAnchor = getZonedDateStr(Date.now(), anchor.timeZone);
  const isToday = state.date === todayInAnchor;
  const canAdd = cities.length < MAX_CITIES;

  // Keep the address bar shareable and remember the latest plan locally.
  useEffect(() => {
    const query = serializeStateToParams(state).toString();
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${query}${window.location.hash}`,
      );
    } catch {
      // History updates can be blocked in sandboxed or file:// contexts.
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, query);
    } catch {
      // Private browsing or disabled storage should never break the planner.
    }
  }, [state]);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const handleAddCity = useCallback((city: City) => {
    setState((previous) => addCityToState(previous, city));
  }, []);

  const handleRemoveCity = useCallback((id: string) => {
    setState((previous) => removeCityFromState(previous, id));
  }, []);

  const handleSetAnchor = useCallback((id: string) => {
    setState((previous) => setAnchorInState(previous, id));
  }, []);

  const handleSelectSlot = useCallback((slot: number) => {
    setState((previous) => {
      const info = getDayInfoForState(previous);
      const last = getLastStartSlot(info, previous.duration);
      if (last < 0) return previous;
      const next = Math.min(Math.max(Math.round(slot), 0), last);
      return previous.pinnedStart === next ? previous : { ...previous, pinnedStart: next };
    });
  }, []);

  const handleDateChange = useCallback((date: string) => {
    if (!isValidDateStr(date)) return;
    setState((previous) => {
      const info = getZonedDayInfo(date, getAnchorCity(previous).timeZone);
      return setDateInState(previous, date, info);
    });
  }, []);

  const handleShiftDate = useCallback((days: number) => {
    setState((previous) => shiftDateInState(previous, days));
  }, []);

  const handleToday = useCallback(() => {
    setState((previous) => {
      const today = getZonedDateStr(Date.now(), getAnchorCity(previous).timeZone);
      if (!isValidDateStr(today) || previous.date === today) return previous;
      return setDateInState(
        previous,
        today,
        getZonedDayInfo(today, getAnchorCity(previous).timeZone),
      );
    });
  }, []);

  const handleDurationChange = useCallback((duration: number) => {
    setState((previous) => setDurationInState(previous, duration, getDayInfoForState(previous)));
  }, []);

  const handleWorkStartChange = useCallback((start: number) => {
    setState((previous) => {
      const nextEnd = Math.min(DAY_MINUTES, Math.max(previous.workEnd, start + SLOT_MINUTES));
      return setWorkHoursInState(previous, start, nextEnd);
    });
  }, []);

  const handleWorkEndChange = useCallback((end: number) => {
    setState((previous) => {
      const nextStart =
        end <= previous.workStart ? Math.max(0, end - SLOT_MINUTES) : previous.workStart;
      return setWorkHoursInState(previous, nextStart, end);
    });
  }, []);

  const handleUseBest = useCallback(() => {
    setState((previous) =>
      previous.pinnedStart === null ? previous : { ...previous, pinnedStart: null },
    );
  }, []);

  const handleCopy = useCallback(
    async (target: 'invite' | 'link') => {
      const link = window.location.href;
      const text = target === 'invite' ? (details ? buildInviteText(details, link) : '') : link;
      if (!text) return;

      const ok = await copyTextToClipboard(text);
      setCopy({ target, ok });
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopy({ target: null, ok: true }), 2400);
    },
    [details],
  );

  const handleCopyInvite = useCallback(() => {
    void handleCopy('invite');
  }, [handleCopy]);

  const handleCopyLink = useCallback(() => {
    void handleCopy('link');
  }, [handleCopy]);

  return (
    <div className="app">
      <div className="ambient ambient--one" aria-hidden="true" />
      <div className="ambient ambient--two" aria-hidden="true" />

      <SiteHeader />

      <main>
        <Hero />

        <section className="workspace" aria-label="Meeting planner">
          <div className="workspace-controls">
            <ControlDock
              date={state.date}
              duration={state.duration}
              workStart={state.workStart}
              workEnd={state.workEnd}
              isToday={isToday}
              onDateChange={handleDateChange}
              onShiftDate={handleShiftDate}
              onToday={handleToday}
              onDurationChange={handleDurationChange}
              onWorkStartChange={handleWorkStartChange}
              onWorkEndChange={handleWorkEndChange}
            />
          </div>

          <TimelineBoard
            anchor={anchor}
            cities={cities}
            date={state.date}
            dayInfo={dayInfo}
            availabilities={availabilities}
            selected={details}
            effectiveStart={effectiveStart}
            duration={state.duration}
            maxCities={MAX_CITIES}
            canAdd={canAdd}
            onAddCity={handleAddCity}
            onRemoveCity={handleRemoveCity}
            onSetAnchor={handleSetAnchor}
            onSelectSlot={handleSelectSlot}
            onShiftDate={handleShiftDate}
            onToday={handleToday}
          />

          <div className="insights">
            <MeetingSummary
              details={details}
              anchor={anchor}
              date={state.date}
              isOptimal={isOptimal}
              copy={copy}
              onCopyInvite={handleCopyInvite}
              onCopyLink={handleCopyLink}
              onUseBest={handleUseBest}
            />
            <SuggestionList
              suggestions={suggestions}
              cities={cities}
              anchor={anchor}
              dayInfo={dayInfo}
              duration={state.duration}
              workStart={state.workStart}
              workEnd={state.workEnd}
              selectedStart={effectiveStart}
              onSelect={handleSelectSlot}
            />
          </div>
        </section>

        <HowItWorks />
      </main>

      <SiteFooter />
    </div>
  );
}
