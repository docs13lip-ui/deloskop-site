"""Офлайн-проверка страниц из карт сайта. Не обращается к поисковикам или API.

python3 -B tests/audit_indeksacii.py [--root DIR] печатает JSON и возвращает
1 при технической ошибке или 0 при отсутствии ошибок. Доступность сервера,
HTTP-заголовки и фактическую индексацию проверяют по независимым источникам.
"""
import argparse
import json
import re
import xml.etree.ElementTree as ET
from fnmatch import fnmatchcase
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://deloskop.ru"
MAPS = ("sitemap.xml", "sitemap-companies.xml")
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
CARD = re.compile(r"/company/([0-9]{10})-[a-z0-9-]+/")
# Только адреса статических страниц сайта. Никаких запросов, имён ключей и параметров.
PAGE = re.compile(r"/(?:[a-z0-9_-]+/)*(?:[a-z0-9_-]+\.html)?")
BOTS = ("*", "yandex", "googlebot")


def robots(text):
    """Отдельные группы для поисковиков приоритетнее общей группы."""
    groups, maps = [], set()
    agents, rules = [], []
    for line in text.splitlines():
        key, _, arg = line.partition("#")[0].partition(":")
        key, arg = key.lower().strip(), arg.strip()
        if key == "sitemap":
            maps.add(arg)
        elif key == "user-agent":
            if rules:
                groups.append((agents, rules))
                agents, rules = [], []
            agents.append(arg.lower())
        elif agents and key in ("allow", "disallow") and arg:
            path = arg.removesuffix("$")
            # Для robots.txt ? является частью URL, а не шаблоном на один символ.
            pattern = path.replace("[", "[[]").replace("?", "[?]")
            if not arg.endswith("$"):
                pattern += "*"
            rules.append((len(path.replace("*", "")), key == "allow", pattern))
    groups.append((agents, rules))
    return maps, {bot: ([r for a, r in groups if bot in a] or
                        [r for a, r in groups if "*" in a]) for bot in BOTS}


def blocked(rules, path):
    return not max(((length, allow) for group in rules for length, allow, pattern in group
                    if fnmatchcase(path, pattern)), default=(0, True))[1]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals, self.links, self.descriptions = [], set(), []
        self.tags = {"title": [], "h1": [], "script": []}
        self.active = None
        self.noindex = self.refresh = self.nofollow = False

    def handle_starttag(self, tag, attrs):
        attr = {k: (v or "").strip() for k, v in attrs}
        rel = attr.get("rel", "").lower().split()
        if tag in ("title", "h1") or (tag == "script" and attr.get("type", "").lower() == "application/ld+json"):
            self.active = tag
            self.tags[tag].append([])
        elif tag == "link" and "canonical" in rel:
            self.canonicals.append(attr.get("href"))
        elif tag == "a" and "nofollow" not in rel and attr.get("href"):
            self.links.add(attr["href"])
        elif tag == "meta":
            name, content = attr.get("name", "").lower(), attr.get("content", "")
            if name in ("robots", "yandex", "googlebot"):
                directives = set(re.split(r"[\s,]+", content.lower()))
                self.noindex |= bool(directives & {"noindex", "none"})
                self.nofollow |= bool(directives & {"nofollow", "none"})
            if name == "description":
                self.descriptions.append(content)
            if attr.get("http-equiv", "").lower() == "refresh":
                self.refresh = True

    def handle_data(self, data):
        if self.active:
            self.tags[self.active][-1].append(data)

    def handle_endtag(self, tag):
        if tag == self.active:
            self.active = None


def reject_constant(_):
    raise ValueError("JSON")


def verify_card(page, url, inn):
    entities = []
    try:
        for parts in page.tags["script"]:
            raw = json.loads("".join(parts), parse_constant=reject_constant)
            nodes = raw if isinstance(raw, list) else raw.get("@graph", [raw])
            if not isinstance(nodes, list) or not all(isinstance(obj, dict) for obj in nodes):
                return "invalid_json_ld"
            entities.extend(nodes)
    except (ValueError, AttributeError, RecursionError):
        return "invalid_json_ld"
    for kind, field, required in (("Organization", "taxID", inn), ("WebPage", "url", url),
                                  ("BreadcrumbList", "itemListElement", None)):
        rows = [e for e in entities if e.get("@type") == kind]
        if len(rows) != 1 or not rows[0].get(field):
            return "schema_" + kind
        if required and rows[0][field] != required:
            return "schema_" + field
    return None


def read_map(file):
    text = file.read_text(encoding="utf-8-sig")
    if re.search(r"<!DOCTYPE|<!ENTITY", text, re.I):
        raise ValueError("DTD")
    tree = ET.fromstring(text)
    if tree.tag != NS + "urlset" or not len(tree):
        raise ValueError("urlset")
    if any(row.tag != NS + "url" or len(row.findall(NS + "loc")) != 1 for row in tree):
        raise ValueError("loc")
    return [row.findtext(NS + "loc").strip() for row in tree]


def audit(root=ROOT):
    root = Path(root).resolve()
    errors, warnings, maps = [], [], {}
    counts = dict(page=0, company=0, hub=0)
    links, titles, descriptions = {}, {}, {}

    def error(code, path):
        errors.append({"code": code, "path": path})

    try:
        declared, rules = robots((root / "robots.txt").read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError):
        error("missing_robots", "/robots.txt")
        declared, rules = set(), {}

    for name in MAPS:
        if ORIGIN + "/" + name not in declared:
            error("undeclared_map", "/" + name)
        try:
            locs = read_map(root / name)
        except (OSError, ValueError, ET.ParseError):
            error("unreadable_map", "/" + name)
            maps[name] = None
            continue
        maps[name] = len(locs)
        for url in locs:
            path = url.removeprefix(ORIGIN)
            if path == url or not PAGE.fullmatch(path) or re.search(r"\d{12}|[a-f0-9]{32}", path):
                error("invalid_location", "/" + name)
                continue
            if path in links:
                error("duplicate_url", path)
                continue
            links[path] = set()
            card = CARD.fullmatch(path)
            counts["company" if card else "hub" if path.startswith("/company/") else "page"] += 1
            for bot, spec in rules.items():
                if blocked(spec, path):
                    error("blocked_" + ("all" if bot == "*" else bot), path)
            file = (root / path.lstrip("/") / ("index.html" if path.endswith("/") else "")).resolve()
            if not file.is_relative_to(root) or path.startswith(("/deploy/", "/tests/")):
                error("unavailable_page", path)
                continue
            page = Page()
            try:
                page.feed(file.read_text(encoding="utf-8-sig"))
                page.close()
            except (OSError, UnicodeError, AssertionError, ValueError):
                error("unreadable_page", path)
                continue
            if page.noindex:
                error("noindex", path)
            if page.refresh:
                error("meta_refresh", path)
            if page.canonicals != [url]:
                error("canonical", path)
            for tag in ("title", "h1"):
                values = page.tags[tag]
                if len(values) != 1 or not "".join(values[0]).strip():
                    error(tag, path)
                elif tag == "title":
                    titles.setdefault(" ".join("".join(values[0]).lower().split()), []).append(path)
            if len(page.descriptions) == 1 and page.descriptions[0]:
                descriptions.setdefault(" ".join(page.descriptions[0].lower().split()), []).append(path)
            else:
                warnings.append({"code": "description", "path": path})
            if card:
                issue = verify_card(page, url, card[1])
                if issue:
                    error(issue, path)
            if not page.nofollow:
                for href in page.links:
                    try:
                        dest = urljoin(url, href).partition("#")[0]
                    except ValueError:
                        continue
                    if dest.startswith(ORIGIN + "/"):
                        links[path].add(dest[len(ORIGIN):])

    if "/" not in links:
        error("missing_home", "/")
    reached, pending = set(), {"/"} & links.keys()
    while pending:
        path = pending.pop()
        reached.add(path)
        pending.update((links[path] & links.keys()) - reached)
    for path in sorted(links.keys() - reached):
        warnings.append({"code": "no_internal_path", "path": path})
    for code, values in (("duplicate_title", titles), ("duplicate_description", descriptions)):
        for paths in values.values():
            if len(paths) > 1:
                warnings.extend({"code": code, "path": path} for path in paths)
    return {"version": 1, "technical_ok": not errors, "sitemaps": maps, "unique_urls": len(links),
            "by_type": counts, "reachable": len(reached), "errors": errors,
            "warnings": warnings, "search_metrics": None}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    result = audit(parser.parse_args().root)
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(0 if result["technical_ok"] else 1)
