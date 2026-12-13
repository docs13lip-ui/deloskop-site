const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {select, display} = require('../js/reyting-otrasli.js');
const {rows, year} = require('../reyting/otrasli.json');
const read = path => fs.readFileSync(require('node:path').join(__dirname, '..', path), 'utf8');
test('Рейтинг собирается только из открытых карточек за год основной таблицы', () => {
  const page = read('reyting/index.html');
  assert.match(page, /id="otrasli"/);
  assert.match(page, /src="\/js\/reyting-otrasli.js"/);
  assert.match(page.replace(/&nbsp;/g, ' '), new RegExp('Выручка за ' + year + ' год'));
  assert.ok(rows.length > 0);
  assert.equal(new Set(rows.map(r => r.path.slice(9,19))).size, rows.length);
  for (const r of rows) {
    assert.match(r.path, /^\/company\/\d{10}-[a-z0-9-]+\/$/);
    const card = read(r.path + 'index.html').replace(/&nbsp;|\u00a0/g, ' ');
    assert.doesNotMatch(card, /<meta name="robots" content="[^"]*noindex/);
    assert.ok(r.source && r.date && card.includes(r.date) && card.includes(r.source));
    assert.ok(r.revenue > 0 && card.includes(r.amount));
    assert.equal(r.profit === null, r.result === null);
    if (r.result) {
      assert.ok(card.includes(r.result.replace(/^−/, '')));
      assert.equal(r.profit < 0, r.result.startsWith('−'));
    }
  }
});
test('Отрасль, фрагмент наименования и ИНН выбирают одну и ту же карточку', () => {
  const first = rows[0], sector = first.sector;
  const found = q => select(rows,sector,q,'revenue').sorted;
  assert.equal(found('').length, rows.filter(r => r.sector === sector).length);
  assert.ok(found(first.name.toLowerCase().replace(/«|»/g, '')).includes(first));
  assert.deepEqual(found(first.path.slice(9,19)),[first]);
  assert.equal(found('нет такой компании 0000000000').length,0);
});
test('Чистая прибыль, убыток, ноль и отсутствие данных различаются', () => {
  const sample = [null,-400,0,500].map((profit,i) => ({profit,name:'Юрлицо',path:'/company/1234567890-test/',revenue:i+1}));
  const {sorted, skipped} = select(sample, '', '', 'profit');
  assert.equal(skipped,1);
  assert.deepEqual(sorted.map(r => r.profit),[500,0,-400]);
  assert.equal(display({profit:null}, 'profit'),'—');
  assert.equal(display({change:-3.2}, 'change'),'−3,2 %');
  assert.equal(display({change:0}, 'change'),'0 %');
  assert.equal(display({change:null}, 'change'),'—');
  for (const key of ['change','profit','revenue']) {
    const {sorted, skipped} = select(rows,'','',key);
    assert.equal(sorted.length+skipped,rows.length);
    assert.ok(sorted.every((r,i) => Number.isFinite(r[key]) && (!i || r[key]<=sorted[i-1][key])));
  }
});
