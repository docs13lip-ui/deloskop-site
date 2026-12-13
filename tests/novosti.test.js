const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const cwd = path.join(__dirname, '..');
const read = name => readFileSync(path.join(cwd, name), 'utf8');
const stories = JSON.parse(read('tests/novosti.json'));
const sources = JSON.parse(read('tests/novosti_sources.json'));
const page = read('novosti/index.html');
const rss = read('novosti/rss.xml');
const base = 'https://deloskop.ru/novosti/';

test('лента, подборка на главной и RSS собраны из одних редакционных карточек', () => {
  execFileSync('python3', ['-B', 'tests/sobrat_novosti.py', '--check'], {cwd});
  assert.ok(page.includes('rel="canonical" href="' + base + '"'));
  assert.ok(read('sitemap.xml').includes('<loc>' + base + '</loc>'));
  assert.ok(read('index.html').includes('href="/novosti/"'));
  assert.ok(page.includes('href="/novosti/rss.xml"'));
  assert.equal((rss.match(/<item>/g) || []).length, stories.length);
  assert.equal((page.match(/class="news-comment"/g) || []).length, stories.length);
  for (const story of stories) {
    assert.ok(page.includes('id="' + story.id + '"'));
    assert.ok(rss.includes('<guid>' + base + '#' + story.id + '</guid>'));
    assert.notEqual(story.fact, story.comment);
    assert.ok(page.includes('data-filter="' + story.topic + '"'));
  }
  for (const s of sources) {
    assert.equal(new URL(s.url).protocol, 'https:');
    assert.ok(page.includes('href="' + s.url.replaceAll('&', '&amp;') + '"'));
  }
});

test('новости ЦБ выводятся текстом, выбор читателя и куки не уходят в запрос', () => {
  const script = read('novosti/feed.js');
  assert.doesNotMatch(script, /innerHTML|insertAdjacentHTML|document\.write\(/);
  assert.equal((script.match(/fetch\(/g) || []).length, 1);
  assert.match(script, /fetch\('https:\/\/api\.deloskop\.ru\/api\/novosti',\s*\{credentials:'omit', referrerPolicy:'no-referrer'/);
});

test('отбор материалов для редактора проверяется локально, без запросов к СМИ', () => {
  execFileSync('python3', ['-B', 'tests/test_povestka.py'], {cwd, stdio: 'pipe'});
});
