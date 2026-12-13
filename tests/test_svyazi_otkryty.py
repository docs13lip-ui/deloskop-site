"""Рекомендации и входящие ссылки по карточкам, прошедшим ворота индексации."""
import re
import sys
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
import kartochki as K  # noqa: E402


def primer(i):
    return {"inn": "%010d" % i, "region": "Москва", "okved": "35.12",
            "fakty": {"dohod": {"god": 2025, "znachenie": 100000 * i}}}


class Rekomendacii(unittest.TestCase):
    def test_sosedi_i_dobor_tolko_iz_otkrytyh(self):
        rows = [primer(i) for i in range(1, 21)]
        rows[0]["okved"] = "51.10"  # нет своего класса, вторая подборка обязательна
        blocked = {x["inn"] for x in rows[1:4]}
        opened = [x for x in rows if x["inn"] not in blocked]
        links = K.svyazi_otkrytyh(rows, blocked)
        self.assertEqual(links, K.svyazi_otkrytyh(rows[::-1], blocked))
        self.assertEqual({i: pair for i, pair in links.items() if i not in blocked}, K.svyazi_vse(opened))
        for inn, (near, more) in links.items():
            dest = [x["inn"] for x in near + more]
            self.assertGreaterEqual(len(dest), K.SOSEDEJ_MIN)
            self.assertEqual(len(dest), len(set(dest)))
            self.assertFalse(set(dest) & (blocked | {inn}))

    def test_malo_kartochek(self):
        a, b = primer(1), primer(2)
        links = K.svyazi_otkrytyh([a, b], {b["inn"]})
        self.assertEqual(links[a["inn"]], ([b], []))
        self.assertEqual(links[b["inn"]], ([a], []))
        self.assertEqual(K.svyazi_otkrytyh([a], {a["inn"]}), {a["inn"]: ([], [])})

    def test_ssylki_html(self):
        pages = {p.parent.name: p.read_text(encoding="utf-8")
                 for p in (ROOT / "company").glob("[0-9]*/index.html")}
        opened = {d for d, t in pages.items() if not K.noindex_html(t)}
        incoming = Counter()
        for d, t in pages.items():
            sections = re.findall(r'<aside [^>]*aria-labelledby="sos".*?</aside>', t, re.S)
            sections += K.RYADOM_BLOK.findall(t)
            links = re.findall(r'href="/company/(\d{10}-[^/"]+)/"', "".join(sections))
            self.assertTrue(set(links) <= opened - {d}, d)
            self.assertEqual(len(links), len(set(links)), d)
            if d in opened:
                incoming.update(links)
        for d in opened:
            self.assertGreaterEqual(incoming[d], min(K.VHOD_MIN, len(opened) - 1), d)


if __name__ == "__main__":
    unittest.main()
