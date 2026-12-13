const test = require('node:test');
const assert = require('node:assert/strict');
const {signals} = require('../nalichnye/shchit-texts.js');

test('5-МР. Варианты пояснений не обещают запрос и сохраняют суммы выписки', () => {
  for (const id of ['deposit_any', 'deposit_big']) {
    const signal = signals[id];
    for (const message of signal.text) {
      assert.match(message, /\{amount\}/);
      assert.match(message, /банк может/i);
      if (id === 'deposit_any') assert.match(message, /при любой сумме/i);
      else {
        assert.match(message, /\{avg\}/);
        assert.match(message, /Делоскоп/);
      }
    }
    assert.doesNotMatch([...signal.text, ...signal.todo].join(' '),
      /с 26 октября|с 26\.10\.2026|банк (?:попросит|потребует|обязан|запросит)|порога .*больше нет/i);
  }
  assert.ok(signals.deposit_any.text.some(message => message.includes('{count}')));
});

test('5-МР. Учтены обычные наличные расчёты и документы у банка с оговорками по п. 2', () => {
  const tips = signals.deposit_any.todo;
  assert.ok(tips.some(text => /наличные от покупателей/.test(text) &&
    /масштаб/.test(text) && /не растут резко/.test(text)));
  assert.ok(tips.some(text => /у банка уже есть документы/.test(text) &&
    /происхождении денег/.test(text) && /сопоставимую сумму/.test(text) &&
    /число или объём/.test(text) && /выросли/.test(text)));
});
