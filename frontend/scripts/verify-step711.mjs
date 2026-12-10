// Production-preview audit. Uses existing tooling; adds no application dependencies.
// PLAYWRIGHT_MODULE and AXE_CORE_PATH may point to tools already installed on the host.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const origin = process.env.QA_ORIGIN || 'http://localhost:4173';
const out = path.resolve('../docs/qa/step711');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const previous = process.env.QA_SKIP_MATRIX && fs.existsSync(path.join(out, 'browser-results.json'))
  ? JSON.parse(fs.readFileSync(path.join(out, 'browser-results.json'), 'utf8'))
  : null;
const results = { origin, date: new Date().toISOString(), browser: browser.version(), matrix: previous?.matrix ?? [], matrixDate: previous?.matrixDate ?? previous?.date ?? new Date().toISOString(), flows: [], errors: [], requests: [] };
const context = await browser.newContext();
const page = await context.newPage();
page.on('pageerror', error => results.errors.push(error.message));
page.on('request', request => {
  const url = new URL(request.url());
  if (url.pathname.startsWith('/api/')) results.requests.push({ method: request.method(), path: url.pathname });
});
const save = () => fs.writeFileSync(path.join(out, 'browser-results.json'), JSON.stringify(results, null, 2));
async function audit(label) {
  const layout = await page.evaluate(() => ({
    width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    headings: [...document.querySelectorAll('h1,h2,h3,h4')].map(el => ({ level: el.tagName, text: el.textContent })),
    overflow: [...document.querySelectorAll('main *')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && r.right > innerWidth + 1 && getComputedStyle(el).position !== 'fixed';
    }).slice(0, 8).map(el => ({ tag: el.tagName, text: el.textContent.slice(0, 80) })),
  }));
  let violations = null;
  if (process.env.AXE_CORE_PATH) {
    await page.addScriptTag({ path: process.env.AXE_CORE_PATH });
    violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) })));
  }
  results.matrix.push({ label, ...layout, violations });
  save();
}
async function flow(name, action) {
  try { await action(); results.flows.push({ name, status: 'passed' }); }
  catch (error) { results.flows.push({ name, status: 'failed', error: error.message }); }
  save();
}
try {
  const invoices = await (await page.request.get(`${origin}/api/v1/demo/invoices?page_size=50`)).json();
  const review = invoices.items.find(i => i.validation_status === 'failed');
  results.demoReviewId = review.id;
  for (const [width, height] of process.env.QA_SKIP_MATRIX ? [] : [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[360,800]]) {
    await page.setViewportSize({ width, height });
    for (const [label, route] of [['login','/login'],['register','/register'],['dashboard','/'],['invoices','/invoices'],['audit','/audit'],['review',`/invoices/${review.id}`]]) {
      await page.goto(origin + route);
      await page.waitForLoadState('networkidle');
      await audit(`${label}-${width}x${height}`);
      if ([1440,390,360].includes(width)) await page.screenshot({ path: path.join(out, `${label}-${width}.png`), fullPage: true });
    }
    await page.goto(origin + '/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /Upload|Try Sample/ }).first().click();
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(300); // Let the dialog's entrance opacity settle before contrast measurement.
    await audit(`upload-${width}x${height}`);
    if ([1440,390,360].includes(width)) await page.screenshot({ path: path.join(out, `upload-${width}.png`), fullPage: true });
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.goto(origin + '/login');
  await page.waitForLoadState('networkidle');
  results.loginResources = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /\.(js|mjs)(\?|$)/.test(r.name)).map(r => ({ name: new URL(r.name).pathname, bytes: r.encodedBodySize, transfer: r.transferSize })));
  results.loginGzipJsBytes = results.loginResources.reduce((sum, r) => sum + gzipSync(fs.readFileSync(path.resolve('dist', '.' + r.name))).length, 0);
  await flow('keyboard skip link and visible focus', async () => {
    await page.goto(origin + '/');
    await page.keyboard.press('Tab');
    assert.match(await page.locator(':focus').innerText(), /Skip to main/);
    const r = await page.locator(':focus').boundingBox();
    assert.ok(r.y >= 0);
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'main-content');
  });
  await flow('dialog keyboard trap, Escape, and focus restoration', async () => {
    const trigger = page.getByRole('button', { name: /Upload|Try Sample/ }).first();
    await trigger.click();
    await page.getByRole('dialog').waitFor();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')));
    }
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.ok(await trigger.evaluate(el => el === document.activeElement));
  });
  await flow('tablet document access and mobile review tabs', async () => {
    await page.setViewportSize({width:768,height:1024});
    await page.goto(`${origin}/invoices/${review.id}`);
    await page.getByRole('tab', {name:'Document',exact:true}).click();
    await page.locator('canvas').waitFor({state:'visible'});
    await page.screenshot({path:path.join(out,'review-tablet-document.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('tab',{name:/Audit \(/}).click();
    await page.getByRole('tab',{name:'JSON',exact:true}).click();
    await page.getByRole('tab',{name:'Fields',exact:true}).click();
    assert.ok(await page.locator('#review-invoice-number').isVisible());
  });
  await flow('mobile navigation drawer keyboard dismissal', async () => {
    const trigger = page.getByRole('button',{name:'Open navigation menu'});
    await trigger.click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')));
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.ok(await trigger.evaluate(el => el === document.activeElement));
  });
  await flow('delayed backend notice, bounded requests, and reduced motion', async () => {
    await page.setViewportSize({width:1440,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('**/api/v1/demo/dashboard/summary**', async route => {
      await new Promise(resolve=>setTimeout(resolve,3300)); await route.continue();
    });
    await page.goto(origin + '/');
    await page.getByText(/Waking.*backend|Waking.*service|taking.*longer/i).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.unroute('**/api/v1/demo/dashboard/summary**');
    const count = results.requests.length;
    await page.waitForTimeout(1500);
    assert.equal(results.requests.length,count);
    results.dashboardResources = await page.evaluate(() => performance.getEntriesByType('resource').filter(r=>/\.(js|mjs)(\?|$)/.test(r.name)).map(r=>new URL(r.name).pathname));
    assert.ok(results.dashboardResources.some(r=>r.includes('SpendCharts')));
    assert.ok(!results.dashboardResources.some(r=>/pdf-|pdf\.|worker/.test(r)));
    assert.ok(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
  });
  await flow('lazy upload loading feedback', async () => {
    await page.route('**/assets/UploadSampleModal-*.js', async route => {
      await new Promise(resolve=>setTimeout(resolve,900)); await route.continue();
    });
    await page.goto(origin + '/');
    await page.getByRole('button',{name:/Upload.*Try Sample/}).click();
    await page.getByRole('status').filter({hasText:'Loading upload dialog...'}).waitFor();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.unroute('**/assets/UploadSampleModal-*.js');
  });
  await flow('failed route chunk isolates the shell and recovers on explicit reload', async () => {
    await page.route('**/assets/InvoicesPage-*.js', route=>route.abort());
    await page.goto(origin + '/invoices');
    await page.getByRole('button',{name:'Reload Page'}).waitFor();
    assert.ok(await page.getByRole('navigation',{name:'Main sections'}).isVisible());
    await page.unroute('**/assets/InvoicesPage-*.js');
    await page.getByRole('button',{name:'Reload Page'}).click();
    await page.getByRole('button',{name:'Export filtered invoices to CSV'}).waitFor();
  });
  results.endBody = (await page.locator('body').innerText()).slice(0, 12000);
} finally {
  save();
  await browser.close();
}
console.log(JSON.stringify({ matrix: results.matrix.length, overflow: results.matrix.filter(r => r.scrollWidth > r.width).map(r => r.label), accessibility: results.matrix.filter(r => r.violations?.length).map(r => ({ label:r.label, violations:r.violations })), flows: results.flows, errors: results.errors, loginGzipJsBytes: results.loginGzipJsBytes }, null, 2));
if (results.flows.some(f => f.status === 'failed') || results.errors.length || results.matrix.some(r => r.scrollWidth > r.width || r.violations?.length)) process.exitCode = 1;
