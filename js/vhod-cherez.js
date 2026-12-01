/* Делоскоп — вход через Яндекс ID, Сбер ID и VK ID.
   Кнопки появляются, только когда сервер сам говорит, что ключи провайдера вставлены:
   GET /api/auth/vhody → {"yandex": true, "vk": false}. Нет ответа, 404, false — кнопок нет,
   экран входа такой же, как сейчас (вход по коду на почту). Иначе кнопка вела бы в ошибку .
   Никаких скриптов и cookies площадок: кнопка — обычная ссылка на наш API, он сам уводит к провайдеру
   и возвращает на сайт с ?vhod=ok|oshibka&cherez=yandex|vk[&novyj=1][&prichina=…].
   Цели Метрики (только с согласия — dlkGoal сам проверяет): vhod_cherez {vid: yandex|vk} по нажатию,
   registration {vid} при новом аккаунте (ключ vid — из белого списка KLYUCHI в js/metrika.js). */
(function (w) {
  "use strict";
  var links = typeof module === "object" && module.exports ? require("./auth-links.js") : w.DlkAuthLinks;
  var PROVAJDERY = [
    { id: "yandex", imya: "Яндекс ID", put: "/api/auth/yandex" },
    { id: "sber", imya: "Сбер ID", put: "/api/auth/sber" },
    { id: "vk", imya: "VK ID", put: "/api/auth/vk" }
  ];
  var PRICHINY = {
    otmena: "Вход через {p} отменён. Можно войти по коду на почту.",
    pochta: "Введите свою почту и подтвердите её кодом, чтобы войти в кабинет.",
    ustarela: "Ссылка входа устарела. Нажмите «{p}» ещё раз.",
    zanyato: "Этот профиль {p} уже привязан к другому кабинету Делоскопа. Войдите по коду на почту того кабинета.",
    link_required: "Подтвердите почту один раз, чтобы подключить этот способ входа.",
    oshibka: "Не получилось войти через {p}. Попробуйте ещё раз или войдите по коду на почту."
  };

  // короткие слова не висят в конце строки — те же правила, что у типографа статей (tests/tipograf_statej.py)
  function nb(t) {
    return String(t).replace(/(^|[\s\u00a0(«])(в|и|а|к|с|у|о|я|по|на|не|до|от|за|из|ни|но|без|для|при|мы|вы|его|её|ID|VK) /g, "$1$2\u00a0")
      .replace(/(^|[\s\u00a0(«])(в|и|а|к|с|у|о|я|по|на|не|до|от|за|из|ни|но|без|для|при|мы|вы|его|её|ID|VK) /g, "$1$2\u00a0")
      .replace(/ —/g, "\u00a0—");
  }

  function imya(id) {
    for (var i = 0; i < PROVAJDERY.length; i++) if (PROVAJDERY[i].id === id) return PROVAJDERY[i].imya;
    return null;
  }

  // только свой адрес: «/путь», без «//» и схем — иначе вход превращается в открытый редирект
  function svoj(next) {
    return links ? links.safe(next) : "/cabinet.html";
  }

  function ssylka(api, p, next) {
    return api + p.put + "?next=" + encodeURIComponent(svoj(next));
  }

  // итог возврата с сервера: {ok, cherez, novyj, tekst} или null; адресную строку чистим от меток
  function itog(loc, hist) {
    loc = loc || w.location;
    var q = loc.search || "";
    var m = /[?&]vhod=(ok|oshibka)(?:&|$)/.exec(q);
    if (!m) return null;
    var c = (/[?&]cherez=([a-z]+)/.exec(q) || [])[1];
    var p = imya(c);
    if (!p) return null;
    var pr = (/[?&]prichina=([a-z_]+)(?:&|$)/.exec(q) || [])[1];
    var ok = m[1] === "ok";
    var r = {
      ok: ok,
      cherez: c,
      prichina: pr || null,
      novyj: ok && /[?&]novyj=1(?:&|$)/.test(q),
      tekst: ok ? "" : nb((Object.prototype.hasOwnProperty.call(PRICHINY, pr) ? PRICHINY[pr] : PRICHINY.oshibka).replace(/\{p\}/g, p))
    };
    hist = hist || w.history;
    try {
      var ost = q.replace(/^\?/, "").split("&").filter(function (s) {
        return s && !/^(vhod|cherez|novyj|prichina)=/.test(s);
      }).join("&");
      hist.replaceState(null, "", loc.pathname + (ost ? "?" + ost : "") + (loc.hash || ""));
    } catch (e) {}
    return r;
  }

  function knopki(doc, api, vkl, next) {
    var spisok = PROVAJDERY.filter(function (p) { return vkl && vkl[p.id] === true; });
    if (!spisok.length) return null;
    var box = doc.createElement("div");
    box.className = "cherez";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Другие способы входа");
    var ili = doc.createElement("p");
    ili.className = "cherez__ili";
    ili.textContent = "или";
    box.appendChild(ili);
    var ryad = doc.createElement("div");
    ryad.className = "cherez__ryad";
    spisok.forEach(function (p) {
      var a = doc.createElement("a");
      a.className = "btn cherez__btn";
      a.href = ssylka(api, p, next);
      a.setAttribute("data-cherez", p.id);
      a.textContent = "Войти с " + p.imya;
      ryad.appendChild(a);
    });
    box.appendChild(ryad);
    var pr = doc.createElement("p");
    pr.className = "cherez__pro";
    // Имя не обещаем: вход использует идентификатор профиля и разрешённую почту.
    pr.textContent = nb("Пароль от " + spisok.map(function (p) { return p.imya; }).join(" и ") +
      " мы не видим. " + (spisok.length > 1 ? "Площадка" : spisok[0].imya) +
      " передаст нам идентификатор профиля и почту с вашего разрешения. Подключение профиля к существующему кабинету подтверждается кодом на почту.");
    box.appendChild(pr);
    box.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("[data-cherez]") : null;
      if (a && typeof w.dlkGoal === "function") w.dlkGoal("vhod_cherez", { vid: a.getAttribute("data-cherez") });
    });
    return box;
  }

  function pending(j, now) {
    if (!j || !imya(j.provider)) return null;
    var email = typeof j.email === "string" && j.email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(j.email) ? j.email : "";
    if (j.expires_at && (!isFinite(Date.parse(j.expires_at)) || Date.parse(j.expires_at) <= (now || Date.now()))) return null;
    var revision = typeof j.consent_revision === "string" && /^[\x21-\x7e]{1,128}$/.test(j.consent_revision) ? j.consent_revision : null;
    return { provider: j.provider, email: email, consent_revision: revision };
  }
  function linkResult(result, profile, requested) {
    if (!result && !profile && !requested) return null;
    var status = result && result.status || (requested ? "unknown" : "not_requested");
    var p = imya(result && result.provider) || imya(profile && profile.provider) || "сервиса";
    var text = {
      linked: "Профиль {p} подключён к этому кабинету.",
      already_linked: "Профиль {p} уже подключён к этому кабинету.",
      expired: "Вы вошли в кабинет. Профиль {p} не подключён: время подтверждения истекло. Начните вход через сервис заново.",
      email_mismatch: "Вы вошли в кабинет. Профиль {p} не подключён: подтверждена другая почта.",
      conflict: "Вы вошли в кабинет. Профиль {p} не подключён: он уже связан с другим кабинетом.",
      not_requested: "Вы вошли в кабинет. Профиль {p} не подключён: согласие на подключение не выбрано.",
      consent_changed: "Профиль для подключения изменился в другой вкладке. Вход выполнен, подключение не сделано. Начните подключение заново.",
      unavailable: "Вы вошли в кабинет. Подключение профиля {p} временно недоступно. Начните вход через сервис заново.",
      unknown: "Вы вошли в кабинет. Подключение профиля {p} не подтверждено."
    };
    return { ok: status === "linked" || status === "already_linked", status: status,
      text: nb((Object.prototype.hasOwnProperty.call(text, status) ? text[status] : text.unknown).replace(/\{p\}/g, p)) };
  }

  // mount(контейнер, {api, next, fetch}) → Promise<число показанных кнопок>
  function mount(el, o) {
    o = o || {};
    var f = o.fetch || w.fetch;
    if (!el || !o.api || typeof f !== "function") return Promise.resolve(0);
    return f(o.api + "/api/auth/vhody", { credentials: "omit" })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) {
        var b = knopki(el.ownerDocument || document, o.api, j, o.next || "/cabinet.html");
        if (!b) { el.hidden = true; return 0; }
        el.textContent = "";
        el.appendChild(b);
        el.hidden = false;
        return b.querySelectorAll("[data-cherez]").length;
      });
  }

  var api = { nb: nb, mount: mount, itog: itog, svoj: svoj, ssylka: ssylka, pending: pending,
    linkResult: linkResult, PROVAJDERY: PROVAJDERY, PRICHINY: PRICHINY };
  if (typeof module === "object" && module.exports) module.exports = api;
  w.DlkVhodCherez = api;
})(typeof window !== "undefined" ? window : globalThis);
