"""From site root: python -B tests/smoke_invoice_edition.py. Chromium + Python Playwright, no network."""
from pathlib import Path
import shutil
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
sample = 'Счёт № 10 от 14.12.2026\nБИК 000000000, р/с 40702810000000000008\n Итого 12 200 руб., в т.ч. НДС 22% 2200 руб.'
test_inn = 'ИНН 0012345673\n'

def local(route):
    req = route.request
    url = urlsplit(req.url)
    path = (root / url.path.lstrip('/')).resolve()
    if url.path.endswith('/'):
        path = path / 'index.html'
    if (url.hostname != 'deloskop.ru' or req.method != 'GET' or not path.is_relative_to(root)
            or path.suffix not in {'.js','.css','.woff2','.html','.svg','.webp'} or not path.is_file()):
        return route.abort()
    route.fulfill(path=path)

def check(browser, width):
    ctx = browser.new_context(offline=True,service_workers='block',viewport={'width':width,'height':845},reduced_motion='reduce')
    ctx.route('**/*',local)
    page = ctx.new_page()
    page.set_default_timeout(4000)
    # No real registration or supplier calls. A manually resolved promise imitates a delayed reply.
    page.add_init_script("""window.checkCount=0; window.fetch = (url) => new Promise((ok,fail) => {
        if (String(url).includes('/api/check?')) {
            window.checkCount++;
            window.done = () => ok({ok:true,status:200,json:async()=>({company:{name_short:'УЧЕБНЫЙ_ОТВЕТ'},risk_level:'low'})});
            window.rejected = () => fail(new Error('offline'));
        } else fail(new Error('offline'));
    });""")
    page.goto('https://deloskop.ru/proverit-schet/')
    page.add_style_tag(content='* {scroll-behavior:auto!important}')
    field,go,out = [page.locator('#'+n) for n in ('txt','go','out')]
    def press():
        go.evaluate('(n)=>n.click()')
    field.fill(sample)
    press()
    assert out.is_visible() and '12 200' in ' '.join(out.inner_text().split())
    field.fill('новый')
    press()
    assert out.is_hidden() and not out.text_content(), 'старый счёт после замены'
    assert field.evaluate('n=>n.labels.length') > 0
    for finish in ['done','rejected']:
        field.fill(test_inn+sample)
        press()
        page.wait_for_function('!!window.done')
        assert go.is_disabled()
        field.fill('исправлено')
        page.evaluate('f=>{window[f]();delete window.done}',finish)
        assert go.is_enabled() and out.is_hidden() and not page.locator('#msg').text_content()
    field.fill(test_inn+sample)
    press()
    page.evaluate('window.done()')
    assert go.is_enabled() and 'УЧЕБНЫЙ_ОТВЕТ' in out.inner_text()
    file = page.locator('#file')
    restore = page.get_by_role('button',name='Вернуть предыдущий текст',include_hidden=True)
    image = dict(name='test.png',mimeType='image/png',buffer=b'')
    file.set_input_files(image)
    assert restore.is_visible() and out.is_hidden() and not out.text_content()
    before = page.evaluate('window.checkCount')
    restore.click()
    assert field.input_value()==test_inn+sample and restore.is_hidden() and out.is_hidden()
    assert field.evaluate('n=>n===document.activeElement') and page.evaluate('window.checkCount')==before
    # A rejected PDF must not bring back the previous verdict or start another check.
    press()
    page.evaluate("""() => {window.pdfjsLib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.reject(new Error('bad pdf'))})}}""")
    file.set_input_files(dict(name='broken.pdf',mimeType='application/pdf',buffer=b'bad'))
    restore.click()
    page.evaluate('window.done()')
    assert field.input_value()==test_inn+sample and go.is_enabled() and not out.text_content()
    assert page.evaluate('window.checkCount')==before+1 and out.is_hidden()
    file.set_input_files(dict(name='short.txt',mimeType='text/plain',buffer=b'abc'))
    restore.wait_for(state='visible')
    field.fill('')
    assert restore.is_hidden()
    file.set_input_files(image)
    assert restore.is_hidden() and not field.input_value()
    field.fill(sample)
    file.set_input_files(dict(name='other.txt',mimeType='text/plain',buffer=b'no invoice in this document'))
    restore.wait_for(state='visible')
    field.fill('ручной ввод')
    assert restore.is_hidden()
    page.evaluate("()=>{window.originalText=File.prototype.text; File.prototype.text=()=>new Promise(r=>{window.finishFile=r})}")
    file.set_input_files(dict(name='test.txt',mimeType='text/plain',buffer=sample.encode()))
    assert out.is_hidden() and go.is_disabled()
    field.fill('ручной ввод')
    page.evaluate('s=>{window.finishFile(s);File.prototype.text=window.originalText}',sample)
    assert field.input_value()=='ручной ввод' and go.is_enabled() and out.is_hidden()
    file.set_input_files(dict(name='test.txt',mimeType='text/plain',buffer=sample.encode()))
    out.wait_for(state='visible')
    file.set_input_files(image)
    assert out.is_hidden() and not field.input_value() and not out.text_content() and restore.is_hidden()
    page.locator('#smena-bylo').fill('БИК 000000000')
    page.locator('#smena-stalo').fill(test_inn+sample)
    page.locator('#smena-forma').evaluate('f=>f.requestSubmit()')
    assert 'Сравнение неполное' in page.locator('#smena-out').inner_text()
    page.locator('#smena-bylo').fill('')
    assert page.locator('#smena-out').is_hidden()
    print(width,'OK')
    ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (390,1366):
            check(browser,width)
        browser.close()
