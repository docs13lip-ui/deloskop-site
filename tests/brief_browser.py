"""Офлайн-проверка собранной главной. python tests/brief_browser.py [путь к сайту]"""
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
FIRST, SECOND = '0000000018', '0000000025'
NAMES = {FIRST: 'ООО «Маяк Пример»', SECOND: 'ООО «Второй пример»'}


def answer(inn):
    company = dict(inn=inn, name_short=NAMES[inn], kind='LEGAL', status='ACTIVE', reg_date='2016-03-01')
    data = dict(company=company, checked_at='2026-12-15T11:00:00+03:00', risk_level='low', signals=[], dossier={})
    if inn == FIRST:
        data.update(indeks=58, risk_level='medium', signals=[
            dict(status='bad', title='Задолженность по налогам', detail='412 000 ₽',
                 source='Открытые данные ФНС', as_of='2026-11-25'),
            dict(status='warn', title='Руководитель сменился недавно', detail='Два месяца назад',
                 source='ЕГРЮЛ ФНС', as_of='2026-12-15')])
    return data


def check(browser, width):
    mobile = width < 500
    ctx = browser.new_context(offline=True, service_workers='block', reduced_motion='reduce',
                              viewport={'width': width, 'height': 850}, is_mobile=mobile, has_touch=mobile)
    ctx.add_init_script("localStorage.dlk_cookies=JSON.stringify({v:'need', t:Date.now()})")
    calls, errors, delayed = [], [], []

    def serve(route):
        req = route.request
        u = urlsplit(req.url)
        if u.hostname == 'deloskop.ru':
            key = u.path.lstrip('/') or 'index.html'
            p = (ROOT / key).resolve()
            if key.startswith(('js/', 'css/', 'data/', 'img/', 'fonts/')) or key in (
                    'index.html', 'obnovleniya-verh.json', 'obnovleniya.js', 'tarify/tarify.json', 'indeks/metodika-v1.json'):
                if p.is_relative_to(ROOT) and p.is_file():
                    return route.fulfill(path=p)
        if u.hostname != 'api.deloskop.ru':
            return route.abort()
        h = {'access-control-allow-origin': 'https://deloskop.ru', 'access-control-allow-credentials': 'true',
             'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type'}
        if req.method == 'OPTIONS':
            return route.fulfill(headers=h, status=204)
        if u.path == '/api/check':
            inn = parse_qs(u.query).get('q', [''])[0]
            calls.append(inn)
            if inn not in NAMES:
                return route.abort()
            if inn == SECOND:
                if calls.count(SECOND) in (1, 4):
                    delayed.append((route, h))
                    return
                if calls.count(SECOND) == 2:
                    return route.fulfill(headers=h, status=503, json={})
            return route.fulfill(headers=h, json=answer(inn))
        return route.fulfill(headers=h, json={})

    ctx.route('**/*', serve)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('https://deloskop.ru/')
    report = page.locator('.report.ot')
    brief = report.locator('.brief > .brief__main')
    toggle = report.locator('.brief__toggle')
    header, body = report.locator('.ot-hd'), report.locator('.ot-body')

    def switch(full, trigger=toggle):
        if mobile:
            trigger.tap()
        else:
            trigger.click()
        expect(toggle).to_have_attribute('aria-expanded', 'true' if full else 'false')
        for block, shown in ((brief, not full), (header, full), (body, full)):
            if shown:
                expect(block).to_be_visible()
            else:
                expect(block).to_be_hidden()
        expect(report.locator('.ot-act')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    for inn in (FIRST, SECOND):
        field = page.locator('#inn')
        field.fill(inn)
        field.press('Enter')
        if inn == SECOND:
            # Ни во время запроса, ни после отказа не должны остаться чужие цифры или кнопки.
            pending = page.locator('.report[aria-busy=true]')
            expect(pending).to_be_visible()
            expect(pending.locator('.company')).to_be_hidden()
            expect(page.locator('.report .ot-act')).to_have_count(0)
            expect(pending).not_to_contain_text(NAMES[FIRST])
            route, h = delayed.pop()
            route.fulfill(headers=h, status=503, json={})
            retry = page.locator('#note .note-povtor')
            expect(retry).to_be_visible(timeout=7000)
            expect(page.locator('.report')).not_to_contain_text(NAMES[FIRST])
            expect(page.locator('.report .ot-act')).to_have_count(0)
            expect(field).to_have_value(SECOND)
            retry.click()
        expect(brief).to_contain_text(NAMES[inn])
        expect(brief).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        expect(header).to_be_hidden()
        expect(body).to_be_hidden()
        expect(report.locator('.ot-act')).to_be_visible()
        expect(report.locator('.brief__coverage')).to_be_visible()
        score = report.locator('.brief__score')
        if inn == FIRST:
            expect(brief.locator('.brief__facts')).to_contain_text(re.compile(r'412\s*000'))
            expect(score).to_contain_text(re.compile(r'58\s*/\s*99'))
        else:
            expect(report).not_to_contain_text(NAMES[FIRST])
            expect(brief).not_to_contain_text(re.compile(r'412\s*000'))
            expect(score).not_to_contain_text(re.compile(r'\d+\s*/\s*99'))
        switch(True)
        expect(header).to_contain_text(NAMES[inn])
        switch(False)
        page.emulate_media(media='print')
        expect(header).to_be_visible()
        expect(body).to_be_visible()
        expect(brief).to_be_hidden()
        page.emulate_media(media='screen')
        expect(brief).to_be_visible()
        docs = brief.locator('.brief__docs')
        if inn == FIRST and report.locator('.usl details').count():
            expect(docs).to_be_visible()
            switch(True, docs)
            expect(report.locator('.usl details').first).to_have_attribute('open', '')
            switch(False)
        switch(True)
        if inn == SECOND:
            switch(False)
    assert calls == [FIRST, SECOND, SECOND, SECOND], calls
    page.go_back()
    expect(brief).to_contain_text(NAMES[FIRST])
    expect(page.locator('.report[aria-busy]')).to_have_count(0)
    field.fill(SECOND)
    field.press('Enter')
    expect(page.locator('.report[aria-busy]')).to_be_visible()
    page.go_back()
    expect(page.locator('.report[aria-busy]')).to_have_count(0)
    expect(page.locator('.report.ex .company')).to_be_visible()
    delayed.pop()[0].abort()
    expect(page.locator('#note .zh-ist__wave')).to_have_count(0)
    assert calls[-2:] == [FIRST, SECOND] and not errors, (calls, errors)
    ctx.close()
    print(f'{width}px OK: кратко, полностью, печать, смена компании.')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=shutil.which('chromium'),
            args=['--disable-webgl', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            for size in (390, 1340):
                check(browser, size)
        finally:
            browser.close()
