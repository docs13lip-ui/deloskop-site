const test = require('node:test');
const assert = require('node:assert/strict');
const { cardItem, readList, saveList } = require('../js/rekvizity-kartochki.js');

function company(inn = '0100000001') {
  return {
    inn, name: 'ООО «Пример»', path: '/company/' + inn + '-primer-1/',
    region: 'Московская область', status: 'Действующая', checked: '01.12.2026',
    revenue: '100 млн ₽', year: '2025', debt: '0 ₽', debtDate: '01.10.2026'
  };
}

function tab(raw) {
  const data = new Map();
  return { sessionStorage: {
    getItem: key => raw === undefined ? data.get(key) : raw,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
    data
  } };
}

test('Список отдельный для вкладки, без записи при чтении, хранит только поля сравнения', () => {
  const w = tab(), other = tab();
  assert.deepEqual(readList(w), []);
  assert.equal(w.sessionStorage.data.size, 0);
  assert.equal(saveList(w, [{ ...company(), name: ' ООО\n\u00a0«Пример» ', director: 'лишнее поле' }]), true);
  assert.deepEqual(readList(w), [company()]);
  assert.doesNotMatch([...w.sessionStorage.data.values()][0], /director/);
  assert.deepEqual(readList(other), []);
  assert.equal(saveList(w, []), true);
  assert.equal(w.sessionStorage.data.size, 0);
});

test('До пяти организаций без повторов по ИНН. Ошибка записи сохраняет старый список', () => {
  const w = tab(), five = Array.from({ length: 5 }, (_, i) => company('010000000' + i));
  assert.equal(saveList(w, five), true);
  for (const bad of [[...five, company('0100000005')], [company(), { ...company(), name: 'АО «Пример»' }]]) {
    assert.equal(saveList(w, bad), false);
    assert.deepEqual(readList(w), five);
    assert.deepEqual(readList(tab(JSON.stringify(bad))), []);
  }
  assert.equal(saveList(w, five.slice(1)), true);
  assert.deepEqual(readList(w), five.slice(1));
});

test('Недоверенные данные из хранилища и при записи проходят одну и ту же проверку', () => {
  for (const patch of [
    { inn: '010000000100' }, { inn: '010000000X' }, { name: ' ' }, { name: 'Я'.repeat(241) },
    { region: '<b>Москва</b>' }, { checked: 'вчера' }, { debtDate: '2026' }, { year: 2025 },
    { path: '//other.example/' }, { path: 'https://other.example/company/0100000001-primer/' },
    { path: '/company/0100000002-primer/' }, { path: '/company/0100000001-primer/../' },
    { path: '/company/0100000001-p%2Fr/' }, { path: '/company/0100000001-primer/?id=1' }
  ]) {
    const xs = [{ ...company(), ...patch }];
    assert.equal(saveList(tab(), xs), false);
    assert.deepEqual(readList(tab(JSON.stringify(xs))), []);
  }
  for (const raw of ['{', '{}', 'true', '[null]', '[{}]', ' '.repeat(17000) + JSON.stringify([company()])]) {
    assert.deepEqual(readList(tab(raw)), []);
  }
});

test('Заблокированное или переполненное хранилище не прерывает работу карточки', () => {
  const blocked = { get sessionStorage() { throw new Error('denied'); } };
  assert.deepEqual(readList(blocked), []);
  assert.equal(saveList(blocked, [company()]), false);
  const w = tab();
  w.sessionStorage.setItem = () => { throw new Error('quota'); };
  assert.equal(saveList(w, [company()]), false);
  assert.deepEqual(readList(w), []);
});

function doc(rows, org = {}) {
  const item = company();
  const schema = {
    '@type': 'Organization', taxID: item.inn, name: item.name,
    address: { addressLocality: 'Подольск', addressRegion: item.region }, ...org
  };
  const fields = {
    'script[type="application/ld+json"]': JSON.stringify({ '@graph': [schema] }),
    '.co-head .co-sub': 'Действующая · Подольск · Торговля',
    '.co-itog__d': 'по 6 источникам · проверено\u00a001.12.2026'
  };
  const nodes = obj => ({ querySelector: key => obj[key] && { textContent: obj[key] } });
  return {
    ...nodes(fields), defaultView: { location: { pathname: item.path } },
    querySelectorAll: key => key === '[aria-labelledby="reestry"] .fact' ?
      rows.map(([span, value, src]) => nodes({ span, '.fact__v': value, '.fact__src': src })) : []
  };
}

test('Периоды и суммы из своих строк, регион из адреса, нулевой долг не теряется', () => {
  assert.deepEqual(cardItem(doc([
    ['Выручка за\u00a02025', '100\u00a0млн ₽', 'ФНС · сведения на 31.12.2025'],
    ['Задолженность по налогам', '0 ₽', 'ФНС · сведения на 01.10.2026'],
    ['Сотрудники', '12', 'ФНС · сведения на 01.01.2026']
  ])), company());
});

test('Пропуски не заполняются городом, нулями или датой проверки страницы', () => {
  assert.deepEqual(cardItem(doc([], { address: { addressLocality: 'Подольск' } })), {
    ...company(), region: '', revenue: '', year: '', debt: '', debtDate: ''
  });
  assert.equal(cardItem(doc([['Задолженность по налогам', '5 ₽', 'ФНС']])).debtDate, '');
  assert.equal(cardItem(doc([], { '@type': 'Person' })), null);
  assert.equal(cardItem(doc([], { taxID: '0100000002' })), null);
});
