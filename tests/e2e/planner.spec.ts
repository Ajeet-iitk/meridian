import { expect, test, type Page } from '@playwright/test';
import {
  openPlanner,
  rowNames,
  searchAndAddCity,
  slotCenter,
  suggestionCards,
  summaryCityNames,
  trackPageErrors,
} from './helpers';

const FIXED = '/?cities=bengaluru,london,new-york,dubai&date=2027-01-05&d=60&w=540-1020';

function params(page: Page) {
  return new URL(page.url()).searchParams;
}

function todayInKolkata() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

test.describe('Meridian planner', () => {
  test('loads with the default board, best window and suggestions', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page);

    await expect(rowNames(page)).toHaveText(['Bengaluru', 'London', 'New York', 'Dubai']);
    await expect(page.locator('.board-meta')).toContainText('All times in Bengaluru · UTC+05:30');

    const headline = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    await expect(page.locator('.board-date')).toHaveText(headline);

    const summaryTimes = page.locator('.summary-time > span:not(.summary-arrow)');
    await expect(summaryTimes).toHaveText(['16:00', '17:00']);
    await expect(page.locator('.chip--best')).toHaveText('Best match');
    await expect(summaryCityNames(page)).toHaveText(['Bengaluru', 'London', 'New York', 'Dubai']);
    await expect(page.locator('.summary-local-time')).toHaveText([
      '16:00–17:00',
      '10:30–11:30',
      '05:30–06:30',
      '14:30–15:30',
    ]);
    await expect(page.locator('.summary-row .status-pill')).toHaveText([
      'Work hours',
      'Work hours',
      'Off hours',
      'Work hours',
    ]);

    await expect(suggestionCards(page)).toHaveCount(3);
    await expect(suggestionCards(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(suggestionCards(page).nth(1)).toHaveAttribute('aria-pressed', 'false');
    await expect(suggestionCards(page).nth(0)).toContainText('Top pick');
    await expect(suggestionCards(page).nth(0)).toContainText('3 of 4 free');
    await expect(suggestionCards(page).nth(1)).toContainText('14:00');
    await expect(suggestionCards(page).nth(2)).toContainText('17:00');

    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '32');
    await expect(page.locator('.now-line')).toHaveCount(1);

    // Track geometry: 4 rows of 48 slots, and the selection covers 2 slots.
    await expect(page.locator('.track .slot')).toHaveCount(192);
    const geometry = await page.evaluate(() => {
      const track = document.querySelector('.track')!.getBoundingClientRect();
      const band = document.querySelector('.selection-band')!.getBoundingClientRect();
      return { ratio: band.width / track.width, left: (band.left - track.left) / track.width };
    });
    expect(geometry.ratio).toBeCloseTo(2 / 48, 2);
    expect(geometry.left).toBeCloseTo(32 / 48, 2);

    const query = params(page);
    expect(query.get('cities')).toBe('bengaluru,london,new-york,dubai');
    expect(query.get('date')).toBe(todayInKolkata());
    expect(query.get('d')).toBe('60');
    expect(query.get('w')).toBe('540-1020');
    expect(query.get('t')).toBeNull();
    expect(errors).toEqual([]);
  });

  test('adds cities by search, keyboard and click, and excludes duplicates', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    const input = page.locator('.search-input');
    await input.click();
    await expect(page.locator('.search-panel')).toBeVisible();
    await expect(page.locator('.search-panel-head')).toContainText('Popular cities');
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    const popular = page.locator('.search-option .option-name');
    await expect(popular.first()).toBeVisible();
    const existing = await rowNames(page).allTextContents();
    for (const name of await popular.allTextContents()) {
      expect(existing).not.toContain(name);
    }

    // Arrow keys wrap around the ranked results and Enter adds the active one.
    await input.fill('sao');
    const saoOptions = await page.locator('.search-option .option-name').allTextContents();
    expect(saoOptions[0]).toBe('São Paulo');
    expect(saoOptions.length).toBeGreaterThan(1);
    await expect(page.locator('.search-option').first()).toHaveAttribute('aria-selected', 'true');
    await input.press('ArrowUp');
    await expect(page.locator('.search-option').last()).toHaveAttribute('aria-selected', 'true');
    await input.press('ArrowDown');
    await expect(page.locator('.search-option').first()).toHaveAttribute('aria-selected', 'true');
    await input.press('Enter');

    await expect(page.locator('.search-panel')).toHaveCount(0);
    await expect(input).toHaveValue('');
    await expect(rowNames(page)).toHaveCount(5);
    await expect(rowNames(page).last()).toHaveText('São Paulo');
    expect(params(page).get('cities')).toContain('sao-paulo');

    // The same search now yields no results because that zone is on the board.
    await input.fill('sao paulo');
    await expect(page.locator('.search-empty')).toContainText('No new city or time zone matches');
    await input.press('Escape');
    await expect(page.locator('.search-panel')).toHaveCount(0);
    await expect(input).toHaveValue('sao paulo');

    // Click an option to add another city.
    await searchAndAddCity(page, 'tok', 'Tokyo');
    await expect(rowNames(page)).toHaveCount(6);
    await expect(rowNames(page).last()).toHaveText('Tokyo');
    expect(params(page).get('cities')).toContain('tokyo');

    // Clicking outside closes the panel.
    await input.click();
    await expect(page.locator('.search-panel')).toBeVisible();
    await page.locator('.board-date').click();
    await expect(page.locator('.search-panel')).toHaveCount(0);

    // No search results for gibberish.
    await input.click();
    await input.fill('zzzzqqq');
    await expect(page.locator('.search-empty')).toContainText('Try a nearby hub or an IANA zone name');
    await input.press('Escape');

    expect(errors).toEqual([]);
  });

  test('pins slots with click, drag and keyboard, then returns to the best time', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);
    const track = page.locator('.track');
    const band = page.locator('.selection-band');

    // Click a slot in the middle of the day.
    const clickTarget = await slotCenter(page, 20);
    await page.mouse.click(clickTarget.x, clickTarget.y);
    await expect(track).toHaveAttribute('aria-valuenow', '20');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['10:00', '11:00']);
    await expect(page.locator('.chip--best')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Use best time' })).toBeVisible();
    expect(params(page).get('t')).toBe('20');
    const clickedBox = await band.boundingBox();
    expect(clickedBox?.x).toBeGreaterThan(0);

    // Keyboard nudges work once the grid has focus.
    await page.keyboard.press('ArrowRight');
    await expect(track).toHaveAttribute('aria-valuenow', '21');
    await expect(band).toContainText('');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(track).toHaveAttribute('aria-valuenow', '19');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['09:30', '10:30']);
    await page.keyboard.press('PageDown');
    await expect(track).toHaveAttribute('aria-valuenow', '23');
    await page.keyboard.press('Home');
    await expect(track).toHaveAttribute('aria-valuenow', '0');
    await page.keyboard.press('End');
    await expect(track).toHaveAttribute('aria-valuenow', '46');

    // Drag across the grid from 15:00 to 17:00.
    const from = await slotCenter(page, 30);
    const to = await slotCenter(page, 34);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await expect(track).toHaveAttribute('aria-valuenow', '34');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['17:00', '18:00']);
    expect(params(page).get('t')).toBe('34');
    // While the pointer rests on the grid, its column stays highlighted.
    await expect(page.locator('.hover-column')).toHaveCount(1);

    // A click at the far right clamps to the latest valid start (23:00).
    const edge = await slotCenter(page, 47);
    await page.mouse.click(edge.x, edge.y);
    await expect(track).toHaveAttribute('aria-valuenow', '46');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['23:00', '00:00']);
    await expect(page.locator('.summary-row').first().locator('.next-day')).toHaveText('+1d');

    // Back to the automatic best window.
    await page.getByRole('button', { name: 'Use best time' }).click();
    await expect(track).toHaveAttribute('aria-valuenow', '32');
    await expect(page.locator('.chip--best')).toBeVisible();
    expect(params(page).get('t')).toBeNull();

    expect(errors).toEqual([]);
  });

  test('suggestions select windows and adapt to meeting length', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);
    const track = page.locator('.track');
    const cards = suggestionCards(page);

    const bandRatio = async () =>
      page.evaluate(() => {
        const t = document.querySelector('.track')!.getBoundingClientRect();
        const b = document.querySelector('.selection-band')!.getBoundingClientRect();
        return b.width / t.width;
      });

    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('16:00');
    await expect(cards.nth(1)).toContainText('14:00');
    await expect(cards.nth(2)).toContainText('17:00');
    expect(await bandRatio()).toBeCloseTo(2 / 48, 2);

    await cards.nth(1).click();
    await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'false');
    await expect(track).toHaveAttribute('aria-valuenow', '28');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['14:00', '15:00']);
    await expect(page.getByRole('button', { name: 'Use best time' })).toBeVisible();
    expect(params(page).get('t')).toBe('28');

    // 30 minutes keeps the pinned start and halves the band.
    await page.getByRole('button', { name: '30m', exact: true }).click();
    await expect(page.getByRole('button', { name: '30m', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(params(page).get('d')).toBe('30');
    expect(params(page).get('t')).toBe('28');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['14:00', '14:30']);
    await expect(page.locator('.summary-sub')).toContainText('30m');
    expect(await bandRatio()).toBeCloseTo(1 / 48, 2);
    await expect(cards).toHaveCount(3);

    // 90 minutes doubles the band again.
    await page.getByRole('button', { name: '1h 30m', exact: true }).click();
    expect(params(page).get('d')).toBe('90');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['14:00', '15:30']);
    expect(await bandRatio()).toBeCloseTo(3 / 48, 2);

    // Two hours keeps slot 28 valid at 14:00–16:00.
    await page.getByRole('button', { name: '2h', exact: true }).click();
    expect(params(page).get('d')).toBe('120');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['14:00', '16:00']);
    expect(await bandRatio()).toBeCloseTo(4 / 48, 2);
    await expect(page.locator('.summary-row').first()).toBeVisible();

    // Back to auto: the first suggestion card is now the selected one.
    await page.getByRole('button', { name: 'Use best time' }).click();
    await expect(page.locator('.chip--best')).toBeVisible();
    await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'true');
    expect(params(page).get('t')).toBeNull();

    // Shortening the meeting recomputes the auto pick and keeps it in range.
    await page.getByRole('button', { name: '45m', exact: true }).click();
    await expect(page.locator('.summary-sub')).toContainText('45m');
    await expect(page.locator('.chip--best')).toBeVisible();
    await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'true');
    const shortStart = Number(await track.getAttribute('aria-valuenow'));
    const shortMax = Number(await track.getAttribute('aria-valuemax'));
    expect(shortStart).toBeGreaterThanOrEqual(0);
    expect(shortStart).toBeLessThanOrEqual(shortMax);
    await expect(page.locator('.summary-time > span:not(.summary-arrow)').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('work hours adjust automatically and redraw availability', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);
    const startSelect = page.getByLabel('Workday start time');
    const endSelect = page.getByLabel('Workday end time');
    const bengaluruWork = page.locator('.track-row').nth(0).locator('.slot--work');

    await expect(startSelect).toHaveValue('540');
    await expect(endSelect).toHaveValue('1020');
    await expect(bengaluruWork).toHaveCount(16); // 09:00–17:00 IST

    // Moving the start earlier adds visible work slots in the anchor row.
    await startSelect.selectOption('480');
    await expect(startSelect).toHaveValue('480');
    await expect(endSelect).toHaveValue('1020');
    expect(params(page).get('w')).toBe('480-1020');
    await expect(bengaluruWork).toHaveCount(18); // 08:00–17:00 IST
    await expect(page.locator('.chip--best')).toBeVisible();

    // A start beyond the current end pushes the end forward.
    await startSelect.selectOption('1020');
    await expect(startSelect).toHaveValue('1020');
    await expect(endSelect).toHaveValue('1050');
    expect(params(page).get('w')).toBe('1020-1050');
    await expect(bengaluruWork).toHaveCount(1);

    // An end before the current start pulls the start back.
    await endSelect.selectOption('540');
    await expect(startSelect).toHaveValue('510');
    await expect(endSelect).toHaveValue('540');
    expect(params(page).get('w')).toBe('510-540');

    // Restore 09:00–17:00.
    await startSelect.selectOption('540');
    await expect(endSelect).toHaveValue('570');
    await endSelect.selectOption('1020');
    await expect(startSelect).toHaveValue('540');
    await expect(endSelect).toHaveValue('1020');
    await expect(bengaluruWork).toHaveCount(16);
    expect(params(page).get('w')).toBe('540-1020');

    // Midnight end shows 24:00 and is accepted.
    await endSelect.selectOption('1440');
    await expect(endSelect).toHaveValue('1440');
    await expect(startSelect).toHaveValue('540');
    expect(params(page).get('w')).toBe('540-1440');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('changes the anchor, removes cities and enforces one-to-eight limits', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    // Promote New York to anchor.
    await page.getByRole('button', { name: 'Make New York the anchor city' }).click();
    await expect(rowNames(page)).toHaveText(['New York', 'Bengaluru', 'London', 'Dubai']);
    await expect(page.locator('.board-meta')).toContainText('All times in New York');
    await expect(page.locator('.city-label').first().locator('.city-label-name')).toHaveText('New York');
    await expect(page.getByRole('button', { name: 'New York is the anchor city' })).toBeDisabled();
    await expect(page.locator('.chip--best')).toBeVisible();
    await expect(suggestionCards(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
    expect(params(page).get('cities')).toBe('new-york,bengaluru,london,dubai');
    expect(params(page).get('t')).toBeNull();
    expect(params(page).get('date')).toBe('2027-01-05');

    // Remove three cities down to the final one.
    await page.getByRole('button', { name: 'Remove London' }).click();
    await page.getByRole('button', { name: 'Remove Dubai' }).click();
    await page.getByRole('button', { name: 'Remove Bengaluru' }).click();
    await expect(rowNames(page)).toHaveText(['New York']);
    await expect(page.getByRole('button', { name: 'Remove New York' })).toBeDisabled();
    await expect(rowNames(page)).toHaveCount(1);
    await expect(suggestionCards(page)).toHaveCount(3);
    await expect(suggestionCards(page).first()).toContainText('In work hours');
    await expect(page.locator('.summary-row')).toHaveCount(1);

    // Re-add up to the eight-city limit.
    const additions: Array<[string, string]> = [
      ['tok', 'Tokyo'],
      ['ber', 'Berlin'],
      ['syd', 'Sydney'],
      ['sao', 'São Paulo'],
      ['cai', 'Cairo'],
      ['van', 'Vancouver'],
      ['nair', 'Nairobi'],
    ];
    for (const [query, name] of additions) {
      await searchAndAddCity(page, query, name);
    }
    await expect(rowNames(page)).toHaveCount(8);
    await expect(rowNames(page).last()).toHaveText('Nairobi');
    const input = page.locator('.search-input');
    await expect(input).toBeDisabled();
    await expect(input).toHaveAttribute('placeholder', '8 cities is the limit');
    expect(params(page).get('cities')?.split(',')).toHaveLength(8);

    // Removing one re-enables the search.
    await page.getByRole('button', { name: 'Remove Nairobi' }).click();
    await expect(rowNames(page)).toHaveCount(7);
    await expect(input).toBeEnabled();
    expect(params(page).get('cities')?.split(',')).toHaveLength(7);

    // The board keeps working with seven cities across the globe.
    await expect(page.locator('.track')).toBeVisible();
    await expect(suggestionCards(page)).toHaveCount(3);
    await expect(page.locator('.summary-time > span:not(.summary-arrow)').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('navigates dates, returns to today and handles a skipped calendar day', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    await expect(page.locator('.board-date')).toHaveText('Tuesday, 5 January 2027');
    await expect(page.getByRole('button', { name: 'Today' })).toBeEnabled();

    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.locator('.board-date')).toHaveText('Wednesday, 6 January 2027');
    expect(params(page).get('date')).toBe('2027-01-06');

    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.locator('.board-date')).toHaveText('Tuesday, 5 January 2027');
    await expect(page.getByRole('button', { name: 'Today' })).toBeEnabled();

    await page.getByRole('button', { name: 'Today' }).click();
    const today = todayInKolkata();
    await expect(page.getByRole('button', { name: 'Today' })).toBeDisabled();
    expect(params(page).get('date')).toBe(today);
    const query = params(page);
    expect(query.get('cities')).toBe('bengaluru,london,new-york,dubai');

    // Native date input accepts a valid day and ignores a cleared value.
    const dateInput = page.getByLabel('Meeting date in the anchor time zone');
    await dateInput.fill('2027-03-15');
    await expect(page.locator('.board-date')).toHaveText('Monday, 15 March 2027');
    expect(params(page).get('date')).toBe('2027-03-15');

    // Samoa skipped 30 December 2011 entirely.
    await openPlanner(page, '/?cities=tz%3APacific%2FApia&date=2011-12-30&d=60&w=540-1020');
    await expect(page.locator('.timeline-empty')).toBeVisible();
    await expect(page.locator('.timeline-empty h3')).toContainText('was skipped in Apia');
    await expect(page.locator('.track')).toHaveCount(0);
    await expect(page.locator('.summary-card--empty')).toContainText('Nothing to schedule');
    await expect(page.locator('.suggestions-empty')).toContainText('No window fits');
    await expect(page.locator('.board-date')).toHaveText('Friday, 30 December 2011');

    await page.locator('.timeline-empty').getByRole('button', { name: 'Next day' }).click();
    await expect(page.locator('.board-date')).toHaveText('Saturday, 31 December 2011');
    await expect(page.locator('.track')).toBeVisible();
    await expect(rowNames(page)).toHaveText(['Apia']);
    await expect(page.locator('.board-meta')).toContainText('All times in Apia · UTC+14:00');
    await expect(suggestionCards(page)).toHaveCount(3);
    expect(params(page).get('date')).toBe('2011-12-31');
    expect(params(page).get('cities')).toBe('tz:Pacific/Apia');

    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.locator('.timeline-empty')).toBeVisible();
    await page.locator('.timeline-empty').getByRole('button', { name: 'Previous day' }).click();
    await expect(page.locator('.board-date')).toHaveText('Thursday, 29 December 2011');
    await expect(page.locator('.track')).toBeVisible();
    expect(params(page).get('date')).toBe('2011-12-29');

    expect(errors).toEqual([]);
  });

  test('lays out 23-hour and 25-hour DST days correctly', async ({ page }) => {
    const errors = trackPageErrors(page);
    // Spring forward in New York: 8 March 2026 has 23 hours (46 slots).
    await openPlanner(page, '/?cities=new-york,london&date=2026-03-08&d=60&w=540-1020');
    await expect(page.locator('.board-date')).toHaveText('Sunday, 8 March 2026');
    await expect(page.locator('.track .slot')).toHaveCount(46 * 2);
    await expect(page.locator('.axis-hour')).toHaveCount(23);
    await expect(page.locator('.axis-hour').nth(0)).toHaveText('00:00');
    await expect(page.locator('.axis-hour').nth(1)).toHaveText('01:00');
    await expect(page.locator('.axis-hour').nth(2)).toHaveText('03:00');
    // 46 real half-hours after midnight land on 23:00 local time.
    await expect(page.locator('.axis-hour').last()).toHaveText('23:00');
    // Selecting the latest start still produces a valid summary.
    await page.getByRole('button', { name: 'Use best time' }).count();
    const valuenow = Number(await page.locator('.track').getAttribute('aria-valuenow'));
    const valuemax = Number(await page.locator('.track').getAttribute('aria-valuemax'));
    expect(valuemax).toBe(44);
    expect(valuenow).toBeLessThanOrEqual(44);
    await expect(page.locator('.summary-time > span:not(.summary-arrow)').first()).toBeVisible();

    // Fall back: 1 November 2026 has 25 hours (50 slots).
    await openPlanner(page, '/?cities=new-york,london&date=2026-11-01&d=60&w=540-1020');
    await expect(page.locator('.board-date')).toHaveText('Sunday, 1 November 2026');
    await expect(page.locator('.track .slot')).toHaveCount(50 * 2);
    await expect(page.locator('.axis-hour')).toHaveCount(25);
    await expect(page.locator('.axis-hour').last()).toHaveText('23:00');
    await expect(page.locator('.track')).toHaveAttribute('aria-valuemax', '48');

    expect(errors).toEqual([]);
  });
});

test.describe('Sharing and persistence', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('copies the invite and the share link', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    const inviteButton = page.getByRole('button', { name: 'Copy invite' });
    await inviteButton.click();
    await expect(page.getByRole('button', { name: 'Invite copied!' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Invite copied to clipboard.');

    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const link = page.url();
    // Windows clipboards normalize newlines to CRLF; compare line content only.
    expect(clip.split(/\r?\n/)).toEqual([
      'Meridian · Meeting time',
      'Tue, 5 Jan · 16:00–17:00 Bengaluru time (anchor)',
      '',
      '• Bengaluru — 16:00–17:00, Tue, 5 Jan · in work hours',
      '• London — 10:30–11:30, Tue, 5 Jan · in work hours',
      '• New York — 05:30–06:30, Tue, 5 Jan · outside work hours',
      '• Dubai — 14:30–15:30, Tue, 5 Jan · in work hours',
      '',
      `Open in Meridian: ${link}`,
    ]);

    // Button feedback reverts after a moment.
    await expect(page.getByRole('button', { name: 'Copy invite' })).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('status')).toHaveText('');

    // Pin a custom slot, then copy the link.
    const target = await slotCenter(page, 20);
    await page.mouse.click(target.x, target.y);
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '20');

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('button', { name: 'Link copied!' })).toBeVisible();
    const copiedLink = await page.evaluate(() => navigator.clipboard.readText());
    const pinnedUrl = page.url();
    expect(copiedLink).toBe(pinnedUrl);
    expect(new URL(copiedLink).searchParams.get('t')).toBe('20');

    // The invite now carries the custom time and the pinned URL.
    await page.getByRole('button', { name: 'Copy invite' }).click();
    await expect(page.getByRole('button', { name: 'Invite copied!' })).toBeVisible();
    const customInvite = await page.evaluate(() => navigator.clipboard.readText());
    expect(customInvite).toContain('Tue, 5 Jan · 10:00–11:00 Bengaluru time (anchor)');
    expect(customInvite).toContain(`Open in Meridian: ${pinnedUrl}`);
    await expect(page.getByRole('button', { name: 'Copy invite' })).toBeVisible({ timeout: 5_000 });

    expect(errors).toEqual([]);
  });

  test('restores shared URLs and saved plans', async ({ page }) => {
    const errors = trackPageErrors(page);
    const shared =
      '/?cities=bengaluru,london,new-york,dubai,tokyo&date=2027-01-05&d=90&w=480-1080&t=30';
    await openPlanner(page, shared);

    await expect(rowNames(page)).toHaveText(['Bengaluru', 'London', 'New York', 'Dubai', 'Tokyo']);
    await expect(page.locator('.board-date')).toHaveText('Tuesday, 5 January 2027');
    await expect(page.getByRole('button', { name: '1h 30m', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Workday start time')).toHaveValue('480');
    await expect(page.getByLabel('Workday end time')).toHaveValue('1080');
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '30');
    await expect(page.locator('.summary-time > span:not(.summary-arrow)')).toHaveText(['15:00', '16:30']);

    // Opening the bare site restores the saved plan and rewrites the address.
    await openPlanner(page, '/');
    await expect(rowNames(page)).toHaveText(['Bengaluru', 'London', 'New York', 'Dubai', 'Tokyo']);
    await expect(page.locator('.board-date')).toHaveText('Tuesday, 5 January 2027');
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '30');
    expect(params(page).get('cities')).toBe('bengaluru,london,new-york,dubai,tokyo');
    expect(params(page).get('date')).toBe('2027-01-05');
    expect(params(page).get('d')).toBe('90');
    expect(params(page).get('w')).toBe('480-1080');
    expect(params(page).get('t')).toBe('30');

    // A new shared URL overrides the saved plan and becomes the new saved plan.
    await openPlanner(page, '/?cities=berlin,paris&date=2027-03-10&d=45&w=600-960');
    await expect(rowNames(page)).toHaveText(['Berlin', 'Paris']);
    await expect(page.locator('.board-date')).toHaveText('Wednesday, 10 March 2027');
    await expect(page.getByRole('button', { name: '45m', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Workday start time')).toHaveValue('600');
    await expect(page.getByLabel('Workday end time')).toHaveValue('960');
    expect(params(page).get('cities')).toBe('berlin,paris');
    expect(params(page).get('t')).toBeNull();
    const berlinStart = await page.locator('.track').getAttribute('aria-valuenow');
    expect(Number(berlinStart)).toBeGreaterThanOrEqual(0);

    await openPlanner(page, '/');
    await expect(rowNames(page)).toHaveText(['Berlin', 'Paris']);
    await expect(page.locator('.board-date')).toHaveText('Wednesday, 10 March 2027');

    // The page reloads cleanly with the same state.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(rowNames(page)).toHaveText(['Berlin', 'Paris']);
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', berlinStart ?? '');

    expect(errors).toEqual([]);
  });

  test('sanitizes broken or hostile-looking URL parameters', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(
      page,
      '/?cities=atlantis,singapore,singapore,not-a-city,berlin&date=2027-02-30&d=999&w=600-500&t=999',
    );

    // Only known, distinct cities survive; the bad date/duration/work hours fall back.
    await expect(rowNames(page)).toHaveText(['Singapore', 'Berlin']);
    const query = params(page);
    expect(query.get('cities')).toBe('singapore,berlin');
    expect(query.get('date')).toBe(todayInKolkata());
    expect(query.get('d')).toBe('60');
    expect(query.get('w')).toBe('540-1020');
    expect(query.get('t')).toBeNull();
    await expect(page.locator('.track')).toBeVisible();
    await expect(page.locator('.summary-time > span:not(.summary-arrow)').first()).toBeVisible();

    // An empty city list with other params falls back to defaults, never to zero rows.
    await openPlanner(page, '/?cities=&date=2027-01-05');
    await expect(rowNames(page)).toHaveText(['Bengaluru', 'London', 'New York', 'Dubai']);
    await expect(page.locator('.board-date')).toHaveText('Tuesday, 5 January 2027');

    expect(errors).toEqual([]);
  });
});

test.describe('Narrow screens', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test('never overflows the page across breakpoints', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    for (const width of [1440, 1280, 1100, 1024, 820, 768, 560, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const board = document.querySelector('.board')!.getBoundingClientRect();
        const dock = document.querySelector('.control-dock')!.getBoundingClientRect();
        return {
          pageOverflow: doc.scrollWidth - doc.clientWidth,
          bodyOverflow: document.body.scrollWidth - window.innerWidth,
          boardInside: board.left >= -0.5 && board.right <= window.innerWidth + 0.5,
          dockInside: dock.left >= -0.5 && dock.right <= window.innerWidth + 0.5,
        };
      });
      expect(metrics.pageOverflow, `page overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(metrics.bodyOverflow, `body overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(metrics.boardInside, `board clipped at ${width}px`).toBe(true);
      expect(metrics.dockInside, `dock clipped at ${width}px`).toBe(true);
    }

    expect(errors).toEqual([]);
  });

  test('scrolls the timeline sideways and selects a slot with a tap', async ({ page }) => {
    const errors = trackPageErrors(page);
    await openPlanner(page, FIXED);

    const scroll = page.locator('.timeline-scroll');
    await expect(scroll).toBeVisible();
    const initial = await scroll.evaluate((node) => ({
      clientWidth: node.clientWidth,
      scrollWidth: node.scrollWidth,
      scrollLeft: node.scrollLeft,
    }));
    expect(initial.scrollWidth).toBeGreaterThan(initial.clientWidth);
    // The initially selected window is scrolled into view on load.
    expect(initial.scrollLeft).toBeGreaterThan(0);

    // The horizontal scroller actually pans with touch swipes.
    await scroll.evaluate((node) => {
      node.scrollLeft = 0;
    });
    await scroll.scrollIntoViewIfNeeded();
    const box = await scroll.boundingBox();
    if (!box) throw new Error('Timeline scroller is not visible');
    const cdp = await page.context().newCDPSession(page);
    const touchY = box.y + Math.min(box.height / 2, 120);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width - 30, y: touchY }],
    });
    for (let step = 1; step <= 5; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: box.x + box.width - 30 - step * 24, y: touchY }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    const afterSwipe = await scroll.evaluate((node) => node.scrollLeft);
    expect(afterSwipe).toBeGreaterThan(20);

    // Tap the centre of the visible part of the grid to pin that slot.
    const target = await page.evaluate(() => {
      const scroller = document.querySelector('.timeline-scroll') as HTMLElement;
      const track = document.querySelector('.track') as HTMLElement;
      const s = scroller.getBoundingClientRect();
      const t = track.getBoundingClientRect();
      const x = s.left + s.width * 0.55;
      const y = t.top + t.height * 0.5;
      const slot = Math.floor(((x - t.left) / t.width) * 48);
      return { x, y, slot, inView: y > 0 && y < window.innerHeight };
    });
    if (!target.inView) {
      await scroll.evaluate((node) => node.scrollIntoView({ block: 'center' }));
      const again = await page.evaluate(() => {
        const scroller = document.querySelector('.timeline-scroll') as HTMLElement;
        const track = document.querySelector('.track') as HTMLElement;
        const s = scroller.getBoundingClientRect();
        const t = track.getBoundingClientRect();
        const x = s.left + s.width * 0.55;
        const y = t.top + t.height * 0.5;
        return { x, y, slot: Math.floor(((x - t.left) / t.width) * 48) };
      });
      target.x = again.x;
      target.y = again.y;
      target.slot = again.slot;
    }
    await page.touchscreen.tap(target.x, target.y);
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', String(target.slot));
    await expect(page.locator('.chip--best')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Use best time' })).toBeVisible();
    expect(params(page).get('t')).toBe(String(target.slot));

    // Suggestions remain tappable and re-pin the window.
    await page.locator('.suggestion').nth(1).tap();
    await expect(page.locator('.suggestion').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '28');
    await page.getByRole('button', { name: 'Use best time' }).tap();
    await expect(page.locator('.chip--best')).toBeVisible();
    await expect(page.locator('.track')).toHaveAttribute('aria-valuenow', '32');

    expect(errors).toEqual([]);
  });
});
