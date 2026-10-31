import { defineConfig } from '@playwright/test';

// Runs against the real built app and the real backend from the Docker stack, seeded with scripts/seed-demo.ts.
// A second copy of the app points at a port nothing listens on, to see the backend-down page for real.
const APP_PORT = 3004;
const DEAD_BACKEND_APP_PORT = 3005;

export const APP_URL = `http://localhost:${APP_PORT}`;
export const DEAD_BACKEND_APP_URL = `http://localhost:${DEAD_BACKEND_APP_PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',
  timeout: 30_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: APP_URL, screenshot: 'off', trace: 'off' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: [
    {
      command: 'npm run build && npm run start',
      url: APP_URL,
      env: { PORT: String(APP_PORT) },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run start',
      port: DEAD_BACKEND_APP_PORT, // not a url: this copy answers 503 on purpose, which a url check reads as not ready
      env: { PORT: String(DEAD_BACKEND_APP_PORT), API_URL: 'http://localhost:9/api' },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
