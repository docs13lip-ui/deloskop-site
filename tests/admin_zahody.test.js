// zahody-izvne-v1 (17.11, ✎ Штаба 16.11 п. 8): плитка «Откуда приходят» и «Люди» читают новые поля сервера
// /api/admin/pult/segodnya → zahody.za_7_dnej / zahody.segodnya. 16.11 18:00 сервер отдавал izvne = 12,
// а экран писал «За 7 дней заходов извне нет» — по старому полю otkuda (нули).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const G = require('../js/admin-segodnya.js');
const S = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data/pult_slova.json'), 'utf8'));
const T = Date.parse('2026-11-16T15:00:00Z');
const BAZA = { est: true, lyudi: { segodnya: 48, nedelya: 300, zahody_nedelya: 0 } };
const plitka = (sv, id) => G.plitki(Object.assign({}, BAZA, sv), S, T).find(p => p.id === id);

test('(1) случай 16.11: otkuda нули, zahody.za_7_dnej.izvne = 12 — плитка «12 заходов», а не «нет»', () => {
  const p = plitka({ otkuda: { poisk_yandex: 0, vk: 0 }, zahody: { za_7_dnej: { izvne: 12, pryamye: 10 }, segodnya: { izvne: 2, pryamye: 1 } } }, 'otkuda');
  assert.strictEqual(p.cifra, '12'); assert.strictEqual(p.podpis, 'заходов извне за 7 дней'); assert.strictEqual(p.cvet, 'ok');
  assert.deepStrictEqual(p.stroki.map(s => [s.tekst, s.n]), [[S.otkuda.stroka_izvne, 12], ['Прямые заходы', 10]]);
  assert.ok(!/заходов извне нет/.test(p.smysl), p.smysl);
  assert.match(p.smysl, /не делит/); assert.match(p.smysl, /Сегодня — 2 извне, прямых — 1\./);
  assert.ok(G.bezZhargona(p)); assert.ok(!/\{|\}/.test(p.smysl + p.podpis));
});

test('(2) otkuda нет совсем, период числом — тоже читается; без прямых — одна строка', () => {
  const p = plitka({ zahody: { za_7_dnej: 7, segodnya: 0 } }, 'otkuda');
  assert.strictEqual(p.cifra, '7'); assert.strictEqual(p.stroki.length, 1); assert.match(p.smysl, /Сегодня — 0 извне\./);
});

test('(3) по видам есть — как раньше (доли), «сегодня» дописано; zahody не подменяет виды', () => {
  const p = plitka({ otkuda: { poisk_yandex: 30, pryamoj: 10, vk: 2 }, zahody: { za_7_dnej: { izvne: 99 }, segodnya: { izvne: 3 } } }, 'otkuda');
  assert.strictEqual(p.cifra, '42'); assert.strictEqual(p.stroki[0].tekst, 'Поиск Яндекса');
  assert.match(p.smysl, /Больше всего — Поиск Яндекса: 71 %\. Сегодня — 3 извне\./);
});

test('(4) честный ноль и «нет данных»: нули везде — серая «нет»; поля нет — «не посчитаны», не «0»', () => {
  let p = plitka({ zahody: { za_7_dnej: { izvne: 0, pryamye: 0 } } }, 'otkuda');
  assert.strictEqual(p.cvet, 'seryj'); assert.strictEqual(p.cifra, '0'); assert.match(p.smysl, /нет/);
  p = plitka({ otkuda: { pryamoj: 0 }, zahody: { za_7_dnej: { izvne: 0, pryamye: 4 } } }, 'otkuda');
  assert.strictEqual(p.cvet, 'ok', 'прямые есть — плитка не пустая'); assert.strictEqual(p.stroki[1].n, 4);
  p = plitka({}, 'otkuda');
  assert.strictEqual(p.cifra, '—'); assert.strictEqual(p.smysl, S.otkuda.net);
  p = plitka({ zahody: { segodnya: { izvne: 5 } } }, 'otkuda');
  assert.strictEqual(p.cifra, '—'); assert.match(p.smysl, /Сегодня — 5 извне/);
});

test('(5) «Люди»: заходы за неделю берутся из zahody.za_7_dnej.izvne, старое поле — запасное', () => {
  assert.match(plitka({ zahody: { za_7_dnej: { izvne: 12 } } }, 'lyudi').smysl, /заходов на сайт извне — около 12\./);
  assert.match(plitka({}, 'lyudi').smysl, /извне — около 0\./);
  assert.match(plitka({ lyudi: { segodnya: 1, nedelya: 5, zahody_nedelya: 3 } }, 'lyudi').smysl, /около 3\./);
});

test('(6) zahodyIz: прямые под любым из трёх имён, мусор — null', () => {
  assert.deepStrictEqual(G.zahodyIz({ za_7_dnej: { izvne: '12', pryamoj: 4 } }).ned, { izvne: 12, pryamye: 4 });
  assert.deepStrictEqual(G.zahodyIz({ segodnya: { pryamyh: 2 } }).seg, { izvne: null, pryamye: 2 });
  assert.deepStrictEqual(G.zahodyIz('x').ned, { izvne: null, pryamye: null });
  assert.deepStrictEqual(G.zahodyIz(null).seg, { izvne: null, pryamye: null });
});

// Списки из schetchik.razlozhit_zahody. Устаревший топ-30 включает внутренние переходы в pryamoj.
const actual = {
  otkuda: [{istochnik: 'pryamoj', n: 716}, {istochnik: 'poisk_yandex', n: 8}],
  zahody: {
    za_7_dnej: {
      izvne: 20, vnutri: 700, pryamye: 16,
      poisk: [{istochnik: 'poisk_yandex', n: 8}, {istochnik: 'poisk_google', n: 4}],
      ploshchadki: [{istochnik: 'tg', n: 3}, {istochnik: 'yandex', n: 2}],
      prochie: [{istochnik: 'example.com', n: 1}, {istochnik: 'example.org', n: 2}]
    },
    segodnya: {
      izvne: 3, vnutri: 77, pryamye: 1,
      poisk: [{istochnik: 'poisk_google', n: 1}, {istochnik: 'poisk_yandex', n: 2}],
      ploshchadki: [], prochie: []
    }
  }
};

test('записи за 7 дней, доли только от внешних переходов, отдельные показатели за сегодня', () => {
  const p = plitka(actual, 'otkuda');
  assert.strictEqual(p.cifra, '20');
  assert.match(p.smysl, /Сегодня — 3 извне, прямых — 1/);
  assert.deepStrictEqual(p.stroki.map(r => [r.tekst, r.n, r.proc]), [
    ['Поиск Яндекса', 8, 40], ['Поиск Google', 4, 20], ['Telegram', 3, 15],
    ['Другие сайты и метки', 3, 15], ['Ссылки с меткой Яндекса', 2, 10], ['Прямые заходы', 16, null]
  ]);
  assert.match(p.stroki[0].tip, /сегодня 2/);
  assert.match(p.stroki[1].tip, /сегодня 1/);
  assert.strictEqual(p.stroki[2].tip, undefined);
  assert.doesNotMatch(JSON.stringify(p), /example|716|700|Вебмастер|кликов/);
  assert.strictEqual(plitka({...actual, otkuda:{pryamoj:500}}, 'otkuda').cifra, '20');
  assert.strictEqual(plitka({otkuda:actual.otkuda}, 'otkuda').cifra, '—');
});

test('сбой счётчика скрывает нулевые заглушки просмотров и переходов, внутренний поиск независим', () => {
  const empty = {izvne:0, vnutri:0, pryamye:0, poisk:[], ploshchadki:[], prochie:[]};
  const sv = {lyudi:{segodnya:0, nedelya:0}, chitayut:[], otkuda:[], poisk:{vsego:3},
    zahody:{segodnya:empty, za_7_dnej:empty, available:false}};
  for (const id of ['lyudi', 'otkuda', 'chitayut']) {
    const tile = plitka(sv, id);
    assert.strictEqual(tile.cifra, '—');
    assert.strictEqual(tile.smysl, S[id].net);
    assert.strictEqual(plitka({...sv,zahody:{...sv.zahody,available:true}}, id).cifra,'0');
  }
  assert.strictEqual(plitka(sv, 'poisk_sajta').cifra,'3');
  assert.strictEqual(G.zahodyIz(sv.zahody).ned.izvne, null);
});

test('нет полного распределения — показываем только известные числа', () => {
  for (const n of [undefined, null, false, [], -3, 1.2, '  ']) {
    const p = plitka({zahody:{za_7_dnej:{izvne:n, pryamye:7}}}, 'otkuda');
    assert.strictEqual(p.cifra,'—');
    assert.strictEqual(p.stroki[0].n,7);
    assert.strictEqual(p.stroki[0].proc,null);
  }
  const partial = {zahody: {za_7_dnej: {...actual.zahody.za_7_dnej, izvne: 25}}};
  const week = plitka(partial, 'otkuda');
  assert.strictEqual(week.cifra, '25');
  assert.ok(week.stroki.every(r=>r.proc === null));
  assert.doesNotMatch(plitka({lyudi:{segodnya:1}}, 'lyudi').smysl, /около 0|0 просмотров/);
});
