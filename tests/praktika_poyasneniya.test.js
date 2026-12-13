'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = s => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|\s+/g, ' ').replace(/ +/g, ' ').trim();
const slug = 'ks-12-p-svidetel-po-svoej-proverke';
const html = read('praktika/nalogi/' + slug + '/index.html');
const rss = read('praktika/rss.xml').match(/<item>[\s\S]*?<\/item>/g).find(item => item.includes('/' + slug + '/</link>'));

test('Вызов для пояснений и требование об ответе различаются в статье, FAQ, JSON-LD и RSS', () => {
  const faq = JSON.parse(read('praktika/faq.json')).razbory[slug].find(x => x.v.includes('требования представить пояснения'));
  const answer = plain(faq.o.join(' '));
  assert.match(answer, /выездной проверке.*статус и дату явки.*свяжитесь с инспекцией/);
  assert.match(answer, /камеральной проверке за непредставление обязательных пояснений.*возможен штраф по п\. 1 ст\. 129\.1 НК/);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const question = schema.find(x => x['@type'] === 'FAQPage').mainEntity.find(x => plain(x.name) === faq.v);
  assert.equal(plain(question.acceptedAnswer.text), answer);
  const visible = html.match(/<details>[\s\S]*?<\/details>/g).find(block => plain(block).startsWith(faq.v));
  assert.equal(plain(visible), faq.v + ' ' + answer);
  const body = html.split('</head>')[1].split('<!--faq-->')[0];
  for (const text of [read('tests/praktika/' + slug + '.html'), body, rss]) {
    assert.ok(plain(text).includes(answer));
    assert.match(plain(text), /27 июня 2024.*до 500 ₽/);
  }
  assert.doesNotMatch(plain(html + rss), /сейчас её в кодексе нет|проверяемого по НК не штрафуют/i);
});

test('История содержит уточнение и суммы конкретных дел', () => {
  const note = JSON.parse(read('obnovleniya.json')).obnovleniya.find(x => x.id === '2026-10-04-16');
  assert.match(note.chto_novogo.join(' '), /Уточнение.*непредставлением обязательных пояснений.*500 ₽/);
  assert.match(plain(read('praktika/nalogi/blokirovka-lichnogo-scheta-ip/index.html')), /100 392,29 ₽/);
});
