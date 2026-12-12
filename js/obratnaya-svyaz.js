/* Исправления и предложения идут в существующую очередь /api/admin/feedback.
   Оценка «Полезно?» хранится отдельно. До открытия диалога токен не запрашиваем. */
(function () {
  'use strict';
  function pageInfo(pathname) {
    if (pathname === '/company/') return {page: pathname, section: 'Каталог и карта', target: '#co-find'};
    if (pathname === '/sravnit/') return {page: pathname, section: 'Сравнение поставщиков', target: '#sv-forma'};
    if (/^\/company\/\d{10}-[a-z0-9-]+\/$/.test(pathname) && pathname.length <= 200)
      return {page: pathname, section: 'Карточка компании', target: '.co-head'};
    return null;
  }

  function validate(message) {
    if (message.trim().length < 8) return 'Опишите, что именно нужно исправить или добавить.';
    if (message.length > 500) return 'Сократите сообщение до 500 знаков.';
    if (/@|(?:\d[\s()+.−–—-]*){10,}|(?:https?:\/\/|www\.)/i.test(message))
      return 'Уберите почту, длинные номера и ссылки. Адрес страницы прикрепится сам.';
    return '';
  }

  function payload(pathname, kind, message, token, interactions, website) {
    const info = pageInfo(pathname);
    if (!info || !['problem', 'idea'].includes(kind) || validate(message) || !token) return null;
    return {page: info.page, kind, message: message.trim(), token, interactions, website: website || null};
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {pageInfo, validate, payload};
    return;
  }
  const ctx = pageInfo(location.pathname);
  const target = ctx && document.querySelector(ctx.target);
  if (!target || document.getElementById('os-box') || !window.HTMLDialogElement) return;
  const host = /(^|\.)deloskop\.ru$/.test(location.hostname) ? 'https://api.deloskop.ru' : '';
  const style = document.createElement('style');
  style.textContent = [
    '.os-open{display:inline-flex;align-items:center;font:inherit;font-weight:500;font-size:var(--t-small);min-height:44px;background:none;border:0;color:var(--accent);padding:4px 0;text-decoration:underline;text-underline-offset:.2em;cursor:pointer}',
    '#os-box{width:min(480px,94vw);max-height:92dvh;overflow:auto;margin:auto;border:1px solid var(--line);border-radius:var(--r-m);padding:clamp(16px,4vw,28px);color:var(--ink);background:var(--surface);text-align:left}',
    '#os-box::backdrop{background:rgba(5,16,36,.58)}',
    '#os-box form{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}',
    '#os-box h2{font-size:var(--t-h3);line-height:1.2;letter-spacing:-.02em}',
    '#os-box label{display:grid;gap:4px;font-size:var(--t-small);font-weight:500}',
    '#os-box select,#os-box textarea{display:block;width:100%;min-width:0;font:inherit;font-size:var(--t-body);color:var(--ink);background:var(--bg);border:1px solid var(--muted);border-radius:var(--r-s);padding:10px 12px}',
    '#os-box textarea{min-height:112px;resize:vertical;line-height:1.4}',
    '#os-box [hidden]{display:none}',
    '#os-box .os-actions{display:flex;flex-wrap:wrap;gap:10px}',
    '#os-box .os-actions button{min-height:44px;white-space:normal}',
    '#os-box p{overflow-wrap:anywhere;font-size:var(--t-small);line-height:1.45;color:var(--ink-2)}',
    '#os-box #os-state{color:var(--ink);font-weight:500}',
    '#os-box #os-state:empty{display:none}',
    '.os-open:focus-visible,#os-box :focus-visible{outline:3px solid var(--accent);outline-offset:2px}',
    '@media print{.os-open,#os-box{display:none}}'
  ].join('\n');
  document.head.appendChild(style);

  const dialog = document.createElement('dialog');
  dialog.id = 'os-box';
  dialog.setAttribute('aria-labelledby', 'os-title');
  dialog.innerHTML = '<form autocomplete="off">' +
    '<p id="os-section"></p><h2 id="os-title">Обратная связь</h2>' +
    '<label>Тема<select id="os-kind"><option value="problem">Сообщить об ошибке</option>' +
    '<option value="idea">Предложить улучшение</option></select></label>' +
    '<label>Сообщение<textarea id="os-text" maxlength="500" aria-describedby="os-privacy"></textarea></label>' +
    '<p id="os-privacy">Приложим адрес этой страницы без параметров поиска. Не указывайте имена, контакты, номера документов и данные сделки.</p>' +
    '<input type="text" name="website" hidden autocomplete="off" tabindex="-1">' +
    '<p id="os-state" role="status" aria-live="polite"></p>' +
    '<p id="os-help" hidden>Можно написать на <a href="mailto:help@deloskop.ru">help@deloskop.ru</a>.</p>' +
    '<div class="os-actions"><button type="submit" class="btn btn--primary">Отправить</button>' +
    '<button type="button" class="btn btn--secondary">Закрыть</button></div></form>';
  document.body.appendChild(dialog);

  const find = selector => dialog.querySelector(selector);
  const form = find('form'), text = find('textarea'), kind = find('select'), state = find('#os-state');
  const submit = find('[type="submit"]'), close = find('[type="button"]'), help = find('#os-help');
  const open = document.createElement('button');
  open.type = 'button'; open.className = 'os-open';
  open.textContent = 'Сообщить об ошибке или предложить идею';
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-controls', dialog.id);
  if (target.id === 'sv-forma') target.after(open);
  else target.appendChild(open);

  let preparation, busy = false, delivered = false, interactions = 0;
  find('#os-section').textContent = ctx.section;
  async function request(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(host + url, {...options, cache: 'no-store', credentials: 'omit',
        redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal});
      if (!response.ok) throw new Error(String(response.status));
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  function prepare() {
    // Обновление токена не отправляет сообщение. На сервере минимальный возраст формы 3 секунды.
    return request('/api/feedback/token').then(data => {
      if (!data || typeof data.token !== 'string' || !data.token.length || data.token.length > 200) return null;
      return {value: data.token, time: Date.now()};
    }).catch(() => null);
  }
  function hint() {
    text.placeholder = kind.value === 'idea' ? 'Что помогло бы вам принять решение?' :
      ctx.target === '.co-head' ? 'Например, в карточке указан прежний адрес' : 'Что вы ожидали увидеть и что произошло?';
  }
  kind.addEventListener('change', hint);
  text.addEventListener('input', () => {
    if (!busy) { state.textContent = ''; help.hidden = true; }
  });
  for (const event of ['pointerdown', 'keydown', 'input']) {
    form.addEventListener(event, () => { if (!busy) interactions++; });
  }
  open.addEventListener('click', () => {
    if (delivered) {
      delivered = false; form.reset(); interactions = 0; state.textContent = '';
      for (const node of form.querySelectorAll('label,#os-privacy,button[type=submit]')) node.hidden = false;
    }
    hint(); dialog.showModal();
    if (!preparation) preparation = prepare();
    text.focus();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => { open.focus({preventScroll: true}); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || delivered) return;
    const message = text.value, issue = validate(message);
    if (issue) { state.textContent = issue; text.focus(); return; }
    busy = true;
    for (const node of [submit, close, text, kind]) node.disabled = true;
    state.textContent = 'Отправляем сообщение…'; help.hidden = true;
    let sent = false;
    try {
      let entry = await (preparation || prepare());
      preparation = null;
      if (entry && Date.now() - entry.time > 7000000) entry = await prepare();
      if (!entry) throw new Error('token');
      const delay = 3200 - (Date.now() - entry.time);
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      const body = payload(location.pathname, kind.value, message, entry.value, interactions, form.elements.website.value);
      if (!body) throw new Error('payload');
      sent = true;
      const result = await request('/api/feedback', {method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(body)});
      if (!result || result.ok !== true) throw new Error('response');
      delivered = true;
      text.value = '';
      for (const node of form.querySelectorAll('label,#os-privacy,button[type=submit]')) node.hidden = true;
      state.textContent = 'Спасибо! Сообщение отправлено.';
    } catch (error) {
      state.textContent = error.message === '429' ? 'Достигнут лимит сообщений. Попробуйте позже.' :
        sent ? 'Сервер не подтвердил отправку. Текст остался в форме.' : 'Не удалось подключиться. Текст остался в форме.';
      help.hidden = false;
    } finally {
      busy = false;
      for (const node of [submit, close, text, kind]) node.disabled = false;
      (delivered ? close : text).focus({preventScroll: true});
    }
  });
})();
