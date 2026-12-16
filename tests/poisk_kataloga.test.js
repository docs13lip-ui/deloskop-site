const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {company, find} = require('../js/poisk-kataloga.js');

const a = company('/company/0123456789-elka/', 'ООО «Ёлка-М»', 'Королёв · ОКВЭД\u00a041.20', 'Московская область');
const b = company('/company/1234567890-bereg/', 'АО «Берег»', 'Москва · ОКВЭД\u00a041.20', 'Москва');
const c = company('/company/4578901234-most/', 'ООО «Мост»', 'ОКВЭД\u00a041.20');
const catalog = [a, b, c];

test('Поиск по названию, городу и региону учитывает ё, кавычки и порядок слов', () => {
  assert.deepEqual(find(catalog, '   "елка"  м   КОРОЛЕВ '), [a]);
  assert.deepEqual(find(catalog, 'московская  ёлка'), [a]);
  assert.deepEqual(find(catalog, 'Область'), [a]);
  assert.deepEqual(find(catalog, 'берег Москва'), [b]);
  assert.deepEqual(find(catalog, 'ООО'), [a, c]);
  assert.equal(a.place, 'Королёв · Московская область');
  assert.equal(b.place, 'Москва');
  assert.equal(c.place, '');
  assert.deepEqual(find(catalog, 'ОКВЭД'), []);
  assert.deepEqual(find(catalog, '«»  '), []);
  assert.deepEqual(find(catalog, '<script>'), []);
});

test('ИНН берётся из адреса карточки, сохраняются ведущие нули', () => {
  assert.deepEqual(find(catalog, 'ИНН: 0123\u00a0456-789'), [a]);
  assert.deepEqual(find(catalog, '1234567890'), [b]);
  assert.deepEqual(find(catalog, '123456789012'), []);
  assert.deepEqual(find(catalog, '4578'), [c]);
  for (const url of ['/company/region/moskva/', '//example.org/company/0123456789-test/',
    '/company/0123456789-test/?x=y', 'javascript:alert(1)']) {
    assert.equal(company(url, 'Тест', ''), null);
  }
});

test('Страница каталога содержит все исходные ссылки и пустой скрытый поиск до запуска JS', () => {
  const page = fs.readFileSync(require.resolve('../company/index.html'), 'utf8');
  const schemas = Array.from(page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs),
    match => JSON.parse(match[1]));
  const list = schemas.find(item => item['@type'] === 'CollectionPage').mainEntity;
  const links = Array.from(page.matchAll(/<li><a href="(\/company\/\d{10}[^"]+)">/g), match => match[1]);
  assert.ok(links.length);
  assert.equal(links.length, list.numberOfItems);
  assert.deepEqual(links, list.itemListElement.map(item => new URL(item.url).pathname));
  assert.ok(links.every(url => company(url, '', '')));
  assert.match(page, /id="co-find"[^>]+ hidden>/);
  assert.match(page, /<label for="co-find-query">/);
  assert.match(page, /<ul id="co-find-results"[^>]+ hidden><\/ul>/);
  assert.match(page, /<script src="\/js\/poisk-kataloga\.js" defer><\/script>/);
});

test('Размер подборки отделён от общего поиска. Ввод переносится без запуска проверки', () => {
  const page = fs.readFileSync(require.resolve('../company/index.html'), 'utf8');
  assert.match(page, /<h1>[^<]+в&nbsp;подборке<\/h1>/);
  assert.match(page, /<a href="\/#inn">Найти компанию или ИП по всей России<\/a>/);
  const form = page.match(/<form action="\/#inn" method="get" id="co-find-all">([\s\S]*?)<\/form>/);
  assert.ok(form);
  assert.match(form[1], /id="co-find-query" name="q"/);
  assert.match(form[1], /type="submit"[^>]*>Поиск по России/);
  assert.doesNotMatch(form[1], /name="inn"|api\/check/);
});
