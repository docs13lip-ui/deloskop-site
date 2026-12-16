/* Сводка администратора. В браузере только агрегаты с сервера Делоскопа. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.DlkAnalytics = factory(root);
})(typeof window !== 'undefined' ? window : this, function (win) {
  'use strict';
  const doc = win.document;
  const states = {
    ok: ['Получено', 'an-ok'], missing: ['Нет подключения', 'an-off'],
    partial: ['Частично', ''], error: ['Ошибка источника', 'an-err'],
    denied: ['Нет доступа', 'an-err'], invalid: ['Нужно проверить', 'an-err'],
    empty: ['Нет данных', 'an-off'], stale: ['Данные устарели', '']
  };
  const providers = {
    metrika: ['Яндекс Метрика', 'https://metrika.yandex.ru/'],
    webmaster: ['Яндекс Вебмастер', 'https://webmaster.yandex.ru/'],
    gsc: ['Google Search Console', 'https://search.google.com/search-console/'],
    ga4: ['Google Analytics 4', 'https://analytics.google.com/'],
    bing: ['Bing Webmaster Tools', 'https://www.bing.com/webmasters/']
  };
  const dash = '—';
  const digits = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
  const number = x => Number.isSafeInteger(x) && x >= 0 ? digits.format(x) : dash;
  const rate = x => Number.isFinite(x) && x >= 0 && x <= 1 ? digits.format(100 * x) + ' %' : dash;
  const position = x => Number.isFinite(x) && x > 0 ? digits.format(x) : dash;
  function day(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
        !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) return dash;
    return s.split('-').reverse().join('.');
  }
  function stamp(s) {
    if (typeof s !== 'string' || day(s.slice(0, 10)) === dash ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(s) ||
        !Number.isFinite(Date.parse(s))) return 'Время сводки неизвестно';
    return 'Срез на ' + new Date(s).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit',
      minute: '2-digit', second: '2-digit', timeZone: 'Europe/Moscow'
    }) + ' МСК';
  }
  function source(obj) {
    const state = obj && typeof obj.state === 'string' &&
      Object.prototype.hasOwnProperty.call(states, obj.state) ? obj.state : (obj ? 'invalid' : 'missing');
    const data = ['ok', 'partial', 'stale'].includes(state) ? obj : {};
    return {state, data};
  }
  function heading(name, state) {
    const [label, tone] = states[state];
    return '<div class="an-line"><h3>' + name + '</h3><span class="an-badge ' + tone + '">' + label + '</span></div>';
  }
  function values(rows) {
    return '<dl>' + rows.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' +
      value + '</dd></div>').join('') + '</dl>';
  }
  function tracks(engines, total) {
    const sources = [['Яндекс', 'yandex'], ['Google', 'google'], ['Bing', 'bing'], ['Mail', 'mail'], ['Другие', 'other']];
    const rows = sources.map(([label, key]) => [label, engines[key]]);
    const complete = rows.every(([, n]) => number(n) !== dash);
    const max = Math.max(1, ...rows.map(([, x]) => number(x) === dash ? 0 : x));
    const list = rows.map(([label, n]) => {
      const known = number(n) !== dash;
      return '<li><span>' + label + '</span><i aria-hidden="true">' +
        (known ? '<b style="width:' + (n / max * 100).toFixed(2) + '%"></b>' : '') +
        '</i><strong>' + number(n) + '</strong></li>';
    });
    let text = '';
    if (!complete) text = 'Часть поисковиков без данных.';
    else if (number(total) !== dash && rows.reduce((sum, [, n]) => sum + n, 0) !== total)
      text = 'Разбивка не совпадает с общим числом поисковых визитов.';
    return '<div class="an-tracks"><h4>Визиты из поиска по системам</h4><ul>' + list.join('') +
      '</ul>' + (text ? '<small>' + text + '</small>' : '') + '</div>';
  }
  function provider(key, src, rows, info, more) {
    const [label, url] = providers[key];
    const state = src.state === 'ok' && rows.some(([, x]) => x === dash) ? 'partial' : src.state;
    const hint = {
      missing: 'Нужен доступ к отчёту. Сверьте права и подключение на сервере.',
      denied: 'Нужен доступ к отчёту. Проверьте права на ресурс в кабинете.',
      partial: 'Часть показателей недоступна. Сверьте доступ к отчёту и период.',
      invalid: 'Проверьте выбранный ресурс и настройки отчёта.',
      empty: 'За этот период источник не вернул данные.',
      stale: 'Последние доступные значения. Сверьте их в кабинете.',
      error: 'Не удалось прочитать отчёт. Повторите позже.'
    }[state];
    const body = ['ok', 'partial', 'stale'].includes(state) ? values(rows) + (more || '') : '';
    return '<section class="an-provider' + (key === 'metrika' ? ' an-traffic' : '') + '">' +
      heading(label, state) + (src.data.as_of ? '<small>' + stamp(src.data.as_of) + '</small>' : '') + (info ? '<small>' + info + '</small>' : '') + body +
      '<div class="an-foot">' + (hint ? '<p>' + hint + '</p>' : '') +
      '<a href="' + url + '" target="_blank" rel="noopener noreferrer" aria-label="Открыть кабинет ' + label +
      ' в новой вкладке">В кабинет <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l8-8M4 4h8v8"/></svg></a></div></section>';
  }
  // Разметка состоит только из наших подписей, валидированных дат и чисел.
  function render(j) {
    const p = j.providers || {};
    const live = source(j.live), m = source(p.metrika), w = source(p.webmaster);
    const g = source(p.gsc), a = source(p.ga4), b = source(p.bing);
    const isVerified = w.data.verified;
    const interval = day(j.start) !== dash && day(j.end) !== dash && j.start <= j.end
      ? day(j.start) + ' — ' + day(j.end) : 'Период неизвестен';
    const metrics = [
      ['Проверок за 15 минут', number(live.data.checks_15m)],
      ['Проверок сегодня', number(live.data.checks_today)],
      ['Регистраций сегодня', number(live.data.registrations_today)]
    ];
    const referralData = live.data.referrals || {};
    const referrals = [['Яндекс','yandex'],['Google','google'],['Bing','bing'],['Mail','mail'],
      ['Рамблер','rambler'],['DuckDuckGo','duckduckgo']].map(([label, key]) => [label, number(referralData[key])]);
    const views = number(live.data.counted_views_today);
    const engines = m.data.engines || {};
    const mRows = [['Визиты', number(m.data.visits)], ['Посетители', number(m.data.users)],
      ['Просмотры', number(m.data.views)], ['Из поиска', number(m.data.search_visits)]];
    if (m.state === 'ok' && m.data.search_visits !== 0 && ['yandex','google','bing','mail','other'].some(k => number(engines[k]) === dash))
      m.state = 'partial';
    const searchRows = data => [['Клики', number(data.clicks)], ['Показы', number(data.impressions)]];
    const liveState = live.state === 'ok' && (views === dash || metrics.concat(referrals).some(([, v]) => v === dash)) ? 'partial' : live.state;
    return '<section class="an-pulse">' + heading('Сегодня в Делоскопе', liveState) +
      '<small>' + day(live.data.day) + ' · московское время</small>' + values(metrics) +
      '<div class="an-tracks an-own"><div class="an-line"><h4>Просмотры страниц сегодня</h4><strong>' +
      views + '</strong></div><small>Счётчик Делоскопа · по источнику перехода</small>' + values(referrals) +
      '<p>По системам показаны просмотры с известным источником. Один человек может открыть несколько страниц. Это не число уникальных визитов или кликов.</p></div></section>' +
      '<div class="an-range"><h3>' + interval + '</h3>' +
      '<p>7 полных дней с задержкой в 3 дня. Для Вебмастера и активности за 30 минут период указан отдельно.</p></div>' +
      provider('metrika', m, mRows, '', m.data.search_visits === 0 ? '' : tracks(engines, m.data.search_visits)) +
      '<div class="an-pair">' +
      provider('webmaster', w, [
        ['Страниц в поиске', number(w.data.searchable_pages_count)],
        ['Исключено страниц', number(w.data.excluded_pages_count)],
        ['Внешние ссылки', number(w.data.external_links)],
        ['Права на сайт', isVerified === true ? 'Есть' : isVerified === false ? 'Нет' : dash]
      ], 'Снимок на момент получения данных') +
      provider('gsc', g, [...searchRows(g.data), ['CTR', rate(g.data.ctr)],
        ['Средняя позиция', position(g.data.position)]], 'Выдача Google') +
      provider('ga4', a, [['Пользователи', number(a.data.users)], ['Сеансы', number(a.data.sessions)],
        ['Активны за 30 минут', number(a.data.active_users_30m)]], 'Пользователи и сеансы за 7 дней') +
      provider('bing', b, searchRows(b.data), 'Выдача Bing') +
      '</div><p style="margin-top:14px">Сводка сайта обновляется раз в минуту, внешние отчёты могут отставать. Клики и визиты считаются по-разному. Ссылки открывают кабинеты без изменения подключений.</p>';
  }

  let current = null;
  function stop() {
    if (current) { current(); current = null; }
  }
  function start(call, isAdmin) {
    if (!isAdmin()) { stop(); return; }
    if (current) return;
    const panel = doc.getElementById('admAnalytics'), status = doc.getElementById('anStatus');
    const button = doc.getElementById('anRefresh'), output = doc.getElementById('anOutput');
    if (!panel) return;
    let busy = false, closed = false, timer = null, last = null, controller = null;
    let visible = !win.IntersectionObserver;
    function active() {
      if (closed) return false;
      if (!isAdmin()) { stop(); return false; }
      const rect = !observer && panel.getBoundingClientRect ? panel.getBoundingClientRect() : null;
      return panel.open && !panel.hidden && visible && (!rect || (rect.top < win.innerHeight && rect.bottom > 0)) &&
        doc.visibilityState === 'visible' &&
        (!doc.hasFocus || doc.hasFocus());
    }
    function clear() { win.clearTimeout(timer); timer = null; }
    function schedule() {
      clear();
      if (!active() || busy) return;
      const wait = last === null ? 0 : Math.max(0, 60000 - (Date.now() - last));
      if (wait === 0) refresh();
      else timer = win.setTimeout(refresh, wait);
    }
    async function refresh() {
      if (busy || !active()) return;
      clear();
      busy = true;
      button.disabled = true;
      status.removeAttribute('data-error');
      status.textContent = 'Обновляем сводку…';
      controller = new win.AbortController();
      const timeout = win.setTimeout(() => controller.abort(), 25000);
      try {
        const j = await call('/api/admin/analytics', {signal: controller.signal, cache: 'no-store'});
        if (closed || !isAdmin()) return;
        if (controller.signal.aborted) throw new Error();
        if (!j || typeof j !== 'object' || (!j.providers && !j.live)) throw new Error();
        const html = render(j);
        if (output.innerHTML !== html) {
          const index = Array.from(output.querySelectorAll('a')).indexOf(doc.activeElement);
          output.innerHTML = html;
          if (index >= 0 && output.querySelectorAll('a')[index])
            output.querySelectorAll('a')[index].focus({preventScroll:true});
        }
        status.textContent = stamp(j.as_of);
      } catch (e) {
        if (closed) return;
        if (e && (e.status === 401 || e.status === 403)) { stop(); return; }
        status.setAttribute('data-error', '');
        status.textContent = 'Сводка недоступна. Повторите через минуту.';
        output.textContent = '';
      } finally {
        win.clearTimeout(timeout);
        controller = null;
        busy = false;
        button.disabled = false;
        last = Date.now();
        if (!closed) schedule();
      }
    }
    const observer = win.IntersectionObserver ? new win.IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting; schedule();
    }) : null;
    const events = [[panel, 'toggle', schedule], [doc, 'visibilitychange', schedule],
      [win, 'focus', schedule], [win, 'blur', clear], [button, 'click', refresh]];
    if (!observer) events.push([win, 'scroll', schedule], [win, 'resize', schedule]);
    current = () => {
      closed = true; clear();
      if (controller) controller.abort();
      if (observer) observer.disconnect();
      events.forEach(([el, type, fn]) => el.removeEventListener(type, fn));
      panel.hidden = true;
      output.textContent = status.textContent = '';
    };
    panel.hidden = false;
    events.forEach(([el, type, fn]) => el.addEventListener(type, fn));
    if (observer) observer.observe(panel);
    schedule();
  }
  return {start, stop, render};
});
