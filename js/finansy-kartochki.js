/* Сравнение отчётных лет на /company/. Единственный источник — видимая таблица
   этой карточки. Из округлённых сумм не вычисляем проценты или оценку риска. */
(function () {
  'use strict';
  function clean(value) { return String(value).replace(/\s+/g, ' ').trim(); }

  function amount(cell) {
    var text = clean(cell);
    var m = /^(убыток )?(\d+(?:,\d+)?) (тыс\. |млн |млрд |трлн )?₽$/.exec(text);
    if (!m) return null;
    var factors = { 'тыс. ': 1e3, 'млн ': 1e6, 'млрд ': 1e9, 'трлн ': 1e12 };
    var value = Number(m[2].replace(',', '.')) * (m[3] ? factors[m[3]] : 1);
    if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER || (m[1] && value === 0)) return null;
    return { value: m[1] ? -value : value, label: text };
  }

  function series(rows) {
    if (rows.length < 2 || rows.length > 10) return null;
    var years = new Set(), data = [];
    for (var cells of rows) {
      var year = clean(cells[0]);
      if (cells.length !== 3 || !/^(?:19|20)\d\d$/.test(year) || years.has(year)) return null;
      var revenue = amount(cells[1]), profit = amount(cells[2]);
      if (!revenue || !profit || revenue.value < 0) return null;
      years.add(year);
      data.push({year: year, revenue: revenue, profit: profit});
    }
    return data.sort(function (a,b) { return a.year - b.year; });
  }

  // Годы без отчёта занимают место на оси, но не участвуют в расчёте.
  function timeline(data) {
    var first = Number(data[0].year), last = Number(data[data.length - 1].year);
    if (last - first >= 10) return null;
    return Array.from({length: last - first + 1}, function (_, i) {
      var year = String(first + i);
      return { year: year, index: data.findIndex(row => row.year === year) };
    });
  }

  function metrics(key) { return key === 'both' ? ['revenue', 'profit'] : [key]; }

  function scale(data, key) {
    // Общая ось. В режиме «Вместе» идут выручка и результат каждого года по очереди.
    var keys = metrics(key);
    var values = data.flatMap(row => keys.map(k => row[k].value));
    var high = Math.max(0, ...values), low = Math.min(0, ...values);
    var span = high - low || 1;
    return { zero: 100 * high / span, heights: values.map(function (x) { return 100 * Math.abs(x) / span; }) };
  }

  function start(doc) {
    var section = doc.querySelector('.co-sec[aria-labelledby="fin"]');
    if (!section || section.querySelector('.co-years')) return;
    var old = section.querySelector('svg.co-chart'), table = section.querySelector('details table');
    if (!old || !table || !table.tHead || table.tBodies.length !== 1) return;
    var labels = Array.from(table.tHead.querySelectorAll('th'), el => clean(el.textContent));
    if (labels.join('|') !== 'Год|Выручка|Чистая прибыль') return;
    var data = series(Array.from(table.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent)));
    var slots = data && timeline(data);
    if (!slots) return;

    function el(parent, tag, klass, text) {
      var item = doc.createElement(tag);
      item.className = klass;
      if (text) item.textContent = text;
      if (tag === 'button') item.type = 'button';
      parent.appendChild(item);
      return item;
    }
    var box = doc.createElement('div');
    box.className = 'co-years';
    function group(name, style) {
      var g = el(box, 'div', style);
      g.setAttribute('role','group');
      g.setAttribute('aria-label',name);
      return g;
    }
    var controls = group('Показатель', 'co-years__tabs');
    var tabs = { both: el(controls, 'button', '', 'Вместе'),
      revenue: el(controls, 'button', '', 'Выручка'), profit: el(controls, 'button', '', 'Чистая прибыль') };
    var values = el(box,'div','co-years__values');
    values.setAttribute('aria-live','polite');
    values.setAttribute('aria-atomic','true');
    var legend = el(box,'div','co-years__legend');
    var graph = group('Выберите отчётный год', 'co-years__graph');
    var line = el(graph, 'span', 'co-years__line');
    var hint = el(box,'p','co-years__hint');
    var gaps = slots.filter(s => s.index < 0).map(s => s.year);
    if (gaps.length) el(box,'p','co-years__missing','Нет данных за ' + gaps.join(', '));
    var profit = data.some(row => row.profit.value > 0);
    var loss = data.some(row => row.profit.value < 0);
    var year = data.length - 1, key = 'both', reported = false;
    function goal() {
      if (reported) return;
      reported = true;
      // Только явный выбор, без ИНН, года, суммы и иных параметров.
      try { if (doc.defaultView.dlkGoal) doc.defaultView.dlkGoal('kartochka_finansy'); } catch (e) {}
    }
    var bars = [];
    slots.forEach(function (slot) {
      var index = slot.index;
      if (index < 0) {
        var gap = el(graph,'span','co-years__gap');
        gap.setAttribute('aria-hidden','true');
        el(gap,'span','co-years__track','—');
        el(gap,'span','co-years__label',slot.year);
        return;
      }
      var row = data[index];
      var btn = el(graph,'button','co-years__year');
      var track = el(btn,'span','co-years__track');
      el(btn,'span','co-years__label',row.year);
      btn.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'mouse' && index !== year) select(index);
      });
      btn.addEventListener('click', function () { select(index); goal(); });
      btn.addEventListener('keydown', function (e) {
        var next = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:data.length-1}[e.key];
        if (typeof next !== 'number') return;
        e.preventDefault();
        next = Math.max(0,Math.min(next,data.length-1));
        select(next);
        bars[next].btn.focus();
        goal();
      });
      bars.push({btn:btn, track:track});
    });
    function summary(row, metric) {
      var item = el(values,'div','co-years__item');
      var amt = row[metric], negative = amt.value < 0;
      var name = metric === 'revenue' ? 'Выручка' : 'Чистый результат';
      el(item,'span','co-years__name', name + ' · ' + row.year);
      var text = (negative ? '−' : '') + amt.label.replace(/^убыток /,'');
      el(item,'strong','co-years__amount' + (negative ? ' is-loss' : ''), text);
    }
    function select(i) {
      year = i;
      bars.forEach(function (b,j) { b.btn.setAttribute('aria-pressed',j === year ? 'true' : 'false'); });
      values.textContent = '';
      if (key === 'both') {
        summary(data[year], 'revenue');
        summary(data[year], 'profit');
      } else {
        summary(data[year], key);
        if (year > 0) summary(data[year-1], key);
        else el(values,'span','co-years__first','Первый год в таблице');
      }
    }
    function render() {
      var view = scale(data,key), keys = metrics(key);
      Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute('aria-pressed', k === key ? 'true':'false'); });
      line.style.top = view.zero + '%';
      legend.textContent = '';
      if (key !== 'profit') el(legend,'span','is-revenue','Выручка');
      if (key !== 'revenue') {
        if (profit) el(legend,'span','is-profit','Прибыль');
        if (loss) el(legend,'span','is-loss','Убыток');
      }
      if (data.some(row => keys.some(k => row[k].value === 0))) el(legend,'span','is-zero','Ноль');
      bars.forEach(function (b,i) {
        var row = data[i], description = [row.year];
        b.track.textContent = '';
        keys.forEach(function (metric,j) {
          var amt = row[metric], negative = amt.value < 0;
          var name = metric === 'revenue' ? 'выручка ' : negative ? '' : 'чистая прибыль ';
          description.push(name + amt.label);
          var state = amt.value === 0 ? 'zero' : negative ? 'loss' : metric;
          var bar = el(b.track,'span','co-years__bar is-' + state);
          var height = view.heights[i * keys.length + j];
          bar.style.height = height + '%';
          // Ненулевая сумма меньше пикселя обозначается со своей стороны оси.
          bar.style[negative ? 'top' : 'bottom'] = (negative ? view.zero : 100 - view.zero) + '%';
        });
        b.btn.setAttribute('aria-label',description.join(' · '));
      });
      hint.textContent = key === 'both' ? 'Выберите год, чтобы увидеть обе суммы.' :
        'Выберите год для сравнения с предыдущим отчётом.';
      if (loss && key !== 'revenue') hint.textContent += ' Ниже нуля — убыток.';
      select(year);
    }
    Object.keys(tabs).forEach(function (k) {
      tabs[k].addEventListener('click',function () {
        if (key !== k) { key = k; render(); goal(); }
      });
    });
    render();
    old.parentNode.insertBefore(box,old);
    old.classList.add('co-chart--static');
  }
  // Только три полные строки. Показываем напечатанные доли без пересчёта
  // или заполнения пропусков. Проверка повторяет doli_balansa из генератора.
  function balanceRows(rows) {
    var names = ['Собственный капитал','Долгосрочные обязательства','Краткосрочные обязательства'];
    if (!Array.isArray(rows) || rows.length !== names.length) return null;
    var parts = [], total = 0;
    for (var cells of rows) {
      if (!Array.isArray(cells) || cells.length !== 3) return null;
      var index = names.indexOf(clean(cells[0]));
      var sum = amount(cells[1]), share = /^([1-9]\d?) %$/.exec(clean(cells[2]));
      if (index < 0 || parts[index] || !sum || sum.value <= 0 || !share) return null;
      parts[index] = {name:names[index], amount:sum, pct:Number(share[1])};
      total += sum.value;
    }
    if (parts.reduce((n, p) => n + p.pct, 0) !== 100) return null;
    // Если видимые суммы округлены слишком грубо и дают другие доли,
    // достаточно исходной таблицы. При равенстве остатков важен порядок.
    var exact = parts.map(p => p.amount.value / total * 100);
    var whole = exact.map(Math.floor);
    var order = [0,1,2].sort((a,b) => (exact[b] - whole[b]) - (exact[a] - whole[a]) || a-b);
    var left = 100 - whole.reduce((a,b) => a+b, 0);
    for (var i = 0; i < left; i++) whole[order[i]]++;
    return parts.every((p,i) => p.pct === whole[i]) ? parts : null;
  }

  function startBalance(doc) {
    var section = doc.querySelector('.co-sec[aria-labelledby="bal"]');
    if (!section || section.querySelector('.co-funds')) return;
    var details = section.querySelector('details[data-dal="b"]');
    var table = details && details.querySelector('table');
    if (!table || !table.tHead || table.tBodies.length !== 1) return;
    var headers = Array.from(table.tHead.querySelectorAll('th'), h => clean(h.textContent));
    if (headers.join('|') !== 'Источник средств|Сумма|Доля') return;
    var heading = details.querySelector('h3'), source = section.querySelector('.co-src');
    var date = heading && /баланс на (31\.12\.(?:19|20)\d{2})$/.exec(clean(heading.textContent));
    if (!date || !source || !clean(source.textContent).includes('сведения на ' + date[1])) return;
    var parts = balanceRows(Array.from(table.tBodies[0].rows, tr => Array.from(tr.cells, td => td.textContent)));
    if (!parts) return;

    var box = doc.createElement('figure');
    box.className = 'co-funds';
    var caption = doc.createElement('figcaption');
    caption.textContent = 'Источники средств на ' + date[1];
    var strip = doc.createElement('div'), list = doc.createElement('ul');
    strip.className = 'co-funds__strip';
    strip.setAttribute('aria-hidden', 'true');
    parts.forEach(function (part) {
      var mark = doc.createElement('span');
      mark.style.width = part.pct + '%';
      strip.appendChild(mark);
      var row = doc.createElement('li');
      [part.name, part.amount.label, part.pct + ' %'].forEach(function (text) {
        var field = doc.createElement('span');
        field.textContent = text;
        row.appendChild(field);
      });
      list.appendChild(row);
    });
    box.append(caption,strip,list);
    details.parentNode.insertBefore(box,details);
  }

  if (typeof module === 'object' && module.exports) module.exports = {amount, series, scale, timeline, start, balanceRows, startBalance};
  else if (document.querySelector("svg.co-chart")) { start(document); startBalance(document); }
})();
