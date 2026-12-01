// Реальный Chromium: каталог и карточки с раскрытыми данными, якорями и клавиатурой.
// node tests/directory_layout_dom.js [файл JSON с результатом]
// Нужен Playwright; CHROMIUM задаёт установленный браузер. Только локальные файлы,
// все внешние и /api запросы блокируются. Публикаций и проверок компаний нет.
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..');
const routes = ['/company/', '/company/region/moskva/', '/company/otrasl/torgovlya/',
  '/company/3904087321-ekopet/', '/company/2309085638-magnit/', '/company/7736050003-gazprom/'];
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const misses = new Set();
const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' || req.url.startsWith('/api/')) { res.writeHead(403); return res.end(); }
    const url = new URL(req.url, 'http://127.0.0.1');
    let file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const bytes = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(bytes);
  } catch { misses.add(req.url); res.writeHead(404); res.end(); }
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  const cases = [];
  try {
    browser = await chromium.launch({ headless: true,
      ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
    for (const width of [320, 390, 1280]) for (const theme of ['light', 'dark']) {
      let blocked = 0;
      for (const route of routes) {
        // Свежий контекст на маршрут совпадает с протоколом before/after-снимков.
        const context = await browser.newContext({ viewport: { width, height: width === 1280 ? 900 : 844 },
          deviceScaleFactor: 1, colorScheme: theme, reducedMotion: 'reduce', locale: 'ru-RU',
          timezoneId: 'UTC', serviceWorkers: 'block' });
        await context.route('**/*', request => {
          const url = new URL(request.request().url());
          if ((url.origin === origin && !url.pathname.startsWith('/api/')) || ['data:', 'blob:'].includes(url.protocol)) return request.continue();
          blocked++; return request.abort('blockedbyclient');
        });
        await context.addInitScript(value => localStorage.setItem('tema', value), theme);
        console.log('CHECK ' + width + '/' + theme + ' ' + route);
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(String(error)));
        const response = await page.goto(origin + route, { waitUntil: 'networkidle' });
        assert.equal(response.status(), 200, route);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('main h1').count(), 1, route);
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
        // Согласие не даём: для взаимодействия закрываем баннер штатной кнопкой.
        const necessary = page.getByRole('button', { name: 'Только необходимые', exact: true });
        if (await necessary.isVisible()) await necessary.click();
        await page.locator('main a').first().focus();
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => {
          const el = document.activeElement, style = getComputedStyle(el), box = el.getBoundingClientRect();
          return { inMain: !!el.closest('main'), outline: parseFloat(style.outlineWidth),
            outlineStyle: style.outlineStyle, x: box.x, right: box.right, width: innerWidth };
        });
        assert.ok(focus.inMain && focus.outline >= 2 && focus.outlineStyle !== 'none', route + ': видимый Tab-focus');
        assert.ok(focus.x >= -1 && focus.right <= focus.width + 1, route + ': focus в пределах экрана');
        const disclosure = page.locator('main details').first();
        if (await disclosure.count()) {
          const before = await disclosure.evaluate(el => el.open);
          await disclosure.locator('summary').focus();
          await page.keyboard.press('Enter');
          assert.notEqual(await disclosure.evaluate(el => el.open), before, route + ': раскрытие с клавиатуры');
        }
        if (await page.locator('#rekv').count()) {
          const selector = width <= 900 ? '.co-ogm a[href="#rekv"]' : '.co-og a[href="#rekv"]';
          const link = page.locator(selector);
          // Tab-focus и Enter раскрытия проверены выше. Здесь — пользовательский
          // клик по видимому пункту, без искусственной конкуренции focus-scroll.
          await link.click();
          await page.waitForURL(url => url.hash === '#rekv');
          try {
            await page.waitForFunction(() => {
              const y = document.querySelector('#rekv').getBoundingClientRect().y;
              return y >= -1 && y < 500;
            }, null, { timeout: 2000 });
          } catch {
            const state = await page.evaluate(() => ({
              y: document.querySelector('#rekv').getBoundingClientRect().y, scrollY,
              focus: document.activeElement.tagName + '.' + document.activeElement.className, hash: location.hash,
              tocY: document.querySelector('.co-ogm').getBoundingClientRect().y
            }));
            throw new Error(route + '/' + width + '/' + theme + ': якорь вне окна ' + JSON.stringify(state));
          }
          const heading = await page.locator('#rekv').boundingBox();
          assert.ok(heading.y >= -1 && heading.y < 500, route + '/' + width + '/' + theme + ': реквизиты видны после перехода, y=' + heading.y);
        }
        // Отдельно проверяем плотные данные. Массовое раскрытие — нагрузочный
        // сценарий вёрстки; обычный переход по оглавлению выше проверен до него.
        await page.evaluate(() => document.querySelectorAll('main details').forEach(el => { el.open = true; }));
        const layout = await page.evaluate(() => ({
          viewport: innerWidth, document: document.documentElement.scrollWidth,
          tables: [...document.querySelectorAll('main table')].map(el => ({
            width: Math.round(el.getBoundingClientRect().width),
            available: Math.round(el.parentElement.getBoundingClientRect().width)
          })),
          openDetails: document.querySelectorAll('main details[open]').length,
          sources: document.querySelectorAll('main .co-src').length
        }));
        assert.ok(layout.document <= layout.viewport + 1, route + ': горизонтальная прокрутка страницы ' + JSON.stringify(layout));
        assert.ok(layout.tables.every(table => table.width <= table.available + 1), route + ': таблица шире блока ' + JSON.stringify(layout.tables));
        assert.deepEqual(errors, [], route + ': ошибки JavaScript');
        cases.push({ route, width, theme, focus, ...layout, pageErrors: errors.length });
        await page.close();
        await context.close();
      }
      console.log(width + '/' + theme + ': ' + routes.length + ' маршрутов, блокировано внешних/API запросов: ' + blocked);
    }
    assert.deepEqual([...misses], [], 'локальные 404');
    const result = { status: 'passed', cases: cases.length, chromium: browser.version(),
      network: 'local files only; external/API blocked', local404: [...misses], measurements: cases };
    if (process.argv[2]) await fs.writeFile(process.argv[2], JSON.stringify(result, null, 2) + '\n');
    console.log('PASS: ' + cases.length + ' browser cases; 320/390/1280, light/dark, expanded data, Tab/Enter, requisites anchors.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
