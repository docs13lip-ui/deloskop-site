// Реальная разметка админки и cookie helper, локальный Chromium, все запросы перехватываются.
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const original = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
const auth = [...original.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('var ROLES={user:'));
assert.ok(auth, 'исходная авторизация и cookie helper');
const moduleCode = fs.readFileSync(path.join(root, 'js/admin-social-overview.js'), 'utf8');
const html = original.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace('</body>', () => '<script>' + moduleCode + '</script><script>' + auth + '</script></body>');
function snapshot(kind) {
  return { read_only: true, plan: kind === 'unknown' ? { source_status: 'missing', items_count: null, paused: null } :
    { source_status: 'known', paused: true, items_count: 10, legacy_october_plan: true, schedule_in_past: true },
    content: { source_status: kind === 'unknown' ? 'missing' : 'known', items_count: kind === 'unknown' ? null : 10 },
    configuration: { vk_autoposting_enabled: true, vk_wall_token_env_present: true },
    accounts: [{ url: 'https://evil.invalid', name: 'Do not render raw profile' }],
    preview: kind === 'unknown' ? [] : Array(12).fill({ title: '<img src=x onerror="window.xss=true">', text: '<script>window.xss=true</script>\nЛокальный текст',
      source: 'ФНС, 10.10.2026', source_dates: ['2026-10-10'], scheduled_date: '2026-10-10', scheduled_time: '11:00', expires_on: '2026-10-22',
      legal_approved: false, conditions: ['paused', 'expired', 'legal_pending'], declared_status: 'manual_declared', link: '//evil' }) };
}
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  let cases = 0;
  try {
    for (const width of [390, 1280]) for (const kind of ['tester', '404', '503', '401', '403', 'unknown', 'known']) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      try {
        await context.addCookies([{ name: 'mock_auth', value: 'local-test-only', domain: '.deloskop.ru', path: '/', secure: true }]);
        const page = await context.newPage(), requests = [], errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('**/*', async route => {
          const req = route.request(), p = new URL(req.url()).pathname;
          if (p === '/admin.html') return route.fulfill({ contentType: 'text/html', body: html });
          if (!p.startsWith('/api/')) return route.abort();
          requests.push({ p, method: req.method(), cookie: req.headers().cookie });
          const headers = { 'Access-Control-Allow-Origin': 'https://deloskop.ru', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
          let status = 200, body = {};
          if (p === '/api/admin/summary') body = { me: { email: 'admin@example.invalid', role: kind === 'tester' ? 'tester' : 'admin' }, summary: {} };
          else if (p === '/api/admin/social/overview') { status = ['404', '503', '401', '403'].includes(kind) ? +kind : 200; body = snapshot(kind); }
          else if (p === '/api/admin/data') body = { datasets: [], loaded: 0, total: 0, running: false };
          else if (!['/api/admin/users', '/api/admin/feedback', '/api/admin/log'].includes(p)) throw new Error('Unmocked API ' + p);
          return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
        });
        await page.goto('https://deloskop.ru/admin.html');
        await page.locator('#adm').waitFor({ state: 'visible' });
        if (kind === 'tester') {
          assert.ok(await page.locator('#soSek').isHidden());
          assert.equal(requests.filter(r => r.p.includes('/social/')).length, 0);
        } else {
          await page.waitForFunction(() => document.getElementById('soState').textContent !== 'Получаем локальный план…');
          const state = await page.locator('#soState').innerText();
          if (['404', '503', '401', '403'].includes(kind)) {
            assert.match(state, kind === '401' ? /Сессия истекла/ : kind === '403' ? /роль администратора/ : /недоступен/);
            assert.equal(await page.locator('#soPosts').innerText(), '');
            assert.equal(await page.locator('#soRefresh').isDisabled(), ['401', '403'].includes(kind));
          } else if (kind === 'unknown') {
            assert.match(state, /План: данные не получены.*Тексты: данные не получены/);
            assert.doesNotMatch(state, /записей 0/);
          } else {
            assert.match(state, /октябрьский план из 10 постов.*План выключен/);
            await page.locator('#soPosts').locator('..').locator('summary').click();
            assert.equal(await page.locator('#soPosts .social-post').count(), 10);
            assert.equal(await page.locator('#soPosts .social-post').first().evaluate(el => getComputedStyle(el).display), 'block');
            assert.equal(await page.locator('#soPosts img, #soPosts script, #soPosts a').count(), 0);
            assert.match(await page.locator('#soPosts').innerText(), /Срок актуальности истёк.*Правовое согласование не получено/s);
            assert.match(await page.locator('#soPosts').innerText(), /ФНС, 10\.10\.2026/);
            assert.match(await page.locator('#soPosts').innerText(), /ручная публикация; доставка не проверена/);
            assert.match(await page.locator('#soConfig').innerText(), /Наличие ключа не подтверждает/);
            assert.equal(await page.evaluate(() => window.xss), undefined);
            const before = requests.filter(r => r.p === '/api/admin/social/overview').length;
            await page.locator('#soRefresh').click();
            await page.waitForFunction(() => !document.getElementById('soRefresh').disabled);
            assert.equal(requests.filter(r => r.p === '/api/admin/social/overview').length, before + 1);
            if (process.env.SCREENSHOT_PATH && width === 390) await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true });
          }
          assert.equal(await page.locator('#soAccounts a').count(), 4);
          assert.equal(await page.locator('#soAccounts a[href*="evil"]').count(), 0);
          assert.match(await page.locator('#soAccounts').textContent(), /оформление на живом аккаунте не проверено/);
          assert.ok(await page.locator('#deny').isHidden());
          assert.ok(requests.find(r => r.p === '/api/admin/social/overview').cookie.includes('mock_auth=local-test-only'));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + width + '/' + kind);
        }
        assert.ok(requests.every(r => r.method === 'GET'), 'read-only requests');
        assert.deepEqual(errors, []); cases++;
      } finally { await context.close(); }
    }
    console.log('Social overview DOM: ' + cases + ' passed; all requests mocked, live network: 0.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
