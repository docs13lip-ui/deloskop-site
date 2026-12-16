/* node --test tests/spisok_smena.test.js — без сети и реальных данных */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../js/spisok.js'), 'utf8');
const A = '0012345673', B = '0012345680';
const settle = () => new Promise(resolve => setImmediate(resolve));
function pending() {
  let yes, no;
  const promise = new Promise((resolve, reject) => { yes = resolve; no = reject; });
  return { promise, yes, no };
}
function view(withLimit = false) {
  const elements = {}, requests = [], timers = new Map();
  function el(id) {
    return elements[id] ||= {
      value: '', innerHTML: '', textContent: '', hidden: false,
      addEventListener(name, fn) { this[name] = fn; },
      scrollIntoView() {}
    };
  }
  const input = el('sp-tekst'), go = el('sp-knopka'), msg = el('sp-msg'), out = el('sp-out'), file = el('sp-file');
  go.textContent = 'Проверить список'; go.disabled = out.hidden = true;
  const sandbox = {
    module: { exports: {} }, document: { getElementById: el }, window: {}, TextDecoder,
    setTimeout(fn) { timers.set(fn, fn); return fn; }, clearTimeout(fn) { timers.delete(fn); },
    fetch(url, opts) {
      const job = pending(), body = JSON.parse(opts.body);
      requests.push({ ...job, body, ok() {
        job.yes({ status: 200, json: async () => ({ stroki: body.inn.map(inn => ({ inn, status: 'ACTIVE' })) }) });
      } });
      return job.promise;
    }
  };
  if (withLimit) {
    // В js/limit.js уведомление для <p> рендерится рядом с ним, не внутри.
    sandbox.window.dlkLimit = {
      pokazat(node) { node.nextElementSibling = { limit: true }; },
      ubrat(node) { node.nextElementSibling = null; }
    };
  }
  vm.runInNewContext(source, sandbox);
  sandbox.module.exports.mount({api: 'https://example.invalid'});
  function tick() { for (const fn of timers.values()) fn(); timers.clear(); }
  function type(value, wait = true) { input.value = value; input.input(); if (wait) tick(); }
  function upload(drop = false) {
    const job = pending(), files = [{ arrayBuffer: () => job.promise }];
    if (drop) el('sp-drop').drop({ preventDefault() {}, dataTransfer: { files } });
    else { file.files = files; file.change(); }
    return { fail: job.no, done: inn => job.yes(new TextEncoder().encode('ИНН;Наименование\n' + inn + ';Макет').buffer) };
  }
  function check() { go.click(); return requests.at(-1); }
  return { input, go, msg, out, requests, type, upload, tick, check };
}

test('Очистка сразу убирает результат и блокирует повторную отправку', async () => {
  const v = view();
  v.type(A); v.check().ok(); await settle();
  assert.match(v.out.innerHTML, /sp-csv/);
  v.type('  ', false);
  assert.equal(v.go.disabled, true);
  assert.equal(v.out.hidden, true);
  assert.equal(v.out.innerHTML, '');
  assert.equal(v.msg.textContent, '');
  v.tick(); v.check();
  assert.equal(v.requests.length, 1);
});

test('До завершения разбора нового текста нельзя отправить прежний ИНН', () => {
  const v = view();
  v.type(A); v.type(B, false); v.check();
  assert.equal(v.requests.length, 0);
  v.tick(); assert.deepEqual(v.check().body, { inn: [B] });
});

test('Поздний ответ по A после редактирования не подменяет итог по B', async () => {
  const v = view();
  v.type(A); const old = v.check();
  v.type(B); const current = v.check();
  current.ok(); await settle(); old.ok(); await settle();
  assert.ok(v.out.innerHTML.includes(B));
  assert.ok(!v.out.innerHTML.includes(A));
});

test('Старая ошибка после очистки не включает кнопку и не перезаписывает подсказку', async () => {
  const v = view();
  v.type(A); const old = v.check(); v.type('');
  old.no(new Error()); await settle();
  assert.equal(v.go.disabled, true);
  assert.equal(v.msg.textContent, '');
  assert.equal(v.go.textContent, 'Проверить список');
});

test('Последний файл важнее предыдущей загрузки и таймера ввода', async () => {
  const v = view();
  v.type(A, false); const old = v.upload(), next = v.upload(true);
  next.done(B); await settle(); old.done(A); await settle(); v.tick();
  assert.equal(v.input.value, '');
  assert.deepEqual(v.check().body, { inn: [B] });
});

test('Текст заменяет медленный файл. Ошибка нового файла скрывает итог', async () => {
  const v = view();
  const old = v.upload(true); v.type(B); old.done(A); await settle();
  const job = v.check(); assert.deepEqual(job.body, { inn: [B] });
  job.ok(); await settle(); assert.equal(v.out.hidden, false);
  const bad = v.upload();
  assert.equal(v.go.disabled, true); assert.equal(v.out.hidden, true);
  bad.fail(new Error()); await settle();
  assert.match(v.msg.textContent, /Не получилось/);
  v.check(); assert.equal(v.requests.length, 1);
});

test('После ошибки активного запроса можно повторить проверку актуального списка', async () => {
  const v = view();
  v.type(B); v.check().no(new Error()); await settle();
  assert.equal(v.go.disabled, false);
  assert.match(v.msg.textContent, /Нет связи/);
  v.check().ok(); await settle();
  assert.ok(v.out.innerHTML.includes(B));
  assert.doesNotMatch(v.msg.textContent, /Нет связи/);
});

test('Отклонённый CSV оставляет введённый текст, но не разрешает отправить прежний список', async () => {
  const v = view();
  v.type(A);
  const old = v.check();
  v.upload().done('нет ИНН'); await settle();
  old.ok(); await settle();
  assert.match(v.msg.textContent, /Не нашли ИНН/);
  assert.equal(v.input.value, A);
  assert.equal(v.out.hidden, true);
  assert.equal(v.go.disabled, true);
  v.tick(); v.check();
  const next = v.upload(true);
  v.check();
  assert.equal(v.requests.length, 1);
  next.done(B); await settle();
  assert.equal(v.input.value, '');
  assert.deepEqual(v.check().body, { inn: [B] });
});

test('После 429 очистка или новый ввод сразу убирают блок лимита', async () => {
  for (const text of ['', B]) {
    const v = view(true);
    v.type(A);
    v.check().yes({status: 429, json: async () => ({})}); await settle();
    assert.ok(v.msg.nextElementSibling?.limit);
    v.type(text, false);
    assert.equal(v.msg.nextElementSibling, null);
    assert.equal(v.go.disabled, true);
  }
});

test('При успешном повторе после 429 итог не соседствует с сообщением о лимите', async () => {
  const v = view(true);
  v.type(A);
  v.check().yes({status: 429, json: async () => ({})}); await settle();
  assert.ok(v.msg.nextElementSibling?.limit);
  v.check().ok(); await settle();
  assert.ok(v.out.innerHTML.includes(A));
  assert.equal(v.msg.nextElementSibling, null);
});
