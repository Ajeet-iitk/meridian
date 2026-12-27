import { canonicalTimeZone, isValidTimeZone } from './time';

export interface City {
  id: string;
  name: string;
  country: string;
  flag: string;
  timeZone: string;
  aliases: string[];
  /** True for IANA time zones that are not in the curated city list. */
  isGeneric?: boolean;
}

function city(
  id: string,
  name: string,
  country: string,
  flag: string,
  timeZone: string,
  aliases: string[] = [],
): City {
  return { id, name, country, flag, timeZone, aliases };
}

/**
 * Curated list of major world cities, grouped by IANA time zone.
 * Country names and flags are for display; the IANA identifier is the source
 * of truth for every calculation.
 */
export const CITIES: City[] = [
  city('abu-dhabi', 'Abu Dhabi', 'United Arab Emirates', '🇦🇪', 'Asia/Dubai', ['UAE']),
  city('accra', 'Accra', 'Ghana', '🇬🇭', 'Africa/Accra'),
  city('addis-ababa', 'Addis Ababa', 'Ethiopia', '🇪🇹', 'Africa/Addis_Ababa'),
  city('adelaide', 'Adelaide', 'Australia', '🇦🇺', 'Australia/Adelaide'),
  city('algiers', 'Algiers', 'Algeria', '🇩🇿', 'Africa/Algiers'),
  city('amsterdam', 'Amsterdam', 'Netherlands', '🇳🇱', 'Europe/Amsterdam', ['Holland']),
  city('anchorage', 'Anchorage', 'United States', '🇺🇸', 'America/Anchorage'),
  city('athens', 'Athens', 'Greece', '🇬🇷', 'Europe/Athens'),
  city('atlanta', 'Atlanta', 'United States', '🇺🇸', 'America/New_York'),
  city('auckland', 'Auckland', 'New Zealand', '🇳🇿', 'Pacific/Auckland'),
  city('austin', 'Austin', 'United States', '🇺🇸', 'America/Chicago'),
  city('bangkok', 'Bangkok', 'Thailand', '🇹🇭', 'Asia/Bangkok'),
  city('barcelona', 'Barcelona', 'Spain', '🇪🇸', 'Europe/Madrid'),
  city('beijing', 'Beijing', 'China', '🇨🇳', 'Asia/Shanghai', ['Peking']),
  city('bengaluru', 'Bengaluru', 'India', '🇮🇳', 'Asia/Kolkata', ['Bangalore', 'BLR']),
  city('berlin', 'Berlin', 'Germany', '🇩🇪', 'Europe/Berlin'),
  city('bogota', 'Bogotá', 'Colombia', '🇨🇴', 'America/Bogota', ['Bogota']),
  city('boston', 'Boston', 'United States', '🇺🇸', 'America/New_York'),
  city('brisbane', 'Brisbane', 'Australia', '🇦🇺', 'Australia/Brisbane'),
  city('brussels', 'Brussels', 'Belgium', '🇧🇪', 'Europe/Brussels'),
  city('buenos-aires', 'Buenos Aires', 'Argentina', '🇦🇷', 'America/Argentina/Buenos_Aires', ['BA']),
  city('cairo', 'Cairo', 'Egypt', '🇪🇬', 'Africa/Cairo'),
  city('calgary', 'Calgary', 'Canada', '🇨🇦', 'America/Edmonton'),
  city('canberra', 'Canberra', 'Australia', '🇦🇺', 'Australia/Sydney'),
  city('cape-town', 'Cape Town', 'South Africa', '🇿🇦', 'Africa/Johannesburg'),
  city('caracas', 'Caracas', 'Venezuela', '🇻🇪', 'America/Caracas'),
  city('casablanca', 'Casablanca', 'Morocco', '🇲🇦', 'Africa/Casablanca'),
  city('chennai', 'Chennai', 'India', '🇮🇳', 'Asia/Kolkata', ['Madras']),
  city('chicago', 'Chicago', 'United States', '🇺🇸', 'America/Chicago'),
  city('christchurch', 'Christchurch', 'New Zealand', '🇳🇿', 'Pacific/Auckland'),
  city('colombo', 'Colombo', 'Sri Lanka', '🇱🇰', 'Asia/Colombo'),
  city('copenhagen', 'Copenhagen', 'Denmark', '🇩🇰', 'Europe/Copenhagen'),
  city('dakar', 'Dakar', 'Senegal', '🇸🇳', 'Africa/Dakar'),
  city('dallas', 'Dallas', 'United States', '🇺🇸', 'America/Chicago'),
  city('dar-es-salaam', 'Dar es Salaam', 'Tanzania', '🇹🇿', 'Africa/Dar_es_Salaam'),
  city('darwin', 'Darwin', 'Australia', '🇦🇺', 'Australia/Darwin'),
  city('denver', 'Denver', 'United States', '🇺🇸', 'America/Denver'),
  city('detroit', 'Detroit', 'United States', '🇺🇸', 'America/Detroit'),
  city('dhaka', 'Dhaka', 'Bangladesh', '🇧🇩', 'Asia/Dhaka', ['Dacca']),
  city('dubai', 'Dubai', 'United Arab Emirates', '🇦🇪', 'Asia/Dubai'),
  city('dublin', 'Dublin', 'Ireland', '🇮🇪', 'Europe/Dublin'),
  city('edinburgh', 'Edinburgh', 'United Kingdom', '🇬🇧', 'Europe/London'),
  city('edmonton', 'Edmonton', 'Canada', '🇨🇦', 'America/Edmonton'),
  city('frankfurt', 'Frankfurt', 'Germany', '🇩🇪', 'Europe/Berlin'),
  city('geneva', 'Geneva', 'Switzerland', '🇨🇭', 'Europe/Zurich'),
  city('guatemala-city', 'Guatemala City', 'Guatemala', '🇬🇹', 'America/Guatemala'),
  city('hamburg', 'Hamburg', 'Germany', '🇩🇪', 'Europe/Berlin'),
  city('hanoi', 'Hanoi', 'Vietnam', '🇻🇳', 'Asia/Ho_Chi_Minh'),
  city('havana', 'Havana', 'Cuba', '🇨🇺', 'America/Havana'),
  city('helsinki', 'Helsinki', 'Finland', '🇫🇮', 'Europe/Helsinki'),
  city('ho-chi-minh-city', 'Ho Chi Minh City', 'Vietnam', '🇻🇳', 'Asia/Ho_Chi_Minh', ['Saigon', 'HCMC']),
  city('hong-kong', 'Hong Kong', 'Hong Kong', '🇭🇰', 'Asia/Hong_Kong', ['HK']),
  city('honolulu', 'Honolulu', 'United States', '🇺🇸', 'Pacific/Honolulu'),
  city('houston', 'Houston', 'United States', '🇺🇸', 'America/Chicago'),
  city('hyderabad', 'Hyderabad', 'India', '🇮🇳', 'Asia/Kolkata'),
  city('istanbul', 'Istanbul', 'Türkiye', '🇹🇷', 'Europe/Istanbul', ['Turkey', 'Constantinople']),
  city('jakarta', 'Jakarta', 'Indonesia', '🇮🇩', 'Asia/Jakarta'),
  city('johannesburg', 'Johannesburg', 'South Africa', '🇿🇦', 'Africa/Johannesburg', ['Joburg']),
  city('kampala', 'Kampala', 'Uganda', '🇺🇬', 'Africa/Kampala'),
  city('karachi', 'Karachi', 'Pakistan', '🇵🇰', 'Asia/Karachi'),
  city('kathmandu', 'Kathmandu', 'Nepal', '🇳🇵', 'Asia/Kathmandu', ['Katmandu']),
  city('kigali', 'Kigali', 'Rwanda', '🇷🇼', 'Africa/Kigali'),
  city('kingston', 'Kingston', 'Jamaica', '🇯🇲', 'America/Jamaica'),
  city('kolkata', 'Kolkata', 'India', '🇮🇳', 'Asia/Kolkata', ['Calcutta']),
  city('kuala-lumpur', 'Kuala Lumpur', 'Malaysia', '🇲🇾', 'Asia/Kuala_Lumpur', ['KL']),
  city('kyiv', 'Kyiv', 'Ukraine', '🇺🇦', 'Europe/Kyiv', ['Kiev']),
  city('la-paz', 'La Paz', 'Bolivia', '🇧🇴', 'America/La_Paz'),
  city('lagos', 'Lagos', 'Nigeria', '🇳🇬', 'Africa/Lagos'),
  city('lima', 'Lima', 'Peru', '🇵🇪', 'America/Lima'),
  city('lisbon', 'Lisbon', 'Portugal', '🇵🇹', 'Europe/Lisbon', ['Lisboa']),
  city('london', 'London', 'United Kingdom', '🇬🇧', 'Europe/London', ['UK', 'Britain', 'England']),
  city('los-angeles', 'Los Angeles', 'United States', '🇺🇸', 'America/Los_Angeles', ['LA']),
  city('lusaka', 'Lusaka', 'Zambia', '🇿🇲', 'Africa/Lusaka'),
  city('madrid', 'Madrid', 'Spain', '🇪🇸', 'Europe/Madrid'),
  city('male', 'Malé', 'Maldives', '🇲🇻', 'Indian/Maldives', ['Male']),
  city('manila', 'Manila', 'Philippines', '🇵🇭', 'Asia/Manila'),
  city('melbourne', 'Melbourne', 'Australia', '🇦🇺', 'Australia/Melbourne'),
  city('mexico-city', 'Mexico City', 'Mexico', '🇲🇽', 'America/Mexico_City', ['CDMX']),
  city('miami', 'Miami', 'United States', '🇺🇸', 'America/New_York'),
  city('milan', 'Milan', 'Italy', '🇮🇹', 'Europe/Rome', ['Milano']),
  city('minneapolis', 'Minneapolis', 'United States', '🇺🇸', 'America/Chicago'),
  city('montevideo', 'Montevideo', 'Uruguay', '🇺🇾', 'America/Montevideo'),
  city('montreal', 'Montreal', 'Canada', '🇨🇦', 'America/Toronto'),
  city('moscow', 'Moscow', 'Russia', '🇷🇺', 'Europe/Moscow'),
  city('mumbai', 'Mumbai', 'India', '🇮🇳', 'Asia/Kolkata', ['Bombay']),
  city('munich', 'Munich', 'Germany', '🇩🇪', 'Europe/Berlin', ['München']),
  city('muscat', 'Muscat', 'Oman', '🇴🇲', 'Asia/Muscat'),
  city('nairobi', 'Nairobi', 'Kenya', '🇰🇪', 'Africa/Nairobi'),
  city('new-delhi', 'New Delhi', 'India', '🇮🇳', 'Asia/Kolkata', ['Delhi']),
  city('new-york', 'New York', 'United States', '🇺🇸', 'America/New_York', ['NYC', 'New York City']),
  city('osaka', 'Osaka', 'Japan', '🇯🇵', 'Asia/Tokyo'),
  city('oslo', 'Oslo', 'Norway', '🇳🇴', 'Europe/Oslo'),
  city('ottawa', 'Ottawa', 'Canada', '🇨🇦', 'America/Toronto'),
  city('panama-city', 'Panama City', 'Panama', '🇵🇦', 'America/Panama'),
  city('paris', 'Paris', 'France', '🇫🇷', 'Europe/Paris'),
  city('perth', 'Perth', 'Australia', '🇦🇺', 'Australia/Perth'),
  city('philadelphia', 'Philadelphia', 'United States', '🇺🇸', 'America/New_York', ['Philly']),
  city('phnom-penh', 'Phnom Penh', 'Cambodia', '🇰🇭', 'Asia/Phnom_Penh'),
  city('phoenix', 'Phoenix', 'United States', '🇺🇸', 'America/Phoenix'),
  city('port-louis', 'Port Louis', 'Mauritius', '🇲🇺', 'Indian/Mauritius'),
  city('portland', 'Portland', 'United States', '🇺🇸', 'America/Los_Angeles'),
  city('prague', 'Prague', 'Czechia', '🇨🇿', 'Europe/Prague', ['Czech Republic']),
  city('pune', 'Pune', 'India', '🇮🇳', 'Asia/Kolkata'),
  city('quito', 'Quito', 'Ecuador', '🇪🇨', 'America/Guayaquil'),
  city('reykjavik', 'Reykjavik', 'Iceland', '🇮🇸', 'Atlantic/Reykjavik'),
  city('rio-de-janeiro', 'Rio de Janeiro', 'Brazil', '🇧🇷', 'America/Sao_Paulo', ['Rio']),
  city('riyadh', 'Riyadh', 'Saudi Arabia', '🇸🇦', 'Asia/Riyadh'),
  city('rome', 'Rome', 'Italy', '🇮🇹', 'Europe/Rome'),
  city('san-diego', 'San Diego', 'United States', '🇺🇸', 'America/Los_Angeles'),
  city('san-francisco', 'San Francisco', 'United States', '🇺🇸', 'America/Los_Angeles', ['SF', 'Bay Area', 'Silicon Valley']),
  city('san-jose', 'San José', 'Costa Rica', '🇨🇷', 'America/Costa_Rica', ['San Jose']),
  city('san-juan', 'San Juan', 'Puerto Rico', '🇵🇷', 'America/Puerto_Rico'),
  city('santiago', 'Santiago', 'Chile', '🇨🇱', 'America/Santiago'),
  city('santo-domingo', 'Santo Domingo', 'Dominican Republic', '🇩🇴', 'America/Santo_Domingo'),
  city('sao-paulo', 'São Paulo', 'Brazil', '🇧🇷', 'America/Sao_Paulo', ['Sao Paulo', 'SP']),
  city('seattle', 'Seattle', 'United States', '🇺🇸', 'America/Los_Angeles'),
  city('seoul', 'Seoul', 'South Korea', '🇰🇷', 'Asia/Seoul'),
  city('shanghai', 'Shanghai', 'China', '🇨🇳', 'Asia/Shanghai'),
  city('singapore', 'Singapore', 'Singapore', '🇸🇬', 'Asia/Singapore', ['SG']),
  city('stockholm', 'Stockholm', 'Sweden', '🇸🇪', 'Europe/Stockholm'),
  city('sydney', 'Sydney', 'Australia', '🇦🇺', 'Australia/Sydney'),
  city('taipei', 'Taipei', 'Taiwan', '🇹🇼', 'Asia/Taipei'),
  city('tallinn', 'Tallinn', 'Estonia', '🇪🇪', 'Europe/Tallinn'),
  city('tashkent', 'Tashkent', 'Uzbekistan', '🇺🇿', 'Asia/Tashkent'),
  city('tbilisi', 'Tbilisi', 'Georgia', '🇬🇪', 'Asia/Tbilisi'),
  city('tehran', 'Tehran', 'Iran', '🇮🇷', 'Asia/Tehran'),
  city('tel-aviv', 'Tel Aviv', 'Israel', '🇮🇱', 'Asia/Jerusalem', ['TLV']),
  city('thimphu', 'Thimphu', 'Bhutan', '🇧🇹', 'Asia/Thimphu'),
  city('tokyo', 'Tokyo', 'Japan', '🇯🇵', 'Asia/Tokyo'),
  city('toronto', 'Toronto', 'Canada', '🇨🇦', 'America/Toronto'),
  city('tunis', 'Tunis', 'Tunisia', '🇹🇳', 'Africa/Tunis'),
  city('ulaanbaatar', 'Ulaanbaatar', 'Mongolia', '🇲🇳', 'Asia/Ulaanbaatar', ['Ulan Bator']),
  city('vancouver', 'Vancouver', 'Canada', '🇨🇦', 'America/Vancouver'),
  city('vienna', 'Vienna', 'Austria', '🇦🇹', 'Europe/Vienna'),
  city('vientiane', 'Vientiane', 'Laos', '🇱🇦', 'Asia/Vientiane'),
  city('warsaw', 'Warsaw', 'Poland', '🇵🇱', 'Europe/Warsaw'),
  city('washington-dc', 'Washington, D.C.', 'United States', '🇺🇸', 'America/New_York', ['Washington DC', 'DC', 'Washington']),
  city('wellington', 'Wellington', 'New Zealand', '🇳🇿', 'Pacific/Auckland'),
  city('yangon', 'Yangon', 'Myanmar', '🇲🇲', 'Asia/Yangon', ['Rangoon']),
  city('zagreb', 'Zagreb', 'Croatia', '🇭🇷', 'Europe/Zagreb'),
  city('zurich', 'Zurich', 'Switzerland', '🇨🇭', 'Europe/Zurich', ['Zürich']),
];

const CITY_BY_ID = new Map(CITIES.map((item) => [item.id, item]));

const PRIMARY_BY_TIME_ZONE: Record<string, string> = {
  'Africa/Accra': 'accra',
  'Africa/Cairo': 'cairo',
  'Africa/Casablanca': 'casablanca',
  'Africa/Johannesburg': 'johannesburg',
  'Africa/Lagos': 'lagos',
  'Africa/Nairobi': 'nairobi',
  'America/Argentina/Buenos_Aires': 'buenos-aires',
  'America/Bogota': 'bogota',
  'America/Chicago': 'chicago',
  'America/Denver': 'denver',
  'America/Lima': 'lima',
  'America/Los_Angeles': 'san-francisco',
  'America/Mexico_City': 'mexico-city',
  'America/New_York': 'new-york',
  'America/Phoenix': 'phoenix',
  'America/Sao_Paulo': 'sao-paulo',
  'America/Toronto': 'toronto',
  'America/Vancouver': 'vancouver',
  'Asia/Bangkok': 'bangkok',
  'Asia/Dhaka': 'dhaka',
  'Asia/Dubai': 'dubai',
  'Asia/Hong_Kong': 'hong-kong',
  'Asia/Jakarta': 'jakarta',
  'Asia/Karachi': 'karachi',
  'Asia/Kathmandu': 'kathmandu',
  'Asia/Kolkata': 'bengaluru',
  'Asia/Kuala_Lumpur': 'kuala-lumpur',
  'Asia/Manila': 'manila',
  'Asia/Seoul': 'seoul',
  'Asia/Shanghai': 'shanghai',
  'Asia/Singapore': 'singapore',
  'Asia/Taipei': 'taipei',
  'Asia/Tokyo': 'tokyo',
  'Australia/Brisbane': 'brisbane',
  'Australia/Melbourne': 'melbourne',
  'Australia/Perth': 'perth',
  'Australia/Sydney': 'sydney',
  'Europe/Amsterdam': 'amsterdam',
  'Europe/Athens': 'athens',
  'Europe/Berlin': 'berlin',
  'Europe/Brussels': 'brussels',
  'Europe/Copenhagen': 'copenhagen',
  'Europe/Dublin': 'dublin',
  'Europe/Helsinki': 'helsinki',
  'Europe/Istanbul': 'istanbul',
  'Europe/Lisbon': 'lisbon',
  'Europe/London': 'london',
  'Europe/Madrid': 'madrid',
  'Europe/Moscow': 'moscow',
  'Europe/Oslo': 'oslo',
  'Europe/Paris': 'paris',
  'Europe/Prague': 'prague',
  'Europe/Rome': 'rome',
  'Europe/Stockholm': 'stockholm',
  'Europe/Vienna': 'vienna',
  'Europe/Warsaw': 'warsaw',
  'Europe/Zurich': 'zurich',
  'Pacific/Auckland': 'auckland',
  'Pacific/Honolulu': 'honolulu',
};

const FALLBACK_DEFAULT_IDS = ['london', 'new-york', 'dubai', 'singapore', 'san-francisco'];
const POPULAR_IDS = [
  'london',
  'new-york',
  'san-francisco',
  'singapore',
  'tokyo',
  'sydney',
  'berlin',
  'dubai',
  'bengaluru',
  'paris',
  'sao-paulo',
  'lagos',
  'seoul',
  'toronto',
];

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Converts a flag emoji into its two-letter region code (e.g. "🇮🇳" → "IN").
 * Used to draw crisp country stamps everywhere, including platforms that do
 * not have colour flag glyphs.
 */
export function getCountryCode(flag: string): string {
  const points = Array.from(flag).map((character) => character.codePointAt(0) ?? 0);
  if (points.length === 2 && points.every((point) => point >= 0x1f1e6 && point <= 0x1f1ff)) {
    return points.map((point) => String.fromCharCode(point - 0x1f1e6 + 65)).join('');
  }
  return 'TZ';
}

/** Stable colour-tone index (0…5) for a place, derived from its id. */
export function getCityTone(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return hash % 6;
}

export function timeZonePlace(timeZone: string): City {
  const tail = timeZone.split('/').pop() ?? timeZone;
  return {
    id: `tz:${timeZone}`,
    name: tail.replace(/_/g, ' '),
    country: 'Time zone',
    flag: '🌐',
    timeZone,
    aliases: [timeZone],
    isGeneric: true,
  };
}

export function getCityById(id: string): City | null {
  const curated = CITY_BY_ID.get(id);
  if (curated) return curated;
  if (id.startsWith('tz:')) {
    const timeZone = canonicalTimeZone(id.slice(3));
    if (isValidTimeZone(timeZone)) return timeZonePlace(timeZone);
  }
  return null;
}

export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** The city representing the visitor's own time zone (or a sensible fallback). */
export function getLocalCity(timeZone: string): City {
  // Browsers disagree on canonical names (e.g. "Asia/Calcutta" vs "Asia/Kolkata").
  const zone = canonicalTimeZone(timeZone);
  const preferredId = PRIMARY_BY_TIME_ZONE[zone];
  const preferred = preferredId ? CITY_BY_ID.get(preferredId) : undefined;
  if (preferred) return preferred;
  const curated = CITIES.find((item) => item.timeZone === zone);
  if (curated) return curated;
  if (isValidTimeZone(zone)) return timeZonePlace(zone);
  return CITY_BY_ID.get('london') as City;
}

/**
 * Default board: the visitor's own city plus a spread of global hubs.
 * Cities sharing a time zone are skipped so every row adds new information.
 */
export function getDefaultCityIds(timeZone = getBrowserTimeZone()): string[] {
  const local = getLocalCity(timeZone);
  const result: City[] = [local];
  const seenZones = new Set([canonicalTimeZone(local.timeZone)]);
  for (const id of [...FALLBACK_DEFAULT_IDS, ...POPULAR_IDS]) {
    const candidate = CITY_BY_ID.get(id);
    if (!candidate || seenZones.has(canonicalTimeZone(candidate.timeZone))) continue;
    result.push(candidate);
    seenZones.add(canonicalTimeZone(candidate.timeZone));
    if (result.length === 4) break;
  }
  return result.map((item) => item.id);
}

let allTimeZonesCache: string[] | null = null;

function getAllTimeZones(): string[] {
  if (allTimeZonesCache) return allTimeZonesCache;
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    if (typeof intl.supportedValuesOf === 'function') {
      allTimeZonesCache = intl.supportedValuesOf('timeZone');
    } else {
      allTimeZonesCache = [];
    }
  } catch {
    allTimeZonesCache = [];
  }
  return allTimeZonesCache ?? [];
}

function scoreCity(item: City, query: string): number {
  const name = normalizeText(item.name);
  const aliases = item.aliases.map(normalizeText);
  const country = normalizeText(item.country);
  const zone = normalizeText(item.timeZone.replace('/', ' ').replace(/_/g, ' '));

  if (item.isGeneric) {
    if (name === query || zone === query) return 86;
    if (name.startsWith(query)) return 76;
    if (name.split(' ').some((word) => word.startsWith(query))) return 68;
    if (name.includes(query)) return 58;
    if (zone.includes(query)) return 50;
    return 0;
  }

  if (name === query) return 100;
  if (aliases.includes(query)) return 96;
  if (name.startsWith(query)) return 90;
  if (aliases.some((alias) => alias.startsWith(query))) return 84;
  if (name.split(' ').some((word) => word.startsWith(query))) return 80;
  if (country.startsWith(query)) return 66;
  if (name.includes(query)) return 60;
  if (aliases.some((alias) => alias.includes(query))) return 55;
  if (zone.includes(query)) return 48;
  if (country.includes(query)) return 40;
  return 0;
}

/**
 * Ranked search over curated cities and (for places not in the list) the
 * browser's full IANA time zone database. Time zones already on the board are
 * excluded so adding a row always adds a new clock.
 */
export function searchPlaces(query: string, existingTimeZones: Iterable<string>, limit = 7): City[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];

  // Compare canonical IANA zones so aliases (Asia/Calcutta ↔ Asia/Kolkata)
  // never produce two rows showing the same clock.
  const existing = new Set(Array.from(existingTimeZones, canonicalTimeZone));
  const coveredByCurated = new Set(CITIES.map((item) => canonicalTimeZone(item.timeZone)));
  const seenGeneric = new Set<string>();
  const scored: Array<{ place: City; score: number }> = [];

  for (const item of CITIES) {
    if (existing.has(canonicalTimeZone(item.timeZone))) continue;
    const score = scoreCity(item, normalized);
    if (score > 0) scored.push({ place: item, score });
  }

  for (const rawZone of getAllTimeZones()) {
    const zone = canonicalTimeZone(rawZone);
    if (existing.has(zone) || coveredByCurated.has(zone) || seenGeneric.has(zone)) continue;
    if (zone === 'UTC' || zone.startsWith('Etc/')) continue;
    seenGeneric.add(zone);
    const place = timeZonePlace(zone);
    const score = scoreCity(place, normalized);
    if (score > 0) scored.push({ place, score });
  }

  scored.sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));
  return scored.slice(0, limit).map((entry) => entry.place);
}

export function getPopularPlaces(existingTimeZones: Iterable<string>, limit = 6): City[] {
  const existing = new Set(Array.from(existingTimeZones, canonicalTimeZone));
  const result: City[] = [];
  for (const id of POPULAR_IDS) {
    const item = CITY_BY_ID.get(id);
    if (!item || existing.has(canonicalTimeZone(item.timeZone))) continue;
    result.push(item);
    if (result.length === limit) break;
  }
  return result;
}
