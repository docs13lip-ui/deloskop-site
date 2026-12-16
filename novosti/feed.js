/* Сама лента читается без JS. Фильтры работают локально, в API нет данных читателя. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const articles = all('#stories .story');
  const topics = all('button[data-filter]');
  const search = byId('news-search');
  const clean = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim();
  // В текстах и поиске приводим варианты одного термина к общей форме.
  // Названия и адреса в каталоге источников оставляем без подмен.
  const storyText = s => clean(s)
    .replace(/(^|[^а-яa-z0-9])(\d+)\s*-?\s*фз(?=$|[^а-яa-z0-9])/g, '$1$2-фз')
    .replace(/(^|[^а-яa-z0-9])(?:cny|юан(?:ь|я|ю|ем|е|и|ей|ям|ями|ях))(?=$|[^а-яa-z0-9])/g, '$1юань');
  const texts = articles.map(card => storyText(Array.from(card.querySelectorAll(
    '.story-meta strong, time, h3, .audience, .fact, .news-comment, .story-bottom'
  ), el => el.textContent).join(' ')));
  const topicSelect = byId('topic-filter');
  const audience = byId('role-filter');
  const tags = articles.map(card => [card.dataset.roles, card.dataset.activities].join(' ').split(' '));
  const broaden = byId('broaden');
  const keepRole = byId('keep-role'), keepTopic = byId('keep-topic');
  const savedButton = byId('saved-filter');
  const note = byId('save-note');
  const known = new Set(articles.map(a => a.id));
  const storeKey = 'deloskop.news.saved.v1';
  const size = 5;
  let topic = '', limit = size, savedOnly = false, temporary = false;

  function readSaved() {
    try {
      const ids = JSON.parse(localStorage.getItem(storeKey) || '[]');
      return new Set(Array.isArray(ids) ? ids.filter(id => known.has(id)) : []);
    } catch { return new Set(); }
  }
  let saved = readSaved();
  function refreshMarks() {
    byId('saved-count').textContent = saved.size;
    for (const card of articles) {
      const b = card.querySelector('.save');
      const active = saved.has(card.id);
      b.hidden = false;
      b.setAttribute('aria-pressed', String(active));
      b.querySelector('span').textContent = active ? 'Сохранено' : 'Сохранить';
      b.title = active ? 'Убрать из сохранённых' : 'Сохранить в этом браузере';
    }
  }
  function filter() {
    topicSelect.value = topic;
    const words = storyText(search.value).split(' ');
    let n = 0;
    savedButton.setAttribute('aria-pressed', String(savedOnly));
    for (const b of topics) b.setAttribute('aria-pressed', String(topic === b.dataset.filter));
    articles.forEach((card, i) => {
      const match = (!savedOnly || saved.has(card.id)) && (!topic || card.dataset.topic === topic)
        && (!audience.value || tags[i].includes(audience.value))
        && words.every(w => texts[i].includes(w));
      card.hidden = !match || ++n > limit;
    });
    let label = n ? 'Показано ' + Math.min(limit, n) + ' из ' + n : 'Совпадений нет. Измените запрос или фильтры.';
    if (savedOnly && !saved.size) label = 'Пока пусто. Нажмите на закладку у нужного разбора.';
    broaden.hidden = true;
    if (!n && topic && audience.value && !clean(search.value) && !savedOnly) {
      const byRole = tags.filter(row => row.includes(audience.value)).length;
      const byTopic = articles.filter(card => card.dataset.topic === topic).length;
      if (byRole || byTopic) {
        label = 'Совпадений нет. Можно оставить один фильтр.';
        keepRole.hidden = !byRole;
        keepTopic.hidden = !byTopic;
        keepRole.textContent = audience.selectedOptions[0].textContent + ' · все темы (' + byRole + ')';
        keepTopic.textContent = topic + ' · для всех (' + byTopic + ')';
        broaden.hidden = false;
      }
    }
    byId('results').textContent = label;
    const reset = byId('clear');
    reset.hidden = !topic && !audience.value && !search.value && !savedOnly;
    reset.textContent = savedOnly && !saved.size ? 'Все разборы' : 'Сбросить';
    byId('more').hidden = n <= limit;
    byId('more').textContent = 'Показать ещё ' + Math.max(0, Math.min(size, n - limit));
    note.hidden = !savedOnly && !temporary;
    note.textContent = temporary ? 'Сохранение в браузере недоступно. Закладки видны до обновления страницы.' :
      'Ваши закладки хранятся только в этом браузере.';
  }
  function reset() {
    audience.value = ''; search.value = ''; topic = ''; savedOnly = false;
  }
  function change() {
    limit = size;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    filter();
    const first = articles.find(a => !a.hidden);
    if (first) first.querySelector('.advice').open = true;
    if (clean(search.value)) {
      for (const card of articles) if (!card.hidden) card.querySelector('.advice').open = true;
    }
  }
  function anchor() {
    const i = articles.findIndex(card => '#' + card.id === location.hash);
    if (i < 0) return;
    if (articles[i].hidden) {
      reset(); limit = Math.max(size, i + 1);
      filter();
    }
    articles[i].querySelector('.advice').open = true;
    articles[i].focus({preventScroll: true});
    articles[i].scrollIntoView({block: 'start'});
  }
  for (const [index, card] of articles.entries()) {
    card.querySelector('.save').onclick = () => {
      // Другая вкладка могла изменить закладки до события storage.
      if (!temporary) saved = readSaved();
      const removing = saved.has(card.id);
      if (removing) saved.delete(card.id);
      else saved.add(card.id);
      try {
        if (saved.size) localStorage.setItem(storeKey, JSON.stringify([...saved]));
        else localStorage.removeItem(storeKey);
      } catch { temporary = true; }
      refreshMarks();
      filter();
      if (savedOnly && removing) {
        const next = articles.slice(index + 1).find(a => !a.hidden)
          || articles.filter(a => !a.hidden).pop();
        (next ? next.querySelector('.save') : byId('clear')).focus();
      } else if (!temporary && !savedOnly) {
        note.hidden = false;
        note.textContent = removing ? 'Закладка удалена.' : 'Сохранено в этом браузере. Откройте «Сохранённые», чтобы вернуться к разбору.';
      }
    };
  }
  window.addEventListener('storage', e => {
    if (!temporary && (e.key === storeKey || e.key === null)) {
      saved = readSaved(); refreshMarks(); filter();
    }
  });
  for (const b of topics) b.onclick = () => { topic = b.dataset.filter; change(); };
  topicSelect.onchange = () => { topic = topicSelect.value; change(); };
  audience.onchange = search.oninput = change;
  savedButton.onclick = () => {
    const next = !savedOnly;
    reset(); savedOnly = next; change();
  };
  byId('more').onclick = () => {
    const first = articles.filter(a => a.hidden);
    limit += size; filter();
    const item = first.find(a => !a.hidden);
    if (clean(search.value)) {
      for (const card of first) if (!card.hidden) card.querySelector('.advice').open = true;
    }
    if (item) item.focus();
  };
  function showGroup() {
    change();
    articles.find(card => !card.hidden)?.focus();
  }
  keepRole.onclick = () => { topic = ''; showGroup(); };
  keepTopic.onclick = () => { audience.value = ''; showGroup(); };
  byId('clear').onclick = () => { reset(); change(); search.focus(); };
  byId('news-filters').hidden = savedButton.hidden = false;
  window.addEventListener('hashchange', anchor);
  refreshMarks(); filter(); anchor();

  const directory = byId('source-search');
  const result = byId('source-result');
  const groups = all('#sources details');
  directory.parentElement.hidden = false;
  directory.oninput = () => {
    const query = clean(directory.value).replace(/банкротств[ао]/g, 'банкротств');
    const words = query.split(' ');
    let total = 0;
    for (const group of groups) {
      const links = Array.from(group.querySelectorAll('a'));
      let count = 0;
      for (const a of links) {
        const text = clean(a.textContent + ' ' + a.hostname + ' ' + group.querySelector('summary').firstChild.textContent);
        a.hidden = !words.every(w => text.includes(w));
        if (!a.hidden) count++;
      }
      group.querySelector('small').textContent = count;
      group.hidden = !count;
      group.open = !!query && !!count;
      total += count;
    }
    result.hidden = !query;
    result.textContent = total ? 'Найдено источников — ' + total : 'Ничего не найдено. Попробуйте другое название.';
  };

  const date = new Intl.DateTimeFormat('ru-RU', {timeZone:'Europe/Moscow', day:'2-digit', month:'2-digit', year:'numeric'});
  const instant = new Intl.DateTimeFormat('ru-RU', {timeZone:'Europe/Moscow', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'});
  const value = (s, decimals) => typeof s === 'string' && /^\d{1,8}\.\d+$/.test(s) && Number(s) > 0
    ? Number(s).toFixed(decimals).replace('.', ',') : '';
  function day(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const stamp = Date.parse(iso + 'T00:00:00+03:00');
    return Number.isFinite(stamp) && stamp <= Date.now() ? date.format(stamp) : '';
  }
  const bank = /^https:\/\/www\.cbr\.ru\/press\/(?:event\/\?id=\d{1,16}|PR\/\?file=[\w-]{1,120}\.html?)$/;
  function show(data) {
    const info = data.sources || {};
    const valid = k => ['ok','stale'].includes(info[k]?.status) && Number.isFinite(Date.parse(info[k].checked_at));
    const mark = k => info[k]?.status === 'stale' ? ' · из сохранённой копии' : '';
    const key = data.key, fx = data.fx;
    if (valid('key') && day(key?.date) && value(key.value, 2)) {
      byId('key-value').textContent = value(key.value, 2) + '%';
      byId('key-date').textContent = 'На ' + day(key.date) + mark('key');
    } else byId('key-date').textContent = 'Данные недоступны';
    const currencies = ['USD', 'EUR', 'CNY'];
    if (valid('fx') && day(fx?.date) && currencies.every(c => value(fx[c], 4))) {
      for (const code of currencies) byId('rate-' + code).textContent = value(fx[code], 4);
      byId('fx-date').textContent = '₽ за единицу на ' + day(fx.date) + mark('fx') + ' →';
    } else byId('fx-date').textContent = 'Курсы недоступны. Проверить на сайте ЦБ →';
    const channels = ['events','press'].filter(valid);
    const seen = new Set();
    const list = byId('official');
    const news = (Array.isArray(data.news) ? data.news : []).filter(item => {
      const when = Date.parse(item?.published_at);
      if (!item || !channels.includes(item.source) || typeof item.url !== 'string' || !bank.test(item.url) ||
          typeof item.title !== 'string' || !item.title.trim() || item.title.length > 500 ||
          !(when <= Date.now() && when >= Date.now() - 30 * 86400000) || seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    }).slice(0,40);
    const status = byId('fresh');
    if (!channels.length) {
      status.textContent = 'Не удалось получить сообщения. Открыть их можно на сайте Банка России.';
    } else {
      const last = Math.min(...channels.map(k => Date.parse(info[k].checked_at)));
      const flags = [];
      if (channels.length < 2) flags.push('Доступна часть сообщений.');
      if (channels.some(k => info[k].status === 'stale')) flags.push('Есть сохранённая копия.');
      if (!news.length) flags.push('Нет сообщений за 30 дней.');
      status.textContent = [...flags, 'Проверено ' + instant.format(last) + ' мск'].join(' ');
    }
    const more = byId('more-cbr');
    let start = 0;
    function next() {
      const batch = news.slice(start, start + size);
      for (const item of batch) {
        const li = document.createElement('li');
        const t = document.createElement('time');
        t.dateTime = item.published_at;
        t.textContent = instant.format(Date.parse(item.published_at)) + (item.source === 'press' ? ' · Пресс-релиз' : ' · Событие');
        const a = document.createElement('a');
        a.href = item.url;
        a.textContent = item.title.replace(/\s+\(\d{2}\.\d{2}\.\d{4}\)$/, '') + ' →';
        li.append(t, a); list.append(li);
      }
      if (start && batch.length) list.children[start].querySelector('a').focus();
      start += batch.length;
      more.hidden = start >= news.length;
    }
    next(); more.onclick = next;
  }
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 10500);
  byId('fresh').textContent = 'Получаем сообщения Банка России…';
  fetch('https://api.deloskop.ru/api/novosti', {credentials:'omit', referrerPolicy:'no-referrer',signal:abort.signal})
    .then(r => r.ok ? r.json() : null)
    .then(data => show(data || {}), () => show({}))
    .finally(() => clearTimeout(timer));
})();
