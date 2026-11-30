// Пояснение существующей полноты: реальные поля API, без сети, изменения вывода и новых правил риска.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../js/istochniki.js');
const Q = require('../js/chetyre-voprosa.js');
const C = require('../js/chto-provereno.js');

function fixture() {
  const damia = {};
  for (const key of ['sudy', 'fssp', 'rnp', 'kontrakty', 'bankrotstvo', 'priostanovki', 'mery']) {
    damia[key] = { status: 'polucheno', sostoyanie: 'not_found', data_svedeniy: '2026-11-30',
      istochnik: 'Источник тестового ответа', dannye: {} };
  }
  return { company: { inn: '7700000001', name_short: 'ООО «Пример»', kind: 'LEGAL', status: 'ACTIVE', reg_date: '2010-01-01' },
    checked_at: '2026-11-30', risk_level: 'low', verdict: 'Исходный вывод',
    signals: [{ title: 'Статус', status: 'ok', source: 'ЕГРЮЛ', detail: 'Действующая' },
      { title: 'Задолженность по налогам', status: 'ok', source: 'ФНС, открытые данные', as_of: '2026-11-30', detail: 'Нет' }],
    dossier: { charts: { revenue: [{ year: 2025, value: 1000000 }] } }, damia };
}
const collect = (r) => Q.sobrat(I.dopolnit(r));
const explanation = (o) => Q.html(o).split('<dl class="q4-opis">')[1].split('</dl>')[0];

test('fresh: имена полученных групп взяты из того же полотна, пропусков не выдумываем', () => {
  const o = collect(fixture());
  assert.equal(o.polnota.n, 8);
  assert.equal(o.polnota.m, 8);
  assert.deepEqual(o.poyasnenie.ne, []);
  assert.equal(o.poyasnenie.polucheno.length, o.polnota.n);
  assert.ok(o.poyasnenie.polucheno.includes('суды'));
  const h = explanation(o);
  assert.match(h, /Что проверено:/);
  assert.match(h, /Чего не хватает:/);
  assert.match(h, /Что уточнить:/);
  assert.match(h, /ЕГРЮЛ, открытые данные ФНС, бухотчётность и ещё 5\sгрупп/);
  assert.doesNotMatch(h, /всё проверено|всё чисто|можно платить|источники не подключены/i);
  assert.match(h, /ответ группы не означает проверку всех сведений/);
});

test('missing: пропущенный источник назван явно и не попадает в полученные', () => {
  const r = fixture();
  delete r.damia.fssp;
  const o = collect(r);
  assert.equal(o.polnota.n, 7);
  assert.ok(!o.poyasnenie.polucheno.includes('приставы'));
  assert.ok(o.poyasnenie.ne.some((t) => t.startsWith('приставы — не проверяли')));
  const h = explanation(o);
  assert.match(h, /Не проверяли — не значит «не нашли»/);
  assert.match(h, /Сверить недостающие сведения и даты в первоисточниках/);
});

test('partial: РНП ответил, контракты отсутствуют — часть ответа видна, существующий счёт групп не меняется', () => {
  const r = I.dopolnit(fixture());
  delete r.damia.kontrakty;
  const G = Q.gruppy(r);
  const before = JSON.stringify({ r, G });
  const p = Q.poyasnenie(G, r);
  assert.equal(Q.polnota(G).n, 8);
  assert.ok(p.polucheno.includes('РНП и контракты'));
  assert.ok(p.ne.includes('РНП и контракты — часть ответов не получена'));
  assert.equal(JSON.stringify({ r, G }), before, 'пояснение не меняет исходные сведения и полноту');
});

test('stale: старый ответ не становится свежей проверкой, дата и найденное остаются в полотне', () => {
  const r = fixture();
  r.damia.sudy = { status: 'polucheno', sostoyanie: 'found', data_svedeniy: '2026-10-12',
    istochnik: 'Картотека арбитражных дел', dannye: { vsego: 3, otvetchik: 1, istec: 2 } };
  const o = collect(r);
  assert.ok(!o.poyasnenie.polucheno.includes('суды'));
  assert.ok(o.poyasnenie.ne.some((t) => /суды — устарело/.test(t) && t.includes('12.10.2026')));
  assert.ok(o.fakty.some((f) => f.status === 'stale' && f.z.includes('12.10.2026')));
  assert.match(explanation(o), /суды — устарело[^]*12\.10\.2026/);
});

test('error/user: объяснение сохраняет причины неизвестности, ИП не предлагают недостающую ГИР БО', () => {
  const r = fixture();
  r.company = { inn: '770000000012', kind: 'INDIVIDUAL', status: 'ACTIVE' };
  r.damia.fssp = { status: 'error' };
  r.damia.sudy = { status: 'user' };
  const o = collect(r);
  assert.ok(o.poyasnenie.ne.some((t) => t.includes('приставы — источник не ответил')));
  assert.ok(o.poyasnenie.ne.some((t) => t.includes('суды — со слов пользователя')));
  assert.ok(!o.poyasnenie.ne.some((t) => t.includes('бухотчётность')));
  assert.ok(!o.poyasnenie.polucheno.includes('бухотчётность'));
});

test('нет данных ЦБ: граница Индекса видна, ЦБ не добавлен в проверенные группы', () => {
  const r = fixture();
  assert.equal(r.zsk, undefined);
  const o = collect(r), h = Q.html(o);
  assert.match(h, /Индекс Делоскопа — наш расчёт по открытым данным, не оценка Банка России и не решение банка/);
  assert.match(h, /href="\/indeks\/"/);
  assert.ok(!o.gruppy.some((g) => g.id === 'zsk_cbr'));
  assert.equal(o.polnota.m, 8);
  assert.doesNotMatch(explanation(o), /ЦБ|Банк России|красная группа|зелёная группа/);
});

test('переход ведёт в существующую полную опись, область доступна фокусу, пояснение не свёрнуто', () => {
  const r = I.dopolnit(fixture()), h = Q.html(Q.sobrat(r)) + C.html(C.sobrat(r));
  const link = h.indexOf('href="#cp-istochniki"');
  const target = h.indexOf('id="cp-istochniki"');
  assert.ok(link > 0 && target > link);
  assert.equal((h.match(/id="cp-istochniki"/g) || []).length, 1);
  assert.match(h.slice(target), /role="region" aria-label="Источники и даты проверки" tabindex="-1"/);
  assert.match(h.slice(target), /Получено[^]*Исполнительные производства[^]*30\.11\.2026/);
  const p = h.slice(h.indexOf('q4-poln'), h.indexOf('q4-dej'));
  assert.doesNotMatch(p, /<details|\shidden[\s>=]/);
  assert.match(Q.CSS, /#cp-istochniki\{scroll-margin-top:/);
  const page = fs.readFileSync(path.join(__dirname, '../report.html'), 'utf8');
  assert.match(page, /<script src="\/js\/chetyre-voprosa\.js"><\/script>/);
  assert.match(page, /ChtoProvereno\.html\(ChtoProvereno\.sobrat\(r,/);
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, '../partials/sborka.json'), 'utf8'));
  assert.ok(!Object.values(map.pakety).some((files) => files.includes('js/chetyre-voprosa.js')), 'нет незабранного bundle-артефакта');
});

test('вывод/аванс/действия/полнота и исходные факты не меняются при построении пояснения', () => {
  const r = I.dopolnit(fixture());
  const o = Q.sobrat(r), before = JSON.stringify({ vyvod: o.vyvod, polnota: o.polnota, deystviya: o.deystviya, fakty: o.fakty });
  Q.poyasnenie(o.gruppy, r);
  Q.html(o);
  assert.equal(JSON.stringify({ vyvod: o.vyvod, polnota: o.polnota, deystviya: o.deystviya, fakty: o.fakty }), before);
});
