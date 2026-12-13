/* Читаем только уже собранные материалы, без запроса в сам Банк России. */
(function (root) {
  'use strict';
  const channels = [
    ['documents', 'Документы', /^https:\/\/www\.cbr\.ru\/(?:Crosscut\/LawActs\/File\/\d+|Queries\/UniDbQuery\/File\/90134\/\d+|rbr\/dir_decisions\/rsd_[0-9_-]+\/)$/],
    ['events', 'События', /^https:\/\/www\.cbr\.ru\/press\/event\/\?id=\d{1,16}$/],
    ['press', 'Пресс-релизы', /^https:\/\/www\.cbr\.ru\/press\/PR\/\?file=[A-Za-z0-9_-]{1,120}\.html?$/]
  ];
  const msk = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'
  });
  function date(value) {
    return typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value))
      ? msk.format(new Date(value)) : null;
  }
  function valid(item) {
    return !!item && item.review_status === 'needs_review' && typeof item.title === 'string'
      && item.title.trim().length > 0 && item.title.length <= 500 && !/[<>\u0000-\u001f]/.test(item.title)
      && !!date(item.published_at) && typeof item.url === 'string' && item.url.length <= 512
      && channels.some(([id,,pattern]) => id === item.source && pattern.test(item.url));
  }
  function health(info, state, observed) {
    if (state === 'disabled') return ['none', 'Сбор выключен'];
    if (state === 'starting') return ['none', 'Запуск'];
    if (!info || !Number.isSafeInteger(info.failures) || info.failures < 0) return ['medium', 'Нет данных'];
    if (info.failures > 0) return ['high', 'Ошибок подряд · ' + info.failures];
    if (!date(info.checked_at)) return ['none', 'Ждём первую проверку'];
    if (!date(info.due_at) || !date(observed) || !date(info.attempted_at)) return ['medium', 'Нет данных'];
    if (Date.parse(observed) > Date.parse(info.due_at) + 60000) return ['medium', 'Проверка задержалась'];
    if (Date.parse(info.attempted_at) > Date.parse(info.checked_at)) return ['none', 'Идёт проверка'];
    return ['low', 'Проверено'];
  }
  function start(call, isAdmin, win = root) {
    if (isAdmin() !== true) return;
    const doc = win.document;
    const box = doc.getElementById('cbrNews'), button = doc.getElementById('cbrRefresh');
    const status = doc.getElementById('cbrState'), list = doc.getElementById('cbrChannels');
    let active = null;
    function node(tag, text, cls) {
      const el = doc.createElement(tag);
      if (text != null) el.textContent = text;
      if (cls) el.className = cls;
      return el;
    }
    function note(message, warning) {
      status.className = warning ? 'note err' : 'note';
      status.textContent = message;
    }
    function render(queue, data) {
      if (!Array.isArray(queue?.candidates) || !data || !['starting','ok','disabled','degraded'].includes(data.state)) {
        throw new Error('invalid response');
      }
      const items = queue.candidates.filter(valid);
      const previouslyOpen = [...list.children].filter(d => d.open).map(d => d.id);
      const fragment = doc.createDocumentFragment();
      let problem = data.state !== 'ok';
      for (const [id,label] of channels) {
        const channel = data.sources?.[id];
        const [color,title] = health(channel, data.state, data.observed_at);
        if (color !== 'low') problem = true;
        const rows = items.filter(item => item.source === id);
        const group = node('details');
        group.id = 'cbr-' + id;
        group.open = list.children.length ? previouslyOpen.includes(group.id) : id === 'documents';
        const summary = node('summary', label + ' · ' + rows.length);
        const checked = date(channel?.checked_at);
        summary.append(node('span', title, 'pill ' + color),
          node('span', checked ? 'Последний успешный сбор · ' + checked + ' мск' : 'Время успешного сбора неизвестно', 'cbr-check'));
        group.append(summary);
        if (!rows.length) group.append(node('p', 'В списке нет материалов этого канала.', 'muted'));
        else {
          const ul = node('ul');
          for (const item of rows) {
            const li = node('li'), a = node('a'), stamp = node('time', date(item.published_at));
            stamp.dateTime = item.published_at;
            a.href = item.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.append(stamp, node('span', item.title));
            li.append(a);
            ul.append(li);
          }
          group.append(ul);
        }
        fragment.append(group);
      }
      list.replaceChildren(fragment);
      const skipped = items.length !== queue.candidates.length;
      const warning = data.state === 'disabled' ? 'Сбор выключен. ' : data.state === 'starting' ? 'Сбор запускается. '
        : problem ? 'Возможны пропуски в лентах. ' : '';
      note(warning + 'На проверку · ' + items.length + (skipped ? '. Часть записей не удалось показать.' : ''), problem || skipped);
    }
    function clear() {
      if (active) active.abort();
      active = null;
      button.disabled = false;
      list.replaceChildren();
      note('');
    }
    async function refresh() {
      if (active || !box.open || button.disabled || isAdmin() !== true) return;
      const request = active = new AbortController();
      button.disabled = true;
      note('Загружаем список…');
      const read = path => call(path, {cache:'no-store', signal:request.signal});
      try {
        const [queue, data] = await Promise.all([read('/api/admin/novosti/queue'), read('/api/novosti/status')]);
        if (request !== active) return;
        if (isAdmin() !== true || !box.open) return clear();
        render(queue, data);
        button.disabled = false;
      } catch (e) {
        if (request !== active) return;
        clear();
        button.disabled = e?.status === 401 || e?.status === 403;
        note(button.disabled ? 'Для доступа войдите как администратор и обновите страницу.'
          : 'Список пока недоступен. Попробуйте обновить его через минуту.', true);
      } finally {
        if (active === request) active = null;
      }
    }
    function deepLink() {
      if (win.location.hash !== '#cbrNews' || isAdmin() !== true) return;
      box.open = true;
      box.scrollIntoView({block:'start'});
    }
    box.hidden = false;
    box.addEventListener('toggle', () => box.open ? refresh() : clear());
    win.addEventListener('hashchange', deepLink);
    win.addEventListener('pagehide', () => { box.open = false; clear(); });
    button.addEventListener('click', refresh);
    deepLink();
  }
  if (typeof module === 'object' && module.exports) module.exports = {start, valid, date, health};
  else root.DlkCbrNews = {start};
})(typeof window !== 'undefined' ? window : null);
