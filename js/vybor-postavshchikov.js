/* Выбор поставщиков из уже открытых карточек. Сама проверка остаётся в sravnenie.js.
   Здесь нет запросов, сохранения форм и передачи данных в аналитику. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root.document) {
    var start = function () { api.mount(root.document, root.DlkRekvKartochki); };
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var NONE = 'Нет сведений';
  var YEARS = 'Выручка указана за разные годы. Для прямого сравнения запросите отчётность за один и тот же год.';

  function differentYears(items) {
    var year;
    return items.some(function (item) {
      if (!item.year || !item.revenue) return false;
      if (!year) year = item.year;
      return year !== item.year;
    });
  }

  function period(value, date, prefix) {
    if (!date) return value ? 'Дата не указана' : '';
    return prefix + date;
  }

  function summary(items) {
    var parts = ['Список поставщиков · Делоскоп'];
    if (differentYears(items)) parts.push(YEARS);
    items.forEach(function (item) {
      parts.push([
        item.name + ' · ИНН ' + item.inn,
        [item.status || NONE, item.region].filter(Boolean).join(' · '),
        'Выручка (ГИР БО) — ' + (item.revenue || NONE) + ' ' + period(item.revenue, item.year, 'за '),
        'Налоговая задолженность (ФНС) — ' + (item.debt || NONE) + ' ' + period(item.debt, item.debtDate, 'на '),
        'Дата проверки карточки — ' + (item.checked || 'не указана'),
        'https://deloskop.ru' + item.path
      ].join('\n'));
    });
    parts.push('Сведения приведены на даты источников. Перед оплатой сверьте изменения.');
    return parts.join('\n\n');
  }

  // Кнопка не заменяет введённый вручную ИНН без явного снятия выбора.
  function target(values, inn) {
    var current = values.indexOf(inn);
    return current === -1 ? values.indexOf('') : current;
  }

  function mount(doc, store) {
    var section = doc.getElementById('sv-list');
    if (!section || !store || !store.readList) return;
    var w = doc.defaultView, items = [], buttons = [];
    var fields = ['sv-a', 'sv-b'].map(function (id) { return doc.getElementById(id); });
    var labels = ['sv-company-a', 'sv-company-b'].map(function (id) { return doc.getElementById(id); });
    var rowBox = doc.getElementById('sv-items'), message = doc.getElementById('sv-list-msg');
    var directory = doc.getElementById('sv-directory'), copy = doc.getElementById('sv-copy');
    var years = doc.getElementById('sv-years');
    function node(tag, cls, text) {
      var element = doc.createElement(tag);
      if (cls) element.className = cls;
      if (text) element.textContent = text;
      return element;
    }
    function values() {
      return fields.map(function (f) { return f.value.replace(/\D/g, ''); });
    }
    function setField(index, value) {
      fields[index].value = value;
      fields[index].dispatchEvent(new w.Event('input', { bubbles: true }));
    }
    function sync() {
      var pair = values();
      message.textContent = '';
      labels.forEach(function (label, i) {
        var item = items.find(function (x) { return x.inn === pair[i]; });
        label.textContent = item ? item.name : '';
      });
      buttons.forEach(function (button, i) {
        var slot = pair.indexOf(items[i].inn), on = slot !== -1;
        button.textContent = on ? 'В паре · ' + (slot + 1) : 'В пару';
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', (on ? 'Убрать из пары ' : 'В пару ') + items[i].name);
        button.closest('tr').classList.toggle('sv-picked', on);
      });
    }
    function pick(item) {
      var pair = values(), slot = target(pair, item.inn);
      if (slot < 0) {
        message.textContent = 'Оба поля заполнены. Уберите компанию из пары или очистите один ИНН.';
        return;
      }
      var remove = pair[slot] === item.inn;
      setField(slot, remove ? '' : item.inn);
      message.textContent = remove ? 'Компания убрана из пары.' :
        (values().every(Boolean) ? 'Пара выбрана. Проверьте ИНН и нажмите «Сравнить».' : 'Выберите вторую компанию или введите её ИНН.');
    }
    function removeItem(item, index) {
      var rest = items.filter(function (x) { return x.inn !== item.inn; });
      if (!store.saveList(w, rest)) {
        message.textContent = 'Не удалось сохранить изменение в этой вкладке.';
        return;
      }
      values().forEach(function (v, i) { if (v === item.inn) setField(i, ''); });
      draw();
      if (items.length) {
        rowBox.querySelectorAll('.sv-delete')[Math.min(index, items.length - 1)].focus();
        message.textContent = 'Из списка удалено «' + item.name + '».';
      } else {
        directory.querySelector('a').focus();
      }
    }
    function cell(row, label, value, sub) {
      var td = node('td');
      td.setAttribute('data-label', label);
      td.appendChild(node('span', value ? '' : 'sv-none', value || NONE));
      if (sub) td.appendChild(node('small', '', sub));
      row.appendChild(td);
    }
    function draw() {
      items = store.readList(w);
      buttons = [];
      section.hidden = !items.length;
      directory.hidden = !!items.length;
      rowBox.textContent = '';
      if (!items.length) { sync(); return; }
      doc.getElementById('sv-count').textContent = items.length + ' из 5';
      years.hidden = !differentYears(items);
      years.textContent = years.hidden ? '' : YEARS;
      var table = node('table', 'sv-matrix');
      table.setAttribute('aria-labelledby', 'sv-list-title');
      var head = table.createTHead().insertRow();
      ['Организация', 'Статус', 'Выручка', 'Долг по налогам', 'Выбор пары'].forEach(function (title) {
        var th = node('th', '', title); th.scope = 'col'; head.appendChild(th);
      });
      var body = table.createTBody();
      items.forEach(function (x, i) {
        var row = body.insertRow(), name = node('th'), link = node('a', '', x.name);
        name.scope = 'row';
        link.setAttribute('href', x.path);
        name.appendChild(link);
        name.appendChild(node('small', '', ['ИНН ' + x.inn, x.region].filter(Boolean).join(' · ')));
        row.appendChild(name);
        cell(row, 'Статус', x.status, x.checked ? 'Проверено ' + x.checked : 'Дата проверки не указана');
        cell(row, 'Выручка', x.revenue, period(x.revenue, x.year, 'ГИР БО · '));
        cell(row, 'Долг по налогам', x.debt, period(x.debt, x.debtDate, 'ФНС · '));
        var actions = node('td'), tray = node('div', 'sv-row-tools');
        var button = node('button', 'sv-pick'), remove = node('button', 'sv-delete', '×');
        button.type = remove.type = 'button';
        remove.title = 'Убрать из списка';
        remove.setAttribute('aria-label', 'Убрать из списка ' + x.name);
        button.addEventListener('click', function () { pick(x); });
        remove.addEventListener('click', function () { removeItem(x, i); });
        buttons.push(button);
        tray.appendChild(button); tray.appendChild(remove);
        actions.appendChild(tray); row.appendChild(actions);
      });
      rowBox.appendChild(table);
      sync();
    }
    fields.forEach(function (f) { f.addEventListener('input', sync); });
    copy.addEventListener('click', function () {
      var text = summary(items);
      function manual() {
        var area = node('textarea', 'sv-manual');
        area.setAttribute('aria-label', 'Список для копирования');
        area.readOnly = true; area.value = text;
        message.textContent = 'Выделенный текст можно скопировать вручную.';
        message.appendChild(area); area.focus(); area.select();
      }
      try {
        w.navigator.clipboard.writeText(text).then(function () {
          message.textContent = 'Список со ссылками на карточки скопирован.';
        }, manual);
      } catch (e) { manual(); }
    });
    w.addEventListener('pageshow', function (e) { if (e.persisted) draw(); });
    draw();
  }
  return { mount: mount, summary: summary, differentYears: differentYears, target: target };
});
