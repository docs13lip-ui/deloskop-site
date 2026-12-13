// Форма «Полезно?». Исполняем скрипт с управляемыми сетью и таймерами, реальных запросов нет.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync(require.resolve('../js/otzyv.js'), 'utf8');
const wait = () => new Promise(resolve => setImmediate(resolve));

function page(noStorage = false) {
  const calls = [], goals = [], markers = new Map(), timers = new Map();
  class Node extends EventTarget {
    constructor() { super(); this.value = this.innerHTML = ''; }
    click() { this.dispatchEvent(new Event('click')); }
    getAttribute(key) { return this[key]; }
    setAttribute(key, value) { this[key] = value; }
    querySelector(s) { return fields[s] || null; }
    querySelectorAll(s) { return s === '[data-o]' ? [yes, no] : []; }
    appendChild() {}
    focus() { document.activeElement = this; }
  }
  const yes = new Node(), no = new Node();
  yes['data-o'] = 'polezno'; no['data-o'] = 'neponyal';
  const fields = Object.fromEntries(['.otz__in', '.otz__q', 'textarea', '#otz-state', '[data-go]', '[data-net]']
    .map(k => [k, new Node()]));
  const document = { readyState: 'complete', createElement: () => new Node(), querySelector: () => null,
    head: new Node(), body: new Node() };
  const window = {
    crypto: require('node:crypto').webcrypto,
    dlkGoal(name, data) { goals.push({name, data}); },
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, opts) {
      return new Promise((resolve, reject) => {
        calls.push({url, opts, body: JSON.parse(opts.body), reject, reply(status, redirected = false) {
          resolve({status, ok: status >= 200 && status < 300, redirected});
        }});
      });
    }
  };
  const localStorage = {
    setItem(k, v) { if (noStorage) throw Error(); markers.set(k, v); },
    getItem(k) { if (noStorage) throw Error(); return markers.get(k); }
  };
  const location = {hostname: 'deloskop.ru', pathname: '/report.html', search: '?inn=500100732259'};
  vm.runInNewContext(script, {window, location, document, localStorage, AbortController});
  return {yes, no, go: fields['[data-go]'], skip: fields['[data-net]'], field: fields.textarea,
    status: fields['#otz-state'], box: fields['.otz__in'], calls, goals, timers, markers};
}

test('двойной клик, отправка и пропуск до подтверждения не запускают второй запрос', async () => {
  const p = page();
  p.no.click(); p.yes.click();
  p.field.value = 'Не вижу дату';
  p.go.click(); p.skip.click();
  assert.equal(p.calls.length, 1);
  assert.equal(p.calls[0].body.ocenka, 'neponyal');
  assert.equal(p.calls[0].body.tekst, undefined);
  assert.equal(p.go.disabled, true);
  assert.equal(p.field.readOnly, false);
  assert.equal(p.goals.length + p.markers.size, 0);
  assert.doesNotMatch(p.box.innerHTML, /Спасибо/);
  p.calls[0].reply(204); await wait();
  assert.equal(p.go.disabled, false);
  assert.equal(p.field.value, 'Не вижу дату');
  assert.equal(p.goals.length, 1);
  assert.equal(p.goals[0].name, 'otzyv');
  assert.deepEqual([...p.markers.keys()], ['dlk_otzyv:/report.html']);
  assert.match(p.markers.get('dlk_otzyv:/report.html'), /^\d+$/);
  assert.equal(p.calls.length, 1);
  assert.equal(p.timers.size, 0);
});

test('принимается только 204 без перенаправления, повтор сохраняет id оценки', async () => {
  const p = page();
  p.yes.click();
  for (const [status, redirected] of [[200], [202], [204, true], [404], [429], [503]]) {
    p.calls.at(-1).reply(status, redirected); await wait();
    assert.equal(p.markers.size + p.goals.length, 0);
    assert.equal(p.skip.hidden, true);
    assert.equal(p.go.disabled, false);
    assert.doesNotMatch(p.box.innerHTML, /Спасибо/);
    assert.match(p.go.textContent, /Повторить/);
    p.go.click();
    assert.deepEqual(p.calls.at(-1).body, p.calls[0].body);
  }
  p.calls.at(-1).reply(204); await wait();
  assert.equal(p.markers.size, 1);
  assert.equal(p.goals.length, 1);
  assert.match(p.box.innerHTML, /Спасибо! Оценка принята/);
});

test('текст остаётся в поле при сбое, комментарий не дублирует оценку и не попадает в хранилище', async () => {
  const p = page();
  p.no.click(); p.calls[0].reply(204); await wait();
  const draft = 'Ошибка у банка, test@example.com ИНН 500100732259';
  p.field.value = draft;
  p.go.click(); p.go.click(); p.skip.click();
  assert.equal(p.field.readOnly, true);
  assert.equal(p.calls.length, 2);
  const c = p.calls[1];
  assert.equal(c.url, 'https://api.deloskop.ru/api/otzyv');
  assert.equal(c.opts.method, 'POST');
  assert.equal(c.opts.referrerPolicy, 'no-referrer');
  assert.equal(c.opts.credentials, 'omit');
  assert.equal(c.opts.redirect, 'error');
  assert.equal(c.body.id, p.calls[0].body.id);
  assert.match(c.body.tekst, /\[почта\].*\[номер\]/);
  assert.doesNotMatch(c.opts.body, /500100732259|example/);
  c.reject(new Error('offline')); await wait();
  assert.match(p.status.textContent, /комментария не подтверждена/);
  assert.equal(p.field.value, draft);
  assert.equal(p.field.readOnly, false);
  assert.doesNotMatch(p.box.innerHTML, /Спасибо/);
  p.go.click();
  assert.deepEqual(p.calls[2].body, c.body);
  p.calls[2].reply(204); await wait();
  p.go.click();
  assert.match(p.box.innerHTML, /комментарий приняты/);
  assert.equal(p.calls.length, 3);
  assert.equal(p.goals.length, 1);
  assert.doesNotMatch(JSON.stringify([[...p.markers], p.goals]), /Ошибка|example|500100732259/);
});

test('тайм-аут, ручной повтор с текстом и запоздалый ответ первого запроса', async () => {
  const p = page();
  p.yes.click();
  p.field.value = 'Нужны даты';
  const [[fn, ms]] = [...p.timers];
  assert.equal(ms, 10000);
  fn(); await wait();
  assert.equal(p.calls[0].opts.signal.aborted, true);
  assert.equal(p.calls.length, 1);
  assert.equal(p.timers.size, 0);
  assert.equal(p.field.value, 'Нужны даты');
  p.go.click();
  assert.equal(p.calls[1].body.id, p.calls[0].body.id);
  assert.equal(p.calls[1].body.tekst, 'Нужны даты');
  p.calls[0].reply(204); await wait();
  assert.equal(p.goals.length + p.markers.size, 0);
  assert.equal(p.go.disabled, true);
  p.calls[1].reply(204); await wait();
  assert.match(p.box.innerHTML, /комментарий приняты/);
  assert.equal(p.goals.length, 1);
  assert.equal(p.markers.size, 1);
});

test('при недоступном хранилище можно принять оценку без комментария', async () => {
  const p = page(true);
  p.yes.click(); p.calls[0].reply(204); await wait();
  p.go.click();
  assert.match(p.status.textContent, /Введите комментарий/);
  p.skip.click();
  assert.equal(p.calls.length, 1);
  assert.equal(p.markers.size, 0);
  assert.equal(p.goals.length, 1);
  assert.match(p.box.innerHTML, /Оценка принята/);
});
