// Функциональный путь: главная → каталог/разделы/сравнение. Только локальные файлы; API и внешняя сеть заблокированы.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const links = ['/company/', '/company/#po-otraslyam', '/company/#po-regionam', '/sravnit/', '/company/#kak-chitat'];
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const server = http.createServer(async (req, res) => {
  try {
    let file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname));
    assert.ok(file === root || file.startsWith(root + path.sep));
    if ((await fs.stat(file)).isDirectory()) file = path.join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(await fs.readFile(file));
  } catch (_) { res.writeHead(404); res.end(); }
});
(async function () {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  const results = [];
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--disable-background-networking', '--no-sandbox'] });
    for (const width of [320, 390, 1280]) for (const theme of ['light', 'dark']) {
      const height = width === 1280 ? 900 : 844;
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try {
        await context.addInitScript(theme => localStorage.setItem('tema', theme), theme);
        let blocked = 0;
        const missing = [], errors = [];
        await context.route('**/*', route => {
          const url = new URL(route.request().url());
          if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
          blocked++; return route.abort('blockedbyclient');
        });
        const page = await context.newPage();
        page.on('pageerror', e => errors.push(e.message));
        page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 400) missing.push(r.url()); });
        await page.goto(origin + '/', { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const nav = page.getByRole('navigation', { name: 'Справочник организаций' });
        assert.ok(await nav.isVisible());
        assert.deepEqual(await nav.locator('a').evaluateAll(nodes => nodes.map(n => n.getAttribute('href'))), links);
        assert.equal(await page.locator('h1').count(), 1);
        assert.equal(await page.locator('#check').count(), 1);
        assert.equal(await page.locator('#inn').getAttribute('name'), 'inn');
        assert.ok(await page.locator('#check button[type="submit"]').isEnabled());
        const rect = await nav.locator('a[href="/company/"]').evaluate(el => {
          const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
          return { x: r.x, y: r.y, width: r.width, height: r.height, unobscured: y < innerHeight && !!document.elementFromPoint(x, y)?.closest('.directory-entry__title a') };
        });
        assert.ok(rect.unobscured, 'catalog entry in first viewport, clear of cookie notice: ' + width + '/' + theme + ' ' + JSON.stringify(rect));
        assert.ok(rect.y >= (await page.locator('#check').boundingBox()).y, 'search remains before directory entry');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + width + '/' + theme);
        await page.locator('#inn').fill('7707083893');
        assert.equal(await page.locator('#inn').inputValue(), '7707083893');
        for (const href of links) {
          await page.goto(origin + '/', { waitUntil: 'networkidle' });
          await page.locator('.directory-entry a[href="' + href + '"]').click();
          await page.waitForURL(origin + href);
          const hash = new URL(page.url()).hash;
          if (hash) assert.equal(await page.locator(hash).count(), 1, 'existing target ' + href);
          assert.ok(await page.locator('h1').isVisible(), 'destination has content ' + href);
        }
        await page.goto(origin + '/', { waitUntil: 'networkidle' });
        await page.evaluate(() => document.documentElement.classList.add('rezhim-otcheta'));
        assert.ok(await page.locator('.directory-entry').isHidden(), 'directory navigation stays out of report mode');
        assert.deepEqual(errors, [], width + '/' + theme + ' JS errors');
        assert.deepEqual(missing, [], width + '/' + theme + ' missing local resources');
        results.push({ width, height, theme, entry: rect, navigations: links.length, externalOrApiRequestsBlocked: blocked });
      } finally { await context.close(); }
    }
    if (process.env.RESULT_PATH) await fs.writeFile(process.env.RESULT_PATH, JSON.stringify(results, null, 2) + '\n');
    console.log('Directory entry DOM: ' + results.length + ' viewport/theme cases, ' + results.length * links.length + ' local navigations passed; live API/network: 0.');
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
