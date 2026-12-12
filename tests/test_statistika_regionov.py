"""Искусственная сводка. Все проверки выполняются без сети."""
import csv
import io
import json
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import statistika_regionov as stats  # noqa: E402


SOURCE = "https://www.nalog.gov.ru/rn77/related_activities/statistics_and_analytics/forms/test/"
DATE = "2025-01-01"
HEADER = "region;asOf;source;ip;kfh;ooo;ao;pao;oao;zao;other;legal;total"


def fixture():
    codes = [f"{i:02d}" for i in range(1, 80)] + "83 86 87 89 90 91 92 93 94 95".split()
    counts = [12, 1, 34, 3, 2, 1, 0, 5, 45, 58]
    return [[code, DATE, SOURCE, *[str(n * (89 if code == "RU" else 1)) for n in counts]]
            for code in codes + ["RU"]]


def stream(rows, header=HEADER):
    return io.StringIO(header + "\n" + "".join(";".join(row) + "\n" for row in rows))


class Regions(unittest.TestCase):
    def test_contract(self):
        rows = fixture()
        data = stats.parse(stream(reversed(rows)))
        self.assertEqual(set(data), {"version", "asOf", "source", "regions"})
        self.assertEqual((data["version"], data["asOf"], data["source"]), (1, DATE, SOURCE))
        self.assertEqual(len(data["regions"]), 89)
        self.assertNotIn("RU", data["regions"])
        self.assertEqual(data["regions"]["01"], dict(ip=12, kfh=1, ooo=34, ao=3, pao=2,
                                                     oao=1, zao=0, other=5, legal=45, total=58))

    def test_missing_duplicate_or_unknown_region(self):
        rows = fixture()
        for invalid in [[], rows[:-1], rows[1:], rows + [rows[0]], rows + [rows[-1]]]:
            with self.assertRaises(ValueError):
                stats.parse(stream(invalid))
        for code in ["00", "1", "80", "99", " 77", "RU"]:
            rows[0][0] = code
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))

    def test_no_extra_fields_or_unexpected_input(self):
        rows = fixture()
        for header in ["", HEADER + ";inn", HEADER.replace("ip;kfh", "kfh;ip")]:
            with self.assertRaises(ValueError):
                stats.parse(stream(rows, header))
        for tail in [rows[-1][:-1], rows[-1] + ["extra"], ['"unterminated']]:
            with self.assertRaises((csv.Error, ValueError)):
                stats.parse(stream(rows[:-1] + [tail]))

    def test_whole_counts_explicit_zero_only(self):
        rows = fixture()
        for value in ["", "—", "null", "-1", "0.0", "00", " 0", "０", "1e2", "=0", "1000000000"]:
            rows[0][9] = value
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))
        for row in rows:
            row[3:] = ["0"] * 10
        with self.assertRaises(ValueError):
            stats.parse(stream(rows))

    def test_dates_and_provenance(self):
        for date in ["2025-02-29", "9999-12-31", "20250101", "01.01.2025", ""]:
            rows = fixture()
            for row in rows:
                row[1] = date
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))
        for source in ["http://www.nalog.gov.ru/file", "https://www.nalog.gov.ru.attacker.test/file",
                       "https://www.nalog.gov.ru@other.test/report", "https://nalog.gov.ru/",
                       SOURCE + "?id=test", SOURCE + "#anchor", SOURCE + "..", SOURCE + "%2f", ""]:
            rows = fixture()
            for row in rows:
                row[2] = source
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))
        for field, value in [(1, "2024-12-31"), (2, "https://data.nalog.ru/file.csv")]:
            rows = fixture()
            rows[-1][field] = value
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))

    def test_row_and_independent_national_totals(self):
        for col in [-1, -2]:
            rows = fixture()
            for row in rows:
                row[col] = "1" if row[0] != "RU" else "89"
            with self.assertRaises(ValueError):
                stats.parse(stream(rows))
        rows = fixture()
        # Общая сумма та же, разбивка по формам не совпала с итоговой строкой.
        rows[0][5:7] = ["33", "4"]
        with self.assertRaises(ValueError):
            stats.parse(stream(rows))

    def test_incomplete_update_leaves_previous_json(self):
        with tempfile.TemporaryDirectory() as folder:
            src = pathlib.Path(folder, "input.csv")
            dst = pathlib.Path(folder, "output.json")
            src.write_text(stream(fixture()).getvalue(), encoding="utf-8-sig")
            stats.generate(src, dst)
            before = dst.read_bytes()
            self.assertEqual(json.loads(before), stats.parse(stream(fixture())))
            src.write_text(stream(fixture()[:-1]).getvalue(), encoding="utf-8")
            with self.assertRaises(ValueError):
                stats.generate(src, dst)
            self.assertEqual(dst.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
