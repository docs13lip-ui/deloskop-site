// nastoyashij-404-v2 ([Ночные запуски] 01.10.2026): сервер сайта для Dockerfile-приложения Timeweb.
// 1) Статические проверки deploy/nginx.conf, Dockerfile, .dockerignore — всегда.
// 2) Если на машине есть nginx (на ubuntu-latest в GitHub он предустановлен; путь можно задать NGINX_BIN) —
//    поднимаем его на копии конфига с root = репозиторий и проверяем ответы: 404, 301, 302, 200, заголовки.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const KOREN = path.join(__dirname, '..');
const CONF = fs.readFileSync(path.join(KOREN, 'deploy/nginx.conf'), 'utf8');
// domeny-301-v1: делоскоп.рф, дело-скоп.рф (punycode), deloscop.ru, deloscop.online, deloskop.online
const ZERKALA = ['xn--d1acpdpbhn.xn--p1ai', 'xn----gtbdvdscip.xn--p1ai', 'deloscop.ru', 'deloscop.online', 'deloskop.online'];
const DOCKERFILE = fs.readFileSync(path.join(KOREN, 'Dockerfile'), 'utf8');
const ZAGOLOVKI = fs.readFileSync(path.join(KOREN, 'deploy/zagolovki.conf'), 'utf8');
const ZAGOLOVKI_V_OBRAZE = '/etc/nginx/deloskop/zagolovki.conf';
const HSTS = 'max-age=31536000';
const IGNORE = fs.readFileSync(path.join(KOREN, '.dockerignore'), 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));

test('конфиг: настоящая 404 и никакого «все адреса → главная»', () => {
  assert.match(CONF, /^\s*error_page 404 \/404\.html;/m);
  assert.doesNotMatch(CONF, /try_files[^;]*\/index\.html/, 'SPA-фолбэк на index.html вернул бы мягкую 404');
  assert.match(CONF, /location \/ \{\s*try_files \$uri \$uri\/ =404;/);
  assert.match(CONF, /absolute_redirect off;/, 'TLS снимает Timeweb — редиректы без схемы и порта');
});

test('Dockerfile: порт = listen, конфиг в conf.d, проверка nginx -t при сборке', () => {
  const expose = /^EXPOSE (\d+)/m.exec(DOCKERFILE);
  assert.ok(expose, 'Timeweb требует EXPOSE');
  assert.match(CONF, new RegExp('listen ' + expose[1] + ' default_server;'));
  assert.match(DOCKERFILE, /COPY deploy\/nginx\.conf \/etc\/nginx\/conf\.d\/default\.conf/);
  assert.match(DOCKERFILE, /nginx -t/);
  assert.match(DOCKERFILE, /^FROM nginx:\d+\.\d+-alpine$/m, 'версия образа закреплена');
  assert.match(DOCKERFILE, /gzip -9 -n -c "\$1" > "\$1\.gz"/, 'vizual-v3.0b: сжатые копии при сборке образа');
  assert.match(CONF, /^\s*gzip_static on;/m, 'и сервер их отдаёт');
  // szhatie-proxied-v1: за балансировщиком запрос проксированный — без этих двух строк сжатия на живом нет
  assert.match(CONF, /^\s*gzip_proxied any;/m, 'сжимаем и проксированные запросы (заголовок Via)');
  assert.match(CONF, /^\s*gzip_http_version 1\.0;/m, 'сжимаем и запросы по HTTP/1.0 от балансировщика');
});

test('.dockerignore: служебное и данные карточек не попадают на сайт', () => {
  for (const p of ['.git', '.github', 'tests', '**/*.py', '**/*.jsonl', '**/*.md']) assert.ok(IGNORE.includes(p), p);
  // всё, что нужно сайту, — не исключено
  for (const p of ['index.html', '404.html', 'css', 'js', 'fonts', 'robots.txt', 'sitemap.xml', 'obnovleniya.json']) {
    assert.ok(fs.existsSync(path.join(KOREN, p)), p + ' есть в репозитории');
    assert.ok(!IGNORE.includes(p), p + ' не исключён');
  }
});

test('короткие адреса из скрипта мягкой 404 перенесены в сервер', () => {
  const idx = fs.readFileSync(path.join(KOREN, 'index.html'), 'utf8');
  const m = /a=\{([^}]*)\}/.exec(idx);
  assert.ok(m, 'карта коротких адресов в index.html');
  for (const [, ot, kuda] of m[1].matchAll(/'([^']+)':'([^']+)'/g)) {
    assert.ok(CONF.replace(/[ \t]+/g, ' ').includes(`location = ${ot} { return 301 ${kuda}$is_args$args; }`), ot);
  }
  assert.ok(CONF.includes('return 302 /?inn=$1;'), '/company/ИНН без страницы → проверка по ИНН');
});

function najtiNginx() {
  const kandidaty = [process.env.NGINX_BIN, '/usr/sbin/nginx', '/usr/local/sbin/nginx', '/usr/local/nginx/sbin/nginx'].filter(Boolean);
  for (const k of kandidaty) if (fs.existsSync(k)) return k;
  const w = spawnSync('sh', ['-c', 'command -v nginx'], { encoding: 'utf8' });
  return w.status === 0 && w.stdout.trim() ? w.stdout.trim() : null;
}
function mimeTypes(bin) {
  const v = spawnSync(bin, ['-V'], { encoding: 'utf8' });
  const out = (v.stdout || '') + (v.stderr || '');
  const cp = /--conf-path=(\S+)/.exec(out);
  const pref = /--prefix=(\S+)/.exec(out);
  const kand = [cp && path.join(path.dirname(cp[1]), 'mime.types'), pref && path.join(pref[1], 'conf/mime.types'), '/etc/nginx/mime.types'];
  return kand.find(k => k && fs.existsSync(k)) || null;
}
// szhatie-proxied-v1: запрос так, как его шлёт балансировщик, — HTTP/1.0 и заголовок Via (http.request умеет только 1.1)
function zaprosKakBalansirovshchik(port, put, versiya = '1.0') {
  return new Promise((ok, ne) => {
    const s = require('net').connect(port, '127.0.0.1', () => {
      s.write(`GET ${put} HTTP/${versiya}\r\nHost: 127.0.0.1\r\nAccept-Encoding: gzip\r\nVia: ${versiya} balansirovshchik\r\nConnection: close\r\n\r\n`);
    });
    let vse = Buffer.alloc(0);
    s.on('data', c => { vse = Buffer.concat([vse, c]); });
    s.on('end', () => {
      const i = vse.indexOf('\r\n\r\n');
      const shapka = vse.slice(0, i).toString('latin1').toLowerCase();
      ok({ kod: Number((/^http\/\d\.\d (\d+)/.exec(shapka) || [])[1]), szhato: /\ncontent-encoding: gzip/.test(shapka),
        kuskami: /\ntransfer-encoding: chunked/.test(shapka), telo: vse.slice(i + 4) });
    });
    s.on('error', ne);
  });
}
function zapros(port, put, metod = 'GET', host, extra = {}) {
  return new Promise((ok, ne) => {
    const headers = { 'Accept-Encoding': 'gzip', ...extra };
    if (host) headers.Host = host;
    const r = http.request({ host: '127.0.0.1', port, path: encodeURI(put), method: metod, headers }, res => {
      let telo = Buffer.alloc(0);
      res.on('data', c => { telo = Buffer.concat([telo, c]); });
      res.on('end', () => ok({ kod: res.statusCode, h: res.headers, telo }));
    });
    r.on('error', ne); r.end();
  });
}

test('серверная волна: фиксированный адрес, TLS и отдельная карта в robots.txt', () => {
  assert.match(CONF, /proxy_pass https:\/\/api\.deloskop\.ru\/api\/kartochki\/\$volna_path;/);
  for (const setting of ['proxy_ssl_verify on;', 'proxy_ssl_name api.deloskop.ru;', 'proxy_ssl_server_name on;',
    'proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;', 'proxy_pass_request_headers off;',
    'proxy_pass_request_body off;', 'proxy_hide_header Set-Cookie;']) assert.ok(CONF.includes(setting), setting);
  assert.match(DOCKERFILE, /NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1/);
  assert.match(DOCKERFILE, /resolver \$\{NGINX_LOCAL_RESOLVERS\}/);
  const robots = fs.readFileSync(path.join(KOREN, 'robots.txt'), 'utf8');
  assert.match(robots, /^Sitemap: https:\/\/deloskop\.ru\/sitemap-volna\.xml$/m);
});

const BIN = najtiNginx();
const MIME = BIN && mimeTypes(BIN);

test('живой nginx: коды ответов и заголовки', { skip: !(BIN && MIME) && 'nginx не найден — проверены только файлы' }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deloskop-nginx-'));
  // Подменяем только адрес назначения. Ни CDN, ни боевой API в тесте не участвуют.
  const prob = [];
  const stub = http.createServer((req, res) => {
    prob.push({url: req.url, method: req.method, headers: req.headers});
    if (req.url.startsWith('/api/kartochki/sitemap.xml')) {
      res.writeHead(200, {'Content-Type': 'application/xml'});
      res.end('<sitemapindex>' + [1,2].map(n => '<sitemap><loc>https://api.deloskop.ru/api/kartochki/sitemap.xml?n=' + n + '</loc></sitemap>').join('') + '</sitemapindex>');
    } else if (req.url === '/api/kartochki/stranica/0000000000-fixture') {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600'});
      res.end('<h1>fixture</h1>');
    } else if (req.url.endsWith('-old')) {
      res.writeHead(301, {Location:'https://deloskop.ru/company/0000000000-fixture/'});
      res.end();
    } else {
      res.writeHead(req.url.endsWith('-busy') ? 503 : 404, {'Set-Cookie':'fixture=1'});
      res.end('unavailable');
    }
  });
  await new Promise(resolve => stub.listen(0, '127.0.0.1', resolve));
  t.after(() => stub.close());
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = CONF.replace('listen 80 default_server;', `listen 127.0.0.1:${port} default_server;`).replace(/listen 80;/g, `listen 127.0.0.1:${port};`)
    .replace('https://api.deloskop.ru/api/kartochki/$volna_path', 'http://127.0.0.1:' + stub.address().port + '/api/kartochki/$volna_path')
    .replace('/var/cache/nginx/kartochki', tmp + '/volna')
    .replace('root /usr/share/nginx/html;', `root ${KOREN};`)
    .split(ZAGOLOVKI_V_OBRAZE).join(path.join(KOREN, 'deploy/zagolovki.conf'));
  fs.writeFileSync(path.join(tmp, 'site.conf'), server);
  fs.writeFileSync(path.join(tmp, 'nginx.conf'), `daemon on; pid ${tmp}/nginx.pid; error_log ${tmp}/error.log;
events { worker_connections 64; }
http { include ${MIME}; default_type application/octet-stream; access_log off;
  client_body_temp_path ${tmp}/b; proxy_temp_path ${tmp}/p; fastcgi_temp_path ${tmp}/f; uwsgi_temp_path ${tmp}/u; scgi_temp_path ${tmp}/s;
  include ${tmp}/site.conf; }`);
  const proverka = spawnSync(BIN, ['-t', '-p', tmp, '-c', path.join(tmp, 'nginx.conf')], { encoding: 'utf8' });
  assert.strictEqual(proverka.status, 0, proverka.stderr);
  const pusk = spawnSync(BIN, ['-p', tmp, '-c', path.join(tmp, 'nginx.conf')], { encoding: 'utf8' });
  assert.strictEqual(pusk.status, 0, pusk.stderr);
  t.after(() => { spawnSync(BIN, ['-p', tmp, '-c', path.join(tmp, 'nginx.conf'), '-s', 'stop']); });
  for (let i = 0; i < 50; i++) { try { await zapros(port, '/robots.txt'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }

  const glavnaya = await zapros(port, '/');
  assert.strictEqual(glavnaya.kod, 200);
  assert.strictEqual(glavnaya.h['cache-control'], 'no-cache');
  assert.strictEqual(glavnaya.h['x-content-type-options'], 'nosniff');
  assert.strictEqual(glavnaya.h['content-encoding'], 'gzip');

  // szhatie-proxied-v1: то же самое, когда запрос пришёл через балансировщик (на живом 13.11 сжатия не было)
  for (const versiya of ['1.0', '1.1']) for (const put of ['/', '/css/ds.css', '/obnovleniya.json']) {
    const b = await zaprosKakBalansirovshchik(port, put, versiya);
    assert.strictEqual(b.kod, 200, `${put} по HTTP/${versiya} через балансировщик`);
    assert.ok(b.szhato, `${put}: ответ балансировщику (HTTP/${versiya}, Via) сжат`);
    if (!b.kuskami) assert.ok(require('zlib').gunzipSync(b.telo).length > b.telo.length, `${put}: тело распаковывается`);
  }

  const net = await zapros(port, '/net-takoj-stranicy-xyz/');
  assert.strictEqual(net.kod, 404, 'выдуманный адрес → 404');
  const telo404 = require('zlib').gunzipSync(net.telo).toString('utf8');
  assert.match(telo404, /Страница не найдена/);
  assert.doesNotMatch(telo404, /rel="canonical" href="https:\/\/deloskop\.ru\/"/, 'не главная');
  assert.strictEqual((await zapros(port, '/nalogi/net-takoj-stati/')).kod, 404);
  assert.strictEqual((await zapros(port, '/js/net-takogo.js')).kod, 404);
  assert.strictEqual((await zapros(port, '/fonts/net.woff2')).kod, 404);

  for (const p of ['/nalogi/', '/nalogi/dokumenty-kontragenta-po-summe-sdelki/', '/115-fz/', '/praktika/', '/tarify/', '/sitemap.xml', '/robots.txt', '/obnovleniya.json', '/404.html', '/css/shapka.css', '/js/shapka.js', '/favicon.svg', '/721cac83d28c340b1b944aebe5909900.txt', '/yandex_d591aeadaadcae21.html']) {
    assert.strictEqual((await zapros(port, p)).kod, 200, p);
  }
  assert.strictEqual((await zapros(port, '/404.html')).h['x-robots-tag'], 'noindex');
  assert.strictEqual((await zapros(port, '/favicon.svg')).h['cache-control'], 'public, max-age=2592000');

  // vizual-v3.0b: пакеты с отпечатком — год и immutable; несуществующий отпечаток — 404; страницы — no-cache
  const paket = (fs.readFileSync(path.join(KOREN, 'index.html'), 'utf8').match(/\/js\/b\/yadro\.[0-9a-f]{10}\.js/) || [])[0];
  assert.ok(paket, 'главная подключает пакет yadro');
  const pk = await zapros(port, paket);
  assert.strictEqual(pk.kod, 200);
  assert.strictEqual(pk.h['cache-control'], 'public, max-age=31536000, immutable');
  assert.strictEqual(pk.h['content-encoding'], 'gzip');
  assert.strictEqual((await zapros(port, '/js/b/yadro.0000000000.js')).kod, 404);
  assert.strictEqual((await zapros(port, '/js/shapka.js')).h['cache-control'], 'no-cache', 'исходники без отпечатка — переспрашивать');

  const bezSlesha = await zapros(port, '/nalogi');
  assert.strictEqual(bezSlesha.kod, 301);
  assert.strictEqual(bezSlesha.h.location, '/nalogi/', 'относительный адрес — без http:// и порта');

  const kab = await zapros(port, '/cabinet?x=1');
  assert.strictEqual(kab.kod, 301);
  assert.strictEqual(kab.h.location, '/cabinet.html?x=1');
  assert.strictEqual((await zapros(port, '/report/')).h.location, '/report.html');

  // vizual-v3.1a: адрес отчёта — главная без индексации; без слеша — 301; не ИНН — 404
  const ot = await zapros(port, '/otchet/7707083893/');
  assert.strictEqual(ot.kod, 200);
  assert.strictEqual(ot.h['x-robots-tag'], 'noindex');
  assert.strictEqual(ot.h['cache-control'], 'no-cache');
  assert.match(require('zlib').gunzipSync(ot.telo).toString('utf8'), /<link rel="canonical" href="https:\/\/deloskop\.ru\/">/);
  assert.strictEqual((await zapros(port, '/otchet/770708389312')).h.location, '/otchet/770708389312/');
  assert.strictEqual((await zapros(port, '/otchet/123/')).kod, 404);
  assert.strictEqual((await zapros(port, '/otchet/')).kod, 404);

  const komp = await zapros(port, '/company/7707083893/');
  assert.strictEqual(komp.kod, 302);
  assert.strictEqual(komp.h.location, '/?inn=7707083893');
  assert.strictEqual((await zapros(port, '/company/abc/')).kod, 404);
  const text = r => (r.h['content-encoding'] === 'gzip' ? require('zlib').gunzipSync(r.telo) : r.telo).toString();
  const start = prob.length, put = '/company/0000000000-fixture/';
  assert.strictEqual((await zapros(port, '/company/0250014334-elevator/')).kod, 200);
  assert.strictEqual((await zapros(port, put.slice(0,-1))).h.location, put);
  assert.strictEqual((await zapros(port, put, 'POST')).kod, 405);
  for (const invalid of ['/company/123456789012-ip/', '/company/0000000000-foo/bar/', '/company/0000000000-bad.name/']) {
    assert.strictEqual((await zapros(port, invalid)).kod, 404, invalid);
  }
  assert.strictEqual(prob.length, start, 'статика и неверные адреса не уходят в API');
  const html = await zapros(port, put + '?utm_source=fixture&n=5', 'GET', null,
    {Cookie:'fixture=1', Authorization:'fixture', 'X-Forwarded-For':'192.0.2.1', 'X-Real-IP':'192.0.2.1'});
  assert.strictEqual(html.kod, 200);
  assert.strictEqual(text(html), '<h1>fixture</h1>');
  const probe = prob.at(-1);
  assert.strictEqual(probe.url, '/api/kartochki/stranica/0000000000-fixture');
  assert.strictEqual(probe.method, 'GET');
  assert.strictEqual(probe.headers.host, 'api.deloskop.ru');
  for (const h of ['cookie', 'authorization', 'x-forwarded-for', 'x-real-ip']) assert.ok(!probe.headers[h], h);
  assert.strictEqual((await zapros(port, put, 'HEAD')).kod, 200);
  assert.strictEqual(prob.length, start + 1, 'повторный запрос — из кэша');
  assert.strictEqual((await zapros(port, '/company/0000000000-old/')).h.location, 'https://deloskop.ru' + put);
  assert.strictEqual((await zapros(port, '/company/0000000000-missing/')).kod, 404);
  const busy = await zapros(port, '/company/0000000000-busy/');
  assert.strictEqual(busy.kod, 503);
  assert.strictEqual(busy.h['set-cookie'], undefined);
  const sm = await zapros(port, '/sitemap-volna.xml');
  assert.strictEqual(sm.kod, 200);
  assert.strictEqual(prob.at(-1).url, '/api/kartochki/sitemap.xml');
  for (const n of [1,2]) assert.ok(text(sm).includes('https://deloskop.ru/sitemap-volna.xml?n=' + n));
  await zapros(port, '/sitemap-volna.xml?n=2&utm_source=fixture');
  assert.strictEqual(prob.at(-1).url, '/api/kartochki/sitemap.xml?n=2');
  await zapros(port, '/sitemap-volna.xml?n=2oops');
  assert.strictEqual(prob.at(-1).url, '/api/kartochki/sitemap.xml');

  for (const p of ['/tests/nginx.test.js', '/tests/kartochki.py', '/.github/workflows/indexnow.yml', '/.git/config', '/deploy/nginx.conf', '/.gitignore']) {
    assert.strictEqual((await zapros(port, p)).kod, 404, p);
  }
  assert.strictEqual((await zapros(port, '/', 'HEAD')).h.server, 'nginx', 'без номера версии');

  // www-301-v1: www — не второе зеркало, а один 301 на основной адрес с тем же путём и параметрами
  for (const [put, kuda] of [['/', 'https://deloskop.ru/'], ['/nalogi/', 'https://deloskop.ru/nalogi/'], ['/tarify/?ot=www&x=1', 'https://deloskop.ru/tarify/?ot=www&x=1'],
    ['/company/7707083893/', 'https://deloskop.ru/company/7707083893/'], ['/net-takoj-stranicy/', 'https://deloskop.ru/net-takoj-stranicy/']]) {
    for (const host of ['www.deloskop.ru', 'WWW.Deloskop.ru', 'www.deloskop.ru:443']) {
      const w = await zapros(port, put, 'GET', host);
      assert.strictEqual(w.kod, 301, `${host}${put} → 301`);
      assert.strictEqual(w.h.location, kuda, `${host}${put} → ${kuda}`);
    }
  }
  assert.strictEqual((await zapros(port, '/', 'HEAD', 'www.deloskop.ru')).h.server, 'nginx', 'www: без номера версии');
  // domeny-301-v1: пять дополнительных доменов и их www — тоже один 301 с тем же путём и параметрами
  for (const host of ZERKALA.concat(ZERKALA.map(h => 'www.' + h), ['XN--D1ACPDPBHN.XN--P1AI', 'deloscop.ru:443'])) {
    const w = await zapros(port, '/tarify/?ot=pechat&x=1', 'GET', host);
    assert.strictEqual(w.kod, 301, `${host} → 301`);
    assert.strictEqual(w.h.location, 'https://deloskop.ru/tarify/?ot=pechat&x=1', `${host} → тот же путь на основном адресе`);
    assert.strictEqual(w.h['strict-transport-security'], HSTS, `${host} → 301 с HSTS`);
  }
  // чужое имя (не наше) по-прежнему ловит основной сервер — правило не сужает default_server
  assert.strictEqual((await zapros(port, '/nalogi/', 'GET', 'deloskop.online.example')).kod, 200, 'похожее чужое имя — не наш редирект');
  // основной адрес и технический домен Timeweb — по-прежнему сайт, а не редирект (иначе петля)
  for (const host of ['deloskop.ru', 'deloskop-site-nginx.twc1.net', '127.0.0.1']) {
    assert.strictEqual((await zapros(port, '/nalogi/', 'GET', host)).kod, 200, host);
  }

  // hsts-v1: HSTS (и nosniff) — на каждом виде ответа: страница, пакет с отпечатком, картинка, манифест, отчёт, 404,
  // 301 без слеша, короткий адрес, 302 карточки, закрытое служебное, 301 с www
  const vidy = [['/', 200], [paket, 200], ['/favicon.svg', 200], ['/manifest.webmanifest', 200], ['/404.html', 200],
    ['/otchet/7707083893/', 200], ['/company/7707083893/', 302], ['/net-takoj-stranicy-xyz/', 404],
    ['/js/b/yadro.0000000000.js', 404], ['/nalogi', 301], ['/cabinet', 301], ['/tests/nginx.test.js', 404], ['/.git/config', 404]];
  for (const [put, kod] of vidy) {
    const r = await zapros(port, put);
    assert.strictEqual(r.kod, kod, put);
    assert.strictEqual(r.h['strict-transport-security'], HSTS, `${put} (${kod}): HSTS`);
    assert.strictEqual(r.h['x-content-type-options'], 'nosniff', `${put} (${kod}): nosniff`);
    assert.strictEqual(r.h['referrer-policy'], 'strict-origin-when-cross-origin', `${put} (${kod}): Referrer-Policy`);
  }
  const wwwH = await zapros(port, '/nalogi/', 'GET', 'www.deloskop.ru');
  assert.strictEqual(wwwH.kod, 301);
  assert.strictEqual(wwwH.h['strict-transport-security'], HSTS, 'www → 301 тоже с HSTS');

  // nginx-proverka-v1: тот же набор, которым Штаб и Ночные проверяют живой сайт после переезда
  // (deploy/proverka_zhivogo.js), — на локальном nginx должен быть весь ✓, включая каждый адрес обеих карт сайта.
  const { proverit } = require('../deploy/proverka_zhivogo.js');
  const itog = await proverit(`http://127.0.0.1:${port}`, { sitemap: true });
  const plohie = itog.filter(x => !x.ok).map(x => `${x.imya}: ${x.chto}`);
  assert.deepStrictEqual(plohie, [], 'проверка живого на локальном nginx');
  assert.ok(itog.length >= 14, 'все проверки на месте');
});

test('www-301-v1: www ведёт на основной адрес, основной сервер — по умолчанию', () => {
  const bloki = CONF.split(/^server \{/m).slice(1).map(b => b.split(/^\}/m)[0]); // тело блока без комментариев после него
  assert.strictEqual(bloki.length, 3, 'три сервера: www, дополнительные домены и основной');
  const www = bloki.find(b => /server_name www\.deloskop\.ru;/.test(b));
  assert.ok(www, 'отдельный сервер для www');
  assert.match(www, /return 301 https:\/\/deloskop\.ru\$request_uri;/, 'тот же путь и параметры, схема https');
  assert.doesNotMatch(www, /default_server/, 'www не должен ловить чужие имена');
  assert.match(www, /server_tokens off;/);
  const osn = bloki.find(b => /default_server/.test(b));
  assert.match(osn, /listen 80 default_server;/);
  assert.doesNotMatch(osn, /server_name [^;]*www/, 'основной сервер www не обслуживает');
  // проверка живого знает про www
  assert.match(fs.readFileSync(path.join(KOREN, 'deploy/proverka_zhivogo.js'), 'utf8'), /https:\/\/www\.deloskop\.ru/);
});

test('domeny-301-v1: пять дополнительных доменов и их www — 301 на https://deloskop.ru с тем же путём', () => {
  const bloki = CONF.split(/^server \{/m).slice(1).map(b => b.split(/^\}/m)[0]); // тело блока без комментариев после него
  const z = bloki.find(b => /xn--d1acpdpbhn\.xn--p1ai/.test(b));
  assert.ok(z, 'отдельный сервер для дополнительных доменов');
  const imena = /server_name ([^;]+);/.exec(z)[1].trim().split(/\s+/).sort();
  assert.deepStrictEqual(imena, ZERKALA.concat(ZERKALA.map(h => 'www.' + h)).sort(), 'ровно пять имён и их www');
  assert.match(z, /return 301 https:\/\/deloskop\.ru\$request_uri;/);
  assert.match(z, /include \/etc\/nginx\/deloskop\/zagolovki\.conf;/, 'HSTS и на 301');
  assert.match(z, /server_tokens off;/);
  assert.doesNotMatch(z, /default_server|deloskop\.ru[ ;]/, 'основного адреса в списке нет — иначе петля');
  // punycode = кириллица из решения владельца
  assert.strictEqual(require('url').domainToASCII('делоскоп.рф'), 'xn--d1acpdpbhn.xn--p1ai');
  assert.strictEqual(require('url').domainToASCII('дело-скоп.рф'), 'xn----gtbdvdscip.xn--p1ai');
  // основной сервер остаётся сервером по умолчанию и чужие имена не перечисляет
  const osn = bloki.find(b => /listen 80 default_server;/.test(b));
  assert.match(osn, /server_name _;/);
});

test('проверка живого: набор совпадает с конфигом (без nginx)', () => {
  const src = fs.readFileSync(path.join(KOREN, 'deploy/proverka_zhivogo.js'), 'utf8');
  // заголовки кэша в проверке = заголовки в deploy/nginx.conf
  for (const v of ['max-age=31536000', 'immutable', 'max-age=2592000', 'no-cache']) {
    assert.ok(CONF.includes(v), 'в конфиге: ' + v);
    assert.ok(src.includes(v), 'в проверке: ' + v);
  }
  // ключ IndexNow в проверке = файл ключа в корне
  const kl = /KLYUCH_INDEXNOW = '([0-9a-f]+)'/.exec(src)[1];
  assert.strictEqual(fs.readFileSync(path.join(KOREN, kl + '.txt'), 'utf8').trim(), kl);
  // в образ сайта скрипт не попадает: Dockerfile удаляет deploy/, nginx закрывает /deploy/
  assert.match(DOCKERFILE, /rm -rf \/usr\/share\/nginx\/html\/deploy/);
  assert.match(CONF, /\(\?:tests\|deploy\|\\\.github\)/);
  // запускается из CI без сети: только чтение, без записи и без внешних модулей
  assert.doesNotMatch(src, /require\('(?!node:)[a-z]/i, 'без сторонних модулей');
  assert.doesNotMatch(src, /method: ?'(POST|PUT|DELETE)'/);
});

test('hsts-v1: общие заголовки из одного файла — в каждом location со своими add_header', () => {
  // HSTS ровно такой, как решил Штаб 14.11: год, без includeSubDomains и preload (поддомены не сверены)
  assert.match(ZAGOLOVKI, /^add_header Strict-Transport-Security "max-age=31536000" always;$/m);
  assert.doesNotMatch(ZAGOLOVKI.replace(/#.*$/gm, ''), /includeSubDomains|preload/i);
  assert.match(ZAGOLOVKI, /^add_header X-Content-Type-Options "nosniff" always;$/m);
  assert.match(ZAGOLOVKI, /^add_header Referrer-Policy "strict-origin-when-cross-origin" always;$/m);
  // в самом конфиге эти заголовки не пишутся — только include (иначе разойдутся)
  assert.doesNotMatch(CONF, /add_header (?:Strict-Transport-Security|X-Content-Type-Options|Referrer-Policy)/);
  // каждый блок, где есть свой add_header, подключает файл: add_header из server в такой блок не наследуется
  const inc = `include ${ZAGOLOVKI_V_OBRAZE};`;
  const bloki = [];
  const stek = [];
  CONF.split('\n').forEach((ln, i) => {
    const t = ln.replace(/#.*$/, '').trim();
    if (/\{\s*$/.test(t)) stek.push({ shapka: t, stroki: [] });
    if (stek.length) stek[stek.length - 1].stroki.push(t);
    if (/\}\s*$/.test(t) && !/\{/.test(t)) bloki.push(stek.pop());
  });
  const sAdd = bloki.filter(b => b.stroki.some(t => t.startsWith('add_header ')));
  assert.ok(sAdd.length >= 7, 'блоки со своими заголовками найдены');
  for (const b of sAdd) assert.ok(b.stroki.includes(inc), `${b.shapka} — нет ${inc}`);
  // оба сервера подключают файл на своём уровне (ответы return 301/302/404 без своих add_header)
  for (const b of bloki.filter(b => b.shapka === 'server {')) assert.ok(b.stroki.includes(inc), 'server: нет include');
  assert.match(DOCKERFILE, /^COPY deploy\/zagolovki\.conf \/etc\/nginx\/deloskop\/zagolovki\.conf$/m, 'файл кладётся в образ до nginx -t');
  assert.ok(DOCKERFILE.indexOf('zagolovki.conf') < DOCKERFILE.indexOf('nginx -t'));
  assert.match(fs.readFileSync(path.join(KOREN, 'deploy/proverka_zhivogo.js'), 'utf8'), /strict-transport-security/, 'проверка живого знает про HSTS');
});
