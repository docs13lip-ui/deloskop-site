/* Сравниваем только один год и только по опубликованным карточкам. */
(function () {
  'use strict';
  const pageSize = 6;
  function clean(s) {
    return s.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[^а-яa-z0-9]/g, '');
  }
  function select(rows, sector, query, metric) {
    const term = clean(query);
    const matches = rows.filter(r => (!sector || r.sector === sector) &&
      (!term || clean(r.name).includes(term) || r.path.slice(9, 19).includes(term)));
    const sorted = matches.filter(r => Number.isFinite(r[metric]))
      .sort((a, b) => b[metric] - a[metric] || b.revenue - a.revenue || a.name.localeCompare(b.name, 'ru'));
    return {sorted, skipped: matches.length - sorted.length};
  }
  function display(row, key) {
    if (!Number.isFinite(row[key])) return '—';
    if (key === 'change') {
      return (row.change > 0 ? '+' : '') + String(row.change).replace('.', ',').replace('-', '−') + ' %';
    }
    return key === 'profit' ? row.result : row.amount;
  }
  function init(root, data) {
    const rows = data.rows;
    if (!Number.isInteger(data.year) || !Array.isArray(rows) || !rows.length ||
        !rows.every(r => /^\/company\/\d{10}-[a-z0-9-]+\/$/.test(r.path) &&
          r.name && r.sector && Number.isFinite(r.revenue) && r.revenue > 0)) return;
    const get = name => root.querySelector('#ry-' + name);
    const list = get('list'), sort = get('sort'), sector = get('sector'), query = get('query');
    const count = get('count'), more = get('more'), panel = get('pair'), note = get('note');
    const fields = {revenue: 'Выручка', profit: 'Чистая прибыль', change: 'Изменение выручки'};
    root.querySelector('.ry-heading span').textContent = data.year + ' год';
    const picked = new Set();
    const boxes = new Map();
    let limit, ranked;
    function put(parent, tag, content, cls) {
      const el = document.createElement(tag);
      if (content !== null) el.textContent = content;
      if (cls) el.className = cls;
      parent.append(el);
      return el;
    }
    function org(parent, r) {
      const a = put(parent, 'a', r.name);
      a.href = r.path;
      const place = [r.place, 'ИНН ' + r.path.slice(9, 19)].filter(Boolean);
      put(parent, 'small', place.join(' · '));
    }
    function source(items) {
      const names = new Set(items.map(r => [r.source, r.date && ('на ' + r.date)].filter(Boolean).join(' ')));
      return [...names].join('. ');
    }
    function updatePair(focus) {
      for (const [r, box] of boxes) {
        box.checked = picked.has(r);
        box.disabled = picked.size === 2 && !box.checked;
      }
      panel.replaceChildren();
      panel.hidden = !picked.size;
      if (!picked.size) return;
      const two = picked.size === 2;
      const title = put(panel, 'h3', two ? 'Сравнение за ' + data.year + ' год' : 'Выберите вторую компанию');
      title.id = 'ry-pair-title';
      panel.setAttribute('aria-labelledby', title.id);
      panel.setAttribute('role', 'group');
      const grid = put(panel, 'div', null, 'ry-cards');
      for (const r of picked) {
        const col = put(grid, 'div', null, 'ry-col');
        const remove = put(col, 'button', '×');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Убрать из сравнения ' + r.name);
        remove.onclick = () => {
          picked.delete(r);
          updatePair(false);
          (panel.querySelector('button') || boxes.get(r) || query).focus();
        };
        org(col, r);
        put(col, 'small', r.sector);
        if (two) {
          const dl = put(col, 'dl', null);
          for (const k of Object.keys(fields)) {
            put(dl, 'dt', fields[k]);
            put(dl, 'dd', display(r, k));
          }
        }
      }
      if (two) {
        const incomplete = [...picked].some(r => r.change === null || r.profit === null);
        put(panel, 'p', source([...picked]) + (incomplete ? '. Прочерк — нет сопоставимых данных.' : ''), 'co-src');
        put(panel, 'p', 'Сравнение этих цифр бесплатно. Две проверки спишутся, только если на следующей странице нажать «Сравнить».', 'ry-explain');
        const a = put(panel, 'a', 'Перейти к проверке двух компаний →');
        const [first, second] = [...picked].map(r => r.path.slice(9, 19));
        a.href = '/sravnit/?a=' + first + '&b=' + second;
        a.rel = 'nofollow';
        if (focus) panel.focus();
      } else {
        put(panel, 'p', 'Можно сменить отрасль или запрос. Первая компания останется в сравнении.', 'ry-explain');
      }
    }
    function paint(start) {
      const key = sort.value;
      for (const [i, r] of ranked.slice(start, limit).entries()) {
        const li = put(list, 'li', null);
        const label = put(li, 'label', null);
        const box = put(label, 'input', null);
        box.type = 'checkbox';
        box.setAttribute('aria-label', 'Добавить в сравнение ' + r.name + ', ИНН ' + r.path.slice(9, 19));
        box.checked = picked.has(r);
        box.disabled = picked.size === 2 && !box.checked;
        boxes.set(r, box);
        box.onchange = () => {
          if (box.checked && picked.size < 2) picked.add(r);
          else picked.delete(r);
          updatePair(true);
        };
        const left = put(li, 'div', null);
        org(left, r);
        const right = put(li, 'div', null, 'ry-figure');
        put(right, 'b', display(r, key));
        put(right, 'small', fields[key]);
        if (start && !i) box.focus();
      }
      const shown = Math.min(ranked.length, limit);
      more.hidden = ranked.length <= limit;
      note.textContent = source(ranked.slice(0, shown));
      return shown;
    }
    function render() {
      limit = pageSize;
      list.replaceChildren();
      boxes.clear();
      const {sorted, skipped} = select(rows, sector.value, query.value, sort.value);
      ranked = sorted;
      function page(start) {
        const n = paint(start);
        count.textContent = (n ? 'Показано ' + n + ' из ' + ranked.length :
          skipped ? 'Нет данных по этому показателю.' : 'Совпадений нет. Смените отрасль или запрос.') +
          (skipped && n ? ' Без данных по показателю — ' + skipped + '.' : '');
      }
      page(0);
      more.onclick = () => {
        const start = limit;
        limit += pageSize;
        page(start);
      };
    }
    for (const name of [...new Set(rows.map(r => r.sector))].sort((a,b) => a.localeCompare(b,'ru'))) {
      put(sector, 'option', name).value = name;
    }
    sector.onchange = sort.onchange = query.oninput = render;
    render();
    root.hidden = false;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {select, display}; return;
  }
  const root = document.getElementById('otrasli');
  if (root) fetch('/reyting/otrasli.json', {credentials:'omit'})
    .then(r => r.ok ? r.json() : null)
    .then(data => { if (data) init(root, data); })
    .catch(() => { root.hidden = true; }); // Остаются обычные таблицы с источниками.
})();
