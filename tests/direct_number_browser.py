"""Офлайн-тест собранного сайта. Проверяются HTML, поиск и отчёт на синтетических ответах."""
import json
import re
import shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://deloskop.ru'
KEY = 'reg-' + 'A' * 22
INN, IP = '0000000018', '000000000184'
OGRN = '120000000000' + str(120000000000 % 11 % 10)
OGRNIP = '32000000000001' + str(32000000000001 % 13 % 10)


def assets():
    """В заглушку передаются только два HTML и публичные стили/скрипты. Выхода в сеть нет."""
    pages = {'/': 'index.html', '/novosti/': 'novosti/index.html', '/js/shapka.js': 'js/shapka.js'}
    files = {url: (ROOT / src).read_text(encoding='utf-8') for url, src in pages.items()}
    for url in re.findall(r'/(?:css|js)/b/[a-z0-9-]+\.[0-9a-f]{10}\.(?:js|css)', ''.join(files.values())):
        files[url] = (ROOT / url[1:]).read_text(encoding='utf-8')
    return files


def scenario(browser, files, width):
    mobile = width < 500
    context = browser.new_context(offline=True, service_workers='block', reduced_motion='reduce',
                                  viewport={'width': width, 'height': 850}, has_touch=mobile, is_mobile=mobile)
    calls, checks, errors, unexpected = [], [], [], []
    code, report_code = 200, 409

    def serve(route):
        req = route.request
        parts = urlparse(req.url)
        path = parts.path
        if parts.hostname == 'deloskop.ru' and path in files:
            mime = 'text/javascript' if path.endswith('.js') else 'text/css' if path.endswith('.css') else 'text/html'
            return route.fulfill(body=files[path], content_type=mime + '; charset=utf-8')
        if path.startswith('/data/'):
            return route.fulfill(json={})
        if parts.hostname != 'api.deloskop.ru':
            return route.abort()
        h = {'access-control-allow-origin': BASE, 'access-control-allow-credentials': 'true',
             'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type'}
        if req.method == 'OPTIONS':
            return route.fulfill(headers=h, status=204)
        if path == '/api/poisk/nomer':
            number = json.loads(req.post_data)
            calls.append((number, req.method, parts.query, req.headers.get('referer')))
            return route.fulfill(headers=h, status=code, json={'key': KEY, 'title': 'Тестовый пример',
                'kind': 'LEGAL' if number == OGRN else 'INDIVIDUAL', 'status': 'ACTIVE', 'date': '2024-01-02'})
        if path == '/api/check':
            checks.append(parts.query)
            data = {'company': {'name_short': 'Тестовый пример', 'status': 'ACTIVE', 'kind': 'INDIVIDUAL',
                    'inn': IP, 'ogrn': OGRNIP, 'reg_date': '2024-01-02'}, 'signals': [], 'dossier': {}}
            return route.fulfill(headers=h, status=report_code, json=data if report_code == 200 else {})
        if path in ('/api/poisk', '/api/suggest', '/api/client-error') or KEY in req.url or IP in req.url:
            unexpected.append(path)
        return route.fulfill(headers=h, json={})

    context.route('**/*', serve)
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror', lambda e: errors.append(type(e).__name__))
    page.goto(BASE + '/')
    field = page.locator('#inn')
    submit = page.locator('#check button[type=submit]')
    results = page.locator('#sugg')

    def hit(target):
        target.tap() if mobile else target.click()

    field.fill('ИП '+ IP + ', тел. 01')
    page.wait_for_timeout(350)
    hit(submit)
    page.wait_for_timeout(350)
    assert not calls and not checks and not unexpected, 'Подсказки или проверка при смешанном вводе ИП'
    field.fill("ИП " + IP)
    page.wait_for_timeout(350)  # больше задержки подсказок в 250 мс
    assert not calls and not checks and not unexpected, 'Запрос при наборе номера'
    hit(submit)
    expect(results).to_contain_text('Открыть отчёт')
    page.wait_for_timeout(300)  # больше старого таймера blur в 150 мс
    expect(results).to_be_visible(timeout=500)
    assert calls == [(IP, 'POST', '', None)] and not checks
    assert IP not in results.inner_text() and KEY not in results.inner_text()
    hit(results.get_by_role('option'))
    expect(page.locator('#note')).to_contain_text('Регистрация не совпала')
    assert checks == ['q=' + KEY] and page.url == BASE + '/'
    code = 409
    field.fill(IP + '0')
    field.press('Enter')
    assert len(calls) == 1 and len(checks) == 1
    field.fill(IP)
    field.press('Enter')
    expect(results).to_contain_text('Введите ОГРНИП')
    assert len(checks) == 1
    code = 503
    field.fill(OGRNIP)
    field.press('Enter')
    expect(results).to_contain_text('временно недоступен')
    assert len(checks) == 1
    code = 200
    field.fill(OGRN)
    field.press('Enter')
    expect(results).to_contain_text('Тестовый пример')
    field.press('Escape')
    hit(submit)
    expect(results).to_be_visible()
    expect(results).to_contain_text('Открыть отчёт')
    assert len(checks) == 1, 'Нельзя запускать отчёт по скрытой строке'
    report_code = 424
    hit(results.get_by_role('option'))
    expect(page.locator('#note')).to_contain_text('Статус в поиске и карточке различается. Сверьте статус по свежей выписке.')
    assert checks == ['q=' + KEY, 'q=' + KEY]
    report_code = 409
    field.fill(INN)
    field.press('Enter')
    page.wait_for_timeout(250)
    assert checks[-1] == 'q=' + INN
    # Отложенная выдача на уже полученном синтетическом ответе.
    report_code = 200
    field.evaluate("""(node, text) => {
        const d = new DataTransfer();d.setData('text/plain',text);
        node.dispatchEvent(new ClipboardEvent('paste',{cancelable:true,bubbles:true,clipboardData:d}));
    }""", "ИНН"+"\n"+IP)
    expect(field).to_have_value(IP)
    page.evaluate("""() => {
        const send = window.fetch;
        window.fetch = (...args) => {
            const response = send(...args);
            if (!String(args[0]).includes('/api/check?')) return response;
            return response.then(r=>new Promise(resolve=>{window.finishReport=()=>resolve(r)}));
        };
    }""")
    field.press('Enter')
    expect(results).to_contain_text('Открыть отчёт')
    hit(results.get_by_role('option'))
    page.wait_for_function('typeof window.finishReport==="function"')
    before = len(calls)
    field.press('Enter')
    field.press('Enter')
    page.wait_for_timeout(250)
    assert len(calls) == before and len(checks) == 4, 'Повторный ввод во время сборки отчёта'
    field.fill(OGRN)
    field.press('Enter')
    expect(results).to_contain_text('Тестовый пример')
    page.evaluate('() => window.finishReport()')
    page.wait_for_timeout(250)
    expect(field).to_have_value(OGRN)
    expect(page.locator('#note')).not_to_contain_text('Готово')
    expect(page.locator('.report').first).not_to_contain_text(IP)
    assert not page.locator('.report[aria-busy]').count()
    page.goto(BASE + '/novosti/')
    hit(page.locator('[data-poisk-knopka]').first)
    modal = page.locator('dialog.pso[open] input')
    modal.fill('ИП Тестовый ИНН '+IP+' ОГРНИП '+OGRNIP)
    page.wait_for_timeout(350)
    modal.press('Enter')
    page.wait_for_timeout(300)
    assert len(checks) == 4 and page.url == BASE + '/novosti/'
    modal.fill('ОГРН ИП: ' + OGRNIP)
    modal.press('Enter')
    wait = page.locator('#pso-l')
    expect(wait).to_contain_text('Открыть отчёт')
    assert len(checks) == 4 and OGRNIP not in wait.inner_text()
    assert calls[-1] == (OGRNIP, 'POST', '', None)
    report_code = 200
    if mobile:
        hit(wait.get_by_role('option'))
    else:
        modal.press('Enter')
    expect(page.locator('#note')).to_contain_text('Готово')
    expect(page.locator('.report').first).to_contain_text('Тестовый пример')
    assert page.url == BASE + '/' and checks == ['q=' + KEY, 'q=' + KEY, 'q=' + INN, 'q=' + KEY, 'q=' + KEY]
    assert not page.evaluate('() => location.hash || window.regId')
    assert not unexpected and not errors, (unexpected, errors)
    assert all(v[1:] == ('POST', '', None) for v in calls)
    context.close()
    print(f'{width}px OK: кнопка, выбор, закрытие, отказ, ИНН, ОГРН, ОГРНИП, окно, отчёт.')


if __name__ == '__main__':
    data = assets()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=shutil.which('chromium'),
            args=['--disable-webgl', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            for width in (1340, 390):
                scenario(browser, data, width)
        finally:
            browser.close()
