// Сравнение только в памяти. Префиксы 00 и нулевой БИК — учебные значения.
const test = require('node:test');
const assert = require('node:assert/strict');
const { sravnit } = require('../js/smena.js');

const fields = ['ИНН 0012345673', 'БИК 000000000', 'р/с 40702810000000000008'];
const labels = ['ИНН получателя', 'БИК банка', 'Расчётный счёт'];
const input = mask => fields.filter((_, i) => mask & (1 << i)).join('\n');
const full = input(7);

test('для пустой стороны подсказка сразу называет все три реквизита', () => {
  assert.match(sravnit('', full).tekst, /«Было».*ИНН, БИК и расчётный счёт/);
  assert.match(sravnit(full, 'текст').tekst, /«Стало».*ИНН, БИК и расчётный счёт/);
});

test('один БИК в «Было» не подтверждает получателя и счёт', () => {
  const r = sravnit(input(2), full);
  assert.equal(r.uroven, 'warn');
  assert.match(r.zagolovok, /неполн|не хватает/i);
  assert.match(r.tekst, /«Было».*ИНН и расчётный счёт/);
  assert.doesNotMatch(r.tekst, /платите по прежним/i);
  assert.deepEqual(r.stroki.slice(0, 3).map(x => x.uroven), ['warn', 'ok', 'warn']);
});

test('все 64 пары наборов полей — совпадение допустимо только при полном сравнении', () => {
  const errors = [];
  for (let old = 0; old <= 7; old++) for (let cur = 0; cur <= 7; cur++) {
    const r = sravnit(input(old), input(cur));
    const expected = (!old || !cur) ? 'none' : (old === 7 && cur === 7) ? 'ok' : 'warn';
    if (r.uroven !== expected) errors.push([old, cur, r.uroven, expected]);
    if (expected === 'none') assert.equal(r.stroki.length, 0);
    if (expected === 'ok') assert.match(r.zagolovok, /совпадают/);
  }
  assert.deepEqual(errors, []);
});

test('при пропусках названы нужные поля, видны три строки, нет неподтверждённых совпадений или смены банка', () => {
  for (let old = 1; old <= 7; old++) for (let cur = 1; cur <= 7; cur++) {
    const r = sravnit(input(old), input(cur));
    if (old === 7 && cur === 7) continue;
    assert.doesNotMatch(r.zagolovok, /совпада|сменил|изменил/i);
    assert.equal(r.tekst.includes('«Было»'), old !== 7);
    assert.equal(r.tekst.includes('«Стало»'), cur !== 7);
    for (const [i, label] of labels.entries()) {
      const x = r.stroki.find(x => x.pole === label);
      assert.ok(x, label);
      const mask = 1 << i;
      assert.equal(x.bylo === '—', !(old & mask));
      assert.equal(x.stalo === '—', !(cur & mask));
      if (old & cur & mask) assert.equal(x.uroven, 'ok');
      else {
        assert.equal(x.uroven, 'warn');
        assert.doesNotMatch(x.tekst, /тот же|совпада/i);
      }
    }
  }
});

test('расхождение в известном поле остаётся видимым при неполном сравнении', () => {
  const r = sravnit(input(6), full.replace('40702810000000000008', '40702810000000000011'));
  assert.equal(r.uroven, 'warn');
  assert.match(r.tekst, /«Было».*ИНН/);
  assert.match(r.tekst, /по номеру из договора/);
  assert.ok(r.stroki.some(x => x.pole === 'Расчётный счёт' && /новый/.test(x.tekst)));
});

test('неполные прежние данные не скрывают ошибки в новых реквизитах и смену получателя', () => {
  const cases = [
    [input(1), full.replace('0012345673', '0023456784')],
    [input(2), full.replace('0012345673', '0012345679')],
    [input(2), full.replace('40702810000000000008', '40702810000000000009')],
    [input(1), full.replace('40702810000000000008', '40817810000000000003')]
  ];
  for (const [a, b] of cases) {
    const r = sravnit(a, b);
    assert.equal(r.uroven, 'bad');
    assert.match(r.zagolovok, /Не платите/);
    assert.ok(r.stroki.some(x => x.uroven === 'bad'));
  }
});
