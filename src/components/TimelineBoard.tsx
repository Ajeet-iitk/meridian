import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { City } from '../lib/cities';
import { getCityTone, getCountryCode } from '../lib/cities';
import {
  SLOT_MINUTES,
  SLOT_MS,
  formatDateHeadline,
  formatDateShort,
  formatTime,
  formatUtcOffset,
  getTimeZoneOffsetMinutes,
  getZonedDateStr,
  type ZonedDayInfo,
} from '../lib/time';
import {
  getLastStartSlot,
  type MeetingDetails,
  type SlotAvailability,
} from '../lib/planner';
import { useNow } from '../hooks/useNow';
import { CitySearch } from './CitySearch';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  GlobeIcon,
  PointerIcon,
  StarIcon,
} from './Icons';

interface TimelineBoardProps {
  anchor: City;
  cities: City[];
  date: string;
  dayInfo: ZonedDayInfo;
  availabilities: SlotAvailability[][];
  selected: MeetingDetails | null;
  effectiveStart: number;
  duration: number;
  maxCities: number;
  canAdd: boolean;
  onAddCity: (city: City) => void;
  onRemoveCity: (id: string) => void;
  onSetAnchor: (id: string) => void;
  onSelectSlot: (slot: number) => void;
  onShiftDate: (days: number) => void;
  onToday: () => void;
}

const TimelineCells = memo(function TimelineCells({
  availabilities,
  slots,
}: {
  availabilities: SlotAvailability[][];
  slots: number;
}) {
  return (
    <>
      {availabilities.map((row, rowIndex) => (
        <div className="track-row" key={rowIndex}>
          {Array.from({ length: slots }, (_, slotIndex) => {
            const availability = row[slotIndex] ?? 'off';
            return (
              <div className={`slot slot--${availability}`} key={slotIndex}>
                <span className="slot-fill" />
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
});

function NowMarker({
  date,
  timeZone,
  dayInfo,
}: {
  date: string;
  timeZone: string;
  dayInfo: ZonedDayInfo;
}) {
  const now = useNow(30_000);
  if (dayInfo.slots === 0 || dayInfo.endMs <= dayInfo.startMs) return null;
  if (getZonedDateStr(now, timeZone) !== date) return null;
  const ratio = (now - dayInfo.startMs) / (dayInfo.endMs - dayInfo.startMs);
  if (!(ratio >= 0 && ratio < 1)) return null;

  return (
    <div
      className={`now-line${ratio > 0.86 ? ' now-line--flip' : ''}`}
      style={{ left: `${ratio * 100}%` }}
      aria-hidden="true"
    >
      <span className="now-tag">Now</span>
    </div>
  );
}

export function TimelineBoard({
  anchor,
  cities,
  date,
  dayInfo,
  availabilities,
  selected,
  effectiveStart,
  duration,
  maxCities,
  canAdd,
  onAddCity,
  onRemoveCity,
  onSetAnchor,
  onSelectSlot,
  onShiftDate,
  onToday,
}: TimelineBoardProps) {
  const slots = dayInfo.slots;
  const lastStart = slots > 0 ? getLastStartSlot(dayInfo, duration) : -1;
  const hasTimeline = slots > 0 && lastStart >= 0;
  const existingTimeZones = useMemo(
    () => new Set(cities.map((city) => city.timeZone)),
    [cities],
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef(false);
  const touchRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);

  useEffect(() => {
    const stopDragging = () => {
      dragRef.current = false;
    };
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
    return () => {
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
    };
  }, []);

  useEffect(() => {
    // A different day or duration means the old hover column no longer applies.
    setHoverSlot(null);
  }, [date, anchor.timeZone, duration, slots]);

  // On narrow screens the timeline scrolls sideways. Keep the selected window
  // in view when the day changes or another suggestion is picked.
  const neededSlots = duration / SLOT_MINUTES;
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || slots <= 0) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 0) return;
    const centerX = ((effectiveStart + neededSlots / 2) / slots) * scroller.scrollWidth;
    const margin = scroller.clientWidth * 0.16;
    if (
      centerX < scroller.scrollLeft + margin ||
      centerX > scroller.scrollLeft + scroller.clientWidth - margin
    ) {
      scroller.scrollLeft = Math.max(0, Math.min(maxScroll, centerX - scroller.clientWidth / 2));
    }
  }, [effectiveStart, neededSlots, slots, date, anchor.timeZone]);

  const anchorOffset = getTimeZoneOffsetMinutes(
    dayInfo.startMs + Math.min(12 * 3_600_000, Math.max(0, dayInfo.endMs - dayInfo.startMs) / 2),
    anchor.timeZone,
  );

  const selectionStart = effectiveStart;
  const selectionEnd = effectiveStart + duration / SLOT_MINUTES;
  const hourCount = Math.ceil(Math.max(slots, 1) / 2);

  const hours = Array.from({ length: hourCount }, (_, hourIndex) => {
    const startSlot = hourIndex * 2;
    const span = Math.max(1, Math.min(2, slots - startSlot));
    return {
      startSlot,
      span,
      label: formatTime(dayInfo.startMs + startSlot * SLOT_MS, anchor.timeZone),
      selected: hasTimeline && selectionStart < startSlot + span && selectionEnd > startSlot,
      hovered: hoverSlot !== null && hoverSlot >= startSlot && hoverSlot < startSlot + span,
    };
  });

  const getPointerPosition = (clientX: number): { slot: number; inside: boolean } | null => {
    const node = trackRef.current;
    if (!node || slots <= 0) return null;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = (clientX - rect.left) / rect.width;
    const bounded = Math.min(Math.max(ratio, 0), 0.999999);
    return {
      slot: Math.floor(bounded * slots),
      inside: ratio >= 0 && ratio <= 1,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasTimeline) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    // Touch and pen stay native: a tap selects a slot and a swipe scrolls the
    // page or the timeline. Mouse pointers can click and drag across the grid.
    if (event.pointerType !== 'mouse') {
      touchRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }

    const position = getPointerPosition(event.clientX);
    if (!position) return;

    event.currentTarget.focus({ preventScroll: true });
    dragRef.current = true;
    event.preventDefault();
    onSelectSlot(position.slot);
    setHoverSlot(position.slot);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!hasTimeline) return;

    if (event.pointerType !== 'mouse') {
      const start = touchRef.current;
      if (start && (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10)) {
        touchRef.current = null;
      }
      return;
    }

    if (dragRef.current && (event.buttons & 1) === 0) dragRef.current = false;
    const position = getPointerPosition(event.clientX);
    if (!position) return;

    if (dragRef.current) {
      onSelectSlot(position.slot);
      setHoverSlot(position.slot);
    } else {
      setHoverSlot(position.inside ? position.slot : null);
    }
  };

  const handlePointerLeave = () => {
    if (!dragRef.current) setHoverSlot(null);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') {
      dragRef.current = false;
      const position = getPointerPosition(event.clientX);
      setHoverSlot(position?.inside ? position.slot : null);
      return;
    }

    const start = touchRef.current;
    touchRef.current = null;
    setHoverSlot(null);
    if (
      !start ||
      start.id !== event.pointerId ||
      Math.abs(event.clientX - start.x) > 10 ||
      Math.abs(event.clientY - start.y) > 10
    ) {
      return;
    }

    const position = getPointerPosition(event.clientX);
    if (!position) return;
    event.currentTarget.focus({ preventScroll: true });
    onSelectSlot(position.slot);
  };

  const handlePointerCancel = () => {
    dragRef.current = false;
    touchRef.current = null;
    setHoverSlot(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasTimeline) return;
    let next = effectiveStart;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += 1;
    else if (event.key === 'PageUp') next -= 4;
    else if (event.key === 'PageDown') next += 4;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = lastStart;
    else return;

    event.preventDefault();
    onSelectSlot(next);
  };

  const sliderValueText = selected
    ? `${formatTime(selected.startMs, anchor.timeZone)} to ${formatTime(
        selected.endMs,
        anchor.timeZone,
      )} ${anchor.name} time. ${selected.fullCount} of ${cities.length} cities fully inside work hours.`
    : 'No valid time on this date';

  return (
    <section className="board" aria-labelledby="board-date">
      <div className="board-top">
        <div className="board-heading">
          <p className="board-kicker">Planning board</p>
          <h2 className="board-date" id="board-date">
            {formatDateHeadline(date)}
          </h2>
          <p className="board-meta">
            <span className="anchor-chip">
              <StarIcon filled />
              Anchor
            </span>
            <span>
              All times in {anchor.name} · {formatUtcOffset(anchorOffset)}
            </span>
          </p>
        </div>

        <CitySearch
          existingTimeZones={existingTimeZones}
          canAdd={canAdd}
          maxCities={maxCities}
          onAdd={onAddCity}
        />
      </div>

      {hasTimeline ? (
        <>
          <div className="timeline-frame">
            <div className="timeline-fixed">
              <div className="corner" aria-hidden="true">
                <span>Local time</span>
              </div>
              <div className="labels">
                {cities.map((city, index) => {
                  const isAnchor = index === 0;
                  return (
                    <div
                      className={`city-label${isAnchor ? ' is-anchor' : ''}`}
                      key={city.id}
                    >
                      <span
                        className={`city-stamp city-stamp--board tone-${getCityTone(city.id)}`}
                        aria-hidden="true"
                      >
                        {getCountryCode(city.flag)}
                      </span>
                      <span className="city-label-text">
                        <span className="city-label-name" title={`${city.name}, ${city.country}`}>
                          {city.name}
                        </span>
                        <span className="city-label-meta">
                          {city.isGeneric
                            ? city.timeZone
                            : city.country === 'United Arab Emirates'
                              ? 'UAE'
                              : city.country}
                        </span>
                      </span>
                      <span className="city-label-actions">
                        <button
                          type="button"
                          className={`label-button label-button--star${
                            isAnchor ? ' is-active' : ''
                          }`}
                          onClick={() => onSetAnchor(city.id)}
                          disabled={isAnchor}
                          aria-label={
                            isAnchor
                              ? `${city.name} is the anchor city`
                              : `Make ${city.name} the anchor city`
                          }
                          title={isAnchor ? 'Anchor city' : `Use ${city.name} as anchor`}
                        >
                          <StarIcon filled={isAnchor} />
                        </button>
                        <button
                          type="button"
                          className="label-button label-button--remove"
                          onClick={() => onRemoveCity(city.id)}
                          disabled={cities.length <= 1}
                          aria-label={`Remove ${city.name}`}
                          title={
                            cities.length <= 1 ? 'Keep at least one city' : `Remove ${city.name}`
                          }
                        >
                          <CloseIcon />
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="timeline-scroll" ref={scrollRef}>
              <div
                className="timeline-inner"
                style={{ '--slots': slots } as CSSProperties}
              >
                <div className="axis" aria-hidden="true">
                  {hours.map((hour) => (
                    <span
                      key={hour.startSlot}
                      className={`axis-hour${hour.selected ? ' is-selected' : ''}${
                        hour.hovered ? ' is-hovered' : ''
                      }`}
                      style={{ gridColumn: `${hour.startSlot + 1} / span ${hour.span}` }}
                    >
                      {hour.label}
                    </span>
                  ))}
                </div>

                <div
                  className="track"
                  ref={trackRef}
                  role="slider"
                  tabIndex={0}
                  aria-label={`Meeting start time in ${anchor.name}`}
                  aria-orientation="horizontal"
                  aria-valuemin={0}
                  aria-valuemax={Math.max(lastStart, 0)}
                  aria-valuenow={Math.min(Math.max(effectiveStart, 0), Math.max(lastStart, 0))}
                  aria-valuetext={sliderValueText}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerLeave={handlePointerLeave}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  onKeyDown={handleKeyDown}
                >
                  <TimelineCells availabilities={availabilities} slots={slots} />

                  {hoverSlot !== null ? (
                    <div
                      className="hover-column"
                      style={{
                        left: `calc(${(hoverSlot / slots) * 100}% + 1px)`,
                        width: `calc(${100 / slots}% - 2px)`,
                      }}
                      aria-hidden="true"
                    />
                  ) : null}

                  <div
                    className="selection-band"
                    style={{
                      left: `calc(${(effectiveStart / slots) * 100}% + 1px)`,
                      width: `calc(${((duration / SLOT_MINUTES) / slots) * 100}% - 2px)`,
                    }}
                    aria-hidden="true"
                  >
                    <span className="selection-knob selection-knob--start" />
                    <span className="selection-knob selection-knob--end" />
                  </div>

                  <NowMarker date={date} timeZone={anchor.timeZone} dayInfo={dayInfo} />
                </div>
              </div>
            </div>
          </div>

          <div className="board-legend">
            <div className="legend-items">
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--work" aria-hidden="true" />
                In work hours
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--off" aria-hidden="true" />
                Off hours
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--sleep" aria-hidden="true" />
                Asleep
              </span>
            </div>
            <p className="board-hint">
              <PointerIcon />
              <span>Click or drag across the grid</span>
              <span className="hint-sep" aria-hidden="true">
                ·
              </span>
              <span className="hint-keys">
                <kbd>←</kbd>
                <kbd>→</kbd>
                fine-tune
              </span>
            </p>
          </div>
        </>
      ) : (
        <div className="timeline-empty">
          <span className="empty-icon" aria-hidden="true">
            <GlobeIcon />
          </span>
          <h3>
            {formatDateShort(date)} was skipped in {anchor.name}.
          </h3>
          <p>
            This calendar date never happened there — the clock jumped straight to the next
            day. Pick a neighbouring date to keep planning.
          </p>
          <div className="empty-actions">
            <button type="button" className="btn btn--light" onClick={() => onShiftDate(-1)}>
              <ChevronLeftIcon />
              Previous day
            </button>
            <button type="button" className="btn btn--outline-light" onClick={onToday}>
              Jump to today
            </button>
            <button type="button" className="btn btn--light" onClick={() => onShiftDate(1)}>
              Next day
              <ChevronRightIcon />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
