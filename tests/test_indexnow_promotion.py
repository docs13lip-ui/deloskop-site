"""Проверка локального плана IndexNow на временной истории Git, без сети и ключей."""
import contextlib
import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import indexnow as ix  # noqa: E402

HOME = "https://deloskop.ru/"
A = HOME + "company/0000000001-a/"
B = HOME + "company/0000000002-b/"
C = HOME + "company/0000000003-c/"


class Promotion(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for target in ("klyuch", "otpravit", "klyuch_na_zhivom"):
            guard = patch.object(ix, target, side_effect=AssertionError("только локальный план"))
            guard.start()
            self.addCleanup(guard.stop)
        self.git("init", "-q")
        self.write("robots.txt", "User-agent: *\nDisallow: /skip/\n")
        self.map(HOME, name="sitemap.xml")
        for url in (HOME, A, B, C):
            self.page(url)

    def write(self, name, text):
        f = self.root / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")

    def page(self, url, body="", canonical=None):
        self.write(url[len(HOME):] + "index.html",
                   f'<link rel="canonical" href="{canonical or url}">{body}')

    def map(self, *urls, name="sitemap-companies.xml"):
        rows = "".join(f"<url><loc>{url}</loc></url>" for url in urls)
        self.write(name, f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{rows}</urlset>')

    def git(self, *args):
        return subprocess.run(["git", "-c", "user.name=fixture", "-c", "user.email=t@example.invalid",
                               "-c", "commit.gpgsign=false", *args], cwd=self.root, capture_output=True,
                              text=True, check=True).stdout.strip()

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "test")
        return self.git("rev-parse", "HEAD")

    def test_promoted_existing_files_only(self):
        self.map(A)
        start = self.commit()
        self.map(A, B)
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [B])
        self.map(A, B, C)
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [C])
        self.assertEqual(ix.plan(start, self.root), [B, C])
        self.assertEqual(ix.novye_kartochki(start, self.root), {B, C})
        with patch.object(ix, "plan", return_value=[C]), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(ix.main(["--proverka"]), 0)

    def test_first_company_map_and_main_map(self):
        article = HOME + "guide/"
        self.page(article)
        self.commit()
        self.map(A)
        self.map(HOME, article, name="sitemap.xml")
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [article, A])

    def test_dedup_remove_and_template_update(self):
        self.map(A, B)
        self.commit()
        self.page(A, "обновлён только шаблон")
        self.page(C, "новая версия страницы")
        self.map(A, C, C)
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [C])

    def test_refresh_and_map_move(self):
        self.page(A, "по фактам, собранным 01.11.2026")
        self.map(A, B)
        self.commit()
        self.page(A, "по фактам, собранным 01.12.2026")
        self.map(A)
        self.map(HOME, B, name="sitemap.xml")
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [A])

    def test_filter_in_both_modes(self):
        self.map(A)
        self.commit()
        self.page(B, '<meta content="follow,NOINDEX" name="googlebot">')
        self.page(C, canonical=A)
        self.page(HOME + "skip/")
        self.map(A, B, C, HOME + "skip/", HOME + "absent/", "https://example.invalid/path/",
                 A + "?ref=x", HOME + "../", A + "#data")
        self.commit()
        self.assertEqual(ix.plan(koren=self.root), [])
        self.assertEqual(ix.plan(koren=self.root, vse=True), [HOME, A])

    def test_no_history_is_not_a_wave(self):
        self.map(A, B)
        self.commit()
        with self.assertRaises(subprocess.CalledProcessError):
            ix.plan(koren=self.root)
        with self.assertRaises(subprocess.CalledProcessError):
            ix.plan("no-such-ref", self.root)

    def test_broken_previous_map(self):
        self.write("sitemap-companies.xml", "<oops/>")
        self.commit()
        self.map(A, B, C)
        self.commit()
        with self.assertRaises(ValueError):
            ix.plan(koren=self.root)

    def test_limit_no_silent_cutoff(self):
        self.map(A)
        self.commit()
        self.map(A, B, C)
        self.commit()
        with patch.object(ix, "LIMIT", 1):
            with self.assertRaisesRegex(ValueError, "limit"):
                ix.plan(koren=self.root)


if __name__ == "__main__":
    unittest.main()
