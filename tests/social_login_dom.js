// Real Chromium + local source files, all requests intercepted; no live services.
// node tests/social_login_dom.js
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.SOCIAL_QA_DIR || '/tmp/deloskop-social-login-qa';
const USER = { id: 1, email: 'work@example.test', name: '', role: 'user', plan: 'free', rassylki: 'net' };

async function fixture(browser, options = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: options.width || 390, height: 900 } });
  await context.addInitScript(({ theme }) => {
    localStorage.setItem('tema', theme);
    localStorage.setItem('dlk_cookies', JSON.stringify({ v: 'need', t: Date.now() }));
  }, { theme: options.theme || 'light' });
  const page = await context.newPage();
  const requests = [], errors = [], external = [];
  let loggedIn = options.existingSession || false, account = USER, sent = false;
  page.on('pageerror', e => errors.push(e.message));
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (!['deloskop.ru', 'api.deloskop.ru'].includes(url.hostname)) {
      external.push(url.hostname); return route.abort();
    }
    if (url.hostname === 'api.deloskop.ru') {
      requests.push({ method: request.method(), path: url.pathname, body: request.postDataJSON() });
      let data = {}, status = 200;
      if (url.pathname === '/api/me') data = { user: loggedIn ? account : null };
      else if (url.pathname === '/api/auth/vhody') {
        if (options.availabilityFailure) return route.abort();
        data = options.available || { yandex: true, sber: true, vk: true };
      } else if (url.pathname === '/api/auth/pending-link') {
        data = options.pending === undefined ? { provider: 'sber', email: 'hint@example.test', consent_revision: 'revision-A',
          expires_at: new Date(Date.now() + 600000).toISOString() } : options.pending;
        if (options.pendingFailure) { status = 503; data = { detail: 'unavailable' }; }
      } else if (url.pathname === '/api/auth/pending-link/new') {
        account = { ...USER, email: null, login_methods: [options.pending.provider] };
        loggedIn = true;
        data = { ok: true, created: true };
      } else if (url.pathname === '/api/rassylki') data = { versiya: '2026-09-26' };
      else if (url.pathname === '/api/auth/email/start') {
        if (options.mailOffline) { status = 503; data = { detail: 'Письмо не отправлено' }; }
        else if (sent) { status = 429; data = { detail: 'Подождите минуту' }; }
        else { sent = true; data = { ok: true }; }
      }
      else if (url.pathname === '/api/auth/email/verify') {
        loggedIn = true;
        data = { ok: true };
        if (request.postDataJSON().provider_link) data.provider_link = {
          status: options.changedRevision ? 'consent_changed' : options.result || 'linked', provider: options.pending && options.pending.provider || 'sber' };
      } else if (url.pathname === '/api/me/checks') data = { checks: [] };
      else if (url.pathname === '/api/me/watchlist') data = { watchlist: [], limit: 3 };
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    }
    if (url.pathname === '/report.html' || url.pathname.startsWith('/company/')) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Saved destination</title><style>@view-transition{navigation:auto;types:dlk-str}</style><p>Saved destination</p>' });
    }
    let file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
    if ((file === ROOT || file.startsWith(ROOT + path.sep)) && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return route.fulfill({ status: 404, body: '' });
    }
    const type = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
      '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }[path.extname(file)] || 'application/octet-stream';
    return route.fulfill({ contentType: type, body: fs.readFileSync(file) });
  });
  await page.goto('https://deloskop.ru/cabinet.html' + (options.query || ''), {
    referer: options.referrer, waitUntil: 'networkidle'
  });
  await page.locator(options.expectCabinet ? '#cab' : '#login').waitFor({ state: 'visible' });
  return { context, page, requests, errors, external };
}

async function otp(f, checked = false, returnTo = null) {
  const { page } = f;
  await page.locator('#email').fill('work@example.test');
  if (checked) await page.locator('#providerLink').check();
  await page.locator('#fEmail button').click();
  await page.locator('#fCode').waitFor({ state: 'visible' });
  await page.locator('#code').fill('123456'); // existing auto-submit path
  if (returnTo) {
    await page.waitForURL(new URL(returnTo, 'https://deloskop.ru').href);
    await page.waitForLoadState('networkidle');
  } else await page.locator('#cab').waitFor({ state: 'visible' });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true, args: ['--no-sandbox'] });
  const results = [];
  try {
    for (const width of [320, 390, 1280]) for (const theme of ['light', 'dark']) {
      const f = await fixture(browser, { width, theme });
      try {
        const { page } = f;
        assert.deepEqual(await page.locator('[data-cherez]').evaluateAll(a => a.map(x => x.dataset.cherez)), ['yandex', 'sber', 'vk']);
        assert.equal(await page.locator('#providerLink').isChecked(), false);
        assert.equal(await page.locator('#rassylki').isChecked(), false);
        assert.equal(await page.locator('#email').inputValue(), 'hint@example.test');
        await page.locator('#email').fill('work@example.test'); // pending email never locks the field
        const boxes = await page.locator('[data-cherez]').evaluateAll(a => a.map(x => ({ w: x.getBoundingClientRect().width, h: x.getBoundingClientRect().height, x: x.getBoundingClientRect().x })));
        assert.ok(boxes.every(b => b.h >= 48));
        assert.ok(Math.max(...boxes.map(b => b.w)) - Math.min(...boxes.map(b => b.w)) < 1);
        if (width <= 390) assert.ok(boxes.every(b => Math.abs(b.x - boxes[0].x) < 1));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.locator('[data-cherez=yandex]').focus();
        assert.notEqual(await page.locator('[data-cherez=yandex]').evaluate(a => getComputedStyle(a).outlineStyle), 'none');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.cherez), 'sber');
        assert.deepEqual(f.errors, []);
        assert.deepEqual(f.external, [], 'login works with necessary cookies only; no provider SDK/tracker');
        if (width === 320) await page.screenshot({ path: path.join(OUT, `cabinet-${width}-${theme}.png`), fullPage: true });
        results.push({ case: 'layout', width, theme, pass: true });
      } finally { await f.context.close(); }
    }
    for (const status of ['linked', 'already_linked', 'expired', 'email_mismatch', 'conflict', 'not_requested', 'unknown']) {
      const f = await fixture(browser, { result: status });
      try {
        await otp(f, true);
        const sent = f.requests.find(r => r.path === '/api/auth/email/verify');
        assert.equal(sent.body.provider_link, true);
        assert.equal(sent.body.provider_link_revision, 'revision-A');
        assert.equal(sent.body.email, 'work@example.test', 'user-chosen billing email may differ from provider hint');
        assert.equal(sent.body.rassylki, undefined);
        const notice = await f.page.locator('#providerLinkResult').innerText();
        if (['linked', 'already_linked'].includes(status)) assert.match(notice.replace(/\u00a0/g, ' '), /подключён к этому кабинету/);
        else { assert.match(notice.replace(/\u00a0/g, ' '), /Вы вошли в кабинет/);
          assert.ok(await f.page.locator('#providerLinkRetry').isVisible()); }
        assert.deepEqual(f.errors, []);
        results.push({ case: 'link-result', status, pass: true });
      } finally { await f.context.close(); }
    }
    for (const options of [{ changedRevision: true }, { pending: { provider: 'sber', email: 'hint@example.test' } }]) {
      const f = await fixture(browser, options);
      try {
        if (!options.changedRevision) {
          assert.ok(await f.page.locator('#providerLinkWrap').isHidden());
          await f.page.locator('#providerLink').evaluate(el => { el.checked = true; }); // missing proof still fails closed
        }
        await otp(f, Boolean(options.changedRevision));
        const sent = f.requests.find(r => r.path === '/api/auth/email/verify');
        if (options.changedRevision) {
          assert.equal(sent.body.provider_link_revision, 'revision-A');
          assert.match((await f.page.locator('#providerLinkResult').innerText()).replace(/\u00a0/g, ' '), /изменился в другой вкладке.*подключение не сделано/);
          assert.ok(await f.page.locator('#providerLinkRetry').isVisible());
        } else {
          assert.equal(sent.body.provider_link, undefined);
          assert.equal(sent.body.provider_link_revision, undefined);
        }
        assert.deepEqual(f.errors, []);
        results.push({ case: 'pending-revision', options, pass: true });
      } finally { await f.context.close(); }
    }
    for (const options of [{}, { pending: { provider: 'sber', email: null } }, { availabilityFailure: true, pendingFailure: true }]) {
      const f = await fixture(browser, options);
      try {
        if (options.availabilityFailure) assert.equal(await f.page.locator('[data-cherez]').count(), 0);
        if (options.pending && options.pending.email === null) assert.equal(await f.page.locator('#email').inputValue(), '');
        await otp(f, false);
        const sent = f.requests.find(r => r.path === '/api/auth/email/verify');
        assert.equal(sent.body.provider_link, undefined);
        assert.ok(f.requests.every(r => r.path !== '/api/check'));
        assert.deepEqual(f.errors, []);
        results.push({ case: 'unchecked-or-unavailable', options, pass: true });
      } finally { await f.context.close(); }
    }
    for (const checked of [false, true]) {
      const f = await fixture(browser, { referrer: 'https://deloskop.ru/report.html?id=abcdefgh#taxes' });
      try {
        assert.match(f.page.url(), /next=/, 'same-origin report remembered before leaving for provider');
        const provider = new URL(await f.page.locator('[data-cherez=sber]').getAttribute('href'));
        assert.match(provider.searchParams.get('next'), /^\/cabinet\.html\?next=/);
        await otp(f, checked, checked ? '/report.html?id=abcdefgh' : null);
        if (checked) { await f.page.waitForURL('https://deloskop.ru/report.html?id=abcdefgh');
          assert.equal(f.page.url(), 'https://deloskop.ru/report.html?id=abcdefgh'); }
        else {
          assert.match((await f.page.locator('#providerLinkResult').innerText()).replace(/\u00a0/g, ' '), /не подключён/);
          assert.equal(await f.page.locator('#loginReturn').getAttribute('href'), '/report.html?id=abcdefgh');
        }
        assert.ok(f.requests.every(r => r.path !== '/api/check'));
        assert.deepEqual(f.errors, []);
        results.push({ case: 'saved-report-return', checked, pass: true });
      } finally { await f.context.close(); }
    }
    const explicit = await fixture(browser, { pending: null,
      query: '?next=' + encodeURIComponent('/report.html?id=abcdefgh#taxes') });
    try { await otp(explicit, false, '/report.html?id=abcdefgh#taxes'); await explicit.page.waitForURL('https://deloskop.ru/report.html?id=abcdefgh#taxes');
      assert.equal(explicit.page.url(), 'https://deloskop.ru/report.html?id=abcdefgh#taxes');
      assert.ok(explicit.requests.every(r => r.path !== '/api/check'));
      assert.deepEqual(explicit.errors, []);
      assert.ok(await explicit.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      results.push({ case: 'explicit-next-keeps-fragment', pass: true }); }
    finally { await explicit.context.close(); }
    for (const width of [320, 1280]) {
      const f = await fixture(browser, { width, available: { yandex: true, sber: false, vk: true },
        pending: { provider: 'vk', email: 'hint@example.test', consent_revision: 'a'.repeat(64) } });
      try {
        assert.deepEqual(await f.page.locator('[data-cherez]').evaluateAll(a => a.map(x => x.dataset.cherez)), ['yandex', 'vk']);
        assert.match(await f.page.locator('#providerLinkText').innerText(), /VK ID/);
        await otp(f, true);
        const sent = f.requests.find(r => r.path === '/api/auth/email/verify');
        assert.equal(sent.body.provider_link, true);
        assert.equal(sent.body.provider_link_revision, 'a'.repeat(64));
        assert.equal(sent.body.email, 'work@example.test');
        assert.equal(sent.body.rassylki, undefined);
        assert.match((await f.page.locator('#providerLinkResult').innerText()).replace(/\u00a0/g, ' '), /VK ID/);
        assert.ok(f.requests.every(r => r.path !== '/api/check'));
        assert.ok(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(f.errors, []);
        results.push({ case: 'sber-disabled-vk-revision', width, pass: true });
      } finally { await f.context.close(); }
    }
    for (const referrer of ['https://deloskop.ru/company/7812014560-megafon/', 'https://deloskop.ru/?inn=7707083893']) {
      const f = await fixture(browser, { pending: null, referrer });
      try {
        const target = referrer.includes('/company/') ? '/company/7812014560-megafon/' : '/?q=7707083893#poisk';
        await otp(f, false, target);
        assert.equal(f.page.url(), 'https://deloskop.ru' + target);
        if (target.startsWith('/?q=')) assert.equal(await f.page.locator('#inn').inputValue(), '7707083893');
        assert.ok(f.requests.every(r => r.path !== '/api/check'));
        assert.ok(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(f.errors, []);
        results.push({ case: 'company-or-unsaved-return', referrer, pass: true });
      } finally { await f.context.close(); }
    }
    const pending = { provider: 'yandex', email: 'hint@example.test', consent_revision: 'c'.repeat(64), can_create: true };
    for (const provider of ['vk', 'yandex']) {
      const mailOffline = provider === 'yandex';
      const f = await fixture(browser, { width: 320, mailOffline, pending: { ...pending, provider },
        query: '?vhod=oshibka&cherez=' + provider + '&prichina=link_required' });
      try {
        assert.ok(await f.page.locator('#quickStart').isVisible());
        assert.ok(await f.page.locator('#email').isHidden());
        assert.ok(!f.requests.some(r => r.method === 'POST'));
        if (mailOffline) {
          await f.page.locator('#useEmail').click();
          assert.equal(await f.page.locator('#providerLink').isChecked(), false);
          await f.page.locator('#fEmail button').click();
          await f.page.locator('#lnote.err').waitFor();
          assert.ok(await f.page.locator('#fCode').isHidden());
        }
        await f.page.locator('#quickStart').click();
        await f.page.locator('#cab').waitFor({ state: 'visible' });
        const posts = f.requests.filter(r => r.method === 'POST');
        assert.deepEqual(posts.map(r => r.path), [...(mailOffline ? ['/api/auth/email/start'] : []), '/api/auth/pending-link/new']);
        assert.deepEqual(posts.at(-1).body, { provider, consent_revision: pending.consent_revision });
        assert.ok(await f.page.locator('#pisma').isHidden());
        assert.ok(!(await f.page.locator('#cab').innerText()).includes(pending.email));
        assert.deepEqual(f.errors, []);
        results.push({ case: 'explicit-separate-cabinet', provider, pass: true });
      } finally { await f.context.close(); }
    }
    for (const cancel of [true, false]) {
      const f = await fixture(browser, { pending, query: cancel ? '?vhod=oshibka&cherez=vk&prichina=otmena' : '' });
      try {
        if (!cancel) await f.page.locator('#useOther').click();
        assert.ok(await f.page.locator('#quickChoice').isHidden());
        assert.equal(await f.page.locator('#email').inputValue(), '');
        assert.ok(await f.page.locator('#providerLinkWrap').isHidden());
        assert.ok(await f.page.locator('[data-cherez=vk]').isVisible());
        assert.ok(!f.requests.some(r => r.method === 'POST'));
        results.push({ case: 'different-profile', cancel, pass: true });
      } finally { await f.context.close(); }
    }
    const again = await fixture(browser, { pending: null });
    try {
      await again.page.locator('#email').fill('work@example.test');
      await again.page.locator('#fEmail button').click();
      await again.page.locator('#code').fill('123');
      await again.page.locator('#fEmail button').click();
      await again.page.locator('#lnote.err').waitFor();
      assert.equal(await again.page.locator('#code').inputValue(), '123');
      await again.page.locator('#code').fill('123456');
      await again.page.locator('#cab').waitFor({ state: 'visible' });
      assert.equal(again.requests.filter(r => r.path === '/api/auth/email/verify').length, 1);
      results.push({ case: 'resend-cooldown-keeps-otp', pass: true });
    } finally { await again.context.close(); }
    const old = await fixture(browser, { existingSession: true, query: '?vhod=oshibka&cherez=sber&prichina=link_required' });
    try {
      assert.ok(await old.page.locator('#providerLinkWrap').isVisible());
      await old.page.locator('#resumeLogin').click();
      await old.page.locator('#cab').waitFor({ state: 'visible' });
      assert.ok(!old.requests.some(r => r.method === 'POST'));
      results.push({ case: 'pending-with-existing-session', pass: true });
    }
    finally { await old.context.close(); }
    const cabinet = await fixture(browser, { existingSession: true, pending: null, expectCabinet: true,
      referrer: 'https://deloskop.ru/report.html?id=abcdefgh' });
    try { assert.equal(cabinet.page.url(), 'https://deloskop.ru/cabinet.html'); results.push({ case: 'authenticated-cabinet-is-not-a-return-loop', pass: true }); }
    finally { await cabinet.context.close(); }
    fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ network: 'intercepted only; zero actual provider/API requests', cases: results.length, results }, null, 2));
    console.log(JSON.stringify({ cases: results.length, passed: results.length, artifacts: OUT }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
