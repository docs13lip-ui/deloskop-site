'use strict';
// Только вымышленные ответы, без сети. node --test tests/istochniki_otvety.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../js/istochniki.js');
const Q = require('../js/chetyre-voprosa.js');
const D = require('../js/sudy-pristavy.js');

function fixture(damia) {
  return { company: { inn: '0000000000', kind: 'LEGAL', status: 'ACTIVE' },
    checked_at: '2026-12-16T21:15:00Z', damia };
}
const timeout = () => ({ nazvanie: 'Госконтракты', istochnik: 'ЕИС (через Checko)', status: 'ne_provereno',
  sostoyanie: 'not_checked', net_otveta: true, prichina: 'источник не ответил за 15 с' });
const got = (nazvanie, sostoyanie, data_svedeniy) => ({ nazvanie, status: 'polucheno', sostoyanie, data_svedeniy });
const section = r => D.sobrat(r).razdely.find(x => x.k === 'kontrakty');

test('таймаут контрактов не наследует заморозку РНП', () => {
  const b = timeout();
  const r = I.dopolnit(fixture({ kontrakty: b, rnp: { status: 'not_checked' } }));
  assert.equal(b.status_edinyj, 'error');
  assert.equal(b.prichina, 'источник не ответил за 15 с');
  assert.ok(!b.zamorozhen && !I.uchten(b));
  assert.equal(r.damia.rnp.zamorozhen, true);
  assert.doesNotMatch(b.status_edinyj_tekst, /не обновляется|не подключён|записей нет/);
});

test('наличие записи РНП не доказывает наличие госконтрактов', () => {
  for (const kontrakty of [undefined, timeout()]) {
    const r = I.dopolnit(fixture({ kontrakty, rnp: got('РНП', 'found', '2026-12-16') }));
    const h = D.html(D.sobrat(r));
    assert.match(section(r).kratko, /запись.*16\.12\.2026/i);
    assert.doesNotMatch(h, /контракты есть|0\sконтрактов|не нашли контрактов/i);
    assert.match(h, /контракты не проверены/i);
  }
});

test('свежий отрицательный ответ по контрактам не означает проверенный РНП', () => {
  const r = I.dopolnit(fixture({ kontrakty: got('Госконтракты', 'not_found', '2026-12-16') }));
  assert.match(section(r).tekst, /16\.12\.2026/);
  assert.match(section(r).tekst, /РНП не проверен/);
  assert.doesNotMatch(section(r).tekst, /в РНП записей не нашли/);
});

test('дата среза ЕГРЮЛ приоритетнее даты проверки, отметка не добавляет голос ЕФРСБ', () => {
  const r = I.dopolnit({ ...fixture({ polnota: { provereno: 0, iz: 7 } }), egrul_data: '2026-12-07' });
  assert.equal(r.damia.bankrotstvo.data_svedeniy, '2026-12-07');
  assert.equal(r.damia.polnota.provereno, 0);
  assert.equal(I.uchten(r.damia.bankrotstvo), false);
  const g = Q.gruppy(r).find(x => x.id === 'egrul');
  assert.equal(g.data, '07.12.2026');
  assert.equal(g.status, 'stale');
});

test('возраст на московскую дату, при повторном открытии устаревшие блоки вычитаются один раз', () => {
  const r = I.dopolnit(fixture({ sudy: got('Суды', 'found', '2026-12-09'),
    fssp: got('Приставы', 'not_found', '2026-12-12'), polnota: { provereno: 2, iz: 7 } }));
  assert.equal(r.damia.sudy.ustarelo_dney, 8);
  assert.equal(r.damia.sudy.status, 'found');
  assert.equal(r.damia.polnota.provereno, 1);
  assert.equal(I.dopolnit(r).damia.polnota.provereno, 1);
});

test('опись разделяет РНП и контракты, отдельно датирует ответы и не засчитывает ЕГРЮЛ за ЕФРСБ', () => {
  const C = require('../js/chto-provereno.js');
  const r = I.dopolnit({ ...fixture({ kontrakty: got('Госконтракты', 'found', '2026-12-14'),
    sudy: got('Суды', 'not_found', '2026-12-15') }), egrul_data: '2026-12-13' });
  const a = C.sobrat(r);
  assert.equal(a.polucheno.find(x => x.id === 'egrul').data, '13.12.2026');
  assert.equal(a.polucheno.find(x => x.id === 'kontrakty').data, '14.12.2026');
  assert.equal(a.polucheno.find(x => x.id === 'sudy').data, '15.12.2026');
  assert.ok(a.ne_proveryali.some(x => x.id === 'bankrotstvo'));
  assert.ok(a.ne_proveryali.some(x => x.id === 'rnp'));
  assert.ok(!a.polucheno.some(x => ['rnp', 'bankrotstvo', 'goszakaz'].includes(x.id)));
  r.damia.rnp = got('РНП', 'found', '2026-12-16');
  const b = C.sobrat(I.dopolnit(r));
  assert.equal(b.polucheno.find(x => x.id === 'rnp').data, '16.12.2026');
  assert.equal(b.polucheno.find(x => x.id === 'kontrakty').data, '14.12.2026');
});
