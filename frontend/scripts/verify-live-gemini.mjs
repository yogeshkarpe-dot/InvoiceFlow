// Explicit, single-request live verification. Never included in ordinary regression runs.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

if (process.env.RUN_LIVE_GEMINI !== '1') throw new Error('Set RUN_LIVE_GEMINI=1 explicitly');
const require = createRequire(import.meta.url);
const { chromium, expect } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const root = path.resolve(import.meta.dirname, '../..');
const origin = process.env.E2E_BASE_URL || 'http://localhost:4175';
const reportPath = path.join(root, '.integration/live-gemini-browser.json');
const report = { date: new Date().toISOString(), fixture: 'samples/northstar_clean.pdf',
  uploadRequests: 0, result: 'not_started' };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext();
const page = await context.newPage();
try {
  await page.goto(origin + '/register');
  await page.getByLabel('Full Name', { exact: true }).fill('Live Gemini Synthetic Verification');
  await page.getByLabel('Work Email').fill(`live-${randomUUID()}@test.example`);
  const password = randomUUID() + 'Synthetic1';
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /Create.*Workspace/ }).click();
  await expect(page.locator('header')).toContainText('Private Workspace');
  await page.getByRole('button', { name: /Upload.*Try Sample/ }).click();
  await page.getByLabel('Choose invoice file (PDF, PNG, or JPEG)').setInputFiles(
    path.join(root, 'samples/northstar_clean.pdf'));
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/invoices/upload')) report.uploadRequests++;
  });
  const uploadResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/invoices/upload'), { timeout: 60000 });
  await page.getByRole('button', { name: /Run Live Extraction/ }).click();
  const response = await uploadResponse;
  report.httpStatus = response.status();
  const body = await response.json();
  if (response.status() !== 201) {
    report.error = body.error;
    await expect(page.getByRole('dialog')).toContainText(/failed|unable|invalid|configuration|limit|timeout/i);
    report.errorFeedbackVerified = true;
    report.result = 'failed';
    process.exitCode = 1;
  } else {
    report.extractedData = body.extracted_data;
    report.validationStatus = body.validation_status;
    report.validationIssues = body.validation_issues;
    report.model = body.metadata.model;
    const probe = spawnSync(path.join(root, 'backend/.venv/Scripts/python.exe'),
      [path.join(root, 'backend/scripts/integration_probe.py'), 'invoice', body.invoice_id],
      { encoding: 'utf8', env: process.env });
    expect(probe.status).toBe(0);
    report.postgres = JSON.parse(probe.stdout);
    await page.getByRole('button', { name: /Review Invoice/ }).click();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('#review-invoice-number')).toHaveValue('INV-2026-1042');
    await expect(page.getByLabel(/^Grand Total/)).toHaveValue('1540.00');
    expect(report.validationStatus).toBe('passed');
    expect(report.postgres.total).toBe('1540.00');
    report.result = 'passed';
  }
  expect(report.uploadRequests).toBe(1);
  await page.screenshot({ path: path.join(root, '.integration/live-gemini-browser.png'), fullPage: true });
} catch (error) {
  // No browser request headers, authentication bundles or raw provider credentials are reported.
  report.result = 'failed';
  report.failureType = error.constructor.name;
  process.exitCode = 1;
} finally {
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  await browser.close();
}
console.log(JSON.stringify(report));
