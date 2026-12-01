'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../js/admin-social-overview.js');
const flush = () => new Promise(resolve => setImmediate(resolve));
function node() {
  const listeners = new Map();
  return { hidden: true, disabled: false, textContent: '', innerHTML: '',
    addEventListener(k, fn) { if (!listeners.has(k)) listeners.set(k, new Set()); listeners.get(k).add(fn); },
    removeEventListener(k, fn) { if (listeners.has(k)) listeners.get(k).delete(fn); },
    fire(k, event) { for (const fn of [...(listeners.get(k) || [])]) fn(event); },
    count() { return [...listeners.values()].reduce((n, s) => n + s.size, 0); } };
}
function env() {
  const el = Object.fromEntries(['soSek', 'soRefresh', 'soState', 'soConfig', 'soPosts', 'soAccounts'].map(k => [k, node()]));
  const win = Object.assign(node(), { AbortController });
  return { el, win, opt: { document: { getElementById: k => el[k] }, window: win } };
}
function snapshot() {
  return { read_only: true, plan: { source_status: 'known', paused: true, legacy_october_plan: true, items_count: 10, schedule_in_past: true },
    content: { source_status: 'known', items_count: 10 }, configuration: { vk_autoposting_enabled: true, vk_wall_token_env_present: true },
    preview: [{ title: 'Исторический пост', text: 'Текст', source: 'ФНС, 10.10.2026', source_dates: ['2026-10-10'], scheduled_date: '2026-10-10',
      scheduled_time: '11:00', expires_on: '2026-10-22', legal_approved: false, conditions: ['paused', 'expired', 'legal_pending'], declared_status: 'manual_declared' }] };
}
test('admin.html: strict admin, отдельный блок и общий cookie helper', () => {
  const html = fs.readFileSync(path.join(__dirname, '../admin.html'), 'utf8');
  assert.match(html, /<section class="card" id="soSek" hidden>/);
  assert.match(html, /if\(isAdmin&&window\.DlkSocialOverview\)blok\(function\(\)\{return DlkSocialOverview\.start\(call,A\)\}/);
  assert.match(html, /<script src="\/js\/admin-social-overview\.js"><\/script>/);
  assert.match(html, /Актуальность утверждений и источников не проверена/);
  const code = fs.readFileSync(path.join(__dirname, '../js/admin-social-overview.js'), 'utf8');
  assert.doesNotMatch(code, /\bfetch\(|localStorage|setTimeout|setInterval|method:\s*['"]POST/);
});
test('tester: обзор не монтируется, запросов нет', () => {
  const e = env(); let calls = 0;
  assert.equal(S.start(() => { calls++; }, () => false, e.opt), null);
  assert.equal(calls, 0); assert.equal(e.el.soSek.hidden, true);
});
test('исторический план, pause/expiry/legal/source видны без обещания отправки', async () => {
  const e = env(), calls = [];
  const c = S.start(async (url, options) => { calls.push([url, options]); return snapshot(); }, () => true, e.opt);
  await flush();
  assert.equal(calls[0][0], S.PATH); assert.equal(calls[0][1].cache, 'no-store'); assert.equal(calls[0][1].method, undefined);
  assert.match(e.el.soState.textContent, /октябрьский план из 10 постов.*План выключен.*даты.*прошли/);
  assert.match(e.el.soPosts.innerHTML, /Пауза.*Срок актуальности истёк.*Правовое согласование не получено/);
  assert.match(e.el.soPosts.innerHTML, /ФНС, 10\.10\.2026/); assert.match(e.el.soPosts.innerHTML, /10\.10\.2026/);
  assert.match(e.el.soPosts.innerHTML, /ручная публикация; доставка не проверена/);
  assert.match(e.el.soConfig.textContent, /Наличие ключа не подтверждает доступ, расписание или отправку/);
  assert.match(e.el.soConfig.textContent, /В окружении заданы ключ стены: да/);
  assert.match(e.el.soConfig.textContent, /Подключение через VK ID в базе здесь не проверяется/);
  c.stop();
});
test('unknown/null не превращаются в ноль; настоящий пустой файл известен', () => {
  assert.match(S.summary({ plan: { items_count: 0 }, content: { items_count: null } }), /данные не получены/);
  assert.doesNotMatch(S.summary({ plan: { items_count: 0 }, content: { items_count: null } }), /записей 0/);
  assert.match(S.summary({ plan: { source_status: 'known', items_count: 0 } }), /записей 0/);
  assert.match(S.previewHtml([{}]), /Согласование отмечено в локальном плане: неизвестно/);
  assert.match(S.previewHtml([{}]), /Источник: неизвестен/);
});
test('404/503/401/403 локальны и очищают ранее полученные данные', async () => {
  for (const status of [404, 503, 401, 403]) {
    const e = env(); let calls = 0;
    const c = S.start(async () => { if (++calls === 1) return snapshot(); throw { status, message: 'do-not-display-server-secret' }; }, () => true, e.opt);
    await flush(); e.el.soRefresh.fire('click'); await flush();
    assert.equal(e.el.soPosts.innerHTML, ''); assert.match(e.el.soConfig.textContent, /неизвестно/);
    assert.match(e.el.soState.textContent, status === 401 ? /Сессия истекла/ : status === 403 ? /роль администратора/ : /недоступен/);
    assert.doesNotMatch(e.el.soState.textContent, /do-not-display/);
    assert.equal(e.el.soRefresh.disabled, [401, 403].includes(status));
    c.stop();
  }
});
test('refresh: один in-flight; cleanup abort и запоздалый ответ игнорируется', async () => {
  const e = env(); let calls = 0, release, signal;
  const c = S.start((url, options) => { calls++; signal = options.signal; return new Promise(r => { release = r; }); }, () => true, e.opt);
  await flush(); e.el.soRefresh.fire('click'); await flush(); assert.equal(calls, 1);
  e.win.fire('pagehide'); assert.equal(signal.aborted, true); assert.equal(e.win.count(), 0); assert.equal(e.el.soRefresh.count(), 0);
  release(snapshot()); await flush(); assert.equal(e.el.soPosts.innerHTML, ''); c.stop();
});
test('BFCache сохраняет доступный ручной refresh, без дополнительных фоновых запросов', async () => {
  const e = env(); let calls = 0;
  const c = S.start(async () => { calls++; return snapshot(); }, () => true, e.opt);
  await flush(); e.win.fire('pagehide', { persisted: true }); await flush();
  assert.equal(calls, 1); assert.equal(e.el.soRefresh.disabled, false);
  e.el.soRefresh.fire('click'); await flush(); assert.equal(calls, 2);
  c.stop(); assert.equal(e.win.count(), 0);
});
test('предпросмотр allowlist, escape, максимум 10; только внутренние ссылки', () => {
  const post = { title: '<img src=x>', text: '<script>private()</script>', source: '<b>ФНС</b>', conditions: ['unknown-secret'],
    private_profile: 'do-not-return', link: '//evil' };
  const html = S.previewHtml(Array(15).fill(post));
  assert.equal((html.match(/class="social-post"/g) || []).length, 10);
  assert.match(html, /&lt;img/); assert.match(html, /&lt;script/);
  assert.doesNotMatch(html, /<img|<script|do-not-return|unknown-secret|href=/);
  for (const link of ['javascript:alert(1)', 'https://evil.invalid', '/?token=private', '//evil'])
    assert.doesNotMatch(S.previewHtml([{ link }]), /href=/);
  assert.match(S.previewHtml([{ link: '/indeks/#vesa' }]), /href="\/indeks\/#vesa"/);
});
test('четыре фиксированных аккаунта; оформление и actual delivery неизвестны', () => {
  const html = S.accountHtml();
  assert.equal((html.match(/<a /g) || []).length, 4);
  for (const url of ['https://vk.com/deloskop_ru', 'https://t.me/deloskop', 'https://ok.ru/group/70000060184759', 'https://dzen.ru/deloskop']) assert.ok(html.includes(url));
  assert.equal((html.match(/оформление на живом аккаунте не проверено/g) || []).length, 4);
});
test('стена: подключение не обещает автопубликацию', () => {
  const code = fs.readFileSync(path.join(__dirname, '../js/admin-vk-stena.js'), 'utf8');
  assert.match(code, /Стена подключена; расписание и результаты смотрите в плане/);
  assert.doesNotMatch(code, /Посты из «Отложенных» сервер публикует сам/);
});
