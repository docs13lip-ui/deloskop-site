/* Поиск только по ссылкам каталога на открытой странице, включая свёрнутые группы. */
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
    if (!items.length) return;

    const input = document.getElementById('co-find-query');
    const reset = document.getElementById('co-find-reset');
    const status = document.getElementById('co-find-status');
    const list = document.getElementById('co-find-results');
    const empty = document.getElementById('co-find-empty');
    const more = document.getElementById('co-find-more');
    let matches = [];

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
      status.textContent = 'Найдено ' + matches.length + ' из ' + items.length +
        (more.hidden ? ' · Показано ' + list.children.length : '');
      if (start && list.children[start]) list.children[start].firstChild.focus();
    }

    function update() {
      const query = input.value.trim();
      list.textContent = '';
      reset.hidden = !input.value;
      matches = query ? find(items, query) : [];
      list.hidden = !matches.length;
      empty.hidden = !query || matches.length > 0;
      if (query) {
        showBatch();
      } else {
        more.hidden = true;
        status.textContent = 'Поиск по карточкам на этой странице · Всего ' + items.length;
      }
    }

    function clear() {
      input.value = '';
      update();
      input.focus();
    }

    input.addEventListener('input', update);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing) clear();
    });
    reset.addEventListener('click', clear);
    more.addEventListener('click', showBatch);
    update();
    box.hidden = false;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {normalize, company, find};
  if (typeof document !== 'undefined') init();
})();
