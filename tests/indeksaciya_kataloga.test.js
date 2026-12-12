// Входит в стандартный node --test. Офлайн, без ключей и обращений к поисковикам.
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('Поиск. Проверяем каждую страницу обеих карт, включая доступ по внутренним ссылкам', () => {
  const report = JSON.parse(execFileSync('python3', ['-B','tests/audit_indeksacii.py'], {cwd:root,encoding:'utf8'}));
  assert.equal(report.technical_ok, true);
  assert.deepEqual(report.errors, []);
  assert.ok(report.unique_urls > 0);
  assert.equal(report.unique_urls, report.reachable, JSON.stringify(report.warnings.slice(0, 5)));
  assert.equal(report.unique_urls, Object.values(report.sitemaps).reduce((a,b) => a+b, 0));
  assert.equal(report.search_metrics, null);
  console.log('Доступно по внутренним ссылкам',report.reachable,'Карточек',report.by_type.company,
    'Предупреждений',report.warnings.length);
});
test('Поиск. Правила индексации и продвижение URL из очереди, сводка ФНС на искусственных данных', () => {
  for (const name of ['test_audit_indeksacii', 'test_indexnow_promotion', 'test_statistika_regionov'])
    execFileSync('python3', ['-B','tests/'+name+'.py'], {cwd:root,stdio:'pipe'});
});
