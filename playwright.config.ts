import { defineConfig } from '@playwright/test';

/**
 * Browser-Tests für /e-rechnung-erstellen. Laufen gegen den Produktions-Build:
 *   npx next build && npx playwright test
 * PW_CHANNEL=chrome nutzt ein installiertes Chrome statt des Playwright-Chromiums.
 * E2E_BASE_URL prüft stattdessen eine laufende Instanz (dann wird kein Server gestartet).
 */
const PORT = 3210;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: './out/playwright',
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || undefined,
    locale: 'de-DE',
    acceptDownloads: true,
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `npx next start -p ${PORT}`, url: `${baseURL}/e-rechnung-erstellen`, reuseExistingServer: true, timeout: 60_000 },
});
