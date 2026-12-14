const { test: base, expect } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
// Independent visitors use the existing proxy IP contract; real rate limits stay enabled.
const test = base.extend({
  extraHTTPHeaders: async ({}, use) => {
    const suffix = randomUUID().replaceAll('-', '');
    await use({
      'X-Forwarded-For': `198.18.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}`,
      'X-Invoiceflow-Proxy-Secret': 'invoiceflow-e2e-proxy-shared-secret-synthetic',
    });
  },
});
const backend = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:8001';
const password = 'SyntheticPass2026!';
const sample = fs.readFileSync(path.join(root, 'samples/northstar_clean.pdf'));

function probe(action, id = '') {
  const result = spawnSync(process.env.E2E_PYTHON || path.join(root, 'backend/.venv/Scripts/python.exe'),
    [path.join(root, 'backend/scripts/integration_probe.py'), action, id], { encoding: 'utf8' });
  expect(result.status, 'Read-only PostgreSQL probe succeeds').toBe(0);
  return JSON.parse(result.stdout);
}
async function account(request) {
  const email = `step8-${randomUUID()}@test.example`;
  const response = await request.post(backend + '/api/v1/auth/register', {
    data: { full_name: 'Step Eight Synthetic', email, password },
  });
  expect(response.status()).toBe(201);
  const bundle = await response.json();
  return { email, id: bundle.user.id, headers: { Authorization: `Bearer ${bundle.access_token}` } };
}
async function login(page, email, pass = password) {
  await page.goto('/login');
  await page.getByLabel(/Email/).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('header')).toContainText('Private Workspace');
}
async function logout(page) {
  await page.getByRole('button', { name: /Account menu for/ }).click();
  const loggedOut = page.waitForResponse(response => response.url().endsWith('/auth/logout'));
  await page.getByRole('menuitem', { name: /Sign Out \(Return to Demo\)/ }).click();
  expect((await loggedOut).status()).toBe(200);
  await expect.poll(async () => (await page.context().cookies()).some(cookie =>
    cookie.name === 'invoiceflow_refresh_token')).toBe(false);
  // A protected settings route may redirect to sign-in after logout; verify public mode explicitly.
  await page.goto('/');
  await expect(page.locator('header')).toContainText('Demo mode');
}
async function uploadUi(page, name = 'valid') {
  await page.locator('header').getByRole('button', { name: /Invoice options/ }).click();
  await page.getByLabel('Choose invoice file (PDF, PNG, or JPEG)').setInputFiles({
    name: name + (name === 'image' ? '.png' : '.pdf'),
    mimeType: name === 'image' ? 'image/png' : 'application/pdf',
    buffer: name === 'image' ? fs.readFileSync(path.join(root, '.integration/fixtures/image.png'))
      : name === 'multipage' ? fs.readFileSync(path.join(root, 'samples/metro_electrical_multipage.pdf'))
      : name === 'mismatch' ? fs.readFileSync(path.join(root, '.integration/fixtures/mismatch.pdf')) : sample,
  });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let uploads = 0;
  await page.route('**/api/v1/invoices/upload', async route => {
    uploads++;
    await gate;
    await route.continue();
  });
  const responseEvent = page.waitForResponse(r => r.url().endsWith('/invoices/upload'));
  await page.getByRole('button', { name: /Process invoice/ }).evaluate(button => {
    button.click();
    button.click();
  });
  try {
    await expect(page.getByRole('dialog')).toContainText(/Extracting|Uploading|Processing/);
  } finally {
    release();
  }
  const response = await responseEvent;
  await page.unroute('**/api/v1/invoices/upload');
  expect(uploads).toBe(1);
  expect(response.status()).toBe(201);
  const body = await response.json();
  await page.getByRole('button', { name: /Review Invoice/ }).click();
  await page.waitForURL('**/invoices/*');
  return body;
}
async function apiUpload(request, user, name = 'valid') {
  return request.post(backend + '/api/v1/invoices/upload', {
    headers: user.headers,
    multipart: { file: { name: name + '.pdf', mimeType: 'application/pdf', buffer: sample } },
  });
}

test('E2E-01 registration, PostgreSQL account, empty workspace, restoration and invalid auth', async ({ page, request }) => {
  await page.goto('/settings/profile');
  await expect(page).toHaveURL(/login/);
  await page.goto('/register');
  const email = `step8-${randomUUID()}@test.example`;
  await page.getByLabel('Full Name', { exact: true }).fill('Step Eight Onboarding');
  await page.getByLabel('Work Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm Password', { exact: true }).fill(password);
  const registration = page.waitForResponse(r => r.url().endsWith('/auth/register'));
  await page.getByRole('button', { name: /Create account/i }).click();
  expect((await registration).status()).toBe(201);
  await expect(page.locator('header')).toContainText('Private Workspace');
  await expect(page.locator('main')).toContainText(/No invoices|empty|first invoice/i);
  expect(probe('user', email)).toEqual({ exists: true, full_name: 'Step Eight Onboarding' });
  await page.reload();
  await expect(page.locator('header')).toContainText('Private Workspace');
  await page.goto('/settings/profile');
  await expect(page.getByLabel('Full Name', { exact: true })).toHaveValue('Step Eight Onboarding');
  const cookies = await page.context().cookies();
  expect(cookies.find(c => c.name === 'invoiceflow_refresh_token')).toMatchObject({
    httpOnly: true, sameSite: 'Lax', path: '/api/v1/auth',
  });
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/access_token|refresh_token|eyJ/);
  await logout(page);
  for (const [data, status] of [
    [{ full_name: 'Synthetic', email, password }, 409],
    [{ full_name: 'Synthetic', email: 'bad-address', password }, 422],
    [{ full_name: 'Synthetic', email: 'synthetic@test.example', password: 'weak' }, 422],
  ]) {
    expect((await request.post(backend + '/api/v1/auth/register', { data })).status()).toBe(status);
  }
  expect((await request.post(backend + '/api/v1/auth/login', { data: { email, password: 'WrongPassword1' } })).status()).toBe(401);
});

test('E2E-02/03/04/06/08/09/10 private upload, correction recovery, decisions, CSV, audit and account', async ({ page, request }) => {
  const user = await account(request);
  await login(page, user.email);
  const extracted = await uploadUi(page, 'mismatch');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeDisabled();
  await expect(page.locator('main')).toContainText(/29,500|29500/);
  await page.getByLabel(/^Grand Total/).fill('29500.00');
  await page.getByRole('link', { name: 'Invoices', exact: true }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Leave without saving changes?');
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await page.getByLabel('Description', { exact: true }).first().fill('CafÃ©, "synthetic" support');
  await page.route('**/api/v1/invoices/' + extracted.invoice_id, route => route.request().method() === 'PATCH'
    ? route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Synthetic save failure', details: null } } })
    : route.continue());
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.locator('main')).toContainText('This service is temporarily unavailable. Try again shortly.');
  await expect(page.locator('main')).not.toContainText('Synthetic save failure');
  await expect(page.getByLabel(/^Grand Total/)).toHaveValue('29500.00');
  await page.unroute('**/api/v1/invoices/' + extracted.invoice_id);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByLabel(/^Grand Total/)).toHaveValue('29500.00');
  await expect(page.locator('main')).toContainText('Original file unavailable');
  await page.getByRole('button', { name: 'Approve Invoice', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Cancel/ }).click();
  expect(probe('invoice', extracted.invoice_id).status).toBe('needs_review');
  await page.getByRole('button', { name: 'Approve Invoice', exact: true }).click();
  await page.route('**/api/v1/invoices/' + extracted.invoice_id + '/approve', route =>
    route.fulfill({ status: 503, json: { error: {
      code: 'SERVICE_UNAVAILABLE', message: 'Synthetic approval failure', details: null,
    } } }));
  await page.getByRole('button', { name: 'Confirm Approval', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('This service is temporarily unavailable. Try again shortly.');
  await expect(page.getByRole('dialog')).not.toContainText('Synthetic approval failure');
  expect(probe('invoice', extracted.invoice_id).status).toBe('needs_review');
  await page.unroute('**/api/v1/invoices/' + extracted.invoice_id + '/approve');
  await page.getByRole('button', { name: 'Confirm Approval', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.locator('#review-invoice-number')).toHaveAttribute('readonly', '');
  const stored = probe('invoice', extracted.invoice_id);
  expect(stored).toMatchObject({ status: 'approved', owner: user.id, total: '29500.00', raw_total: '30000.0', line_count: 2, document_stored: false });
  expect(stored.events.filter(e => e.type === 'invoice.approved')).toHaveLength(1);
  await page.goto('/audit');
  await expect(page.locator('main')).toContainText(/Approved|approved/);
  await expect(page.locator('main')).not.toContainText('invoice.approved');
  await page.goto('/invoices');
  await expect(page.locator('main')).toContainText('STEP8-25000');
  await page.getByRole('button', { name: 'Export filtered invoices to CSV' }).click();
  await page.route('**/api/v1/invoices/export.csv**', route => route.fulfill({ status: 503,
    json: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Synthetic CSV failure', details: null } } }));
  await page.getByRole('dialog').getByRole('button', { name: /Download|Export CSV/ }).click();
  await expect(page.getByRole('dialog')).toContainText('This service is temporarily unavailable. Try again shortly.');
  await expect(page.getByRole('dialog')).not.toContainText('Synthetic CSV failure');
  await page.unroute('**/api/v1/invoices/export.csv**');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: /Download|Export CSV/ }).click();
  const csv = fs.readFileSync(await (await downloadEvent).path(), 'utf8');
  expect(csv).toContain('29500.00');
  expect(csv).toContain(extracted.invoice_id);
  await page.goto('/settings/profile');
  await page.getByLabel('Full Name', { exact: true }).fill('Step Eight Updated');
  await page.getByRole('button', { name: /Save Profile|Save Changes/ }).click();
  await expect.poll(() => probe('user', user.email).full_name).toBe('Step Eight Updated');
  await expect(page.getByRole('button', { name: /Account menu for/ })).toContainText('Step Eight Updated');
  await page.getByLabel('Current Password', { exact: true }).fill(password);
  await page.getByLabel('New Password', { exact: true }).fill('ChangedSynthetic2026!');
  await page.getByLabel('Confirm New Password', { exact: true }).fill('ChangedSynthetic2026!');
  const changed = page.waitForResponse(r => r.url().endsWith('/auth/change-password'));
  await page.getByRole('button', { name: /Change password/ }).click();
  expect((await changed).status()).toBe(200);
  await page.reload();
  await expect(page.locator('header')).toContainText('Private Workspace');
  await logout(page);
  expect((await request.post(backend + '/api/v1/auth/login', { data: { email: user.email, password } })).status()).toBe(401);
  await login(page, user.email, 'ChangedSynthetic2026!');
});

test('E2E-05/07/11 duplicate override, rejection, API ownership and account-switch cache', async ({ page, request }) => {
  const a = await account(request), b = await account(request);
  const first = await apiUpload(request, a);
  expect(first.status()).toBe(201);
  const id = (await first.json()).invoice_id;
  expect((await apiUpload(request, a)).status()).toBe(409);
  const other = await apiUpload(request, b);
  expect(other.status()).toBe(201);
  expect((await other.json()).duplicate_status).toBe('none');
  for (const suffix of ['', '/document', '/audit-events']) {
    expect((await request.get(backend + '/api/v1/invoices/' + id + suffix, { headers: b.headers })).status()).toBe(404);
  }
  expect((await request.patch(backend + '/api/v1/invoices/' + id, { headers: b.headers, data: { total_amount: '1.00' } })).status()).toBe(404);
  for (const action of ['approve', 'reject', 'validate']) {
    expect((await request.post(backend + '/api/v1/invoices/' + id + '/' + action,
      { headers: b.headers, data: action === 'reject' ? { rejection_reason: 'Unauthorized synthetic attempt' } : {} })).status()).toBe(404);
  }
  const csv = await request.get(backend + '/api/v1/invoices/export.csv', { headers: b.headers });
  expect(await csv.text()).not.toContain(id);
  const second = await apiUpload(request, a, 'eur');
  expect(second.status()).toBe(201);
  const duplicate = await second.json();
  expect(duplicate.duplicate_status).toBe('potential_duplicate');
  await login(page, a.email);
  await page.goto('/invoices/' + duplicate.invoice_id);
  await page.getByRole('button', { name: /Approve with Override/ }).first().click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: /Override.*Approv|Approv.*Override/ });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('checkbox').check();
  await dialog.getByLabel(/Override Reason/).fill('Confirmed distinct synthetic document');
  await confirm.click();
  await expect(dialog).toBeHidden();
  expect(probe('invoice', duplicate.invoice_id).status).toBe('approved');
  await page.goto('/invoices/' + id);
  await page.getByRole('button', { name: /Reject\.\.\./, exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('Synthetic rejection for integration verification');
  await page.getByRole('button', { name: 'Confirm Rejection' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  expect(probe('invoice', id).status).toBe('rejected');
  await logout(page);
  await login(page, b.email);
  await page.goto('/invoices/' + id);
  await expect(page.locator('main')).toContainText(/not found|unavailable/i);
  await expect(page.locator('main')).not.toContainText('Northstar Cloud Hosting');
});

test('E2E-12 public demo extraction, correction, approval, export, isolation and reset without DB writes', async ({ page, browser }) => {
  const before = probe('counts');
  const forbidden = [];
  page.on('request', request => {
    const pathname = new URL(request.url()).pathname;
    if (/^\/api\/v1\/(invoices|dashboard|audit-events)/.test(pathname)) forbidden.push(pathname);
  });
  await page.goto('/');
  await page.locator('header').getByRole('button', { name: /Invoice options/ }).click();
  await page.getByRole('button', { name: /Clean USD Invoice/ }).click();
  await page.getByRole('button', { name: /Review Invoice/ }).click();
  await expect(page.locator('canvas')).toBeVisible();
  const id = page.url().split('/').pop();
  await page.getByLabel(/^Grand Total/).fill('999.00');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeDisabled();
  await page.getByLabel(/^Grand Total/).fill('1540.00');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Approve Invoice', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Approve Invoice', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm Approval', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const independent = await browser.newContext();
  const other = await independent.newPage();
  await other.goto((process.env.E2E_BASE_URL || 'http://localhost:4174') + '/invoices/' + id);
  await expect(other.locator('main')).toContainText(/not found|unavailable/i);
  await independent.close();
  await page.goto('/audit');
  await expect(page.locator('main')).toContainText(/Approved|approved/);
  await page.goto('/invoices');
  await page.getByRole('button', { name: 'Export filtered invoices to CSV' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: /Download|Export CSV/ }).click();
  expect(fs.readFileSync(await (await download).path(), 'utf8')).toContain(id);
  await page.getByRole('button', { name: /Reset Demo/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Reset Demo/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(id);
  expect(probe('counts')).toEqual(before);
  expect(forbidden).toEqual([]);
});

test('E2E-02 supported PNG preview and multipage PDF navigation', async ({ page, request }) => {
  const user = await account(request);
  await login(page, user.email);
  const image = await uploadUi(page, 'image');
  await expect(page.getByRole('img', { name: 'Invoice source preview: image.png' })).toBeVisible();
  expect(probe('invoice', image.invoice_id)).toMatchObject({ owner: user.id, document_stored: false });
  await page.getByRole('link', { name: 'Invoices', exact: true }).first().click();
  const pdf = await uploadUi(page, 'multipage');
  await expect(page.getByRole('button', { name: 'Next document page' })).toBeEnabled();
  await page.getByRole('button', { name: 'Next document page' }).click();
  await expect(page.getByLabel('Invoice PDF page 2', { exact: true })).toBeVisible();
  expect(probe('invoice', pdf.invoice_id).line_count).toBeGreaterThan(1);
});

test('controlled provider failures, invalid document, backend interruption and expired refresh', async ({ page, request }) => {
  const user = await account(request);
  for (const [name, code] of [['timeout', 504], ['quota', 429], ['malformed', 422]]) {
    expect((await apiUpload(request, user, name)).status()).toBe(code);
  }
  await login(page, user.email);
  await page.locator('header').getByRole('button', { name: /Invoice options/ }).click();
  for (const [name, status, feedback] of [
    ['timeout', 504, /timed out|timeout/i],
    ['quota', 429, /processing limit reached/i],
    ['malformed', 422, /could not read reliable invoice details/i],
  ]) {
    await page.getByLabel('Choose invoice file (PDF, PNG, or JPEG)').setInputFiles({
      name: name + '.pdf', mimeType: 'application/pdf', buffer: sample,
    });
    const failure = page.waitForResponse(r => r.url().endsWith('/invoices/upload'));
    await page.getByRole('button', { name: /Process invoice/ }).click();
    expect((await failure).status()).toBe(status);
    await expect(page.getByRole('dialog')).toContainText(feedback);
    await page.getByRole('button', { name: 'Back to File Selection' }).click();
  }
  await page.getByLabel('Choose invoice file (PDF, PNG, or JPEG)').setInputFiles({
    name: 'corrupt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('invalid synthetic PDF'),
  });
  await page.getByRole('button', { name: /Process invoice/ }).click();
  await expect(page.getByRole('dialog')).toContainText(/invalid|corrupt|failed|format/i);
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).first().click();
  await page.route('**/api/v1/audit-events**', route => route.abort('connectionrefused'));
  await page.goto('/audit');
  await expect(page.locator('main')).toContainText(/Retry|try again|connection|network/i);
  await page.unroute('**/api/v1/audit-events**');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.locator('main')).toContainText(/Registered|registered|Account|account/);
  await page.route('**/api/v1/auth/refresh', route => route.fulfill({ status: 401,
    json: { error: { code: 'AUTH_TOKEN_INVALID', message: 'Synthetic expired refresh', details: null } } }));
  await page.route('**/api/v1/invoices**', route => route.fulfill({ status: 401,
    json: { error: { code: 'AUTH_TOKEN_INVALID', message: 'Synthetic expired access', details: null } } }));
  await page.getByRole('link', { name: 'Invoices', exact: true }).first().click();
  await expect(page.getByRole('dialog')).toContainText(/Session.*Expired|Sign In Again/);
  await page.getByRole('button', { name: /Sign In Again/ }).click();
  await expect(page).toHaveURL(/login/);
});


