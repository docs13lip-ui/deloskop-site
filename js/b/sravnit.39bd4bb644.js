/* Делоскоп · пакет «sravnit» — собран tests/sobrat_js.py из 5 файлов (partials/sborka.json). Правьте исходники, не этот файл. */
/* --- /js/istochniki.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkIstochniki = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var NB = ' ';
var OTVETIL = { found: 1, not_found: 1, not_applicable: 1 };
var EFRSB = 'https://fedresurs.ru/';
var OGOVORKA_EFRSB = 'сообщения ЕФРСБ не проверяли';
function dataProverki(r) {
var x = Date.parse((r && r.checked_at) || '');
if (!isFinite(x)) return null;
var q = new Date(x + 3 * 3600 * 1000);
function z(n) { return (n < 10 ? '0' : '') + n; }
return q.getUTCFullYear() + '-' + z(q.getUTCMonth() + 1) + '-' + z(q.getUTCDate());
}
function dataEgrul(r) {
if (!Object.prototype.hasOwnProperty.call(r, 'egrul_data')) return dataProverki(r);
return typeof r.egrul_data === 'string' && dmyIz(r.egrul_data) ? r.egrul_data.slice(0, 10) : null;
}
function statusSignal(r) {
var S = Array.isArray(r && r.signals) ? r.signals : [];
for (var i = 0; i < S.length; i++) {
var s = S[i];
if (s && String(s.title || '').replace(/ /g, ' ').trim() === 'Статус') return s;
}
return null;
}
function bankrotstvoIzEgryul(r) {
var c = r && r.company;
if (!c || typeof c !== 'object' || !c.inn) return null;
if (c.kind === 'INDIVIDUAL' || String(c.inn).length === 12) return null;
var st = String(c.status || '').toUpperCase(), sg = statusSignal(r);
var det = sg ? String(sg.detail || '').replace(/ /g, ' ') : '';
if (!st && !sg) return null;
var data = dataEgrul(r);
var b = { nazvanie: 'Банкротство', istochnik: 'ЕГРЮЛ ФНС', data_svedeniy: data, iz_egryul: true,
ogovorka: OGOVORKA_EFRSB, proverit_samim: EFRSB };
if (st === 'BANKRUPT' || /банкрот/i.test(det)) {
b.status = 'found'; b.uroven = 'bad';
b.itog = 'Процедура банкротства — отметка в' + NB + 'ЕГРЮЛ';
b.dubl_statusa = true;
} else if (st === 'LIQUIDATED') {
b.status = 'not_applicable';
b.prichina = 'Компания прекратила деятельность — см.' + NB + '«Статус»';
} else if (st === 'ACTIVE' || st === 'LIQUIDATING' || st === 'REORGANIZING') {
b.status = 'not_found';
b.itog = 'Отметки о банкротстве в' + NB + 'ЕГРЮЛ нет; ' + OGOVORKA_EFRSB;
} else return null;
b.sostoyanie = b.status;
return b;
}
var SLOVAR_API = { polucheno: 1, ne_provereno: 1 };
function privestiSlovar(dm) {
Object.keys(dm).forEach(function (k) {
var b = dm[k];
if (!b || typeof b !== 'object' || !SLOVAR_API[b.status]) return;
var s = b.sostoyanie;
b.status_api = b.status;
b.status = OTVETIL[s] ? s : 'not_checked';
if (!b.sostoyanie) b.sostoyanie = b.status;
});
}
function sudyItog(b) {
var a = b && b.analitika;
if (!a || typeof a !== 'object' || a.oshibka || !a.svodka || b.status !== 'found') return;
var t = [String(a.svodka)];
if (a.dolya_vyruchki && a.dolya_vyruchki.tekst) t.push(String(a.dolya_vyruchki.tekst));
if (a.trend && a.trend.rost && a.trend.tekst) t.push(String(a.trend.tekst));
if (!b.itog_prezhnij) b.itog_prezhnij = b.itog || '';
b.itog = t.join(' ');
if (a.dolya_vyruchki && a.dolya_vyruchki.ton === 'bad') b.uroven = 'bad';
b.chto_sdelat = (Array.isArray(a.chto_sdelat) ? a.chto_sdelat : []).filter(function (x) { return x && x.soglasovano === true && x.tekst; });
}
function sudyNol(b) {
if (!b || typeof b !== 'object' || typeof b.itog !== 'string') return;
var t = b.itog.replace(/(\d+)\s+на\s+0\s*₽/g, '$1; сумма исков в' + NB + 'картотеке не' + NB + 'указана');
if (t !== b.itog) { if (!b.itog_prezhnij) b.itog_prezhnij = b.itog; b.itog = t; }
}
var SAMI = [
[/^service\.nalog\.ru\/bi/, 'в' + NB + 'сервисе ФНС о' + NB + 'приостановлениях'],
[/^egrul\.nalog\.ru/, 'в' + NB + 'ЕГРЮЛ'], [/^pb\.nalog\.ru/, 'в' + NB + '«Прозрачном бизнесе» ФНС'],
[/^bo\.nalog\.ru/, 'в' + NB + 'ГИР' + NB + 'БО'], [/^rmsp\.nalog\.ru/, 'в' + NB + 'реестре МСП'],
[/^m4d\.nalog\.gov\.ru/, 'в' + NB + 'реестре доверенностей ФНС'],
[/^(?:www\.)?cbr\.ru\/fmp_check/, 'в' + NB + 'справочнике Банка России'],
[/^(?:www\.)?cbr\.ru\/finorg/, 'в' + NB + 'карточке Банка России'], [/^(?:www\.)?cbr\.ru/, 'на' + NB + 'сайте Банка России'],
[/^bankrot\.fedresurs\.ru/, 'в' + NB + 'ЕФРСБ'], [/^(?:www\.)?fedresurs\.ru/, 'на' + NB + 'Федресурсе'],
[/^kad\.arbitr\.ru/, 'в' + NB + 'картотеке арбитражных дел'], [/^(?:www\.)?fssp\.gov\.ru/, 'в' + NB + 'банке данных ФССП'],
[/^zakupki\.gov\.ru/, 'в' + NB + 'ЕИС закупок'], [/^(?:www\.)?reestr-zalogov\.ru/, 'в' + NB + 'реестре залогов'],
[/^(?:www\.)?reestr-dover\.ru/, 'в' + NB + 'реестре нотариальных доверенностей'],
[/^(?:www\.)?fips\.ru/, 'в' + NB + 'реестрах Роспатента'], [/^pub\.fsa\.gov\.ru/, 'в' + NB + 'реестре Росаккредитации'],
[/^(?:www\.)?nalog\.(?:gov\.)?ru/, 'на' + NB + 'сайте ФНС']
];
function samiTekst(url) {
var m = /^https?:\/\/([^?#]+)/i.exec(String(url || ''));
if (!m) return 'проверьте сами';
var put = m[1].toLowerCase();
for (var i = 0; i < SAMI.length; i++) if (SAMI[i][0].test(put)) return 'проверить ' + SAMI[i][1];
return 'проверить на' + NB + put.split('/')[0].replace(/^www\./, '');
}
var REESTR = {
kad: { damia: ['sudy'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
fssp: { damia: ['fssp'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
eis: { damia: ['rnp', 'kontrakty'], po_otvetu: ['kontrakty'], ustarelo_dney: 30, sostoyanie: 'zamorozhen', s: '2026-10-12' },
efrsb: { damia: ['bankrotstvo'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
nalog_bi: { damia: ['priostanovki', 'mery'], ustarelo_dney: 1, sostoyanie: 'zamorozhen', s: '2026-10-12' }
};
var PO_BLOKU = {};
Object.keys(REESTR).forEach(function (id) { REESTR[id].damia.forEach(function (k) { PO_BLOKU[k] = id; }); });
var STATUSY = ['found', 'not_found', 'not_connected', 'error', 'stale', 'not_applicable', 'user'];
function dmyIz(v) {
var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
}
function dniMezhdu(a, b) {
var x = Date.parse(String(a || '').slice(0, 10)), y = Date.parse(String(b || '').slice(0, 10));
return isFinite(x) && isFinite(y) ? Math.floor((y - x) / 864e5) : null;
}
function statusIstochnika(b) {
if (!b || typeof b !== 'object') return 'not_connected';
if (b.otmetka_polzovatelya || b.status === 'user') return 'user';
if (b.status === 'stale' || b.ustarelo) return b.status === 'found' ? 'found' : 'stale';
if (b.status === 'found' || b.status === 'not_found' || b.status === 'not_applicable') return b.status;
if (b.oshibka || b.status === 'error') return 'error';
return 'not_connected';
}
function statusTekst(b) {
var k = statusIstochnika(b), ist = (b && (b.istochnik || b.nazvanie)) || 'источник', d = dmyIz(b && b.data_svedeniy);
if (k === 'found') return (b.ustarelo ? 'Данные на' + NB + d + ' — могли измениться. ' : '') + (b.itog || 'Сведения найдены');
if (k === 'not_found') return 'В' + NB + 'источнике записей нет' + (d ? ' — на' + NB + d : '') + '.';
if (k === 'stale') return 'Данные устарели: сведения на' + NB + d + ' — могли измениться. Это не значит, что записей нет.';
if (k === 'not_applicable') return b.prichina || 'Не применяется.';
if (k === 'user') return 'Со слов пользователя · Делоскоп не проверял.';
if (k === 'error' && b.net_otveta) return 'Нет ответа.';
if (k === 'error') return 'Не удалось проверить: ' + ist + ' не ответил. Повторите позже.';
return 'Не проверено.';
}
function ustarevanie(r) {
var dm = r && r.damia;
if (!dm || typeof dm !== 'object') return r;
var na = dataProverki(r), snyato = 0;
Object.keys(PO_BLOKU).forEach(function (k) {
var b = dm[k], ist = REESTR[PO_BLOKU[k]];
if (!b || typeof b !== 'object' || b.iz_egryul) return;
if ((b.status === 'not_checked' || b.status === 'ne_provereno') &&
(b.net_otveta || b.oshibka || (ist.po_otvetu && ist.po_otvetu.indexOf(k) >= 0))) {
if (b.net_otveta && !b.oshibka) b.oshibka = true;
b.itog_ne_provereno = 'Не проверено.';
return;
}
if (ist.sostoyanie === 'zamorozhen' && (b.status === 'not_checked' || b.sostoyanie === 'not_checked')) {
b.zamorozhen = true;
if (b.prichina && !b.prichina_api) b.prichina_api = b.prichina;
b.prichina = 'источник сейчас не' + NB + 'обновляется';
b.itog_ne_provereno = 'Не проверяли: источник сейчас не' + NB + 'обновляется.';
return;
}
if (ist.sostoyanie === 'podklyuchen' && (b.status === 'not_checked' || b.status === 'ne_provereno' || b.sostoyanie === 'not_checked')) {
b.oshibka = true;
return;
}
if (b.ustarelo || (b.status !== 'found' && b.status !== 'not_found')) return;
var dn = dniMezhdu(b.data_svedeniy, na);
if (dn == null || dn <= ist.ustarelo_dney) return;
b.ustarelo = true; b.ustarelo_dney = dn; snyato++;
if (b.status === 'not_found') {
b.status_do = 'not_found'; b.status = 'stale'; b.sostoyanie = 'stale';
b.prichina = 'данные на' + NB + dmyIz(b.data_svedeniy) + ' устарели — сведения могли измениться';
b.itog_ne_provereno = 'Данные устарели: сведения на' + NB + dmyIz(b.data_svedeniy) + '.';
}
});
if (snyato && dm.polnota && typeof dm.polnota === 'object' && isFinite(dm.polnota.provereno)) {
dm.polnota = { provereno: Math.max(0, Number(dm.polnota.provereno) - snyato), iz: dm.polnota.iz, ustarelo: snyato };
}
return r;
}
var KLYUCHI_STORON = { istcy: 1, istec: 1, otvetchiki: 1, otvetchik_imya: 1, storony: 1, vzyskatel: 1, vzyskateli: 1, dolzhnik: 1,
'Ист': 1, 'Ответ': 1, 'ДолжНаим': 1, 'Должник': 1, 'Взыскатель': 1, 'Истец': 1, 'Ответчик': 1, 'ВзыскНаим': 1 };
var RE_IP = /^\s*(ИП|индивидуальный\s+предприниматель)(\s|$)/i;
var RE_FIO_INIC = /^\s*[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?\s+[А-ЯЁ]\.\s*(?:[А-ЯЁ]\.?)?\s*$/;
var RE_FIO_INIC2 = /^\s*[А-ЯЁ]\.\s*(?:[А-ЯЁ]\.)?\s*[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?\s*$/;
var RE_FIO_POLN = /^\s*(?:[А-ЯЁ][А-ЯЁа-яё-]+\s+){2,3}(?:[А-ЯЁ][А-ЯЁа-яё-]*(?:вич|вна|ична|ВИЧ|ВНА|ИЧНА)|[Оо]глы|[Кк]ызы|ОГЛЫ|КЫЗЫ)\s*$/;
function storona(v) {
if (typeof v !== 'string') return v;
if (RE_IP.test(v)) return 'индивидуальный предприниматель';
if (RE_FIO_INIC.test(v) || RE_FIO_INIC2.test(v) || RE_FIO_POLN.test(v)) return 'физическое лицо';
return v;
}
function obStorony(o, gl) {
['naimenovanie', 'name', 'fio', 'imya', 'Наим', 'НаимПолн', 'НаимСокр', 'ФИО'].forEach(function (p) { if (typeof o[p] === 'string') o[p] = storona(o[p]); });
if (typeof o.fio === 'string' && o.fio) o.fio = 'физическое лицо';
['inn', 'ИНН', 'ogrn', 'ОГРН', 'ogrnip', 'ОГРНИП'].forEach(function (p) { if (/^\d{12}$|^\d{15}$/.test(String(o[p] == null ? '' : o[p]))) delete o[p]; });
return maskaStoron(o, gl);
}
function maskaStoron(x, gl) {
if (!x || typeof x !== 'object' || (gl = gl || 0) > 6) return x;
Object.keys(x).forEach(function (k) {
var v = x[k];
if (KLYUCHI_STORON[k] === 1) {
if (typeof v === 'string') x[k] = storona(v);
else if (Array.isArray(v)) x[k] = v.map(function (e) { return typeof e === 'string' ? storona(e) : (e && typeof e === 'object' ? obStorony(e, gl + 1) : e); });
else if (v && typeof v === 'object') obStorony(v, gl + 1);
} else if (v && typeof v === 'object') maskaStoron(v, gl + 1);
});
return x;
}
var SVERKA = { kratno: 100, summa: 1e9 };
var BALANS_KPI = /^(Активы|Собственный капитал|Фирме должны|Фирма должна|Деньги на счетах|Заёмные средства|Долги)/i;
var BALANS_STROKI = /^(Доля заёмных средств|Деньги на счетах|Текущая ликвидность|Собственный капитал|Активы)/i;
function razryady(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB); }
function razSkl(n) { var a = Math.abs(Math.round(n)) % 100, b = a % 10; return a > 10 && a < 20 ? 'раз' : b >= 2 && b <= 4 ? 'раза' : 'раз'; }
function ryadGod(ryad) {
var po = {};
(Array.isArray(ryad) ? ryad : []).forEach(function (x) {
if (x && isFinite(+x.year) && x.value !== null && x.value !== '' && typeof x.value !== 'boolean' && isFinite(Number(x.value))) po[+x.year] = Number(x.value);
});
return Object.keys(po).map(Number).sort(function (a, b) { return a - b; }).map(function (g) { return { g: g, v: po[g] }; });
}
function neSverennye(r) {
var ch = r && r.dossier && r.dossier.charts, a = ryadGod(ch && ch.revenue), out = [], pr = null;
a.forEach(function (x) {
if (pr && x.v >= SVERKA.summa && x.v >= SVERKA.kratno * pr.v) out.push({ god: x.g, summa: x.v, proshlyj: { god: pr.g, summa: pr.v }, kratno: x.v / pr.v });
else if (x.v > 0) pr = x;
});
return out;
}
var POKAZATELI = { vyruchka: 'выручка', pribyl: 'прибыль', nalog: 'налог на прибыль', balans: 'баланс' };
function sverkaServera(r) {
var dv = r.dengi && r.dengi.vyruchka, src = Array.isArray(r.ne_svereno) ? r.ne_svereno : dv && Array.isArray(dv.ne_svereno) ? dv.ne_svereno : [];
var goda = {}, pk = [];
src.forEach(function (x) {
var g = x && parseInt(x.god, 10);
if (!(g >= 2000 && g <= 2100)) return;
goda[g] = true;
(Array.isArray(x.pokazateli) ? x.pokazateli : []).forEach(function (k) { var t = POKAZATELI[k]; if (t && pk.indexOf(t) < 0) pk.push(t); });
});
var spisok = Object.keys(goda).map(Number).sort(function (a, b) { return a - b; });
if (!spisok.length) return r;
var D = r.dossier && typeof r.dossier === 'object' ? r.dossier : null, ch = D && D.charts;
if (ch && typeof ch === 'object') ['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && goda[+x.year]); });
});
(D && Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (sk && sk.id === 'dynamics' && Array.isArray(sk.rows)) sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^\d{4}$/.test(String(x[0]).trim()) && goda[+String(x[0]).trim()]); });
});
if (D && Array.isArray(D.kpi)) {
var poGodam = {};
src.forEach(function (x) { var g = x && parseInt(x.god, 10); if (g >= 2000 && g <= 2100) poGodam[g] = Array.isArray(x.pokazateli) && x.pokazateli.length ? x.pokazateli : ['vyruchka', 'pribyl']; });
var RYAD = { 'Выручка': ['vyruchka', ch && ch.revenue], 'Чистая прибыль': ['pribyl', ch && ch.profit] }, vyrNe = false;
Object.keys(poGodam).forEach(function (g) { if (poGodam[g].indexOf('vyruchka') >= 0) vyrNe = true; });
D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || ''), m = /^(Выручка|Чистая прибыль) за (\d{4})$/.exec(L);
if (vyrNe && /^Налоговая нагрузка/i.test(L)) return false;
if (!m || !poGodam[+m[2]] || poGodam[+m[2]].indexOf(RYAD[m[1]][0]) < 0) return true;
var a = ryadGod(RYAD[m[1]][1]).filter(function (x) { return !goda[x.g]; }), p = a.length ? a[a.length - 1] : null;
if (!p) return false;
var pr = a.filter(function (x) { return x.g === p.g - 1; })[0];
k.label = m[1] + ' за ' + p.g; k.value = p.v; k.delta = pr && pr.v > 0 ? Math.round((p.v / pr.v - 1) * 100) : null;
return true;
});
}
if (dv && goda[+dv.god]) {
var rvS = ryadGod(ch && ch.revenue).filter(function (x) { return !goda[x.g] && x.v > 0; }), pv = rvS.length ? rvS[rvS.length - 1] : null;
r.dengi.vyruchka = pv ? { summa: pv.v, god: pv.g, istochnik: 'ГИР БО ФНС, годовая бухгалтерская отчётность', zamena_za: +dv.god }
: { summa: null, god: null, istochnik: dv.istochnik, zamena_za: +dv.god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
dv = r.dengi.vyruchka;
}
var odin = spisok.length === 1, gt = odin ? spisok[0] + NB + 'год' : spisok.slice(0, -1).join(', ') + ' и' + NB + spisok[spisok.length - 1] + NB + 'годы';
if (!pk.length) pk = ['доходы'];
var chto = pk.length > 1 ? pk.slice(0, -1).join(', ') + ' и' + NB + pk[pk.length - 1] : pk[0];
var odnoChislo = pk.length === 1 && pk[0] !== 'доходы';
r.sverka_servera = spisok;
r.sverka_dohodov_tekst = chto.charAt(0).toUpperCase() + chto.slice(1) + ' за' + NB + gt + ' в' + NB + 'открытых данных ФНС ' +
(odnoChislo ? 'расходится' : 'расходятся') + ' с' + NB + 'прошлыми годами в' + NB + 'сотни раз — так бывает при ошибке единиц в' + NB + 'наборе. ' +
(odin ? 'Этот год' : 'Эти годы') + ' не' + NB + 'учитываем — ни в' + NB + 'выручке, ни в' + NB + 'налоговой нагрузке, ни в' + NB + 'Индексе' +
(dv && +dv.god > 0 && +dv.god < spisok[0] ? '; выручка в' + NB + 'отчёте — за' + NB + dv.god + NB + 'год по бухотчётности' : '') +
'. Сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.';
var S = Array.isArray(r.signals) ? r.signals : (r.signals = []), nov = spisok[spisok.length - 1];
if (!S.some(function (s) { return s && s.id === 'sverka_dohodov'; })) S.push({
id: 'sverka_dohodov', title: 'Доходы за' + NB + nov + NB + 'год', status: 'not_checked',
detail: 'Не сверены: расходятся с' + NB + 'прошлыми годами в' + NB + 'сотни раз — в' + NB + 'оценку не' + NB + 'взяли',
pains: [], source: 'ФНС, открытые данные: доходы и расходы организации', as_of: '31.12.' + nov, sverka_dohodov: true });
return r;
}
var ODIN_GOD = { summa: 1e9, kAktivam: 1e4 };
function naUsn(D) {
var est = false;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
(sk && Array.isArray(sk.rows) ? sk.rows : []).forEach(function (x) {
if (!Array.isArray(x)) return;
if (/^Налоговый режим/i.test(String(x[0])) && /(^|[^А-ЯЁа-яё])(А?УСН)([^А-ЯЁа-яё]|$)|упрощ/i.test(String(x[1]))) est = true;
if (/^Уплачено:.*упрощенн/i.test(String(x[0]))) est = true;
});
});
return est;
}
function sverkaOdinGod(r) {
var D = r.dossier, ch = D && D.charts;
if (!ch || typeof ch !== 'object') return r;
var a = ryadGod(ch.revenue).filter(function (x) { return x.v > 0; });
if (a.length !== 1 || a[0].v < ODIN_GOD.summa) return r;
var god = a[0].g, summa = a[0].v, bal = ch.balance && typeof ch.balance === 'object' && !Array.isArray(ch.balance) ? ch.balance : null;
var aktK = (Array.isArray(D.kpi) ? D.kpi : []).filter(function (k) { return k && /^Активы$/.test(String(k.label || '').trim()) && isFinite(Number(k.value)) && k.value !== null; })[0];
var aktivy = bal && parseInt(bal.year, 10) === god && aktK ? Math.max(Number(aktK.value), 0) : null;
var poAktivam = aktivy !== null && summa >= ODIN_GOD.kAktivam * Math.max(aktivy, 1), usn = naUsn(D);
if (!poAktivam && !usn) return r;
r.sverka_odin_god = { god: god, summa: summa, aktivy: aktivy, usn: usn };
['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && +x.year === god); });
});
if (Array.isArray(D.kpi)) D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || '');
return !(new RegExp('^(Выручка|Чистая прибыль) за ' + god + '$').test(L) || /^Налоговая нагрузка/i.test(L));
});
var dv = r.dengi && r.dengi.vyruchka;
if (dv && +dv.god === god) {
r.dengi.vyruchka = { summa: null, god: null, istochnik: dv.istochnik, zamena_za: god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
}
var pochemu = poAktivam
? 'в' + NB + razryady(summa / Math.max(aktivy, 1)) + NB + razSkl(summa / Math.max(aktivy, 1)) + ' больше активов на' + NB + '31.12.' + god + ' (' + razryady(aktivy) + NB + '₽)' +
(usn ? ', а' + NB + 'компания на' + NB + 'УСН, где лимит доходов — 450' + NB + 'млн' + NB + '₽ в' + NB + 'год' : '')
: 'а' + NB + 'компания на' + NB + 'УСН, где лимит доходов — 450' + NB + 'млн' + NB + '₽ в' + NB + 'год';
var tekst = 'Доходы за' + NB + god + NB + 'год в' + NB + 'открытых данных ФНС — ' + razryady(summa) + NB + '₽, ' + pochemu + '. ' +
'Прошлых лет для сверки в' + NB + 'наборе нет; так бывает при ошибке единиц. В' + NB + 'показатели и' + NB + '«Деньги на' + NB + 'кону» эту сумму не' + NB + 'берём; ' +
'итог проверки — как у' + NB + 'сервера. Сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.';
r.sverka_dohodov_tekst = tekst;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (!sk || !Array.isArray(sk.rows)) return;
if (sk.id === 'finance') {
var na = sk.rows.filter(function (x) { return Array.isArray(x) && x[0] === 'Данные на'; })[0], g = na && /(\d{4})\s*$/.exec(String(na[1]));
if (g && +g[1] !== god) return;
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^(Доходы за год|Расходы за год|Финансовый результат|Рентабельность|Налоговая нагрузка|Доход на одного сотрудника)/i.test(String(x[0]))); });
sk.comment = tekst;
}
if (sk.id === 'dynamics') {
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^\d{4}$/.test(String(x[0]).trim()) && +String(x[0]).trim() === god && /выручк/i.test(String(x[1]))); });
sk.comment = 'Год ' + god + ' не' + NB + 'показываем: доходы в' + NB + 'открытых данных ФНС не' + NB + 'сходятся с' + NB + 'балансом того' + NB + 'же года.';
}
});
(Array.isArray(r.signals) ? r.signals : []).forEach(function (s) {
if (!s || !(s.id === 'tax_burden' || /^Низкая налоговая нагрузка/i.test(String(s.title || '')))) return;
var m = /уплачено налогов\s+([\d\s\u00a0]+)\s*₽/i.exec(String(s.detail || ''));
s.detail = (m ? 'Уплачено налогов ' + m[1].trim() + NB + '₽; д' : 'Д') + 'оходы за' + NB + god + NB + 'год в' + NB + 'наборе ФНС не' + NB + 'сверены — сумму не' + NB + 'показываем';
s.sverka_odin_god = true;
});
return r;
}
function sverkaDohodov(r) {
if (!r || typeof r !== 'object' || r.sverka_dohodov || r.sverka_servera || r.sverka_odin_god) return r;
var ns = neSverennye(r);
if (!ns.length) { sverkaServera(r); return r.sverka_servera ? r : sverkaOdinGod(r); }
var D = r.dossier, ch = D.charts, goda = {}, nov = ns[ns.length - 1];
ns.forEach(function (x) { goda[x.god] = true; });
r.sverka_dohodov = ns;
['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && goda[+x.year]); });
});
var bal = ch.balance && typeof ch.balance === 'object' && !Array.isArray(ch.balance) ? ch.balance : null, balGod = bal ? parseInt(bal.year, 10) : NaN;
var aktK = (Array.isArray(D.kpi) ? D.kpi : []).filter(function (k) { return k && /^Активы(\s|$)/.test(String(k.label || '')); })[0];
var balNe = !!(bal && goda[balGod] && aktK && Number(aktK.delta) >= (SVERKA.kratno - 1) * 100);
if (balNe) {
r.sverka_balansa = { god: balGod, kratno: 1 + Number(aktK.delta) / 100 };
delete ch.balance;
if (ch.debts && typeof ch.debts === 'object' && parseInt(ch.debts.year, 10) === balGod) delete ch.debts;
}
var rv = ryadGod(ch.revenue), pf = ryadGod(ch.profit);
function poslednij(a) { return a.length ? a[a.length - 1] : null; }
function delta(a, g) {
var t = a.filter(function (x) { return x.g === g; })[0], p = a.filter(function (x) { return x.g === g - 1; })[0];
return t && p && p.v > 0 ? Math.round((t.v / p.v - 1) * 100) : null;
}
if (Array.isArray(D.kpi)) D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || ''), m = /^(Выручка|Чистая прибыль) за (\d{4})$/.exec(L);
if (/^Налоговая нагрузка/i.test(L)) return false;
if (balNe && !/ за \d{4}$/.test(L) && BALANS_KPI.test(L)) return false;
if (!/ за \d{4}$/.test(L) && Number(k.delta) >= (SVERKA.kratno - 1) * 100) return false;
if (!m || !goda[+m[2]]) return true;
var a = m[1] === 'Выручка' ? rv : pf, p = poslednij(a);
if (!p) return false;
k.label = m[1] + ' за ' + p.g; k.value = p.v; k.delta = delta(a, p.g);
return true;
});
var dv = r.dengi && r.dengi.vyruchka;
if (dv && goda[+dv.god]) {
var pv = poslednij(rv);
r.dengi.vyruchka = pv && pv.v > 0 ? { summa: pv.v, god: pv.g, istochnik: 'ГИР БО ФНС, годовая бухгалтерская отчётность', zamena_za: +dv.god }
: { summa: null, god: null, istochnik: dv.istochnik, zamena_za: +dv.god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
}
var tekst = 'Доходы за' + NB + nov.god + NB + 'год в' + NB + 'открытых данных ФНС — ' + razryady(nov.summa) + NB + '₽, в' + NB +
razryady(nov.kratno) + NB + razSkl(nov.kratno) + ' больше, чем за' + NB + nov.proshlyj.god + NB + 'год (' + razryady(nov.proshlyj.summa) + NB + '₽). ' +
'Так бывает при ошибке единиц в' + NB + 'наборе. Этот год не' + NB + 'учитываем — ни в' + NB + 'выручке, ни в' + NB + 'налоговой нагрузке, ни в' + NB + 'Индексе; ' +
'сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.' +
(balNe ? ' Баланс на' + NB + '31.12.' + balGod + ' из' + NB + 'того' + NB + 'же ответа тоже вырос в' + NB + razryady(r.sverka_balansa.kratno) + NB + razSkl(r.sverka_balansa.kratno) + ' — его не' + NB + 'показываем.' : '');
r.sverka_dohodov_tekst = tekst;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (!sk || !Array.isArray(sk.rows)) return;
if (sk.id === 'finance') {
var na = sk.rows.filter(function (x) { return Array.isArray(x) && x[0] === 'Данные на'; })[0], g = na && /(\d{4})\s*$/.exec(String(na[1]));
if (g && !goda[+g[1]]) return;
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^(Доходы за год|Расходы за год|Финансовый результат|Рентабельность|Налоговая нагрузка|Доход на одного сотрудника)/i.test(String(x[0]))); });
sk.comment = tekst;
}
if (sk.id === 'dynamics') {
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && (goda[+String(x[0]).trim()] && /^\d{4}$/.test(String(x[0]).trim()) || /^Средний рост выручки/i.test(String(x[0])) ||
balNe && BALANS_STROKI.test(String(x[0])))); });
var ost = (String(sk.comment || '').match(/[^.]+\.?/g) || []).map(function (f) { return f.trim(); }).filter(function (f) { return f && !/выручк|рентабельн|раст[её]т|прибыл|зарабатыва|сокращ/i.test(f) && !(balNe && /оборотн|ликвидн|заём|долг|капитал|на счетах/i.test(f)); });
sk.comment = ['Год ' + Object.keys(goda).join(', ') + ' не' + NB + 'показываем: доходы в' + NB + 'открытых данных ФНС не' + NB + 'сходятся с' + NB + 'прошлыми годами.'].concat(ost).join(' ');
}
});
var S = Array.isArray(r.signals) ? r.signals : (r.signals = []), stroka = {
id: 'sverka_dohodov', title: 'Доходы за' + NB + nov.god + NB + 'год', status: 'not_checked',
detail: 'Не сверены: в' + NB + razryady(nov.kratno) + NB + razSkl(nov.kratno) + ' больше, чем за' + NB + nov.proshlyj.god + NB + 'год — в' + NB + 'оценку не' + NB + 'взяли',
pains: [], source: 'ФНС, открытые данные: доходы и расходы организации', as_of: '31.12.' + nov.god, sverka_dohodov: true };
var i = -1;
S.forEach(function (s, j) { if (i < 0 && s && (s.id === 'tax_burden' || /^Низкая налоговая нагрузка/i.test(String(s.title || '')))) i = j; });
var doS = S.slice();
if (i >= 0) S.splice(i, 1, stroka); else S.push(stroka);
if (!(i >= 0 && pereschitatItog(r, doS, S))) {
if (typeof r.verdict === 'string') r.verdict = r.verdict.replace(/,\s*низкая налоговая нагрузка|низкая налоговая нагрузка,\s*/i, '');
}
if (r.sverka_itoga) r.sverka_dohodov_tekst = tekst + ' Итог проверки считаем без строки о' + NB + 'налоговой нагрузке — она стояла на' + NB + 'этом числе.';
return r;
}
var ITOG = {
low: { t: 'Низкий риск', v: function (p) { return !p.length ? 'Работать можно. Серьёзных признаков риска не найдено.' : p.length === 1 ? 'Работать можно. Есть один момент: ' + p[0] + '. Уточните его перед крупной оплатой.' : null; } },
medium: { t: 'Средний риск', v: function (p) { return 'Работать можно с осторожностью: обратите внимание — ' + p.join(', ') + '. Перед крупной оплатой запросите документы и сохраните их в деле.'; } },
high: { t: 'Высокий риск', v: function (p) { return 'Работать не рекомендуем: ' + p.join(', ') + '. Платёж такой компании может вызвать вопросы банка по 115-ФЗ, а сделка — у налоговой.'; } }
};
var STUPEN = { low: 0, medium: 1, high: 2 };
function itogPoStrokam(S) {
var bad = [], warn = [];
S.forEach(function (s) {
if (!s || typeof s !== 'object') return;
var t = String(s.title || ''); t = t.charAt(0).toLowerCase() + t.slice(1);
if (s.status === 'bad') bad.push(t); else if (s.status === 'warn') warn.push(t);
});
var lvl = bad.length || warn.length >= 3 ? 'high' : warn.length === 2 ? 'medium' : 'low';
var p = bad.length ? bad : warn, v = ITOG[lvl].v(p);
return v ? { lvl: lvl, verdict: v } : null;
}
function pereschitatItog(r, doS, S) {
var bylo = itogPoStrokam(doS), stalo = itogPoStrokam(S);
if (!bylo || !stalo || r.risk_level !== bylo.lvl || r.verdict !== bylo.verdict) return false;
if (r.risk_title != null && r.risk_title !== ITOG[bylo.lvl].t) return false;
if (STUPEN[stalo.lvl] > STUPEN[bylo.lvl]) return false;
r.verdict = stalo.verdict;
if (stalo.lvl !== bylo.lvl) {
r.sverka_itoga = { bylo: bylo.lvl, stalo: stalo.lvl };
r.risk_level = stalo.lvl;
if (r.risk_title != null) r.risk_title = ITOG[stalo.lvl].t;
}
return true;
}
function dopolnit(r) {
if (!r || typeof r !== 'object' || !r.company) return r;
var dm = r.damia && typeof r.damia === 'object' ? r.damia : null;
if (dm) { maskaStoron(dm); privestiSlovar(dm); sudyItog(dm.sudy); sudyNol(dm.sudy); ustarevanie(r); }
var est = dm && dm.bankrotstvo && typeof dm.bankrotstvo === 'object' ? dm.bankrotstvo : null;
if (est && est.iz_egryul && r.egrul_data !== undefined) est.data_svedeniy = dataEgrul(r);
var bankrotEgryul = String((r.company || {}).status || '').toUpperCase() === 'BANKRUPT';
if (!est || !OTVETIL[est.status] || (bankrotEgryul && est.status === 'not_found')) {
var b = bankrotstvoIzEgryul(r);
if (b) {
if (!dm) { dm = {}; r.damia = dm; }
if (est && est.proverit_samim) b.proverit_samim = est.proverit_samim;
dm.bankrotstvo = b;
}
}
var f = dm && dm.fssp;
if (f && typeof f === 'object' && OTVETIL[f.status] && f.sostoyanie !== f.status) f.sostoyanie = f.status;
if (dm) Object.keys(dm).forEach(function (k) { var b = dm[k]; if (b && typeof b === 'object' && k !== 'polnota') { b.status_edinyj = statusIstochnika(b); b.status_edinyj_tekst = statusTekst(b); } });
sverkaDohodov(r);
return r;
}
function uchten(b) {
if (!b || typeof b !== 'object' || b.iz_egryul || b.ustarelo) return false;
return b.status === 'provereno' || b.status === 'found' || b.status === 'not_found';
}
return { dataProverki: dataProverki, dataEgrul: dataEgrul, dopolnit: dopolnit, ustarevanie: ustarevanie, statusIstochnika: statusIstochnika, statusTekst: statusTekst, STATUSY: STATUSY, REESTR: REESTR, bankrotstvoIzEgryul: bankrotstvoIzEgryul, uchten: uchten, privestiSlovar: privestiSlovar, maskaStoron: maskaStoron, storona: storona, sudyItog: sudyItog, sudyNol: sudyNol, samiTekst: samiTekst, OGOVORKA_EFRSB: OGOVORKA_EFRSB, sverkaDohodov: sverkaDohodov, neSverennye: neSverennye, SVERKA: SVERKA, ODIN_GOD: ODIN_GOD };
});
;
/* --- /js/imya.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkImya = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var KAV = /["\u201C\u201D\u201E\u00AB\u00BB]/;
var PROBEL = /[\s\u00A0(\[\/]/;
function kavychki(s) {
if (s == null) return s;
s = String(s);
if (!KAV.test(s)) return s;
var out = '', glub = 0, predOtkr = false;
for (var i = 0; i < s.length; i++) {
var ch = s.charAt(i);
if (!KAV.test(ch)) { out += ch; predOtkr = false; continue; }
var pred = i > 0 ? s.charAt(i - 1) : '', sled = i + 1 < s.length ? s.charAt(i + 1) : '';
var otkr;
if (ch === '\u00AB' || ch === '\u201E') otkr = true;
else if (ch === '\u00BB') otkr = false;
else if (glub === 0) otkr = true;
else otkr = (pred === '' || PROBEL.test(pred) || predOtkr) && sled !== '' && !/\s/.test(sled);
if (otkr) { out += glub === 0 ? '\u00AB' : '\u201E'; glub++; }
else if (glub > 0) { glub--; out += glub === 0 ? '\u00BB' : '\u201C'; }
predOtkr = otkr;
}
while (glub > 0) { glub--; out += glub === 0 ? '\u00BB' : '\u201C'; }
return out;
}
var OPF_SLOVA = ['ОБЩЕСТВО', 'ТОВАРИЩЕСТВО', 'КОРПОРАЦИЯ', 'КОМПАНИЯ', 'ПРЕДПРИЯТИЕ', 'УЧРЕЖДЕНИЕ', 'КООПЕРАТИВ',
'ПАРТНЕРСТВО', 'ПАРТНЁРСТВО', 'ОРГАНИЗАЦИЯ', 'ФОНД', 'ХОЛДИНГ', 'ГОСКОРПОРАЦИЯ'];
var OPF_SOKR = /^(ООО|ОАО|ЗАО|ПАО|НАО|АО|АНО|ГУП|МУП|ФГУП|УК)(\s|["\u00AB\u201E]|$)/;
function organizaciya(s) {
if (typeof s !== 'string') return false;
s = s.trim();
if (!s) return false;
if (OPF_SOKR.test(s) || KAV.test(s)) return true;
return s.toUpperCase().split(/[^А-ЯЁA-Z]+/).some(function (w) { return OPF_SLOVA.indexOf(w) >= 0; });
}
function ispravitOtvet(r) {
if (!r || typeof r !== 'object') return r;
var c = r.company;
if (c && typeof c === 'object') {
if (typeof c.name_short === 'string') c.name_short = kavychki(c.name_short);
if (typeof c.name_full === 'string') c.name_full = kavychki(c.name_full);
if (c.kind !== 'INDIVIDUAL' && organizaciya(c.director_name)) {
c.director_org = true;
c.director_name = kavychki(c.director_name.trim());
if (!c.director_post || !String(c.director_post).trim()) c.director_post = 'Управляющая организация';
}
}
var sek = r.dossier && r.dossier.sections;
if (Array.isArray(sek)) sek.forEach(function (x) {
(x && Array.isArray(x.rows) ? x.rows : []).forEach(function (row) {
if (Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string' && /наименовани/i.test(row[0])) row[1] = kavychki(row[1]);
});
var rows = x && Array.isArray(x.rows) ? x.rows : [], org = false;
rows.forEach(function (row) {
if (Array.isArray(row) && row[0] === 'Руководитель' && organizaciya(row[1]) && !(c && c.kind === 'INDIVIDUAL')) {
row[0] = 'Управляющая организация'; row[1] = kavychki(row[1].trim()); org = true;
}
});
if (org) {
rows.forEach(function (row) { if (Array.isArray(row) && row[0] === 'Руководит с') row[0] = 'Управляет с'; });
if (x.comment === 'Руководитель стабилен.') x.comment = 'Управляющая организация не менялась.';
}
});
var ist = typeof DlkIstochniki !== 'undefined' ? DlkIstochniki : (typeof require === 'function' ? (function () { try { return require('./istochniki.js'); } catch (e) { return null; } })() : null);
if (ist && ist.dopolnit) ist.dopolnit(r);
return r;
}
return { kavychki: kavychki, ispravitOtvet: ispravitOtvet, organizaciya: organizaciya };
});
;
/* --- /js/rekvizity-kartochki.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkRekvKartochki = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
function chist(s) { return String(s == null ? '' : s).replace(/[\s ]+/g, ' ').trim(); }
function tekst(stroki, istochnik) {
var t = (stroki || []).filter(function (x) { return x && !x[2] && chist(x[0]) && chist(x[1]); })
.map(function (x) { return chist(x[0]) + ': ' + chist(x[1]); });
if (!t.length) return '';
var ist = chist(istochnik);
return t.join('\n') + '\nИсточник: ' + (ist ? ist.replace(' · сведения на ', ', сведения на ') : 'ЕГРЮЛ') + ' (deloskop.ru)';
}
var LIST_KEY = 'dlk_postavshchiki_v1', MAX_LIST = 5;
var FIELDS = { inn: 10, path: 240, name: 240, status: 100, region: 120, checked: 10,
revenue: 60, year: 4, debt: 60, debtDate: 10 };
var DATE = /^\d{2}\.\d{2}\.\d{4}$/;
function itemOf(x) {
if (!x || typeof x !== 'object') return null;
var obj = {};
for (var k in FIELDS) {
if (typeof x[k] !== 'string' || x[k].length > FIELDS[k] || /[<>]/.test(x[k])) return null;
obj[k] = chist(x[k]);
}
if (!obj.name || !/^\d{10}$/.test(obj.inn) ||
!/^\/company\/\d{10}-[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(obj.path) ||
obj.path.slice(9, 19) !== obj.inn) return null;
if ((obj.checked && !DATE.test(obj.checked)) || (obj.debtDate && !DATE.test(obj.debtDate)) ||
(obj.year && !/^\d{4}$/.test(obj.year))) return null;
return obj;
}
function checkedList(xs) {
if (!Array.isArray(xs) || xs.length > MAX_LIST) return null;
var items = [], seen = {};
for (var i = 0; i < xs.length; i++) {
var item = itemOf(xs[i]);
if (!item || seen[item.inn]) return null;
seen[item.inn] = true;
items.push(item);
}
return items;
}
function readList(w) {
try {
var raw = w.sessionStorage.getItem(LIST_KEY);
if (!raw || raw.length > 16384) return [];
return checkedList(JSON.parse(raw)) || [];
} catch (e) { return []; }
}
function saveList(w, xs) {
try {
var items = checkedList(xs);
if (!items) return false;
if (items.length) w.sessionStorage.setItem(LIST_KEY, JSON.stringify(items));
else w.sessionStorage.removeItem(LIST_KEY);
return true;
} catch (e) { return false; }
}
function content(el, sel) {
var child = el.querySelector(sel);
return child ? chist(child.textContent) : '';
}
function cardItem(doc) {
var org;
try {
var graph = JSON.parse(content(doc, 'script[type="application/ld+json"]'))['@graph'];
org = graph.filter(function (x) { return x['@type'] === 'Organization'; })[0];
} catch (e) { return null; }
if (!org || !org.taxID || !org.name) return null;
var checked = /проверено (\d{2}\.\d{2}\.\d{4})/.exec(content(doc, '.co-itog__d'));
var data = {
inn: org.taxID, name: org.name, path: doc.defaultView.location.pathname,
region: (org.address && org.address.addressRegion) || '',
status: content(doc, '.co-head .co-sub').split(' · ')[0], checked: checked ? checked[1] : '',
revenue: '', year: '', debt: '', debtDate: ''
};
Array.prototype.forEach.call(doc.querySelectorAll('[aria-labelledby="reestry"] .fact'), function (row) {
var label = content(row, 'span'), year = /^Выручка за (\d{4})$/.exec(label);
if (year) {
data.year = year[1];
data.revenue = content(row, '.fact__v');
}
if (label === 'Задолженность по налогам') {
var date = /сведения на (\d{2}\.\d{2}\.\d{4})/.exec(content(row, '.fact__src'));
data.debtDate = date ? date[1] : '';
data.debt = content(row, '.fact__v');
}
});
return itemOf(data);
}
var PARTS = { top: 'Вся карточка', pered: 'Перед оплатой', rekv: 'Реквизиты', fin: 'Финансы' };
function forColleague(company, canonical, part) {
var c = itemOf(company);
if (!c || canonical !== 'https://deloskop.ru' + c.path ||
!Object.prototype.hasOwnProperty.call(PARTS, part)) return null;
var url = canonical + (part === 'top' ? '' : '#' + part);
var title = c.name + ' · ИНН ' + c.inn;
var line = (part === 'top' ? 'Карточка компании' : PARTS[part]) + ' в Делоскопе';
return { title: title, text: title + '\n' + line, url: url };
}
function shareControl(doc, company, bar, head) {
var canonical = doc.querySelector('link[rel="canonical"]');
var robots = doc.querySelector('meta[name="robots"]');
if (!canonical || (robots && /\bnoindex\b/i.test(robots.content))) return;
var address = canonical.getAttribute('href');
if (!forColleague(company, address, 'top')) return;
var w = doc.defaultView, nav = w.navigator;
function append(parent, tag, klass, text) {
var element = doc.createElement(tag);
if (klass) element.className = klass;
if (text) element.textContent = text;
if (tag === 'button') element.type = 'button';
parent.appendChild(element);
return element;
}
var toggle = append(bar,'button','co-send-btn','Поделиться');
bar.insertBefore(toggle, bar.querySelector('.co-list-link'));
var panel = doc.createElement('section');
panel.className = 'co-send';
panel.id = 'co-send';
panel.setAttribute('aria-label','Карточка для коллеги');
panel.hidden = true;
toggle.setAttribute('aria-expanded','false');
toggle.setAttribute('aria-controls',panel.id);
head.insertBefore(panel,bar.nextSibling);
var built = false;
function switchPanel(show) {
panel.hidden = !show;
if (show && !built) { build(); built = true; }
toggle.setAttribute('aria-expanded',String(show));
if (show) panel.querySelector('select').focus({preventScroll:true});
else toggle.focus({preventScroll:true});
}
toggle.addEventListener('click',function () { switchPanel(panel.hidden); });
panel.addEventListener('keydown',function (e) {
if (e.key === 'Escape') { e.preventDefault(); switchPanel(false); }
});
function build() {
var row = append(panel,'div','co-send__row');
var label = append(row,'label','co-send__label','Открыть у коллеги');
var select = append(row,'select','co-send__choice');
select.id = 'co-send-section';
label.htmlFor = select.id;
Object.keys(PARTS).forEach(function (key) {
if (key === 'top' || doc.getElementById(key)) append(select,'option','',PARTS[key]).value = key;
});
var close = append(row,'button','co-send__close','Закрыть');
close.addEventListener('click',function () { switchPanel(false); });
var preview = append(panel,'textarea','co-send__preview');
preview.setAttribute('aria-label','Текст для коллеги');
preview.readOnly = true;
preview.spellcheck = false;
var actions = append(panel,'div','co-send__row');
var status = append(panel,'p','co-send__status');
status.setAttribute('role','status');
var message, revision = 0;
function goal(channel) {
try {
if (w.dlkGoal) w.dlkGoal('share_click',{kuda:channel, stranica:'kartochka',mesto:select.value});
} catch (e) {}
}
function manual(text) {
preview.focus();
preview.setSelectionRange(preview.value.length - text.length, preview.value.length);
status.textContent = 'Текст выделен. Выберите «Копировать» в меню устройства.';
}
function copy(full) {
var text = full ? preview.value : message.url, rev = ++revision;
try {
if (!nav.clipboard || typeof nav.clipboard.writeText !== 'function') { manual(text); return; }
nav.clipboard.writeText(text).then(function () {
if (rev !== revision) return;
status.textContent = full ? 'Текст со ссылкой скопирован.' : 'Ссылка скопирована.';
goal(full ? 'copy_text' : 'copy');
},function () { if (rev === revision && !panel.hidden) manual(text); });
} catch (e) { manual(text); }
}
append(actions,'button','co-send__main','Скопировать текст').addEventListener('click',function () { copy(true); });
append(actions,'button','','Только ссылку').addEventListener('click',function () { copy(false); });
if (typeof nav.share === 'function') {
append(actions,'button','','Ещё способы').addEventListener('click',function () {
var rev = ++revision;
function unavailable(error) {
if (rev === revision && (!error || error.name !== 'AbortError')) status.textContent = 'Используйте копирование ссылки.';
}
try {
nav.share(message).then(function () { if (rev === revision) goal('sys'); }, unavailable);
} catch (err) { unavailable(err); }
});
}
function channel(name,kuda) {
var link = append(actions,'a','',name);
link.rel = 'nofollow noopener noreferrer';
link.target = '_blank';
link.referrerPolicy = 'no-referrer';
link.addEventListener('click',function () { goal(kuda); });
return link;
}
var tg = channel('Telegram','tg'), vk = channel('ВКонтакте','vk');
function update() {
revision++;
message = forColleague(company, address, select.value);
preview.value = message.text + '\n' + message.url;
preview.rows = 3;
preview.style.height = 'auto';
preview.style.height = Math.max(92,preview.scrollHeight + 4) + 'px';
var link = encodeURIComponent(message.url);
tg.href = 'https://t.me/share/url?url=' + link + '&text=' + encodeURIComponent(message.text);
vk.href = 'https://vk.com/share.php?url=' + link;
status.textContent = 'В сообщении только название, ИНН и ссылка на выбранный раздел.';
}
select.addEventListener('change',update);
update();
}
}
function listControl(doc) {
var head = doc.querySelector('.co-head');
if (!head || head.querySelector('.co-list')) return;
var w = doc.defaultView, company = cardItem(doc);
if (!company) return;
var bar = doc.createElement('div'), button = doc.createElement('button'),
link = doc.createElement('a'), note = doc.createElement('span');
bar.className = 'co-list';
button.className = 'co-list-btn'; button.type = 'button';
link.className = 'co-list-link'; link.href = '/sravnit/';
note.className = 'co-list-note'; note.id = 'co-list-note'; note.setAttribute('role', 'status');
button.setAttribute('aria-describedby', note.id);
bar.appendChild(button); bar.appendChild(link); bar.appendChild(note);
head.insertBefore(bar, head.querySelector('.co-itog') || head.querySelector('.co-act'));
shareControl(doc,company,bar,head);
function other(x) { return x.inn !== company.inn; }
function render(message) {
var items = readList(w), n = items.length, added = !items.every(other);
button.textContent = added ? 'Убрать из списка' : 'В список поставщиков';
button.classList.toggle('co-list-btn--added', added);
link.hidden = !n;
link.textContent = 'Открыть список (' + n + ' из ' + MAX_LIST + ')';
note.textContent = message || (n === MAX_LIST && !added ? 'Уже 5 компаний. Уберите одну из списка, чтобы добавить другую.' :
'Только в этой вкладке. Проверки не расходуются.');
}
button.addEventListener('click', function () {
var items = readList(w), rest = items.filter(other), adding = rest.length === items.length;
if (adding && rest.length >= MAX_LIST) {
render('Список заполнен. Откройте его и уберите одну из пяти компаний.');
return;
}
if (adding) rest.push(company);
if (!saveList(w, rest)) {
render('Не удалось изменить список. Проверьте разрешение на хранение данных в браузере.');
return;
}
if (adding) { try { if (w.dlkGoal) w.dlkGoal('kartochka_v_spisok'); } catch (e) {} }
render(adding ? 'Компания добавлена. Список доступен в этой вкладке без расхода проверок.' :
'Компания убрана из списка. Проверки не потрачены.');
});
w.addEventListener('pageshow', function (e) { if (e.persisted) render(); });
render();
}
function zapusk(doc) {
Array.prototype.forEach.call(doc.querySelectorAll('.co-dejstv [data-cel]'), function (a) {
a.addEventListener('click', function () { try { if (self.dlkGoal) self.dlkGoal(a.getAttribute('data-cel')); } catch (e) {} });
});
listControl(doc);
if (doc.querySelector('svg.co-chart') && !doc.querySelector('script[src="/js/finansy-kartochki.js"]')) {
var chart = doc.createElement('script');
chart.src = '/js/finansy-kartochki.js';
doc.head.appendChild(chart);
}
var sek = doc.querySelector('.co-rekv'), k = sek && sek.querySelector('[data-rk-kop]');
if (!k) return;
var ok = sek.querySelector('.co-rekv__ok'), src = sek.querySelector('.co-src');
var stroki = Array.prototype.map.call(sek.querySelectorAll('.co-rekv__s'), function (s) {
var dt = s.querySelector('dt'), dd = s.querySelector('dd');
return [dt ? dt.textContent : '', dd ? dd.textContent : '', s.hasAttribute('data-rk-bez')];
});
var txt = tekst(stroki, src ? src.textContent : '');
if (!txt) return;
k.hidden = false;
var skazat = function (s) { if (ok) { ok.textContent = s; setTimeout(function () { ok.textContent = ''; }, 2500); } };
var ruchnoj = function () {
try {
var a = doc.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
doc.body.appendChild(a); a.select(); var y = doc.execCommand('copy'); doc.body.removeChild(a);
skazat(y ? 'Скопировано' : 'Не удалось скопировать — выделите строки вручную');
} catch (e) { skazat('Не удалось скопировать — выделите строки вручную'); }
};
k.addEventListener('click', function () {
try {
if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { skazat('Скопировано'); }, ruchnoj);
else ruchnoj();
} catch (e) { ruchnoj(); }
try { if (self.dlkGoal) self.dlkGoal('kartochka_rekv_kopiya'); } catch (e) {}
});
}
if (typeof document !== 'undefined') {
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { zapusk(document); });
else zapusk(document);
}
return { tekst: tekst, forColleague: forColleague, cardItem: cardItem, readList: readList, saveList: saveList };
});
(function () {
'use strict';
function steps() {
var bar = document.querySelector('.co-head .co-list');
if (!bar || bar.querySelector('.co-jump')) return;
[['fin', 'Финансы'], ['pered', 'Перед оплатой']].forEach(function (item) {
if (!document.getElementById(item[0])) return;
var link = document.createElement('a');
link.className = 'co-jump';
link.href = '#' + item[0];
link.textContent = item[1];
bar.insertBefore(link, bar.querySelector('.co-list-link'));
});
var list = document.querySelector('.co-pered > ul');
if (!list || !list.children.length || list.querySelector('input, button, label')) return;
var status = document.createElement('p');
status.className = 'co-steps-note';
status.setAttribute('role','status');
list.classList.add('co-steps');
function update() {
status.textContent = 'Отмечено ' + list.querySelectorAll('input:checked').length + ' из ' +
list.children.length + '. Отметки действуют до обновления страницы.';
}
Array.from(list.children).forEach(function (row, index) {
var box = document.createElement('input'), label = document.createElement('label');
box.type = 'checkbox';
box.autocomplete = 'off';
box.id = 'co-step-' + index;
label.htmlFor = box.id;
var text = document.createElement('span');
while (row.firstChild && row.firstChild.nodeType === 3) label.appendChild(row.firstChild);
if (label.textContent.trim()) text.appendChild(label);
else box.setAttribute('aria-label', row.textContent.trim());
while (row.firstChild) text.appendChild(row.firstChild);
row.appendChild(box);
row.appendChild(text);
});
list.addEventListener('change', update);
list.parentNode.appendChild(status);
update();
}
if (typeof document === 'undefined') return;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', steps);
else steps();
})();
;
/* --- /js/sravnenie.js --- */
(function (root, factory) {
var api = factory(root);
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkSravnenie = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
'use strict';
var NB = ' ';
var TON_USL = { go: 'ok', cap: 'warn', post: 'warn', stop: 'bad' };
var ST = { ACTIVE: 'действующая', LIQUIDATING: 'ликвидируется', LIQUIDATED: 'ликвидирована', BANKRUPT: 'банкротство', REORGANIZING: 'реорганизация' };
var IP_TEKST = 'Сравнивать можно только организации.';
var DVE = 'Сравнение — это две проверки: из' + NB + '10 бесплатных в' + NB + 'день уйдут 2.';
function m(name) { return root && root[name] ? root[name] : null; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (q) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[q]; }); }
function zaglavnaya(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function cifry(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function skl(n, a, b, c) { var k = n % 100, d = n % 10; return k > 10 && k < 20 ? c : d === 1 ? a : d >= 2 && d <= 4 ? b : c; }
function data(iso) { var x = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return x ? x[3] + '.' + x[2] + '.' + x[1] : ''; }
function dengi(v) {
var S = m('Sushchestvennoe');
if (S && S.dengi) return S.dengi(v);
if (v == null || !isFinite(v)) return '—';
var a = Math.abs(v), s = v < 0 ? '−' : '', f = function (x) { return x.toFixed(1).replace('.', ','); };
if (a >= 1e12) return s + f(a / 1e12) + NB + 'трлн' + NB + '₽';
if (a >= 1e9) return s + f(a / 1e9) + NB + 'млрд' + NB + '₽';
if (a >= 1e6) return s + f(a / 1e6) + NB + 'млн' + NB + '₽';
if (a >= 1e3) return s + Math.round(a / 1e3) + NB + 'тыс.' + NB + '₽';
return s + Math.round(a) + NB + '₽';
}
function sig(r) { return Array.isArray(r && r.signals) ? r.signals.filter(function (s) { return s && typeof s === 'object'; }) : []; }
function ton(st) { return st === 'bad' ? 'bad' : st === 'warn' ? 'warn' : st === 'ok' ? 'ok' : 'neutral'; }
function kpi(r, re) {
var k = r && r.dossier && Array.isArray(r.dossier.kpi) ? r.dossier.kpi : [];
for (var i = 0; i < k.length; i++) if (k[i] && re.test(String(k[i].label || ''))) return k[i];
return null;
}
function oshibkaVvoda(a, b) {
a = cifry(a); b = cifry(b);
if (!a || !b) return { vtoroj: !!a, tekst: 'Введите ИНН обеих компаний.' };
if (a.length === 12 || b.length === 12) return { vtoroj: a.length !== 12, tekst: IP_TEKST };
var I = m('DlkInn');
for (var i = 0, x; i < 2; i++) {
x = i ? b : a;
if (x.length !== 10) return { vtoroj: !!i, tekst: 'ИНН компании — 10' + NB + 'цифр.' };
if (I && I.ok && !I.ok(x)) return { vtoroj: !!i, tekst: I.OPECHATKA || 'В ИНН опечатка: не сходится контрольная цифра.' };
}
if (a === b) return { vtoroj: true, tekst: 'Это один и тот же ИНН — введите вторую компанию.' };
return null;
}
function proverit(a, b) {
var o = oshibkaVvoda(a, b);
return o ? o.tekst : '';
}
function imya(r) { var c = (r && r.company) || {}; return c.name_short || c.name_full || ('ИНН ' + (c.inn || '')); }
function yIndeks(r) {
var IO = m('IndeksOtvet');
if (!IO && typeof module === 'object' && module.exports && typeof require === 'function') IO = require('./indeks-otvet.js');
var v = IO && IO.vid ? IO.vid(r) : { rezhim: 'net' };
var n = v.rezhim === 'chislo' ? v.ball : v.rezhim === 'server' && IO.serverBall ? IO.serverBall(r) : null;
var pct = IO && IO.dolyaShkaly ? IO.dolyaShkaly(n) : null;
if (pct != null) return { t: pct + '%', pod: v.uroven, ton: v.ton || 'neutral', ball: n };
if (v.rezhim === 'server') return { t: 'Индекс не рассчитан', ton: 'neutral' };
if (v.rezhim === 'stop') return { t: 'Стоп-признак', pod: v.stop, ton: 'bad' };
if (v.rezhim === 'sokr') return { t: 'Данных пока мало', pod: v.polnota != null ? 'собрано ' + v.polnota + NB + '% данных' : '', ton: 'neutral' };
if (v.rezhim === 'neizv') return { t: 'Не считаем', pod: 'есть сигнал, который методика пока не оценивает', ton: 'neutral' };
return { t: 'Считаем', pod: 'число — в полном отчёте', ton: 'neutral' };
}
function yStatus(r) {
var c = (r && r.company) || {}, SK = m('StatusKod');
var t = SK && SK.izOtveta ? SK.izOtveta(c) : (ST[c.status] || c.status || '');
return { t: zaglavnaya(t) || 'Нет в ответе', ton: !c.status ? 'neutral' : c.status === 'ACTIVE' ? 'ok' : c.status === 'REORGANIZING' ? 'warn' : 'bad' };
}
function yVozrast(r, sejchas) {
var c = (r && r.company) || {}, x = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(c.reg_date || ''));
if (!x) return { t: 'Нет в ответе', ton: 'neutral' };
var d = new Date(sejchas || Date.now()), mes = (d.getFullYear() - +x[1]) * 12 + (d.getMonth() + 1 - +x[2]) - (d.getDate() < +x[3] ? 1 : 0);
var g = Math.floor(mes / 12);
var t = mes < 1 ? 'меньше месяца' : mes < 12 ? mes + NB + skl(mes, 'месяц', 'месяца', 'месяцев') : g + NB + skl(g, 'год', 'года', 'лет');
return { t: zaglavnaya(t), pod: 'с' + NB + data(c.reg_date), ton: mes < 12 ? 'warn' : 'neutral', mes: mes };
}
function yVyruchka(r) {
var k = kpi(r, /^Выручка за \d{4}/);
if (!k || k.value == null || !isFinite(Number(k.value))) return { t: 'Нет в ответе', pod: 'бухотчётности за прошлый год нет', ton: 'neutral', net: true };
var god = (/(\d{4})/.exec(k.label) || [])[1];
var dl = k.delta != null && isFinite(Number(k.delta)) ? Number(k.delta) : null;
var pod = (god ? 'за ' + god + NB + 'год' : '') + (dl != null ? (god ? ' · ' : '') + (dl > 0 ? '+' : dl < 0 ? '−' : '') + Math.abs(dl) + NB + '% к' + NB + 'прошлому' : '');
return { t: dengi(Number(k.value)), pod: pod, ton: 'neutral' };
}
function yNedoimka(r) {
var U = m('Usloviya') || (typeof module === 'object' && typeof require === 'function' ? (function () { try { return require('./usloviya.js'); } catch (e) { return null; } })() : null);
var s = sig(r).filter(function (x) {
var k = U && U.signalId ? U.signalId(x) : null;
if (k && k.po !== 'tekst') return k.id === 'tax_debt';
return /задолженност.*налог|недоимк/i.test(String(x.title || ''));
})[0];
if (s) return { t: zaglavnaya(s.detail || (s.status === 'ok' ? 'Нет' : 'Есть')), ton: ton(s.status) };
var k = kpi(r, /Долг перед бюджетом/);
if (k) return k.value ? { t: dengi(Number(k.value)), ton: 'warn' } : { t: zaglavnaya(k.text || 'Нет'), ton: k.text === 'Нет' ? 'ok' : 'neutral' };
return { t: 'Не проверяли', pod: 'свежего набора ФНС в ответе нет', ton: 'neutral', nepr: true };
}
var SUDY_DNEJ = 7;
function sudyDnej() {
var I = m('DlkIstochniki') || (typeof module === 'object' && typeof require === 'function' ? (function () { try { return require('./istochniki.js'); } catch (e) { return null; } })() : null);
return I && I.REESTR && I.REESTR.kad && I.REESTR.kad.ustarelo_dney || SUDY_DNEJ;
}
function sudyStaroe(s, r) {
if (s.ustarelo === true) return true;
if (s.ustarelo != null) return false;
var x = Date.parse(String(s.data_svedeniy || '').slice(0, 10)), y = Date.parse(String((r && r.checked_at) || '').slice(0, 10));
return isFinite(x) && isFinite(y) && Math.floor((y - x) / 864e5) > sudyDnej();
}
function ySudy(r) {
var s = r && r.damia && r.damia.sudy;
var est = s && s.dannye && /^(polucheno|found|not_found|stale)$/.test(String(s.status || ''));
if (!est) return { t: 'Не проверяли', pod: (s && s.zamorozhen ? 'источник сейчас не' + NB + 'обновляется — ' : s && s.oshibka ? 'источник не' + NB + 'ответил — ' : '') + 'проверьте сами в картотеке kad.arbitr.ru', ton: 'neutral', nepr: true };
var d = s.dannye, n = +d.otvetchik_nezaversheno || 0, v = +d.vsego || 0, na = data(s.data_svedeniy), star = sudyStaroe(s, r);
if (n) return { t: 'Ответчик в' + NB + n + NB + skl(n, 'незавершённом деле', 'незавершённых делах', 'незавершённых делах'),
pod: 'всего дел: ' + v + (na ? ' · на' + NB + na : '') + (star ? ', могли измениться' : ''), ton: 'warn', ustarelo: star || undefined };
if (star) return { t: 'Данные устарели', pod: 'сведения на' + NB + na + ' могли измениться — проверьте в' + NB + 'kad.arbitr.ru', ton: 'neutral', nepr: true, ustarelo: true };
return { t: 'Незавершённых дел ответчиком нет', pod: 'всего дел: ' + v + (na ? ' · на' + NB + na : ''), ton: 'ok' };
}
function yZsk(r) {
var z = r && r.zsk;
if (!z || !z.level) return { t: 'Не считали', ton: 'neutral', nepr: true };
return { t: z.title || '', pod: 'наш прогноз по признакам ЗСК — не оценка Банка России', ton: z.level === 'high' ? 'bad' : z.level === 'medium' ? 'warn' : 'ok' };
}
function yUsl(r) {
var U = m('Usloviya');
if (!U || !U.decide) return null;
try { return U.decide(r, {}); } catch (e) { return null; }
}
function yPredoplata(u) {
if (!u) return { t: 'В полном отчёте', ton: 'neutral' };
if (u.cap > 0 && u.predvaritelno) return { t: 'Предварительно не больше' + NB + dengi(u.cap), pod: 'до проверки того, чего мы не видели, — по факту поставки', ton: 'neutral' };
if (u.cap > 0 && u.nepolno) return { t: 'Не больше' + NB + dengi(u.cap), pod: 'по нашей оценке; не проверяли в этот раз: ' + u.nepolno.join(', '), ton: TON_USL[u.tone] || 'neutral' };
if (u.cap > 0) return { t: 'До' + NB + dengi(u.cap), pod: u.capRule || '', ton: TON_USL[u.tone] || 'neutral' };
if (u.staraya) return { t: 'Не считаем', pod: 'последняя выручка в открытой отчётности — за' + NB + u.staraya + ' год', ton: 'neutral', nepr: true };
if (u.nedostatochno) return { t: 'Не считаем', pod: 'выручка и возраст компании неизвестны', ton: 'neutral', nepr: true };
return { t: zaglavnaya(u.capRule || 'Не считаем'), ton: TON_USL[u.tone] || 'neutral' };
}
function yVyvod(r, u) {
if (u) return { t: u.headline || '', pod: u.advice || '', ton: /^Проверили не всё/.test(u.headline || '') ? 'neutral' : TON_USL[u.tone] || 'neutral' };
return { t: (r && r.verdict) || '', ton: r && r.risk_level === 'low' ? 'ok' : r && r.risk_level === 'high' ? 'bad' : 'warn' };
}
function stroki(rA, rB, o) {
o = o || {};
var uA = yUsl(rA), uB = yUsl(rB);
var R = [
['indeks', 'Индекс Делоскопа', yIndeks(rA), yIndeks(rB)],
['status', 'Статус в ЕГРЮЛ', yStatus(rA), yStatus(rB)],
['vozrast', 'Возраст', yVozrast(rA, o.sejchas), yVozrast(rB, o.sejchas)],
['vyruchka', 'Выручка и её ход', yVyruchka(rA), yVyruchka(rB)],
['nedoimka', 'Долги по налогам', yNedoimka(rA), yNedoimka(rB)],
['sudy', 'Арбитражные суды', ySudy(rA), ySudy(rB)],
['zsk', 'Прогноз ЗСК', yZsk(rA), yZsk(rB)],
['predoplata', 'Сколько платить вперёд', yPredoplata(uA), yPredoplata(uB)],
['vyvod', 'Что делать', yVyvod(rA, uA), yVyvod(rB, uB)]
];
return R.map(function (x) {
var a = x[2], b = x[3], raz = a.ton !== 'neutral' && b.ton !== 'neutral' && a.ton !== b.ton;
if (x[0] === 'indeks') raz = raz || (a.ball != null && b.ball != null && Math.abs(a.ball - b.ball) >= 10);
if (x[0] === 'vozrast') raz = a.mes != null && b.mes != null && (a.mes < 12) !== (b.mes < 12);
return { k: x[0], zag: x[1], a: a, b: b, raznye: raz };
});
}
function otmetki(r) {
var n = sig(r).filter(function (s) { return s.status === 'warn' || s.status === 'bad'; }).length;
if (r && r.zsk && (r.zsk.level === 'medium' || r.zsk.level === 'high')) n++;
return n;
}
function itog(rA, rB) {
var a = otmetki(rA), b = otmetki(rB), nA = imya(rA), nB = imya(rB);
var sl = function (n) { return skl(n, 'отметка', 'отметки', 'отметок'); };
if (a === b) return a ? 'Отметок «внимание» и' + NB + '«серьёзно» поровну: ' + a + ' и' + NB + b + '.'
: 'Ни в' + NB + 'одном отчёте нет отметок «внимание» и' + NB + '«серьёзно».';
var men = a < b ? nA : nB, x = Math.min(a, b), y = Math.max(a, b);
return 'У' + NB + men + ' меньше отметок «внимание» и' + NB + '«серьёзно»: ' + x + ' против ' + y + ' (' + y + NB + sl(y) + ' у' + NB + (a < b ? nB : nA) + ').';
}
function neproveno(rA, rB, S) {
S = S || stroki(rA, rB, {});
var kA = 0, kB = 0;
S.forEach(function (x) { if (x.a.nepr) kA++; if (x.b.nepr) kB++; });
if (!kA && !kB) return '';
var gl = function (n) { return skl(n, 'не' + NB + 'проверена', 'не' + NB + 'проверены', 'не' + NB + 'проверено'); };
var st = function (n) { return n + NB + skl(n, 'строка', 'строки', 'строк'); };
if (kA && kB) return 'Не' + NB + 'проверены строки: у' + NB + imya(rA) + ' — ' + kA + ', у' + NB + imya(rB) + ' — ' + kB + '. В' + NB + 'подсчёт они не' + NB + 'входят.';
var k = kA || kB;
return 'У' + NB + (kA ? imya(rA) : imya(rB)) + ' ' + gl(k) + ' ' + st(k) + ' — в' + NB + 'подсчёт они не' + NB + 'входят.';
}
function dataSvedenij(rA, rB, o) {
var d = data(rA && rA.checked_at) || data(rB && rB.checked_at);
if (d) return d;
var t = new Date((o && o.sejchas) || Date.now());
return ('0' + t.getDate()).slice(-2) + '.' + ('0' + (t.getMonth() + 1)).slice(-2) + '.' + t.getFullYear();
}
function yachejka(y, cls, n) {
return '<td class="sv-y sv-y--' + y.ton + (cls ? ' ' + cls : '') + '" data-n="' + esc(n) + '"><b>' + esc(y.t) + '</b>' + (y.pod ? '<span>' + esc(y.pod) + '</span>' : '') + '</td>';
}
function html(rA, rB, o) {
var S = stroki(rA, rB, o), nA = imya(rA), nB = imya(rB);
var cA = (rA && rA.company) || {}, cB = (rB && rB.company) || {};
var raz = S.filter(function (x) { return x.raznye; }).length;
var h = '<div class="sv-tabs" role="tablist" aria-label="Что показать">' +
'<button type="button" role="tab" aria-selected="false" data-sv-vid="a">' + esc(nA) + '</button>' +
'<button type="button" role="tab" aria-selected="false" data-sv-vid="b">' + esc(nB) + '</button>' +
'<button type="button" role="tab" aria-selected="false" data-sv-vid="r">Разница' + (raz ? ' · ' + raz : '') + '</button></div>';
h += '<div class="sv-tw"><table class="sv-t" data-vid="r"><caption class="sv-cap">Сравнение: ' + esc(nA) + ' и\u00a0' + esc(nB) + ' на\u00a0' + esc(new Date((o && o.sejchas) || Date.now()).toLocaleDateString('ru-RU')) + '</caption>' +
'<thead><tr><th scope="col"><span class="sv-vh">Строка</span></th>' +
'<th scope="col" class="sv-a"><a href="/?inn=' + esc(cA.inn) + '">' + esc(nA) + '</a><span>ИНН ' + esc(cA.inn) + '</span></th>' +
'<th scope="col" class="sv-b"><a href="/?inn=' + esc(cB.inn) + '">' + esc(nB) + '</a><span>ИНН ' + esc(cB.inn) + '</span></th></tr></thead><tbody>';
S.forEach(function (x) {
h += '<tr class="sv-r' + (x.raznye ? ' sv-r--raz' : '') + '" data-k="' + x.k + '"><th scope="row">' + esc(x.zag) + (x.raznye ? '<span class="sv-metka">расходятся</span>' : '') + '</th>' +
yachejka(x.a, 'sv-a', nA) + yachejka(x.b, 'sv-b', nB) + '</tr>';
});
if (!raz) h += '<tr class="sv-nol"><td colspan="3">По' + NB + 'этим строкам компании не' + NB + 'расходятся.</td></tr>';
h += '</tbody></table></div>';
var np = neproveno(rA, rB, S);
h += '<p class="sv-itog">' + esc(itog(rA, rB)) + '</p>' + (np ? '<p class="sv-nepr">' + esc(np) + '</p>' : '') +
'<p class="sv-pod">Считаем строки «внимание» и' + NB + '«серьёзно» в' + NB + 'отчёте каждой компании и' + NB + 'прогноз ЗСК выше «низкого». ' +
'Это подсчёт отметок по' + NB + 'открытым сведениям на' + NB + esc(dataSvedenij(rA, rB, o)) + ', а' + NB + 'не' + NB + 'оценка компаний. С' + NB + 'кем работать — решаете вы.</p>' +
'<p class="sv-dal"><a class="sv-btn" href="/?inn=' + esc(cA.inn) + '">Полный отчёт «' + esc(nA) + '»</a><a class="sv-btn" href="/?inn=' + esc(cB.inn) + '">Полный отчёт «' + esc(nB) + '»</a></p>';
return h;
}
var SROK_MS = 40000, DOLGO_MS = 12000, POVTOR_MS = 1500, STALO = { stalo: 1 };
function sozdatZapros(w, tolkoVruchnuyu) {
var nomer = 0, ac = [];
function novaya() { ac.forEach(function (c) { try { c.abort(); } catch (e) {} }); ac = []; return ++nomer; }
function svezhaya(moj) { return moj === nomer; }
function zapros(u, moj) {
var popytka = 0;
function snova() {
popytka++;
return new Promise(function (r) { w.setTimeout(r, POVTOR_MS); }).then(function () { if (moj !== nomer) throw STALO; return raz(); });
}
function raz() {
var c = w.AbortController ? new w.AbortController() : null, opt = { credentials: 'include' }, t;
if (c) { ac.push(c); opt.signal = c.signal; }
var srok = new Promise(function (resolve) {
t = w.setTimeout(function () {
resolve({ s: 0, ok: false, j: {}, n: popytka, tajmaut: true });
if (c) c.abort();
}, SROK_MS);
});
var otvet = new Promise(function (resolve) { resolve(w.fetch(u, opt)); }).then(function (res) {
return res.json().then(function (j) { return { s: res.status, ok: res.ok, j: j || {}, n: popytka }; },
function () { return { s: res.status, ok: false, j: {}, n: popytka, set: res.ok }; });
}).catch(function () { return { s: 0, ok: false, j: {}, n: popytka, set: true }; });
return Promise.race([otvet, srok]).then(function (y) {
w.clearTimeout(t);
if (moj !== nomer) throw STALO;
if (!tolkoVruchnuyu && popytka < 1 && (y.set || /^50[234]$/.test(String(y.s)))) return snova();
return y;
});
}
return raz();
}
return { novaya: novaya, svezhaya: svezhaya, zapros: zapros };
}
function vidOshibki(y) { return !y || y.ok ? '' : y.tajmaut ? 'tajmaut' : y.set ? 'set' : y.s >= 500 ? 'server' : ''; }
function prichina(y) {
var v = vidOshibki(y);
if (v === 'tajmaut') return 'реестры не ответили за' + NB + Math.round(SROK_MS / 1000) + NB + 'секунд' + NB + '— так бывает, когда источник перегружен';
if (v === 'set') return 'сервис не ответил, проверьте интернет';
if (v === 'server') return 'сервер не смог собрать отчёт';
var d = y && y.j && typeof y.j.detail === 'string' ? y.j.detail.replace(/[.\s]+$/, '') : '';
return d ? d.charAt(0).toLowerCase() + d.slice(1) : 'сервер не принял запрос';
}
function tekstOshibki(xA, xB) {
var plA = !xA.ok, plB = !xB.ok, pA = plA ? prichina(xA) : '', pB = plB ? prichina(xB) : '';
var t = plA && plB ? (pA === pB ? 'Не получилось проверить обе компании: ' + pA + '.' :
'Не получилось проверить обе компании: первую — ' + pA + ', вторую — ' + pB + '.') :
'Не получилось проверить ' + (plA ? 'первую' : 'вторую') + ' компанию: ' + (plA ? pA : pB) + '.';
return { tekst: t, povtor: !!(vidOshibki(xA) || vidOshibki(xB)) };
}
function mount(doc) {
var w = doc.defaultView, form = doc.getElementById('sv-forma');
if (!form) return;
var iA = doc.getElementById('sv-a'), iB = doc.getElementById('sv-b'), note = doc.getElementById('sv-note'), out = doc.getElementById('sv-out');
var CAPI = /(^|\.)deloskop\.ru$/.test(w.location.hostname) ? 'https://api.deloskop.ru' : '';
var def = note.textContent, knopka = doc.getElementById('sv-submit');
function cel(c, p) { if (w.dlkGoal) try { w.dlkGoal(c, p); } catch (e) {} }
function vid(v) {
var t = out.querySelector('.sv-t'); if (!t) return;
t.setAttribute('data-vid', v);
[].forEach.call(out.querySelectorAll('[data-sv-vid]'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-sv-vid') === v)); });
}
var Z = sozdatZapros(w, true), dolgoT = 0, zanyato = false;
function ozhidanie(da) {
zanyato = da;
if (knopka) knopka.disabled = da;
if (da) {
out.setAttribute('aria-busy', 'true'); out.classList.add('sv-zhdu');
} else {
w.clearTimeout(dolgoT);
out.removeAttribute('aria-busy'); out.classList.remove('sv-zhdu');
}
}
function oshibkaPolya(pole, tekst) {
note.className = 'sv-note err'; note.textContent = tekst;
pole.setAttribute('aria-invalid', 'true');
pole.focus();
}
function povtor() {
var bt = doc.createElement('button'); bt.type = 'button'; bt.className = 'sv-povtor'; bt.textContent = 'Сравнить ещё раз · 2' + NB + 'проверки';
bt.addEventListener('click', sravnit);
note.appendChild(doc.createTextNode(' ')); note.appendChild(bt);
}
function ubratChuzhuyu(a, b) {
var sh = [].map.call(out.querySelectorAll('.sv-t thead a'), function (x) { return (x.getAttribute('href') || '').replace(/\D/g, ''); });
if (sh.length && (sh[0] !== a || sh[1] !== b)) out.innerHTML = '';
}
function sravnit() {
if (zanyato) return;
var a = cifry(iA.value), b = cifry(iB.value), o = oshibkaVvoda(a, b);
if (o) { oshibkaPolya(o.vtoroj ? iB : iA, o.tekst); return; }
if (!CAPI) { note.className = 'sv-note'; note.textContent = 'Сравнение работает на deloskop.ru.'; return; }
if (w.dlkLimit && w.dlkLimit.ubrat) try { w.dlkLimit.ubrat(note); } catch (e) {}
note.className = 'sv-note'; note.textContent = 'Проверяем обе компании по реестрам…';
ozhidanie(true);
cel('sravnit_start');
var moj = Z.novaya();
dolgoT = w.setTimeout(function () { if (Z.svezhaya(moj) && out.classList.contains('sv-zhdu')) { note.className = 'sv-note'; note.textContent = 'Реестры отвечают дольше обычного…'; } }, DOLGO_MS);
Promise.all([Z.zapros(CAPI + '/api/check?q=' + encodeURIComponent(a), moj), Z.zapros(CAPI + '/api/check?q=' + encodeURIComponent(b), moj)]).then(function (x) {
if (!Z.svezhaya(moj)) return;
w.clearTimeout(dolgoT);
if (x[0].s === 429 || x[1].s === 429) {
ozhidanie(false);
note.className = 'sv-note'; note.textContent = '';
if (w.dlkLimit) w.dlkLimit.pokazat(note, { stranica: 'sravnit', inn: x[0].s === 429 ? a : b });
else note.textContent = 'На сегодня бесплатные проверки закончились. Завтра — снова 10.';
return;
}
if (!x[0].ok || !x[1].ok) {
ozhidanie(false);
x.forEach(function (y) { var v = vidOshibki(y); if (v) cel('check_oshibka', { stranica: 'sravnit', vid: v, kod: String(y.s || 0), n: String(y.n || 0) }); });
ubratChuzhuyu(a, b);
var t = tekstOshibki(x[0], x[1]);
note.className = 'sv-note err'; note.textContent = t.tekst;
if (t.povtor) povtor();
return;
}
var rA = x[0].j, rB = x[1].j, I = w.DlkImya;
if (I && I.ispravitOtvet) { I.ispravitOtvet(rA); I.ispravitOtvet(rB); }
if (w.dlkLimit && w.dlkLimit.proveren) { w.dlkLimit.proveren(a); w.dlkLimit.proveren(b); }
var IO = w.IndeksOtvet, gotovo = IO && IO.gotovo ? IO.gotovo : function (f) { f(); };
return new Promise(function (resolve) { gotovo(resolve); }).then(function () {
if (!Z.svezhaya(moj)) return;
out.innerHTML = html(rA, rB, {});
vid(out.querySelector('.sv-r--raz') ? 'r' : 'a');
[].forEach.call(out.querySelectorAll('[data-sv-vid]'), function (bt) { bt.addEventListener('click', function () { vid(bt.getAttribute('data-sv-vid')); }); });
note.className = 'sv-note ok'; note.textContent = 'Готово. Сравнение — ниже.';
ozhidanie(false);
if (w.history && w.history.replaceState) try { w.history.replaceState(null, '', '/sravnit/?a=' + a + '&b=' + b); } catch (e) {}
cel('sravnit_gotovo');
if (w.innerWidth < 980 && out.scrollIntoView) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
}).catch(function (e) {
if (e === STALO || !Z.svezhaya(moj)) return;
ozhidanie(false);
ubratChuzhuyu(a, b);
note.className = 'sv-note err'; note.textContent = 'Сервис не ответил. Проверьте интернет.';
povtor();
});
}
[iA, iB].forEach(function (i) {
i.addEventListener('input', function () {
if (zanyato) { Z.novaya(); ozhidanie(false); }
var params = new w.URLSearchParams(w.location.search);
if ((params.has('a') || params.has('b')) && w.history && w.history.replaceState) {
params.delete('a'); params.delete('b');
var left = params.toString();
try { w.history.replaceState(null, '', '/sravnit/' + (left ? '?' + left : '') + (w.location.hash || '')); } catch (e) {}
}
out.innerHTML = '';
iA.removeAttribute('aria-invalid'); iB.removeAttribute('aria-invalid');
if (w.dlkLimit && w.dlkLimit.ubrat) w.dlkLimit.ubrat(note);
note.className = 'sv-note'; note.textContent = def;
});
i.addEventListener('paste', function (e) {
var tekst = e.clipboardData && e.clipboardData.getData('text'), I = w.DlkInn;
if (!tekst || !I) return;
var inn = cifry(tekst).length <= 19 && (I.izTeksta(tekst) || I.vNazvanii(tekst));
e.preventDefault();
i.value = inn || '';
i.dispatchEvent(new w.Event('input', { bubbles: true }));
if (!inn) oshibkaPolya(i, 'Вставьте один ИНН компании в каждое поле.');
});
});
form.addEventListener('submit', function (e) { e.preventDefault(); sravnit(); });
var q = new w.URLSearchParams(w.location.search), a = cifry(q.get('a')), b = cifry(q.get('b'));
if (a) iA.value = a;
if (b) iB.value = b;
if (a && b) note.textContent = 'ИНН из ссылки уже в полях. Сверьте их перед запуском. ' + def;
else if (a) iB.focus();
else if (b) iA.focus();
}
if (root && root.document && root.addEventListener) {
if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', function () { mount(root.document); });
else mount(root.document);
}
return { sozdatZapros: sozdatZapros, tekstOshibki: tekstOshibki, vidOshibki: vidOshibki, SROK_MS: SROK_MS, proverit: proverit, stroki: stroki, itog: itog, otmetki: otmetki, neproveno: neproveno, html: html, mount: mount, IP_TEKST: IP_TEKST, DVE: DVE };
});
;
/* --- /js/vybor-postavshchikov.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else if (root.document) {
var start = function () { api.mount(root.document, root.DlkRekvKartochki); };
if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start);
else start();
}
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var NONE = 'Нет сведений';
var YEARS = 'Выручка указана за разные годы. Для прямого сравнения запросите отчётность за один и тот же год.';
function differentYears(items) {
var year;
return items.some(function (item) {
if (!item.year || !item.revenue) return false;
if (!year) year = item.year;
return year !== item.year;
});
}
function period(value, date, prefix) {
if (!date) return value ? 'Дата не указана' : '';
return prefix + date;
}
function summary(items) {
var parts = ['Список поставщиков · Делоскоп'];
if (differentYears(items)) parts.push(YEARS);
items.forEach(function (item) {
parts.push([
item.name + ' · ИНН ' + item.inn,
[item.status || NONE, item.region].filter(Boolean).join(' · '),
'Выручка (ГИР БО) — ' + (item.revenue || NONE) + ' ' + period(item.revenue, item.year, 'за '),
'Налоговая задолженность (ФНС) — ' + (item.debt || NONE) + ' ' + period(item.debt, item.debtDate, 'на '),
'Дата проверки карточки — ' + (item.checked || 'не указана'),
'https://deloskop.ru' + item.path
].join('\n'));
});
parts.push('Сведения приведены на даты источников. Перед оплатой сверьте изменения.');
return parts.join('\n\n');
}
function target(values, inn) {
var current = values.indexOf(inn);
return current === -1 ? values.indexOf('') : current;
}
function mount(doc, store) {
var section = doc.getElementById('sv-list');
if (!section || !store || !store.readList) return;
var w = doc.defaultView, items = [], buttons = [];
var fields = ['sv-a', 'sv-b'].map(function (id) { return doc.getElementById(id); });
var labels = ['sv-company-a', 'sv-company-b'].map(function (id) { return doc.getElementById(id); });
var rowBox = doc.getElementById('sv-items'), message = doc.getElementById('sv-list-msg');
var directory = doc.getElementById('sv-directory'), copy = doc.getElementById('sv-copy');
var years = doc.getElementById('sv-years');
function node(tag, cls, text) {
var element = doc.createElement(tag);
if (cls) element.className = cls;
if (text) element.textContent = text;
return element;
}
function values() {
return fields.map(function (f) { return f.value.replace(/\D/g, ''); });
}
function setField(index, value) {
fields[index].value = value;
fields[index].dispatchEvent(new w.Event('input', { bubbles: true }));
}
function sync() {
var pair = values();
message.textContent = '';
labels.forEach(function (label, i) {
var item = items.find(function (x) { return x.inn === pair[i]; });
label.textContent = item ? item.name : '';
});
buttons.forEach(function (button, i) {
var slot = pair.indexOf(items[i].inn), on = slot !== -1;
button.textContent = on ? 'В паре · ' + (slot + 1) : 'В пару';
button.setAttribute('aria-pressed', String(on));
button.setAttribute('aria-label', (on ? 'Убрать из пары ' : 'В пару ') + items[i].name);
button.closest('tr').classList.toggle('sv-picked', on);
});
}
function pick(item) {
var pair = values(), slot = target(pair, item.inn);
if (slot < 0) {
message.textContent = 'Оба поля заполнены. Уберите компанию из пары или очистите один ИНН.';
return;
}
var remove = pair[slot] === item.inn;
setField(slot, remove ? '' : item.inn);
message.textContent = remove ? 'Компания убрана из пары.' :
(values().every(Boolean) ? 'Пара выбрана. Проверьте ИНН и нажмите «Сравнить».' : 'Выберите вторую компанию или введите её ИНН.');
}
function removeItem(item, index) {
var rest = items.filter(function (x) { return x.inn !== item.inn; });
if (!store.saveList(w, rest)) {
message.textContent = 'Не удалось сохранить изменение в этой вкладке.';
return;
}
values().forEach(function (v, i) { if (v === item.inn) setField(i, ''); });
draw();
if (items.length) {
rowBox.querySelectorAll('.sv-delete')[Math.min(index, items.length - 1)].focus();
message.textContent = 'Из списка удалено «' + item.name + '».';
} else {
directory.querySelector('a').focus();
}
}
function cell(row, label, value, sub) {
var td = node('td');
td.setAttribute('data-label', label);
td.appendChild(node('span', value ? '' : 'sv-none', value || NONE));
if (sub) td.appendChild(node('small', '', sub));
row.appendChild(td);
}
function draw() {
items = store.readList(w);
buttons = [];
section.hidden = !items.length;
directory.hidden = !!items.length;
rowBox.textContent = '';
if (!items.length) { sync(); return; }
doc.getElementById('sv-count').textContent = items.length + ' из 5';
years.hidden = !differentYears(items);
years.textContent = years.hidden ? '' : YEARS;
var table = node('table', 'sv-matrix');
table.setAttribute('aria-labelledby', 'sv-list-title');
var head = table.createTHead().insertRow();
['Организация', 'Статус', 'Выручка', 'Долг по налогам', 'Выбор пары'].forEach(function (title) {
var th = node('th', '', title); th.scope = 'col'; head.appendChild(th);
});
var body = table.createTBody();
items.forEach(function (x, i) {
var row = body.insertRow(), name = node('th'), link = node('a', '', x.name);
name.scope = 'row';
link.setAttribute('href', x.path);
name.appendChild(link);
name.appendChild(node('small', '', ['ИНН ' + x.inn, x.region].filter(Boolean).join(' · ')));
row.appendChild(name);
cell(row, 'Статус', x.status, x.checked ? 'Проверено ' + x.checked : 'Дата проверки не указана');
cell(row, 'Выручка', x.revenue, period(x.revenue, x.year, 'ГИР БО · '));
cell(row, 'Долг по налогам', x.debt, period(x.debt, x.debtDate, 'ФНС · '));
var actions = node('td'), tray = node('div', 'sv-row-tools');
var button = node('button', 'sv-pick'), remove = node('button', 'sv-delete', '×');
button.type = remove.type = 'button';
remove.title = 'Убрать из списка';
remove.setAttribute('aria-label', 'Убрать из списка ' + x.name);
button.addEventListener('click', function () { pick(x); });
remove.addEventListener('click', function () { removeItem(x, i); });
buttons.push(button);
tray.appendChild(button); tray.appendChild(remove);
actions.appendChild(tray); row.appendChild(actions);
});
rowBox.appendChild(table);
sync();
}
fields.forEach(function (f) { f.addEventListener('input', sync); });
copy.addEventListener('click', function () {
var text = summary(items);
function manual() {
var area = node('textarea', 'sv-manual');
area.setAttribute('aria-label', 'Список для копирования');
area.readOnly = true; area.value = text;
message.textContent = 'Выделенный текст можно скопировать вручную.';
message.appendChild(area); area.focus(); area.select();
}
try {
w.navigator.clipboard.writeText(text).then(function () {
message.textContent = 'Список со ссылками на карточки скопирован.';
}, manual);
} catch (e) { manual(); }
});
w.addEventListener('pageshow', function (e) { if (e.persisted) draw(); });
draw();
}
return { mount: mount, summary: summary, differentYears: differentYears, target: target };
});
;
