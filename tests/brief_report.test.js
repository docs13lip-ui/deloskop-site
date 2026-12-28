'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const brief = require('../js/brief-report');
const ot = require('../js/otchet');
const pm = require('../js/plyusy-minusy');
const gl = require('../js/glavnoe');
const base = {company:{status:'ACTIVE',kind:'LEGAL'},checked_at:'2026-12-15',risk_level:'low',signals:[]};
function read(changes, result={}) {
  return brief.model({...base,...changes}, ot, {vid:()=>result}, pm, gl);
}
test('Две шкалы не подменяют друг друга, порог берётся из действующей методики', () => {
  const num = read({indeks:58,polnota:.75,risk_level:'medium'});
  assert.equal(num.n,58);
  assert.equal(num.p,75);
  assert.equal(num.tone,'warn');
  assert.match(brief.gauge(num),/59<small>%<\/small>/);
  const local = read({}, {rezhim:'chislo',ball:77,polnota:80});
  assert.equal(local.n,77);
  assert.equal(local.p,80);
  const few = read({}, {rezhim:'sokr',polnota:39});
  assert.equal(few.n,null);
  assert.doesNotMatch(brief.gauge(few), /brief__on|brief__pin|\/ 99/);
  assert.equal(few.tone,'neutral');
  assert.equal(read({}).p,null);
  assert.match(brief.gauge(read({})), /Нет оценки/);
});
test('Нет балла и положительной оценки при нуле данных или прекращении деятельности', () => {
  const zero = read({polnota:0,indeks:80,signals:[{id:'status',status:'ok'}]});
  assert.equal(zero.n,null); assert.equal(zero.p,0);
  assert.equal(zero.facts.length,0); assert.notEqual(zero.tone,'ok');
  const end = read({company:{status:'LIQUIDATED'},indeks:95,polnota:100});
  assert.equal(end.tone,'bad'); assert.equal(end.n,null);
  assert.match(end.title,/ликвидирована/);
  const stop = read({},{rezhim:'stop',stop:'В процессе ликвидации',polnota:65});
  assert.equal(stop.tone,'bad'); assert.equal(stop.title,'В процессе ликвидации');
  const ip = read({company:{kind:'INDIVIDUAL',status:'ACTIVE'}});
  assert.match(brief.gauge(ip),/Для ИП/);
  assert.equal(ip.n,null);
});
test('Ключевые пробелы видны, три факта максимум, у суммы есть дата, не дублируем реквизиты источника', () => {
  const r = read({indeks:58,polnota:.75,risk_level:'medium',
    signals:[{id:'tax_debt',title:'Налоговый долг',status:'bad',detail:'412 000 ₽',as_of:'2026-11-25',source:'Название ведомства'},
      ...[1,2,3].map(i=>({title:'Факт '+i,detail:'Данные',status:'warn'}))],
    damia:{fssp:{sostoyanie:'not_checked'}}});
  assert.equal(r.facts.length,3); assert.ok(r.extra>0);
  const html = brief.facts(r);
  assert.equal((html.match(/412\s000/g)||[]).length,1);
  assert.match(html,/25\.11\.2026/);assert.match(html,/взыскания/);
  assert.doesNotMatch(html,/Название ведомства/);
  const missing = read({indeks:91,polnota:100,damia:{sudy:{sostoyanie:'not_checked'}}});
  assert.notEqual(missing.tone,'ok');
});
test('Повтор даты и разметка из ответа не попадают в факты', () => {
  const model = read({signals:[{title:'<img onerror=alert()>',detail:'событие на 15.12.2026',as_of:'2026-12-15',status:'warn'}]});
  assert.doesNotMatch(brief.facts(model),/<img/);
  assert.match(brief.facts(model),/&lt;img/);
  assert.equal(brief.facts(model).match(/15\.12\.2026/g).length,1);
});
test('Выручка за давний или будущий период не попадает на первый экран',()=>{
  const annual=god=>read({dengi:{vyruchka:{summa:25000000,god}}}).facts.map(f=>f.t).join(' ');
  assert.match(annual(2025),/Выручка за 2025/);
  for(const year of [2021,2027]) assert.doesNotMatch(annual(year),/Выручка/);
});
