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

test('Вместе — общая нулевая линия для выручки и результата в разных единицах', () => {
  const data = chart.series([['2025','200 млн ₽','убыток 1 млрд ₽'],['2024','1 млрд ₽','500 млн ₽']]);
  assert.deepEqual(chart.scale(data,'both'),{zero:50,heights:[50,25,10,50]});
  assert.equal(typeof chart.start, 'function');
});
test('Календарные пробелы не становятся нулями и не участвуют в сравнении', () => {
  const data = chart.series([['2025','14 млрд ₽','0 ₽'],['2022','10 млрд ₽','29 тыс. ₽']]);
  assert.deepEqual(chart.timeline(data),[
    {year:'2022',index:0}, {year:'2023',index:-1}, {year:'2024',index:-1}, {year:'2025',index:1}
  ]);
  const view = chart.scale(data,'both');
  assert.equal(view.heights.length,4);
  assert.ok(view.heights[1]>0);
  assert.equal(view.heights[3],0);
  assert.equal(chart.timeline([{year:'1999'},{year:'2025'}]),null);
});
test('Общий график без прибыли — нулевой или отрицательный результат', () => {
  const zero = chart.series([['2025','0 ₽','0 ₽'],['2024','0 ₽','0 ₽']]);
  assert.deepEqual(chart.scale(zero,'both'),{zero:0,heights:[0,0,0,0]});
  const losses = chart.series([['2025','0 ₽','убыток 1 ₽'],['2024','0 ₽','убыток 4 ₽']]);
  assert.deepEqual(chart.scale(losses,'both'),{zero:0,heights:[0,100,0,25]});
});
test('Противоречивая подпись убытка при нуле оставляет исходную таблицу', () => {
  assert.equal(chart.series([['2025','5 млн ₽','убыток 0 ₽'],['2024','1 ₽','0 ₽']]),null);
});
