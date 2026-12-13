// Сравнение на странице. Два запроса только после явного действия, сеть и таймеры подменены.
const test = require('node:test');
const assert = require('node:assert/strict');
global.self = global;
global.DlkInn = require('../js/inn.js');
const S = require('../js/sravnenie.js');

const A = '7736050003', B = '7707083893', C = '5047133372';
const zhdat = () => new Promise(resolve => setImmediate(resolve));

function stranica(search = '?a=' + A + '&b=' + B) {
  const timers = new Map(), zaprosy = [], celi = [], adres = [];
  class Uzel extends EventTarget {
    constructor() {
      super();
      this.value = this.innerHTML = '';
      this.attrs = new Map();
      this.classList = new Set();
      this.classList.remove = this.classList.delete;
      this.classList.contains = this.classList.has;
    }
    set textContent(t) { this.text = t; this.children = []; }
    get textContent() { return this.text; }
    appendChild(n) { this.children.push(n); }
    setAttribute(k, v) { this.attrs.set(k, v); }
    removeAttribute(k) { this.attrs.delete(k); }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    focus() { doc.activeElement = this; }
  }
  const forma = new Uzel(), a = new Uzel(), b = new Uzel(), note = new Uzel(), out = new Uzel(), start = new Uzel();
  note.textContent = S.DVE;
  start.textContent = 'Сравнить · 2 проверки';
  const uzly = { 'sv-a': a, 'sv-b': b, 'sv-forma': forma, 'sv-out': out, 'sv-submit': start, 'sv-note': note };
  const w = {
    URLSearchParams, AbortController, Event, DlkInn: global.DlkInn,
    location: { hostname: 'deloskop.ru', search },
    history: { replaceState: (s, t, url) => adres.push(url) },
    dlkGoal: c => celi.push(c),
    setTimeout(f, ms) { timers.set(f, ms); return f; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, opt) {
      return new Promise((resolve, reject) => {
        const inn = new URL(url).searchParams.get('q');
        zaprosy.push({
          inn, signal: opt.signal, reject,
          otvet(status = 200, json = () => Promise.resolve({company: {inn}})) {
            resolve({ status, ok: status === 200, json });
          }
        });
      });
    }
  };
  const doc = { defaultView: w, getElementById: id => uzly[id], createElement: () => new Uzel(), createTextNode: t => t };
  S.mount(doc);
  return {
    a, b, note, out, start, w, doc, celi, zaprosy, adres,
    submit() { assert.equal(forma.dispatchEvent(new Event('submit', { cancelable: true })), false); },
    vvod(pole, value) { pole.value = value; pole.dispatchEvent(new Event('input', { bubbles: true })); },
    vstavit(pole, value) {
      const e = new Event('paste', { cancelable: true });
      e.clipboardData = { getData: () => value };
      assert.equal(pole.dispatchEvent(e), false);
    },
    async tik(ms) {
      await zhdat();
      for (const [fn, delay] of [...timers]) {
        if (delay <= ms) { timers.delete(fn); fn(); }
      }
      await zhdat();
    }
  };
}

test('ссылка только заполняет форму, одна компания переводит фокус в пустое поле', async () => {
  const s = stranica();
  await s.tik(S.SROK_MS);
  assert.deepEqual([s.a.value, s.b.value], [A, B]);
  assert.match(s.note.textContent, /из ссылки/);
  assert.ok(s.note.textContent.includes(S.DVE));
  assert.deepEqual([s.zaprosy, s.celi, s.adres], [[], [], []]);
  for (const [name, next] of [['a', 'b'], ['b', 'a']]) {
    const p = stranica('?' + name + '=' + A);
    assert.equal(p.doc.activeElement, p[next]);
    assert.equal(p.zaprosy.length, 0);
  }
});

test('нет запросов для ИП, дубля и опечатки, ошибка у нужного поля', () => {
  const s = stranica();
  for (const [pole, x] of [[s.a, '500100732259'], [s.b, A], [s.b, '7707083890'], [s.a, '']]) {
    s.vvod(s.a, A);
    s.vvod(s.b, B);
    s.vvod(pole, x);
    s.submit();
    assert.equal(s.doc.activeElement, pole);
    assert.equal(pole.attrs.get('aria-invalid'), 'true');
    s.vvod(pole, C);
    assert.ok(!pole.attrs.has('aria-invalid'));
  }
  assert.equal(s.zaprosy.length, 0);
});

test('вставка ИНН с КПП, ИП не обрезается, два номера не превращаются в один', () => {
  const s = stranica('');
  s.vstavit(s.a, 'ИНН/КПП ' + A + '/770701001');
  assert.equal(s.a.value, A);
  s.vstavit(s.b, 'ИНН 500100732259');
  assert.equal(s.b.value, '500100732259');
  s.submit();
  assert.equal(s.note.textContent, S.IP_TEKST);
  s.vstavit(s.b, A + ' ' + B);
  assert.equal(s.b.value, '');
  assert.match(s.note.textContent, /один ИНН/);
  s.submit();
  assert.equal(s.zaprosy.length, 0);
});

test('один submit на пару до завершения методики, только потом ссылка на результат', async () => {
  const s = stranica();
  let gotovo;
  s.w.IndeksOtvet = { gotovo(fn) { gotovo = fn; } };
  s.submit(); s.submit();
  assert.equal(s.start.disabled, true);
  assert.equal(s.out.attrs.get('aria-busy'), 'true');
  s.zaprosy.forEach(r => r.otvet());
  await zhdat();
  s.submit();
  assert.deepEqual(s.zaprosy.map(r => r.inn), [A, B]);
  assert.deepEqual(s.celi, ['sravnit_start']);
  assert.deepEqual(s.adres, []);
  gotovo(); await zhdat();
  assert.equal(s.start.disabled, false);
  assert.ok(!s.out.attrs.has('aria-busy'));
  assert.match(s.out.innerHTML, /<table/);
  assert.deepEqual(s.adres, ['/sravnit/?a=' + A + '&b=' + B]);
  assert.deepEqual(s.celi, ['sravnit_start', 'sravnit_gotovo']);
  s.vvod(s.b, C);
  assert.equal(s.out.innerHTML, '');
});

test('редактирование отменяет запросы, старый ответ не заменит новый', async () => {
  const s = stranica();
  s.submit();
  s.vvod(s.b, C);
  assert.ok(s.zaprosy.every(r => r.signal.aborted));
  assert.equal(s.start.disabled, false);
  s.submit();
  s.zaprosy.slice(2).forEach(r => r.otvet());
  await zhdat();
  s.zaprosy.slice(0, 2).forEach(r => r.otvet());
  await s.tik(S.SROK_MS);
  assert.ok(s.out.innerHTML.includes(C));
  assert.ok(!s.out.innerHTML.includes(B));
  assert.deepEqual(s.adres, ['/sravnit/', '/sravnit/?a=' + A + '&b=' + C]);
  assert.deepEqual(s.celi, ['sravnit_start', 'sravnit_start', 'sravnit_gotovo']);
});

test('изменение во время расчёта Индекса отменяет и отложенную отрисовку', async () => {
  const s = stranica();
  let gotovo;
  s.w.IndeksOtvet = { gotovo(fn) { gotovo = fn; } };
  s.submit();
  s.zaprosy.forEach(r => r.otvet());
  await zhdat();
  s.vvod(s.a, C);
  gotovo(); await zhdat();
  assert.equal(s.out.innerHTML, '');
  assert.equal(s.start.disabled, false);
  assert.deepEqual(s.adres, ['/sravnit/']);
  assert.deepEqual(s.celi, ['sravnit_start']);
});

test('обрыв связи и 502 не тратят третью проверку, повтор ручной и с ценой', async () => {
  const s = stranica();
  s.submit();
  s.zaprosy[0].reject(new Error('offline'));
  s.zaprosy[1].otvet(502);
  await s.tik(2000);
  assert.equal(s.zaprosy.length, 2);
  assert.equal(s.start.disabled, false);
  const retry = s.note.children[1];
  assert.match(retry.textContent, /Сравнить ещё раз · 2\sпроверки/);
  retry.dispatchEvent(new Event('click')); s.submit();
  assert.deepEqual(s.zaprosy.map(r => r.inn), [A, B, A, B]);
  s.zaprosy.slice(2).forEach(r => r.otvet());
  await zhdat();
  assert.equal(s.start.disabled, false);
  assert.match(s.out.innerHTML, /<table/);
});

test('тайм-аут заголовков и тела ответа освобождает кнопку даже без AbortController', async () => {
  const s = stranica();
  delete s.w.AbortController;
  s.submit();
  s.zaprosy[1].otvet(200, () => new Promise(() => {}));
  await s.tik(S.SROK_MS);
  assert.equal(s.start.disabled, false);
  assert.ok(!s.out.attrs.has('aria-busy'));
  assert.match(s.note.textContent, /40\sсекунд/);
  assert.equal(s.zaprosy.length, 2);
  assert.equal(s.out.innerHTML, '');
});

test('лимит 429 завершает ожидание без ручного повтора', async () => {
  const s = stranica();
  s.submit();
  s.zaprosy[0].otvet(429);
  s.zaprosy[1].otvet();
  await zhdat();
  assert.equal(s.start.disabled, false);
  assert.match(s.note.textContent, /проверки закончились/);
  assert.equal(s.note.children.length, 0);
  assert.equal(s.zaprosy.length, 2);
});

test('изменение ИНН убирает предыдущую пару из ссылки, сохраняя другие параметры', () => {
  const s = stranica('?a=' + A + '&b=' + B + '&from=company');
  s.vvod(s.b, C);
  assert.deepEqual(s.adres, ['/sravnit/?from=company']);
  assert.equal(s.zaprosy.length, 0);
});
