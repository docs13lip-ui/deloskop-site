#!/usr/bin/env python3
"""Кандидаты из RSS для редактора. JSON в stdout, публикации нет.

python3 tests/povestka.py --local /путь/к/снимкам  # только файлы без расширений
python3 tests/povestka.py                         # GET каналов RSS, без переходов

Берём дату публикации в RSS с явным часовым поясом, а не дату события
или вступления нормы в силу. Окно ровно 168 часов, включая обе границы.
Тексты статей не сохраняем. Заголовки считаются недоверенным обычным текстом.
"""
import argparse
from collections import Counter
import datetime as dt
from email.utils import parsedate_to_datetime
from html import unescape
from http.client import HTTPException
import json
from pathlib import Path
import re
import signal
import time
import unicodedata
from urllib import request
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET


MSK = dt.timezone(dt.timedelta(hours=3))
WINDOW = dt.timedelta(days=7)
MAX_BYTES = 1_048_576
MAX_ITEMS = 500
SECONDS = 7
# Ключ файла, название канала, адрес RSS, точный хост и шаблон ссылки на материал.
FEEDS = {
    "fm": ("Финмаркет · Главное", "https://www.finmarket.ru/rss/mainnews.asp",
           "www.finmarket.ru", r"/main/article/[0-9]+"),
    "fmr": ("Финмаркет · Новости", "https://www.finmarket.ru/rss.asp",
            "www.finmarket.ru", r"/news/[0-9]+"),
    "tass": ("ТАСС", "https://tass.ru/rss/v2.xml", "tass.ru", r"/[a-z0-9-]+/[0-9]+"),
    "interfax": ("Интерфакс", "https://www.interfax.ru/rss",
                 "www.interfax.ru", r"/[a-z0-9_-]+/[0-9]+"),
    "rbc": ("РБК", "https://rssexport.rbc.ru/rbcnews/news/30/full.rss",
            "www.rbc.ru", r"/[a-z0-9_-]+/(?:[0-9]{2}/[0-9]{2}/[0-9]{4}/)?[0-9a-f]{24}"),
    "rg": ("Российская газета", "https://rg.ru/xml/index.xml",
           "rg.ru", r"/[0-9]{4}/[0-9]{2}/[0-9]{2}/[a-z0-9_-]+\.html"),
    "fa": ("КонсультантПлюс", "https://www.consultant.ru/rss/hotdocs.xml",
           "www.consultant.ru", r"/law/hotdocs/(?:[0-9]+\.html|link/\?id=[0-9]+)"),
    "ved": ("Ведомости", "https://www.vedomosti.ru/rss/rubric/economics",
            "www.vedomosti.ru", r"/(?:economics|business|finance|politics)/(?:news|articles)/[0-9]{4}/[0-9]{2}/[0-9]{2}/[0-9]+-[a-z0-9_-]+"),
    # Только для поиска тем. Внешние материалы, анонсы и иллюстрации не публикуются.
    "komm": ("Коммерсантъ", "https://www.kommersant.ru/rss/news.xml",
             "www.kommersant.ru", r"/doc/[0-9]+"),
    "klerk": ("Клерк · Новости", "https://www.klerk.ru/xml/index.xml",
              "www.klerk.ru", r"/buh/news/[0-9]+/"),
    "pravo": ("Право.ru · Новости", "https://pravo.ru/rss/",
              "pravo.ru", r"/news/[0-9]+/"),
    "frank": ("Frank Media", "https://frankmedia.ru/feed",
              "frankmedia.ru", r"/[0-9]+"),
    "cbev": ("Банк России · События", "https://www.cbr.ru/rss/eventrss",
             "www.cbr.ru", r"/press/event/\?id=[0-9]+"),
    "cbp": ("Банк России · Пресс-релизы", "https://www.cbr.ru/rss/RssPress",
            "www.cbr.ru", r"/press/PR/\?file=[0-9A-Za-z_-]+\.htm"),
}
# Смешанные ленты. Пропуски известных сторонних разделов не означают сбой RSS.
SKIP_SECTIONS = {
    "klerk": re.compile(r"/(?:buh/articles|system/news|(?:user|blogs)/[a-zA-Z0-9_-]+)/[0-9]+/"),
    "pravo": re.compile(r"/(?:story|company_news|opinion)/[0-9]+/"),
}
# В широких и смешанных лентах ищем конкретную деловую тему в самом заголовке.
BUSINESS_FEEDS = {"komm", "klerk", "pravo", "frank"}
BUSINESS_TOPICS = re.compile(
    r"\b(?:налог|доначислен|ндс\b|ндфл\b|усн\b|псн\b|фнс\b|взнос|сфр\b|патентн\w* систем|"
    r"отч[её]тност|срок\w* (?:уплат|выплат)|госзакуп|тендер|фас\b|контрагент|субсиди|"
    r"мал\w* бизнес|предпринимател|мсп\b|банкрот|взыск|(?:суд|исполнител)\w* (?:приказ|документ)|"
    r"арбитраж|должник|обеспечительн\w* мер|задолжен|долгов\w* рын|дефолт|реструктуризаци|кредитн\w* рейтинг|"
    r"антиотмыв|115[\s\-‐‑–—]*фз\b|блокировк\w* сч[её]т|ключев\w* ставк|"
    r"росфинмониторинг|цб\b|банк\w* россии|валютн\w* контрол|сбп\b|цифров\w* рубл|инфляц)", re.I)
# Официальные ежедневные курсы уже есть в ленте ЦБ. Не дублируем сводки в очереди.
EXCLUDED_CATEGORIES = {"Мир", "Спорт", "Культура", "Происшествия", "Мировые финансы"}
DIGEST_EXCLUSIONS = re.compile(r"\bцб (?:снизил|повысил|установил) курс", re.I)
PRIMARY = {"cbev", "cbp"}
TOPICS = re.compile(
    r"\b(?:бизнес|предприяти|предпринимател|компани[яиюей]|корпоратив|мсп\b|малому бизнес|"
    r"аудитор(?!и)|контрагент|госзакуп|банкрот|арбитраж|дивиденд|поставщи|экономи[кч]|ввп\b|инфляц|"
    r"импорт|экспорт|бюджет|госдолг|торг(?:и|овл)|инвестиц|облигаци|налог|ндс\b|ндфл\b|усн\b|фнс\b|"
    r"нефтедобыч|цен[аы] на (газ|нефть)|страхов|финанс|кредит|долг(?:ов|и|а\b)|задолжен|взыскан|коллектор|центробанк|цб\b|"
    r"банк(?:[уаеои]\b|ами\b|ах\b|ов|\b)|плат[её]ж|расч[её]тн|перевод средств|"
    r"валют|сбп\b|цифровой рубль|ключев\w* ставк|антиотмыв|росфинмониторинг|"
    r"зск\b|под/фт|115[\s\-‐‑–—]*фз\b)", re.I)
CATEGORIES = re.compile(r"^(?:банк|экономик|бизнес|финанс|налог|компани|рынки)", re.I)


class Rejected(ValueError):
    """Только фиксированные коды причин, без содержимого ответа или пути."""


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise Rejected("redirect")


def limited_read(stream, end):
    buf = bytearray()
    while len(buf) <= MAX_BYTES:
        if time.monotonic() >= end:
            raise TimeoutError
        chunk = stream.read1(min(65536, MAX_BYTES + 1 - len(buf)))
        if not chunk:
            return bytes(buf)
        buf.extend(chunk)
    raise Rejected("too_large")


def get_feed(key, local):
    end = time.monotonic() + SECONDS
    if local is not None:
        path = local / key
        if not path.is_file() or path.is_symlink():
            raise Rejected("missing_file")
        with path.open("rb") as file:
            return limited_read(file, end)
    # Не принимаем от пользователя адрес, заголовки, прокси и сведения для входа.
    opener = request.build_opener(request.ProxyHandler({}), NoRedirect())
    req = request.Request(FEEDS[key][1], headers={"Accept-Encoding": "identity"})
    with opener.open(req, timeout=SECONDS) as response:
        if response.status != 200 or response.headers.get("Content-Encoding", "identity") != "identity":
            raise Rejected("unexpected_response")
        return limited_read(response, end)


def rss_items(raw):
    if len(raw) > MAX_BYTES:
        raise Rejected("too_large")
    raw = raw.removeprefix(b"\xef\xbb\xbf")
    if b"\x00" in raw or re.search(br"<!\s*(?:DOCTYPE|ENTITY)\b", raw, re.I):
        raise Rejected("unsafe_xml")
    declaration = re.match(br"<\?xml\s+[^?]{0,256}\?>", raw, re.I)
    encoding = "utf-8"
    if declaration:
        name = re.search(br'''encoding\s*=\s*["']([^"']+)["']''', declaration[0], re.I)
        if name:
            encoding = {b"windows-1251": "cp1251", b"cp1251": "cp1251",
                        b"utf-8": "utf-8", b"utf8": "utf-8"}.get(name[1].lower())
            if not encoding:
                raise Rejected("unsupported_encoding")
        raw = raw[declaration.end():]
    root = ET.fromstring(raw.decode(encoding))
    if root.tag != "rss" or len(root.findall("channel")) != 1:
        raise Rejected("not_rss")
    items = root.findall("channel/item")
    if len(items) > MAX_ITEMS:
        raise Rejected("too_many_items")
    return items


def article(key, link):
    host, pattern = FEEDS[key][2:]
    if key == "fa" and link:
        link = link.split("#", 1)[0]
    if not link or len(link) > 512 or not link.isascii() or re.search(r"[\s\x00-\x1f\\#]", link):
        return None
    try:
        parts = urlsplit(link)
    except ValueError:
        return None
    if parts.scheme != "https" or parts.netloc != host:
        return None
    if key not in PRIMARY and key != "fa" and parts.query:
        # Из меток СМИ не переносим ни трекеры, ни произвольные параметры.
        link = link.split("?", 1)[0]
    return link if re.fullmatch("https://" + re.escape(host) + pattern, link) else None


def pubdate(value):
    if not value or not re.fullmatch(
            r"(?:[A-Za-z]{3}, )?[0-9]{1,2} [A-Za-z]{3} [0-9]{4} [0-9]{2}:[0-9]{2}(?::[0-9]{2})? "
            r"(?:[+-][0-9]{2}[0-5][0-9]|GMT|UTC|UT)", value):
        return None
    try:
        stamp = parsedate_to_datetime(value)
        return stamp.astimezone(MSK) if stamp.tzinfo else None
    except (TypeError, ValueError, OverflowError):
        return None


def outside_section(key, link):
    if key not in SKIP_SECTIONS or not link or len(link) > 512:
        return False
    # Никаких переходов. Чужой хост или неожиданный путь остаётся ошибкой ссылки.
    base = "https://" + FEEDS[key][2]
    return link.startswith(base + "/") and SKIP_SECTIONS[key].fullmatch(link[len(base):]) is not None


def candidates(key, items, now):
    found, ignored = [], Counter()
    latest = None
    for item in items:
        date = pubdate((item.findtext("pubDate") or "").strip())
        if date is None or date > now:
            ignored["future" if date else "bad_date"] += 1
            continue
        latest = max(date, latest or date)
        if date < now - WINDOW:
            ignored["expired"] += 1
            continue
        title = " ".join(unescape(item.findtext("title") or "").split())
        if key == "fa":
            # Юридические обозначения вида «<Информация> ФНС России».
            title = re.sub(r"<([А-Яа-яЁё][^<>]*)>", r"«\1»", title)
        if not title or len(title) > (1024 if key == "fa" else 320) or re.search(r"[<>]", title) or any(
                unicodedata.category(c) in {"Cf", "Cc"} for c in title):
            ignored["bad_title"] += 1
            continue
        categories = [(c.text or "").strip() for c in item.findall("category")]
        # Категория ТАСС «Экономика и бизнес» включает расписание авиарейсов.
        thematic = key != "tass" and any(CATEGORIES.match(c) for c in categories)
        if key in BUSINESS_FEEDS:
            related = (BUSINESS_TOPICS.search(title) and not DIGEST_EXCLUSIONS.search(title)
                       and not EXCLUDED_CATEGORIES.intersection(categories))
        else:
            related = TOPICS.search(title) or thematic
        if key not in PRIMARY and (not related or re.search(
                r"вооружени|экономик\w* хакинга|футбол|хокке|кинофестивал", title, re.I)):
            ignored["unrelated"] += 1
            continue
        raw_link = (item.findtext("link") or "").strip()
        if outside_section(key, raw_link):
            ignored["outside_section"] += 1
            continue
        link = article(key, raw_link)
        if not link:
            ignored["bad_link"] += 1
            continue
        found.append({"published_at": date.isoformat(), "url": link, "title": title,
                      "channel": FEEDS[key][0], "feed": key,
                      "source_type": "primary" if key in PRIMARY else "reference" if key == "fa" else "media",
                      "is_primary": key in PRIMARY,
                      "review_status": "needs_review"})
    state = "ok"
    if not items:
        state = "empty"
    elif latest and latest < now - WINDOW:
        state = "stale"
    elif any(ignored[k] for k in ("future", "bad_date", "bad_title", "bad_link")):
        state = "partial"
    return found, {"status": state, "latest_at": latest.isoformat() if latest else None,
                   "items": len(items), "matched": len(found), "ignored": dict(ignored)}


def dedup(rows):
    # При совпадении сначала ведомство, затем более свежий материал.
    seen_urls, seen_titles, unique = set(), set(), []
    for row in sorted(rows, key=lambda x: (x["source_type"] == "primary", x["published_at"]), reverse=True):
        title = re.sub(r"[\W_]+", "", row["title"].casefold().replace("ё", "е"))
        if row["url"] not in seen_urls and title not in seen_titles:
            unique.append(row)
        seen_urls.add(row["url"])
        seen_titles.add(title)
    return sorted(unique, key=lambda x: x["published_at"], reverse=True)


def timed_out(*_):
    raise TimeoutError


def collect(local=None, now=None):
    now = (now or dt.datetime.now(MSK)).astimezone(MSK).replace(microsecond=0)
    states, rows = {}, []
    alarm = local is None and hasattr(signal, "SIGALRM") and signal.getsignal(signal.SIGALRM) == timed_out
    for key in FEEDS:
        try:
            if alarm:
                signal.alarm(SECONDS)
            raw = get_feed(key, local)
            matches, states[key] = candidates(key, rss_items(raw), now)
            rows.extend(matches)
            continue
        except Rejected as exc:
            reason = str(exc)
        except TimeoutError:
            reason = "timeout"
        except (UnicodeError, ET.ParseError, ValueError):
            reason = "invalid_xml"
        except (OSError, HTTPException):
            reason = "unavailable"
        finally:
            if alarm:
                signal.alarm(0)
        states[key] = {"status": "error", "reason": reason}
    statuses = {v["status"] for v in states.values()}
    queue = dedup(rows)
    return {"as_of": now.isoformat(), "from_inclusive": (now - WINDOW).isoformat(),
            "status": "ok" if statuses == {"ok"} else "error" if statuses == {"error"} else "partial",
            "feeds": states, "duplicates": len(rows) - len(queue), "candidates": queue}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", type=Path, help="Снимки лент вместо запросов")
    args = parser.parse_args()
    if not args.local and hasattr(signal, "SIGALRM"):
        # Жёсткий предел на ленту в Linux, включая DNS и очень медленные ответы.
        signal.signal(signal.SIGALRM, timed_out)
    print(json.dumps(collect(args.local), ensure_ascii=False, indent=2))
