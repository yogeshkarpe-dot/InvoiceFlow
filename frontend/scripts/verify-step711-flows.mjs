import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const require = createRequire(import.meta.url);
const { chromium, expect } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const origin = process.env.QA_ORIGIN || 'http://localhost:4173';
const out = path.resolve('../docs/qa/step711');
fs.mkdirSync(out, { recursive: true });
const results = { date: new Date().toISOString(), flows: [], settings: [], errors: [], requests: [], workers: [] };
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.on('pageerror', error => results.errors.push(error.message));
page.on('worker', worker => results.workers.push(new URL(worker.url()).pathname));
page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/api/')) results.requests.push({ method: r.method(), path: new URL(r.url()).pathname }); });
const save = () => fs.writeFileSync(path.join(out, 'flow-results.json'), JSON.stringify(results, null, 2));
async function flow(name, fn) {
  try { await fn(); results.flows.push({ name, status: 'passed' }); }
  catch (error) { results.flows.push({ name, status: 'failed', error: error.message }); await page.screenshot({ path: path.join(out, `failure-${results.flows.length}.png`), fullPage: true }); }
  save();
}
async function open(route) { await page.goto(origin + route); await page.waitForLoadState('networkidle'); }
try {
  const seed = await (await page.request.get(origin + '/api/v1/demo/invoices?page_size=50')).json();
  await flow('synthetic extraction progress, PDF worker, approval and immutable state', async () => {
    await open('/');
    await page.route('**/api/v1/demo/extract-sample', async route => { await new Promise(r => setTimeout(r, 900)); await route.continue(); });
    await page.getByRole('button', { name: /Upload.*Try Sample/ }).click();
    await page.getByRole('button', { name: /Clean USD Invoice/ }).click();
    await expect(page.getByRole('dialog')).toContainText(/Extracting|Processing|Verifying|Uploading/);
    await page.getByRole('button', { name: /Review Invoice/ }).click();
    await page.waitForURL('**/invoices/*');
    await expect(page.locator('canvas')).toBeVisible();
    await expect.poll(() => page.locator('canvas').evaluate(el => el.width)).toBeGreaterThan(100);
    assert.ok(results.workers.some(url => url.includes('pdf.worker.min') && url.endsWith('.mjs')));
    results.reviewResources = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /pdf|worker/.test(r.name)).map(r => new URL(r.name).pathname));
    await page.getByRole('button', { name: 'Approve Invoice', exact: true }).first().click();
    await page.getByRole('button', { name: 'Confirm Approval', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('main')).toContainText(/Approved/);
    await expect(page.locator('#review-invoice-number')).toHaveAttribute('readonly', '');
    await page.screenshot({ path: path.join(out, 'sample-approved.png'), fullPage: true });
    await page.unroute('**/api/v1/demo/extract-sample');
  });
  await flow('duplicate acknowledgement and reason gate, override approval', async () => {
    const duplicate = seed.items.find(i => i.duplicate_status === 'potential_duplicate');
    await open('/invoices/' + duplicate.id);
    await page.getByRole('button', { name: /Approve with Override/ }).first().click();
    const dialog = page.getByRole('dialog');
    const confirm = dialog.getByRole('button', { name: /Override.*Approv|Approv.*Override/ });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('checkbox').check();
    await dialog.getByLabel(/Override Reason/).fill('Synthetic QA: separate invoice confirmed.');
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('main')).toContainText(/Approved/);
  });
  await flow('validation gate, correction, deterministic revalidation and rejection', async () => {
    const failed = seed.items.find(i => i.validation_status === 'failed');
    await open('/invoices/' + failed.id);
    await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeDisabled();
    const detail = await (await page.request.get(origin + '/api/v1/demo/invoices/' + failed.id)).json();
    const expected = detail.validation_issues.find(i => i.field === 'total_amount' && i.expected)?.expected;
    assert.ok(expected);
    await page.locator('#review-total-amount').fill(expected);
    await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: /Reject\.\.\./, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Confirm Rejection' })).toBeDisabled();
    await dialog.getByRole('textbox').fill('Synthetic QA: intentionally rejected after validation.');
    await dialog.getByRole('button', { name: 'Confirm Rejection' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#review-invoice-number')).toHaveAttribute('readonly', '');
  });
  await flow('audit, CSV download, demo isolation and confirmed reset', async () => {
    await open('/audit');
    await expect(page.locator('main')).toContainText(/Approved|Rejected/);
    await open('/invoices');
    await page.getByRole('button', { name: 'Export filtered invoices to CSV' }).click();
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('dialog').getByRole('button', { name: /Download|Export CSV/ }).click();
    const download = await downloadEvent;
    const csv = fs.readFileSync(await download.path(), 'utf8');
    assert.ok(csv.includes('invoice_number') && csv.length > 100);
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(origin);
    assert.equal(await otherPage.evaluate(() => sessionStorage.length), 0);
    await other.close();
    await page.getByRole('button', { name: 'Reset Demo', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /Reset Demo/ }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    assert.ok(results.requests.filter(r => r.method !== 'GET').every(r => r.path.startsWith('/api/v1/demo/')));
  });
  const email = `step711-${randomUUID().slice(0, 8)}@example.com`;
  const password = 'Qa-' + randomUUID() + '7';
  await flow('registration creates isolated empty private workspace', async () => {
    await open('/register');
    await page.getByLabel('Full Name', { exact: true }).fill('Step 7.11 Synthetic Reviewer');
    await page.getByLabel('Work Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: /Create.*Account|Create.*Workspace/ }).click();
    await page.waitForURL(origin + '/');
    await expect(page.locator('main')).toContainText(/empty|first invoice|No invoices/i);
    assert.ok(!await page.locator('main').innerText().then(t => t.includes('INV-2026-884')));
    const cookies = await context.cookies();
    const refresh = cookies.find(c => c.name === 'invoiceflow_refresh_token');
    assert.ok(refresh?.httpOnly && refresh.path === '/api/v1/auth' && refresh.sameSite === 'Lax');
    assert.ok(await page.evaluate(() => !Object.entries({ ...localStorage, ...sessionStorage }).some(([k,v]) => /access_token|refresh_token|eyJ/.test(k+v))));
  });
  await flow('profile settings, responsive forms and profile update', async () => {
    await open('/settings/profile');
    await page.locator('#profile-full-name').fill('Step 7.11 Reviewed Profile');
    await page.getByRole('button', { name: /Save Profile|Save Changes/ }).click();
    await expect(page.locator('#profile-full-name')).toHaveValue('Step 7.11 Reviewed Profile');
    for (const [width,height] of [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,800]]) {
      await page.setViewportSize({ width, height });
      const r = await page.evaluate(() => ({ width:innerWidth, scrollWidth:document.documentElement.scrollWidth }));
      if (process.env.AXE_CORE_PATH) {
        await page.addScriptTag({ path: process.env.AXE_CORE_PATH });
        r.violations = await page.evaluate(async () => (await window.axe.run()).violations.map(v => ({ id:v.id, nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary,html:n.html})) })));
      }
      results.settings.push(r);
      if ([1440,390,360].includes(width)) await page.screenshot({ path: path.join(out, `settings-${width}.png`), fullPage:true });
      assert.equal(r.scrollWidth,r.width);
    }
  });
  await page.setViewportSize({width:1440,height:900});
  await flow('logout and login restore private workspace without token storage', async () => {
    await page.getByRole('button', { name: /Account menu for/ }).click();
    await page.getByRole('menuitem', { name: /Sign Out \(Return to Demo\)/ }).click();
    await open('/login');
    await page.getByLabel(/Email/).fill(email);
    await page.getByLabel('Password', { exact:true }).fill(password);
    await page.getByRole('button', {name:'Sign In to Workspace',exact:true}).click();
    await page.waitForURL(origin + '/');
    await expect(page.locator('header')).toContainText(/Private Workspace/);
  });
  await flow('live upload validation and unconfigured Gemini recovery', async () => {
    const health = await (await page.request.get(origin + '/api/v1/health')).json();
    assert.equal(health.gemini_configured, false, 'This recovery audit requires an unconfigured Gemini environment to avoid real AI calls.');
    await open('/');
    await page.getByRole('button', { name: /Upload.*Try Sample/ }).click();
    await page.locator('input[type=file]').setInputFiles({ name:'invalid.pdf', mimeType:'application/pdf', buffer:Buffer.from('invalid document') });
    await page.getByRole('button', { name: /Run Live Extraction/ }).click();
    await expect(page.getByRole('dialog')).toContainText(/invalid|corrupt|failed|format/i);
    await page.getByRole('button', {name:'Back to File Selection'}).click();
    const detail = await (await page.request.get(origin + '/api/v1/demo/invoices/' + seed.items[0].id)).json();
    const sample = await page.request.get(origin + '/api/v1/demo/assets/' + detail.demo_asset_key);
    assert.equal(sample.status(),200);
    await page.locator('input[type=file]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:await sample.body()});
    await page.getByRole('button',{name:/Run Live Extraction/}).click();
    await expect(page.getByRole('dialog')).toContainText(/not configured|unavailable|failed/i);
    await page.screenshot({path:path.join(out,'upload-recovery.png'),fullPage:true});
    await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).first().click();
  });
  await flow('session-expired recovery after induced API 401 and failed refresh', async () => {
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    await page.route('**/api/v1/auth/refresh', r => r.fulfill({ status:401,contentType:'application/json',body:JSON.stringify({error:{code:'AUTH_TOKEN_INVALID',message:'Synthetic expired session'}}) }));
    await page.route('**/api/v1/audit-events**', r => r.fulfill({ status:401,contentType:'application/json',body:JSON.stringify({error:{code:'AUTH_TOKEN_INVALID',message:'Synthetic expired session'}}) }));
    await page.getByRole('link',{name:'Audit Log',exact:true}).first().click();
    await expect(page.getByRole('dialog')).toContainText(/Session.*Expired|session.*expired|Sign In Again/);
    assert.ok(!(await page.locator('main').innerText()).includes('Step 7.11 Reviewed Profile'));
    await page.screenshot({path:path.join(out,'session-expired.png'),fullPage:true});
    await page.getByRole('button',{name:/Sign In Again/}).click();
    await page.waitForURL('**/login?next=*');
  });
} finally {
  results.finalUrl = page.url();
  results.finalBody = (await page.locator('body').innerText()).slice(0,12000);
  save(); await browser.close();
}
console.log(JSON.stringify({flows:results.flows,settings:results.settings,errors:results.errors},null,2));
if (results.flows.some(f => f.status === 'failed') || results.errors.length || results.settings.some(r => r.violations?.length)) process.exitCode = 1;
