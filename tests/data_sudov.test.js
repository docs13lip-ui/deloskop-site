const {test} = require('node:test');
const assert = require('node:assert/strict');
const {dataSudov} = require('../js/oglavlenie-kartochki.js');

test('Дата арбитража берётся только из своей подписи, не из года выручки', () => {
  const title = 'Картотека арбитражных дел · на\u00a012.11.2026';
  assert.equal(dataSudov(title, '13 дел за 2025 год'), '2026-11-12');
  assert.equal(dataSudov(title, 'Нет дел на 12.11.2026'), null);
  assert.equal(dataSudov(title, 'Дела на 13.11.2026'), null);
});
test('Не выводим пустую или недостоверную дату', () => {
  for (const title of [null, '', 'Арбитраж', 'Арбитраж · на 31.02.2026', 'Проверено 15.11.2026']) {
    assert.equal(dataSudov(title, '3 дела'), null);
  }
  assert.equal(dataSudov('Арбитраж · на 29.02.2024', '3 дела'), '2024-02-29');
});
