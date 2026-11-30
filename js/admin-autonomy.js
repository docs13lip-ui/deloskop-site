/* Админка: bounded autonomy diagnostics. Только существующий cookie-auth call(), без провайдеров и секретов. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DlkAutonomy = api;
})(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';
  var PERIOD = 30000;
  var SOURCES = { fns_debtam: 'ФНС: задолженность', fns_snr: 'ФНС: спецрежимы', fns_revexp: 'ФНС: доходы и расходы',
    fns_paytax: 'ФНС: уплаченные налоги', fns_sshr: 'ФНС: численность', fns_taxoffence: 'ФНС: правонарушения',
    fns_disqualified: 'ФНС: дисквалификация', fns_rmsp: 'Реестр МСП', girbo: 'ГИР БО', fssp_iplegal: 'ФССП', stop_cbr: 'Список Банка России', stop_rfm: 'Перечень Росфинмониторинга' };
  var JOBS = { queued: 'Ожидает выполнения', running: 'Выполняется', retry: 'Ожидает повторной попытки', succeeded: 'Выполнена', dead: 'Завершилась ошибкой' };
  var STATES = { running: 'Автономный контур работает.', disabled: 'Автономные проверки выключены.', preparing: 'Контур запускается.', failed: 'Контур остановился с ошибкой.', stopped: 'Контур остановлен.' };
  var SOURCE_STATES = { fresh: 'Последняя загрузка в пределах регламента', stale: 'Последняя загрузка старше регламента', missing: 'Метаданные не получены', unknown: 'Состояние загрузки неизвестно' };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function metric(v, known) { return known === true && typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v.toLocaleString('ru-RU') : '—'; }
  function date(v) { var d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(v) && new Date(v); return d && isFinite(d.getTime()) ? d.toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) + ' МСК' : 'неизвестна'; }
  function errorText(e) {
    return { 404: 'Контур недоступен: сервер ещё не поддерживает автономные проверки.', 503: 'Контур запускается или временно недоступен.',
      401: 'Сессия истекла. Войдите в кабинет и обновите страницу.', 403: 'Для автономных проверок нужна роль администратора.',
      409: 'Запуск сейчас недоступен: контур выключен или состояние изменилось. Дождитесь обновления сводки.',
      429: 'Очередь заполнена. Дождитесь выполнения задач и повторите позже.' }[e && e.status] || 'Состояние контура не получено. Проверьте связь и повторите позже.';
  }
  function runText(j) {
    return { succeeded: 'Задача этого 15-минутного окна уже выполнена. Повторный запуск не создан.',
      running: 'Задача этого окна уже выполняется.', queued: 'Задача этого окна ожидает выполнения.',
      retry: 'Задача этого окна ожидает повторной попытки.', dead: 'Задача этого окна завершилась ошибкой. Смотрите историю ниже.' }[(j || {}).status] || 'Состояние задачи не получено; проверьте историю ниже.';
  }
  function jobsHtml(jobs) {
    if (!Array.isArray(jobs)) return '<li>История задач не получена.</li>';
    if (!jobs.length) return '<li>В полученной истории задач пока нет.</li>';
    return jobs.slice(0, 10).map(function (j) {
      j = j || {};
      var source = j.kind === 'source_health_snapshot', result = j.result || {}, details = '';
      if (source && Array.isArray(result.sources)) {
        details = '<details><summary>Метаданные загрузок источников</summary><ul>' + result.sources.filter(function (s) { return s && Object.prototype.hasOwnProperty.call(SOURCES, s.key); }).slice(0, 12).map(function (s) {
          return '<li>' + esc(SOURCES[s.key]) + ': ' + esc(SOURCE_STATES[s.status] || SOURCE_STATES.unknown) + '. Дата загрузки: ' + esc(date(s.updated_at)) + '.</li>';
        }).join('') + '</ul></details>';
      } else if (source) details = '<p class="muted">Результат по метаданным источников не получен.</p>';
      return '<li><div class="nm"><b>' + (source ? 'Снимок метаданных источников' : 'Автономная задача') + ' · ' + esc(JOBS[j.status] || 'Статус неизвестен') + '</b>' +
        '<span>Создана: ' + esc(date(j.created_at)) + ' · попытки: ' + esc(metric(j.attempts, true)) + ' из ' + esc(metric(j.max_attempts, true)) + '</span>' +
        (j.completed_at ? '<p class="muted">Завершена: ' + esc(date(j.completed_at)) + '</p>' : '') +
        (j.last_error_code ? '<p class="muted">Код ошибки: ' + esc(String(j.last_error_code).slice(0, 80)) + '</p>' : '') + details + '</div></li>';
    }).join('');
  }

  function start(call, isAdmin, opt) {
    opt = opt || {};
    var doc = opt.document || root.document, win = opt.window || root;
    if (!doc || !isAdmin || isAdmin() !== true) return null;
    var $ = function (id) { return doc.getElementById(id); }, box = $('auSek'), button = $('auRun');
    if (!box || !button) return null;
    if (box._autonomy) box._autonomy.stop();
    var set = opt.setTimeout || win.setTimeout.bind(win), clear = opt.clearTimeout || win.clearTimeout.bind(win), now = opt.now || Date.now;
    var timer = null, busy = false, disposed = false, suspended = false, blocked = false, available = false, lastRead = null, abort = null, snapshot = null;
    function active() { return !suspended && !doc.hidden && (!doc.hasFocus || doc.hasFocus()); }
    function cancelTimer() { if (timer !== null) clear(timer); timer = null; }
    function controls() { button.disabled = busy || blocked || !available || isAdmin() !== true; }
    function note(t) { $('auNote').textContent = t || ''; }
    function draw(j) {
      snapshot = j || {};
      var a = snapshot.autonomy || {}, known = a.metrics_known === true;
      available = snapshot.ready === true && snapshot.database_ready === true && a.enabled === true;
      $('auState').textContent = STATES[a.state] || 'Состояние автономного контура неизвестно.';
      if (snapshot.database_ready !== true) $('auState').textContent += ' Готовность базы данных не подтверждена.';
      $('auCompleted').textContent = metric(a.completed_jobs, known);
      $('auFailed').textContent = metric(a.failed_jobs, known);
      $('auPending').textContent = metric(a.pending_jobs, known);
      $('auLast').textContent = known && a.completed_jobs === 0 ? 'Выполненных задач пока нет.' : 'Дата последнего выполнения: ' + date(known && a.last_completed_at) + '.';
      $('auRelease').textContent = snapshot.release ? 'Версия контура: ' + String(snapshot.release).slice(0, 100) : 'Версия контура не получена.';
      $('auJobs').innerHTML = jobsHtml(snapshot.jobs);
      controls();
    }
    function unavailable(e) {
      draw({});
      $('auState').textContent = errorText(e);
      if (e && (e.status === 401 || e.status === 403)) { blocked = true; button.hidden = true; cancelTimer(); }
      controls();
    }
    function schedule() {
      cancelTimer();
      if (!disposed && !blocked && !busy && active() && isAdmin() === true)
        timer = set(function () { timer = null; request(false); }, lastRead === null ? 0 : Math.max(0, PERIOD - (now() - lastRead)));
    }
    function read(signal) {
      lastRead = now();
      var opt = { cache: 'no-store' }; if (signal) opt.signal = signal;
      return call('/api/admin/autonomy', opt).then(function (j) { if (!disposed) draw(j); });
    }
    function request(manual) {
      if (disposed || blocked || busy || isAdmin() !== true || !active() || (manual && !available)) return Promise.resolve();
      cancelTimer(); busy = true; controls();
      abort = win.AbortController ? new win.AbortController() : null;
      var signal = abort && abort.signal;
      var task = manual ? Promise.resolve().then(function () {
        note('Запрашиваем проверку…');
        return call('/api/admin/autonomy/run', signal ? { method: 'POST', signal: signal } : { method: 'POST' });
      }).then(function (j) { if (!disposed) note(runText(j)); return disposed || !active() ? null : read(signal); }) : Promise.resolve().then(function () { return read(signal); });
      return task.catch(function (e) {
        if (disposed || suspended) return;
        if (manual) note(errorText(e));
        if (!manual || (e && [401, 403, 404, 503].indexOf(e.status) >= 0)) unavailable(e);
      }).then(function () { busy = false; abort = null; if (!disposed) { controls(); schedule(); } });
    }
    function visibility() { if (active()) schedule(); else cancelTimer(); }
    function hide(e) {
      if (!e || !e.persisted) { stop(); return; }
      suspended = true; cancelTimer(); if (abort) abort.abort();
    }
    function show(e) { if (e && e.persisted && !disposed) { suspended = false; schedule(); } }
    function stop() {
      if (disposed) return;
      disposed = true; cancelTimer(); if (abort) abort.abort();
      doc.removeEventListener('visibilitychange', visibility); win.removeEventListener('focus', visibility); win.removeEventListener('blur', visibility);
      win.removeEventListener('pagehide', hide); win.removeEventListener('pageshow', show); button.removeEventListener('click', run); button.disabled = true;
      if (box._autonomy === controller) box._autonomy = null;
    }
    function run() { request(true); }
    var controller = { stop: stop };
    box._autonomy = controller; box.hidden = false; button.hidden = false; controls();
    button.addEventListener('click', run); doc.addEventListener('visibilitychange', visibility);
    win.addEventListener('focus', visibility); win.addEventListener('blur', visibility); win.addEventListener('pagehide', hide); win.addEventListener('pageshow', show);
    request(false);
    return controller;
  }
  return { start: start, metric: metric, errorText: errorText, runText: runText, jobsHtml: jobsHtml, PERIOD: PERIOD };
});
