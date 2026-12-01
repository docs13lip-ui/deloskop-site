// Execute the real startup branch: a login return must preserve the query without spending a check.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('  var qvs='), end = html.indexOf('  // Щит:', start);
assert.ok(start > 0 && end > start);
const source = html.slice(start, end);

function startup(query) {
  const calls = [], input = { value: '', focus() {}, dispatchEvent() {} };
  const url = new URL(query, 'https://deloskop.ru');
  const context = {
    URLSearchParams, input, window: {}, PRIMER_INN: '', CAPI: 'mock-api',
    location: { search: url.search, hash: url.hash, replace: value => calls.push(['replace', value]) },
    innIzAdresa: () => /^\d{10}(\d{2})?$/.test(url.searchParams.get('inn') || '') ? url.searchParams.get('inn') : '',
    runCheck: value => calls.push(['check', value]),
    pokazatPrimer: () => calls.push(['example'])
  };
  vm.runInNewContext(source, context);
  return { input, calls };
}

for (const inn of ['7707083893', '500100732259']) {
  test(`login search return preserves ${inn} without running a check`, () => {
    const result = startup('/?q=' + inn + '#poisk');
    assert.equal(result.input.value, inn);
    assert.deepEqual(result.calls, []);
  });
}

test('existing ?inn= startup still runs the requested check', () => {
  const result = startup('/?inn=7707083893');
  assert.equal(result.input.value, '7707083893');
  assert.deepEqual(result.calls, [['check', '7707083893']]);
});

test('explicit ?inn= remains authoritative when q is also present', () => {
  const result = startup('/?inn=7707083893&q=7812014560');
  assert.equal(result.input.value, '7707083893');
  assert.deepEqual(result.calls, [['check', '7707083893']]);
});

test('q is plain field content and never an automatic check', () => {
  const value = '<img src=x onerror=alert(1)>';
  const result = startup('/?q=' + encodeURIComponent(value));
  assert.equal(result.input.value, value);
  assert.deepEqual(result.calls, []);
});
