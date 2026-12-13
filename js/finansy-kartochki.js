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
    if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER) return null;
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

  function scale(data, key) {
    var values = data.map(function (row) { return row[key].value; });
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
    if (!data) return;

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
    var tabs = { revenue: el(controls, 'button', '', 'Выручка'), profit: el(controls, 'button', '', 'Чистая прибыль') };
    var values = el(box,'div','co-years__values');
    values.setAttribute('aria-live','polite');
    values.setAttribute('aria-atomic','true');
    var graph = group('Выберите отчётный год', 'co-years__graph');
    var line = el(graph, 'span', 'co-years__line');
    var hint = el(box,'p','co-years__hint');
    var year = data.length - 1, key = 'revenue', reported = false;
    function goal() {
      if (reported) return;
      reported = true;
      // Только явный выбор, без ИНН, года, суммы и иных параметров.
      try { if (doc.defaultView.dlkGoal) doc.defaultView.dlkGoal('kartochka_finansy'); } catch (e) {}
    }
    var bars = data.map(function (row, index) {
      var btn = el(graph,'button','co-years__year');
      var track = el(btn,'span','co-years__track');
      var bar = el(track,'span','co-years__bar');
      el(btn,'span','co-years__label',row.year);
      btn.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') select(index);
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
      return {btn:btn, bar:bar};
    });
    function summary(row) {
      var item = el(values,'div','co-years__item');
      var amt = row[key];
      var loss = amt.label.startsWith('убыток ');
      var name = loss ? 'Убыток' : (key === 'profit' ? 'Прибыль' : 'Выручка');
      el(item,'span','co-years__name', name + ' · ' + row.year);
      el(item,'strong','co-years__amount' + (loss ? ' is-loss' : ''), (loss ? '−' : '') + amt.label.replace(/^убыток /,''));
    }
    function select(i) {
      year = i;
      bars.forEach(function (b,j) { b.btn.setAttribute('aria-pressed',j === year ? 'true' : 'false'); });
      values.textContent = '';
      summary(data[year]);
      if (year > 0) summary(data[year-1]);
      else el(values,'span','co-years__first','Первый год в таблице');
    }
    function render() {
      var view = scale(data,key);
      Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute('aria-pressed', k === key ? 'true':'false'); });
      line.style.top = view.zero + '%';
      var hasLoss = false;
      bars.forEach(function (b,i) {
        var amount = data[i][key], loss = amount.value < 0;
        hasLoss = hasLoss || loss;
        b.btn.setAttribute('aria-label',data[i].year + ' · ' + tabs[key].textContent + ' · ' + amount.label);
        b.bar.classList.toggle('is-loss',loss);
        b.bar.classList.toggle('is-zero',amount.value === 0);
        b.bar.style.top = (loss ? view.zero : view.zero - view.heights[i]) + '%';
        b.bar.style.height = view.heights[i] + '%';
      });
      hint.textContent = hasLoss ? 'Ниже линии — убыток. Выберите год для сравнения.' : 'Выберите год, чтобы сравнить с предыдущей отчётностью.';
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
  if (typeof module === 'object' && module.exports) module.exports = {amount, series, scale};
  else start(document);
})();
