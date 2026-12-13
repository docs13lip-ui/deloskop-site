/* Сама лента читается без JS. Фильтры работают локально, в API нет данных читателя. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const articles = all('#stories .story');
  const topics = all('button[data-filter]');
  const search = byId('news-search');
  const clean = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim();
  const texts = articles.map(s => clean(s.textContent));
  const size = 5;
  let topic = '', limit = size;

  function filter() {
    const words = clean(search.value).split(' ');
    let n = 0;
    for (const b of topics) b.setAttribute('aria-pressed', String(topic === b.dataset.filter));
    articles.forEach((card, i) => {
      const match = (!topic || card.dataset.topic === topic) && words.every(w => texts[i].includes(w));
      card.hidden = !match || ++n > limit;
    });
    byId('results').textContent = n ? 'Показано ' + Math.min(limit, n) + ' из ' + n :
      'Совпадений нет. Попробуйте другую тему или сократите запрос.';
    byId('clear').hidden = n > 0;
    byId('more').hidden = n <= limit;
    byId('more').textContent = 'Показать ещё ' + Math.max(0, Math.min(size, n - limit));
  }
  function change(t) {
    topic = t;
    limit = size;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    filter();
  }
  function anchor() {
    const i = articles.findIndex(card => '#' + card.id === location.hash);
    if (i < 0) return;
    if (articles[i].hidden) {
      topic = ''; search.value = ''; limit = Math.max(size, i + 1);
      filter();
    }
    articles[i].focus({preventScroll: true});
    articles[i].scrollIntoView({block: 'start'});
  }
  for (const b of topics) b.onclick = () => change(b.dataset.filter);
  search.oninput = () => change(topic);
  byId('more').onclick = () => {
    const first = articles.filter(a => a.hidden);
    limit += size; filter();
    const item = first.find(a => !a.hidden);
    if (item) item.focus();
  };
  byId('clear').onclick = () => {search.value = ''; change(''); search.focus();};
  document.querySelector('.topics').hidden = document.querySelector('.desk-search').hidden = false;
  window.addEventListener('hashchange', anchor);
  filter(); anchor();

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
