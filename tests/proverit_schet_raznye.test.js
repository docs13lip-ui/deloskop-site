// Только учебные реквизиты. Запускаем разбор и check, заменяя run до запросов и записи.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../proverit-schet/index.html'), 'utf8');
function part(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i);
  return html.slice(i, j);
}
const code = part('function innOk(s)', 'function localChecks(') +
  part('function sbrosScheta()', 'function run(') + part('function check(text)', '/* ---------- PDF');
function form() {
  const f = {versiya:0, msg:{}, vernut:{}, go:{}, out:{}, calls:[]};
  f.run = r => f.calls.push(r.acc);
  vm.runInNewContext(code, f, {timeout:1000});
  return f;
}
const a = '40702' + '0'.repeat(14) + '9', b = '40702' + '0'.repeat(12) + '119';
const header = 'Поставщик ИНН 0000000018, БИК 040000000, р/с ';
const split = x => x.replace(/(\d{5})(\d{3})(\d)(\d{4})(\d{7})/, '$1 $2 $3 $4 $5');
test('Два счёта — до уточнения ни один номер не уходит из формы', () => {
  const f = form();
  assert.ok(f.accOk('040000000', a) && f.accOk('040000000', b));
  for (const pair of [a+'\nр/с '+b, b+' '+a, a+'\nр/с '+split(b), split(a)+'\n'+b,
      split(a)+'\n'+split(b), a+'\nСч. № '+b.replace(/(\d{5})(\d{3})/, '$1 $2 '), a+'\nр/с '+b.slice(0,-1)+'8',
      a+'\nр/с '+b.slice(0,8)+'\n'+b.slice(8)]) {
    const input = header + pair + ' 12 000 ₽';
    f.out.hidden = false;
    f.out.textContent = 'Предыдущий результат';
    assert.equal(f.parse(input).acc, null);
    assert.ok(!f.check(input));
    assert.deepEqual(f.calls, []);
    assert.equal(f.out.hidden, true);
    assert.equal(f.out.textContent, '');
    assert.match(f.msg.textContent, /разные расчётные счета/i);
  }
  assert.ok(f.check(header + b));
  assert.deepEqual(f.calls, [b]);
  assert.equal(f.msg.textContent, '');
});
test('Повтор одного номера, корсчёт и соседние числа не мешают сверке', () => {
  const f = form();
  for (const text of [a, a+' '+a, a+'\nУИН: '+b, a+'\nУИН '+split(b), a+'\nр/с '+split(a), a+' к/с 301'+'0'.repeat(17),
      split(a).replaceAll(' ','\u202f'), a+'\nИНН 0000000018 0000000025']) {
    assert.ok(f.check(header + text));
    assert.deepEqual(f.calls.splice(0), [a]);
  }
});

test('Не дописывать к неполному номеру первую цифру суммы', () => {
  const f = form();
  for (const suffix of [' 1 000 руб.', ' 8 руб.']) {
    assert.equal(f.parse(header + a.slice(0,19) + suffix).acc, null);
  }
  const groups = b.match(/.{5}/g).join(' ');
  assert.equal(f.parse('Сумма 12000 ' + groups).acc, null);
  assert.equal(f.parse(header + a + '\nСумма 12000 ' + groups).acc, null);
});
