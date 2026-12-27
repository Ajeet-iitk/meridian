import type { City } from '../lib/cities';
import { formatDurationShort, formatWorkHours } from '../lib/invite';
import type { ScoredWindow } from '../lib/planner';
import { SLOT_MS, formatTime, type ZonedDayInfo } from '../lib/time';
import { CheckIcon, InfoIcon } from './Icons';

interface SuggestionListProps {
  suggestions: ScoredWindow[];
  cities: City[];
  anchor: City;
  dayInfo: ZonedDayInfo;
  duration: number;
  workStart: number;
  workEnd: number;
  selectedStart: number;
  onSelect: (slot: number) => void;
}

function scoreHeadline(window: ScoredWindow, total: number): string {
  if (window.fullCount === total) return total === 1 ? 'In work hours' : 'Full overlap';
  if (window.fullCount === 0) return 'Closest fit';
  return `${window.fullCount} of ${total} free`;
}

function scoreDetail(window: ScoredWindow): string {
  // Keep the inline breakdown short enough for compact cards. When someone is
  // only partly free, the dots carry the remaining statuses.
  if (window.partialCount > 0) {
    return `${window.fullCount} full · ${window.partialCount} partly`;
  }
  return `${window.fullCount} full · ${window.offCount} off`;
}

export function SuggestionList({
  suggestions,
  cities,
  anchor,
  dayInfo,
  duration,
  workStart,
  workEnd,
  selectedStart,
  onSelect,
}: SuggestionListProps) {
  const total = cities.length;

  return (
    <section className="suggestions-card" aria-labelledby="suggestions-title">
      <div className="suggestions-head">
        <div>
          <p className="eyebrow eyebrow--ink">Smart suggestions</p>
          <h2 className="section-title suggestions-title" id="suggestions-title">
            Where the day lines up.
          </h2>
        </div>
        <span className="count-pill">
          {suggestions.length} {suggestions.length === 1 ? 'window' : 'windows'}
        </span>
      </div>

      {suggestions.length === 0 ? (
        <p className="suggestions-empty">
          No window fits a {formatDurationShort(duration)} meeting on this date. Try a shorter
          meeting or another day.
        </p>
      ) : (
        <div className={`suggestions-grid suggestions-grid--${Math.min(suggestions.length, 3)}`}>
          {suggestions.map((window, index) => {
            const startMs = dayInfo.startMs + window.startSlot * SLOT_MS;
            const endMs = startMs + duration * 60_000;
            const startLabel = formatTime(startMs, anchor.timeZone);
            const endLabel = formatTime(endMs, anchor.timeZone);
            const endsAtMidnight = endMs >= dayInfo.endMs;
            const isSelected = window.startSlot === selectedStart;
            const isTop = index === 0;
            const rankLabel = isTop ? 'Top pick' : `Option ${index + 1}`;

            return (
              <button
                key={`${window.startSlot}-${window.neededSlots}`}
                type="button"
                className={`suggestion${isTop ? ' suggestion--top' : ''}${
                  isSelected ? ' is-selected' : ''
                }`}
                aria-pressed={isSelected}
                onClick={() => onSelect(window.startSlot)}
              >
                <span className="suggestion-top">
                  <span className="suggestion-rank">{rankLabel}</span>
                  <span className="suggestion-score">{scoreHeadline(window, total)}</span>
                </span>

                <span className="suggestion-time">
                  <span>{startLabel}</span>
                  <span className="suggestion-arrow" aria-hidden="true">
                    →
                  </span>
                  <span>
                    {endLabel}
                    {endsAtMidnight ? <sup className="next-day">+1</sup> : null}
                  </span>
                </span>

                <span className="suggestion-place">
                  {anchor.name} time
                  {' '}
                  <span className="dot-sep" aria-hidden="true">
                    ·
                  </span>{' '}
                  {formatDurationShort(duration)}
                </span>

                <span className="suggestion-bottom">
                  <span className="suggestion-dots" aria-hidden="true">
                    {window.cityWorkSlots.map((workSlots, cityIndex) => {
                      const city = cities[cityIndex];
                      if (!city) return null;
                      const ratio = workSlots / window.neededSlots;
                      const state = ratio === 1 ? 'work' : ratio > 0 ? 'partial' : 'off';
                      return (
                        <span
                          key={city.id}
                          className={`mini-dot mini-dot--${state}`}
                          title={`${city.name}: ${
                            state === 'work'
                              ? 'inside work hours'
                              : state === 'partial'
                                ? 'partly inside work hours'
                                : 'outside work hours'
                          }`}
                        />
                      );
                    })}
                  </span>
                  <span className="suggestion-detail">{scoreDetail(window)}</span>
                  <span className="suggestion-check" aria-hidden="true">
                    <CheckIcon />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <p className="suggestions-note">
        <InfoIcon />
        <span>
          Ranked by how many people are fully inside your work hours ({formatWorkHours(workStart, workEnd)}
          ). Pick a card to load it onto the board — or drag anywhere on the grid for a custom slot.
        </span>
      </p>
    </section>
  );
}
