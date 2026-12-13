// Админка с искусственными ответами. Проверяем существующий вызов и фильтры без сети.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require.resolve('../admin.html'), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('function loadFeedback('));

async function open(feedback, total = 73) {
  const calls = [], view = Object.create(null);
  const el = id => view[id] ??= {hidden: true, textContent: '', innerHTML: '', value: '', elements: [], checked: false, addEventListener() {}};
  const data = {
    '/api/admin/summary': {me: {role: 'admin'}, summary: {feedback_new: total}},
    '/api/admin/feedback': {feedback},
    '/api/admin/data': {datasets: [], running: false},
    '/api/admin/users': {users: []},
    '/api/admin/log': {log: []}
  };
  const fetch = async (url, opts) => {
    const path = new URL(url).pathname;
    calls.push([path, opts.method || 'GET']);
    return {ok: true, json: async () => data[path]};
  };
  vm.runInNewContext(code, {window: {}, navigator: {onLine: true}, document: {getElementById: el},
    location: {hostname: 'deloskop.ru'}, fetch, setTimeout() {}, clearTimeout() {}});
  await new Promise(resolve => setImmediate(resolve));
  return {el, calls};
}

const sample = [
  {kind: 'problem', status: 'new', page: '/company/1234567890-test/?x=secret#query', message: 'Исправьте адрес'},
  {kind: 'idea', status: 'new', page: '/company/#karta', message: 'Добавить отрасли'},
  {kind: 'problem', status: 'seen', page: '/sravnit/?a=hidden', message: 'Разные периоды'},
  {kind: 'praise', status: 'seen', page: '/#uslugi', message: 'Сэкономили время'},
  {kind: 'idea', status: 'spam', page: '/company/', message: 'Скрытый текст'}
];

test('Форма отзывов. Сводка без спама отделена от общего показателя', async () => {
  const {el} = await open(sample);
  assert.equal(el('sFb').textContent, 73);
  assert.equal(el('fbTools').hidden, false);
  assert.equal(el('fbNew').textContent, 2);
  assert.equal(el('fbProblems').textContent, 2);
  assert.equal(el('fbIdeas').textContent, 1);
  assert.match(el('fbCount').textContent, /4 из 4/);
  assert.doesNotMatch(el('fb').innerHTML, /Скрытый текст|secret|hidden|query/);
  assert.match(el('fb').innerHTML, /href="\/company\/1234567890-test\/"/);
});

test('Фильтры сочетаются и не повторяют запросы', async () => {
  const {el, calls} = await open(sample);
  const before = calls.length;
  const filter = (name, value) => {
    const node = el(name);
    node[name === 'fbOnlyNew' ? 'checked' : 'value'] = value;
    node.onchange();
    return el('fb').innerHTML;
  };
  for (const [page, text] of [['card', /адрес/], ['catalog', /отрасли/], ['home', /время/], ['compare', /периоды/]]) {
    assert.match(filter('fbSource', page), text);
    assert.match(el('fbCount').textContent, /1 из 4/);
  }
  assert.match(filter('fbOnlyNew', true), /Нет подходящих/);
  filter('fbSource', '');
  assert.match(filter('fbKind', 'idea'), /отрасли/);
  assert.match(filter('fbKind', 'problem'), /адрес/);
  assert.doesNotMatch(el('fb').innerHTML, /периоды/);
  assert.match(filter('fbOnlyNew', false), /периоды/);
  assert.equal(el('fbNew').textContent, 2);
  assert.equal(calls.length, before);
  assert.deepEqual(calls.filter(([p]) => p.includes('feedback')), [['/api/admin/feedback', 'GET']]);
});

test('Нет контактов, произвольных ссылок, сырых параметров и HTML из полей сообщения', async () => {
  const {el} = await open([{kind: '__proto__', status: 'new', email: 'raw@example.invalid', has_email: true,
    message: '<img src=x> hello@example.invalid +7(111) 222-33-44 https://example.invalid/path 123456789012',
    page: '//evil.invalid/company/', rating: '<svg>', created_at: '<svg>'}]);
  const content = el('fb').innerHTML;
  assert.match(content, /Оставлена почта/);
  assert.match(content, /&lt;img/);
  assert.doesNotMatch(content, /<svg|<img|<a |__proto__|invalid|111|123456789012|@/);
});

test('Неизвестные данные не становятся нулём, пустой список и только спам различаются', async () => {
  for (const invalid of [undefined, null, {}, [{kind: 'idea'}]]) {
    const {el} = await open(invalid, null);
    assert.match(el('fb').innerHTML, /не загрузился/);
    assert.equal(el('fbTools').hidden, true);
    assert.equal(el('sFb').textContent, '—');
  }
  const empty = await open([], 0);
  assert.equal(empty.el('sFb').textContent, 0);
  assert.match(empty.el('fb').innerHTML, /Отзывов пока нет/);
  const spam = await open([sample[4]]);
  assert.match(spam.el('fb').innerHTML, /отмечены как спам/);
  assert.doesNotMatch(spam.el('fb').innerHTML, /Скрытый текст/);
  assert.equal(spam.el('fbTools').hidden, true);
});
