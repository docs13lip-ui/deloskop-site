/* Возврат после входа: только свой путь и существующая ссылка на отчёт.
   Не запускает проверок, не хранит данные и не обращается к провайдерам. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (!root.DlkAuthLinks) { root.DlkAuthLinks = api; api.mount(root); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var CABINET = '/cabinet.html', BASE = 'https://deloskop.ru';
  var MARKERS = ['vhod', 'cherez', 'novyj', 'prichina'];

  function parsed(path) { try { return new URL(path, BASE); } catch (e) { return null; } }
  function relative(u) { return u.pathname + u.search + u.hash; }
  function safe(path) {
    if (typeof path !== 'string' || path.length > 300 || path.charAt(0) !== '/') return CABINET;
    var decoded = path;
    for (var i = 0; i < 3; i++) {
      if (decoded.indexOf('//') !== -1 || /[\\\x00-\x20\x7f]/.test(decoded)) return CABINET;
      try { var next = decodeURIComponent(decoded); } catch (e) { return CABINET; }
      if (next === decoded) break;
      decoded = next;
    }
    var u = parsed(path);
    if (!u || u.origin !== BASE) return CABINET;
    MARKERS.forEach(function (k) { u.searchParams.delete(k); });
    return relative(u);
  }
  function current(loc) { return safe((loc.pathname || CABINET) + (loc.search || '') + (loc.hash || '')); }
  function returnTarget(loc) {
    var u = parsed(current(loc)), raw = u && u.searchParams.get('next');
    if (!raw) return null;
    var target = safe(raw), t = parsed(target);
    // A cabinet-to-cabinet next chain must not create redirect loops.
    return t && t.pathname !== CABINET && target !== CABINET ? target : null;
  }
  function cabinetUrl(target) {
    target = safe(target);
    var u = parsed(target);
    if (u.pathname === CABINET) { u.searchParams.delete('next'); return relative(u); }
    var path = CABINET + '?next=' + encodeURIComponent(target);
    return path.length <= 300 ? path : CABINET;
  }
  function providerNext(loc) {
    var target = returnTarget(loc);
    return target ? cabinetUrl(target) : cabinetUrl(current(loc));
  }
  function rememberCabinet(loc, hist, referrer) {
    if (returnTarget(loc) || /[?&]inn=/.test(loc.search || '')) return;
    try {
      var r = new URL(referrer), origin = loc.origin || BASE;
      if (r.origin !== origin || r.pathname === CABINET) return;
      var target = fromPage(r, null);
      if (target !== CABINET) hist.replaceState(null, '', cabinetUrl(target));
    } catch (e) {}
  }
  function reportPath(href, origin) {
    try {
      var u = new URL(href, origin || BASE);
      if (u.origin !== (origin || BASE) || u.pathname !== '/report.html' ||
          !/^[A-Za-z0-9_-]{8,24}$/.test(u.searchParams.get('id') || '')) return null;
      return safe(relative(u));
    } catch (e) { return null; }
  }
  function fromPage(loc, doc) {
    var path = current(loc), u = parsed(path), origin = loc.origin || BASE;
    if (u.pathname === CABINET) return CABINET;
    if (u.pathname === '/report.html') return reportPath(path, origin) || CABINET;
    var inn = u.searchParams.get('inn') || ((/^\/otchet\/(\d{10}(?:\d{2})?)\/?$/.exec(u.pathname) || [])[1]);
    if ((u.pathname === '/' || /^\/otchet\//.test(u.pathname)) && /^\d{10}(?:\d{2})?$/.test(inn || '')) {
      var report = doc && doc.querySelector('#report');
      if (report && !report.hidden && report.getAttribute('aria-busy') !== 'true') {
        var a = report.querySelector('.report-actions a[href]');
        var saved = a && reportPath(a.getAttribute('href'), origin);
        if (saved) return saved;
      }
      // No saved report exists: keep the query in search, without another /api/check.
      return '/?q=' + encodeURIComponent(inn) + '#poisk';
    }
    return path;
  }
  function mount(w) {
    var doc = w.document;
    if (!doc) return;
    function updateOne(a) { a.href = cabinetUrl(fromPage(w.location, doc)); }
    function update() { doc.querySelectorAll('a[data-auth-out]').forEach(updateOne); }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', update, { once: true });
    else update();
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-auth-out]');
      if (a) updateOne(a);
    }, true);
    w.addEventListener('deloskop:otvet', function () { w.setTimeout(update, 0); });
    w.addEventListener('pageshow', update);
  }
  return { safe: safe, current: current, returnTarget: returnTarget, cabinetUrl: cabinetUrl,
    providerNext: providerNext, rememberCabinet: rememberCabinet, fromPage: fromPage, reportPath: reportPath, mount: mount };
});
