const { defineConfig } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const path = require('node:path');
const artifacts = path.resolve(__dirname, '../../.integration');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '**/*.spec.cjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: path.join(artifacts, 'browser-results'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(artifacts, 'playwright-results.json') }],
    ['html', { outputFolder: path.join(artifacts, 'playwright-report'), open: 'never' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:4174',
    channel: process.env.E2E_BROWSER_CHANNEL === 'chromium' ? undefined :
      (process.env.E2E_BROWSER_CHANNEL || 'chrome'),
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
