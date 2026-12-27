import { describe, expect, it } from 'vitest';
import {
  CITIES,
  getBrowserTimeZone,
  getCityById,
  getCityTone,
  getCountryCode,
  getDefaultCityIds,
  getLocalCity,
  getPopularPlaces,
  normalizeText,
  searchPlaces,
  timeZonePlace,
} from './cities';
import { isValidTimeZone } from './time';

describe('city dataset', () => {
  it('has unique ids and valid IANA time zones', () => {
    const ids = new Set<string>();
    for (const item of CITIES) {
      expect(ids.has(item.id), `duplicate id ${item.id}`).toBe(false);
      ids.add(item.id);
      expect(isValidTimeZone(item.timeZone), `invalid zone for ${item.name}: ${item.timeZone}`).toBe(
        true,
      );
      expect(item.name.length).toBeGreaterThan(1);
      expect(item.country.length).toBeGreaterThan(1);
    }
    expect(CITIES.length).toBeGreaterThan(100);
  });

  it('keeps the curated list sorted by name', () => {
    const names = CITIES.map((item) => item.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  it('resolves curated places and arbitrary valid IANA zones', () => {
    expect(getCityById('new-york')?.timeZone).toBe('America/New_York');
    expect(getCityById('bengaluru')?.aliases).toContain('Bangalore');
    const nuuk = getCityById('tz:America/Nuuk');
    expect(nuuk).toMatchObject({
      id: 'tz:America/Nuuk',
      name: 'Nuuk',
      country: 'Time zone',
      timeZone: 'America/Nuuk',
      isGeneric: true,
    });
    expect(getCityById('tz:Not/AZone')).toBeNull();
    expect(getCityById('atlantis')).toBeNull();
    expect(getCityById('tz:')).toBeNull();
    expect(timeZonePlace('Asia/Kathmandu').name).toBe('Kathmandu');
  });

  it('normalizes accents and punctuation', () => {
    expect(normalizeText('São Paulo')).toBe('sao paulo');
    expect(normalizeText('  Washington, D.C. ')).toBe('washington d c');
    expect(normalizeText('Zürich')).toBe('zurich');
  });

  it('derives crisp region codes and stable colour tones', () => {
    expect(getCountryCode('🇮🇳')).toBe('IN');
    expect(getCountryCode('🇬🇧')).toBe('GB');
    expect(getCountryCode('🇦🇪')).toBe('AE');
    expect(getCountryCode('🌐')).toBe('TZ');
    expect(getCountryCode('')).toBe('TZ');
    expect(getCountryCode('🇭🇰')).toBe('HK');
    const tones = ['bengaluru', 'london', 'new-york', 'dubai'].map(getCityTone);
    for (const tone of tones) {
      expect(tone).toBeGreaterThanOrEqual(0);
      expect(tone).toBeLessThan(6);
    }
    expect(getCityTone('bengaluru')).toBe(getCityTone('bengaluru'));
  });
});

describe('defaults and local city', () => {
  it('picks sensible local anchors for major zones', () => {
    expect(getLocalCity('Asia/Kolkata').id).toBe('bengaluru');
    expect(getLocalCity('America/New_York').id).toBe('new-york');
    expect(getLocalCity('Europe/London').id).toBe('london');
    expect(getLocalCity('America/Los_Angeles').id).toBe('san-francisco');
    expect(getLocalCity('Australia/Sydney').id).toBe('sydney');
  });

  it('falls back to a generic place for unknown IANA zones', () => {
    expect(getLocalCity('America/Indiana/Indianapolis').id).toBe('tz:America/Indiana/Indianapolis');
    expect(getLocalCity('Invalid/Zone').id).toBe('london');
  });

  it('builds a four-city default spread with distinct time zones', () => {
    const india = getDefaultCityIds('Asia/Kolkata');
    expect(india).toEqual(['bengaluru', 'london', 'new-york', 'dubai']);

    const london = getDefaultCityIds('Europe/London');
    expect(london[0]).toBe('london');
    expect(london).toHaveLength(4);
    expect(new Set(london).size).toBe(4);

    for (const zone of ['Asia/Kolkata', 'America/New_York', 'Europe/Berlin', 'Asia/Tokyo', 'Pacific/Auckland']) {
      const ids = getDefaultCityIds(zone);
      const zones = ids.map((id) => getCityById(id)?.timeZone);
      expect(new Set(zones).size).toBe(4);
      expect(zones).toContain(zone);
    }

    expect(getDefaultCityIds('America/Indiana/Indianapolis')[0]).toBe(
      'tz:America/Indiana/Indianapolis',
    );
  });

  it('has a usable browser zone even in a bare test environment', () => {
    expect(typeof getBrowserTimeZone()).toBe('string');
    expect(getBrowserTimeZone().length).toBeGreaterThan(0);
  });
});

describe('search', () => {
  it('returns popular places that are not already on the board', () => {
    const popular = getPopularPlaces(['Europe/London', 'America/New_York']);
    expect(popular).toHaveLength(6);
    expect(popular.some((place) => place.timeZone === 'Europe/London')).toBe(false);
    expect(popular.some((place) => place.timeZone === 'America/New_York')).toBe(false);
    expect(popular[0]?.id).toBe('san-francisco');
  });

  it('matches names, aliases, countries and time zones', () => {
    expect(searchPlaces('bengaluru', [])[0]?.id).toBe('bengaluru');
    expect(searchPlaces('bangalore', [])[0]?.id).toBe('bengaluru');
    expect(searchPlaces('BLR', [])[0]?.id).toBe('bengaluru');
    expect(searchPlaces('nyc', [])[0]?.id).toBe('new-york');
    expect(searchPlaces('sao paulo', [])[0]?.id).toBe('sao-paulo');
    expect(searchPlaces('zurich', [])[0]?.id).toBe('zurich');
    expect(searchPlaces('delhi', [])[0]?.id).toBe('new-delhi');
    expect(searchPlaces('japan', [])[0]?.name).toBe('Osaka');
    expect(searchPlaces('germany', []).map((item) => item.name)).toEqual(
      expect.arrayContaining(['Berlin', 'Frankfurt', 'Hamburg']),
    );
    expect(searchPlaces('asia kolkata', []).map((item) => item.name)).toEqual(
      expect.arrayContaining(['Bengaluru', 'Mumbai']),
    );
  });

  it('ranks exact and prefix matches above loose matches', () => {
    const result = searchPlaces('san', []);
    expect(result[0]?.name).toBe('San Diego');
    expect(result.slice(0, 4).every((item) => item.name.startsWith('San'))).toBe(true);
  });

  it('excludes time zones already on the board', () => {
    const result = searchPlaces('india', ['Asia/Kolkata']);
    expect(result.every((item) => item.timeZone !== 'Asia/Kolkata')).toBe(true);
    expect(searchPlaces('mumbai', ['Asia/Kolkata'])).toEqual([]);
  });

  it('ignores empty queries', () => {
    expect(searchPlaces('', [])).toEqual([]);
    expect(searchPlaces('   ', [])).toEqual([]);
  });

  it('offers generic IANA zones for places outside the curated list', () => {
    const iceland = searchPlaces('reykjavik', []);
    expect(iceland[0]?.id).toBe('reykjavik');

    const longyearbyen = searchPlaces('longyearbyen', []);
    expect(longyearbyen[0]).toMatchObject({
      id: 'tz:Arctic/Longyearbyen',
      isGeneric: true,
      name: 'Longyearbyen',
      country: 'Time zone',
    });
  });

  it('finds Nuuk under its modern zone name even on older ICU data', () => {
    const nuuk = searchPlaces('nuuk', []);
    expect(nuuk[0]).toMatchObject({ id: 'tz:America/Nuuk', isGeneric: true, name: 'Nuuk' });
    // Asia/Kolkata on the board must also hide the legacy Asia/Calcutta entry.
    expect(searchPlaces('kolkata', ['Asia/Calcutta'])).toEqual([]);
  });

  it('resolves visitors whose browser reports legacy time-zone aliases', () => {
    for (const alias of ['Asia/Calcutta', 'Asia/Kolkata']) {
      const local = getLocalCity(alias);
      expect(local).toMatchObject({ id: 'bengaluru', timeZone: 'Asia/Kolkata', country: 'India' });
      const defaults = getDefaultCityIds(alias);
      expect(defaults[0]).toBe('bengaluru');
      expect(defaults).toHaveLength(4);
      expect(new Set(defaults).size).toBe(4);
    }

    expect(getLocalCity('Europe/Kiev')).toMatchObject({ id: 'kyiv', timeZone: 'Europe/Kyiv' });
    expect(getLocalCity('Asia/Saigon')).toMatchObject({ timeZone: 'Asia/Ho_Chi_Minh' });
    expect(getCityById('tz:Asia/Calcutta')).toMatchObject({
      id: 'tz:Asia/Kolkata',
      timeZone: 'Asia/Kolkata',
      name: 'Kolkata',
    });
  });

  it('respects the result limit', () => {
    expect(searchPlaces('a', [], 7)).toHaveLength(7);
    expect(searchPlaces('san', [], 2)).toHaveLength(2);
  });
});
