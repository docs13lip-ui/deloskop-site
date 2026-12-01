/* Локальный план и текстовые черновики: только GET через общий cookie helper. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DlkSocialOverview = api;
})(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';
  var PATH = '/api/admin/social/overview';
  var ACCOUNTS = [ ['ВКонтакте', 'https://vk.com/deloskop_ru'], ['Telegram', 'https://t.me/deloskop'],
    ['Одноклассники', 'https://ok.ru/group/70000060184759'], ['Дзен', 'https://dzen.ru/deloskop'] ];
  var CONDITIONS = { paused: 'Пауза', expired: 'Срок актуальности истёк', legal_pending: 'Правовое согласование не получено',
    legal_unknown: 'Правовое согласование неизвестно', schedule_elapsed: 'Дата в плане прошла', content_unknown: 'Текст не получен', source_unknown: 'Источник не указан' };
  var DECLARED = { manual_declared: 'В плане отмечена ручная публикация; доставка не проверена.',
    published_declared: 'В плане отмечена публикация; доставка не проверена.', scheduled_declared: 'В плане отмечена отложенная публикация; доставка не проверена.' };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 3000) : ''; }
  function count(v, known) { return known === true && Number.isSafeInteger(v) && v >= 0 ? String(v) : 'неизвестно'; }
  function date(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v.split('-').reverse().join('.') : 'неизвестна'; }
  function flag(v) { return v === true ? 'да' : v === false ? 'нет' : 'неизвестно'; }
  function link(v) { return typeof v === 'string' && v.length <= 300 && v.indexOf('//') !== 0 && /^\/(?:[a-zA-Z0-9_\-/]|%[0-9a-fA-F]{2})*(?:#[a-zA-Z0-9_-]+)?$/.test(v) ? v : null; }
  function accountHtml() {
    return ACCOUNTS.map(function (a) { return '<li><a href="' + a[1] + '" target="_blank" rel="noopener noreferrer">' + a[0] + '</a> — оформление на живом аккаунте не проверено; последняя публикация и доставка неизвестны.</li>'; }).join('');
  }
  function previewHtml(posts) {
    if (!Array.isArray(posts)) return '<li>Предпросмотр не получен.</li>';
    if (!posts.length) return '<li>В полученном плане нет текстов для предпросмотра.</li>';
    return posts.slice(0, 10).map(function (p) {
      p = p || {};
      var source = str(p.source, 300), url = link(p.link), dates = Array.isArray(p.source_dates) ? p.source_dates.slice(0, 5).map(date).join(', ') : '';
      var conditions = Array.isArray(p.conditions) ? p.conditions.filter(function (c) { return Object.prototype.hasOwnProperty.call(CONDITIONS, c); }).map(function (c) { return CONDITIONS[c]; }) : [];
      return '<li class="social-post"><h3>' + esc(str(p.title, 120) || 'Заголовок не получен') + '</h3>' +
        '<p class="muted">Дата в плане: ' + date(p.scheduled_date) + (typeof p.scheduled_time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.scheduled_time) ? ', ' + p.scheduled_time + ' МСК' : '') +
        '. Согласование отмечено в локальном плане: ' + flag(p.legal_approved) + '. Срок актуальности: ' + date(p.expires_on) + '.</p>' +
        '<p>' + esc(conditions.length ? conditions.join(' · ') : 'По этим полям готовность к публикации не установлена.') + '</p>' +
        '<p class="social-preview">' + esc(str(p.text) || 'Текст не получен.') + '</p>' +
        '<p class="muted">Источник: ' + esc(source || 'неизвестен') + '. Даты в подписи источника: ' + esc(dates || 'не указаны') + '.</p>' +
        (url ? '<p><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Материал на сайте</a></p>' : '') +
        '<p class="muted">' + esc(DECLARED[p.declared_status] || 'Фактическая публикация и доставка не проверены.') + '</p></li>';
    }).join('');
  }
  function summary(j) {
    j = j || {};
    var p = j.plan || {}, c = j.content || {}, pk = p.source_status === 'known', ck = c.source_status === 'known';
    return 'План: ' + (pk ? 'локальный файл прочитан, записей ' + count(p.items_count, true) : 'данные не получены') +
      '. Тексты: ' + (ck ? 'локальный файл прочитан, записей ' + count(c.items_count, true) : 'данные не получены') + '.' +
      (pk && p.legacy_october_plan === true ? ' Это октябрьский план из 10 постов.' : '') +
      (p.paused === true ? ' План выключен.' : p.paused === false ? ' В файле плана нет общей паузы.' : ' Состояние паузы неизвестно.') +
      (p.schedule_in_past === true ? ' Все даты этого плана прошли.' : '') + ' Готовность к публикации и доставка не проверены.';
  }
  function errorText(e) {
    return { 404: 'Обзор недоступен: сервер ещё не поддерживает локальный план.', 503: 'Обзор временно недоступен или запускается.',
      401: 'Сессия истекла. Войдите в кабинет и обновите страницу.', 403: 'Для обзора соцсетей нужна роль администратора.' }[e && e.status] || 'Локальный план не получен. Повторите позже.';
  }
  function start(call, isAdmin, opt) {
    opt = opt || {};
    var doc = opt.document || root.document, win = opt.window || root;
    if (!doc || !isAdmin || isAdmin() !== true) return null;
    var $ = function (id) { return doc.getElementById(id); }, box = $('soSek'), button = $('soRefresh');
    if (!box || !button) return null;
    if (box._social) box._social.stop();
    var busy = false, disposed = false, blocked = false, abort = null;
    function clear() { $('soPosts').innerHTML = ''; $('soConfig').textContent = 'Состояние настроек неизвестно.'; }
    function read() {
      if (busy || disposed || blocked || isAdmin() !== true) return;
      busy = true; button.disabled = true;
      abort = win.AbortController ? new win.AbortController() : null;
      Promise.resolve().then(function () { return call(PATH, { cache: 'no-store', signal: abort && abort.signal }); }).then(function (j) {
        if (disposed) return;
        $('soState').textContent = summary(j);
        $('soPosts').innerHTML = previewHtml(j && j.preview);
        var c = (j || {}).configuration || {};
        $('soConfig').textContent = 'Флаг автопостинга ВК: ' + flag(c.vk_autoposting_enabled) +
          '. В окружении заданы ключ стены: ' + flag(c.vk_wall_token_env_present) + ', ключ сообщества: ' + flag(c.vk_community_token_env_present) +
          ', ключ Telegram-бота: ' + flag(c.telegram_bot_token_env_present) + '. Подключение через VK ID в базе здесь не проверяется. Наличие ключа не подтверждает доступ, расписание или отправку.';
      }).catch(function (e) {
        if (disposed) return;
        clear(); $('soState').textContent = errorText(e);
        if (e && (e.status === 401 || e.status === 403)) blocked = true;
      }).finally(function () { busy = false; abort = null; if (!disposed) button.disabled = blocked; });
    }
    function stop() {
      if (disposed) return;
      disposed = true; if (abort) abort.abort();
      button.removeEventListener('click', read); win.removeEventListener('pagehide', hide); button.disabled = true;
      if (box._social === controller) box._social = null;
    }
    function hide(e) { if (!e || !e.persisted) stop(); }
    var controller = { stop: stop };
    box._social = controller; box.hidden = false; $('soAccounts').innerHTML = accountHtml();
    button.addEventListener('click', read); win.addEventListener('pagehide', hide); read();
    return controller;
  }
  return { start: start, summary: summary, previewHtml: previewHtml, accountHtml: accountHtml, errorText: errorText, PATH: PATH };
});
