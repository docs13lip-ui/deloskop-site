"""Offline regression for search on /novosti/. Run from a project checkout.
python -B tests/check_news_aliases.py [path-to-site]
Requires Python Playwright and either Chromium on PATH or Playwright's browser.
"""
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright


def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
    src = root / 'novosti'
    html = (src / 'index.html').read_text(encoding='utf-8')
    code = (src / 'feed.js').read_text(encoding='utf-8')
    url = 'https://reader.test/novosti/'

    def offline(route):
        if route.request.url == url:
            route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html)
        elif route.request.url.split('?')[0] == url + 'feed.js':
            route.fulfill(status=200, content_type='application/javascript; charset=utf-8', body=code)
        else:
            route.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            page = browser.new_page(service_workers='block', locale='ru-RU')
            page.set_default_timeout(4000)
            page.route('**/*', offline)
            page.goto(url)
            field = page.locator('#news-search')
            cards = page.locator('#stories .story:visible')

            def search(term):
                field.fill(term)
                return cards.evaluate_all('rows => rows.map(row => row.id)')

            for variants in [('115-ФЗ', '115ФЗ', '115 ФЗ', '115‑ФЗ', '115 - ФЗ'),
                             ('юань', 'юани', 'юаней', 'CNY')]:
                expected = search(variants[0])
                assert expected, f'No control result for {variants[0]}'
                for variant in variants[1:]:
                    found = search(variant)
                    assert found == expected, f'{variant!r} gave {found}, expected {expected}'
            assert 'cena-v-yuanyah' in search('курс юаня')
            assert 'cena-v-yuanyah' in search('курс CNY')
            assert not search('115ФЗ0')
            assert not search('CNYabcd')
            assert search('НДС')
            print('PASS. News search aliases, combined query and negative controls.')
        finally:
            browser.close()


if __name__ == '__main__':
    main()
