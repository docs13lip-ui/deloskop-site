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

test('разборы по ролям с пояснениями, поиском по каталогу и закладками', () => {
  const roles = new Set(['ip', 'accountant', 'director', 'lawyer']);
  const found = new Set();
  for (const story of stories) {
    const card = page.match(new RegExp('<article class="story" id="' + story.id + '"[\\s\\S]+?</article>'))[0].replaceAll('&nbsp;', ' ').replaceAll(String.fromCharCode(160), ' ');
    assert.ok(story.roles.length && story.roles.every(id => roles.has(id)));
    for (const role of story.roles) found.add(role);
    for (const key of ['audience', 'risk', 'comment']) assert.ok(story[key].trim());
    assert.match(card, /Кому важно/);
    assert.match(card, /В чём риск/);
    assert.match(card, /Что делать/);
    assert.match(card, /class="save" aria-describedby="save-hint" aria-pressed="false"/);
    assert.ok(card.includes('data-roles="' + story.roles.join(' ') + '"'));
    assert.ok(card.includes('class="advice"'));
    assert.ok(page.includes('<option value="' + story.topic + '"'));
  }
  assert.deepEqual(found, roles);
  for (const key of ['role-filter', 'topic-filter','source-search','saved-filter','save-note']) {
    assert.equal(page.split('id="' + key + '"').length, 2);
  }
  assert.ok(page.includes('href="#bez-karty"'));
  assert.ok(read('index.html').includes('href="/novosti/#bez-karty"'));
});

test('деятельность выбирает сам читатель, по умолчанию доступны все разборы', () => {
  const selector = page.match(/<select id="role-filter"[\s\S]*?<\/select>/)[0].replaceAll("&nbsp;", " ");
  assert.match(selector, /autocomplete="off">\s*<option value="">Для всех<\/option>/);
  assert.doesNotMatch(selector, / selected/);
  const activities = new Set(['retail', 'services', 'supply', 'procurement']);
  const group = selector.match(/<optgroup label="Вид деятельности">(.+?)<\/optgroup>/)[1];
  assert.deepEqual(new Set([...group.matchAll(/<option value="([^"]+)"/g)].map(m => m[1])), activities);
  assert.match(selector, /<optgroup label="Роль">/);
  const found = new Set();
  for (const story of stories) {
    const tags = story.activities || [];
    assert.equal(new Set(tags).size, tags.length);
    for (const tag of tags) {
      assert.ok(activities.has(tag));
      found.add(tag);
    }
    const card = page.match(new RegExp('<article class="story" id="' + story.id + '"[^>]*>'))[0];
    assert.ok(card.includes('data-activities="' + tags.join(' ') + '"'));
    assert.doesNotMatch(card, / hidden/);
  }
  assert.deepEqual(found, activities);
  const script = read('novosti/feed.js');
  assert.equal((script.match(/localStorage\.setItem\(/g) || []).length, 1);
  assert.ok(script.includes('localStorage.setItem(storeKey, JSON.stringify([...saved]))'));
});

const compare = require('../novosti/fees.js');
test('комиссии за одинаковый месячный оборот в копейках, с постоянными расходами и без', () => {
  assert.deepEqual(compare('100 000','1,50','0.7'), {card:150000,qr:70000});
  assert.deepEqual(compare('100\u202f000','1,5','0,7','100','150'), {card:160000,qr:85000});
  assert.deepEqual(compare('12,50','0','100','12,5'), {card:1250,qr:1250});
  assert.deepEqual(compare('0,05','10','9,99'), {card:1,qr:0});
  assert.deepEqual(compare('999 999 999 999,99','100','0'), {card:99999999999999, qr:0});
  assert.doesNotMatch(read('novosti/fees.js'), /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML/);
});
test('нулевой оборот, неверная ставка и неполная сумма не дают ложного результата', () => {
  for (const invalid of ['', '0',' ', '1 1','12,','+5','500 00','0.006','-3','1e6','Infinity','--','42₽']) {
    assert.equal(compare(invalid,'1','2').invalid[0], true);
  }
  for (const invalid of ['', '1,123','100.01','-1','1%']) {
    assert.equal(compare('100',invalid,'0').invalid[1], true);
    assert.equal(compare('100','0',invalid).invalid[2], true);
  }
  assert.deepEqual(compare('300','2','1','-1','2 3').invalid, [false,false,false,true,true]);
});

test('при пустом пересечении читатель сам решает, какой фильтр оставить', () => {
  assert.match(page, /<div id="broaden" [^>]+ hidden>/);
  for (const id of ['keep-role', 'keep-topic']) assert.ok(page.includes('type="button" id="' + id + '"'));
  const elements = new Map(), id = key => {
    if (!elements.has(key)) elements.set(key, {
      value: '', parentElement: {}, setAttribute() {}, querySelector: id, focus() {}
    });
    return elements.get(key);
  };
  const cards = ['supply','retail','retail'].map((activities,i) => ({
    ...id('card' + i), id: 'card' + i, dataset: {activities, roles: 'ip', topic: i ? 'Налоги' : 'Платежи'},
    querySelectorAll: () => [{textContent:'текст'}], focus() { focused = this.id; }
  }));
  let focused;
  require('node:vm').runInNewContext(read('novosti/feed.js'), {
    document: {getElementById: id, querySelectorAll: q => q === '#stories .story' ? cards : []},
    location: {hash: ''}, window: {addEventListener() {}}, AbortController,
    setTimeout() {}, fetch: () => new Promise(() => {})
  });
  const role = id('role-filter'), topic = id('topic-filter'), box = id('broaden');
  function choose() {
    role.selectedOptions = [{textContent:'Поставки'}];
    role.value = 'supply';
    role.onchange();
    topic.value = 'Налоги';
    topic.onchange();
    assert.equal(box.hidden, false);
    assert.ok(cards.every(card => card.hidden));
    assert.equal(id('keep-role').textContent, 'Поставки · все темы (1)');
    assert.equal(id('keep-topic').textContent, 'Налоги · для всех (2)');
  }
  choose();
  id('keep-role').onclick();
  assert.deepEqual([role.value, topic.value, box.hidden, focused], ['supply', '', true, 'card0']);
  choose();
  id('keep-topic').onclick();
  assert.deepEqual([role.value, topic.value, box.hidden, focused], ['', 'Налоги', true, 'card1']);
  choose();
  id('news-search').value = 'ещё';
  id('news-search').oninput();
  assert.equal(box.hidden,true);
  id('news-search').value = '';
  id('saved-filter').onclick();
  role.value = 'supply';
  role.onchange();
  topic.value = 'Налоги';
  topic.onchange();
  assert.equal(box.hidden,true);
});

const yuan = require('../novosti/yuan.js');
test('договор в юанях, надбавка меняет выбор, порог относится к курсу после надбавки', () => {
  const values = ['10\u202f000','125 000','12,3578'];
  assert.deepEqual(yuan(...values, '2'), {first:12604956n, second:12500000n, limit:125000n, approximate:false});
  assert.equal(yuan(...values, '0').first, 12357800n);
  assert.equal(yuan('10000','125000','12.50','0').first, 12500000n);
  assert.equal(yuan('3','1','1','0').limit, 3333n);
  assert.equal(yuan('3','1','1','0').approximate, true);
  assert.equal(yuan('0,01','1','0,5','0').first, 1n);
  assert.equal(yuan('0,01','1','0,4999','0').tooSmall, true);
  assert.equal(yuan('999999999999.99','1','10000','100').first, 1999999999999980000n);
});
test('пустые, неоднозначные и некорректные цены требуют правки, надбавка 0 допустима', () => {
  for (const bad of ['', ' ', '-3', '1e10', '1 1', '52 002,', '12 34', '1.00001', '1,0,1', 'NaN', 'Infinity', '12 ₽', '1%']) {
    assert.deepEqual(yuan(bad,bad,bad,bad).invalid, [true,true,true,true]);
  }
  assert.deepEqual(yuan('0','0','0','0').invalid, [true,true,true,false]);
  assert.deepEqual(yuan('1,001','2,001','12,3578','100,01').invalid, [true,true,false,true]);
  assert.deepEqual(yuan('1','2','3').invalid, [false,false,false,true]);
  assert.match(page,/id="yuan" aria-labelledby="yuan-title" hidden/);
  assert.equal((page.match(/<input id="yuan-/g) || []).length, 4);
  assert.doesNotMatch(read('novosti/yuan.js'), /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|document\.cookie/);
});
