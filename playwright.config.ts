import { defineConfig, devices } from '@playwright/test';

/**
 * E2E sur l'export statique (npm run build puis npm run test:e2e).
 * CHROME_PATH permet d'utiliser un Chrome déjà installé (sinon : npx playwright install chromium).
 */
const executablePath = process.env.CHROME_PATH;
const launchOptions = executablePath ? { executablePath } : {};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  webServer: { command: 'node scripts/serve.mjs', url: 'http://localhost:4173/fr/', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, launchOptions } },
  ],
});
