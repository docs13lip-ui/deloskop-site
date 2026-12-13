'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const chart = require('../js/finansy-kartochki.js');

test('Денежные единицы, убыток, пробелы, ноль и отсутствие данных', () => {
  for (const [label, expected] of [['1,2 млн ₽',1200000],['убыток 841 млн ₽',-841000000],['0 ₽',0],
    ['14,5 млрд ₽',14500000000],['0,8 трлн ₽',800000000000],['99 тыс. ₽',99000]]) {
    assert.equal(chart.amount(label).value, expected);
  }
  for (const label of ['', null, '—', 'за год', 'не найдено', '2 %', '10 тыс.']) assert.equal(chart.amount(label), null);
});
test('Разные годы и отрицательная прибыль остаются на одной нулевой оси', () => {
  const data = chart.series([['2025','14,5 млрд ₽','20 млн ₽'], ['2023','18 млрд ₽','убыток 80 млн ₽']]);
  assert.deepEqual(data.map(x => x.year), ['2023','2025']);
  assert.deepEqual(chart.scale(data,'profit'),{zero:20,heights:[80,20]});
  assert.equal(chart.scale(data,'revenue').zero,100);
  const none = chart.series([['2025','0 ₽','0 ₽'],['2024','0 ₽','0 ₽']]);
  assert.deepEqual(chart.scale(none,'revenue').heights,[0,0]);
  const losses = chart.series([['2025','10 ₽','убыток 1 ₽'],['2024','100 ₽','убыток 4 ₽']]);
  assert.deepEqual(chart.scale(losses,'profit'),{zero:0,heights:[100,25]});
});
test('Недостаточные и противоречивые данные сохраняют исходную таблицу', () => {
  const row=['2025','1 млрд ₽','4 млн ₽'];
  for (const rows of [[row], [row,row], [row,['2024','1 ₽','нет данных']], [row,['2024','убыток 7 ₽','1 ₽']],
    [row,['2023','1 ₽']], [row,['неизвестно','1 ₽','1 ₽']]]) assert.equal(chart.series(rows),null);
});
test('Таблицы на статических карточках с графиком пригодны для выбора года', () => {
  const root = path.join(__dirname,'..','company');
  let tested=0;
  for (const dir of fs.readdirSync(root).filter(x=>/^\d{10}-/.test(x))) {
    const html = fs.readFileSync(path.join(root,dir,'index.html'),'utf8');
    const section = html.match(/<section [^>]+aria-labelledby="fin"[^>]*>([\s\S]*?)<\/section>/);
    if (!section || !section[1].includes('class="co-chart"')) continue;
    const table = section[1].match(/<tbody>([\s\S]*?)<\/tbody>/);
    assert.ok(table,dir);
    const rows = [...table[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m =>
      [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1].replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ')));
    assert.ok(chart.series(rows),dir);
    tested++;
  }
  assert.ok(tested>0);
});
