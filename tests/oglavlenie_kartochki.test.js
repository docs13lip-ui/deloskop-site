// oglavlenie-kartochki-v1: текущий раздел в оглавлении карточки /company/
const test = require('node:test');
const assert = require('node:assert');
const O = require('../js/oglavlenie-kartochki.js');

test('oglavlenie-kartochki-v1: текущий — последний раздел, чей верх выше порога', () => {
  assert.strictEqual(O.aktivnyj([300, 900, 1500], 100), -1);
  assert.strictEqual(O.aktivnyj([-200, 90, 700], 100), 1);
  assert.strictEqual(O.aktivnyj([-2000, -900, -10], 100), 2);
});

test('oglavlenie-kartochki-v1: раздела нет на странице (null) — пропускаем', () => {
  assert.strictEqual(O.aktivnyj([-500, null, 400], 100), 0);
  assert.strictEqual(O.aktivnyj([], 100), -1);
});

test('svernut-kartochki-v1: раскрыть все свёрнутые <details> вокруг элемента', () => {
  const d2 = { tagName: 'DETAILS', open: false, parentNode: { tagName: 'BODY', parentNode: null } };
  const d1 = { tagName: 'DETAILS', open: true, parentNode: d2 };
  const el = { tagName: 'DIV', parentNode: { tagName: 'UL', parentNode: d1 } };
  assert.strictEqual(O.raskryt(el), 1);
  assert.strictEqual(d2.open, true);
  assert.strictEqual(O.raskryt(el), 0);
});

test('карточка разделяет источник и дату, пустая дата не превращается в сегодняшнюю', () => {
  assert.equal(O.istochnik('ЕГРЮЛ · на 29.02.2024').estData, true);
  assert.equal(O.istochnik('ЕГРЮЛ · на 29.02.2025').estData, false);
  assert.equal(O.istochnik('ФНС').text, 'ФНС · Дата не указана');
  assert.match(O.istochnik('на 10.11.2026').text, /Источник не указан/);
  assert.match(O.sovet('tax_debt', '')[1], /уточните дату/);
  assert.match(O.sovet('tax_debt', 'ФНС · на 10.11.2026')[1], /справку/);
  assert.match(O.sovet('sudy', 'Арбитраж · на 10.11.2026')[0], /Сумма иска/);
  assert.match(O.sovet(null, '')[1], /ИНН/);
  assert.match(O.sovet('__proto__', 'ФНС · на 10.11.2026')[1], /Сверьте запись/);
});

test('дата факта не может быть позже проверки и текущего дня в Москве', () => {
  const title = 'ФНС · на 12.06.2025';
  const time = Date.parse('2025-06-11T21:00:00Z');
  assert.equal(O.istochnik(title, '2025-06-12', time).estData, true);
  assert.equal(O.istochnik(title, '2025-06-11', time).estData, false);
  assert.equal(O.istochnik(title, null, time - 1).estData, false);
  assert.match(O.istochnik(title, null, time - 1).text, /Дата требует уточнения/);
  assert.match(O.sovet('tax_debt', title, '2025-06-11')[1], /дату/);
  assert.equal(O.istochnik('на 10.06.2025', '2025-06-11', time).estData, true);
});
