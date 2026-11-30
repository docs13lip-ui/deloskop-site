'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../js/admin-autonomy.js');
const flush = async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); };
function node() {
  const listeners = new Map();
  return { hidden: true, disabled: false, textContent: '', innerHTML: '',
    addEventListener(k, f) { if (!listeners.has(k)) listeners.set(k, new Set()); listeners.get(k).add(f); },
    removeEventListener(k, f) { if (listeners.has(k)) listeners.get(k).delete(f); },
    fire(k, event) { for (const f of [...(listeners.get(k) || [])]) f(event); },
    listenerCount() { return [...listeners.values()].reduce((n, s) => n + s.size, 0); } };
}
function env() {
  const el = Object.fromEntries(['auSek', 'auRun', 'auState', 'auCompleted', 'auFailed', 'auPending', 'auLast', 'auRelease', 'auJobs', 'auNote'].map(k => [k, node()]));
  const doc = Object.assign(node(), { hidden: false, focused: true, getElementById: k => el[k], hasFocus() { return this.focused; } });
  const win = Object.assign(node(), { AbortController });
  let time = 1000, id = 0;
  const timers = new Map();
  const opt = { document: doc, window: win, now: () => time,
    setTimeout: (f, delay) => { timers.set(++id, { f, at: time + delay }); return id; }, clearTimeout: id => timers.delete(id) };
  return { el, doc, win, timers, opt, async tick(ms) { time += ms; for (const [k, t] of [...timers]) if (t.at <= time) { timers.delete(k); t.f(); } await flush(); } };
}
function snapshot(extra = {}) {
  return { ready: true, database_ready: true, release: 'autonomy-test-v1', autonomy: { enabled: true, state: 'running', metrics_known: true,
    completed_jobs: 0, failed_jobs: 0, pending_jobs: 1, last_completed_at: null }, jobs: [], ...extra };
}

test('admin.html: строго admin, общий cookie helper, отдельная card и scope метаданных', () => {
  const h = fs.readFileSync(path.join(__dirname, '../admin.html'), 'utf8');
  assert.match(h, /<section class="card" id="auSek" hidden>/);
  assert.match(h, /if\(isAdmin&&window\.DlkAutonomy\)blok\(function\(\)\{return DlkAutonomy\.start\(call,A\)\}/);
  assert.match(h, /<script src="\/js\/admin-autonomy\.js"><\/script>/);
  assert.match(h, /метаданные загрузок 12 источников/);
  assert.match(h, /не проверка полноты или свежести сведений обо всех компаниях/);
  const code = fs.readFileSync(path.join(__dirname, '../js/admin-autonomy.js'), 'utf8');
  assert.doesNotMatch(code, /\bfetch\(|localStorage|TOKEN|api\.deloskop/);
});

test('unknown/null не становятся нулём; известный ноль сохраняется', async () => {
  assert.equal(A.metric(0, false), '—'); assert.equal(A.metric(null, true), '—');
  assert.equal(A.metric('0', true), '—'); assert.equal(A.metric(0, true), '0');
  const e = env();
  const c = A.start(async () => snapshot({ autonomy: { enabled: true, state: 'running', metrics_known: false, completed_jobs: 0, failed_jobs: null, pending_jobs: 0 } }), () => true, e.opt);
  await flush();
  for (const k of ['auCompleted', 'auFailed', 'auPending']) assert.equal(e.el[k].textContent, '—');
  assert.match(e.el.auLast.textContent, /неизвестна/);
  c.stop();
});

test('tester: модуль не монтируется, запросов и таймеров нет', () => {
  const e = env(); let calls = 0;
  assert.equal(A.start(() => { calls++; }, () => false, e.opt), null);
  assert.equal(calls, 0); assert.equal(e.el.auSek.hidden, true); assert.equal(e.timers.size, 0);
});

test('404/503 остаются локальным понятным состоянием и допускают следующий poll', async () => {
  for (const status of [404, 503]) {
    const e = env(); let calls = 0;
    const c = A.start(async () => { calls++; throw { status }; }, () => true, e.opt);
    await flush();
    assert.match(e.el.auState.textContent, /Контур (недоступен|запускается)/);
    assert.equal(e.el.auCompleted.textContent, '—'); assert.equal(e.el.auRun.disabled, true);
    await e.tick(29999); assert.equal(calls, 1);
    await e.tick(1); assert.equal(calls, 2);
    c.stop();
  }
});

test('401/403 останавливают poll и скрывают управление', async () => {
  for (const status of [401, 403]) {
    const e = env(); let calls = 0;
    const c = A.start(async () => { calls++; throw { status }; }, () => true, e.opt);
    await flush();
    assert.equal(e.el.auRun.hidden, true);
    assert.match(e.el.auState.textContent, status === 401 ? /Сессия истекла/ : /роль администратора/);
    await e.tick(90000); assert.equal(calls, 1); assert.equal(e.timers.size, 0);
    c.stop();
  }
});

test('succeeded из idempotent POST — уже выполненная задача, пустое тело, затем последовательное обновление', async () => {
  const e = env(), calls = [];
  const c = A.start(async (url, opt) => { calls.push([url, opt]); return url.endsWith('/run') ? { id: 8, status: 'succeeded' } : snapshot(); }, () => true, e.opt);
  await flush(); e.el.auRun.fire('click'); e.el.auRun.fire('click'); await flush();
  assert.deepEqual(calls.map(x => x[0]), ['/api/admin/autonomy', '/api/admin/autonomy/run', '/api/admin/autonomy']);
  assert.equal(calls[1][1].method, 'POST'); assert.equal(calls[1][1].body, undefined);
  assert.match(e.el.auNote.textContent, /уже выполнена.*Повторный запуск не создан/);
  c.stop();
});

test('POST 409/429 не выдают успех и не ломают полученную сводку', async () => {
  for (const status of [409, 429]) {
    const e = env();
    const c = A.start(async url => { if (url.endsWith('/run')) throw { status }; return snapshot(); }, () => true, e.opt);
    await flush(); e.el.auRun.fire('click'); await flush();
    assert.match(e.el.auNote.textContent, status === 409 ? /Запуск сейчас недоступен/ : /Очередь заполнена/);
    assert.equal(e.el.auCompleted.textContent, '0');
    c.stop();
  }
});

test('после POST не начинается обновление в скрытой вкладке', async () => {
  const e = env(); let finish, gets = 0;
  const c = A.start(url => url.endsWith('/run') ? new Promise(r => { finish = r; }) : (gets++, Promise.resolve(snapshot())), () => true, e.opt);
  await flush(); e.el.auRun.fire('click'); await flush();
  e.doc.hidden = true; e.doc.fire('visibilitychange'); finish({ status: 'queued' }); await flush();
  assert.equal(gets, 1); assert.equal(e.timers.size, 0);
  assert.match(e.el.auNote.textContent, /ожидает выполнения/);
  c.stop();
});

test('выключенный контур не даёт запуск, даже с известными нулевыми метриками', async () => {
  const e = env();
  const j = snapshot(); j.autonomy.enabled = false; j.autonomy.state = 'disabled';
  const c = A.start(async () => j, () => true, e.opt); await flush();
  assert.equal(e.el.auRun.disabled, true); assert.equal(e.el.auCompleted.textContent, '0');
  assert.match(e.el.auState.textContent, /выключены/); c.stop();
});

test('poll: только visible+focus, не чаще 30 секунд, один in-flight', async () => {
  const e = env(); let calls = 0, release;
  const c = A.start(() => { calls++; return new Promise(r => { release = r; }); }, () => true, e.opt);
  await flush(); assert.equal(calls, 1);
  await e.tick(90000); e.el.auRun.fire('click'); assert.equal(calls, 1);
  e.doc.hidden = true; e.doc.fire('visibilitychange'); release(snapshot()); await flush();
  assert.equal(e.timers.size, 0);
  e.doc.hidden = false; e.doc.focused = false; e.doc.fire('visibilitychange'); await e.tick(90000); assert.equal(calls, 1);
  e.doc.focused = true; e.win.fire('focus'); await e.tick(0); assert.equal(calls, 2);
  release(snapshot()); await flush();
  e.win.fire('focus'); await e.tick(29999); assert.equal(calls, 2);
  await e.tick(1); assert.equal(calls, 3);
  c.stop();
});

test('cleanup снимает таймеры/слушатели, отменяет запрос и игнорирует запоздалый ответ', async () => {
  const e = env(); let release, signal;
  const c = A.start((url, opt) => { signal = opt.signal; return new Promise(r => { release = r; }); }, () => true, e.opt);
  await flush(); e.win.fire('pagehide');
  assert.equal(signal.aborted, true); assert.equal(e.timers.size, 0);
  assert.equal(e.doc.listenerCount(), 0); assert.equal(e.win.listenerCount(), 0); assert.equal(e.el.auRun.listenerCount(), 0);
  release(snapshot()); await flush(); assert.equal(e.el.auCompleted.textContent, '');
  c.stop();
});

test('возврат из BFCache возобновляет контроль, на сохранённой странице таймеров нет', async () => {
  const e = env(); let calls = 0;
  const c = A.start(async () => { calls++; return snapshot(); }, () => true, e.opt);
  await flush(); e.win.fire('pagehide', { persisted: true });
  assert.equal(e.timers.size, 0); await e.tick(60000); assert.equal(calls, 1);
  e.win.fire('pageshow', { persisted: true }); await e.tick(0); assert.equal(calls, 2);
  c.stop(); assert.equal(e.win.listenerCount(), 0);
});

test('история ограничена, unknown метаданные видны, свободные result-поля не выводятся', () => {
  const j = { kind: 'source_health_snapshot', status: 'succeeded', attempts: null, max_attempts: 3,
    last_error_code: '<img src=x>', result: { private: 'do-not-display', sources: [
      { key: 'fns_debtam', status: 'unknown', updated_at: null }, { key: 'girbo', status: 'fresh', updated_at: '2026-12-01T10:00:00Z' },
      { key: 'secret-key', status: 'fresh' }] } };
  const h = A.jobsHtml(Array(15).fill(j));
  assert.equal((h.match(/Снимок метаданных источников/g) || []).length, 10);
  assert.match(h, /Состояние загрузки неизвестно/); assert.match(h, /Дата загрузки: неизвестна/);
  assert.match(h, /Последняя загрузка в пределах регламента/); assert.match(h, /&lt;img src=x&gt;/);
  assert.doesNotMatch(h, /secret-key|do-not-display|<img|всё хорошо/);
  assert.match(A.jobsHtml([{ kind: 'source_health_snapshot', status: 'succeeded', result: null }]), /Результат по метаданным источников не получен/);
});
