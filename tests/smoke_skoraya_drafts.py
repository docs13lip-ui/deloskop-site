"""Run python -B tests/smoke_skoraya_drafts.py [path-to-site] with Playwright + Chromium.
The actual HTML and JS are served locally by interception, all remote requests are blocked.
"""
from pathlib import Path
import shutil
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

URL = 'https://test.invalid/skoraya-115-fz/'
KEY = 'deloskop.skoraya.v1'
NOTE = 'Мои условия: доставка до склада по договору № 77.'
MVK = 'В межведомственную комиссию при Банке России'
CB = 'В Банк России'
ZEDIT = MVK + '\n\n' + NOTE


def check_browser(browser, width, root):
    errors = []
    failed = []

    def check(cond, name):
        if not cond:
            failed.append(name)

    def local_only(route):
        req = route.request
        uri = urlsplit(req.url)
        path = uri.path.strip('/') + ('/index.html' if uri.path.endswith('/') else '')
        if req.method == 'GET' and uri.hostname == 'test.invalid' and path in (
            'skoraya-115-fz/index.html', 'skoraya-115-fz/engine.js', 'skoraya-115-fz/app.js',
            'js/istochniki.js', 'js/imya.js'
        ) and (root / path).is_file():
            return route.fulfill(path=root / path)
        return route.abort()

    ctx = browser.new_context(viewport=dict(width=width, height=860), service_workers='block',
                              locale='ru-RU', timezone_id='Europe/Moscow', reduced_motion='reduce',
                              has_touch=width < 700, is_mobile=width < 700)
    try:
        ctx.route('**/*', local_only)
        p = ctx.new_page()
        p.set_default_timeout(3700)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto(URL)
        p.add_style_tag(content='* {scroll-behavior:auto!important}')

        def press(selector):
            p.locator(selector).press('Enter')

        def choose(scenario):
            press('[data-sc=' + scenario + ']')

        def show():
            press('#go')
            p.locator('#letter').wait_for(state='visible')

        def current():
            return p.locator('#letter').input_value()

        def edit(text):
            p.locator('#letter').fill(text)

        def read_word():
            with p.expect_download() as ev:
                press('#dl')
            return ev.value.path().read_text(encoding='utf-8-sig')

        choose('zapros')
        show()
        check('Ответ на запрос' in current(), 'initial letter')
        edit(NOTE)
        choose('zapros')
        show()
        check(current() == NOTE, 'same selection retains user edits')
        edit(NOTE)
        choose('zsk')
        check(not p.locator('#out').is_visible(), 'old plan hidden when situation changes')
        show()
        check(current().startswith(MVK), 'correct first recipient')
        edit(ZEDIT)
        p.select_option('#zskBank', 'net_mer')
        check(current().startswith(CB) and MVK not in current(), 'CB draft excludes MVK')
        doc = read_word()
        check(CB in doc and MVK not in doc, 'Word uses current recipient')
        edit(CB + '\n\nВторой пример.')
        p.select_option('#zskBank', 'mery')
        check(current() == ZEDIT, 'restore MVK edits')
        p.reload()
        show()
        check(current() == ZEDIT, 'same after reload')
        p.select_option('#zskBank', 'net_mer')
        check('Второй пример' in current(), 'restore CB edits after reload')
        if p.locator('#rebuild').is_visible():
            press('#rebuild')
            check(current().startswith(CB) and 'Второй пример' not in current(), 'reset only current draft')
        p.select_option('#zskBank', 'mery')
        check(current() == ZEDIT, 'rebuild keeps other drafts')
        choose('zapros')
        show()
        check(current() == NOTE, 'restore first scenario edits')
        edit('')
        show()
        check(current() == '', 'empty draft preserved')
        legacy = dict(sc='zapros', letter=NOTE, letterEdited=True)
        p.evaluate('([k,v])=>localStorage.setItem(k,JSON.stringify(v))', [KEY, legacy])
        p.goto(URL + '?s=zsk')
        show()
        check(current().startswith(MVK) and NOTE not in current(), 'deep link never adopts legacy draft')
        choose('zapros')
        show()
        check(current() == NOTE, 'legacy edits survive')
        for sc in ('otkaz', 'unknown', 'rastorzhenie', 'dbo'):
            choose(sc)
            show()
            check(current() and NOTE not in current(), 'independent ' + sc)
        with p.expect_navigation():
            press('#reset')
        check(p.evaluate('(k)=>localStorage.getItem(k)', KEY) is None, 'erase all')
        check(not errors, 'page errors')
        print(str(width) + 'px', 'FAILED: ' + ', '.join(failed) if failed else 'PASS')
        return failed
    finally:
        ctx.close()


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
    with sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('chromium-browser'))
        try:
            failures = [check_browser(browser, w, root) for w in (390, 1366)]
            if any(failures):
                raise SystemExit(1)
        finally:
            browser.close()
