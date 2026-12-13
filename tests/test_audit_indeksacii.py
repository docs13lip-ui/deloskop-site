"""Проверки на искусственной копии сайта. Никаких внешних запросов."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audit_indeksacii as seo  # noqa: E402


class IndexAudit(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.card = "/company/0100000000-primer/"
        self.url = seo.ORIGIN + self.card
        self.maps = "".join(f"Sitemap: {seo.ORIGIN}/{name}\n" for name in seo.MAPS)
        self.write("robots.txt", self.maps + "User-agent: *\nAllow: /\n")
        self.sitemap(0, seo.ORIGIN + "/")
        self.sitemap(1, self.url)
        self.home = (f'<title>Начало</title><link href="{seo.ORIGIN}/" rel="canonical">'
                     '<meta name="description" content="Главная"><h1>Сайт</h1>'
                     f'<a href="{self.card}#info">Карточка</a>')
        self.write("index.html", self.home)
        self.schema = [
            {"@type": "Organization", "taxID": "0100000000"},
            {"@type": "WebPage", "url": self.url},
            {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem"}]},
        ]
        self.details(json.dumps({"@graph": self.schema}))

    def details(self, schema):
        self.write(self.card[1:] + "index.html",
                   '<title>Пример</title><h1><span>Компания</span></h1>'
                   f'<link rel="canonical" href="{self.url}"><meta name="description" content="Фирма">'
                   f'<script type="application/ld+json" data-label="example">{schema}</script>')

    def write(self, name, text):
        file = self.root / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")

    def sitemap(self, number, *urls):
        rows = "".join(f"<url><loc>{url}</loc></url>" for url in urls)
        self.write(seo.MAPS[number], f'<urlset xmlns="{seo.NS[1:-1]}">{rows}</urlset>')

    def codes(self):
        result = seo.audit(self.root)
        self.assertFalse(result["technical_ok"])
        self.assertIsNone(result["search_metrics"])
        return {issue["code"] for issue in result["errors"]}

    def test_cli(self):
        for expected in [0, 1]:
            if expected:
                (self.root / "index.html").unlink()
            run = subprocess.run([sys.executable, "-B", seo.__file__, "--root", str(self.root)],
                                 capture_output=True, text=True)
            self.assertEqual(expected, run.returncode)
            self.assertEqual(json.loads(run.stdout), seo.audit(self.root))

    def test_healthy(self):
        result = seo.audit(self.root)
        self.assertEqual(result["sitemaps"], {name: 1 for name in seo.MAPS})
        self.assertEqual(result["reachable"], 2)
        self.assertEqual(result["unique_urls"], 2)
        self.assertEqual(result["by_type"], {"page": 1, "company": 1, "hub": 0})
        self.assertIsNone(result["search_metrics"])
        self.assertTrue(result["technical_ok"])
        self.assertFalse(result["warnings"])

    def test_robots(self):
        self.write("robots.txt", self.maps + "User-agent: *\nDisallow: /company/\n"
                   "User-agent: Yandex\nDisallow: /company/*\nAllow: " + self.card + "$\n"
                   "User-agent: Googlebot\nDisallow: /*?inn=\n")
        self.assertEqual(self.codes(), {"blocked_all"})
        self.write("robots.txt", "User-agent: GOOGLEBOT\nDisallow: /*primer/$\n")
        self.assertEqual(self.codes(), {"undeclared_map", "blocked_googlebot"})

    def test_dupes_missing_and_unsafe_urls(self):
        self.sitemap(1, self.url, seo.ORIGIN + "/", seo.ORIGIN + "/gone/",
                     seo.ORIGIN + "/../private/", seo.ORIGIN + "/?inn=123456789012",
                     seo.ORIGIN + "/01234567890123456789012345678901.txt", "https://other.invalid/")
        self.assertEqual(self.codes(), {"duplicate_url", "invalid_location", "unreadable_page"})
        report = json.dumps(seo.audit(self.root))
        for token in ("012345678901", "123456789012", "private", "other.invalid"):
            self.assertNotIn(token, report)

    def test_bad_map(self):
        for fixture in ("", "<xml/>", "<!DOCTYPE x><x/>",
                        f'<urlset xmlns="{seo.NS[1:-1]}"><url/></urlset>'):
            self.write(seo.MAPS[1], fixture)
            self.assertEqual(self.codes(), {"unreadable_map"})
            self.assertIsNone(seo.audit(self.root)["sitemaps"][seo.MAPS[1]])

    def test_noindex_and_duplicates(self):
        self.write("index.html", self.home + '<meta name="Googlebot" content="nofollow,NOINDEX">'
                   '<meta http-equiv="refresh" content="0"><title>Другой</title><h1>Второй</h1>'
                   '<link rel="canonical" href="https://other.invalid/">')
        self.assertEqual(self.codes(), {"noindex", "meta_refresh", "canonical", "title", "h1"})

    def test_card_schema(self):
        self.details("not json")
        self.assertEqual(self.codes(), {"invalid_json_ld"})
        self.details(json.dumps(self.schema[:2]))
        self.assertEqual(self.codes(), {"schema_BreadcrumbList"})
        self.schema[1]["url"] = seo.ORIGIN + "/"
        self.details(json.dumps(self.schema))
        self.assertEqual(self.codes(), {"schema_url"})
        self.schema[0]["taxID"] = "9999999999"
        self.details(json.dumps(self.schema))
        self.assertEqual(self.codes(), {"schema_taxID"})

    def test_unreachable_and_duplicate_title_warn(self):
        self.write("index.html", self.home.replace("Начало", "Пример").replace("<a ", '<a rel="nofollow" '))
        result = seo.audit(self.root)
        self.assertTrue(result["technical_ok"])
        self.assertEqual(result["reachable"], 1)
        self.assertEqual({w["code"] for w in result["warnings"]}, {"no_internal_path", "duplicate_title"})


if __name__ == "__main__":
    unittest.main()
