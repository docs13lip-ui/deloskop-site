/* Индекс Делоскопа — калькулятор на странице методики.
   Считает по тем же правилам, что и сервер (indeks_v1.py); методика — в JSON на странице.
   Тест совпадения с Python: tests/indeks.test.mjs */
(function (root) {
  'use strict';

  function rasschitat(m, fakty, dostupno) {
    var sh = m.shkala, ist = m.istochniki, polnota = 0, k;
    for (k in ist) if (dostupno[k]) polnota += ist[k].ves_polnoty;
    for (var i = 0; i < m.polnota.minimum_dlya_rascheta.length; i++)
      if (!dostupno[m.polnota.minimum_dlya_rascheta[i]]) return { indeks: null, uroven: null, stop: null, polnota: polnota, vklady: [] };
    for (i = 0; i < m.stop.length; i++)
      if (fakty[m.stop[i].id]) return { indeks: null, uroven: { id: 'stop', nazvanie: 'Стоп', ton: 'red', tekst: m.stop[i].tekst }, stop: m.stop[i], polnota: polnota, vklady: [] };
    var vklady = [], plyusy = 0, minusy = 0, potolki = [];
    m.faktory.forEach(function (f) {
      if (!fakty[f.id] || !dostupno[f.istochnik]) return;
      vklady.push({ id: f.id, vklad: f.vklad, tekst: f.tekst, pochemu: f.pochemu, gruppa: f.gruppa });
      if (f.vklad > 0) plyusy += f.vklad; else minusy += f.vklad;
      if (f.potolok != null) potolki.push([f.potolok, f.tekst]);
    });
    var pu = Math.min(plyusy, m.plyusy_maksimum);
    var indeks = Math.max(sh.min, Math.min(sh.max, sh.baza + minusy + pu)), potolok = null;
    potolki.sort(function (a, b) { return a[0] - b[0]; });
    if (potolki.length && indeks > potolki[0][0]) { indeks = potolki[0][0]; potolok = { znachenie: indeks, prichina: potolki[0][1] }; }
    // методика 1.0.1: меньше порога полноты — числа и уровня нет (раньше — потолок 69), пишем, сколько данных собрано
    if (polnota < m.polnota.porog_sokrashchennoj)
      return { indeks: null, uroven: null, stop: null, polnota: polnota, sokrashchennaya: true, vklady: [] };
    vklady.sort(function (a, b) { return (a.vklad > 0) - (b.vklad > 0) || a.vklad - b.vklad; });
    var u = m.urovni.filter(function (x) { return x.ot <= indeks && indeks <= x.do; })[0];
    return { indeks: indeks, uroven: u, stop: null, polnota: polnota, sokrashchennaya: false, minusy: minusy,
             plyusy: plyusy, plyusy_uchteno: pu, potolok: potolok, vklady: vklady };
  }

  // Только подпись к уже рассчитанному баллу. Границы уровней остаются в баллах.
  function dolyaShkaly(n) {
    return Number.isInteger(n) && n >= 1 && n <= 99 ? Math.round(100 * n / 99) : null;
  }

  // Один разбор ответа для отчёта, истории, Паспорта и сравнения.
  // Доля в верхнем поле и явно названный процент имеют разные единицы.
  function izServera(r, porog) {
    r = r || {};
    var c = r.company || {}, v = r.indeks, o = v && typeof v === 'object' ? v : null;
    var n = o ? (o.znachenie != null ? o.znachenie : o.ball != null ? o.ball : o.value) : v;
    if (typeof n === 'string' && /^[0-9]{1,2}$/.test(n)) n = +n;
    function pokrytie(p, dolya) {
      if (p && typeof p === 'object') { p = p.procent; dolya = false; }
      if (typeof p === 'string' && /^[0-9]+(?:[.,][0-9]+)?$/.test(p)) p = +p.replace(',', '.');
      if (typeof p !== 'number' || !isFinite(p) || p < 0 || p > 100) return null;
      return dolya && p > 0 && p <= 1 ? p * 100 : p;
    }
    var upper = pokrytie(r.polnota, true);
    var p = o && o.polnota != null ? pokrytie(o.polnota, false) : upper;
    var malo = r.polnota != null && (upper == null || upper < porog);
    var ip = c.kind === 'INDIVIDUAL' || String(c.inn || '').length === 12;
    var blocked = !!(r.indeks_stop || (o && o.stop) || [r.indeks_status, o && o.status, o && o.rezhim].some(function (t) {
      return /^(stop|schitaem|sokr|neizv|ip)$/i.test(String(t || '').trim());
    }));
    var missing = ['sudy','fssp'].some(function (k) {
      var b = r.damia && r.damia[k];
      return b && b.sostoyanie === 'not_checked';
    });
    if (malo) p = upper;
    if (blocked || ip || missing || /^(LIQUIDATED|LIQUIDATING|BANKRUPT)$/.test(c.status) ||
        p == null || p < porog || dolyaShkaly(n) == null) n = null;
    return { ball: n, polnota: p == null || ip ? null : Math.round(p), ip: ip, blocked: blocked, malo: malo };
  }

  var PRESETY = {
    zavod: ['vozrast_10g', 'shtat_10', 'likvidnost_vysokaya', 'goskontrakty', 'iski_est'],
    tehnicheskaya: ['vozrast_do_6m', 'massovyj_rukovoditel', 'shtat_0_1', 'nalogi_nol', 'nedostovernyj_adres'],
    startap: ['vozrast_6_12m', 'shtat_0_1', 'net_buhotchetnosti'],
    ustalaya: ['vozrast_10g', 'ubytok_2_goda', 'chistye_aktivy_minus', 'nedoimka', 'iski_krupnye']
  };

  // Совпадает в калькуляторе примеров и клиентском отчёте.
  function doOplaty(id) {
    if (id === 'bankrotstvo') return 'До оплаты проверьте в реестре сведений о банкротстве, какая процедура действует сейчас.';
    if (id === 'perechen_rfm') return 'Приостановите оплату и сверьте ИНН с актуальным перечнем Росфинмониторинга.';
    if (id === 'likvidirovana' || id === 'likvidaciya') return 'С оплатой стоит подождать. Проверьте статус компании в свежей выписке из ЕГРЮЛ.';
    return 'До оплаты уточните статус компании в первоисточнике.';
  }

  function zapustit(doc) {
    var el = doc.getElementById('kalk');
    if (!el) return;
    var m = JSON.parse(doc.getElementById('metodika').textContent);
    var vse = {}; for (var k in m.istochniki) vse[k] = true;
    var box = el.querySelectorAll('input[type=checkbox]');
    var chislo = el.querySelector('[data-k=chislo]'), nazv = el.querySelector('[data-k=uroven]'),
        tekst = el.querySelector('[data-k=tekst]'), info = el.querySelector('[data-k=dolya-info]'),
        kart = el.querySelector('.k-itog');

    // Закрепляем подсказку на телефоне, только если остаётся место для формы.
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () {
        kart.setAttribute('data-compact', kart.offsetHeight <= 230 ? 'true' : 'false');
      }).observe(kart);
    }

    function obnovit() {
      var f = {};
      box.forEach(function (b) { f[b.value] = b.checked; });
      var r = rasschitat(m, f, vse);
      var procent = r.stop || !r.uroven ? null : dolyaShkaly(r.indeks);
      if (info) info.hidden = procent == null;
      kart.setAttribute('data-ton', r.uroven ? r.uroven.ton : '');
      kart.setAttribute('data-bez-balla', procent == null ? 'true' : 'false');
      if (procent == null) {
        chislo.textContent = 'Индекс не рассчитан';
        nazv.textContent = r.stop ? r.stop.tekst : 'Данных для расчёта недостаточно';
        tekst.textContent = r.stop ? doOplaty(r.stop.id) : 'Сверьте сведения о компании с первоисточниками.';
        return;
      }
      chislo.textContent = procent + '%';
      nazv.textContent = r.uroven.nazvanie;
      tekst.textContent = r.uroven.tekst;
    }
    box.forEach(function (b) { b.addEventListener('change', obnovit); });
    el.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = PRESETY[btn.getAttribute('data-preset')] || [];
        box.forEach(function (b) { b.checked = p.indexOf(b.value) >= 0; });
        el.querySelectorAll('[data-preset]').forEach(function (x) { x.setAttribute('aria-pressed', x === btn ? 'true' : 'false'); });
        obnovit();
      });
    });
    obnovit();
  }

  var api = { rasschitat: rasschitat, dolyaShkaly: dolyaShkaly, izServera: izServera, PRESETY: PRESETY, doOplaty: doOplaty };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DeloskopIndeks = api; if (root.document) { if (document.readyState !== 'loading') zapustit(document); else document.addEventListener('DOMContentLoaded', function () { zapustit(document); }); } }
})(typeof window !== 'undefined' ? window : this);
