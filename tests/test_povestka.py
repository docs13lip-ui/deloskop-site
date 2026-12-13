"""Локальные тесты RSS. Только придуманные записи, без сети."""
import datetime as dt
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from xml.sax.saxutils import escape

sys.path.insert(0, str(Path(__file__).resolve().parent))
import povestka as p  # noqa: E402

NOW = dt.datetime(2026, 12, 13, 17, tzinfo=p.MSK)
TODAY = "Sun, 13 Dec 2026 14:00:00 GMT"
LINK = "https://www.finmarket.ru/main/article/11"


def item(title="Кредит для бизнеса", when=TODAY, url=LINK):
    return ("<item><title>" + escape(title) + "</title><pubDate>" + when +
            "</pubDate><link>" + escape(url) + "</link>"
            "<description>Закрытый текст</description></item>")


def feed(*items, encoding="utf-8"):
    return ('<?xml version="1.0" encoding="' + encoding + '"?><rss><channel>' +
            "".join(items) + '</channel></rss>').encode(encoding)


def parse(*items, key="fm", **kwargs):
    return p.candidates(key, p.rss_items(feed(*items, **kwargs)), NOW)


class Queue(unittest.TestCase):
    def setUp(self):
        stop = patch.object(p.request, "build_opener", side_effect=AssertionError("network"))
        stop.start()
        self.addCleanup(stop.stop)

    def test_decoding_and_metadata(self):
        for enc in ("windows-1251", "cp1251", "UTF-8"):
            rows, state = parse(item("Банк   и\nплатежи"), encoding=enc)
            self.assertEqual(state["status"], "ok")
            self.assertEqual(rows[0]["published_at"], NOW.isoformat())
            self.assertEqual(rows[0]["title"], "Банк и платежи")
            self.assertFalse(rows[0]["is_primary"])
            self.assertEqual(rows[0]["review_status"], "needs_review")
            self.assertNotIn("Закрытый", str(rows))

    def test_dates(self):
        rows, state = parse(item(when="Sun, 06 Dec 2026 17:00:00 +0300"),
                            item(when="Sun, 06 Dec 2026 13:59:59 GMT"),
                            item(when="Sun, 13 Dec 2026 17:00:01 +0300"),
                            item(when="Sun, 13 Dec 2026 17:00:00"),
                            item(when="invalid"), item(when=""))
        self.assertEqual(len(rows), 1)
        self.assertEqual(state["ignored"], {"future": 1, "expired": 1, "bad_date": 3})
        self.assertEqual(parse(item(when="Sun, 06 Dec 2026 13:59:59 GMT"))[1]["status"], "stale")
        self.assertEqual(parse()[1]["status"], "empty")

    def test_topics(self):
        titles = ["Новая редакция 115-ФЗ", "Платежи в СБП", "Налоги компаний", "Новости экономики",
                  "Банки и вклады", "Экспорт вырос", "Кинофестиваль", "Гороскоп", "Аудитория фильма"]
        rows, _ = parse(*(item(t) for t in titles))
        self.assertEqual([r["title"] for r in rows], titles[:6])

    def test_strict_links(self):
        for bad in ["http://www.finmarket.ru/main/article/11", "https://www.finmarket.ru.evil.invalid/main/article/11",
                    "https://www.finmarket.ru@evil.invalid/main/article/11", "https://www.finmarket.ru:8443/main/article/11",
                    "file:///tmp/x", "https://www.finmarket.ru/open?url=x", LINK + "/..", LINK + "\\foo", LINK + "%20"]:
            self.assertIsNone(p.article("fm", bad), bad)
        self.assertIsNone(p.article("cbev", "https://www.cbr.ru/press/event/?id=45&to=xyz"))
        self.assertEqual(p.article("fm", LINK+"?utm_source=x"), LINK)
        with self.assertRaises(p.Rejected):
            p.NoRedirect().redirect_request(None, None, 301, None, {}, LINK)

    def test_legal_secondary_source(self):
        link = "https://www.consultant.ru/law/hotdocs/link/?id=42"
        rows, _ = parse(item("<Информация> ФНС России", url=link+"#utm_source=rss"), key="fa")
        self.assertEqual(rows[0]["url"], link)
        self.assertEqual(rows[0]["source_type"], "reference")
        self.assertFalse(rows[0]["is_primary"])
        self.assertNotIn("<",rows[0]["title"])
        self.assertEqual(parse(item("<script>Банк</script>"))[0], [])

    def test_dedup_primary_first(self):
        media, _ = parse(item("Банк и НДС!"), item("Банк и проценты"))
        primary, _ = parse(item("Банк и ндс", url="https://www.cbr.ru/press/event/?id=33"), key="cbev")
        self.assertEqual(p.dedup(media + primary), primary)
        self.assertEqual(len(p.dedup(media)), 1)

    def test_reject_unsafe_or_oversized(self):
        for raw in [b'<!DOCTYPE rss SYSTEM "file:///no"><rss/>', b'<!ENTITY a "b"><rss/>',
                    b'<rss>\x00</rss>', b"X"*(p.MAX_BYTES+1), b"<html/>",
                    feed(*([item()]*(p.MAX_ITEMS+1)))]:
            with self.assertRaises(p.Rejected):
                p.rss_items(raw)
        with self.assertRaises(p.Rejected):
            p.limited_read(io.BytesIO(b"x"*(p.MAX_BYTES+1)), float("inf"))
        with self.assertRaises(TimeoutError):
            p.limited_read(io.BytesIO(b"x"), -1)

    def test_partial_and_local(self):
        def read(key, local):
            if key == "fm":
                return feed(item())
            if key == "rg":
                return b"<rss>"
            if key == "tass":
                raise TimeoutError
            raise OSError("private path")
        with patch.object(p, "get_feed", read):
            data = p.collect(Path("."), NOW)
        self.assertEqual(len(data["feeds"]), 10)
        self.assertEqual(data["status"], "partial")
        self.assertEqual(len(data["candidates"]), 1)
        self.assertEqual(data["feeds"]["tass"]["reason"], "timeout")
        self.assertEqual(data["feeds"]["rg"]["reason"], "invalid_xml")
        self.assertNotIn("private path", json.dumps(data))
        self.assertEqual(p.collect(Path(__file__) / "missing", NOW)["status"], "error")


if __name__ == "__main__":
    unittest.main()
