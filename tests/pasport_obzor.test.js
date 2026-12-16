'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const overview = require('../pasport/kontragent/obzor.js');
const P = require('../js/pasport-kontragenta.js');
const U = require('../js/usloviya.js');
const SDK = require('../js/sdelka.js');
const E = require('../pasport/engine.js');

test('Паспорт. Открытые факты по важности, неполные и закрытые разделы отдельно', () => {
  const x = (n,status,ton,extra) => ({
    n, id:'section'+n, vid:'istochnik', title:'Раздел '+n, status,
    fakty:[{tekst:'Строка '+n, znachenie:'<svg onload="error">', ton, data:'2026-01-03'}],
    ...extra
  });
  const p = {razdely:[
    x(1,'found','warn'),x(2,'locked','bad'),x(3,'not_checked','bad'),x(4,'found','bad'),
    x(5,'not_applicable','info'),x(6,'found','info',{chastichno:'Пропуск'}),x(7,'not_found','ok')
  ]};
  const m = overview.model(p);
  assert.deepEqual(m.issues.map(i=>i.x.n),[4,1]);
  assert.deepEqual(m.available.map(i=>i.n),[1,4,7]);
  assert.deepEqual(m.gaps.map(i=>i.n),[3,6]);
  assert.deepEqual(m.locked.map(i=>i.n),[2]);
  const html = overview.markup(p,null,P.dataRu);
  assert.doesNotMatch(html,/<svg|Строка [23567]/);
  assert.match(html,/&lt;svg/);
  assert.match(html,/03\.01\.2026/);
  assert.match(html,/href="#r4"/);
});

test('Запрос повторяет открытые пункты досье. Полученные документы, сумма, счёт и ИНН не передаются', () => {
  const r = JSON.parse(JSON.stringify(E.DEMO));
  r.checked_at='2026-12-16T12:00:00Z';
  const p = P.sobrat(r,{usloviya:U,summa:1777123});
  const before = JSON.stringify(p);
  const v = U.decide(r,{amount:1777123});
  const make = docs => ({v,pr:[],ned:SDK.nedostaet({r,p,v,galki:{docs},summa:1777123})});
  const doc = v.docs[0];
  const pending = overview.model(p,make({})).docs;
  const received = overview.model(p,make({[doc.id]:true})).docs;
  assert.equal(pending.length,received.length+1);
  assert.ok(pending.some(d=>d.title===doc.title));
  assert.ok(!received.some(d=>d.title===doc.title));
  const txt=overview.letter(received);
  assert.ok(!txt.includes(doc.ask || doc.title));
  assert.ok(!txt.includes(r.company.inn));
  assert.doesNotMatch(txt,/1777123/);
  assert.equal(JSON.stringify(p),before);
  assert.equal(overview.letter([]),'');
});

test('Закрытый перечень не восстанавливается из исходного расчёта', () => {
  const p = {razdely:[{n:15,id:'zaprosit',status:'locked',title:'Список документов'}]};
  const d = {v:{docs:[{id:'one',title:'Скрытый документ'}]},ned:[{k:'doc_one'}],pr:[]};
  const html=overview.markup(p,d,P.dataRu);
  assert.doesNotMatch(html,/Скрытый документ|data-pk-copy/);
  assert.match(html,/Список документов недоступен/);
});

test('Отсутствие открытых источников не даёт положительного вывода', () => {
  const html=overview.markup({razdely:[]},null,P.dataRu);
  assert.match(html,/Нет сведений для вывода по реестрам/);
  assert.doesNotMatch(html,/нет предупреждений/i);
});

test('Поиск ограничен заголовками и содержимым доступных разделов', () => {
  const x = {title:'Данные',fakty:[{tekst:'Выручка',znachenie:'Ещё 10\u00a0000 ₽'}]};
  assert.equal(overview.searchable({...x,status:'locked'}),'данные');
  assert.equal(overview.searchable({...x,status:'not_checked'}),'данные');
  assert.equal(overview.searchable({...x,status:'found'}),'данные выручка еще 10 000 ₽');
});
