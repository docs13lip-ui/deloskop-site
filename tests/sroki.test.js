// Цифры с датой жизни (sroki.json): ни одна ставка, порог или срок на сайте не устареет молча.
// Сроки правовых сверок выводим как напоминания. Для остальных записей ошибка
// (1) со следующего дня после proverit_do; (2) если фразы из gde больше нет в файле
// (текст поменяли — поправьте sroki.json); (3) если дата ставки ЦБ разошлась с tarify.json.
// Запуск: node --test tests/sroki.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const KOREN = path.join(__dirname, '..');
const S = JSON.parse(fs.readFileSync(path.join(KOREN, 'sroki.json'), 'utf8'));
const T = JSON.parse(fs.readFileSync(path.join(KOREN, 'tarify/tarify.json'), 'utf8'));
const norm = (t) => t.replace(/&nbsp;|&#160;| | /g, ' ');
const segodnyaMsk = (d = new Date()) => new Date(d.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);

test('sroki.json: у каждой цифры есть всё нужное', () => {
  const ids = new Set();
  assert.ok(S.sroki.length >= 10);
  for (const s of S.sroki) {
    assert.ok(/^[a-z0-9_]+$/.test(s.id), 'id: ' + s.id);
    assert.ok(!ids.has(s.id), 'повтор id ' + s.id); ids.add(s.id);
    for (const k of ['cifra', 'pochemu_menyaetsya', 'sverka', 'otvetstvennyj']) assert.ok(s[k], s.id + ': нет ' + k);
    assert.match(s.istochnik, /^https:\/\//, s.id + ': источник — ссылка');
    assert.ok(!/(kontur|zachestnyibiznes|rusprofile|checko|list-org)\./.test(s.istochnik), s.id + ': источник — первоисточник, не сервис');
    assert.match(s.proverit_do, /^\d{4}-\d{2}-\d{2}$/, s.id);
    assert.ok(Array.isArray(s.gde), s.id);
  }
});

test('sroki.json: фразы на месте — цифра действительно стоит на сайте', () => {
  for (const s of S.sroki) for (const g of s.gde) {
    const f = path.join(KOREN, g.fajl);
    assert.ok(fs.existsSync(f), `${s.id}: нет файла ${g.fajl}`);
    assert.ok(norm(fs.readFileSync(f, 'utf8')).includes(norm(g.ishchem)),
      `${s.id}: в ${g.fajl} больше нет «${g.ishchem}». Текст поменяли — обновите sroki.json (фразу и сверку).`);
  }
});

// 13.12.2026. Только сроки двух юридических направлений не блокируют выпуск.
// Неизвестные роли сохраняют строгую проверку. Даты и результаты сверок не меняем.
const pravovyeRoli = new Set(['Налоговый юрист', 'Юрист 115-ФЗ']);
function poSrokam(zapisi, den) {
  const napominaniya = [], oshibki = [];
  for (const s of zapisi) {
    if (den <= s.proverit_do) continue;
    const spisok = pravovyeRoli.has(s.otvetstvennyj) ? napominaniya : oshibki;
    spisok.push(s);
  }
  return { napominaniya, oshibki };
}

test('sroki.json: правовые сроки для информации, остальные обязательны', (t) => {
  const { napominaniya, oshibki } = poSrokam(S.sroki, segodnyaMsk());
  for (const s of napominaniya) {
    t.diagnostic(`Срок правовой сверки истёк — ${s.id}, ${s.proverit_do}. Выпуск разрешён.`);
  }
  const stroki = oshibki.map((s) => `${s.id} (${s.cifra}) — перепроверить до ${s.proverit_do}, отвечает ${s.otvetstvennyj}, источник ${s.istochnik}`);
  assert.deepEqual(stroki, [], 'Пора сверить цифры:\n' + stroki.join('\n'));
});

test('sroki.json: дата ставки ЦБ — та же, что в tarify.json', () => {
  const s = S.sroki.find((x) => x.id === 'stavka_cb');
  assert.equal(s.proverit_do, T.raschet.klyuchevaya_stavka_sleduyushchee_reshenie);
});

test('sroki.json: с полуночи МСК только сроки юридических сверок становятся напоминаниями', () => {
  const zapisi = ['Налоговый юрист', 'Юрист 115-ФЗ', 'Выкладка', 'Данные и Индекс', 'Маркетинг', 'Новая роль']
    .map((otvetstvennyj) => ({ otvetstvennyj, proverit_do: '2026-12-15' }));
  assert.deepEqual(poSrokam(zapisi, segodnyaMsk(new Date('2026-12-15T20:59:59Z'))),
    { napominaniya: [], oshibki: [] });
  assert.deepEqual(poSrokam(zapisi, segodnyaMsk(new Date('2026-12-15T21:00:00Z'))),
    { napominaniya: zapisi.slice(0, 2), oshibki: zapisi.slice(2) });
});

// usn_limit_2027_deflyator (10.10.2026, [Ночные запуски]): цифры из проектов (приказ не принят) — в «ne_publikuem».
// Краснеет, если такая цифра появилась на странице, в скрипте или данных сайта раньше, чем её разрешили [Право].
test('sroki.json: цифры «не публикуем» не стоят на сайте', () => {
  const zapret = S.sroki.flatMap((s) => (s.ne_publikuem || []).map((f) => [s.id, f]));
  // 02.11.2026: 518,85 / 230,6 / 288,25 сняты из ne_publikuem (приказ № 732 опубликован) — список может быть пуст.
  const propusk = new Set(['.git', 'node_modules', 'tests', 'deploy', '.github']);
  const fajly = [];
  const obojti = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (propusk.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) obojti(p);
      else if (/\.(html|js|json|xml|txt)$/.test(e.name) && !['sroki.json', 'obnovleniya.json'].includes(e.name)) fajly.push(p);
    }
  };
  obojti(KOREN);
  assert.ok(fajly.length > 100, 'обход сайта');
  const najdeno = [];
  for (const f of fajly) {
    const t = norm(fs.readFileSync(f, 'utf8'));
    for (const [id, fr] of zapret) if (t.includes(fr)) najdeno.push(`${path.relative(KOREN, f)}: «${fr}» (${id})`);
  }
  assert.deepEqual(najdeno, [], 'Цифра из проекта попала на сайт — до опубликования акта не ставим:\n' + najdeno.join('\n'));
});

// usn-limit-2027-v1 (02.11.2026, [Ночные запуски]; строка — [Право · Налоговый юрист] 02.11):
// числа дефлятора 2027 — только все вместе, с номером и датой приказа (правило [Право] 01.11).
// Краснеет, если где-то на сайте стоит хоть одно из трёх чисел без остальных или без «№ 732» и «21.10.2026».
test('дефлятор 2027: 518,85 / 230,6 / 272,5 / 288,25 — только вместе и с реквизитами приказа', () => {
  const chisla = ['518,85 млн ₽', '230,6 млн ₽', '272,5 млн ₽', '288,25 млн ₽'];
  const rekv = ['1,090', '1,153', '№ 732', '21.10.2026'];
  const propusk = new Set(['.git', 'node_modules', 'tests', 'deploy', '.github']);
  const plohie = [];
  let vstrecheno = 0;
  const obojti = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (propusk.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { obojti(p); continue; }
      // obnovleniya-verh.json — механический срез верхних 12 записей obnovleniya.json (tests/sobrat_lentu.py): запись
      // со строкой дефлятора может уйти из среза раньше соседней с реквизитами — сторож краснел от новой записи ленты (07.11)
      if (!/\.(html|js|json|xml|txt)$/.test(e.name) || ['sroki.json', 'obnovleniya.json', 'obnovleniya-verh.json'].includes(e.name)) continue;
      const t = norm(fs.readFileSync(p, 'utf8'));
      if (!/518,85|230,6 млн|272,5 млн|288,25 млн/.test(t)) continue;
      vstrecheno++;
      const net = [...chisla, ...rekv].filter((f) => !t.includes(f));
      if (net.length) plohie.push(`${path.relative(KOREN, p)}: нет ${net.map((f) => '«' + f + '»').join(', ')}`);
    }
  };
  obojti(KOREN);
  assert.deepEqual(plohie, [], 'Числа дефлятора 2027 — только одной строкой с реквизитами приказа:\n' + plohie.join('\n'));
  assert.ok(vstrecheno >= 1, 'строка о лимите УСН 2027 пропала со страницы');
});
