// Локальный Chromium, исходная админка и cookie helper, все запросы перехватываются.
// node tests/admin_autonomy_dom.js (playwright; CHROMIUM_PATH при другом пути Chromium).
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const original = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
const auth = [...original.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('var ROLES={user:'));
assert.ok(auth, 'исходный cookie helper и запуск админки');
const moduleCode = fs.readFileSync(path.join(root, 'js/admin-autonomy.js'), 'utf8');
const html = original.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace('</body>', '<script>' + moduleCode + '</script><script>' + auth + '</script></body>');
const snapshot = () => ({ ready: true, database_ready: true, release: 'autonomy-test-v1', autonomy: { enabled: true, state: 'running', metrics_known: true,
  completed_jobs: 1, failed_jobs: 0, pending_jobs: 0, last_completed_at: '2026-12-01T10:00:00Z' }, jobs: [{ kind: 'source_health_snapshot', status: 'succeeded',
    attempts: 1, max_attempts: 3, created_at: '2026-12-01T09:00:00Z', completed_at: '2026-12-01T10:00:00Z', result: { status: 'unknown', sources: [
      { key: 'girbo', status: 'unknown' }, { key: 'fns_debtam', status: 'fresh', updated_at: '2026-12-01T09:00:00Z' }] } }] });
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  let cases = 0;
  try {
    for (const width of [390, 1280]) for (const kind of ['tester', '404', '503', '401', 'unknown', 'succeeded', '409', '429']) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      try {
        await context.addCookies([{ name: 'mock_auth', value: 'local-test-only', domain: '.deloskop.ru', path: '/', secure: true }]);
        const page = await context.newPage(), requests = [];
        await page.route('**/*', async route => {
          const req = route.request(), url = new URL(req.url()), p = url.pathname;
          if (p === '/admin.html') return route.fulfill({ contentType: 'text/html', body: html });
          if (!p.startsWith('/api/')) return route.abort();
          requests.push({ p, method: req.method(), body: req.postData(), cookie: req.headers().cookie });
          const headers = { 'Access-Control-Allow-Origin': 'https://deloskop.ru', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
          let status = 200, body = {};
          if (p === '/api/admin/summary') body = { me: { email: 'admin@example.invalid', role: kind === 'tester' ? 'tester' : 'admin' }, summary: {} };
          else if (p === '/api/admin/autonomy/run') { status = ['409', '429'].includes(kind) ? +kind : 200; body = { id: 8, status: 'succeeded' }; }
          else if (p === '/api/admin/autonomy') {
            status = ['404', '503', '401'].includes(kind) ? +kind : 200;
            body = kind === 'unknown' ? { ready: false, database_ready: false, autonomy: { state: 'preparing', metrics_known: false, completed_jobs: 0, failed_jobs: null, pending_jobs: 0 } } : snapshot();
          } else if (p === '/api/admin/data') body = { datasets: [], loaded: 0, total: 0, running: false };
          else if (!['/api/admin/users', '/api/admin/feedback', '/api/admin/log'].includes(p)) throw new Error('Unmocked API ' + p);
          return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
        });
        await page.goto('https://deloskop.ru/admin.html'); await page.bringToFront();
        await page.locator('#adm').waitFor({ state: 'visible' });
        if (kind === 'tester') {
          assert.ok(await page.locator('#auSek').isHidden());
          assert.equal(requests.filter(r => r.p.includes('/autonomy')).length, 0);
        } else {
          await page.waitForFunction(() => document.getElementById('auState').textContent !== 'Получаем состояние контура…');
          if (['404', '503', '401'].includes(kind)) {
            assert.match(await page.locator('#auState').innerText(), kind === '401' ? /Сессия истекла/ : /Контур (недоступен|запускается)/);
            assert.ok(await page.locator('#auRun').isDisabled());
          } else if (kind === 'unknown') {
            for (const id of ['auCompleted', 'auFailed', 'auPending']) assert.equal(await page.locator('#' + id).innerText(), '—');
            assert.ok(await page.locator('#auRun').isDisabled());
          } else {
            await page.locator('#auRun').click();
            await page.waitForFunction(() => document.getElementById('auNote').textContent !== 'Запрашиваем проверку…');
            const text = await page.locator('#auNote').innerText();
            assert.match(text, kind === '409' ? /Запуск сейчас недоступен/ : kind === '429' ? /Очередь заполнена/ : /уже выполнена.*Повторный запуск не создан/);
            const post = requests.find(r => r.p.endsWith('/autonomy/run'));
            assert.equal(post.method, 'POST'); assert.equal(post.body, null);
            assert.match(post.cookie, /mock_auth=local-test-only/, 'существующий call передал cookie');
            await page.locator('#auJobs summary').click();
            assert.match(await page.locator('#auJobs').innerText(), /Состояние загрузки неизвестно/);
            assert.match(await page.locator('#auSek').innerText(), /не проверка полноты или свежести сведений обо всех компаниях/);
            if (process.env.SCREENSHOT_PATH && width === 390 && kind === 'succeeded')
              await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true });
          }
          assert.ok(await page.locator('#deny').isHidden(), 'отказ автономного блока не закрывает админку');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + width + '/' + kind);
        }
        cases++;
      } finally { await context.close(); }
    }
    console.log('Autonomy DOM: ' + cases + ' сценариев пройдены; все запросы перехвачены, live network: 0.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
