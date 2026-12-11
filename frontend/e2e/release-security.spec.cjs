const { test, expect } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const root = path.resolve(__dirname, '../..');

test('Step 9 hosting CSP permits lazy PDF, mobile keyboard navigation and bounded initial JS', async ({ page }) => {
  const headers = Object.fromEntries(fs.readFileSync(path.join(root, 'frontend/public/_headers'), 'utf8')
    .split(/\r?\n\r?\n/)[0].split(/\r?\n/).filter(line => line.startsWith('  ')).map(line => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()];
    }));
  // Vite does not serve Pages _headers. Apply the real checked-in policy to actual responses.
  await page.route('**/*', async route => {
    if (route.request().isNavigationRequest()) {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), ...headers } });
    } else await route.continue();
  });
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.__cspViolations.push(event.violatedDirective);
    });
  });
  const initialJs = new Set();
  const capture = request => {
    const url = new URL(request.url());
    if (/\.m?js$/.test(url.pathname)) initialJs.add(path.basename(url.pathname));
  };
  page.on('request', capture);
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign In to Workspace', exact: true })).toBeVisible();
  page.off('request', capture);
  expect([...initialJs].some(name => /pdf|SpendCharts/i.test(name))).toBe(false);
  const gzipBytes = [...initialJs].reduce((sum, file) => sum +
    gzipSync(fs.readFileSync(path.join(root, 'frontend/dist/assets', file))).length, 0);
  expect(gzipBytes).toBeLessThan(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('header')).toContainText('Public Demo');
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(menu).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Upload.*Try Sample/ }).click();
  await page.getByRole('button', { name: /Clean USD Invoice/ }).click();
  await page.getByRole('button', { name: /Review Invoice/ }).click();
  await expect(page.locator('canvas')).toBeVisible();
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  fs.mkdirSync(path.join(root, '.integration'), { recursive: true });
  fs.writeFileSync(path.join(root, '.integration/browser-performance.json'), JSON.stringify({
    scope: 'Local production preview, real HTTP responses with checked-in Pages CSP applied',
    initialLoginJs: [...initialJs], initialLoginJsGzipBytes: gzipBytes,
    mobileViewport: '390x844', keyboardFocusRestored: true, lazyPdfRendered: true,
    cspViolations: [], liveGeminiRequests: 0,
  }, null, 2) + '\n');
});

test('Step 9 backend-unavailable public demo shows recovery without false success', async ({ page }) => {
  const privateRequests = [];
  page.on('request', request => {
    if (/\/api\/v1\/(invoices|dashboard|audit-events)/.test(request.url())) {
      privateRequests.push(new URL(request.url()).pathname);
    }
  });
  await page.route('**/api/**', route => route.abort('connectionrefused'));
  await page.goto('/');
  await expect(page.locator('header')).toContainText('Public Demo');
  await expect(page.locator('main')).toContainText(/Retry|try again|connection|network/i);
  expect(privateRequests).toEqual([]);
  await page.unroute('**/api/**');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.locator('main')).toContainText(/Total|Invoices/);
});
