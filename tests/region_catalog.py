"""Offline regression for /company/#po-regionam, from repository root.
Run python tests/region_catalog.py (requires playwright and Chromium)."""
import mimetypes
import shutil
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def serve(route):
    url = urlsplit(route.request.url)
    path = Path(url.path.lstrip('/'))
    if url.path.endswith('/'):
        path = path / 'index.html'
    if (url.netloc != 'deloskop.ru' or '..' in path.parts or
            route.request.method != 'GET' or not path.is_file() or
            path.suffix not in {'.js', '.css', '.html', '.woff2', '.svg', '.png', '.webp'}):
        return route.abort()
    route.fulfill(path=path, content_type=mimetypes.guess_type(path.name)[0])


def verify(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 820}, service_workers='block')
    page.route('**/*', serve)
    page.goto('https://deloskop.ru/company/#po-regionam')
    page.set_default_timeout(3000)
    locate = page.locator
    locate('#kr-region').wait_for()
    assert locate('#po-regionam ~ * li > a').count()
    assert locate('#po-regionam ~ * li > span:first-child').count() == 0
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    locate('#kr-sector').select_option(label='Торговля')
    locate('#kr-compare').select_option(label='Санкт-Петербург')
    options = locate('#po-regionam ~ * li > button')
    assert options.count()
    for button in options.all():
        name = button.text_content().strip()
        button.evaluate("b => {const d = b.closest('details'); if (d) d.open = true;}")
        button.press('Enter')
        assert locate('#kr-name').inner_text() == name, (name, locate('#kr-name').inner_text(), locate('#kr-list-title').inner_text())
        assert locate('#kr-list-title').evaluate('n=>document.activeElement===n')
        while locate('#kr-more').is_visible():
            locate('#kr-more').evaluate('b=>b.click()')
        expected = locate('.co-sec[id^="o-"] .co-sos--cols > li .caption').evaluate_all(
            '(items, name) => items.filter(e=>e.dataset.region===name).length', name)
        assert locate('#kr-links a').count() == expected, name
        if not expected:
            assert locate('#kr-index-note').is_visible()
        locate('#kr-results .kr-index-link').press('Enter')
        assert button.evaluate('n => document.activeElement===n')
        assert locate('#kr-sector option:checked').inner_text() == 'Торговля'
        assert locate('#kr-compare option:checked').inner_text() == 'Санкт-Петербург'
    print(width, options.count(), 'OK')
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (390, 1440):
            verify(browser, width)
        browser.close()
