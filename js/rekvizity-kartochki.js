/* rekvizity-kartochki-v1: кнопка «Скопировать реквизиты» на карточке /company/.
   Сборка печатает блок «Реквизиты» (<section class="co-rekv">) и кнопку с hidden: без скрипта кнопки нет,
   строки выделяются вручную. Текст для буфера — из строк самой страницы («Подпись: значение»), строка
   «Руководитель и участники» (data-rk-bez) не копируется; в конце — источник и дата. Сети нет.
   tekst(dl, istochnik) — чистая функция, её проверяет tests/rekvizity_kartochki.test.js. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DlkRekvKartochki = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function chist(s) { return String(s == null ? '' : s).replace(/[\s ]+/g, ' ').trim(); }

  // stroki: [[подпись, значение, bez]] — bez = true у строк, которые не копируем
  function tekst(stroki, istochnik) {
    var t = (stroki || []).filter(function (x) { return x && !x[2] && chist(x[0]) && chist(x[1]); })
      .map(function (x) { return chist(x[0]) + ': ' + chist(x[1]); });
    if (!t.length) return '';
    var ist = chist(istochnik);
    return t.join('\n') + '\nИсточник: ' + (ist ? ist.replace(' · сведения на ', ', сведения на ') : 'ЕГРЮЛ') + ' (deloskop.ru)';
  }

  // Список хранит только выбранные юрлица на время работы во вкладке.
  // /sravnit/ использует этот же код чтения и записи.
  var LIST_KEY = 'dlk_postavshchiki_v1', MAX_LIST = 5;
  var FIELDS = { inn: 10, path: 240, name: 240, status: 100, region: 120, checked: 10,
    revenue: 60, year: 4, debt: 60, debtDate: 10 };
  var DATE = /^\d{2}\.\d{2}\.\d{4}$/;

  function itemOf(x) {
    if (!x || typeof x !== 'object') return null;
    var obj = {};
    for (var k in FIELDS) {
      if (typeof x[k] !== 'string' || x[k].length > FIELDS[k] || /[<>]/.test(x[k])) return null;
      obj[k] = chist(x[k]);
    }
    if (!obj.name || !/^\d{10}$/.test(obj.inn) ||
        !/^\/company\/\d{10}-[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(obj.path) ||
        obj.path.slice(9, 19) !== obj.inn) return null;
    if ((obj.checked && !DATE.test(obj.checked)) || (obj.debtDate && !DATE.test(obj.debtDate)) ||
        (obj.year && !/^\d{4}$/.test(obj.year))) return null;
    return obj;
  }

  function checkedList(xs) {
    if (!Array.isArray(xs) || xs.length > MAX_LIST) return null;
    var items = [], seen = {};
    for (var i = 0; i < xs.length; i++) {
      var item = itemOf(xs[i]);
      if (!item || seen[item.inn]) return null;
      seen[item.inn] = true;
      items.push(item);
    }
    return items;
  }

  function readList(w) {
    try {
      var raw = w.sessionStorage.getItem(LIST_KEY);
      if (!raw || raw.length > 16384) return [];
      return checkedList(JSON.parse(raw)) || [];
    } catch (e) { return []; }
  }

  function saveList(w, xs) {
    try {
      var items = checkedList(xs);
      if (!items) return false;
      if (items.length) w.sessionStorage.setItem(LIST_KEY, JSON.stringify(items));
      else w.sessionStorage.removeItem(LIST_KEY);
      return true;
    } catch (e) { return false; }
  }

  function content(el, sel) {
    var child = el.querySelector(sel);
    return child ? chist(child.textContent) : '';
  }

  function cardItem(doc) {
    // Регион берём из ЕГРЮЛ. В подзаголовке на его месте может быть город.
    var org;
    try {
      var graph = JSON.parse(content(doc, 'script[type="application/ld+json"]'))['@graph'];
      org = graph.filter(function (x) { return x['@type'] === 'Organization'; })[0];
    } catch (e) { return null; }
    if (!org || !org.taxID || !org.name) return null;
    var checked = /проверено (\d{2}\.\d{2}\.\d{4})/.exec(content(doc, '.co-itog__d'));
    var data = {
      inn: org.taxID, name: org.name, path: doc.defaultView.location.pathname,
      region: (org.address && org.address.addressRegion) || '',
      status: content(doc, '.co-head .co-sub').split(' · ')[0], checked: checked ? checked[1] : '',
      revenue: '', year: '', debt: '', debtDate: ''
    };
    // Берём сумму и её дату из одной строки. Дата обновления страницы их не заменяет.
    Array.prototype.forEach.call(doc.querySelectorAll('[aria-labelledby="reestry"] .fact'), function (row) {
      var label = content(row, 'span'), year = /^Выручка за (\d{4})$/.exec(label);
      if (year) {
        data.year = year[1];
        data.revenue = content(row, '.fact__v');
      }
      if (label === 'Задолженность по налогам') {
        var date = /сведения на (\d{2}\.\d{2}\.\d{4})/.exec(content(row, '.fact__src'));
        data.debtDate = date ? date[1] : '';
        data.debt = content(row, '.fact__v');
      }
    });
    return itemOf(data);
  }

  function listControl(doc) {
    var head = doc.querySelector('.co-head');
    if (!head || head.querySelector('.co-list')) return;
    var w = doc.defaultView, company = cardItem(doc);
    if (!company) return;
    var bar = doc.createElement('div'), button = doc.createElement('button'),
      link = doc.createElement('a'), note = doc.createElement('span');
    bar.className = 'co-list';
    button.className = 'co-list-btn'; button.type = 'button';
    link.className = 'co-list-link'; link.href = '/sravnit/';
    note.className = 'co-list-note'; note.id = 'co-list-note'; note.setAttribute('role', 'status');
    button.setAttribute('aria-describedby', note.id);
    bar.appendChild(button); bar.appendChild(link); bar.appendChild(note);
    head.insertBefore(bar, head.querySelector('.co-itog') || head.querySelector('.co-act'));
    function other(x) { return x.inn !== company.inn; }
    function render(message) {
      var items = readList(w), n = items.length, added = !items.every(other);
      button.textContent = added ? 'Убрать из списка' : 'В список поставщиков';
      button.classList.toggle('co-list-btn--added', added);
      link.hidden = !n;
      link.textContent = 'Открыть список (' + n + ' из ' + MAX_LIST + ')';
      note.textContent = message || (n === MAX_LIST && !added ? 'Уже 5 компаний. Уберите одну из списка, чтобы добавить другую.' :
        'Только в этой вкладке. Проверки не расходуются.');
    }
    button.addEventListener('click', function () {
      var items = readList(w), rest = items.filter(other), adding = rest.length === items.length;
      if (adding && rest.length >= MAX_LIST) {
        render('Список заполнен. Откройте его и уберите одну из пяти компаний.');
        return;
      }
      if (adding) rest.push(company);
      if (!saveList(w, rest)) {
        render('Не удалось изменить список. Проверьте разрешение на хранение данных в браузере.');
        return;
      }
      if (adding) { try { if (w.dlkGoal) w.dlkGoal('kartochka_v_spisok'); } catch (e) {} }
      render(adding ? 'Компания добавлена. Список доступен в этой вкладке без расхода проверок.' :
        'Компания убрана из списка. Проверки не потрачены.');
    });
    w.addEventListener('pageshow', function (e) { if (e.persisted) render(); });
    render();
  }

  function zapusk(doc) {
    // kartochka-dejstviya-v1: цели Метрики у «Следить» и «Сравнить» (data-cel) — до кнопки реквизитов, она может отсутствовать
    Array.prototype.forEach.call(doc.querySelectorAll('.co-dejstv [data-cel]'), function (a) {
      a.addEventListener('click', function () { try { if (self.dlkGoal) self.dlkGoal(a.getAttribute('data-cel')); } catch (e) {} });
    });
    listControl(doc);
    // Таблица и статический график остаются доступными без скрипта.
    if (doc.querySelector('svg.co-chart') && !doc.querySelector('script[src="/js/finansy-kartochki.js"]')) {
      var chart = doc.createElement('script');
      chart.src = '/js/finansy-kartochki.js';
      doc.head.appendChild(chart);
    }
    var sek = doc.querySelector('.co-rekv'), k = sek && sek.querySelector('[data-rk-kop]');
    if (!k) return;
    var ok = sek.querySelector('.co-rekv__ok'), src = sek.querySelector('.co-src');
    var stroki = Array.prototype.map.call(sek.querySelectorAll('.co-rekv__s'), function (s) {
      var dt = s.querySelector('dt'), dd = s.querySelector('dd');
      return [dt ? dt.textContent : '', dd ? dd.textContent : '', s.hasAttribute('data-rk-bez')];
    });
    var txt = tekst(stroki, src ? src.textContent : '');
    if (!txt) return;
    k.hidden = false;
    var skazat = function (s) { if (ok) { ok.textContent = s; setTimeout(function () { ok.textContent = ''; }, 2500); } };
    var ruchnoj = function () {
      try {
        var a = doc.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
        doc.body.appendChild(a); a.select(); var y = doc.execCommand('copy'); doc.body.removeChild(a);
        skazat(y ? 'Скопировано' : 'Не удалось скопировать — выделите строки вручную');
      } catch (e) { skazat('Не удалось скопировать — выделите строки вручную'); }
    };
    k.addEventListener('click', function () {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { skazat('Скопировано'); }, ruchnoj);
        else ruchnoj();
      } catch (e) { ruchnoj(); }
      try { if (self.dlkGoal) self.dlkGoal('kartochka_rekv_kopiya'); } catch (e) {}
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { zapusk(document); });
    else zapusk(document);
  }

  return { tekst: tekst, cardItem: cardItem, readList: readList, saveList: saveList };
});
