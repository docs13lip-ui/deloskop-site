const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { target, summary, differentYears } = require('../js/vybor-postavshchikov.js');

// Синтетические суммы и даты. Пути указывают на существующие карточки.
const a = {
  inn: '2309085638', name: 'ПАО «Магнит»', path: '/company/2309085638-magnit/',
  region: 'Краснодарский край', status: 'Действующая', checked: '01.12.2026',
  revenue: '100 млн ₽', year: '2025', debt: '0 ₽', debtDate: '01.10.2026'
};
const b = {
  inn: '5047133372', name: 'ООО «Кронос»', path: '/company/5047133372-kronos/',
  region: '', status: '', checked: '', revenue: '', year: '', debt: '', debtDate: ''
};

test('Для новой компании выбирается свободное поле, для выбранной — её прежнее поле', () => {
  assert.equal(target(['', ''], a.inn), 0);
  assert.equal(target([a.inn, ''], b.inn), 1);
  assert.equal(target(['', a.inn], b.inn), 0);
  assert.equal(target(['', a.inn], a.inn), 1);
  assert.equal(target([a.inn, b.inn], b.inn), 1);
  assert.equal(target([a.inn, b.inn], a.inn), 0);
});

test('Ручной ввод, даже неполный, не стирается при попытке добавить третью компанию', () => {
  const fields = Object.freeze(['0123', b.inn]);
  assert.equal(target(fields, a.inn), -1);
  assert.equal(target(fields, b.inn), 1);
  assert.equal(target(['0123456789', ''], a.inn), 1);
});

test('Разные годы определяются по выручке, включая нулевую, без подстановки пропусков', () => {
  assert.equal(differentYears([]), false);
  assert.equal(differentYears([a, b]), false);
  assert.equal(differentYears([a, { ...b, year: '2024' }]), false);
  assert.equal(differentYears([a, { ...b, revenue: '0 ₽' }]), false);
  assert.equal(differentYears([a, { ...b, year: '2025', revenue: '0 ₽' }]), false);
  const older = { ...b, year: '2024', revenue: '0 ₽' };
  assert.equal(differentYears([b, a, older]), true);
  assert.equal(differentYears([older, b, a]), true);
  assert.match(summary([a, older]), /за разные годы/);
  assert.doesNotMatch(summary([a, b]), /за разные годы/);
});

test('В сводке разведены год выручки, дата ФНС и дата проверки карточки', () => {
  const text = summary([a]);
  assert.match(text, /ПАО «Магнит» · ИНН 2309085638/);
  assert.match(text, /Действующая · Краснодарский край/);
  assert.match(text, /Выручка \(ГИР БО\) — 100 млн ₽ за 2025/);
  assert.match(text, /Налоговая задолженность \(ФНС\) — 0 ₽ на 01\.10\.2026/);
  assert.match(text, /Дата проверки карточки — 01\.12\.2026/);
});

test('Неизвестная сумма не становится нулём, дата проверки не заменяет дату источника', () => {
  const text = summary([b]);
  assert.match(text, /Выручка .*Нет сведений/);
  assert.match(text, /Налоговая задолженность .*Нет сведений/);
  assert.match(text, /Дата проверки карточки — не указана/);
  assert.doesNotMatch(text, /0 ₽|undefined|null/);
  const undated = summary([{ ...a, year: '', debtDate: '' }]);
  assert.equal(undated.match(/01\.12\.2026/g).length, 1);
  assert.match(undated, /100 млн ₽ .*не указан/);
  assert.match(undated, /0 ₽ .*не указан/);
});

test('Скопированные ссылки ведут прямо на карточки в порядке выбора', () => {
  const items = [b, a];
  const links = summary(items).split('\n').filter(line => line.startsWith('https://'));
  assert.deepEqual(links, items.map(item => 'https://deloskop.ru' + item.path));
  for (const link of links) {
    const file = path.join(__dirname, '..', new URL(link).pathname, 'index.html');
    assert.ok(fs.readFileSync(file, 'utf8').includes('href="' + link + '"'), link);
  }
});
