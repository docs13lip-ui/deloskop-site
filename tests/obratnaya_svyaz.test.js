// Проверки полезной нагрузки, никаких сетевых запросов.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {pageInfo, validate, payload} = require('../js/obratnaya-svyaz.js');
const read = f => fs.readFileSync(require.resolve('../' + f), 'utf8');

test('Исправления. Допустимы только каталог, публичная карточка юрлица и сравнение без параметров', () => {
  for (const page of ['/company/', '/company/0123456789-firma/', '/sravnit/']) {
    assert.equal(pageInfo(page).page, page);
    const body = payload(page, 'idea', '  Показать период  ', 'fixture', 5, '');
    assert.deepEqual(body, {page,kind:'idea',message:'Показать период',token:'fixture',interactions:5,website:null});
  }
  for (const path of ['/admin.html', '/company/123456789012-ip/', '/sravnit/?a=secret', '/company/#private',
    '/company/1234567890-firma/?name=secret','//external.example/']) assert.equal(pageInfo(path), null);
  assert.equal(payload('/company/', 'unknown', 'Описание ошибки', 't', 2, ''), null);
  assert.equal(payload('/company/', 'problem', 'Описание ошибки', '', 2, ''), null);
});

test('Исправления. Не отправляем пустое сообщение, ссылки, номера и почту', () => {
  for (const t of [' ','Неверно','Фирма 01 234-567-89','Телефон +7 (495) 000-00-00','Почта foo@example.org',
    'Сайт https://example.org','т'.repeat(501)]) {
    assert.ok(validate(t));
    assert.equal(payload('/company/', 'problem', t, 'token', 2, ''), null);
  }
  assert.equal(validate('Смена адреса в ноябре 2026 года'), '');
});

test('Форма доступна на новых страницах и в генераторе, в том числе после оценки', () => {
  for (const path of ['company/index.html', 'tests/kartochki.py', 'sravnit/index.html','js/otzyv.js']) {
    assert.match(read(path), /\/js\/obratnaya-svyaz\.js/);
  }
  assert.doesNotMatch(read('js/obratnaya-svyaz.js'), /localStorage|sessionStorage|document\.cookie|location\.(search|hash|href)|dlkGoal/);
});
