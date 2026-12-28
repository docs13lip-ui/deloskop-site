/* oglavlenie-kartochki-v1: подсветка текущего раздела в оглавлении карточки /company/.
   Сборка печатает два списка — сбоку на компьютере (.co-og) и строкой под шапкой на телефоне (.co-ogm); без скрипта
   это обычные ссылки на разделы. Скрипт ставит aria-current пункту раздела, который сейчас под шапкой, и в строке
   телефона прокручивает её вбок так, чтобы пункт был виден. Сети нет, целей нет.
   aktivnyj(verhi, porog) — чистая функция, её проверяет tests/oglavlenie_kartochki.test.js.
   svernut-kartochki-v1: длинные разделы свёрнуты в <details class="co-dal">; переход по ссылке на место внутри
   свёрнутого (#якорь) раскрывает его, перед печатью раскрываются все и после печати сворачиваются обратно. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DlkOglavlenieKartochki = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // verhi — верх каждого раздела относительно окна (по порядку страницы); текущий — последний, чей верх выше порога.
  // До первого раздела — -1 (ничего не подсвечиваем).
  function aktivnyj(verhi, porog) {
    var a = -1;
    for (var i = 0; i < (verhi || []).length; i++) {
      if (typeof verhi[i] === 'number' && verhi[i] <= porog) a = i;
    }
    return a;
  }

  // svernut-kartochki-v1: раскрыть все свёрнутые <details> вокруг элемента; вернуть, сколько раскрыто.
  function raskryt(el) {
    var n = 0;
    for (var d = el; d && d.parentNode; d = d.parentNode) {
      if (d.tagName === 'DETAILS' && !d.open) { d.open = true; n++; }
    }
    return n;
  }

  function svertka(doc, win) {
    function poYakoryu() {
      var id = (win.location.hash || '').slice(1), el = null;
      try { el = id && doc.getElementById(decodeURIComponent(id)); } catch (e) { el = null; }
      if (el && raskryt(el)) el.scrollIntoView();
    }
    win.addEventListener('hashchange', poYakoryu);
    poYakoryu();
    var zakryty = [];
    win.addEventListener('beforeprint', function () {
      zakryty = Array.prototype.filter.call(doc.querySelectorAll('details.co-dal'), function (d) { return !d.open; });
      zakryty.forEach(function (d) { d.open = true; });
    });
    win.addEventListener('afterprint', function () { zakryty.forEach(function (d) { d.open = false; }); zakryty = []; });
  }

  // В сводке дата арбитража часто есть только в подсказке ссылки.
  // На телефоне показываем её так же, как на компьютере и в печатной версии.
  function dataSudov(title, text) {
    var m = /·\s*на\s+(\d{2})\.(\d{2})\.(\d{4})\s*$/.exec(title || '');
    if (!m || /\d{2}\.\d{2}\.\d{4}/.test(text)) return null;
    var iso = m[3] + '-' + m[2] + '-' + m[1];
    var d = new Date(iso + 'T00:00:00Z');
    if (!isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return null;
    return iso;
  }

  function pokazatDatySudov(doc) {
    var links = doc.querySelectorAll('.co-itog [data-pm="sudy"] > a[title]');
    Array.prototype.forEach.call(links, function (link) {
      var iso = dataSudov(link.title, link.parentNode.textContent);
      if (!iso) return;
      var stamp = doc.createElement('time');
      stamp.dateTime = iso;
      stamp.className = 'co-src';
      stamp.textContent = 'Арбитраж · сведения на\u00a0' + iso.split('-').reverse().join('.');
      link.parentNode.appendChild(stamp);
    });
  }

  // Одинаковая подсказка для сохранённых карточек и новых страниц.
  // Дату сборки страницы нельзя подставлять вместо даты факта.
  var sovety = {
    "status": [
      "Статус компании влияет на то, кто вправе подписать договор.",
      "До оплаты проверьте статус и полномочия подписанта по свежей выписке из ЕГРЮЛ."
    ],
    "bankrotstvo": [
      "В сообщении о банкротстве важны дата и стадия дела.",
      "До оплаты проверьте последнее сообщение о компании в ЕФРСБ."
    ],
    "address": [
      "Отметка ФНС относится к конкретным сведениям в реестре.",
      "Сверьте с выпиской из ЕГРЮЛ, к какой записи относится отметка."
    ],
    "tax_debt": [
      "После даты, указанной ФНС, сумма могла измениться.",
      "Попросите у компании свежую справку об исполнении обязанности по уплате налогов."
    ],
    "pravonarusheniya": [
      "Для сделки важны обстоятельства нарушения и дата решения.",
      "Уточните у компании, исполнено ли решение налоговой."
    ],
    "sudy": [
      "Сумма иска ещё не означает, что столько придётся заплатить.",
      "Проверьте последнее определение или решение в картотеке арбитражных дел."
    ],
    "fssp": [
      "После даты проверки компания могла погасить долг полностью или частично.",
      "Сверьте сумму и статус производства в банке данных ФССП."
    ],
    "ubytok": [
      "Убыток относится к отчётному периоду. По нему одному трудно судить о сроках поставки.",
      "До аванса уточните, какая часть заказа уже готова к отгрузке."
    ],
    "kapital": [
      "Баланс показывает положение компании на отчётную дату.",
      "До предоплаты запросите у поставщика более свежий баланс."
    ],
    "other": [
      "Сведения могли измениться после проверки.",
      "Сверьте запись с последними данными в реестре."
    ],
    "default": [
      "У компаний с похожими названиями могут быть разные реквизиты.",
      "Сверьте ИНН в счёте и договоре с ИНН в карточке."
    ],
    "nodate": [
      "Без даты нельзя понять, насколько свежи сведения.",
      "До оплаты уточните дату записи в первоисточнике."
    ]
  };

  function istochnik(title, provereno, now) {
    var s = (title || '').replace(/\s+/g, ' ').trim();
    var m = /(?:^| · )на (\d\d)\.(\d\d)\.(\d{4})$/.exec(s);
    var name = (m ? s.slice(0, m.index) : s) || 'Источник не указан';
    var iso = m && m[3] + '-' + m[2] + '-' + m[1];
    var dt = iso && new Date(iso + 'T00:00:00Z');
    var valid = !!dt && isFinite(dt.getTime()) && dt.toISOString().slice(0, 10) === iso;
    var today = new Date((now == null ? Date.now() : now) + 3 * 3600000).toISOString().slice(0, 10);
    var late = valid && (iso > today || (!!provereno && iso > provereno));
    var label = late ? 'Дата требует уточнения' : valid ? 'на ' + m[1] + '.' + m[2] + '.' + m[3] : 'Дата не указана';
    return { estData: valid && !late, pozdnee: late, iso: valid && !late ? iso : null, text: name + ' · ' + label };
  }

  function sovet(key, title, provereno) {
    if (!key) return sovety.default;
    var info = istochnik(title, provereno);
    if (info.pozdnee) return ['Дата сведений требует уточнения.', 'Сверьте дату записи в первоисточнике до оплаты.'];
    if (!info.estData) return sovety.nodate;
    return Object.prototype.hasOwnProperty.call(sovety, key) ? sovety[key] : sovety.other;
  }

  function peredOplatoj(doc) {
    var box = doc.querySelector('section.co-itog');
    if (!box || box.querySelector('.co-shag')) return;
    var list = box.querySelector('.co-itog__f');
    if (!list) return;

    function elem(tag, text, cls) {
      var el = doc.createElement(tag);
      if (text) el.textContent = text;
      if (cls) el.className = cls;
      return el;
    }
    var each = function (nodes, fn) { Array.prototype.forEach.call(nodes, fn); };
    var heading = box.querySelector('.co-itog__s');
    var stamp = box.querySelector('.co-itog__d');
    var date = /(\d\d\.\d\d\.\d{4})$/.exec(words(stamp));
    var count = /по (\d+) проверенн/.exec(words(stamp));
    var checked = date && istochnik('на ' + date[1]);
    var limit = checked && checked.iso;
    var unknown = false, lateKeys = new Set();
    if (checked && checked.pozdnee) stamp.textContent = 'Дата проверки требует уточнения';
    each(list.querySelectorAll('.co-itog__l > a'), function (link) {
      var src = istochnik(link.title, limit);
      if (src.pozdnee) lateKeys.add(link.parentNode.getAttribute('data-pm'));
      link.setAttribute('data-co-source', src.text);
      // Пояснение доступно также при печати и чтении с экрана.
      var note = elem('span', src.text, 'co-fact-date');
      link.parentNode.appendChild(note);
    });
    // В ранних карточках одна и та же строка могла попасть в итог и в «не проверяли».
    // Уточняем только противоречивое сообщение, не выставляем свой балл.
    var reestry = {
      tax_debt: 'Задолженность по налогам', address: 'Отметки о недостоверности',
      pravonarusheniya: 'Налоговые правонарушения', sudy: 'Арбитражные дела, где компания — ответчик',
      fssp: 'Исполнительные производства', bankrotstvo: 'Сообщения о банкротстве компании'
    };
    var unavailable = new Set();
    function words(el) { return (el && el.textContent || '').replace(/\s+/g,' ').trim(); }
    each(doc.querySelectorAll('.fact'), function (row) {
      var val = row.querySelector('.fact__v');
      var source = row.querySelector('.fact__src');
      var asOf = /сведения на (\d\d\.\d\d\.\d{4})\b/i.exec(words(source));
      if (asOf && istochnik('на ' + asOf[1], limit).pozdnee) {
        var field = words(row.firstElementChild);
        Object.keys(reestry).forEach(function (key) { if (reestry[key] === field) lateKeys.add(key); });
        // Сохраняем исходную дату и сумму для сверки, убираем вывод о подтверждении.
        var walk = doc.createTreeWalker(source, 4), node;
        while ((node = walk.nextNode())) node.nodeValue = node.nodeValue.replace(/●?\s*подтверждено источником/i, '');
        source.appendChild(elem('span', ' Дата требует уточнения'));
      }
      if (val && (/^(не проверяли|не проверено|нет данных|—|)$/i.test(words(val)) ||
          /не проверяли/i.test(words(row.querySelector('.fact__src')))))
        unavailable.add(words(row.firstElementChild));
    });
    each(doc.querySelectorAll('.co-itog [data-pm] > a, .pm__k [data-pm] > a'), function (link) {
      var li = link.parentNode, key = li.getAttribute('data-pm'), name = reestry[key];
      var late = lateKeys.has(key) || istochnik(link.title, limit).pozdnee;
      if (!late && (!name || !unavailable.has(name))) return;
      if (late) lateKeys.add(key);
      unknown = true;
      link.textContent = (name || 'Сведения') + ' — нет подтверждения';
      li.classList.remove('co-itog__l--minus', 'co-itog__l--plus');
      li.classList.add('co-unverified');
      var group = li.closest('.pm__k');
      if (group && group.querySelector('h3')) group.querySelector('h3').textContent = 'Что нужно уточнить';
    });
    if (heading && heading.firstChild && heading.firstChild.nodeType === 3) {
      var label = heading.firstChild;
      var important = /^Есть (\d+) существенн\S* минус(?:а|ов)?$/.exec(words(label));
      if (unknown) label.textContent = 'Что известно о компании';
      else if (important) label.textContent = 'Существенных замечаний — ' + important[1];
      else if (words(label) === 'Существенных минусов не нашли')
        label.textContent = 'Существенных замечаний не нашли';
    }
    if (stamp && limit && (count || unknown))
      stamp.textContent = 'Дата проверки ' + date[1] + (count && !unknown ? ' · Источников — ' + count[1] : '');
    else if (stamp && unknown && !(checked && checked.pozdnee))
      stamp.textContent = 'Дата проверки не указана';
    if (unknown) {
      each(doc.querySelectorAll('a[data-og="pm"] .co-og__n, a[data-og="pm"] .co-og__t'), function (el) {
        el.remove();
      });
    }
    var first = list.querySelector('.co-itog__l--minus');
    var a = first && first.querySelector('a');
    var tips = first ? sovet(first.getAttribute('data-pm') || 'other', a && a.title, limit)
                     : lateKeys.size ? ['По этой записи пока рано делать вывод.', 'Сверьте дату записи в первоисточнике до оплаты.']
                     : unknown ? ['По этой записи сведений для вывода пока нет.', 'До оплаты проверьте актуальные данные в реестре.'] : sovety.default;
    var block = elem('div', '', 'co-shag');
    block.appendChild(elem('h3', 'Что уточнить до оплаты'));
    block.appendChild(elem('p', tips[0]));
    var step = elem('p');
    step.appendChild(elem('strong', tips[1]));
    block.appendChild(step);
    list.insertAdjacentElement('afterend', block);
    var report = box.querySelector('[data-goal="kartochka_indeks"]');
    var tail = report && report.nextSibling;
    if (tail && tail.nodeType === 3 && /^\s*\(балл от\s+1 до\s+99 на\s+сегодня\)\s*$/.test(tail.nodeValue))
      tail.nodeValue = '';
    var actions = doc.querySelector('.co-dejstv');
    if (actions && !actions.querySelector('.co-return') && actions.querySelector('[data-cel="kartochka_sled"]') &&
        actions.querySelector('[data-cel="kartochka_sravnit"]')) {
      var note = elem('span', 'Чтобы вернуться к компании, добавьте её в список в кабинете. Для сравнения нужен ИНН второй компании.', 'co-return');
      actions.insertBefore(note, actions.firstChild);
      var other = elem('a', 'Найти другую компанию', 'co-another');
      other.href = '/company/';
      actions.appendChild(other);
    }
  }

  // Доля шкалы только для опубликованного балла. Полнота данных остаётся отдельной величиной.
  function dolyaShkaly(doc) {
    var box = doc.querySelector('section.co-ind[aria-label="Индекс Делоскопа"]');
    if (!box || box.className !== 'co-ind' ||
        box.querySelector('[hidden], [aria-hidden="true"]') || box.closest('[hidden], [aria-hidden="true"]')) return;
    var score = box.querySelector('p.co-ind__n.num');
    var level = box.querySelector('.co-ind__z'), completeness = box.querySelector('.caption');
    if (!score || !level || !completeness || score.children.length !== 1 || !score.querySelector('small')) return;
    var status = box.getAttribute('data-status') || box.getAttribute('data-indeks-status');
    if (status && !/^(?:ok|chislo)$/.test(status)) return;
    if (box.matches('[data-stop], [data-bez-balla]') || box.querySelector('[data-stop], [data-bez-balla]')) return;
    var number = /^([1-9]\d?)\s+из\s+99$/.exec(score.textContent.trim());
    if (!number || !/^Собрано\s+(?:[6-9]\d|100)\s*%\s+данных(?:\s+·\s+как считаем)?$/.test(completeness.textContent.trim())) return;
    if (!/^Индекс Делоскопа · (?:Без серьёзных сигналов|Есть вопросы|Есть серьёзные сигналы|Много признаков риска)$/.test(level.textContent.replace(/\s+/g, ' ').trim())) return;
    box.classList.add('co-ind--percent');
    score.textContent = Math.round(100 * Number(number[1]) / 99) + '%';
    var note = doc.createElement('p');
    note.className = 'co-ind__note';
    note.textContent = 'Процент на шкале Делоскопа не предсказывает, выполнит ли компания договор.';
    var data = doc.createElement('details'), summary = doc.createElement('summary');
    summary.textContent = 'Полнота данных';
    var link = completeness.querySelector('a[href="/indeks/"]');
    if (link) link.textContent = 'Как читать Индекс';
    completeness.parentNode.insertBefore(note, completeness);
    completeness.parentNode.insertBefore(data, completeness);
    data.appendChild(summary);
    data.appendChild(completeness);

    // Убираем только прежний балл из стандартного заголовка карточки.
    var suffix = new RegExp(': Индекс ' + number[1] + '(?=(?:, проверка и риски)? — Делоскоп$)');
    if (suffix.test(doc.title)) doc.title = doc.title.replace(suffix, ': Индекс');
    var og = doc.querySelector('meta[property="og:title"]');
    if (og && suffix.test(og.content)) og.content = og.content.replace(suffix, ': Индекс');
  }

  function zapusk(doc, win) {
    dolyaShkaly(doc);
    peredOplatoj(doc);
    if (!doc.querySelector('.co-itog .co-fact-date, .co-itog [data-co-source]')) pokazatDatySudov(doc);
    svertka(doc, win);
    var nav = doc.querySelector('.co-og') || doc.querySelector('.co-ogm');
    if (!nav) return;
    var ids = Array.prototype.map.call(nav.querySelectorAll('a[data-og]'), function (a) { return a.getAttribute('data-og'); });
    var sek = ids.map(function (id) {
      var h = doc.getElementById(id);
      return h ? (h.closest('section') || h) : null;
    });
    var ssylki = Array.prototype.slice.call(doc.querySelectorAll('.co-og a[data-og], .co-ogm a[data-og]'));
    var stroka = doc.querySelector('.co-ogm__l');
    var tek = null, zhdu = false;
    function porog() {
      var sh = parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--header-h')) || 64;
      var m = doc.querySelector('.co-ogm');
      var mh = m && m.offsetParent !== null ? m.offsetHeight : 0;
      return sh + mh + 24;
    }
    function obnovit() {
      zhdu = false;
      var i = aktivnyj(sek.map(function (s) { return s ? s.getBoundingClientRect().top : null; }), porog());
      var id = i >= 0 ? ids[i] : null;
      if (id === tek) return;
      tek = id;
      ssylki.forEach(function (a) {
        if (a.getAttribute('data-og') === id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      if (stroka && id && stroka.offsetParent !== null) {
        var a = stroka.querySelector('a[data-og="' + id + '"]');
        if (a) {
          var li = a.parentNode, x = li.offsetLeft - (stroka.clientWidth - li.offsetWidth) / 2;
          try { stroka.scrollTo({ left: Math.max(0, x), behavior: win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); } catch (e) { stroka.scrollLeft = Math.max(0, x); }
        }
      }
    }
    function nado() { if (!zhdu) { zhdu = true; (win.requestAnimationFrame || setTimeout)(obnovit); } }
    win.addEventListener('scroll', nado, { passive: true });
    win.addEventListener('resize', nado);
    obnovit();
  }

  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { zapusk(document, window); });
    else zapusk(document, window);
  }

  return { istochnik: istochnik, sovet: sovet, aktivnyj: aktivnyj, raskryt: raskryt, dataSudov: dataSudov };
});
