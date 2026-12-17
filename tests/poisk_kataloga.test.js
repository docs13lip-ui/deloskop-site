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
  assert.match(page, /<h1>Справочник компаний и&nbsp;ИП России<\/h1>/);
  assert.match(page, /id="co-find-status" role="status"/);
  assert.match(fs.readFileSync(require.resolve('../js/poisk-kataloga.js'), 'utf8'), /Карточек в подборке — ' \+ items\.length/);
  assert.match(page, /<a href="\/#inn">Найти компанию или ИП по всей России<\/a>/);
  const form = page.match(/<form action="\/#inn" method="get" id="co-find-all">([\s\S]*?)<\/form>/);
  assert.ok(form);
  assert.match(form[1], /id="co-find-query" name="q"/);
  assert.match(form[1], /type="submit"[^>]*>Поиск по России/);
  assert.doesNotMatch(form[1], /name="inn"|api\/check/);
});

const {lookup} = require('../js/poisk-kataloga.js');
const validator = require('../js/inn.js');

test('Поиск по России доступен и без совпадений подборки. Опечатка и пустой ввод не запускают отчёт', () => {
  assert.deepEqual(lookup('ИНН: 7707 083-893', validator), {inn:'7707083893'});
  assert.deepEqual(lookup('500100732259', validator), {inn:'500100732259'});
  assert.deepEqual(lookup('Тест Москва', validator), {text:'Тест Москва'});
  assert.deepEqual(lookup('ОГРН 1027700132195', validator), {text:'ОГРН 1027700132195'});
  for (const value of ['7707083894','500100732258','0000000000','','  ']) {
    assert.ok(lookup(value, validator).error);
  }
  assert.ok(lookup('7707083893', null).error);
});

test('Одноразовая метка каталога действует только в своей вкладке и не дольше минуты', () => {
  const page = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const start = page.indexOf('function izKataloga()');
  const end = page.indexOf('var katalog=izKataloga();', start);
  assert.ok(start > 0 && end > start);
  const tag = 'c'.repeat(32);
  const seed = {tag, at: Date.now(), request: {inn:'500100732259'}};
  let stored;
  const context = {
    location:{pathname:'/',search:'',hash:'#catalog-'+tag},
    history:{replaceState(a,b,url){assert.equal(url, '/');}},
    window:{DlkInn:validator},DlkInn:validator,
    sessionStorage:{
      getItem(key){assert.equal(key,'dlk_catalog_once');return stored;},
      removeItem(key){assert.equal(key,'dlk_catalog_once');stored=null;}
    }
  };
  const consume = require('node:vm').runInNewContext(page.slice(start, end)+';izKataloga', context);
  assert.equal(consume().inn, undefined);
  for (const bad of [{tag:'a'.repeat(32)}, {at:Date.now()-61000}, {at:Date.now()+61000},
    {request:{inn:'500100732258'}}, {request:{inn:'000000000000'}}, {request:{text:'z'.repeat(121)}}]) {
    stored=JSON.stringify({...seed,...bad});
    const result=consume();
    assert.ok(!result.inn && !result.text);
  }
  stored=JSON.stringify(seed);
  assert.equal(consume().inn,seed.request.inn);
  assert.equal(stored,null);
  assert.equal(consume().inn,undefined);
  stored=JSON.stringify({...seed,request:{text:'Тест Москва'}});
  assert.equal(consume().text,'Тест Москва');
  assert.equal(stored,null);
  context.sessionStorage.getItem=()=>{throw Error('disabled')};
  assert.equal(consume().inn,undefined);
});
