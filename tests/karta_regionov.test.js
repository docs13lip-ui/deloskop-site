const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {group, compare, verified, cards, companyPicker} = require('../js/karta-regionov.js');
const contours = require('../js/kontury-regionov.js');
const root = path.resolve(__dirname, '..');

test('Карта. Выбранные компании остаются при смене списка, ссылка только на форму для пары', () => {
  let focus, panel, intro;
  function make(tag, textContent) {
    return {
      tag, textContent, children: [],
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren() { this.children = []; },
      setAttribute(k,v) { this[k] = v; },
      removeAttribute(k) { delete this[k]; },
      addEventListener(event,fn) { this[event] = fn; },
      focus() { focus = this; },
      scrollIntoView() {},
      querySelector() { return this.children[0].children[1]; }
    };
  }
  const results = {before(node) { panel = node; }};
  const title = {...make('h3'), after(node) { intro = node; }};
  const region = make('select');
  let inputs;
  const list = {querySelectorAll: () => inputs};
  const picker = companyPicker(make, results, list, title, region);
  const [names, hint, link] = panel.children;
  const row = inn => picker.checkbox({inn, name:'ООО «Дело»'}).children[0];
  const toggle = input => { input.checked = !input.checked; input.change(); };
  assert.ok(panel.hidden && !link.href);
  inputs = [row('0214005782')];
  toggle(inputs[0]);
  assert.ok(!panel.hidden && link.hidden && !link.href);
  inputs = [row('7800000001'), row('7700000002')];
  toggle(inputs[0]);
  assert.ok(!link.hidden && inputs[1].disabled && intro.hidden);
  assert.equal(focus, link);
  assert.equal(link.href, '/sravnit/?a=0214005782&b=7800000001');
  assert.equal(link.rel, 'nofollow');
  assert.match(hint.textContent, /2\sпроверки.*«Сравнить»/);
  assert.equal(names.children.length,2);
  assert.match(names.children[0].children[1]['aria-label'], /0214005782/);
  inputs = [row('0214005782'), row('7700000002')];
  assert.ok(inputs[0].checked && !inputs[0].disabled && inputs[1].disabled);
  toggle(inputs[0]);
  assert.ok(!inputs[1].disabled && !link.href);
  toggle(inputs[1]);
  assert.equal(link.href,'/sravnit/?a=7800000001&b=7700000002');
  names.children[0].children[1].click();
  assert.equal(focus,names.children[0].children[1]);
  assert.ok(!link.href && inputs[1].checked);
  results.hidden = true;
  names.children[0].children[1].click();
  assert.ok(panel.hidden && !intro.hidden && !inputs[1].checked);
  assert.equal(focus,region);
  results.hidden = false;
  toggle(inputs[0]);
  names.children[0].children[1].click();
  assert.equal(focus,title);
  assert.doesNotMatch(companyPicker.toString(), /fetch\(|localStorage|sessionStorage|innerHTML|\/api\/check/);
});

test('Карта. Склонение зависит от двух последних цифр', () => {
  for (const n of [0, 5, 11, 12, 14, 111]) assert.equal(cards(n), n + ' карточек');
  for (const n of [1, 21, 101]) assert.equal(cards(n), n + ' карточка');
  for (const n of [2, 4, 22, 124]) assert.equal(cards(n), n + ' карточки');
});

test('Карта. Сравнение двух регионов ограничено выбранной отраслью и карточками с адресом', () => {
  const items = [
    ['Москва', 'ООО', 'o-trade'], ['Москва', 'ПАО', 'o-trade'],
    ['Москва', 'АО', 'o-machines'], ['Калужская область', 'АО', 'o-machines'],
    ['Калужская область', 'ООО', 'o-trade'], ['', 'ООО', 'o-trade']
  ].map(([region, form, sector], i) => ({
    region, name: form + ' «Пример»', sector, href: '/company/480000000' + i + '-test/'
  }));
  items.push({...items[0], sector: 'o-machines'});
  const trade = group(items, contours, 'o-trade');
  assert.deepEqual(compare(trade, '77', '40'), [
    {code: '77', name: 'Москва', count: 2},
    {code: '40', name: 'Калужская область', count: 1}
  ]);
  assert.deepEqual(trade['77'].counts, {ooo: 1, ao: 0, pao: 1, oao: 0, zao: 0, other: 0});
  assert.equal(trade.unknown.items.length, 1);
  assert.deepEqual(compare(trade, '40', '48').map(r => r.count), [1, 0]);
  assert.deepEqual(compare(group(items, contours, 'o-machines'), '40', '77').map(r => r.count), [1, 1]);
  assert.deepEqual(compare(group(items, contours), '77', '40').map(r => r.count), [3, 2]);
  for (const code of ['77', '', 'unknown', '100']) assert.deepEqual(compare(trade, '77', code), []);
  assert.deepEqual(compare(trade, 'unknown', '40'), []);
});

test('Карта. Регион определяется по адресу, формы по отдельному слову, ИП не считаются', () => {
  const names = ['ООО', '  ооо', 'АО', 'ПАО', 'ОАО', 'ЗАО', 'МКООО', 'НАО', 'ОООВ'];
  const items = names.map((form, i) => ({
    name: form + '\u00a0«Пример»', region: 'Липецкая область', href: '/company/770000000' + i + '-test/'
  }));
  const regions = group(items.concat([
    {...items[0], region: 'Москва', href: '/company/7700000000-other/'},
    {...items[0], href: 'https://other.invalid/company/7700000099-test/'},
    {...items[0], name: 'ИП', href: '/company/770000000012-ip/'},
    {name: 'ОАО «Без адреса»', href: '/company/7700000010-test/'},
    {name: 'АО «Пример»', region: 'Новый регион', href: '/company/7700000011-test/'}
  ]), contours);
  assert.deepEqual(regions['48'].counts, {ooo: 2, ao: 1, pao: 1, oao: 1, zao: 1, other: 3});
  assert.equal(regions['48'].items.length, names.length);
  assert.equal(regions['77'].items.length, 0);
  assert.deepEqual(regions.unknown.items.map(item => item.inn), ['7700000010', '7700000011']);
});

test('Карта. Контуры замкнуты, точки выбора внутри границ SVG и своего региона', () => {
  const codes = [...Array.from({length: 79}, (_, i) => String(i + 1).padStart(2, '0')),
    '83', '86', '87', '89', '90', '91', '92', '93', '94', '95'];
  assert.deepEqual(Object.keys(contours).sort(), codes);
  assert.equal(new Set(Object.values(contours).map(c => c.name)).size, codes.length);
  for (const {d, x, y, name} of Object.values(contours)) {
    assert.ok(x > 0 && x < 1200 && y > 0 && y < 660, name);
    assert.match(d, /^(?:M[\d,. ]+Z)+$/, name);
    // Чётность пересечений горизонтального луча, как у fill-rule="evenodd" в SVG.
    let inside = false;
    for (const [, ring] of d.matchAll(/M([^Z]+)Z/g)) {
      const points = ring.trim().split(/ +/).map(pair => pair.split(',').map(Number));
      assert.ok(points.length >= 3, name);
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[i], [bx, by] = points[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      }
    }
    assert.ok(inside, name);
  }
});

test('Карта. Числа отражают карточки из карты сайта, без потерь, повторов и привязки к размеру выборки', () => {
  const html = fs.readFileSync(path.join(root, 'company/index.html'), 'utf8');
  const xml = fs.readFileSync(path.join(root, 'sitemap-companies.xml'), 'utf8');
  assert.match(html, /<section[^>]*id="karta"/);
  assert.match(html, /<svg[^>]*id="kr-svg"[^>]*viewBox="0 0 1200 660"/);
  assert.match(html, /id="kr-modes"[^>]*hidden/);
  const paths = Array.from(xml.matchAll(/(\/company\/\d{10}-[a-z0-9-]+\/)<\/loc>/g), m => m[1]);
  const items = [];
  const sectors = new Set();
  for (const [, sector, section] of html.matchAll(/<section class="co-sec" id="(o-[^"]+)">([\s\S]*?)<\/section>/g)) {
    assert.ok(!sectors.has(sector));
    sectors.add(sector);
    assert.match(section, /<h2>(?:<a [^>]+>)?[^<]+/);
    for (const [, href, name, region] of section.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a><span class="caption"(?: data-region="([^"]+)")?>/g)) {
      items.push({name, href, region, sector});
    }
  }
  assert.ok(paths.length > 0);
  const regions = group(items, contours);
  const bySector = Array.from(sectors, sector => group(items, contours, sector));
  assert.deepEqual(items.map(i => i.href).sort(), paths.sort());
  assert.deepEqual(Object.values(regions).flatMap(r => r.items.map(i => i.href)).sort(), paths);
  assert.equal(regions.unknown.items.length, items.filter(i => !i.region).length);
  for (const r of Object.values(regions)) {
    assert.equal(bySector.reduce((sum, subset) => sum + subset[r.code].items.length, 0), r.items.length, r.name);
    assert.equal(Object.values(r.counts).reduce((s, n) => s + n, 0), r.items.length, r.name);
    if (r.code !== 'unknown') assert.equal(r.items.length, items.filter(i => i.region === r.name).length, r.name);
  }
  const stat = /<section[^>]*id="karta"[^>]*data-statistika="([^"]+)"/.exec(html);
  if (stat) {
    assert.equal(stat[1], '/data/statistika-regionov.json');
    assert.equal(verified(JSON.parse(fs.readFileSync(path.join(root, stat[1]), 'utf8')), contours), true);
  }
});

// Синтетическая CSV через настоящий импортёр. В папку сайта ничего не записывается.
const sample = execFileSync('python3', ['-B', '-c', [
  'from test_statistika_regionov import fixture, stream',
  'import json, statistika_regionov as stats',
  'print(json.dumps(stats.parse(stream(fixture()))))'
].join('\n')], {cwd: __dirname, encoding: 'utf8'});

test('Карта. Проверенная сводка из Python подходит для JS, ИП и КФХ раздельны', () => {
  const data = JSON.parse(sample);
  assert.equal(verified(data, contours), true);
  for (const host of ['nalog.gov.ru', 'data.nalog.ru']) {
    assert.equal(verified({...data, source: 'https://' + host + '/report.csv'}, contours), true);
  }
  assert.equal(data.regions['77'].ip, 12);
  assert.equal(data.regions['77'].kfh, 1);
  assert.equal(data.regions['77'].total, 58);
});

test('Карта. Подложный источник, неверная дата и неполный срез не включают статистику', () => {
  const source = JSON.parse(sample);
  for (const value of [null, {version: 2}, {regions: null}, {asOf: '2025-02-29'},
    {asOf: '9999-12-01'}, {source: 'http://www.nalog.gov.ru/report'},
    {source: 'https://nalog.gov.ru.bad.invalid/file'}, {source: 'https://nalog.gov.ru@bad.invalid/f'},
    {source: 'https://data.nalog.ru/file?q=1'}, {source: 'https://nalog.gov.ru/../file'}]) {
    assert.equal(verified(value === null ? null : {...source, ...value}, contours), false, JSON.stringify(value));
  }
  for (const change of [
    rows => delete rows['77'], rows => { rows['00'] = rows['78']; },
    rows => delete rows['77'].ip, rows => { rows['77'].kfh = null; },
    rows => { rows['77'].zao = '0'; }, rows => { rows['77'].total++; },
    rows => { rows['77'].legal--; rows['77'].total--; },
    rows => { rows['77'].ip = -1; rows['77'].kfh = 14; },
    rows => { rows['77'].ip = 11.5; rows['77'].kfh = 1.5; },
    rows => { rows['77'].ip += 100000000; rows['77'].total += 100000000; },
    rows => { for (const key of Object.keys(rows['77'])) rows['77'][key] = 0; }
  ]) {
    const data = JSON.parse(sample);
    change(data.regions);
    assert.equal(verified(data, contours), false, String(change));
  }
});
