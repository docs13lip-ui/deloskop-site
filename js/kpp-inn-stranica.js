// [команда] kpp-inn-v1 — расшифровка ИНН или КПП на /nalogi/chto-oznachayut-cifry-inn-i-kpp/.
// Всё в браузере: номер на сервер не уходит; регионы — из /data/kpp-inn.json.
(function () {
  var f = document.querySelector("[data-ras]"), rez = document.querySelector("[data-ras-rez]");
  if (!f || !rez || !window.DlkKppInn) return;
  var regiony = null, ozhid = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function zagruzit(cb) {
    if (regiony) return cb();
    try {
      fetch("/data/kpp-inn.json").then(function (r) { return r.json(); })
        .then(function (d) { regiony = d.regiony || {}; cb(); }, function () { regiony = {}; cb(); });
    } catch (e) { regiony = {}; cb(); }
  }
  function reg(nn, r) { return r ? esc(r) + " (код " + nn + ")" : "код " + nn + " — в справочнике нет"; }
  function stroka(t, d) { return "<dt>" + t + "</dt><dd>" + d + "</dd>"; }
  function pokazat(v) {
    var s = DlkKppInn.chistyj(v), h = "";
    if (!s) { rez.innerHTML = ""; return; }
    if (/^\d{10}$|^\d{12}$/.test(s)) {
      var i = DlkKppInn.inn(s, regiony);
      if (!i.ok) { rez.innerHTML = '<p class="ras__osh">' + esc(i.oshibka) + "</p>"; return; }
      var hv = i.tip === "organizaciya" ? s.slice(4, 9) : s.slice(4, 10), c = i.tip === "organizaciya" ? s.slice(9) : s.slice(10);
      h = '<div class="ras__kod" aria-hidden="true"><span>' + s.slice(0, 2) + "</span><span>" + s.slice(2, 4) + "</span><span>" + hv + "</span><span>" + c + "</span></div><dl>" +
        stroka("Чей", i.tip === "organizaciya" ? "организации (10 цифр)" : "человека или предпринимателя (12 цифр)") +
        stroka("Цифры 1–2", "регион: " + reg(i.nn, i.region)) +
        stroka("Цифры 3–4", "в ИНН, присвоенных до 2026 года, вместе с 1–2 — код инспекции " + esc(s.slice(0, 4)) + "; с 2026 года — индекс ФНС") +
        stroka("Контрольное число", "сходится") + "</dl>";
    } else if (s.length === 9) {
      var k = DlkKppInn.kpp(s, regiony);
      if (k.oshibka && !k.pp) { rez.innerHTML = '<p class="ras__osh">' + esc(k.oshibka) + "</p>"; return; }
      h = '<div class="ras__kod" aria-hidden="true"><span>' + k.nnnn + "</span><span>" + k.pp + "</span><span>" + k.xxx + "</span></div><dl>" +
        stroka("Цифры 1–4", "код инспекции " + esc(k.nnnn) + "; регион: " + reg(k.nnnn.slice(0, 2), k.region)) +
        stroka("Знаки 5–6", "«" + esc(k.pp) + "» — " + esc(k.prichina)) +
        stroka("Знаки 7–9", "порядковый номер постановки на учёт в этой инспекции — " + esc(k.xxx)) + "</dl>";
    } else {
      h = '<p class="ras__osh">Введите ИНН (10 или 12 цифр) или КПП (9 знаков).</p>';
    }
    rez.innerHTML = h;
  }
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    ozhid = document.getElementById("ras-v").value;
    zagruzit(function () { pokazat(ozhid); });
    if (window.dlkGoal) window.dlkGoal("kpp_inn_rasshifrovka");
  });
})();

// Сравнение не запрашивает справочник регионов. В форме нет имён полей,
// поэтому даже при обычной отправке браузер не добавит номера к URL.
(function () {
  "use strict";
  function id(key) { return document.getElementById("ras-" + key); }
  var modes = id("modes"), single = id("single"), pair = id("compare");
  if (!modes || !single || !pair || !window.DlkKppInn) return;
  var a = id("a"), b = id("b"), result = id("result");
  var groups = [
    { field: "nnnn", title: "Инспекция", tip: "Уточните, какая инспекция указана в актуальных реквизитах." },
    { field: "pp", title: "Причина учёта", tip: "Спросите, какое подразделение выставило счёт и почему в документах разные коды причины учёта." },
    { field: "xxx", title: "Порядковый номер", tip: "Попросите подтвердить полный КПП для этого договора и дату обновления реквизитов." }
  ];

  function mode(compare) {
    single.hidden = compare;
    pair.hidden = !compare;
    id("one").setAttribute("aria-pressed", String(!compare));
    id("two").setAttribute("aria-pressed", String(compare));
  }
  function message(input, text) {
    id("error-" + input.id.slice(-1)).textContent = text;
    input.setAttribute("aria-invalid", String(!!text));
  }
  function parse(input) {
    var raw = input.value, k = window.DlkKppInn.kpp(raw), error = "";
    if (!raw.trim()) error = "Введите КПП.";
    // До приведения к верхнему регистру отсекаем знаки вроде ß, превращающиеся в SS.
    else if (/[^0-9A-Za-z\s-]/.test(raw)) error = "Проверьте символы. Из букв допустимы только латинские A–Z.";
    else if (!k.ok) error = k.pp === "00" ? "Сверьте код причины «00» в исходном документе." :
      "Нужны 4 цифры, 2 цифры или латинские буквы и ещё 3 цифры.";
    message(input, error);
    return error ? null : k;
  }
  function add(parent, tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  function compare(left, right, example) {
    result.textContent = "";
    var parts = document.createDocumentFragment();
    var changed = groups.filter(function (g) { return left[g.field] !== right[g.field]; });
    var title = ["Все три группы совпадают", "Отличается одна группа из трёх",
      "Отличаются две группы из трёх", "Отличаются все три группы"][changed.length];
    add(parts, "strong", "ras__caption", (example ? "Пример. " : "") + title);
    add(parts, "div", "ras__pod", "Слева — счёт, справа — договор. Группы знаков идут в порядке 4 + 2 + 3.");
    var grid = add(parts, "div", "ras__groups");
    groups.forEach(function (g) {
      var x = left[g.field], y = right[g.field], diff = x !== y;
      var group = add(grid, "div", "ras__group" + (diff ? " ras__group--diff" : ""));
      add(group, "b", "", g.title);
      add(group, "span", "", diff ? "Различается" : "Совпадает");
      add(group, "code", "", x + " / " + y);
    });
    if (changed.length) {
      add(parts, "b", "", "Что уточнить у поставщика");
      var list = add(parts, "ul", "ras__summary");
      changed.forEach(function (g) { add(list, "li", "", g.tip); });
    } else {
      add(parts, "div", "ras__summary", "Сверьте отдельно наименование, ИНН и банковские реквизиты в обоих документах.");
    }
    add(parts, "div", "ras__pod", "Сравниваем только два введённых КПП. ИНН и получателя не проверяем. По КПП нельзя решить, оплачивать ли счёт.");
    result.appendChild(parts);
  }

  id("one").addEventListener("click", function () { mode(false); });
  id("two").addEventListener("click", function () { mode(true); });
  pair.addEventListener("input", function (e) {
    if (e.target === a || e.target === b) {
      result.textContent = "";
      message(e.target, "");
    }
  });
  function clearResult() {
    result.textContent = "";
    message(a, "");
    message(b, "");
  }
  pair.addEventListener("reset", function () { clearResult(); a.focus(); });
  id("example").addEventListener("click", function () {
    clearResult();
    // Отдельный пример не меняет поля и не регистрирует цель.
    compare(window.DlkKppInn.kpp("770702002"), window.DlkKppInn.kpp("770701001"), true);
  });
  // В браузере программный click() тоже вызывает доверенное событие submit.
  // Именно исходный клик (в том числе по Enter) отличает действие человека.
  var manual = false;
  id("submit").addEventListener("click", function (e) { manual = e.isTrusted; });
  pair.addEventListener("submit", function (e) {
    e.preventDefault();
    var count = manual && e.isTrusted;
    manual = false;
    if (pair.hidden) return;
    result.textContent = "";
    var left = parse(a), right = parse(b);
    if (!left || !right) {
      (left ? b : a).focus();
      return;
    }
    compare(left, right, false);
    // Согласие проверяет существующая обёртка Метрики. Номера и результат не передаются.
    if (count && typeof window.dlkGoal === "function") window.dlkGoal("kpp_sravnenie");
  });
  modes.hidden = false;
})();
