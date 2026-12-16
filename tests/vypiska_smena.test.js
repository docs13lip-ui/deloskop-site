/* node --test tests/vypiska_smena.test.js — локальная проверка страницы на вымышленных данных */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../kontragenty-iz-vypiski/engine.js');
const read = file => fs.readFileSync(path.join(__dirname, '../kontragenty-iz-vypiski', file), 'utf8');
const inline = [...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => m[1]).find(src => src.includes('window.__kontr='));
const A = '0012345673', B = '0012345680';
const settle = () => new Promise(resolve => setImmediate(resolve));
function pending() {
  let yes, no;
  const promise = new Promise((resolve, reject) => { yes = resolve; no = reject; });
  return { promise, yes, no };
}
function bytes(inn) {
  const lines = ['1CClientBankExchange'];
  if (inn) lines.push('РасчСчет=40702810900000000001', 'СекцияДокумент=Платежное поручение',
    'Номер=1', 'Дата=01.12.2026', 'Сумма=10000.00', 'ПлательщикСчет=40702810900000000001',
    'ПлательщикИНН=7700000016', 'ПолучательСчет=40702810100000000011', 'ПолучательИНН=' + inn,
    'Получатель1=ООО Макет', 'ДатаСписано=01.12.2026', 'НазначениеПлатежа=Оплата за сырьё',
    'КонецДокумента', 'КонецФайла');
  return new TextEncoder().encode(lines.join('\n')).buffer;
}
function view() {
  const calls = [];
  const controls = {};
  const el = () => ({
    dataset: {}, children: [], textContent: '', hidden: false,
    appendChild(n) { this.children.push(n); }, setAttribute() {}, addEventListener() {},
    scrollIntoView() {}, querySelector() { return {scrollIntoView() {}}; }
  });
  for (const id of ['regime', 'demo', 'out', 'msg', 'file', 'drop']) controls[id] = el();
  const { out, file, demo, regime, msg } = controls;
  out.hidden = true;
  Object.defineProperty(out, 'innerHTML', {
    set(html) {
      this.html = html;
      controls.check = html.includes('id="check"') ? el() : null;
    },
    get() { return this.html; }
  });
  const window = { DeloVypiska:E };
  vm.runInNewContext(inline, {
    document: { getElementById: id => controls[id], createElement: el },
    window, location: { hostname:'deloskop.ru' },
    fetch(url, opts) {
      const job = pending();
      calls.push({ ...job, body: JSON.parse(opts.body),
        reply(inn) { job.yes({status:200,json:async()=>({ items:[{inn,risk_level:'high'}] })}); }
      });
      return job.promise;
    }
  });
  function upload() {
    const job = pending();
    file.files = [{ arrayBuffer: () => job.promise }];
    file.onchange();
    return { finish(inn) { job.yes(bytes(inn)); }, fail:job.no };
  }
  async function load(inn) { upload().finish(inn); await settle(); }
  function check() { controls.check.onclick(); return calls.at(-1); }
  return { out, msg, state:window.__kontr.state, calls, controls, upload, load, check,
    example:demo.onclick, switchMode:() => regime.children[1].onclick() };
}

test('Смена режима после пустого файла не возвращает пример', async () => {
  const v = view();
  v.example(); await v.load(null); v.switchMode();
  assert.match(v.msg.textContent, /Не нашли платежей/);
  assert.equal(v.out.hidden, true);
  assert.equal(v.state.parsed, null);
  assert.equal(v.state.res, null);
});

test('При новой загрузке сразу скрываем старые суммы, в том числе при ошибке чтения', async () => {
  const v = view();
  await v.load(A); const next = v.upload();
  assert.equal(v.out.hidden, true);
  next.fail(new Error()); await settle(); v.switchMode();
  assert.match(v.msg.textContent, /Не получилось прочитать/);
  assert.equal(v.out.hidden, true);
});

test('Из двух файлов, выбранных по очереди, действует последний', async () => {
  const v = view(), old = v.upload();
  await v.load(B); old.finish(A); await settle();
  assert.equal(v.state.res.suppliers[0].inn, B);
  assert.deepEqual(v.check().body, {inns:[B]});
});

test('Позднее чтение файла не подменяет выбранный пример', async () => {
  const v = view(), old = v.upload();
  v.example(); old.finish(A); await settle();
  assert.equal(v.state.demo, true);
  assert.equal(v.controls.check, null);
});

test('Ответ по предыдущим получателям не переходит в новую выписку', async () => {
  const v = view();
  await v.load(A); const old = v.check();
  await v.load(B); const current = v.check();
  current.reply(B); await settle(); old.reply(A); await settle();
  assert.deepEqual(Object.keys(v.state.risk), [B]);
});

test('Ошибка старого запроса не удаляет сообщение о нераспознанном файле', async () => {
  const v = view();
  await v.load(A); const old = v.check(); await v.load(null);
  old.no(new Error()); await settle();
  assert.match(v.msg.textContent, /Не нашли платежей/);
});

test('При смене режима та же проверка продолжается. При сбое можно повторить', async () => {
  const v = view();
  await v.load(A); const old = v.check(); v.switchMode();
  assert.equal(v.controls.check.disabled, true);
  old.no(new Error()); await settle();
  assert.equal(v.controls.check.disabled, false);
  assert.match(v.msg.textContent, /Нет связи/);
  v.check().reply(A); await settle();
  assert.equal(v.msg.textContent, '');
  assert.equal(v.state.risk[A], 'high');
});

test('Поздний ответ по флагу финцентра не добавляет прежний блок к новому результату', async () => {
  const flag = pending();
  const sandbox = {self:{DeloVypiska:E}, fetch:()=>flag.promise};
  vm.runInNewContext(read('fincentr.js'), sandbox);
  const out = { firstElementChild:{}, querySelector(){return null;}, querySelectorAll(){return [];},
    insertAdjacentHTML(){this.inserted=true;} };
  const parsed = [E.parse(E.decode(bytes(A)))];
  const pendingRender = sandbox.self.DeloFincentr.pokazat(out, parsed, E.analyze(parsed,{regime:'osn'}));
  out.firstElementChild = {};
  flag.yes({ok:true,json:async()=>({vklyuchen:true})});
  assert.equal(await pendingRender, false);
  assert.ok(!out.inserted);
});
