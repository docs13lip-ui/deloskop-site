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
ROLES = {'ip': 'Для ИП', 'accountant': 'Бухгалтеру', 'director': 'Руководителю', 'lawyer': 'Юристу'}
# Разметка относится к статье. Общие разборы без специализации можно не помечать.
ACTIVITIES = {'retail': 'Розница', 'services': 'Услуги', 'supply': 'Поставки', 'procurement': 'Закупки'}
MARK = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1v17l-7-4.8-7 4.8v-17a1 1 0 0 1 1-1Z"/></svg>'
COVER = 'bez-karty'
FEATURED = ['patent-2027', 'bez-karty']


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
        if not all(x[f].strip() for f in ('kind', 'source', 'fact', 'risk', 'comment', 'title', 'audience')) or x['topic'] not in TOPICS:
            raise ValueError(k)
        if not isinstance(x['roles'], list) or not x['roles'] or any(r not in ROLES for r in x['roles']):
            raise ValueError(k)
        activities = x.get('activities', [])
        if (not isinstance(activities, list) or any(a not in ACTIVITIES for a in activities)
                or len(activities) != len(set(activities))):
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


def fees():
    def field(name, label, unit, hint=''):
        return f"""<label>{label}<span><input id="{name}" type="text" inputmode="decimal" autocomplete="off" maxlength="24" placeholder="{hint}" aria-describedby="fee-warning">{unit}</span></label>"""
    return f"""<section id="fees" aria-labelledby="fees-title" hidden>
<div class="fees-top"><h4 id="fees-title">Расходы за месяц</h4>
<button type="button" id="fee-example">Пример</button>
<button type="button" id="fee-clear" hidden>Очистить</button></div>
<p id="fee-demo" hidden>Условный пример. Замените цифры на свои.</p>
{field('turnover','Оборот, который сравниваем','₽','Например, 100 000')}
<div class="fee-pair">{field('card-rate','По карте','%')}{field('qr-rate','По QR через СБП','%')}</div>
<details><summary>Постоянные расходы за месяц</summary>
<p>Например, аренда терминала или плата за обслуживание.</p>
<div class="fee-pair">{field('card-extra','По карте','₽','0')}{field('qr-extra','По QR','₽','0')}</div>
</details>
<div role="status" aria-atomic="true">
<p id="fee-warning" hidden></p>
<div id="fee-output" hidden>
<div class="fee-pair"><span>Карта <b id="fee-card-total"></b></span><span>QR <b id="fee-qr-total"></b></span></div>
<strong id="fee-conclusion"></strong></div></div>
<p class="fee-note">Сравниваем один и тот же оборот по двум тарифам. Считаем процент за месяц и добавляем постоянные расходы. Лимиты и округление каждой операции не учитываем. Суммы остаются в вашем браузере.</p>
</section>"""


def yuan():
    def field(name, label, unit, value):
        return f"""<label>{label}<span><input id="yuan-{name}" type="text" inputmode="decimal" autocomplete="off" maxlength="20" value="{value}" aria-describedby="yuan-warning">{unit}</span></label>"""
    return f"""<section id="yuan" aria-labelledby="yuan-title" hidden>
<div class="fees-top"><h4 id="yuan-title">Сравните цены</h4>
<button type="button" id="yuan-reset">Вернуть пример</button></div>
<p class="fee-note">Пример по курсу ЦБ на 12 декабря 2026 года. Для своей сделки введите курс вручную.</p>
<div class="fee-pair">
{field('amount','Первый поставщик','CNY','10 000')}
{field('offer','Второй поставщик','₽','125 000')}
{field('rate','Курс за юань','₽','12,3578')}
{field('extra','Надбавка к курсу','%','2')}
</div>
<div role="status" aria-atomic="true">
<p id="yuan-warning" hidden></p>
<div id="yuan-output" hidden>
<strong id="yuan-result"></strong>
<p id="yuan-total"></p><p id="yuan-limit"></p>
</div></div>
<p class="fee-note">Налоги и доставка одинаковы. Итог округляем один раз до копеек. Расчёт остаётся в браузере.</p>
</section>"""


def story(x, first):
    action = ('<a class="tool" href="%s">%s →</a>' % (h(x['tool']), h(x['action']))) if x.get('tool') else ''
    label = 'Дело в Делоскопе' if x['url'].startswith('/') else h(x['source'])
    return f"""<article class="story" id="{x['id']}" data-topic="{h(x['topic'])}" data-roles="{' '.join(x['roles'])}" data-activities="{' '.join(x.get('activities', []))}" tabindex="-1" aria-labelledby="{x['id']}-title">
<div class="story-meta"><strong>{h(x['topic'])}</strong><time datetime="{x['date']}">{data_ru(x['date'])}</time>
<button type="button" class="save" aria-describedby="save-hint" aria-pressed="false" aria-label="Сохранить материал «{h(x['title'])}»" hidden>{MARK}<span>Сохранить</span></button></div>
<h3 id="{x['id']}-title"><a href="#{x['id']}">{h(x['title'])}</a></h3>
<p class="audience"><b>Кому важно</b> · {h(x['audience'])}</p>
<p class="fact">{h(x['fact'])}</p>
{fees() if x['id'] == 'bez-karty' else yuan() if x['id'] == 'cena-v-yuanyah' else ''}
<details class="advice"{' open' if first else ''}>
<summary><img alt="" width="22" height="22" src="/favicon.svg">Разбор Делоскопа</summary>
<div class="news-comment">
<p><b>В чём риск</b> {h(x['risk'])}</p>
<p><b>Что делать</b> {h(x['comment'])}</p>{action}
</div></details>
<div class="story-bottom"><span>{h(x['kind'])}</span><a class="source" href="{h(x['url'])}">{label} →</a></div>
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
    top = top.replace('/css/zhurnal.css','/novosti/style.css?v=4').replace('</head>', '''<link rel="alternate" type="application/rss+xml" title="Деловая лента — Делоскоп" href="/novosti/rss.xml">
<script src="/novosti/yuan.js" defer></script>
<script src="/novosti/fees.js" defer></script>
<script src="/novosti/feed.js?v=4" defer></script>
<script src="/novosti/goals.js" defer></script>
</head>''')
    cover = next(x for x in rows if x['id'] == COVER)
    buttons = ''.join('<button type="button" data-filter="%s" aria-pressed="%s">%s</button>' %
                      (h(t), 'false' if t else 'true', h(t or 'Все темы')) for t in ['', *TOPICS])
    options = ''.join(f'<option value="{h(t)}">{h(t)}</option>' for t in TOPICS)
    roles = ''.join(f'<option value="{key}">{label}</option>' for key, label in ROLES.items())
    activities = ''.join(f'<option value="{key}">{label}</option>' for key, label in ACTIVITIES.items()
                         if any(key in row.get('activities', []) for row in rows))
    page_body = f"""
<main id="main" class="desk">
{kroshki_html(nav)}
<header class="desk-title"><h1>{NAME}</h1>
<nav aria-label="Разделы ленты"><a href="/zhurnal/">Журнал</a><a href="#comments">Разборы</a><a href="#cbr">Банк России</a><a href="#sources">Источники</a><a href="/novosti/rss.xml" aria-label="RSS комментариев Делоскопа"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="13" r="2" fill="currentColor"/><path d="M1 7a8 8 0 0 1 8 8M1 2a13 13 0 0 1 13 13" fill="none" stroke="currentColor" stroke-width="2"/></svg> RSS</a></nav></header>
<div class="headlines">
<a class="cover" href="#{cover['id']}">
<span class="cover-tag">Выбор редакции · {data_ru(cover['date'])}</span>
<strong>{h(cover['title'])}</strong><span class="cover-more"><span id="cover-action">Читать разбор</span> <span aria-hidden="true">→</span></span>
</a>
<div class="quotes" aria-label="Показатели Банка России" role="region">
<div class="quote-heading"><h2>Банк России</h2><a href="https://www.cbr.ru/" aria-label="Открыть сайт Банка России">ЦБ РФ →</a></div>
<a class="key" href="https://www.cbr.ru/hd_base/KeyRate/"><span>Ключевая ставка<small id="key-date">По данным ЦБ</small></span><b id="key-value">—</b></a>
<div class="fx">{''.join(f'<div><span>{cur}</span><b id="rate-{cur}">—</b></div>' for cur in ['USD','EUR','CNY'])}</div>
<a href="https://www.cbr.ru/currency_base/daily/" id="fx-date">Курсы ЦБ в рублях за единицу →</a>
</div></div>
<div class="desk-grid">
<section id="comments" aria-labelledby="comments-title">
<div class="feed-heading"><h2 id="comments-title">Разборы</h2>
<button type="button" id="saved-filter" aria-pressed="false" hidden>{MARK} Сохранённые <span id="saved-count">0</span></button></div>
<div id="news-filters" hidden>
<div class="finder">
<label class="desk-search"><span>Поиск в разборах</span><input id="news-search" type="search" maxlength="80" placeholder="Патент или 115-ФЗ" autocomplete="off"></label>
<select id="role-filter" aria-label="Вид деятельности или роль" title="Выберите вид деятельности или роль" autocomplete="off">
<option value="">Для всех</option>
<optgroup label="Вид деятельности">{activities}</optgroup>
<optgroup label="Роль">{roles}</optgroup>
</select>
<select id="topic-filter" aria-label="Тема разбора" autocomplete="off"><option value="">Все темы</option>{options}</select>
</div>
<div class="topics" role="group" aria-label="Тема разбора">{buttons}</div>
<div class="filter-feedback"><p class="feed-status" role="status" id="results"></p>
<button type="button" id="clear" hidden>Сбросить</button></div>
<div id="broaden" role="group" aria-label="Что оставить в фильтре" hidden>
<button type="button" id="keep-role"></button>
<button type="button" id="keep-topic"></button>
</div>
<span id="save-hint" hidden>Закладки хранятся только в этом браузере.</span>
<p id="save-note" role="status" hidden></p>
</div>
<div id="stories">{''.join(story(x, i == 0) for i,x in enumerate(rows))}</div>
<button type="button" class="more" id="more" hidden>Ещё материалы</button>

</section>
<aside aria-labelledby="cbr-title" id="cbr">
<h2 id="cbr-title">Сообщения ЦБ</h2>
<p class="small" id="fresh" role="status">Новости и пресс-релизы Банка России без редакционного комментария.</p>
<ol id="official"></ol>
<button type="button" id="more-cbr" class="more" hidden>Ещё сообщения</button>
<a class="to-cbr" href="https://www.cbr.ru/press/">Пресс-служба Банка России →</a>
</aside>
</div>
<section id="sources" aria-labelledby="sources-title">
<div class="source-heading"><h2 id="sources-title">Где проверить информацию</h2>
<label class="desk-search" hidden><span>Поиск по источникам</span><input id="source-search" type="search" maxlength="80" placeholder="Например, ФНС" autocomplete="off"></label></div>
<p>Здесь собраны ссылки на ведомства, реестры и издания. Сайт автоматически получает сообщения, ставку и курсы Банка России. Дата в разборе относится к публикации источника или судебному разбору Делоскопа.</p>
<div id="source-result" role="status" hidden></div>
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
        text = f"{data_ru(x['date'])} · {x['source']}. {x['fact']}\n\nКому важно — {x['audience']}. В чём риск — {x['risk']}\n\nКомментарий Делоскопа. {x['comment']}\n\n{urljoin(BASE,x['url'])}"
        for k, v in [('title',x['title']), ('link',link), ('guid',link), ('category',x['topic']), ('description',h(text))]:
            ET.SubElement(item, k).text = v
    ET.indent(root)
    return ET.tostring(root, encoding='unicode', xml_declaration=True) + '\n'


def home(rows):
    cards = []
    # Первая позиция обновляется с лентой, две другие — выбор редакции.
    for id_ in list(dict.fromkeys([rows[0]['id'], *FEATURED, *(x['id'] for x in rows)]))[:3]:
        x = next(x for x in rows if x['id'] == id_)
        cards.append(f'<a href="/novosti/#{id_}"><span>{h(x["topic"])} · {data_ru(x["date"])}</span><b>{h(x["title"])}</b></a>')
    block = ('<!--novosti--><aside class="digest" aria-labelledby="digest-title">'
             '<div class="digest-head"><h2 id="digest-title">Новости бизнеса</h2><a href="/novosti/">Все новости →</a></div>'
             '<div class="digest-cards">' + ''.join(cards) + '</div>'
             '<div class="digest-foot"><a href="/zhurnal/">Читать журнал Делоскопа →</a></div></aside><!--/novosti-->')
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
