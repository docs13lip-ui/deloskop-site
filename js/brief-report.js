/* Первый экран проверки. По тем же правилам и данным, что в развёрнутом отчёте. */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DlkBrief = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var marks = {
    up: 'M6 9l6 6 6-6', yes: 'M5 12l5 5 9-10', info: 'M12 7v.5M12 11v6',
    alert: 'M12 6v8M12 17v.5', more: 'M5 12h14M13 6l6 6-6 6',
    file: 'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4',
    list: 'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10'
  };
  function icon(k) {
    return '<svg class="brief__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + marks[k] + '"/></svg>';
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c];
    });
  }
  function clean(t) { return String(t || '').replace(/\s+/g,' ').trim(); }
  function date(t) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:T| |$)/.exec(String(t));
    if (m) return m[3] + '.' + m[2] + '.' + m[1];
    return /^\d\d\.\d\d\.\d{4}$/.test(t) ? t : '';
  }
  function ip(c) { return c.kind === 'INDIVIDUAL' || String(c.inn || '').length === 12; }
  // Значения индекса и полноты независимы. Нет числа — нет закрашенной шкалы.
  function model(r, ot, io, pm, gl) {
    var c = r.company || {}, data = pm.sobrat(r), g = gl.sobrat(r, null, pm);
    var v = io && io.vid ? io.vid(r) : {}, n = ot.indeks(r);
    var p = ot.polnota(r), stop = v.rezhim === 'stop', gaps = [], shown = [], warnings = [];
    if (v.rezhim === 'chislo') n = v.ball;
    if (typeof v.polnota === 'number' && v.polnota >= 0 && v.polnota <= 100) p = Math.round(v.polnota);
    if (ip(c) || stop || /^(LIQUIDATED|LIQUIDATING|BANKRUPT)$/.test(c.status) || ['sokr','neizv'].indexOf(v.rezhim) >= 0) n = null;
    if (p === 0) n = null;
    var level = n == null ? null : ot.uroven(n);
    var status = clean(c.status), inactive = /^(LIQUIDATED|LIQUIDATING|BANKRUPT|REORGANIZING)$/.test(status);
    var signals = Array.isArray(r.signals) ? r.signals : [];
    var concern = signals.some(function (s) { return s && (s.status === 'bad' || s.status === 'warn'); });
    function gap(t) {
      t = clean(t);
      if (t && gaps.indexOf(t) < 0) gaps.push(t);
    }
    data.ne.forEach(function (x) { gap(x.t); });
    ['sudy','fssp'].forEach(function (k) {
      var b = (r.damia || {})[k];
      if (b && b.sostoyanie === 'not_checked' && !data.ne.some(function (x) { return x.k === 'damia_' + k; }))
        gap(k === 'sudy' ? 'суды' : 'взыскания');
    });
    function add(x, sign) {
      var t = clean(x.t), asOf = date(x.data);
      var suffix = ' на ' + asOf;
      if (asOf && t.endsWith(suffix)) t = t.slice(0,-suffix.length).replace(/,$/,'');
      if (sign === 'plus' && x.k === 'damia_bankrotstvo' && r.damia && r.damia.bankrotstvo && r.damia.bankrotstvo.iz_egryul) return;
      if (inactive && (x.k === 'status' || /^Статус организации/i.test(t))) return;
      if (x.k === 'otchetnost') t = t.replace(/ в ГИР БО$/,'');
      if (x.k === 'damia_sudy') t = t.replace(/; требования к компании — /, '. Сумма требований ');
      if (!t || (x.k === 'status' && sign === 'plus') || shown.some(function (f) { return f.t === t; })) return;
      if (t === 'Судебные дела' && shown.some(function (f) { return f.k === 'damia_sudy'; })) return;
      shown.push({sign:sign, t:t, k:x.k, date:asOf});
    }
    // Не дублируем причины сервера и не возвращаем отфильтрованные методикой сигналы.
    var top = g ? g.glavnoe : [];
    top.filter(function (x) { return x.znak === 'minus'; }).forEach(function (x) { add(x,'minus'); });
    data.minusy.forEach(function (x) {
      if (!(g && g.melkoe.some(function (m) { return m.k === x.k && clean(m.t) === clean(x.t); }))) add(x,'minus');
    });
    warnings = shown.slice();
    if (g) g.melkoe.forEach(function (x) { add(x,'minor'); });
    if (data.ostatok) data.ostatok.forEach(function (x) { add(x,'minor'); });
    // Только уже сверенная выручка. Дата и рубли — из одной записи.
    var revenue = gl.vyruchka(r);
    var year = Number(String(r.checked_at || '').slice(0,4));
    if (revenue && year && revenue.god < year && revenue.god >= year - 2 && p !== 0 && !inactive) {
      add({t:'Выручка за ' + revenue.god + ' год · ' + pm.rub(revenue.summa), k:'revenue'},'minor');
    }
    if (p !== 0 && !inactive && !stop) data.plyusy.forEach(function (x) { add(x,'plus'); });
    var high = stop || /^(LIQUIDATED|LIQUIDATING|BANKRUPT)$/.test(status) || r.risk_level === 'high' || (level && level.ton === 'bad');
    var question = inactive || warnings.length || concern || r.risk_level === 'medium' || (level && level.ton === 'warn');
    var partial = gaps.length || p == null || p < 100 || v.rezhim === 'sokr' || v.rezhim === 'neizv';
    var ok = !partial && r.risk_level === 'low' && status === 'ACTIVE' && (level || shown.length);
    var tone = high ? 'bad' : question ? 'warn' : ok ? 'ok' : 'neutral';
    var title = stop ? v.stop : status === 'LIQUIDATED' ? (ip(c) ? 'Деятельность ИП прекращена' : 'Компания ликвидирована') :
      status === 'LIQUIDATING' ? 'Идёт ликвидация' : status === 'BANKRUPT' ? 'Банкротство' : high ? 'Есть серьёзные сигналы' :
      question ? (level && n < 50 ? level.t : 'Есть вопросы') :
      ok ? 'Серьёзных сигналов не найдено' : 'Проверка неполная';
    if (v.rezhim === 'neizv') gap('часть признаков не распознана');
    var why = inactive && status !== 'REORGANIZING' ? 'Индекс не рассчитывается' : ip(c) ? 'Для ИП индекс не рассчитывается' : stop ? 'Расчёт остановлен' :
      v.rezhim === 'neizv' ? 'Не все признаки распознаны' : 'Недостаточно данных';
    return {n:n, p:p, tone:tone, title:title, why:why, inactive:inactive, facts:shown.slice(0,3),
      extra:Math.max(0,warnings.length-3), gaps:gaps, stop:stop};
  }
  function point(deg, r) {
    var a = deg * Math.PI / 180;
    return (100 + Math.sin(a) * r).toFixed(2) + ' ' + (94 - Math.cos(a) * r).toFixed(2);
  }
  function arc(n) {
    var html = '<svg aria-hidden="true" viewBox="0 0 200 140" fill="none" stroke-linecap="round">';
    for (var i = 0; i < 33; i++) {
      var a = -116 + i * 7.25;
      html += '<path stroke-width="5" class="' + (n != null && i < Math.round(n / 3) ? 'brief__on' : 'brief__off') +
        '" d="M' + point(a,71) + 'L' + point(a,84) + '"/>';
    }
    if (n != null) {
      html += '<path class="brief__pin" d="M96 35L104 35L100 26Z" transform="rotate(' + (-116 + 232 * n / 99).toFixed(2) + ' 100 94)"/>';
    }
    return html + '</svg>';
  }
  function gauge(m) {
    var io = typeof module === 'object' && module.exports && typeof require === 'function' ? require('./indeks-otvet.js') : root.IndeksOtvet;
    var pct = !m.stop && io && io.dolyaShkaly ? io.dolyaShkaly(m.n) : null, scored = pct != null;
    var coverage = m.p == null ? 'Нет оценки' : m.p + ' %';
    return '<div class="brief__meter"><div class="brief__dial">' + arc(scored ? m.n : null) +
      '<div class="brief__score">' + (scored ? pct + '<small>%</small>' : m.stop ? 'Стоп' : '—') + '</div></div>' +
      '<div class="brief__scale"><b>Индекс Делоскопа</b><span>' + (scored ? 'Чем выше, тем меньше признаков риска' : esc(m.why)) + '</span></div></div>' +
      '<div class="brief__coverage"><span>Полнота данных</span><strong>' + coverage + '</strong>' +
      (m.p == null ? '' : '<div class="brief__track" aria-hidden="true"><i style="width:' + m.p + '%"></i></div>') + '</div>';
  }
  function facts(m) {
    var list = m.facts.map(function (f) {
      var positive = f.sign === 'plus';
      var t = esc(f.t).replace(/(\d[\d ]*(?:[.,]\d+)?\s*(?:(?:тыс\.?|млн|млрд|трлн)\s*)?₽)/g, function (s) { return '<b>' + s.replace(/\s+/g,'\u00a0') + '</b>'; });
      return '<li class="brief__' + f.sign + '"><span class="brief__mark">' +
        icon(positive ? 'yes' : f.sign === 'minus' ? 'alert' : 'info') + '<span class="sr-only">' +
        (positive ? 'В плюс. ' : f.sign === 'minus' ? 'Уточнить. ' : 'К сведению. ') + '</span></span><span>' + t + '</span>' +
        (f.date ? '<small>на ' + f.date + '</small>' : '') + '</li>';
    });
    return (list.length ? '<ul class="brief__facts">' + list.join('') + '</ul>' :
      m.inactive || m.stop ? '' : '<p class="brief__missing">Для вывода не хватает данных.</p>') +
      (m.extra ? '<button type="button" class="brief__extra" data-go=".pm">Другие вопросы (' + m.extra + ') ' + icon('more') + '</button>' : '') +
      (m.gaps.length ? '<p class="brief__missing"><b>Пробелы в данных</b> · ' + m.gaps.slice(0,2).map(esc).join(', ') +
         (m.gaps.length > 2 ? ' и ещё ' + (m.gaps.length - 2) : '') + '</p>' : '');
  }
  function mount(report, r) {
    if (!report || !r || !r.company || !report.matches('.ot') || !root.Otchet || !root.PlyusyMinusy || !root.DlkGlavnoe) return;
    var doc = report.ownerDocument, c = r.company;
    var original = report.querySelector('.ot-hd .company'), sub = report.querySelector('.ot-hd .sub');
    if (!original || !sub || !report.querySelector('.ot-act')) return;
    var box = doc.createElement('section'), expanded = false;
    box.className = 'brief';
    box.setAttribute('aria-label','Краткий отчёт');
    var checked = date(r.checked_at);
    var meta = clean(sub.textContent);
    if (/^(LIQUIDATED|LIQUIDATING|BANKRUPT)$/.test(c.status)) meta = meta.split(' · ')[0];
    var sector = clean(c.okved_name);
    var docs = report.querySelector('.usl details');
    box.innerHTML = '<div class="brief__bar"><span>' + (checked ? 'Проверка от ' + checked : 'Проверка контрагента') + '</span>' +
      '<button class="brief__toggle" type="button" aria-expanded="false">' + icon('list') + 'Полный отчёт</button></div>' +
      '<div class="brief__main"><div class="brief__identity"><h2>' + esc(original.textContent) + '</h2><p>' + esc(meta) +
      (sector ? ' · ' + esc(sector) : '') + '</p></div>' +
      '<div class="brief__summary"></div><div class="brief__index"></div>' +
      '<div class="brief__links">' +
      (docs ? '<button type="button" class="brief__docs" data-go=".usl details">' + icon('file') + 'Что запросить</button>' : '') +
      '<button type="button" data-go=".ot-vt">Условия оплаты ' + icon('more') + '</button>' +
      '<button type="button" data-go=".ot-ix">Что повлияло на Индекс ' + icon('more') + '</button></div></div>';
    var toggle = box.querySelector('.brief__toggle');
    function update() {
      var m = model(r,root.Otchet,root.IndeksOtvet,root.PlyusyMinusy,root.DlkGlavnoe);
      box.setAttribute('data-tone',m.tone);
      box.querySelector('.brief__summary').innerHTML = '<h3><span></span>' + esc(m.title) + '</h3>' + facts(m);
      box.querySelector('.brief__index').innerHTML = gauge(m);
      var btn = box.querySelector('[data-go=".ot-ix"]');
      btn.textContent = m.n == null ? 'Подробнее об оценке' : 'Что повлияло на Индекс';
      btn.insertAdjacentHTML('beforeend',icon('more'));
    }
    function switchView(open, target) {
      expanded = open;
      box.classList.toggle('brief--full',open);
      toggle.setAttribute('aria-expanded',String(open));
      toggle.innerHTML = open ? icon('up') + 'Свернуть отчёт' : icon('list') + 'Полный отчёт';
      if (root.DlkOglavlenie) { if (open) root.DlkOglavlenie.mount(report); else root.DlkOglavlenie.snyat(); }
      var dest = target ? report.querySelector(target) : null;
      if (dest && dest.tagName === 'DETAILS') {
        dest.open = true;
        dest = dest.querySelector('summary') || dest;
      }
      if (target === '.ot-ix' && dest) {
        var calc = dest.querySelector('.ot-ix__pch');
        if (calc) calc.open = true;
      }
      if (dest && !dest.hasAttribute('tabindex') && dest.tagName !== 'SUMMARY') dest.tabIndex = -1;
      (dest || toggle).focus({preventScroll:true});
      if (dest || !open) (dest || report).scrollIntoView({block:'start',behavior:'instant'});
    }
    update();
    box.addEventListener('click',function (e) {
      var button = e.target.closest('button');
      if (button) switchView(!expanded,button.getAttribute('data-go'));
    });
    report.insertBefore(box,report.firstChild);
    // Методика может подгрузиться после ответа. Слушаем только исходную колонку индекса.
    var ix = report.querySelector('.ot-ix');
    if (ix && root.MutationObserver) {
      var observer = new root.MutationObserver(function () {
        if (box.parentNode === report) update();
        else observer.disconnect();
      });
      observer.observe(ix,{childList:true});
    }
    if (/^#(indeks|ot-kak|vyvod|pm-h)$/.test(root.location.hash)) switchView(true,root.location.hash);
  }
  return {mount:mount,model:model,arc:arc,gauge:gauge,facts:facts};
});
