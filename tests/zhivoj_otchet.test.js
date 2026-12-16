// zhivoj-v2: сторож «живого отчёта» (ожидание ответа, проявление вывода) и тёмного слоя для классов на <html>.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const K = path.join(__dirname, '..');
const chitat = (f) => fs.readFileSync(path.join(K, f), 'utf8');

const JS = chitat('js/zhivoj-otchet.js');
const CSS = chitat('css/otchet.css');
const INDEX = chitat('index.html');

function modul(d) {
  const W = { matchMedia: () => ({ matches: true }) };
  new Function('window', 'document', JS)(W, d);
  return W.DlkZhivoj;
}

test('модуль в пакете главной, index.html зовёт его при «Проверить» и внутри перехода к отчёту', () => {
  const sb = JSON.parse(chitat('partials/sborka.json'));
  assert.ok(sb.pakety.glavnaya.includes('js/zhivoj-otchet.js'));
  assert.match(INDEX, /if\(window\.DlkZhivoj\)try\{DlkZhivoj\.zhdu\(note\)\}catch\(e\)\{\}report\.classList\.add\('loading'\)/);
  // проявление — в том же обновлении, что и render: класс попадает в новый снимок перехода, а не после него
  assert.match(INDEX, /perehod\(function\(\)\{if\(moj!==nomerProverki\)return;render\(x\.j,o\);if\(window\.DlkZhivoj\)try\{DlkZhivoj\.pojav\(report\)\}catch\(e\)\{\}\}\)/);
  // В индикатор не передаются ни номер, ни служебный ключ регистрации.
  assert.ok(INDEX.includes("note.textContent='Проверяем по реестрам…';if(window.DlkZhivoj)try{DlkZhivoj.zhdu(note)}"));
});

test('ожидание ИП и компании одинаково, без списка источников, процентов и преждевременного итога', () => {
  function elem(tag) {
    return { tag, children: [], style: {setProperty(k,v){this[k]=v;}},
      appendChild(child) {this.children.push(child);}, setAttribute(k,v){this[k]=v;} };
  }
  const Z = modul({createElement:elem});
  for (const q of ['7707083893','500100732259','reg-sample']) {
    const note = {textContent:'Проверяем по реестрам…',firstChild:{},insertBefore(child,ref){
      assert.strictEqual(ref,this.firstChild); this.start=child;
    }};
    Z.zhdu(note, q);
    assert.strictEqual(note.textContent,'Проверяем по реестрам…');
    assert.strictEqual(note.start['aria-hidden'],'true');
    assert.strictEqual(note.start.children.length,5);
    note.start.children.forEach((bar,i)=>{
      assert.strictEqual(bar.className,'zh-ist__i');
      assert.strictEqual(bar.style['--i'],i);
      assert.ok(!bar.textContent);
    });
  }
  assert.ok(!/[✓✔%]|получено|готово|ЕГРЮЛ|ЕГРИП|ФНС|ЕИС|ФССП|ГИР БО|суды/i.test(JS.slice(JS.indexOf('function zhdu'), JS.indexOf('function pojav'))));
});

test('css: только opacity/transform, «Уменьшить движение» всё гасит, двигается только декоративная волна', () => {
  const kadry = [...CSS.matchAll(/@keyframes (zh-[\w-]+)\{((?:[^{}]*\{[^}]*\})+)\}/g)];
  assert.deepStrictEqual(kadry.map((m) => m[1]).sort(), ['zh-akk', 'zh-ist', 'zh-pereliv', 'zh-pojav']);
  for (const [, imya, telo] of kadry) for (const p of telo.match(/[a-z-]+(?=:)/g)) assert.ok(['opacity', 'transform'].includes(p), imya + ': ' + p);
  const tiho = CSS.match(/@media \(prefers-reduced-motion:reduce\)\{\.zh-ist__i::after[^\n]*/);
  assert.ok(tiho, 'блок reduce');
  for (const s of ['.zh-ist__i::after', '.report.loading::after', '.ot-vd--pojav .ot-vt>*', '.report.ot details[open]>:not(summary)']) assert.ok(tiho[0].includes(s), 'reduce: ' + s);
  assert.match(CSS, /\.zh-ist__i::after\{content:"";position:absolute[^}]*opacity:0;animation:zh-ist/);
  assert.ok(!/\.zh-ist__i\{[^}]*opacity/.test(CSS), 'основное слово не прозрачное — контраст строки');
  assert.match(CSS, /\.report\.loading::after\{[^}]*pointer-events:none[^}]*animation:zh-pereliv[^;}]* \.25s infinite/);
  assert.match(CSS, /\[data-theme=dark\] \.report\.loading::after\{--zh-pereliv:var\(--mat-pereliv-t,#D9B45A1F\)\}/, 'в тёмной — латунный перелив на самом ::after (sostoyaniya-latun-v1)');
  // вывод — fill backwards: после проявления transform не держится (у кнопок свой scale/магнит)
  assert.match(CSS, /animation:zh-pojav [^;}]*backwards/);
});

test('тёмный слой: классы на <html> находятся и на самом <html> (на живом 19.10 полоса формы была светлой, пока шёл запрос)', () => {
  const r = spawnSync('python3', ['-c', [
    'import sys; sys.path.insert(0, "tests"); import tema_temnaya as t',
    'print(t._selektor(".rezhim-otcheta .hero-text")); print(t._selektor(".report .x")); print(t._selektor(".rezhim-otchetax .y"))',
    'print(" ".join(t.KORNEVYE))',
  ].join('\n')], { cwd: K, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  const [a, b, c, spisok] = r.stdout.trim().split('\n');
  assert.strictEqual(a, '[data-theme=dark] .rezhim-otcheta .hero-text,[data-theme=dark].rezhim-otcheta .hero-text');
  assert.strictEqual(b, '[data-theme=dark] .report .x');
  assert.strictEqual(c, '[data-theme=dark] .rezhim-otchetax .y');
  // все классы, которые скрипты ставят на <html>, — в списке генератора
  const kornevye = new Set(spisok.split(' '));
  const ist = INDEX + chitat('js/shapka.js') + chitat('js/zhivoj-indeks.js');
  // и все js/*.js: 09.11 js/shablon-pisma.js ставил pismo-js на <html>, а генератор о нём не знал — поля письма в тёмной теме
  // оставались кремовыми. Здесь — только явный documentElement или root = document.documentElement (у «d» в виджетах — свой узел)
  const vse = fs.readdirSync(path.join(K, 'js')).filter((f) => f.endsWith('.js')).map((f) => chitat('js/' + f));
  const izJs = vse.flatMap((t) => [...t.matchAll(/(?:documentElement|(\broot))\.classList\.add\(([^)]*)\)/g)]
    .filter((m) => !m[1] || /\broot\s*=\s*document\.documentElement/.test(t)).flatMap((m) => m[2].match(/['"]([\w-]+)['"]/g) || []))
    .map((x) => x.slice(1, -1));
  assert.ok(izJs.includes('pismo-js'), 'нашли в js/: ' + izJs);
  for (const k of izJs) assert.ok(kornevye.has(k), 'нет в KORNEVYE (js/): ' + k);
  const na = [...ist.matchAll(/(?:documentElement|root|\(document\.documentElement\)|\bd)\.classList\.add\(([^)]*)\)/g)]
    .flatMap((m) => m[1].match(/['"]([\w-]+)['"]/g) || []).map((x) => x.slice(1, -1));
  assert.ok(na.includes('rezhim-otcheta') && na.includes('tema-vt'), 'нашли классы: ' + na);
  for (const k of na) assert.ok(kornevye.has(k), 'нет в KORNEVYE: ' + k);
  // собранный слой: у каждого правила «[data-theme=dark] .<класс html>» есть пара без пробела
  const tema = chitat('css/tema.css');
  for (const m of tema.matchAll(new RegExp('\\[data-theme=dark\\] \\.(' + [...kornevye].join('|') + ')(?![\\w-])([^,{]*)', 'g'))) {
    if (tema.slice(0, m.index).lastIndexOf('/*<avto>*/') < 0) continue; // ручная часть до авто-слоя
    assert.ok(tema.includes('[data-theme=dark].' + m[1] + m[2]), 'нет пары для ' + m[0]);
  }
  assert.ok(tema.includes('[data-theme=dark].rezhim-otcheta .hero-text{background:rgba(10,23,51,0.92)}'));
});
