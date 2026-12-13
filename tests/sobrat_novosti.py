"""Деловая лента. Правим только проверенные карточки в tests/novosti.json.
python3 -B tests/sobrat_novosti.py && python3 -B tests/sobrat_shapku.py
Кандидаты из povestka.py и автоматические сообщения ЦБ сюда не попадают.
"""
from datetime import date
from html import escape as h
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

import sobrat_zhurnal as journal
import sobrat_shapku as shell
from sobrat_praktika import kroshki_html, kroshki_ld, data_ru

ROOT = Path(__file__).resolve().parents[1]
PATH = '/novosti/'
BASE = 'https://deloskop.ru' + PATH
NAME = 'Деловая лента'
TOPICS = ['Платежи', 'Банки и 115-ФЗ', 'Налоги', 'Контрагенты', 'Экономика']
COVER = 'podpiski'
FEATURED = ['patent-2027', 'grafik-bankov', 'audit-kontrol']


def read(file):
    return json.loads((ROOT / 'tests' / file).read_text(encoding='utf-8'))


def validate(rows, sources):
    seen = set()
    for s in sources:
        u = urlsplit(s['url'])
        if u.scheme != 'https' or u.netloc != u.hostname or s['url'] in seen:
            raise ValueError(s['name'])
        seen.add(s['url'])
    ids = set()
    for x in rows:
        k = x['id']
        if not re.fullmatch('[a-z][a-z0-9-]+', k) or k in ids or x['url'] in seen:
            raise ValueError(k)
        ids.add(k)
        seen.add(x['url'])
        date.fromisoformat(x['date'])
        if not all(x[f].strip() for f in ('kind', 'source', 'fact', 'comment', 'title')) or x['topic'] not in TOPICS:
            raise ValueError(k)
        for link in (x['url'], x.get('tool')):
            if not link:
                continue
            u = urlsplit(link)
            if link.startswith('/') and not u.netloc and '..' not in link:
                page = ROOT / u.path.lstrip('/')
                if not (page / 'index.html' if page.is_dir() else page).is_file():
                    raise ValueError(link)
            elif u.scheme != 'https' or u.netloc != u.hostname or link == x.get('tool'):
                raise ValueError(link)


def story(x):
    action = ('<a href="%s">%s →</a>' % (h(x['tool']), h(x['action']))) if x.get('tool') else ''
    label = 'Открыть разбор' if x['url'].startswith('/') else 'Источник'
    return f"""<article class="story" id="{x['id']}" data-topic="{h(x['topic'])}" tabindex="-1">
<div class="story-meta"><strong>{h(x['topic'])}</strong><time datetime="{x['date']}">{data_ru(x['date'])}</time><span>{h(x['kind'])}</span></div>
<h3><a href="#{x['id']}">{h(x['title'])}</a></h3>
<p>{h(x['fact'])}</p>
<div class="news-comment"><b><img alt="" width="20" height="20" src="/favicon.svg">Комментарий Делоскопа</b><p>{h(x['comment'])}</p></div>
<div class="story-bottom"><a class="source" href="{h(x['url'])}">{label} · {h(x['source'])} →</a>{action}</div>
</article>"""


def catalogue(sources):
    groups = []
    for group in dict.fromkeys(s['group'] for s in sources):
        links = [f'<a href="{h(s["url"])}"><b>{h(s["name"])} →</b><span>{h(s["use"])}</span></a>'
                 for s in sources if s['group'] == group]
        groups.append('<details><summary>%s <small>%d</small></summary><div>%s</div></details>' %
                      (h(group), len(links), ''.join(links)))
    return '\n'.join(groups)


def page(rows, sources):
    title = 'Финансовые новости для бизнеса и комментарии Делоскопа'
    desc = ('Новости для ИП и компаний о платежах, налогах, банках и проверке контрагентов. '
            'Курсы валют, ключевая ставка, ссылки на источники и комментарии Делоскопа.')
    nav = [('Главная', '/'), (NAME, PATH)]
    ld = [kroshki_ld(nav), {'@context': 'https://schema.org', '@type': 'CollectionPage',
          'url': BASE, 'name': title, 'inLanguage': 'ru-RU', 'description': desc,
          'mainEntity': {'@type': 'ItemList', 'itemListElement': [
              {'@type': 'ListItem', 'position': i + 1, 'name': x['title'], 'url': BASE + '#' + x['id']}
              for i, x in enumerate(rows)]}}]
    top = journal.golova(title, desc, PATH, ld, False).replace('content="article"', 'content="website"')
    top = top.replace('/css/zhurnal.css','/novosti/style.css').replace('</head>', '''<link rel="alternate" type="application/rss+xml" title="Деловая лента — Делоскоп" href="/novosti/rss.xml">
<script src="/novosti/feed.js" defer></script>
</head>''')
    cover = next(x for x in rows if x['id'] == COVER)
    buttons = ''.join('<button type="button" data-filter="%s" aria-pressed="%s">%s</button>' %
                      (h(t), 'false' if t else 'true', h(t or 'Все темы')) for t in ['', *TOPICS])
    page_body = f"""
<main id="main" class="desk">
{kroshki_html(nav)}
<header class="desk-title"><h1>{NAME}</h1>
<nav aria-label="Разделы ленты"><a href="#cbr">Сообщения ЦБ</a><a href="#sources">Источники</a><a href="/novosti/rss.xml" aria-label="RSS комментариев Делоскопа"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="13" r="2" fill="currentColor"/><path d="M1 7a8 8 0 0 1 8 8M1 2a13 13 0 0 1 13 13" fill="none" stroke="currentColor" stroke-width="2"/></svg> RSS</a></nav></header>
<div class="headlines">
<a class="cover" href="#{cover['id']}">
<span class="cover-tag">Выбор редакции · {data_ru(cover['date'])}</span>
<strong>{h(cover['title'])}</strong><span class="cover-more">Читать разбор <span aria-hidden="true">→</span></span>
</a>
<div class="quotes" aria-label="Показатели Банка России" role="region">
<div class="quote-heading"><h2>Банк России</h2><a href="https://www.cbr.ru/" aria-label="Открыть сайт Банка России">ЦБ РФ →</a></div>
<a class="key" href="https://www.cbr.ru/hd_base/KeyRate/"><span>Ключевая ставка<small id="key-date">По данным ЦБ</small></span><b id="key-value">—</b></a>
<div class="fx">{''.join(f'<div><span>{cur}</span><b id="rate-{cur}">—</b></div>' for cur in ['USD','EUR','CNY'])}</div>
<a href="https://www.cbr.ru/currency_base/daily/" id="fx-date">Курсы ЦБ в рублях за единицу →</a>
</div></div>
<div class="desk-grid">
<section id="comments" aria-labelledby="comments-title">
<div class="feed-heading"><h2 id="comments-title">С комментарием Делоскопа</h2>
<label class="desk-search" hidden><span>Поиск в разборах</span><input id="news-search" type="search" maxlength="80" placeholder="Тема или источник" autocomplete="off"></label></div>
<div class="topics" role="group" aria-label="Фильтр разборов" hidden>{buttons}</div>
<p class="feed-status" role="status" id="results"></p>
<div id="stories">{''.join(story(x) for x in rows)}</div>
<button type="button" class="more" id="more" hidden>Ещё материалы</button>
<button type="button" class="more" id="clear" hidden>Сбросить фильтры</button>
</section>
<aside aria-labelledby="cbr-title" id="cbr">
<h2 id="cbr-title">Сообщения ЦБ</h2>
<p class="small" id="fresh" role="status">Новости и пресс-релизы Банка России без редакционного комментария.</p>
<ol id="official"></ol>
<button type="button" id="more-cbr" class="more" hidden>Ещё сообщения</button>
<a class="to-cbr" href="https://www.cbr.ru/press/">Пресс-служба Банка России →</a>
</aside>
</div>
<section id="sources" aria-labelledby="sources-title"><h2 id="sources-title">Где проверить информацию</h2>
<p>Прямые ссылки на ведомства, реестры и деловые издания. Автоматически загружаем только сообщения, ставку и курсы Банка России. В карточках выше дата относится к публикации источника. Для судебных разборов это дата выхода материала Делоскопа.</p>
{catalogue(sources)}
<p>Для решения по сделке проверьте документы и действующую редакцию нормы. Сообщение о проекте или заявление должностного лица само по себе правил не меняет.</p>
</section>
</main>
</body>
</html>
"""
    r = shell.rekv_sajta()
    return journal.gotovo(top + page_body, r, shell.podval_html(r), shell.shapka_html())


def rss(rows):
    # Дата материала в источнике отличается от момента появления комментария.
    # GUID постоянный, pubDate не имитируем временем сборки или заголовком из чужого RSS.
    root = ET.Element('rss', version='2.0')
    feed = ET.SubElement(root, 'channel')
    for k, v in [('title', NAME + ' — Делоскоп'), ('link', BASE), ('language','ru-RU'),
                 ('description','Новости для бизнеса с комментариями Делоскопа')]:
        ET.SubElement(feed, k).text = v
    for x in rows:
        item = ET.SubElement(feed, 'item')
        link = BASE + '#' + x['id']
        text = f"{data_ru(x['date'])} · {x['source']}. {x['fact']}\n\nКомментарий Делоскопа. {x['comment']}\n\n{urljoin(BASE,x['url'])}"
        for k, v in [('title',x['title']), ('link',link), ('guid',link), ('category',x['topic']), ('description',h(text))]:
            ET.SubElement(item, k).text = v
    ET.indent(root)
    return ET.tostring(root, encoding='unicode', xml_declaration=True) + '\n'


def home(rows):
    cards = []
    for id_ in FEATURED:
        x = next(x for x in rows if x['id'] == id_)
        cards.append(f'<a href="/novosti/#{id_}"><span>{h(x["topic"])} · {data_ru(x["date"])}</span><b>{h(x["title"])}</b></a>')
    block = ('<!--novosti--><aside class="digest" aria-labelledby="digest-title"><div class="wrap">'
             '<div class="digest-head"><h2 id="digest-title">Деловая лента</h2><a href="/novosti/">Все материалы →</a></div>'
             '<div class="digest-cards">' + ''.join(cards) + '</div></div></aside><!--/novosti-->')
    text = (ROOT / 'index.html').read_text(encoding='utf-8')
    if text.count('<!--novosti-->') != 1:
        raise ValueError('Ожидался один блок ленты на главной')
    return re.sub('<!--novosti-->.*?<!--/novosti-->',lambda m: journal.tipograf(block),text,flags=re.S)


def main():
    rows = sorted(read('novosti.json'), key=lambda x:x['date'], reverse=True)
    sources = read('novosti_sources.json')
    validate(rows, sources)
    for name, result in [('novosti/index.html',page(rows, sources)), ('novosti/rss.xml',rss(rows)), ('index.html',home(rows))]:
        file = ROOT / name
        if not file.exists() or file.read_text(encoding='utf-8') != result:
            if '--check' in sys.argv:
                raise SystemExit('Нужна сборка ' + name)
            file.write_text(result, encoding='utf-8')


if __name__ == '__main__':
    main()
