// glavnaya-v2 (01.10.2026): новая главная по ТЗ [Продукт] — claude/Продукт_новая_главная_шаг2_ответы_01.10.md, разд. 2.9.
// Порядок блоков, «Разборы дел» из dela.json, FAQPage = видимым вопросам, запретные слова, калькулятор на своей странице.
// Запуск: node --test tests/glavnaya.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const KOREN = path.join(__dirname, '..');
const chitat = (f) => fs.readFileSync(path.join(KOREN, f), 'utf8');
const vidimoe = (t) => t.replace(/<template\b[^>]*>[\s\S]*?<\/template>/g, '');
const G = chitat('index.html');
const MAIN = vidimoe(G.slice(G.indexOf('<main'), G.indexOf('</main>')));
const tekst = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ');

test('порядок блоков: hero (с услугами внутри) → входы → Щит → разборы → цены → вопросы', () => {
  // bez-otkuda-v1 (13.11): раздела «Откуда данные и чего мы не проверяем» (#doverie, #why) на главной нет
  // vitrina-v1: «Витрина экосистемы» (tests/sobrat_vitrinu.py) — сразу после входов.
  // platyat-pozzhe-v1: «Контрагенты стали платить позже» — между разборами и калькулятором; при устаревшей сверке сборщик его убирает
  // glavnaya-a-v2 (31.10, схема А): «платят позже» и калькулятор ошибки — на /vse-vozmozhnosti/; на главной от них — якоря-ссылки в строке витрины
  // glavnaya-6-blokov-v1 (решение владельца 11.11 «Все да»): строки-входа в витрину на главной нет — каталог в подвале
  // glavnaya-uslugi-v1 (решение владельца 15.11 «главная должна продавать услуги и показать, что может проект»): после входов —
  // «Что умеет Делоскоп», шесть плиток-ссылок (не витрина экосистемы: без экспонатов, без «в разработке»; каталог — /vse-vozmozhnosti/)
  assert.ok(!/id="vitrina"/.test(MAIN), 'витрины на главной нет');
  // kuchnee-glavnaya-v1 (16.11, «всё кучнее и информативнее»: строка, пример ответа и «Что умеет» — на первом экране компьютера):
  // «Что умеет Делоскоп» — внутри первого экрана, после примера ответа; «С чего начнём?» — следом
  const ids = ['class="hero"', 'id="uslugi"', 'id="vhody"', 'id="shield"', 'id="praktika"', 'id="price"', 'id="faq"'];
  assert.ok(!/id="(doverie|why)"/.test(MAIN), 'раздела об источниках на главной нет');
  assert.ok(!/<section[^>]+id="(rynok|oshibka)"/.test(MAIN), 'секций #rynok и #oshibka на главной больше нет');
  const poz = ids.map((x) => MAIN.indexOf(x));
  assert.ok(poz.every((p) => p > 0), 'все блоки на месте: ' + ids.filter((x, i) => poz[i] < 0).join(', '));
  assert.deepStrictEqual([...poz].sort((a, b) => a - b), poz);
  assert.strictEqual((MAIN.match(/<section\b/g) || []).length, ids.length, 'лишних секций нет');
});

test('первый экран: H1, title и description по ТЗ', () => {
  // glavnaya-h1-v1 (Продукт 23.10, С1): H1 — главный запрос, как начало title; лозунг — крупной строкой под ним (не заголовок)
  // glavnaya-a-v1 (31.10, схема А, ТЗ [Продукт] блок 1): одна H1 в два уровня — запрос и обещание (лозунг теперь внутри H1)
  assert.match(G, /<h1 class="hero-h1"><span class="h1-kicker">Проверка контрагента по&nbsp;ИНН<\/span> <span class="glavnaya-display">Проверьте контрагента\. Поймите, что сделать до&nbsp;оплаты\.<\/span><\/h1>/);
  assert.strictEqual((G.match(/<h1\b/g) || []).length, 1, 'на главной один H1');
  assert.ok(/^Проверка контрагента по ИНН/.test(/<title>([^<]+)<\/title>/.exec(G)[1]), 'title начинается с того же запроса, что H1');
  // Д2: размеры лозунга — по шкале ДС (48 / 32), не clamp до 60
  assert.match(G, /\.glavnaya-display\{font-size:48px;/);
  assert.match(G, /@media \(max-width:520px\)\{[^\n]*\.glavnaya-display\{font-size:32px;/);
  assert.ok(/\.rezhim-otcheta \.hero-text>\.glavnaya-display/.test(fs.readFileSync(path.join(__dirname, '..', 'css', 'otchet.css'), 'utf8')), 'в режиме отчёта лозунг скрыт, как прежний H1');
  const title = /<title>([^<]+)<\/title>/.exec(G)[1];
  const desc = /<meta name="description" content="([^"]+)"/.exec(G)[1];
  assert.ok(title.length <= 70, 'title ' + title.length);
  assert.ok(desc.length >= 120 && desc.length <= 160, 'description ' + desc.length);
  assert.match(MAIN, /class="doverie-str"[^>]*>У&nbsp;каждого факта&nbsp;— источник и&nbsp;дата/);
  assert.doesNotMatch(MAIN, /href="#(doverie|why)"|Откуда данные/);
});

test('«Разборы дел»: 3 карточки, все адреса существуют, обе рубрики', () => {
  const blok = /<!--praktika-glavnaya-->([\s\S]*?)<!--\/praktika-glavnaya-->/.exec(G)[1];
  const ssylki = [...blok.matchAll(/<a href="(\/praktika\/[^"]+)"/g)].map((m) => m[1]);
  assert.strictEqual(ssylki.length, 3);
  for (const s of ssylki) assert.ok(fs.existsSync(path.join(KOREN, s, 'index.html')), 'нет страницы ' + s);
  const D = JSON.parse(chitat('praktika/dela.json'));
  const razdely = new Set(ssylki.map((s) => s.split('/')[2]));
  assert.ok(Object.keys(D.razdely).every((r) => razdely.has(r)), 'по одному из каждого раздела');
  for (const m of blok.matchAll(/<span>([^<]+)<\/span>/g)) assert.match(m[1], /·.*(№|обзор судебной практики).*·\s*\d{1,2}\s\S+\s\d{4}/, 'строка «суд · № (или обзор ВС, razbor9-v1) · дата»');
  assert.match(MAIN, /<a href="\/praktika\/" data-praktika-gl>/);
  assert.match(chitat('js/metrika.js'), /praktika_cta", \{ otkuda: "glavnaya"/);
});

test('FAQ: 7 вопросов, FAQPage = видимым вопросам', () => {
  // tipograf-tarify-v1: в вопросах — &nbsp; типографа; в JSON-LD — обычный текст
  const vidnye = [...MAIN.matchAll(/<summary>([^<]+)<\/summary>/g)].map((m) => m[1].replace(/&nbsp;/g, ' '));
  assert.strictEqual(vidnye.length, 7); // glavnaya-a-v1: + «Нашли ошибку?»
  const ld = JSON.parse(/<!--ld-glavnaya--><script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(G)[1]);
  const faq = ld.find((x) => x['@type'] === 'FAQPage');
  assert.deepStrictEqual(faq.mainEntity.map((q) => q.name), vidnye);
  const org = ld.find((x) => x['@type'] === 'Organization');
  assert.ok(org && !/ИНН|ОГРН/.test(JSON.stringify(org)), 'Organization без реквизитов ИП');
  // yandex-tehnika-v1 (11.10): условие выполнено — главная сама запускает проверку по ?inn= (runCheck(qi)); SearchAction — только при нём
  if (ld.some((x) => x.potentialAction)) {
    // Приоритет одноразовой ссылки на регистрацию не отменяет переход по ИНН.
    const start = G.indexOf("var qi=svs?'':innIzAdresa()||new URLSearchParams(location.search).get('inn');");
    assert.ok(start > 0);
    const opening = G.slice(start, G.indexOf('\n  //', start));
    assert.match(opening, /if\(typeof regId==='string'&&regId\)\{[^\n]*runCheck\(one,\{registration:true\}\);\}/);
    assert.match(opening, /else if\(qi&&\/\^\\d\{10\}\(\\d\{2\}\)\?\$\/\.test\(qi\)\)\{input\.value=qi;\s*if\(window\.DlkInn&&!DlkInn\.ok\(qi\)\)\{[^}]*\}else runCheck\(qi\)/,
      'SearchAction только пока главная запускает проверку по ?inn= сама');
  }
});

test('запретное на главной: «скоро», персональный разбор, Индекс, гарантии, «безопасно»', () => {
  const t = tekst(MAIN);
  for (const [re, pochemu] of [[/скоро/i, '«скоро» — обещание несуществующего'], [/Персональн\S* разбор/i, 'услуги ещё нет'],
    [/Индекс Делоскопа/, 'ворота Индекса закрыты (п. 71)'], [/гарантиру(ем|ет)(?! ли)|гарантия/i, 'гарантии'], [/безопасн/i, '«безопасно»']]) {
    assert.ok(!re.test(t), pochemu + ': ' + (t.match(re) || [''])[0]);
  }
});

test('главная без цен (0яи, glavnaya-a-v1): блок «Условия», кнопок оплаты нет', () => {
  const pr = G.slice(G.indexOf('id="price"'), G.indexOf('</section>', G.indexOf('id="price"')));
  assert.match(pr, /data-ceny-net/);
  assert.ok(!/data-cena=|data-ceny-stroka|₽/.test(pr), 'в «Условиях» нет цен');
  assert.ok(!/data-tarif=|href="\/schet\//.test(G));
  assert.match(MAIN, /href="\/tarify\/"/);
});

test('калькулятор — на своей странице, в sitemap и в хабе /nalogi/', () => {
  const U = '/nalogi/kalkulyator-tehnicheskij-postavshchik/';
  const K = chitat(U.slice(1) + 'index.html');
  // glavnaya-6-blokov-v1: с главной ссылки нет (строка витрины снята) — вход с /vse-vozmozhnosti/ и хаба /nalogi/
  assert.match(chitat('vse-vozmozhnosti/index.html'), new RegExp('href="' + U + '"'));
  assert.ok(!/id="sv-sum"/.test(G), 'на главной калькулятора больше нет');
  assert.match(K, /id="sv-sum"/);
  assert.match(K, /<h1 id="calc-h">Во что обойдётся «технический» поставщик<\/h1>/);
  assert.match(K, /Это пример расчёта по нормам Налогового кодекса, а не прогноз/);
  assert.match(K, /"@type": "BreadcrumbList"/);
  assert.ok(!/SoftwareApplication/.test(K));
  assert.match(K, /data-goal="article_to_tool" data-otkuda="kalkulyator"/);
  assert.match(chitat('sitemap.xml'), new RegExp('<loc>https://deloskop.ru' + U + '</loc>'));
  assert.match(chitat('nalogi/index.html'), new RegExp('href="' + U + '"'));
});

test('калькулятор: формула та же, что была на главной (22/122, 25%, 20/40%, пени за 2 года)', () => {
  const K = chitat('nalogi/kalkulyator-tehnicheskij-postavshchik/index.html');
  const js = /\(function\(\)\{\n  var \$=function[\s\S]*?\n\}\)\(\);/.exec(K)[0];
  const el = {};
  const mk = (id, v) => (el[id] = { value: v, checked: false, hidden: false, textContent: '', addEventListener() {} });
  ['sv-sum', 'sv-exp', 'sv-int', 'sv-exp-row', 'sv-vat', 'sv-pr', 'sv-fp', 'sv-fine', 'sv-pen', 'sv-tot', 'sv-x'].forEach((i) => mk(i, ''));
  el['sv-sum'].value = '1 220 000';
  const document = { getElementById: (i) => el[i], querySelector: () => ({ textContent: '14 300' }) };
  new Function('document', js)(document);
  const n = (s) => +s.replace(/\D/g, '');
  assert.strictEqual(n(el['sv-vat'].textContent), 220000);
  assert.strictEqual(n(el['sv-fine'].textContent), 44000);
  const KEY = JSON.parse(chitat('tarify/tarify.json')).raschet.klyuchevaya_stavka;  // stavka-cb-v1: ставка — из tarify.json (tests/novaya_stavka.py)
  const pen = 220000 * KEY * (30 / 300 + 60 / 150 + 640 / 300);
  assert.strictEqual(n(el['sv-pen'].textContent), Math.round(pen));
  assert.strictEqual(n(el['sv-tot'].textContent), Math.round(220000 + 44000 + pen));
});

test('калькулятор: ключевая ставка в формуле и в подписи = tarify.json (сменится 23.10 — красное здесь)', () => {
  const K = chitat('nalogi/kalkulyator-tehnicheskij-postavshchik/index.html');
  const R = JSON.parse(chitat('tarify/tarify.json')).raschet;
  assert.strictEqual(+/var KEY=([\d.]+)/.exec(K)[1], R.klyuchevaya_stavka);
  const pct = String(Math.round(R.klyuchevaya_stavka * 10000) / 100).replace('.', ',');
  assert.ok(K.includes('по нынешней ключевой ставке ' + pct + '%'), 'подпись к пеням: ' + pct + '%');
});

// poisk-centr-v1 (15.11.2026): поиск посередине — первый экран главной в одну колонку по центру.
test('poisk-centr-v1: строка проверки — по центру первого экрана, вне режима отчёта', () => {
  const blok = /\/\* poisk-centr-v1[\s\S]*?(?=\/\* geroj-3d-v1|<\/style>)/.exec(G); // geroj-3d-v1: следом идёт свой блок — в этот не входит
  assert.ok(blok, 'блок poisk-centr-v1 есть в стилях главной');
  const css = blok[0];
  assert.match(css, /@media \(min-width:601px\)\{\s*html:not\(\.rezhim-otcheta\) \.hero \.wrap\{grid-template-columns:minmax\(0,1fr\);justify-items:center\}/, 'одна колонка по центру от 601 px');
  assert.match(css, /html:not\(\.rezhim-otcheta\) \.hero-text\{align-items:center;text-align:center;/, 'текст первого экрана по центру');
  assert.match(css, /html:not\(\.rezhim-otcheta\) \.hero \.check\{width:100%;max-width:720px;text-align:left\}/, 'строка шире, внутри неё и в подсказках — выравнивание влево');
  const pravila = css.split('\n').filter((s) => /^\s*html/.test(s));
  assert.ok(pravila.length >= 10, 'правил блока: ' + pravila.length);
  pravila.forEach((s) => assert.ok(/^\s*html:not\(\.rezhim-otcheta\) /.test(s), 'правило не трогает режим отчёта: ' + s.trim()));
  assert.ok(!/#[0-9A-Fa-f]{3,8}\b|rgba?\(/.test(css), 'в блоке нет цветов — пары тёмной темы не нужны');
  // порядок в разметке прежний: текст и строка — раньше примера отчёта
  assert.ok(MAIN.indexOf('id="check"') < MAIN.indexOf('class="report ex"'), 'строка проверки выше примера отчёта');
});
