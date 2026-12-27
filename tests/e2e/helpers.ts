import { expect, type Page } from '@playwright/test';

/** Collects console errors and uncaught page errors for the lifetime of a page. */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

/** Waits for fonts and the first rendered board. */
export async function openPlanner(page: Page, path = '/') {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.board-date')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

export function rowNames(page: Page) {
  return page.locator('.city-label-name');
}

export function suggestionCards(page: Page) {
  return page.locator('.suggestion');
}

export function summaryCityNames(page: Page) {
  return page.locator('.summary-city-name');
}

/** Returns the center point of a half-hour slot on the timeline grid. */
export async function slotCenter(page: Page, slot: number, slots = 48) {
  const track = page.locator('.track');
  // Slots are real pointer targets, so make sure the grid is scrolled into the
  // viewport before reading its geometry.
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error('Timeline track is not visible');
  return {
    x: box.x + ((slot + 0.5) / slots) * box.width,
    y: box.y + box.height / 2,
  };
}

export async function searchAndAddCity(page: Page, query: string, name: string) {
  const input = page.locator('.search-input');
  await input.click();
  await input.fill(query);
  const option = page.locator('.search-option', { hasText: name }).first();
  await expect(option).toBeVisible();
  await option.click();
  await expect(input).toHaveValue('');
}
