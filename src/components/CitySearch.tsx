import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import type { City } from '../lib/cities';
import {
  getCityTone,
  getCountryCode,
  getPopularPlaces,
  searchPlaces,
} from '../lib/cities';
import { useNow } from '../hooks/useNow';
import { formatTime, formatUtcOffset, getTimeZoneOffsetMinutes } from '../lib/time';
import { CloseIcon, SearchIcon } from './Icons';

interface CitySearchProps {
  existingTimeZones: Set<string>;
  canAdd: boolean;
  maxCities: number;
  onAdd: (city: City) => void;
}

export function CitySearch({ existingTimeZones, canAdd, maxCities, onAdd }: CitySearchProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const rawId = useId();
  const baseId = useMemo(() => `city-search-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);
  const listboxId = `${baseId}-listbox`;
  const now = useNow(30_000);

  const trimmedQuery = query.trim();
  const results = useMemo(
    () =>
      trimmedQuery
        ? searchPlaces(trimmedQuery, existingTimeZones, 7)
        : getPopularPlaces(existingTimeZones, 6),
    [trimmedQuery, existingTimeZones],
  );

  const safeActive = results.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), results.length - 1);
  const activeOptionId = safeActive >= 0 ? `${baseId}-option-${safeActive}` : undefined;
  const showPanel = open && canAdd;

  // activeIndex is reset explicitly in every handler that changes the query or
  // opens the list. Doing it in an effect would race fast typists: a key press
  // could be overwritten by the effect from the keystroke just before it.
  useEffect(() => {
    if (!showPanel) return;
    const handleOutside = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [showPanel]);

  useEffect(() => {
    if (!showPanel || safeActive < 0) return;
    const active = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [showPanel, safeActive, results]);

  const choose = (place: City) => {
    onAdd(place);
    setQuery('');
    setOpen(false);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.currentTarget.value);
    setOpen(true);
    setActiveIndex(0);
  };

  const clearQuery = () => {
    setQuery('');
    setOpen(true);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!canAdd) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (results.length > 0) setActiveIndex((safeActive + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      if (!open) return;
      event.preventDefault();
      if (results.length > 0) setActiveIndex((safeActive - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      if (open && safeActive >= 0) {
        const place = results[safeActive];
        if (place) {
          event.preventDefault();
          choose(place);
        }
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className={`city-search${canAdd ? '' : ' is-disabled'}`} ref={wrapperRef}>
      <div className="search-field">
        <SearchIcon className="search-field-icon" />
        <input
          ref={inputRef}
          className="search-input"
          type="text"
          role="combobox"
          aria-label="Add a city or time zone"
          aria-expanded={showPanel}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel ? activeOptionId : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          placeholder={canAdd ? 'Add a city or time zone…' : `${maxCities} cities is the limit`}
          value={query}
          disabled={!canAdd}
          title={canAdd ? undefined : `Remove a city to add another (limit ${maxCities})`}
          onChange={handleChange}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(0);
          }}
          onClick={() => {
            if (canAdd) {
              setOpen(true);
              setActiveIndex(0);
            }
          }}
          onKeyDown={handleKeyDown}
        />
        {query && canAdd ? (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onMouseDown={(event) => event.preventDefault()}
            onClick={clearQuery}
          >
            <CloseIcon />
          </button>
        ) : null}
      </div>

      {showPanel ? (
        <div className="search-panel">
          <div className="search-panel-head">
            <span>{trimmedQuery ? 'Matches' : 'Popular cities'}</span>
            <span className="search-panel-hint">
              {results.length > 0 ? 'Press Enter to add' : ''}
            </span>
          </div>

          {results.length > 0 ? (
            <ul
              className="search-results"
              id={listboxId}
              ref={listRef}
              role="listbox"
              aria-label={trimmedQuery ? 'Matching cities and time zones' : 'Popular cities'}
            >
              {results.map((place, index) => {
                const isActive = index === safeActive;
                return (
                  <li
                    key={place.id}
                    id={`${baseId}-option-${index}`}
                    role="option"
                    aria-selected={isActive}
                    className={`search-option${isActive ? ' is-active' : ''}`}
                    onMouseDown={(event) => event.preventDefault()}
                    // Highlight on genuine pointer movement only. A stationary
                    // mouse can end up over an option when the list scrolls, and
                    // that must not steal the keyboard selection.
                    onPointerMove={(event) => {
                      if (
                        event.pointerType !== 'touch' &&
                        (event.movementX !== 0 || event.movementY !== 0)
                      ) {
                        setActiveIndex(index);
                      }
                    }}
                    onClick={() => choose(place)}
                  >
                    <span
                      className={`city-stamp city-stamp--sm tone-${getCityTone(place.id)}`}
                      aria-hidden="true"
                    >
                      {getCountryCode(place.flag)}
                    </span>
                    <span className="option-text">
                      <span className="option-name">{place.name}</span>
                      <span className="option-sub">
                        {place.isGeneric ? place.timeZone : place.country}
                      </span>
                    </span>
                    <span className="option-clock">
                      <span className="option-time">{formatTime(now, place.timeZone)}</span>
                      <span className="option-offset">
                        {formatUtcOffset(getTimeZoneOffsetMinutes(now, place.timeZone))}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="search-empty">
              {trimmedQuery
                ? `No new city or time zone matches “${trimmedQuery}”. Try a nearby hub or an IANA zone name.`
                : 'Every city in this list is already on your board. Search for another city or time zone.'}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
