'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const IO = require('../js/indeks-otvet.js');
const O = require('../js/otchet.js');
const B = require('../js/brief-report.js');
const C = require('../js/sravnenie.js');
const V = require('../js/indeks-vorota.js');
const K = require('../indeks/indeks.js');
const simple = {company:{kind:'LEGAL',status:'ACTIVE'}, signals:[], polnota:80};

test('Индекс в процентах. Все целые значения шкалы, без потери порядка и подмены покрытия', () => {
  let prev = 0;
  for (let n=1; n<=99; n++) {
    const pct = K.dolyaShkaly(n);
    assert.ok(pct>prev && pct<=100);
    assert.equal(pct,Math.round(100*n/99));
    assert.equal(IO.dolyaShkaly(n),pct);
    const r = {...simple, indeks:n};
    const h = O.htmlIndeks(r);
    assert.equal(O.indeks(r),n);
    assert.ok(h.includes('>'+pct+'<small>%</small>'));
    assert.ok(h.includes('left:'+pct+'%'));
    const brief = B.gauge({n,p:80});
    assert.ok(brief.includes('>'+pct+'<small>%</small>'));
    assert.ok(brief.includes('Полнота данных</span><strong>80 %'));
    prev=pct;
  }
});

test('Одно значение в отчёте и сравнении. Внутренние параметры в тексте не появляются', () => {
  for (const [n,p] of [[1,1],[49,49],[50,51],[74,75],[99,100]]) {
    const r = {...simple,indeks:{znachenie:n,polnota:80}};
    assert.equal(V.vid(r).ball,n);
    assert.equal(C.stroki(r,r)[0].a.t,p+'%');
    const h = IO.htmlKolonka({rezhim:'chislo',ball:n,ton:'ok',uroven:'Пример',versiya:'1',polnota:80,istochnikov:4,vsego:5,
      neUchityvali:[],vklady:[{tekst:'Факт <пример>',vklad:-10}],baza:72,potolok:{znachenie:45}});
    assert.ok(h.includes('>'+p+'<small>%</small>'));
    assert.match(h,/Факт &lt;пример&gt;/);
    assert.doesNotMatch(h,/из 99|\/\s*99|База|Потолок|[−-]10|Плюсов больше/);
  }
});

test('Нет результата при остановке, неполных или ошибочных данных', () => {
  for (const n of [null,undefined,0,1.1,100,NaN,Infinity,-5,'74',true]) assert.equal(K.dolyaShkaly(n),null);
  for (const extra of [{indeks:0},{indeks:100},{indeks:74.2},{indeks_status:'stop'},{indeks_status:'schitaem'},
    {indeks:{ball:74,status:'stop'}},{polnota:40},{polnota:null},{polnota:59.6},{polnota:105},{indeks:{ball:74,polnota:70},polnota:5},{polnota:{procent:1}},
    {indeks:{ball:74,status:'ok'},indeks_status:'sokr'},{damia:{sudy:{sostoyanie:'not_checked'}}},{damia:{fssp:{sostoyanie:'not_checked'}}},{indeks:{rezhim:'stop',ball:74}},{company:{kind:'INDIVIDUAL'}},{company:{status:'LIQUIDATED'}}]) {
    const r = {...simple,indeks:74,...extra};
    assert.equal(IO.serverBall(r),null);
    assert.notEqual(V.vid(r).rezhim,'chislo');
    assert.doesNotMatch(O.htmlIndeks(r),/ot-ix__big/);
    assert.doesNotMatch(C.stroki(r,r)[0].a.t,/%/);
  }
});

test('Единицы полноты и приоритет вложенного значения', () => {
  for (const [r,p] of [[{indeks:{ball:74,polnota:70},polnota:80},70],[{polnota:.8},80],[{polnota:{procent:1}},1]]) {
    assert.equal(O.polnota(r),p);
    assert.equal(V.vid(r).polnota,p);
  }
});
