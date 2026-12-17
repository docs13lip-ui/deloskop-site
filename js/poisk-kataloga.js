/* Подборка фильтруется в браузере. В общий поиск переходим только по команде пользователя. */
(function () {
  'use strict';

  function normalize(value) {
    return value.toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();
  }

  function company(href, name, caption, region) {
    const path = /^\/company\/(\d{10})-[a-z0-9-]+\/$/.exec(href);
    if (!path) return null;
    const city = caption.split('·')[0].trim();
    const place = city.startsWith('ОКВЭД') || city === region
      ? region || '' : [city, region].filter(Boolean).join(' · ');
    return {href, name, inn: path[1], place, text: normalize(name + ' ' + place)};
  }

  function find(companies, query) {
    const words = normalize(query);
    if (!words) return [];
    // Вставка ИНН из реквизитов, например «ИНН: 2310 031 475».
    const digits = words.replace(/^инн /, '').replace(/ /g, '');
    if (/^\d{10,}$/.test(digits)) return companies.filter(item => item.inn === digits);
    const parts = words.split(' ');
    return companies.filter(item => parts.every(part =>
      item.text.includes(part) || item.inn.startsWith(part)));
  }

  function lookup(query, validator) {
    const raw = query.trim();
    if (!raw) return {error: 'Введите ИНН, название компании или город.'};
    const token = raw.replace(/^(?:инн|inn)[\s:№]*/i, '').replace(/[\s\-‐-―]/g, '');
    if (!/^\d{10}(?:\d{2})?$/.test(token)) return {text: raw};
    if (!validator) return {error: 'Проверка номера недоступна. Откройте поиск на главной.'};
    if (!validator.ok(token) || /^0+$/.test(token)) return {error: 'Сверьте цифры ИНН с документами.'};
    return {inn: token};
  }

  function init() {
    const box = document.getElementById('co-find');
    if (!box) return;
    const items = [];
    document.querySelectorAll('.co-sec[id^="o-"] .co-sos--cols > li').forEach(row => {
      const link = row.querySelector('a');
      const info = row.querySelector('.caption');
      if (!link || !info) return;
      const item = company(link.getAttribute('href'), link.textContent, info.textContent, info.dataset.region);
      if (item) items.push(item);
    });


    const input = document.getElementById('co-find-query');
    const reset = document.getElementById('co-find-reset');
    const status = document.getElementById('co-find-status');
    const list = document.getElementById('co-find-results');
    const empty = document.getElementById('co-find-empty');
    const more = document.getElementById('co-find-more');
    const form = document.getElementById('co-find-all');
    const submit = form.querySelector('button[type="submit"]');
    let matches = [];

    function searchRussia(event) {
      event.preventDefault();
      const request = lookup(input.value, window.DlkInn);
      if (request.error) {
        status.textContent = request.error;
        empty.hidden = true;
        input.focus();
        return;
      }
      if (request.inn && request.inn.length === 10) {
        location.assign('/?inn=' + request.inn);
        return;
      }
      // Текст и ИНН ИП передаются только в этой вкладке. В ссылке лишь разовая метка.
      try {
        const tag = Array.from(crypto.getRandomValues(new Uint8Array(16)),
          n => n.toString(16).padStart(2, '0')).join('');
        sessionStorage.setItem('dlk_catalog_once', JSON.stringify({tag, at: Date.now(), request}));
        location.assign('/#catalog-' + tag);
      } catch (_) {
        empty.hidden = true;
        status.textContent = 'Не удалось перенести запрос. ';
        const home = document.createElement('a');
        home.href = '/#inn';
        home.textContent = 'Введите его на главной';
        status.appendChild(home);
      }
    }

    function showBatch() {
      const start = list.children.length;
      matches.slice(start, start + 8).forEach(item => {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.href = item.href;
        link.textContent = item.name;
        const info = document.createElement('span');
        info.className = 'caption';
        info.textContent = ['ИНН ' + item.inn, item.place].filter(Boolean).join(' · ');
        link.appendChild(info);
        row.appendChild(link);
        list.appendChild(row);
      });
      more.hidden = list.children.length >= matches.length;
      status.textContent = matches.length ? 'В подборке найдено ' + matches.length +
        (more.hidden ? '' : ' · Показано ' + list.children.length) : '';
      if (start && list.children[start]) list.children[start].firstChild.focus();
    }

    function update() {
      const query = input.value.trim();
      const request = lookup(query, window.DlkInn);
      submit.textContent = request.inn ? 'Проверить по ИНН' : 'Поиск по России';
      list.textContent = '';
      reset.hidden = !input.value;
      matches = query ? find(items, query) : [];
      list.hidden = !matches.length;
      empty.hidden = !query || matches.length > 0 || !!request.inn;
      if (query) {
        showBatch();
        if (request.inn && !matches.length) {
          status.textContent = 'Можно получить онлайн-отчёт без готовой карточки.';
        }
      } else {
        more.hidden = true;
        status.textContent = 'Карточек в подборке — ' + items.length;
      }
    }

    function clear() {
      input.value = '';
      update();
      input.focus();
    }

    form.addEventListener('submit', searchRussia);
    input.addEventListener('input', update);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing) clear();
    });
    reset.addEventListener('click', clear);
    more.addEventListener('click', showBatch);
    update();
    box.hidden = false;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {normalize, company, find, lookup};
  if (typeof document !== 'undefined') init();
})();
