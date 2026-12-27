# Meridian

**Find a meeting time that works everywhere.**

Meridian is a free, private, browser-only meeting planner for teams spread across time zones. Add your cities, see at a glance where working hours overlap, pick a window, and copy an invite everyone can actually make.

[![Deploy to GitHub Pages](https://github.com/Ajeet-iitk/meridian/actions/workflows/deploy.yml/badge.svg)](https://github.com/Ajeet-iitk/meridian/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-172a25.svg)](LICENSE)

**Live site → [ajeet-iitk.github.io/meridian](https://ajeet-iitk.github.io/meridian/)**

![Meridian meeting planner](docs/screenshot.png)

## Why Meridian

- **No mental math.** Every city gets its own row on a single board, anchored to one city's local day. Green blocks are working hours, dark blocks are off hours or sleep, and the selected window is outlined in citron.
- **Smart suggestions.** Meridian scans all 48 half-hour slots of the day and ranks up to three windows by how many people are fully inside their working hours. Pick one with a click, or drag anywhere on the grid to choose a custom slot.
- **Accurate across borders and calendars.** Built on the browser's IANA time-zone database with `Intl`. It handles 15-, 30- and 45-minute offsets, 23- and 25-hour daylight-saving days, and even calendar days that were skipped entirely (try `Apia, 30 December 2011`).
- **Ready-to-send invites.** Copy a plain-text invite with the local time, date and work-hours status for every city, or copy a link that restores the exact plan.
- **Yours alone.** No account, no server, no analytics, no network calls. Your cities and preferences are saved in `localStorage` and encoded in the URL.
- **Comfortable everywhere.** Keyboard controls, touch support, reduced-motion support, and a layout that adapts from 360 px phones to wide desktops.

## Using the planner

| Control | What it does |
| --- | --- |
| **Date** | Step day by day, pick a date, or jump back to today. Dates follow the anchor city's calendar. |
| **Meeting length** | Choose 30m, 45m, 1h, 1h 30m or 2h. |
| **Work hours** | Set the working day from 00:00 to 24:00. The same local hours apply in every city. |
| **City search** | Search 141 curated hubs or any IANA time zone. Up to 8 distinct time zones fit on one board. |
| **Star** | Promote a city to the anchor row — the board re-centres on that city's day. |
| **Board** | Click or drag with a mouse, tap on touch, or focus the grid and use `←` `→` `↑` `↓`, `PageUp`, `PageDown`, `Home` and `End`. |
| **Smart suggestions** | Three ranked windows, recomputed whenever the plan changes. Use **Use best time** to return to the automatic pick. |

### Shareable links

The address bar updates as you work, so copying the link is enough to share a plan. The parameters are:

| Parameter | Meaning | Example |
| --- | --- | --- |
| `cities` | Comma-separated city ids, anchor first | `bengaluru,london,new-york,dubai` |
| `date` | Anchor-local date (`YYYY-MM-DD`) | `2027-01-05` |
| `d` | Meeting length in minutes (`30`, `45`, `60`, `90`, `120`) | `60` |
| `w` | Workday start–end in minutes after midnight | `540-1020` |
| `t` | Optional pinned start slot (`0`–`47` half-hours after midnight) | `32` |

Unknown cities, duplicate zones, out-of-range dates and malformed values are ignored or replaced with safe defaults — a broken link can never produce an empty or crashing board.

## How the day is modelled

1. The first city is the **anchor**. Meridian finds the instant its local calendar date begins, then enumerates every real half-hour slot until the next local midnight. That yields 48 slots on a normal day, 46 on a spring-forward day and 50 on a fall-back day.
2. Each city's local clock time for a slot is computed with `Intl.DateTimeFormat`, so DST transitions and non-hour offsets come straight from the IANA rules bundled with your browser.
3. A slot is **work** when the city's local time falls inside the chosen work hours, **off** when the city is awake outside those hours, and **sleep** between 23:00 and 07:00 local time.
4. Every valid start slot is scored. Windows rank first by total working time covered across all cities, then by how many cities are fully inside work hours; remaining ties prefer less awkward hours (smaller total distance from work at the meeting's midpoint) and then an earlier start.
5. Consecutive starts with the same total work time and full-city count collapse into one run, represented by its least-inconvenient start (or the one nearest the run's centre). Up to three suggestions are kept at least one meeting-length apart (minimum one hour), so they offer genuinely different options rather than adjacent half-hours.

All of this runs client-side; there is no API to go down and no meeting data leaves the page.

## Development

Requires **Node 20** or newer and npm.

```bash
npm install
npm run dev        # start the dev server on http://localhost:5173
npm test           # 85 unit tests (Vitest)
npm run build      # type-check and build to dist/
npm run preview    # serve the production build on http://localhost:4173
npm run test:e2e   # 13 Playwright end-to-end tests in real Chrome
npm run og         # regenerate public/og-image.png
```

The end-to-end suite launches the installed Chrome channel (`channel: 'chrome'`) and builds/starts its own preview server. It covers default planning, search and keyboard navigation, click/drag/keyboard pinning, suggestions and durations, work hours, anchors and the 8-city limit, date navigation, the skipped-day empty state, DST days, clipboard sharing, URL/localStorage persistence, hostile URL parameters, and narrow/touch layouts.

### Project structure

```text
src/
  App.tsx                 state wiring, URL + localStorage sync
  components/             header, hero, controls, search, board, summary, suggestions
  hooks/useNow.ts         ticking clock hook
  lib/
    cities.ts             141 curated cities, IANA zone fallback, search
    planner.ts            availability grid, window scoring, meeting details
    time.ts               Intl helpers, offsets, DST day bounds, formatting
    state.ts              URL/localStorage parsing and reducers
    invite.ts             plain-text invite formatting
    clipboard.ts          clipboard API with fallback
    *.test.ts             unit tests
  styles.css              design tokens and responsive layout
tests/e2e/                Playwright specs and helpers
scripts/generate-og.mjs   social share image renderer
public/                   favicon and og-image.png
```

### Tech stack

React 19, TypeScript 5.9 (strict), Vite 6, Vitest 3, Playwright 1.66. Fonts are bundled through Fontsource (Instrument Serif, Manrope, JetBrains Mono), so the site makes no third-party requests at runtime. Hosted on GitHub Pages via GitHub Actions.

## Browser support

Current Chrome, Edge, Firefox and Safari with a modern `Intl` implementation (IANA time-zone data and `Intl.supportedValuesOf` where available). Legacy browser zone aliases such as `Asia/Calcutta` and `Europe/Kiev` are normalised automatically.

## License

[MIT](LICENSE) © Ajeet Kushwaha
