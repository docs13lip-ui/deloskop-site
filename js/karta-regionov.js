/* Карта каталога. Никаких запросов к API или картографическим сервисам.
   Официальную статистику подключать только после проверки по tests/statistika_regionov.py.
   В этом случае в шаблоне #karta указать data-statistika="/data/statistika-regionov.json". */
(function () {
  'use strict';
  const forms = {ooo: 'ООО', ao: 'АО', pao: 'ПАО', oao: 'ОАО', zao: 'ЗАО', other: 'Другие'};
  const allForms = {ip: 'ИП', kfh: 'КФХ', ...forms};
  const num = n => n.toLocaleString('ru-RU');
  const label = (n, one, few, many) => num(n) + ' ' + (
    n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one :
      n % 10 >= 2 && n % 10 <= 4 ? few : many);
  const cards = n => label(n, 'карточка', 'карточки', 'карточек');

  function group(items, contours, sector) {
    const byName = new Map(), groups = {}, used = new Set();
    function add(code, name) {
      groups[code] = {code, name, items: [], counts: Object.fromEntries(Object.keys(forms).map(k => [k, 0]))};
    }
    for (const [code, area] of Object.entries(contours)) {
      byName.set(area.name, code);
      add(code, area.name);
    }
    add('unknown', 'Без региона на карте');
    for (const item of items) {
      const match = /^\/company\/(\d{10})-[a-z0-9-]+\/$/.exec(item.href);
      if (!match || used.has(match[1])) continue;
      used.add(match[1]);
      if (sector && item.sector !== sector) continue;
      // Первые цифры ИНН не обязательно совпадают с текущим адресом.
      const area = groups[byName.get(item.region) || 'unknown'];
      const first = item.name.trim().split(/\s+/)[0].toUpperCase();
      const form = Object.keys(forms).find(k => forms[k] === first) || 'other';
      area.items.push({...item, inn: match[1], form});
      area.counts[form]++;
    }
    return groups;
  }

  function compare(regions, first, second) {
    if (!first || !second || first === second || first === 'unknown' || second === 'unknown') return [];
    if (!regions[first] || !regions[second]) return [];
    return [first, second].map(code => ({
      code, name: regions[code].name, count: regions[code].items.length
    }));
  }

  // Выбор живёт только на открытой карте, отдельно от списка текущего региона.
  // Открытие формы заполняет ИНН. Само сравнение запускают на следующей странице.
  function companyPicker(make, results, list, title, region) {
    const chosen = new Map();
    const panel = make('div'), names = make('div'), hint = make('p'), action = make('a');
    panel.id = 'kr-chosen';
    panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Компании для сравнения');
    names.className = 'kr-names';
    hint.className = 'caption';
    hint.id = 'kr-cost';
    hint.setAttribute('role', 'status');
    action.className = 'btn btn--primary';
    action.textContent = 'К сравнению →';
    action.rel = 'nofollow';
    action.setAttribute('aria-describedby', hint.id);
    panel.append(names, hint, action);
    results.before(panel);
    const intro = make('p', 'Для сравнения отметьте две компании. Их можно выбрать из разных регионов.');
    intro.className = 'caption';
    title.after(intro);

    function sync(input) {
      input.checked = chosen.has(input.value);
      input.disabled = chosen.size === 2 && !input.checked;
    }

    function render() {
      list.querySelectorAll('.kr-pick input').forEach(sync);
      const full = chosen.size === 2;
      panel.hidden = !chosen.size;
      intro.hidden = chosen.size > 0;
      action.hidden = !full;
      action.removeAttribute('href');
      if (full) {
        const [first, second] = chosen.keys();
        action.href = '/sravnit/?a=' + first + '&b=' + second;
      }
      hint.textContent = full
        ? 'Откроется форма с двумя ИНН. Вы потратите 2 проверки, только если нажмёте «Сравнить» на следующей странице.'
        : 'Выберите вторую компанию в этом или другом регионе.';
      names.replaceChildren();
      for (const [inn, name] of chosen) {
        const chip = make('div'), info = make('span', name), remove = make('button', '×');
        const caption = make('span', 'ИНН ' + inn);
        caption.className = 'caption';
        info.append(caption);
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Убрать из сравнения ' + name + ', ИНН ' + inn);
        remove.addEventListener('click', () => {
          chosen.delete(inn);
          render();
          (chosen.size ? names.querySelector('button') : results.hidden ? region : title).focus();
        });
        chip.append(info, remove);
        names.append(chip);
      }
    }

    function checkbox(item) {
      const label = make('label'), input = make('input');
      label.className = 'kr-pick';
      input.type = 'checkbox';
      input.autocomplete = 'off';
      input.value = item.inn;
      input.setAttribute('aria-label', 'К сравнению · ' + item.name + ', ИНН ' + item.inn);
      sync(input);
      input.addEventListener('change', () => {
        if (!input.checked) chosen.delete(item.inn);
        else if (chosen.size < 2) chosen.set(item.inn, item.name);
        render();
        if (chosen.size === 2) {
          action.focus({preventScroll: true});
          panel.scrollIntoView({block: 'center'});
        }
      });
      label.append(input);
      return label;
    }
    return {panel, checkbox};
  }

  function verified(data, contours) {
    if (!data || data.version !== 1 || !data.regions ||
        typeof data.source !== 'string' || typeof data.asOf !== 'string' ||
        !/^https:\/\/(?:(?:www\.)?nalog\.gov\.ru|data\.nalog\.ru)\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*\/?$/.test(data.source) ||
        data.source.split('/').some(s => s === '.' || s === '..') ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.asOf)) return false;
    const date = new Date(data.asOf + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== data.asOf ||
        date.getTime() > Date.now() + 10800000) return false;
    const codes = Object.keys(contours);
    return Object.keys(data.regions).length === codes.length && codes.every(code => {
      const row = data.regions[code];
      return row && [...Object.keys(allForms), 'legal', 'total'].every(k =>
        Number.isSafeInteger(row[k]) && row[k] >= 0 && row[k] <= 99999999) && row.total > 0 &&
        Object.keys(forms).reduce((n, k) => n + row[k], 0) === row.legal &&
        row.total === row.legal + row.ip + row.kfh;
    });
  }

  function init(doc, contours) {
    const root = doc.getElementById('karta');
    if (!root || !contours) return;
    const el = key => doc.getElementById('kr-' + key);
    const make = (tag, text) => {
      const node = doc.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const items = [], sectors = new Map();
    doc.querySelectorAll('.co-sec[id^="o-"]').forEach(section => {
      // Заголовки небольших отраслей могут быть без ссылки. Число в h2 и
      // счётчики общего каталога не подходят для подсчёта выбранной группы.
      const heading = section.querySelector('h2')?.cloneNode(true);
      heading?.querySelector('.caption')?.remove();
      if (heading?.textContent.trim()) sectors.set(section.id, heading.textContent.trim());
      section.querySelectorAll('.co-sos--cols > li').forEach(li => {
        const a = li.querySelector('a'), detail = li.querySelector('.caption');
        if (a && detail) items.push({name: a.textContent, href: a.getAttribute('href'),
          region: detail.dataset.region, caption: detail.textContent, sector: section.id});
      });
    });
    const catalog = group(items, contours);
    let regions = catalog;
    const areas = Object.values(regions).filter(r => r.code !== 'unknown').sort((a,b) => a.name.localeCompare(b.name, 'ru'));
    const svg = el('svg'), view = el('view'), choices = el('region'), tip = el('tip');
    const filters = make('div'), pair = make('div');
    filters.className = 'kr-filters';
    pair.id = 'kr-pair';
    pair.setAttribute('aria-live', 'polite');
    el('modes').after(filters, pair);
    function field(key, title, placeholder) {
      const wrapper = make('label'), caption = make('span', title), input = make('select');
      wrapper.className = 'kr-field';
      caption.className = 'caption';
      input.id = 'kr-' + key;
      input.add(new Option(placeholder, ''));
      wrapper.append(caption, input);
      filters.appendChild(wrapper);
      return input;
    }
    const sector = field('sector', 'Отрасль по основному ОКВЭД', 'Все отрасли');
    const second = field('compare', 'Сравнить с регионом', 'Без сравнения');
    for (const [id, title] of [...sectors].sort((a,b) => a[1].localeCompare(b[1], 'ru'))) {
      sector.add(new Option(title, id));
    }
    sector.disabled = !sectors.size;
    const paths = {}, dots = {};
    let selected = '77', displayed = '', zoom = 1, stats = null, official = false;
    let filtered = [], cursor = 0;
    const count = code => official ? stats.regions[code].total : regions[code].items.length;
    const steps = () => official ? [1, 10000, 50000, 100000] : [1, 3, 10, 30];
    const content = code => official ? num(count(code)) + ' в реестрах' : cards(count(code));
    const buckets = code => steps().filter(x => count(code) >= x).length;
    function shape(tag, code, attributes) {
      const node = doc.createElementNS(svg.namespaceURI, tag);
      node.setAttribute('data-code', code);
      for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
      svg.appendChild(node);
      return node;
    }
    for (const region of areas) {
      const code = region.code;
      choices.add(new Option(region.name, code));
      second.add(new Option(region.name, code));
      paths[code] = shape('path', code, {d: contours[code].d});
    }
    if (catalog.unknown.items.length) choices.add(new Option(catalog.unknown.name, 'unknown'));
    for (const code of ['77', '78', '92']) {
      const area = contours[code];
      dots[code] = shape('circle', code, {cx: area.x, cy: area.y, r: 7});
    }
    const pin = doc.createElementNS(svg.namespaceURI, 'circle');
    pin.setAttribute('class', 'kr-pin');
    svg.appendChild(pin);
    const picker = companyPicker(make, el('results'), el('links'), el('list-title'), choices);

    // В индексе учтены все страницы каталога. Без отдельной страницы
    // региона открываем только доступную на этой карте выборку.
    const back = make('button', '← К списку регионов');
    back.type = 'button';
    back.className = 'kr-index-link';
    back.hidden = true;
    el('list-title').before(back);
    let fromIndex = null;
    back.addEventListener('click', () => {
      if (!fromIndex) return;
      const {button, area, industry, other, mode} = fromIndex;
      fromIndex = null;
      official = mode;
      selected = area;
      sector.value = industry;
      second.value = other;
      draw(); center();
      const details = button.closest('details');
      if (details) details.open = true;
      button.focus({preventScroll: true});
      button.scrollIntoView({block: 'center'});
    });
    const byRegion = new Map(areas.map(area => [area.name, area.code]));
    doc.querySelectorAll('#po-regionam ~ * li > span:first-child').forEach(label => {
      const name = label.textContent.trim(), code = byRegion.get(name);
      const indexCount = Number(label.nextElementSibling?.textContent.replace(/\s/g, ''));
      if (!code) return;
      const button = make('button', name);
      button.type = 'button';
      button.className = 'kr-index-link';
      button.setAttribute('aria-controls', 'kr-results');
      button.setAttribute('aria-label', name + ' · показать на карте');
      button.addEventListener('click', () => {
        fromIndex = {button, area: selected, industry: sector.value, other: second.value, mode: official};
        official = false;
        sector.value = '';
        select(code);
        draw(); center();
        reveal(null, code, indexCount);
      });
      label.replaceWith(button);
    });

    function showBatch() {
      const list = el('links'), start = cursor;
      for (const item of filtered.slice(start, start + 8)) {
        const li = make('li'), a = make('a', item.name);
        a.href = item.href;
        const sub = make('span', 'ИНН ' + item.inn + ' · ' + item.caption);
        sub.className = 'caption'; a.appendChild(sub);
        li.append(a, picker.checkbox(item)); list.appendChild(li);
        cursor++;
      }
      el('more').hidden = cursor >= filtered.length;
      if (start && list.children[start]) list.children[start].firstChild.focus();
    }

    function reveal(form, code = selected, indexCount = null) {
      const viaIndex = indexCount !== null;
      const region = regions[code];
      filtered = region.items.filter(x => !form || x.form === form);
      if (!filtered.length && !viaIndex) return;
      back.hidden = !viaIndex;
      el('index-note')?.remove();
      el('list-title').textContent = [region.name, sectors.get(sector.value), forms[form], cards(filtered.length)].filter(Boolean).join(' · ');
      if (viaIndex && (!filtered.length || indexCount > filtered.length)) {
        const note = make('p', filtered.length
          ? 'На карте только карточки с этой страницы. В списке регионов учтены и другие страницы каталога.'
          : 'В выборке карты пока нет карточек этого региона. Список регионов учитывает и другие страницы каталога.');
        note.className = 'caption';
        el('list-title').after(note);
        note.id = 'kr-index-note';
      }
      el('links').replaceChildren();
      cursor = 0; showBatch();
      el('results').hidden = false;
      el('list-title').focus({preventScroll: true});
      (viaIndex || picker.panel.hidden ? el('results') : picker.panel).scrollIntoView({block: 'start'});
    }

    function display(code) {
      if (displayed === code) return;
      if (paths[displayed]) paths[displayed].classList.remove('kr-current');
      displayed = code;
      const area = contours[code], r = regions[code], n = count(code);
      if (area) {
        paths[code].classList.add('kr-current');
        pin.setAttribute('cx', area.x); pin.setAttribute('cy', area.y);
        pin.setAttribute('r', 8 / Math.sqrt(zoom));
      }
      pin.style.display = area ? '' : 'none';
      el('name').textContent = r.name;
      el('label').textContent = official ? 'Действующие на ' + stats.asOf.split('-').reverse().join('.') : 'Карточки Делоскопа';
      el('total').textContent = official ? content(code) : n ? cards(n) :
        sector.value ? 'Нет карточек этой отрасли' : 'Пока нет карточек';
      const box = el('forms');
      box.replaceChildren();
      const counts = official ? stats.regions[code] : r.counts;
      if (n || official) {
        for (const [key, name] of Object.entries(official ? allForms : forms)) {
          const value = counts[key];
          if (!official && !value && key !== 'oao') continue;
          const link = !official && value > 0;
          const row = make(link ? 'button' : 'div');
          row.className = 'kr-row';
          if (link) {
            row.type = 'button';
            row.setAttribute('aria-label', name + ' · ' + cards(value) + ' · показать список');
            row.addEventListener('click', () => reveal(key));
          }
          const bar = make('span');
          const line = make('i');
          line.style.width = (value && n ? 100 * value / n : 0) + '%';
          bar.appendChild(line);
          row.append(make('span', name), bar, make('b', num(value)));
          box.appendChild(row);
        }
      }
      if (!official) {
        const msg = make('p', n ? 'ИП в этой подборке не представлены.' :
          sector.value ? 'Попробуйте другую отрасль или выберите «Все отрасли».' :
            'Сведения о числе ИП и организаций в регионе пока недоступны.');
        msg.className = 'caption'; box.appendChild(msg);
      }
      el('list').hidden = !r.items.length;
      el('list').textContent = official ? 'Карточки Делоскопа · ' + r.items.length : 'Показать компании →';
    }

    function center() {
      const area = contours[selected];
      if (!area || zoom === 1) return;
      view.scrollLeft = view.scrollWidth * area.x / 1200 - view.clientWidth / 2;
      view.scrollTop = view.scrollHeight * area.y / 660 - view.clientHeight / 2;
    }
    function drawPair() {
      second.disabled = selected === 'unknown';
      if (second.disabled) second.value = '';
      for (const option of second.options) option.disabled = option.value === selected;
      const rows = compare(regions, selected, second.value);
      pair.replaceChildren();
      pair.hidden = !rows.length;
      if (!rows.length) return;
      const title = make('p', (sectors.get(sector.value) || 'Все отрасли') + ' · Карточки в подборке');
      title.className = 'caption';
      pair.appendChild(title);
      for (const row of rows) {
        const item = make(row.count ? 'button' : 'div');
        item.className = 'kr-pair-row';
        item.append(make('span', row.name), make('b', row.count ? cards(row.count) + ' →' : 'Нет карточек'));
        if (row.count) {
          item.type = 'button';
          item.setAttribute('aria-controls', 'kr-results');
          item.addEventListener('click', () => reveal(null, row.code));
        }
        pair.appendChild(item);
      }
    }

    function select(code) {
      if (!regions[code] || (official && code === 'unknown')) return;
      if (code !== selected) el('results').hidden = true;
      // При выборе на карте второго региона меняем их местами.
      if (second.value === code) second.value = selected;
      selected = choices.value = code;
      drawPair();
      display(code); tip.hidden = true;
    }

    function draw() {
      filters.hidden = official;
      if (official) { sector.value = ''; second.value = ''; }
      regions = sector.value ? group(items, contours, sector.value) : catalog;
      const covered = areas.filter(r => regions[r.code].items.length);
      const total = covered.reduce((sum, r) => sum + regions[r.code].items.length, 0);
      const unknown = regions.unknown.items.length;
      el('results').hidden = true;
      el('links').replaceChildren();
      el('coverage').textContent = official ? 'Действующие ИП, КФХ и юридические лица по данным ФНС' :
        cards(total) + ' · ' + label(covered.length, 'регион', 'региона', 'регионов') + ' · Выборка справочника';
      el('origin').replaceChildren();
      if (official) {
        const source = make('a', 'Сводка ФНС');
        source.href = stats.source; source.target = '_blank'; source.rel = 'noopener noreferrer';
        el('origin').append(source, ' на ' + stats.asOf.split('-').reverse().join('.') + '. Переход к компаниям открывает только карточки справочника.');
      } else {
        el('origin').append('На карте только карточки с этой страницы. Регион взят из адреса, форма — из названия. Общей статистики ЕГРЮЛ и ЕГРИП пока нет.');
        if (doc.getElementById('po-regionam')) {
          const index = make('a', 'По регионам');
          index.href = '#po-regionam';
          el('origin').append(' Раздел «', index, '» учитывает и другие страницы каталога.');
        }
        if (unknown) {
          const button = make('button', 'Без региона · ' + unknown);
          button.type = 'button';
          button.addEventListener('click', () => { select('unknown'); reveal(); });
          el('origin').append(' ', button);
        }
      }
      const opt = choices.querySelector('[value="unknown"]');
      if (opt) {
        opt.disabled = opt.hidden = official || !unknown;
        opt.textContent = regions.unknown.name + ' · ' + unknown;
      }
      el('local').setAttribute('aria-pressed', String(!official));
      el('fns').setAttribute('aria-pressed', String(official));
      const scale = el('scale');
      scale.replaceChildren();
      const limits = steps();
      ['Нет карточек', ...limits.map((v, i) => num(v) + (limits[i+1] ? '–' + num(limits[i+1] - 1) : '+'))].forEach((value,i) => {
        const entry = make('span', !i && official ? '0' : value);
        entry.dataset.level = i; scale.appendChild(entry);
      });
      for (const {code} of areas) {
        paths[code].dataset.level = buckets(code);
        if (dots[code]) dots[code].dataset.level = buckets(code);
      }
      displayed = '';
      for (const path of Object.values(paths)) path.classList.remove('kr-current');
      select((official || !unknown) && selected === 'unknown' ? '77' : selected);
    }
    sector.addEventListener('change', draw);
    second.addEventListener('change', () => {
      el('results').hidden = true;
      drawPair();
    });
    svg.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const code = e.target.dataset.code;
      if (!code) { display(selected); tip.hidden = true; return; }
      display(code);
      tip.textContent = regions[code].name + ' · ' + content(code);
      tip.hidden = false;
      const frame = view.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(e.clientX - frame.left + 12, frame.width - tip.offsetWidth - 4)) + 'px';
      const y = e.clientY - frame.top - tip.offsetHeight - 14;
      tip.style.top = (y < 0 ? e.clientY - frame.top + 16 : y) + 'px';
    });
    view.addEventListener('pointerleave', () => { tip.hidden = true; display(selected); });
    // На телефоне браузер расширяет зону касания до соседнего субъекта.
    // Берём точку до такой коррекции. Перетаскивание и масштабирование не выбирают регион.
    let touched = '';
    svg.addEventListener('pointerdown', e => {
      const node = e.pointerType === 'touch' && doc.elementFromPoint(e.clientX, e.clientY);
      touched = node && svg.contains(node) ? node.dataset.code : '';
    });
    svg.addEventListener('pointercancel', () => { touched = ''; });
    svg.addEventListener('click', e => {
      const code = touched || e.target.dataset.code;
      touched = '';
      if (code) select(code);
    });
    choices.addEventListener('change', () => { select(choices.value); center(); });
    function resize(level) {
      zoom = Math.max(1, Math.min(8, level));
      svg.style.width = 100 * zoom + '%';
      el('out').disabled = zoom === 1; el('in').disabled = zoom === 8;
      pin.setAttribute('r', 8 / Math.sqrt(zoom));
      Object.values(dots).forEach(dot => dot.setAttribute('r', 7 / Math.sqrt(zoom)));
      center();
    }
    el('in').addEventListener('click', () => resize(zoom * 2));
    el('out').addEventListener('click', () => resize(zoom / 2));
    el('list').addEventListener('click', () => reveal());
    el('more').addEventListener('click', showBatch);
    el('local').addEventListener('click', () => { official = false; draw(); });
    el('fns').addEventListener('click', () => {
      if (stats) { official = true; el('results').hidden = true; draw(); center(); }
    });
    draw(); root.hidden = false; resize(1);
    if (window.matchMedia('(pointer: coarse)').matches) {
      root.querySelector('.kr-help').textContent = 'Коснитесь региона или выберите его из списка. Кнопка «+» увеличит карту.';
    }
    // В версии без проверенной сводки карта полностью работает офлайн.
    if (root.dataset.statistika === '/data/statistika-regionov.json') {
      fetch(root.dataset.statistika, {credentials: 'omit', redirect: 'error'})
        .then(response => response.ok ? response.json() : null)
        .then(data => {
          if (verified(data, contours)) {
            stats = data;
            el('modes').hidden = false;
          }
        })
        .catch(() => { /* Оставляем режим карточек. */ });
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {group, compare, verified, cards, companyPicker};
  if (typeof document !== 'undefined') init(document, window.DlkKontury);
})();
