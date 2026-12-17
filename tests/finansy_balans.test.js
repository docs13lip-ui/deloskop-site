'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {balanceRows} = require('../js/finansy-kartochki.js');

const cap = ['Собственный капитал','176 млрд ₽','70 %'];
const long = ['Долгосрочные обязательства','18,9 млрд ₽','8 %'];
const short = ['Краткосрочные обязательства','55,5 млрд ₽','22 %'];
test('Баланс восстанавливает порядок по названиям и сохраняет данные таблицы', () => {
  const rows = balanceRows([short, cap, long]);
  assert.deepEqual(rows.map(x=>x.pct), [70,8,22]);
  assert.deepEqual(rows.map(x=>x.amount.label), ['176 млрд ₽','18,9 млрд ₽','55,5 млрд ₽']);
  assert.deepEqual(rows.map(x=>x.name), [cap[0],long[0],short[0]]);
});
test('Метод наибольшего остатка сохраняет 100% при равных частях', () => {
  const parts=[cap,long,short].map(([name],i)=>[name,'1 млн ₽',(i===0?34:33)+' %']);
  assert.deepEqual(balanceRows(parts).map(x=>x.pct), [34,33,33]);
});
test('Неполная или неоднозначная структура не рисуется', () => {
  for (const rows of [null, [], [cap,long], [cap,cap,long], [short,long,cap,cap],
    [['Кредиты и займы',cap[1],cap[2]],long,short],
    [[cap[0],'−176 млрд ₽',cap[2]],long,short],[[cap[0],'0 ₽',cap[2]],long,short],
    [cap,[long[0],long[1],'меньше 1 %'],short], [cap,[long[0],'убыток 18,9 млрд ₽',long[2]],short],
    [cap,[long[0],long[1],'9 %'],short], [cap,[long[0],long[1],''],short],
    [cap,[long[0],'18,9 млн ₽','8 %'],short], [cap,[long[0],long[1],'22 %'],[short[0],short[1],'8 %']]]) {
    assert.equal(balanceRows(rows),null);
  }
});
