// Pure URL/context tests: no sockets, providers, cookies or live API calls.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../js/auth-links.js');
const BASE = 'https://deloskop.ru';
const loc = path => new URL(path, BASE);

test('return path rejects external, encoded/control and oversized destinations', () => {
  for (const path of ['https://evil.test/', '//evil.test/', '/\\evil.test', '/a\\b', '/a//b',
    '/%5cevil', '/%255cevil', '/%0aevil', '/a b', '/a\x7f', '/bad%', '/' + 'x'.repeat(301), null]) {
    assert.equal(A.safe(path), '/cabinet.html', String(path));
  }
  assert.equal(A.safe('/report.html?id=abcdefgh#taxes'), '/report.html?id=abcdefgh#taxes');
  assert.equal(A.safe('/company/7707083893-sberbank/?vhod=ok&cherez=vk&novyj=1&prichina=x#facts'),
    '/company/7707083893-sberbank/#facts');
});

test('callback remains in cabinet; query/hash survive and cabinet next cannot loop', () => {
  const target = '/report.html?id=abcdefgh#taxes';
  const cabinet = A.cabinetUrl(target);
  assert.equal(A.returnTarget(loc(cabinet)), target);
  assert.equal(A.providerNext(loc(cabinet + '&vhod=ok&cherez=sber')), cabinet);
  assert.equal(A.providerNext(loc('/cabinet.html?inn=7707083893#watch')), '/cabinet.html?inn=7707083893#watch');
  assert.equal(A.returnTarget(loc('/cabinet.html?next=%2Fcabinet.html%3Fnext%3D%252F')), null);
});

test('same-origin referrer is remembered at cabinet boundary, foreign/referrerless ignored', () => {
  for (const ref of [BASE + '/company/7707083893-sberbank/', BASE + '/report.html?id=abcdefgh#taxes']) {
    let result;
    A.rememberCabinet(loc('/cabinet.html'), { replaceState(a, b, value) { result = value; } }, ref);
    assert.equal(A.returnTarget(loc(result)), ref.slice(BASE.length));
  }
  for (const ref of ['https://elsewhere.test/report.html?id=abcdefgh', '', BASE + '/cabinet.html']) {
    A.rememberCabinet(loc('/cabinet.html'), { replaceState() { assert.fail('must not redirect'); } }, ref);
  }
});

test('already rendered report uses actual report link; no report means search, never a repeated check', () => {
  const a = href => ({ getAttribute: () => href });
  const doc = href => ({ querySelector: () => ({ hidden: false, getAttribute: () => null, querySelector: () => a(href) }) });
  assert.equal(A.fromPage(loc('/?inn=7707083893'), doc('/report.html?id=abcdefgh')), '/report.html?id=abcdefgh');
  assert.equal(A.fromPage(loc('/otchet/7707083893/'), doc('https://evil.test/report.html?id=abcdefgh')), '/?q=7707083893#poisk');
  assert.equal(A.fromPage(loc('/?inn=7707083893'), null), '/?q=7707083893#poisk');
  assert.equal(A.fromPage(loc('/report.html?id=abcdefgh'), null), '/report.html?id=abcdefgh');
  assert.equal(A.fromPage(loc('/report.html?id=bad'), null), '/cabinet.html');
});
