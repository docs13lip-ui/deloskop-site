/*
 * Делоскоп — Индекс в проверке без ожидания API (комплект indeks-v-otchete-v1, Очередь п. 245;
 * ТЗ [команда] 03.10 13:35 — документ команды; Планёрка 03.10 (а) — да).
 *
 * Переводит ответ /api/check в факты и источники открытой методики v1.0 (indeks/metodika-v1.json)
 * и считает число тем же калькулятором, что страница /indeks/ (indeks/indeks.js = сервер indeks_v1.py).
 * Ворота честности («без данных не хвалим»):
 *   1) ИП — числа нет;  2) в ответе есть сигнал warn/bad, который методика v1 не оценивает, — числа нет;
 *   3) полнота < 60 % — ни числа, ни уровня: «Индекс — данных пока мало» (v1.1–v1.2);  4) есть r.indeks от сервера — берём его, не считаем;
 *   5) dossier.score — никогда.
 * Нагрузку против отрасли не берём: API считает её со взносами, методика — без (✎ 02:05, daty-api-v1).
 * Ничего не запрашивает, кроме самой методики (один JSON, в браузере — при загрузке скрипта).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IndeksOtvet = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var NB = ' ';
  var M = null, KALK = null, zhdut = [];
  var ISKL = { '105': 1, '106': 1, '107': 1, '108': 1, '110': 1 };
  var ISKLYUCHENA = { '407': 1, '414': 1, '415': 1, '418': 1, '420': 1 };
  var TON = { green: 'ok', yellow: 'warn', orange: 'warn', red: 'bad' };
  var NE_PODKL = { sudy: 'суды', fssp: 'приставы', fedresurs: 'банкротство', eis: 'закупки' };

  function gotov() { return !!(M && KALK); }
  function ustanovit(m, kalk) {
    M = m || M; KALK = kalk || KALK;
    if (gotov()) { var z = zhdut; zhdut = []; z.forEach(function (f) { try { f(); } catch (e) {} }); }
  }
  // gotovo(f): вызвать f, когда методика загружена (или сразу); не дождались за 4 с — всё равно вызываем (будет «считаем»)
  function gotovo(f) {
    if (gotov() || typeof setTimeout !== 'function') { f(); return; }
    var bylo = false, g = function () { if (!bylo) { bylo = true; f(); } };
    zhdut.push(g); setTimeout(g, 4000);
  }

  // ---------- разбор ответа ----------
  function sig(r) { return Array.isArray(r && r.signals) ? r.signals.filter(function (s) { return s && typeof s === 'object'; }) : []; }
  function t(s) { return String(s.title == null ? '' : s.title).replace(/ /g, ' ').trim(); }
  function d(s) { return String(s.detail == null ? '' : s.detail).replace(/ /g, ' ').trim(); }
  function plohoj(s) { return s.status === 'warn' || s.status === 'bad'; }

  // дата проверки по Москве → {g, m, d} (как «Существенные факты»)
  function naDatu(r) {
    var x = Date.parse((r && r.checked_at) || '');
    if (!isFinite(x)) x = Date.now();
    var q = new Date(x + 3 * 3600 * 1000);
    return { g: q.getUTCFullYear(), m: q.getUTCMonth() + 1, d: q.getUTCDate() };
  }
  function iso(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? { g: +m[1], m: +m[2], d: +m[3] } : null; }
  function ru(v) { var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(v || '').trim()); return m ? { g: +m[3], m: +m[2], d: +m[1] } : iso(v); }
  // полных месяцев от a до b
  function mesyacev(a, b) { var n = (b.g - a.g) * 12 + (b.m - a.m); if (b.d < a.d) n--; return n; }

  // «1,2 млн ₽», «410 000 ₽», «3,1 млрд ₽», «850 тыс. ₽» → рубли | null
  function rubli(s) {
    var m = /(\d[\d\s ]*(?:[.,]\d+)?)\s*(млрд|млн|тыс)?\.?\s*(?:₽|руб)/i.exec(String(s || ''));
    if (!m) return null;
    var v = parseFloat(m[1].replace(/[\s ]/g, '').replace(',', '.'));
    if (!isFinite(v)) return null;
    var k = (m[2] || '').toLowerCase();
    return v * (k === 'млрд' ? 1e9 : k === 'млн' ? 1e6 : k === 'тыс' ? 1e3 : 1);
  }
  function ryad(arr) {
    var po = {};
    (Array.isArray(arr) ? arr : []).forEach(function (x) {
      var g = x ? parseInt(x.year, 10) : NaN, v = x ? x.value : null;
      if (isFinite(g) && v !== null && v !== '' && typeof v !== 'boolean' && isFinite(Number(v))) po[g] = Number(v);
    });
    return Object.keys(po).map(Number).sort(function (a, b) { return a - b; }).map(function (g) { return { g: g, v: po[g] }; });
  }
  function vyruchka(r) {
    var a = ryad(((r.dossier || {}).charts || {}).revenue);
    return a.length && a[a.length - 1].v > 0 ? a[a.length - 1].v : null;
  }
  // текущая ликвидность — та же строка досье, что js/dinamika.js (likvidnost-izm-v1); своей формулы нет
  function likvidnost(r) {
    var D = (r && r.dossier) || {}, v = null;
    (Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
      if (!sk || sk.id !== 'dynamics' || !Array.isArray(sk.rows)) return;
      sk.rows.forEach(function (row) {
        if (!Array.isArray(row) || !/^Текущая ликвидность$/i.test(String(row[0] || '').trim())) return;
        var m = /^\s*(\d+(?:[.,]\d+)?)\s*$/.exec(String(row[1] == null ? '' : row[1]));
        if (m) v = Number(m[1].replace(',', '.'));
      });
    });
    return v !== null && isFinite(v) && v > 0 ? v : null;
  }

  // r → { fakty, dostupno, neizvestnye[], neUchli[] }
  function izOtveta(r) {
    r = r || {};
    var c = r.company || {}, ch = (r.dossier && r.dossier.charts) || {}, na = naDatu(r);
    var fakty = {}, dostupno = {}, neizv = [], neUchli = [];
    var S = sig(r);
    var kod = String(c.state_code == null ? '' : c.state_code).trim();

    // --- источники (полнота) ---
    dostupno.egrul = !!(c.inn && S.some(function (s) { return t(s) === 'Статус'; }));
    dostupno.fns = S.some(function (s) {
      // v1.1 ([команда] 15:55, разд. 2.2): источник «ФНС» — только открытые наборы (не реестр дисквалифицированных, не «Сервис ФНС»)
      var src = String(s.source || '');
      if (!/ФНС/.test(src) || !/открыт/i.test(src)) return false;
      var a = ru(s.as_of);
      if (!a) return false;
      var n = mesyacev(a, na);
      return n >= 0 && n <= 3 && !(n === 3 && na.d > a.d) || n < 0;
    });
    var godMin = na.g - 1, rv = ryad(ch.revenue), bl = ch.balance && typeof ch.balance === 'object' ? ch.balance : null;
    var netOtch = S.some(function (s) { return /отч[её]тность за \d{4} год не (сдана|представлена)/i.test(d(s)); });
    dostupno.girbo = (rv.length && rv[rv.length - 1].g >= godMin) || (bl && parseInt(bl.year, 10) >= godMin) || netOtch;
    dostupno.girbo = !!dostupno.girbo;
    var dm = r.damia || {};
    [['sudy', 'sudy'], ['fssp', 'fssp'], ['fedresurs', 'bankrotstvo'], ['eis', 'rnp']].forEach(function (p) {
      // istochniki-v1: учтён — ответ самого реестра (provereno / found / not_found); банкротство, подставленное из ЕГРЮЛ
      // (iz_egryul), полноту «Федресурс и ЕФРСБ» не даёт — сообщения ЕФРСБ не проверены
      var b = dm[p[1]];
      dostupno[p[0]] = !!(b && typeof b === 'object' && !b.iz_egryul && !b.ustarelo && (b.status === 'provereno' || b.status === 'found' || b.status === 'not_found'));
    });

    // --- статус ЕГРЮЛ ---
    var st = c.status;
    if (st === 'LIQUIDATED' || ISKLYUCHENA[kod]) fakty.likvidirovana = true;
    if (st === 'BANKRUPT') fakty.bankrotstvo = true;
    if (st === 'REORGANIZING') fakty.reorganizaciya = true;
    if (st === 'LIQUIDATING') {
      if (ISKL[kod] || !kod) fakty.reshenie_ob_isklyuchenii = true; // без кода — двусмысленно: не «Стоп», потолок 25
      else fakty.likvidaciya = true;
    }

    // --- возраст (от даты регистрации до даты проверки) ---
    var rg = iso(c.reg_date), vozrastIzv = false;
    if (rg) {
      var mes = mesyacev(rg, na);
      if (mes >= 0) {
        vozrastIzv = true;
        if (mes < 6) fakty.vozrast_do_6m = true;
        else if (mes < 12) fakty.vozrast_6_12m = true;
        else if (mes < 36) fakty.vozrast_1_3g = true;
        else if (mes >= 120) fakty.vozrast_10g = true;
      }
    }

    // --- недостоверность по полям ---
    if (c.address_invalid === true) fakty.nedostovernyj_adres = true;
    if (c.invalid === true && c.address_invalid !== true) fakty.nedostovernyj_rukovoditel = true;

    // --- численность (по детали строки, любой статус) ---
    S.forEach(function (s) {
      if (!/^Среднесписочная численность/i.test(t(s))) return;
      var m = /(\d+)\s*человек/.exec(d(s));
      if (!m) { if (plohoj(s)) neizv.push(s); return; }
      var n = +m[1];
      if (n <= 1) fakty.shtat_0_1 = true; else if (n >= 10) fakty.shtat_10 = true;
    });

    // --- сигналы warn/bad ---
    var vyr = vyruchka(r);
    S.forEach(function (s) {
      if (!plohoj(s)) return;
      var T = t(s), D = d(s), TD = T + ' ' + D;
      if (/^Среднесписочная численность/i.test(T)) return; // разобрано выше
      if (T === 'Статус' || /исключ|ликвид|банкрот|реорганиз/i.test(T)) {
        if (/исключена из ЕГРЮЛ|исключено из ЕГРЮЛ|исключила компанию/i.test(TD)) { fakty.likvidirovana = true; return; }
        if (/^Ликвидирована$/i.test(D) || /прекратил[аи]? деятельность/i.test(D)) { fakty.likvidirovana = true; return; }
        if (/банкрот/i.test(TD)) { fakty.bankrotstvo = true; return; }
        if (/исключени|упрощ[её]нном порядке/i.test(TD)) { fakty.reshenie_ob_isklyuchenii = true; return; }
        if (/^Ликвидируется$|в процессе ликвидации/i.test(D) && !ISKL[kod]) { fakty.likvidaciya = true; return; }
        if (/реорганиз/i.test(TD)) { fakty.reorganizaciya = true; return; }
        neizv.push(s); return;
      }
      if (/недостоверн/i.test(TD)) {
        var a = /адрес/i.test(TD.replace(/^Недостоверность адреса или руководителя/, '')), ru_ = /руковод|учредит/i.test(TD.replace(/^Недостоверность адреса или руководителя/, ''));
        if (T === 'Адрес') a = true;
        if (!a && !ru_) { if (c.address_invalid === true) a = true; else if (c.invalid === true) ru_ = true; }
        if (a) fakty.nedostovernyj_adres = true;
        if (ru_) fakty.nedostovernyj_rukovoditel = true;
        if (!a && !ru_) neizv.push(s);
        return;
      }
      if (/^Массовый руководитель/i.test(T)) { fakty.massovyj_rukovoditel = true; return; }
      if (/^Массовый адрес/i.test(T) || (T === 'Адрес' && /массов/i.test(D))) { fakty.massovyj_adres = true; return; }
      if (/^Дисквалификац/i.test(T)) { if (s.status === 'bad') fakty.diskvalifikaciya = true; else neizv.push(s); return; }
      if (/^(Задолженность|Долги) по налогам/i.test(T)) {
        var sum = rubli(D);
        if (sum != null && vyr && sum > 0.05 * vyr) fakty.nedoimka_krupnaya = true; else fakty.nedoimka = true;
        return;
      }
      if (/^Приостановление операций/i.test(T)) { if (s.status === 'bad') fakty.blokirovka_fns = true; else neizv.push(s); return; }
      if (/штраф/i.test(T)) { fakty.nalogovye_shtrafy = true; return; }
      if (/^Возраст компании/i.test(T)) { if (!vozrastIzv) neizv.push(s); return; }
      if (/^Доходы и расходы/i.test(T)) {
        if (/не (сдана|представлена)/i.test(D)) fakty.net_buhotchetnosti = true;
        return; // убыток одного года — не фактор v1 (два года — по ряду ниже); «не раскрыта» — не «0»
      }
      if (/^Низкая налоговая нагрузка/i.test(T)) { neUchli.push('nagruzka'); return; }
      if (/^Прогноз ЗСК/i.test(T)) return; // наша оценка ЗСК — фактом рядом, не в балл (методика v2, разд. 2.2)
      if (/^(ФССП|Долг[иа]? у приставов|Исполнительн)/i.test(T)) {
        var p = rubli(D);
        if (dostupno.fssp && p != null && vyr && p > 0.05 * vyr) { fakty.pristavy_krupnye = true; return; }
        if (dostupno.fssp && p != null && vyr) return;
        neizv.push(s); return;
      }
      neizv.push(s);
    });

    // --- приставы из блока API (istochniki-v1): остаток по открытым производствам без штрафов ГИБДД против выручки ---
    var fs = dm.fssp;
    if (dostupno.fssp && fs && fs.status === 'found') {
      var ost = Number(fs.summa_ostatka);
      if (isFinite(ost) && ost > 0 && vyr && ost > 0.05 * vyr) fakty.pristavy_krupnye = true;
      else if (isFinite(ost) && ost > 0 && !vyr) neizv.push({ title: 'Долги у приставов', status: 'warn', faktor: 'pristavy_krupnye' });
    }

    // --- бухотчётность по рядам ---
    var pr = ryad(ch.profit);
    if (pr.length >= 2) {
      var p1 = pr[pr.length - 1], p0 = pr[pr.length - 2];
      if (p1.g - p0.g === 1 && p1.v < 0 && p0.v < 0) fakty.ubytok_2_goda = true;
    }
    if (bl && bl.equity !== null && bl.equity !== '' && typeof bl.equity !== 'boolean' && isFinite(Number(bl.equity)) && Number(bl.equity) < 0) fakty.chistye_aktivy_minus = true;
    var lk = likvidnost(r);
    if (lk !== null) { if (lk < 1) fakty.likvidnost_nizkaya = true; else if (lk > 2) fakty.likvidnost_vysokaya = true; }
    if (rv.length >= 2) {
      var v1 = rv[rv.length - 1], v0 = rv[rv.length - 2];
      if (v1.g - v0.g === 1 && v0.v > 0 && v1.v < 0.5 * v0.v) fakty.vyruchka_upala = true;
    }

    // минус из источника, который не учтён в полноте, калькулятор пропустит — число завысится: такой случай — как неизвестный сигнал
    if (M) M.faktory.forEach(function (f) {
      if (fakty[f.id] && f.vklad < 0 && !dostupno[f.istochnik]) neizv.push({ title: f.tekst, status: 'warn', faktor: f.id });
    });
    return { fakty: fakty, dostupno: dostupno, neizvestnye: neizv, neUchli: neUchli, bankrIzEgryul: !!(dm.bankrotstvo && dm.bankrotstvo.iz_egryul) };
  }

  // ---------- что показать ----------
  function chisloServera(r) {
    var v = r && r.indeks;
    return v !== undefined && v !== null && v !== '';
  }
  // vid(r) → { rezhim: 'server'|'ip'|'net'|'neizv'|'sokr'|'stop'|'chislo', ball, uroven, ton, polnota, istochnikov, vklady, potolok, neUchityvali }
  function vid(r) {
    r = r || {};
    var c = r.company || {};
    if (chisloServera(r)) return { rezhim: 'server' };
    if (c.kind === 'INDIVIDUAL' || String(c.inn || '').replace(/\D/g, '').length === 12) return { rezhim: 'ip' };
    if (!gotov()) return { rezhim: 'net' };
    var x = izOtveta(r);
    var rez = KALK.rasschitat(M, x.fakty, x.dostupno);
    var n = 0, k;
    for (k in M.istochniki) if (x.dostupno[k]) n++;
    var out = { polnota: rez.polnota, istochnikov: n, vsego: Object.keys(M.istochniki).length, versiya: M.versiya, neUchityvali: neUchityvali(x, c, r) };
    if (rez.stop) { out.rezhim = 'stop'; out.stop = rez.stop.tekst; out.sovet = KALK.doOplaty ? KALK.doOplaty(rez.stop.id) : null; out.ton = 'bad'; return out; }
    if (rez.indeks == null && !rez.sokrashchennaya) { out.rezhim = 'net'; return out; } // нет ЕГРЮЛ — не считаем
    if (x.neizvestnye.length) { out.rezhim = 'neizv'; out.signaly = x.neizvestnye.map(function (s) { return t(s); }); return out; }
    // chestnyj-nol-v1 ([команда] 13.11 12:40 п. 1.2, 1.7): суды или приставы не ответили — числа и уровня нет при любой полноте:
    // «77 · Без серьёзных сигналов» без судов и приставов — положительный вывод без проверки
    // живой формат (istochniki-v1): блок реестра с sostoyanie = not_checked — реестр сегодня не ответил; старый формат без sostoyanie — как раньше
    var dmx = r.damia || {}, nc = function (b) { return !!b && typeof b === 'object' && b.sostoyanie === 'not_checked'; };
    var neS = nc(dmx.sudy) && !x.dostupno.sudy, neF = nc(dmx.fssp) && !x.dostupno.fssp;
    var neSF = neS && neF ? 'суды и приставы' : neS ? 'суды' : neF ? 'приставы' : '';
    if (neSF) { out.rezhim = 'sokr'; out.porog = M.polnota.porog_sokrashchennoj; out.neSF = neSF; return out; }
    // v1.1: «данных пока мало» — без уровня и тона; методика 1.0.1 — ниже порога числа нет и в расчёте (indeks/indeks.js)
    if (rez.sokrashchennaya || rez.polnota < M.polnota.porog_sokrashchennoj) { out.rezhim = 'sokr'; out.porog = M.polnota.porog_sokrashchennoj; return out; }
    out.uroven = rez.uroven.nazvanie; out.ton = TON[rez.uroven.ton] || 'warn';
    out.rezhim = 'chislo'; out.ball = rez.indeks; out.baza = M.shkala.baza; out.vklady = rez.vklady;
    out.potolok = rez.potolok; out.plyusy = rez.plyusy; out.plyusyUchteno = rez.plyusy_uchteno; out.plyusyMaks = M.plyusy_maksimum;
    return out;
  }
  // банк: та же проверка, что bank(c) в js/sushchestvennoe.js (ОКВЭД 64.1x) — бухотчётность банка в ГИР БО передаёт Банк России (ч. 9 ст. 18 402-ФЗ), доступ может быть ограничен (ч. 12)
  function bank(c) {
    var S = root && root.Sushchestvennoe;
    if (S && typeof S.bank === 'function') return S.bank(c);
    return /^64\.1(\.|\d|$)/.test(String((c || {}).okved || ''));
  }
  // dostovernost-v1 (аудит 19.11, п. 22 (а)): суды, приставы и ЕФРСБ подключены (через Checko) — «источник не подключён»
  // было неправдой. Причину берём из ответа: блока реестра нет — «сведений в ответе нет»; блок есть, но реестр не ответил или
  // сведения устарели — «реестры не ответили»; ЕИС заморожен (реестр источников) — «не обновляется с даты».
  var BLOK = { sudy: 'sudy', fssp: 'fssp', fedresurs: 'bankrotstvo', eis: 'rnp' };
  function zamorozhenS(id) {
    var I = root && root.DlkIstochniki, R = I && I.REESTR;
    if (!R) try { R = typeof require === 'function' ? require('./istochniki.js').REESTR : null; } catch (e) { R = null; }
    var z = R && R[id];
    return z && z.sostoyanie === 'zamorozhen' && z.s ? z.s.split('-').reverse().join('.') : '';
  }
  function neUchityvali(x, c, r) {
    var b = [], dm = (r && r.damia) || {}, netOtv = [], neOtv = [];
    // istochniki-v1: статус банкротства из ЕГРЮЛ учли — не учли только сообщения ЕФРСБ (намерения кредиторов, ход процедуры)
    Object.keys(NE_PODKL).forEach(function (k) {
      if (x.dostupno[k]) return;
      var t = k === 'fedresurs' && x.bankrIzEgryul ? 'сообщения ЕФРСБ' : NE_PODKL[k], bl = dm[BLOK[k]];
      var z = k === 'eis' ? zamorozhenS('eis') : '';
      if (bl && typeof bl === 'object' && !bl.iz_egryul && z) b.push(t + ' — сведения ЕИС на' + NB + z + ', источник сейчас не' + NB + 'обновляется');
      else if (bl && typeof bl === 'object' && !bl.iz_egryul) neOtv.push(t);
      else netOtv.push(t);
    });
    if (neOtv.length) b.unshift(neOtv.join(', ') + ' — реестры не' + NB + 'ответили');
    if (netOtv.length) b.unshift(netOtv.join(', ') + ' — сведений в' + NB + 'ответе нет');
    if (!x.dostupno.fns) b.push('налоги и штат — свежего набора ФНС в' + NB + 'ответе нет');
    // v1.2 ([команда] 16:07 разд. 1 п. 1): у банка «её нет» звучит как упрёк — пишем, куда он её сдаёт.
    // v1.3 ([команда] 04.10 11:30 разд. 1.4): «а не в ГИР БО» неполно — Банк России передаёт её в ГИР БО
    // (ч. 9 ст. 18 402-ФЗ), доступ может быть ограничен (ч. 12; v1.4 — [команда] 04.10 12:30 разд. 1). «;» внутри — на «,»: пункты списка разделены «; ».
    if (!x.dostupno.girbo) b.push(bank(c) ? 'бухотчётность — организация сдаёт в' + NB + 'Банк России, в' + NB + 'ГИР' + NB + 'БО её передаёт Банк России, доступ может быть ограничен (ч.' + NB + '9 и' + NB + '12 ст.' + NB + '18' + NB + '402-ФЗ)'
      : 'бухотчётность — за' + NB + 'прошлый год в' + NB + 'ответе её нет');
    b.push('налоговая нагрузка — сравним с' + NB + 'отраслью, когда придут налоги без взносов');
    return b;
  }

  // ---------- вёрстка колонки Индекса листа отчёта (полоса B) ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (q) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[q]; }); }
  // «402-ФЗ).» на 390 px рвался по дефису — номер закона со скобкой и точкой одним куском (после esc)
  function nwFz(h) { return String(h).replace(/(\d+-ФЗ\)?\.?)/g, '<span class="nw">$1</span>'); }
  function dolyaShkaly(n) {
    var k = KALK || (root && root.DeloskopIndeks);
    return k && k.dolyaShkaly ? k.dolyaShkaly(n) : null;
  }
  // Никакого повторного расчёта из округлённого процента. Оригинал остаётся в снимке.
  function serverBall(r) {
    if (!chisloServera(r)) return null;
    var c = r.company || {}, v = r.indeks, o = typeof v === 'object' ? v : {};
    if (/^(LIQUIDATED|LIQUIDATING|BANKRUPT)$/.test(c.status) || c.kind === 'INDIVIDUAL' || String(c.inn || '').length === 12) return null;
    if (o.stop || r.indeks_stop || [o.status, o.rezhim, r.indeks_status].some(function (t) { return /^(stop|schitaem|sokr|neizv|ip)$/i.test(t); })) return null;
    var n = typeof v === 'object' ? (o.znachenie != null ? o.znachenie : o.ball != null ? o.ball : o.value) : v;
    if (typeof n === 'string' && /^[0-9]{1,2}$/.test(n)) n = +n;
    var p = o.polnota != null ? o.polnota : r.polnota;
    if (p && typeof p === 'object') p = p.procent;
    if (p == null) return null;
    if (typeof p === 'string' && /^[0-9]+(?:[.][0-9]+)?$/.test(p)) p = +p;
    if (typeof p !== 'number' || !isFinite(p) || p > 100) return null;
    if (p > 0 && p <= 1 && o.polnota == null) p *= 100;
    if (p < (M && M.polnota ? M.polnota.porog_sokrashchennoj : 60)) return null;
    return dolyaShkaly(n) == null ? null : n;
  }
  function podpis(v) {
    return 'По открытой методике v' + esc(v.versiya) + ' · ' + v.istochnikov + NB + 'из' + NB + v.vsego + ' источников · полнота ' + v.polnota + NB + '%';
  }
  var NE_ZNACHIT = 'Не проверено — не значит «не обнаружено».';
  var TXT_TOCHNOST = 'Индекс — оценка признаков по' + NB + 'открытым данным. Насколько она совпадает с' + NB + 'реальными исходами, покажем в' + NB + '<a href="/tochnost/">публичном отчёте точности</a>.';
  function strokaNe(v) { return 'Не учитывали в этот раз: ' + v.neUchityvali.join('; ') + '. ' + NE_ZNACHIT; }
  // chestnyj-nol-v2 ([команда] 13.11 09:40 п. 7): «Индекс — считаем» читалось как загрузка, а это итог
  var ZAG_NEIZV = 'Индекс не' + NB + 'выводим';
  var TXT_NEIZV = 'Индекс не' + NB + 'выводим: есть сигнал, который методика v1 не' + NB + 'оценивает. Он' + NB + '— в' + NB + 'фактах ниже.';
  var ZAG_SOKR = 'Индекс — данных пока' + NB + 'мало';
  // chestnyj-nol-v1: причина — суды и приставы, а не полнота; одна формулировка счёта «Проверено N из M источников»
  var ZAG_MALO = 'Индекс — мало сведений для' + NB + 'расчёта';
  function txtSokr(v) {
    if (v && v.neSF) return (v.neSF === 'суды и приставы' ? 'Суды и приставы' : v.neSF === 'суды' ? 'Суды' : 'Приставы') + ' сегодня не' + NB + 'ответили — без них число и' + NB + 'уровень не' + NB + 'показываем. Проверено ' + v.istochnikov + NB + 'из' + NB + v.vsego + ' источников';
    return 'Собрано ' + v.polnota + NB + '% данных. Пока ориентируйтесь на подтверждённые факты';
  }
  // первый пункт «Не учитывали», которого не хватает именно для полноты (без «не подключён» и «налоговой нагрузки»)
  function neHvataet(v) {
    // dostovernost-v1: строки о внешних реестрах (суды, приставы, ЕФРСБ, ЕИС) — не про полноту
    var a = (v.neUchityvali || []).filter(function (x) { return !/не[\s\u00a0]?подключён|— сведений в[\s\u00a0]ответе нет|— реестры не[\s\u00a0]ответили|— сведения ЕИС/.test(x) && !/^налоговая нагрузка/.test(x); });
    return a.length ? a[0] : '';
  }

  // html колонки для режимов, которые считает браузер; для остальных — '' (лист оставит свою строку «считаем»)
  function htmlKolonka(v) {
    var h = '<div class="ot-ix__lab">Индекс Делоскопа</div>';
    if (v.rezhim === 'chislo') {
      var pct = dolyaShkaly(v.ball);
      if (pct == null) return h + '<div class="ot-ix__ne">Индекс не рассчитан</div>';
      var li = v.vklady.map(function (x) { return '<li><span>' + esc(x.tekst) + '</span></li>'; }).join('');
      return h + '<div class="ot-ix__big n">' + pct + '<small>%</small></div>' +
        '<div class="ot-ix__sh" aria-hidden="true"><i style="left:' + pct + '%"></i></div>' +
        '<div class="ot-ix__lv ot-ix__lv--' + v.ton + '">' + esc(v.uroven) + '</div>' +
        '<div class="ot-ix__po n"><a href="/indeks/">Как читать Индекс</a></div>' +
        '<details class="ot-ix__pch"><summary>Какие факты учтены</summary><p>' + podpis(v) + '</p>' +
        (li ? '<ul class="ot-ix__rs">' + li + '</ul>' : '') +
        '<p class="ot-ix__ne-uch">' + strokaNe(v) + '</p>' +
        // tochnost-vhody-v1 (30.10): строка — из абзаца методики на /indeks/ (короче на одну оговорку — сторож (ж) indeks_otvet), ведёт на /tochnost/
        '<p class="ot-ix__ne-uch">' + TXT_TOCHNOST + '</p></details>';
    }
    if (v.rezhim === 'sokr') {
      // v1.2 ([команда] 16:07 разд. 1 п. 4): числа нет — «по сокращённым данным» читалось бы как «посчитали, но грубо»
      // chestnyj-nol-v1: «сегодня не ответили» скажет пилюля под колонкой — здесь без повтора; счёт источников — один, без «полноты %»
      if (v.neSF) return h + '<div class="ot-ix__ne">' + ZAG_MALO + '</div>' +
        '<div class="ot-ix__po n">Без ' + (v.neSF === 'суды и приставы' ? 'судов и' + NB + 'приставов' : v.neSF === 'суды' ? 'судов' : 'приставов') +
        ' число и' + NB + 'уровень не' + NB + 'показываем.</div>' +
        '<div class="ot-ix__po n">По открытой методике v' + esc(v.versiya) + ' · проверено ' + v.istochnikov + NB + 'из' + NB + v.vsego + ' источников · <a href="/indeks/">методика</a></div>';
      return h + '<div class="ot-ix__ne">' + ZAG_SOKR + '</div>' +
        '<div class="ot-ix__po n">' + esc(txtSokr(v)) + '.' + (neHvataet(v) ? ' Не хватает: ' + nwFz(esc(neHvataet(v)) + '.') : '') + '</div>' +
        '<div class="ot-ix__po n">' + podpis(v) + ' · <a href="/indeks/">методика</a></div>';
    }
    if (v.rezhim === 'neizv')
      return h + '<div class="ot-ix__ne">' + ZAG_NEIZV + '</div><div class="ot-ix__po">' + TXT_NEIZV.replace(/^Индекс не\u00a0выводим: е/, 'Е') + '</div>' +
        '<div class="ot-ix__lv"><a href="/indeks/">методика</a></div>';
    if (v.rezhim === 'stop')
      return h + '<div class="ot-ix__ne">Индекс не рассчитан</div><div class="ot-ix__lv">' + esc(v.stop) + '</div>' +
        (v.sovet ? '<p class="ot-ix__po">' + esc(v.sovet) + '</p>' : '') +
        '<div class="ot-ix__po"><a href="/indeks/">Стоп-факторы методики</a> · версия ' + esc(v.versiya) + '</div>';
    return '';
  }

  // Короткая строка для Паспорта и снимка: число или null
  function ball(r) {
    var v = vid(r);
    return v.rezhim === 'chislo' ? v.ball : null;
  }

  // Фактор методики по id — для «Что изменилось»: почему сдвинулся Индекс (js/dinamika.js, indeks-pochemu-v1)
  function faktor(id) {
    if (!M || !Array.isArray(M.faktory)) return null;
    var f = M.faktory.filter(function (x) { return x.id === id; })[0];
    if (!f) return null;
    var o = { id: f.id, tekst: f.tekst, vklad: f.vklad };
    // indeks-pochemu-v1.1 [команда]: потолок фактора — «Что изменилось» объясняет сдвиг, который не равен сумме вкладов
    if (typeof f.potolok === 'number') o.potolok = f.potolok;
    return o;
  }
  // границы шкалы и предел плюсов методики — для «итог не равен сумме вкладов»
  function shkala() {
    if (!M || !M.shkala) return null;
    return { min: M.shkala.min, max: M.shkala.max, plyusyMaks: M.plyusy_maksimum };
  }
  function versiya() { return M ? String(M.versiya || '') : ''; }

  // ---------- загрузка методики ----------
  if (typeof module === 'object' && module.exports && typeof require === 'function') {
    try { ustanovit(require('../indeks/metodika-v1.json'), require('../indeks/indeks.js')); } catch (e) {}
  } else if (root && typeof root.fetch === 'function') {
    var kalk = function () { return root.DeloskopIndeks || null; };
    root.fetch('/indeks/metodika-v1.json').then(function (x) { return x.ok ? x.json() : null; }).then(function (m) {
      if (!m || !Array.isArray(m.faktory)) return;
      if (kalk()) ustanovit(m, kalk());
      else if (root.addEventListener) root.addEventListener('DOMContentLoaded', function () { ustanovit(m, kalk()); });
    }).catch(function () {});
  }

  return { dolyaShkaly: dolyaShkaly, serverBall: serverBall, izOtveta: izOtveta, vid: vid, ball: ball, htmlKolonka: htmlKolonka, gotov: gotov, gotovo: gotovo, ustanovit: ustanovit, faktor: faktor, shkala: shkala, versiya: versiya,
    rubli: rubli, TXT_NEIZV: TXT_NEIZV, ZAG_NEIZV: ZAG_NEIZV, ZAG_SOKR: ZAG_SOKR, ZAG_MALO: ZAG_MALO, txtSokr: txtSokr, neHvataet: neHvataet, strokaNe: strokaNe, podpis: podpis };
});
