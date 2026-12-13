#!/usr/bin/env python3
"""Офлайн-импорт для карты. Запуск python -B tests/statistika_regionov.py input.csv output.json

CSV готовят вручную из проверенной сводки ФНС по действующим субъектам ЕГРЮЛ и ЕГРИП
на одну дату. Перед импортом нужно сверить источник, дату, вид показателей и итоги
с публикацией. Скрипт проверяет структуру и арифметику без сетевых запросов.
Выгрузки карточек, реестр МСП, число регистраций за период и персональные данные
не подходят. Не включайте ИНН, ФИО и адреса. Неизвестную величину нельзя заменять нулём.

Файл UTF-8, точная строка заголовка
region;asOf;source;ip;kfh;ooo;ao;pao;oao;zao;other;legal;total

По строке на код региона места регистрации из реестра, плюс строка RU с независимыми
итогами ФНС по стране. Субъекты внутри областей считаются отдельно. В каждой строке
asOf в формате ГГГГ-ММ-ДД и source с одной и той же публичной ссылкой на сводку ФНС.
Числа целые, без пробелов. Все группы взаимоисключающие. ip исключает глав КФХ,
kfh учитывает только глав КФХ из ЕГРИП. КФХ-юрлица относятся к other. В ao входят
АО за вычетом pao, oao, zao. Формы определяются по классификации сводки. Если
публикация не отделяет, например, ОАО от прочих АО, такой источник не подходит.
legal равен сумме шести групп юрлиц от ooo до other. total равен legal + ip + kfh.
"""
import argparse
import csv
import datetime as dt
import json
import pathlib
import re
import tempfile
from urllib.parse import urlsplit


REGIONS = frozenset(f"{i:02d}" for i in [*range(1, 80), 83, 86, 87, *range(89, 96)])
FORMS = ("ooo", "ao", "pao", "oao", "zao", "other")
COUNTS = ("ip", "kfh", *FORMS, "legal", "total")
HEADER = ["region", "asOf", "source", *COUNTS]
HOSTS = {"www.nalog.gov.ru", "nalog.gov.ru", "data.nalog.ru"}


def _metadata(date, source):
    try:
        day = dt.date.fromisoformat(date)
        url = urlsplit(source)
    except ValueError:
        raise ValueError("Неверная дата или ссылка на сводку ФНС") from None
    today = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).date()
    if day.isoformat() != date or day > today:
        raise ValueError("Нужна дата сводки ГГГГ-ММ-ДД не позднее сегодняшней")
    if (url.netloc not in HOSTS or source != f"https://{url.netloc}{url.path}"
            or not re.fullmatch(r"/[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*/?", url.path)
            or {".", ".."}.intersection(url.path.split("/"))):
        raise ValueError("Нужна прямая HTTPS-ссылка на публикацию ФНС")


def parse(stream):
    """Весь срез или ошибка. Отсутствие данных никогда не означает ноль."""
    reader = csv.reader(stream, delimiter=";", strict=True)
    if next(reader, None) != HEADER:
        raise ValueError("Неверные столбцы CSV")
    rows = {}
    metadata = None
    for row in reader:
        if len(row) != len(HEADER):
            raise ValueError(f"Строка {reader.line_num} неполная или с лишними полями")
        code, date, source, *numbers = row
        if code in rows or (code != "RU" and code not in REGIONS):
            raise ValueError(f"Неизвестный или повторный код в строке {reader.line_num}")
        if metadata is None:
            _metadata(date, source)
            metadata = (date, source)
        if (date, source) != metadata:
            raise ValueError("Нельзя смешивать даты или источники")
        if not all(re.fullmatch(r"0|[1-9][0-9]{0,7}", value) for value in numbers):
            raise ValueError(f"Нужно целое число от 0 до 99 999 999 в строке {reader.line_num}")
        item = dict(zip(COUNTS, map(int, numbers)))
        if (not item["total"] or item["legal"] != sum(item[key] for key in FORMS)
                or item["total"] != item["legal"] + item["ip"] + item["kfh"]):
            raise ValueError(f"Неверные итоги в строке {reader.line_num}")
        rows[code] = item
    national = rows.pop("RU", None)
    if national is None or rows.keys() != REGIONS:
        raise ValueError("Нужны все регионы и независимый контрольный итог RU")
    if any(national[key] != sum(item[key] for item in rows.values()) for key in COUNTS):
        raise ValueError("Суммы регионов расходятся со сводкой ФНС по стране")
    return {"version": 1, "asOf": metadata[0], "source": metadata[1], "regions": rows}


def generate(src, dst):
    if dst.suffix.lower() != ".json" or src.resolve() == dst.resolve():
        raise ValueError("Укажите отдельный выходной файл .json")
    with src.open(encoding="utf-8-sig", newline="") as stream:
        data = parse(stream)
    # При ошибке чтения, проверки или записи сохраняем последний рабочий срез.
    tmp = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=dst.parent, delete=False)
    target = pathlib.Path(tmp.name)
    try:
        with tmp:
            json.dump(data, tmp, sort_keys=True, separators=(",", ":"))
            tmp.write("\n")
        target.replace(dst)
    finally:
        target.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Собрать сверенную сводку ФНС для карты")
    parser.add_argument("csv", type=pathlib.Path)
    parser.add_argument("json", type=pathlib.Path)
    args = parser.parse_args()
    try:
        generate(args.csv, args.json)
    except (OSError, UnicodeError, csv.Error):
        parser.error("Проверьте доступность файлов и формат CSV UTF-8")
    except ValueError as exc:
        parser.error(str(exc))
