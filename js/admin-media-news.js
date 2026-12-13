/* Список уже собранных ссылок. Сайты изданий открываются только по нажатию. */
(function (root) {
  'use strict';
  const feeds = new Map([
    ['fm', ['Финмаркет · Главное', /^https:\/\/www\.finmarket\.ru\/main\/article\/\d+$/]],
    ['fmr', ['Финмаркет · Новости', /^https:\/\/www\.finmarket\.ru\/news\/\d+$/]],
    ['tass', ['ТАСС', /^https:\/\/tass\.ru\/[a-z0-9-]+\/\d+$/]],
    ['interfax', ['Интерфакс', /^https:\/\/www\.interfax\.ru\/[a-z0-9_-]+\/\d+$/]],
    ['rbc', ['РБК', /^https:\/\/www\.rbc\.ru\/[a-z0-9_-]+\/(?:\d{2}\/\d{2}\/\d{4}\/)?[0-9a-f]{24}$/]],
    ['rg', ['Российская газета', /^https:\/\/rg\.ru\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9_-]+\.html$/]],
    ['fa', ['КонсультантПлюс', /^https:\/\/www\.consultant\.ru\/law\/hotdocs\/(?:\d+\.html|link\/\?id=\d+)$/]],
    ['ved', ['Ведомости', /^https:\/\/www\.vedomosti\.ru\/(?:economics|business|finance|politics)\/(?:news|articles)\/\d{4}\/\d{2}\/\d{2}\/\d+-[a-z0-9_-]+$/]],
    ['komm', ['Коммерсантъ', /^https:\/\/www\.kommersant\.ru\/doc\/\d+$/]],
    ['klerk', ['Клерк · Новости', /^https:\/\/www\.klerk\.ru\/buh\/news\/\d+\/$/]],
    ['pravo', ['Право.ru · Новости', /^https:\/\/pravo\.ru\/news\/\d+\/$/]],
    ['frank', ['Frank Media', /^https:\/\/frankmedia\.ru\/\d+$/]]
  ]);
  const msk = new Intl.DateTimeFormat('ru-RU', {
    day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow'
  });
  const clean = text => text.trim().toLowerCase().replace(/ё/g, 'е').replace(/[\u2010-\u2015]/g, '-');
  function date(value) {
    return typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value))
      ? msk.format(new Date(value)) : null;
  }
  function valid(item) {
    return !!item && item.review_status === 'needs_review' && feeds.has(item.source)
      && typeof item.title === 'string' && !!item.title.trim() && !/[<>\p{Cc}\p{Cf}]/u.test(item.title)
      && Array.from(item.title).length <= (item.source === 'fa' ? 1024 : 320)
      && !!date(item.published_at) && typeof item.url === 'string' && item.url.length <= 512
      && feeds.get(item.source)[1].test(item.url);
  }
  function health(info, state, observed) {
    if (state === 'disabled') return ['none','Сбор выключен'];
    if (state === 'starting') return ['none','Запуск'];
    if (!info || !Number.isSafeInteger(info.failures) || info.failures < 0) return ['medium','Нет данных'];
    if (info.failures) return ['high','Ошибок подряд · ' + info.failures];
    if (!date(info.due_at) || !date(observed)) return ['medium','Нет данных'];
    if (Date.parse(observed) > Date.parse(info.due_at) + 120000) return ['medium','Проверка задержалась'];
    if (!date(info.checked_at)) return ['none','Ждём первую проверку'];
    if (!date(info.attempted_at)) return ['medium','Нет данных'];
    return Date.parse(info.attempted_at) > Date.parse(info.checked_at)
      ? ['none','Идёт проверка'] : ['low','Проверено'];
  }
  function start(call, isAdmin, win = root) {
    if (isAdmin() !== true) return;
    const doc = win.document, el = id => doc.getElementById('media' + id);
    const box = el('News'), body = el('Body'), button = el('Refresh'), status = el('State');
    const source = el('Source'), search = el('Query'), reset = el('Reset'), more = el('More'), list = el('List');
    const pageSize = 12;
    let active = null, items = [], matches = [];
    function node(tag, text, cls) {
      const row = doc.createElement(tag);
      if (text != null) row.textContent = text;
      if (cls) row.className = cls;
      return row;
    }
    function note(message, warning) {
      status.className = warning ? 'note err' : 'note';
      status.textContent = message;
    }
    function showPage() {
      const offset = list.children.length;
      for (const item of matches.slice(offset, offset + pageSize)) {
        const li = node('li'), a = node('a'), meta = node('span', null, 'muted');
        const stamp = node('time', date(item.published_at));
        stamp.dateTime = item.published_at;
        meta.append(node('b', feeds.get(item.source)[0]), stamp);
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.append(meta, node('span', item.title));
        li.append(a);
        list.append(li);
      }
      const shown = list.children.length;
      el('Count').textContent = shown ? 'Показано ' + shown + ' из ' + matches.length
        : items.length ? 'Совпадений нет. Измените запрос или канал.' : 'Материалов в списке пока нет.';
      more.hidden = shown === matches.length;
      more.textContent = 'Показать ещё ' + Math.min(pageSize, matches.length - shown);
      if (offset && shown > offset) list.children[offset].firstElementChild.focus();
    }
    function filter() {
      const words = clean(search.value).split(/\s+/);
      matches = items.filter(item => {
        if (source.value && item.source !== source.value) return false;
        const title = clean(item.title);
        return words.every(word => title.includes(word));
      });
      reset.hidden = !source.value && !search.value;
      list.replaceChildren();
      showPage();
    }
    function render(data) {
      if (!Array.isArray(data?.candidates) || !['starting','ok','disabled','degraded'].includes(data.state)) {
        throw new Error('invalid response');
      }
      items = data.candidates.filter(valid).sort((a,b) => Date.parse(b.published_at) - Date.parse(a.published_at));
      const selected = source.value, channels = el('Channels');
      channels.replaceChildren();
      source.replaceChildren(node('option', 'Все каналы (' + items.length + ')'));
      source.firstElementChild.value = '';
      let checked = 0;
      for (const [id,[label]] of feeds) {
        const info = data.sources?.[id];
        const [color,title] = health(info, data.state, data.observed_at);
        if (color === 'low') checked++;
        const li = node('li'), last = date(info?.checked_at);
        li.append(node('b', label), node('span', last ? 'Успешный сбор · ' + last : 'Нет даты успешного сбора', 'muted'),
          node('span', title, 'pill ' + color));
        channels.append(li);
        const count = items.filter(item => item.source === id).length;
        const option = node('option', label + ' (' + count + ')');
        option.value = id;
        source.append(option);
      }
      source.value = selected;
      el('Report').textContent = 'Проверено каналов · ' + checked + ' из ' + feeds.size;
      const warning = data.state === 'disabled' ? 'Сбор выключен.' : data.state === 'starting' ? 'Сбор запускается.'
        : data.state !== 'ok' || checked < feeds.size ? 'Возможны пропуски в лентах.' : '';
      const skipped = items.length !== data.candidates.length;
      const when = date(data.observed_at);
      note([warning, when && 'Сводка на ' + when + ' мск', skipped && 'Часть записей не удалось показать.']
        .filter(Boolean).join(' '), warning || skipped);
      filter();
      body.hidden = false;
    }
    function clear() {
      if (active) active.abort();
      active = null;
      items = matches = [];
      body.hidden = true;
      button.disabled = false;
      source.replaceChildren();
      search.value = '';
      list.replaceChildren();
      el('Channels').replaceChildren();
      el('Health').open = false;
      el('Count').textContent = el('Report').textContent = '';
      note('');
    }
    async function refresh() {
      if (active || !box.open || button.disabled || isAdmin() !== true) return;
      const request = active = new AbortController();
      button.disabled = true;
      note('Загружаем список…');
      try {
        const data = await call('/api/admin/novosti/media', {cache:'no-store', signal:request.signal});
        if (request !== active) return;
        if (!box.open || isAdmin() !== true) return clear();
        render(data);
        button.disabled = false;
      } catch (e) {
        if (request !== active) return;
        clear();
        button.disabled = e?.status === 401 || e?.status === 403;
        note(button.disabled ? 'Войдите как администратор и обновите страницу.'
          : 'Список пока недоступен. Обновите его через минуту.', true);
      } finally {
        if (active === request) active = null;
      }
    }
    function deepLink() {
      if (win.location.hash !== '#mediaNews' || isAdmin() !== true) return;
      box.open = true;
      box.scrollIntoView({block:'start'});
    }
    box.hidden = false;
    box.addEventListener('toggle', () => box.open ? refresh() : clear());
    win.addEventListener('hashchange', deepLink);
    win.addEventListener('pagehide', () => { box.open = false; clear(); });
    button.addEventListener('click', refresh);
    source.addEventListener('change', filter);
    search.addEventListener('input', filter);
    reset.addEventListener('click', () => { search.value = source.value = ''; filter(); search.focus(); });
    more.addEventListener('click', showPage);
    deepLink();
  }
  if (typeof module === 'object' && module.exports) module.exports = {start, valid, date, health};
  else root.DlkMediaNews = {start};
})(typeof window !== 'undefined' ? window : null);
