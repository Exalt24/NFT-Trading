import { expect, test, type Page } from '@playwright/test';
import { APP_URL, DEAD_BACKEND_APP_URL } from '../../playwright.config';

// Needs the Docker stack up and seeded (scripts/seed-demo.ts): 5 NFTs listed, tokens 2, 4, 5, 7 and 8.
// Token 2 is "Abyssal Wave" at 0.25 ETH, and token 3 ("Neural Core") was bought, so it is not listed.

const SHOTS = 'test-results';

async function shot(page: Page, name: string, testInfo: { project: { name: string } }) {
  await page.screenshot({ path: `${SHOTS}/${testInfo.project.name}-${name}.png`, fullPage: true });
}

test('the listings page shows the seeded listings from the backend', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Listings', level: 1 })).toBeVisible();
  await expect(page.getByText('Showing 5 of 5 listings')).toBeVisible();
  const wave = page.getByRole('link', { name: /Abyssal Wave/ });
  await expect(wave).toContainText('0.25 ETH');
  await expect(wave.locator('img')).toBeVisible();
  await shot(page, 'listings', testInfo);
});

test('the pages do not scroll sideways at this width', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Showing 5 of 5 listings').waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.goto('/nft/2');
  await page.getByRole('heading', { name: 'Abyssal Wave' }).waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('search and price filter end up in the URL and narrow the listings', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByLabel('Search by name, token id or seller').fill('wave');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/q=wave/);
  await expect(page.getByText('Showing 1 of 5 listings')).toBeVisible();

  await page.goto('/');
  await page.getByLabel('Min price (ETH)').fill('0.5');
  await page.getByLabel('Max price (ETH)').fill('1');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/min=0\.5&max=1/);
  await expect(page.getByText('Showing 2 of 5 listings')).toBeVisible();
  await shot(page, 'filtered', testInfo);
});

test('a bad price shows a message under the field and keeps every listing', async ({ page }) => {
  await page.goto('/?min=abc');
  await expect(page.getByRole('alert')).toHaveText('Enter a price in ETH, for example 0.5');
  await expect(page.getByText('Showing 5 of 5 listings')).toBeVisible();
});

test('the filters work with JavaScript turned off', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(APP_URL);
  await page.getByLabel('Search by name, token id or seller').fill('wave');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/q=wave/);
  await expect(page.getByText('Showing 1 of 5 listings')).toBeVisible();
  await context.close();
});

test('a card opens the NFT detail page', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Abyssal Wave/ }).click();
  await expect(page).toHaveURL(/\/nft\/2$/);
  await expect(page.getByRole('heading', { name: 'Abyssal Wave', level: 1 })).toBeVisible();
  await expect(page.getByTestId('price')).toHaveText('0.25 ETH');
  await expect(page.getByText('Rarity: Epic')).toBeVisible();
  await shot(page, 'detail', testInfo);
});

test('an NFT that is minted but not for sale says so', async ({ page }) => {
  await page.goto('/nft/3');
  await expect(page.getByTestId('price')).toHaveText('Not listed for sale');
});

test('an unknown token is a real 404 page', async ({ page }, testInfo) => {
  const response = await page.goto('/nft/9999');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
  await expect(page.getByText('NFT #9999 does not exist.')).toBeVisible();
  await shot(page, 'not-found', testInfo);
});

test('a token id that is not a number is a 404 too', async ({ page }) => {
  const response = await page.goto('/nft/abc');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});

test('the watch form shows field errors without a page reload, then saves', async ({ page }, testInfo) => {
  await page.goto('/nft/2');
  await page.getByRole('heading', { name: 'Abyssal Wave' }).waitFor();
  await page.evaluate(() => {
    (window as unknown as { __loadedOnce: boolean }).__loadedOnce = true;
  });

  await page.getByRole('button', { name: 'Watch this NFT' }).click();
  await expect(page.getByText('Enter your email address')).toBeVisible();
  await expect(page.getByText('Enter the price in ETH')).toBeVisible();

  await page.getByLabel('Email').fill('nope');
  await page.getByLabel('Alert me at or below (ETH)').fill('-3');
  await page.getByRole('button', { name: 'Watch this NFT' }).click();
  await expect(page.getByText('That does not look like an email address')).toBeVisible();
  await expect(page.getByText('Enter a price in ETH, for example 0.5')).toBeVisible();
  await shot(page, 'watch-errors', testInfo);

  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Alert me at or below (ETH)').fill('0.2');
  await page.getByRole('button', { name: 'Watch this NFT' }).click();
  await expect(page.getByTestId('watch-saved')).toContainText('ada@example.com');
  await expect(page.getByTestId('watch-saved')).toContainText('0.2 ETH');

  expect(await page.evaluate(() => (window as unknown as { __loadedOnce?: boolean }).__loadedOnce)).toBe(true);
  await shot(page, 'watch-saved', testInfo);
});

test('the watch form validates on the server with JavaScript turned off', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${APP_URL}/nft/4`);
  await page.getByLabel('Email').fill('bad');
  await page.getByLabel('Alert me at or below (ETH)').fill('1');
  await page.getByRole('button', { name: 'Watch this NFT' }).click();
  await expect(page.getByText('That does not look like an email address')).toBeVisible();
  await expect(page.getByLabel('Alert me at or below (ETH)')).toHaveValue('1');
  await page.getByLabel('Email').fill('grace@example.com');
  await page.getByRole('button', { name: 'Watch this NFT' }).click();
  await expect(page.getByTestId('watch-saved')).toContainText('grace@example.com');
  await context.close();
});

test('a slow navigation shows the loading bar', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Showing 5 of 5 listings').waitFor();
  await page.route('**/*.data*', async route => {
    // FAST-OK: the delay IS the slow loader this test simulates, so the pending state has time to show
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole('link', { name: /Abyssal Wave/ }).click();
  await expect(page.getByRole('progressbar', { name: 'Loading' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Abyssal Wave', level: 1 })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

test('with the backend unreachable the page says so with a 503', async ({ page }, testInfo) => {
  const response = await page.goto(DEAD_BACKEND_APP_URL);
  expect(response?.status()).toBe(503);
  await expect(page.getByRole('heading', { name: 'Backend unavailable' })).toBeVisible();
  await expect(page.getByText('not reachable')).toBeVisible();
  await shot(page, 'backend-down', testInfo);
});
