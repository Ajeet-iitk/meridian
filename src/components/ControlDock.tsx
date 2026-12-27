import type { ChangeEvent } from 'react';
import { formatDurationShort } from '../lib/invite';
import {
  DURATION_OPTIONS,
  workHourOptions,
} from '../lib/state';
import { formatMinuteOfDay, isValidDateStr, MAX_DATE, MIN_DATE } from '../lib/time';
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
} from './Icons';

const HOUR_OPTIONS = workHourOptions();

interface ControlDockProps {
  date: string;
  duration: number;
  workStart: number;
  workEnd: number;
  isToday: boolean;
  onDateChange: (date: string) => void;
  onShiftDate: (days: number) => void;
  onToday: () => void;
  onDurationChange: (duration: number) => void;
  onWorkStartChange: (start: number) => void;
  onWorkEndChange: (end: number) => void;
}

export function ControlDock({
  date,
  duration,
  workStart,
  workEnd,
  isToday,
  onDateChange,
  onShiftDate,
  onToday,
  onDurationChange,
  onWorkStartChange,
  onWorkEndChange,
}: ControlDockProps) {
  const canGoBack = date > MIN_DATE;
  const canGoForward = date < MAX_DATE;

  const handleDateInput = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.value;
    if (!isValidDateStr(value)) {
      // Keep the visible value in sync when the field is cleared or out of range.
      event.currentTarget.value = date;
      return;
    }
    onDateChange(value);
  };

  return (
    <section className="control-dock" id="planner" aria-label="Meeting preferences">
      <div className="control-group" role="group" aria-labelledby="control-date-label">
        <span className="control-label" id="control-date-label">
          <CalendarIcon />
          Date <span className="control-label-note">anchor time</span>
        </span>
        <div className="date-controls">
          <button
            type="button"
            className="icon-button"
            onClick={() => onShiftDate(-1)}
            disabled={!canGoBack}
            aria-label="Previous day"
            title="Previous day"
          >
            <ChevronLeftIcon />
          </button>
          <input
            className="date-input"
            type="date"
            value={date}
            min={MIN_DATE}
            max={MAX_DATE}
            onChange={handleDateInput}
            aria-label="Meeting date in the anchor time zone"
          />
          <button
            type="button"
            className="icon-button"
            onClick={() => onShiftDate(1)}
            disabled={!canGoForward}
            aria-label="Next day"
            title="Next day"
          >
            <ChevronRightIcon />
          </button>
          <button
            type="button"
            className="today-button"
            onClick={onToday}
            disabled={isToday}
            title={isToday ? 'Showing today' : 'Jump to today'}
          >
            Today
          </button>
        </div>
      </div>

      <span className="dock-divider" aria-hidden="true" />

      <div className="control-group" role="group" aria-labelledby="control-duration-label">
        <span className="control-label" id="control-duration-label">
          <ClockIcon />
          Meeting length
        </span>
        <div className="segment-control">
          {DURATION_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={`segment-button${duration === option ? ' is-active' : ''}`}
              aria-pressed={duration === option}
              onClick={() => onDurationChange(option)}
            >
              {formatDurationShort(option)}
            </button>
          ))}
        </div>
      </div>

      <span className="dock-divider" aria-hidden="true" />

      <div className="control-group control-group--work" role="group" aria-labelledby="control-work-label">
        <span className="control-label" id="control-work-label">
          <span className="work-sun" aria-hidden="true" />
          Work hours
        </span>
        <div className="work-controls">
          <span className="select-wrap">
            <select
              aria-label="Workday start time"
              value={workStart}
              onChange={(event) => onWorkStartChange(Number(event.currentTarget.value))}
            >
              {HOUR_OPTIONS.start.map((minute) => (
                <option key={minute} value={minute}>
                  {formatMinuteOfDay(minute)}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="select-chevron" />
          </span>
          <span className="work-dash" aria-hidden="true">
            to
          </span>
          <span className="select-wrap">
            <select
              aria-label="Workday end time"
              value={workEnd}
              onChange={(event) => onWorkEndChange(Number(event.currentTarget.value))}
            >
              {HOUR_OPTIONS.end.map((minute) => (
                <option key={minute} value={minute}>
                  {formatMinuteOfDay(minute)}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="select-chevron" />
          </span>
        </div>
      </div>
    </section>
  );
}
