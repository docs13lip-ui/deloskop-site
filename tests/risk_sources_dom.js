// Локальная DOM-проверка без сайта/API: node tests/risk_sources_dom.js
// Нужны playwright и установленный Chromium; CHROMIUM_PATH задаёт путь к бинарнику.
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const I = require('../js/istochniki.js');
const C = require('../js/chto-provereno.js');

function fixture() {
  const damia = {};
  for (const k of ['sudy', 'fssp', 'rnp', 'kontrakty', 'bankrotstvo', 'priostanovki', 'mery']) {
    damia[k] = { status: 'polucheno', sostoyanie: 'not_found', data_svedeniy: '2026-11-30',
      istochnik: 'Источник тестового ответа', dannye: {} };
  }
  return { checked_at: '2026-11-30', company: { inn: '7700000001', kind: 'LEGAL', status: 'ACTIVE', reg_date: '2010-01-01' },
    signals: [{ title: 'Статус', status: 'ok', source: 'ЕГРЮЛ' },
      { title: 'Задолженность по налогам', status: 'ok', source: 'ФНС, открытые данные', as_of: '2026-11-30', detail: 'Нет' }],
    dossier: { charts: { revenue: [{ year: 2025, value: 1000000 }] } }, damia, verdict: 'Исходный вывод' };
}

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    let requests = 0, cases = 0;
    await page.route('**/*', (r) => { requests++; return r.abort(); });
    for (const width of [390, 1280]) for (const kind of ['fresh', 'missing', 'partial', 'stale', 'empty']) {
      await page.setViewportSize({ width, height: 844 });
      await page.setContent('<!doctype html><html lang="ru"><head><style>body{margin:0;padding:16px;font:15px/1.5 sans-serif;max-width:1100px}*{box-sizing:border-box}</style></head><body><main id="card"></main><section id="inventory"></section></body></html>');
      await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '../js/chetyre-voprosa.js'), 'utf8') });
      let r = fixture();
      if (kind === 'missing') delete r.damia.fssp;
      if (kind === 'partial') delete r.damia.kontrakty;
      if (kind === 'stale') r.damia.fssp.data_svedeniy = '2026-10-12';
      if (kind === 'empty') r = { checked_at: '2026-11-30', company: r.company };
      r = I.dopolnit(r);
      await page.locator('#inventory').evaluate((box, html) => { box.innerHTML = html; }, C.html(C.sobrat(r)));
      await page.evaluate((r) => ChetyreVoprosa.mount(document.querySelector('#card'), r,
        { v: { tone: 'ned', headline: 'Исходный вывод', cap: null } }), r);
      assert.equal(await page.locator('.q4-q').count(), 4);
      assert.equal(await page.locator('.q4-opis dt').count(), 3);
      assert.ok(await page.locator('.q4-poln').isVisible());
      assert.match(await page.locator('.q4-poln').innerText(), /не оценка Банка России и не решение банка/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow: ' + width + '/' + kind);
      const text = await page.locator('.q4-opis').innerText();
      if (kind === 'missing') assert.match(text, /приставы — не проверяли/);
      if (kind === 'partial') assert.match(text, /РНП и контракты — часть ответов не получена/);
      if (kind === 'stale') assert.match(text, /приставы — устарело[^]*12\.10\.2026/);
      if (process.env.SCREENSHOT_PATH && width === 390 && kind === 'partial')
        await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true });
      // Нативный переход и клавиатурный фокус работают без нового JS-обработчика.
      await page.locator('a[href="#cp-istochniki"]').click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'cp-istochniki');
      assert.equal(await page.locator('#cp-istochniki .cp-ok').count(), C.sobrat(r).polucheno.length);
      cases++;
    }
    assert.equal(requests, 0, 'тест не должен делать внешние запросы');
    console.log('DOM: ' + cases + ' сценариев пройдены, внешних запросов: ' + requests);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
