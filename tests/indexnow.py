#!/usr/bin/env python3
"""IndexNow уведомляет об изменениях страниц. Приём уведомления не гарантирует индексацию.

Запуск (из корня репозитория, ПОСЛЕ деплоя в Timeweb — иначе Яндекс придёт за старой версией):
    python3 tests/indexnow.py                     # страницы, изменённые последним слиянием в main
    python3 tests/indexnow.py --ot 0a372d5        # всё, что изменилось с коммита 0a372d5
    python3 tests/indexnow.py --vse               # все страницы из sitemap.xml (после крупной выкладки)
    python3 tests/indexnow.py --proverka          # только показать список, ничего не отправлять

То же одной кнопкой: GitHub → Actions → «IndexNow — сообщить Яндексу» → Run workflow.

Отправляем только открытые страницы из двух карт сайта, включая добавленные в карты без правок HTML. Закрытые от индекса (кабинет, счета, 404) и служебные файлы — никогда.
Ключ — публичный по устройству протокола (лежит файлом в корне сайта), это не пароль.
Только стандартная библиотека Python — ничего ставить не нужно.
"""
import json
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

import audit_indeksacii as seo

LIMIT = 10_000

ROOT = pathlib.Path(__file__).resolve().parent.parent
HOST = "deloskop.ru"
SAJT = "https://" + HOST
KONECHNAYA_TOCHKA = "https://yandex.com/indexnow"
KLYUCH_FAJL = re.compile(r"^[0-9a-f]{32}\.txt$")


def klyuch(koren=ROOT):
    fajly = sorted(p.name for p in koren.iterdir() if KLYUCH_FAJL.match(p.name))
    if len(fajly) != 1:
        raise SystemExit(f"В корне сайта должен быть ровно один ключ IndexNow (32 hex + .txt), найдено: {fajly}")
    imya = fajly[0]
    znachenie = (koren / imya).read_text(encoding="utf-8").strip()
    if znachenie != imya[:-4]:
        raise SystemExit(f"Содержимое {imya} должно совпадать с именем файла без .txt")
    return znachenie


def adresa_sitemap(koren=ROOT):
    """Адреса из sitemap.xml и (karta-v1) sitemap-companies.xml — карточки компаний, если они собраны."""
    out = seo.read_map(koren / "sitemap.xml")
    sk = koren / "sitemap-companies.xml"
    if sk.exists():
        out += seo.read_map(sk)
    return out


def fajl_v_adres(put):
    """Путь файла в репозитории → адрес страницы на сайте (или None, если это не страница)."""
    put = put.replace("\\", "/").strip().strip('"')
    if not put.endswith(".html"):
        return None
    if put == "index.html":
        return SAJT + "/"
    if put.endswith("/index.html"):
        return SAJT + "/" + put[: -len("index.html")]
    return SAJT + "/" + put


def vybrat(izmenennye, v_sitemap, novye_kartochki=None, osvezhennye=None):
    """Оставляет только изменённые страницы, которые есть в sitemap (т. е. открыты для индекса), без повторов.
    kartochki-volna-v1 (ТЗ [Продукт · Данные] 03.10 разд. 3.3): карточки /company/<ИНН>-…/ — только новой партии
    (адреса, которых не было в sitemap-companies.xml до этого слияния): добор волны переписывает «Похожие компании»
    у сотен старых карточек, и без этого правила каждая партия слала бы Яндексу их все. Хаб /company/ — как обычно."""
    dopustimye = set(v_sitemap)
    hab = SAJT + "/company/"
    out = []
    for f in izmenennye:
        a = fajl_v_adres(f)
        if not a or a not in dopustimye or a in out:
            continue
        # kartochki-haby-v1: хабы отраслей и регионов (/company/otrasl/…, /company/region/…) — как хаб /company/
        # indexnow-osvezhit-v1: освежённая карточка (дата сбора фактов сменилась) — тоже, иначе Яндекс не знает о новых сведениях
        if (novye_kartochki is not None and a.startswith(hab) and a != hab and a not in novye_kartochki
                and a not in (osvezhennye or ())
                and not a.startswith((hab + "otrasl/", hab + "region/"))):
            continue
        out.append(a)
    return out


def locs_kart(xml):
    return set(re.findall(r"<loc>([^<]+)</loc>", xml or ""))


def _baza(ot, koren):
    """Фиксируем коммит. Битая или обрезанная история не означает пустую карту."""
    return subprocess.run(["git", "rev-parse", "--verify", "--end-of-options",
                           (ot or "HEAD^1") + "^{commit}"], cwd=koren, capture_output=True,
                          text=True, check=True).stdout.strip()


def _prezhnie_adresa(baza, koren):
    """Отличаем первое появление файла в известном дереве от ошибки git show."""
    names = subprocess.run(["git", "ls-tree", "--name-only", baza, "--", *seo.MAPS],
                           cwd=koren, capture_output=True, text=True, check=True).stdout.splitlines()
    old = set()
    for name in names:
        text = subprocess.run(["git", "show", baza + ":" + name], cwd=koren, capture_output=True,
                              text=True, encoding="utf-8-sig", check=True).stdout
        if re.search(r"<!DOCTYPE|<!ENTITY", text, re.I):
            raise ValueError("DTD")
        tree = ET.fromstring(text)
        if tree.tag != seo.NS + "urlset" or not len(tree):
            raise ValueError("urlset")
        for entry in tree:
            loc = (entry.findtext(seo.NS + "loc") or "").strip()
            if entry.tag != seo.NS + "url" or len(entry.findall(seo.NS + "loc")) != 1 or not loc:
                raise ValueError("loc")
            old.add(loc)
    return old


def novye_kartochki(ot=None, koren=ROOT):
    """Новые адреса корпоративной карты, кроме переносов из основной карты."""
    sk = koren / "sitemap-companies.xml"
    if not sk.exists():
        return set()
    return set(seo.read_map(sk)) - _prezhnie_adresa(_baza(ot, koren), koren)


# indexnow-osvezhit-v1 ([Ночные-2] 31.10): Выкладка 31.10 (PR #225) — «IndexNow 2 стр., карточки workflow не шлёт»:
# освежение (kartochki-osvezhit-*) меняет сведения на уже стоящих в sitemap адресах, а правило волны слало только новые.
# Признак освежения — дата в строке «Здесь — выводы по фактам, собранным ДД.ММ.ГГГГ.» (kartochki-ramka-daty-v1) другая,
# чем на коммите `ot`. Правка шаблона (perepechatat) дату не трогает — сотни карточек сами по себе не уйдут.
# chto-za-kompaniya-v1 (18.11): итог первого экрана — «… — по K проверенным источникам на ДД.ММ.ГГГГ» (слова [Право] 18.11)
_SOBRANO = re.compile(r"(?:по\s+фактам,\s+собранным|по\s+\d+\s+проверенным\s+источникам(?:\s+на|,\s+проверено))\s+(\d{2}\.\d{2}\.\d{4})")


def data_sbora(tekst):
    """Дата «…по фактам, собранным ДД.ММ.ГГГГ» (или «…по K проверенным источникам на ДД.ММ.ГГГГ») карточки или None."""
    import html as _h
    m = _SOBRANO.search(_h.unescape(tekst or "").replace("\u00a0", " "))
    return m.group(1) if m else None


def osvezhennye_kartochki(izmenennye, ot=None, koren=ROOT):
    """Адреса изменённых карточек /company/<ИНН>-…/, у которых дата сбора фактов сменилась с коммита `ot` (HEAD^1)."""
    out = set()
    for f in izmenennye:
        f = f.replace("\\", "/").strip().strip('"')
        if not re.match(r"^company/\d{10}-[^/]+/index\.html$", f):
            continue
        put = koren / f
        if not put.exists():
            continue
        r = subprocess.run(["git", "show", "%s:%s" % (ot or "HEAD^1", f)], cwd=koren, capture_output=True, text=True)
        bylo = data_sbora(r.stdout) if r.returncode == 0 else None
        seichas = data_sbora(put.read_text(encoding="utf-8"))
        if seichas and bylo and seichas != bylo:
            out.add(fajl_v_adres(f))
    return out


def izmenennye_fajly(ot=None, koren=ROOT):
    if ot:
        diapazon = [ot, "HEAD"]
    else:
        # слияние PR — сравниваем с первым родителем (всё, что пришло с PR); обычный коммит — с предыдущим
        diapazon = ["HEAD^1", "HEAD"]
    r = subprocess.run(["git", "-c", "core.quotepath=false", "diff", "--name-only", "--diff-filter=AM", *diapazon],
                       cwd=koren, capture_output=True, text=True, check=True)
    return [s for s in r.stdout.splitlines() if s.strip()]


def klyuch_na_zhivom(k):
    try:
        with urllib.request.urlopen(f"{SAJT}/{k}.txt", timeout=20) as r:
            return r.read().decode("utf-8", "replace").strip() == k
    except (urllib.error.URLError, TimeoutError):
        return False


TOCHKI = (KONECHNAYA_TOCHKA, "https://api.indexnow.org/indexnow")
# indexnow-nadezhno-v1 (11.10): 11.10 c 13:12 МСК Яндекс рвал соединение (RemoteDisconnected) — запуски #78–#80
# падали с Traceback, а из-за `| tee` в workflow горели зелёными: 51 карточка и 77 страниц не ушли.
# Теперь: 3 попытки на точку с паузой, запасная точка api.indexnow.org (протокол IndexNow делится адресами
# со всеми участниками, Яндекс среди них), при неудаче — заметная ошибка ::error:: в сводке GitHub.
PAUZY = (0, 20, 60)


def otpravit_odin(tochka, telo):
    zapros = urllib.request.Request(tochka, data=telo, method="POST",
                                    headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(zapros, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def otpravit(adresa, k, odin=None, spat=None):
    """Возвращает (код, текст, точка). Сетевые сбои не роняют скрипт: пробуем ещё раз и через запасную точку.
    Код 0 — ни одна точка не ответила."""
    import http.client
    import time
    odin = odin or otpravit_odin
    spat = spat if spat is not None else time.sleep
    telo = json.dumps({"host": HOST, "key": k, "keyLocation": f"{SAJT}/{k}.txt", "urlList": adresa}).encode()
    posled = (0, "нет ответа", TOCHKI[0])
    for tochka in TOCHKI:
        for pauza in PAUZY:
            if pauza:
                spat(pauza)
            try:
                kod, tekst = odin(tochka, telo)
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError) as e:
                print(f"  {tochka}: сбой сети ({type(e).__name__}) — повторю")
                posled = (0, type(e).__name__, tochka)
                continue
            if kod in (200, 202):
                return kod, tekst, tochka
            posled = (kod, tekst, tochka)
            if kod in (400, 403, 422):
                return posled  # ошибка в запросе или ключе — повтор не поможет
            print(f"  {tochka}: ответ {kod} — повторю")
    return posled


OTVETY = {
    200: "принято",
    202: "принято, ключ проверяется",
    400: "ошибка в запросе",
    403: "ключ не найден на сайте или не совпадает — сначала выложите файл ключа",
    422: "адреса не с этого сайта или ключ не совпадает",
    429: "слишком часто — повторите через час",
}


def _otkryta(url, koren, rules):
    path = url.removeprefix(SAJT)
    if (path == url or not seo.PAGE.fullmatch(path) or re.search(r"\d{12}|[a-f0-9]{32}", path)
            or path.startswith(("/tests/", "/deploy/", "/otchet/", "/schet/"))
            or path in ("/404.html", "/admin.html", "/cabinet.html", "/report.html")
            or any(seo.blocked(spec, path) for spec in rules.values())):
        return False
    file = koren / path.lstrip("/")
    if path.endswith("/"):
        file = file / "index.html"
    if not file.is_file() or not file.resolve().is_relative_to(koren.resolve()):
        return False
    page = seo.Page()
    page.feed(file.read_text(encoding="utf-8-sig"))
    page.close()
    return not page.noindex and not page.refresh and page.canonicals == [url]


def plan(ot=None, koren=ROOT, vse=False):
    """План без сети и ключа. Адрес из разницы карт важен даже без изменения HTML."""
    current = list(dict.fromkeys(adresa_sitemap(koren)))
    if vse:
        candidates = current
    else:
        baza = _baza(ot, koren)
        changed = izmenennye_fajly(baza, koren)
        added = set(current) - _prezhnie_adresa(baza, koren)
        refreshed = osvezhennye_kartochki(changed, baza, koren)
        candidates = vybrat(changed, current, added, refreshed)
        seen = set(candidates)
        candidates.extend(url for url in current if url in added and url not in seen)
    _, rules = seo.robots((koren / "robots.txt").read_text(encoding="utf-8-sig"))
    result = []
    for url in candidates:
        if _otkryta(url, koren, rules):
            result.append(url)
            if len(result) > LIMIT:
                raise ValueError("limit")
    return result


def main(argv):
    try:
        ot = argv[argv.index("--ot") + 1] if "--ot" in argv else None
        adresa = plan(ot, vse="--vse" in argv)
    except (OSError, ValueError, IndexError, ET.ParseError, subprocess.CalledProcessError) as exc:
        reason = "превышен лимит 10 000 URL" if str(exc) == "limit" else "проверьте историю Git, карты и файлы сайта"
        print(f"::error::Не удалось составить список IndexNow, {reason}. Ничего не отправлено.")
        return 1
    print(f"Страниц к переобходу: {len(adresa)}")
    for a in adresa:
        print("  " + a)
    if not adresa:
        print("Новых и изменённых открытых страниц в картах нет.")
        return 0
    if "--proverka" in argv:
        print("Режим проверки — ничего не отправлено.")
        return 0
    k = klyuch()
    if not klyuch_na_zhivom(k):
        print("Файл подтверждения IndexNow на сайте не найден. Проверьте выкладку.")
        return 1
    kod, tekst, tochka = otpravit(adresa, k)
    kto = "Яндекс" if tochka == KONECHNAYA_TOCHKA else "IndexNow (" + tochka + ")"
    if kod in (200, 202):
        print(f"{kto} ответил {kod}: {OTVETY[kod]}")
        return 0
    ot = argv[argv.index("--ot") + 1] if "--ot" in argv else "HEAD^1"
    prichina = OTVETY.get(kod, tekst[:200]) if kod else f"нет связи ({tekst})"
    # строка ::error:: видна в сводке Actions даже при `| tee` в workflow
    print(f"::error::IndexNow не доставлен: {prichina}. Адресов: {len(adresa)}. Повторить: Actions → "
          f"«IndexNow — сообщить Яндексу» → Run workflow, поле «С какого коммита» = {ot}")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
