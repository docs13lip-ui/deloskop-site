// Только учебные данные. node --test tests/sdelka_rekv.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/sdelka.js');
const r = {inn: '0000000018', bik: '040000000', acc: '40702' + '0'.repeat(14) + '9'};
const other = {inn: '0000000025', bik: '040001000', acc: '40702' + '0'.repeat(12) + '119'};
function text(x) { return 'ИНН ' + x.inn + ', БИК ' + x.bik + ', р/с ' + x.acc; }
function dossier() {
  return {rekvTekst: text(r), galki: {svereny: true, telefon: true, dogovor: true, docs: {card:true}}};
}
for (const key of Object.keys(r)) {
  for (const value of [other[key], '']) {
    test(key + (value ? ' изменён' : ' отсутствует') + ' — снять только связанные отметки', () => {
      const d = dossier(), next = text({...r, [key]:value});
      S.prinyatRekv(d, next);
      assert.deepEqual(d.galki, {svereny:false, telefon:false, dogovor:true, docs:{card:true}});
      S.prinyatRekv(d, next);
      S.prinyatRekv(d, text(r));
      assert.equal(d.rekvIst.length, 1);
      assert.deepEqual(d.rekvIst[0].polya, [key]);
      assert.equal(d.galki.svereny || d.galki.telefon, false);
    });
  }
}
test('копия с пробелами, повтор номера и корреспондентский счёт', () => {
  for (const sep of [' ', '\u00a0', '\u202f', '\u2009']) {
    const d = dossier();
    S.prinyatRekv(d, text(r).replace(/(\d{3})(?=\d)/g, '$1'+sep) + ', р/с '+r.acc+', к/с 301'+'0'.repeat(17));
    assert.deepEqual(d.galki, dossier().galki);
    assert.equal((d.rekvIst || []).length, 0);
  }
});
test('два разных номера — нет автоматического выбора и прежних отметок', () => {
  for (const pair of [[r.acc,other.acc],[other.acc,r.acc]]) {
    const d = dossier();
    S.prinyatRekv(d, text({...r,acc:pair.join(', р/с ')}));
    assert.equal(S.rekvizity(d.rekvTekst).vvod.acc,null);
    assert.equal(d.galki.telefon || d.galki.svereny,false);
  }
});
test('после новой сверки история сохраняется без текста счёта', () => {
  const d=dossier(), store=new Map();
  const ls={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  S.prinyatRekv(d,text(other));
  d.galki.telefon=true;
  S.prinyatRekv(d,text(other));
  S.sohranit(ls,{...d,inn:r.inn,rekv:other});
  const z=S.najti(ls,r.inn);
  assert.equal(z.galki.telefon,true);
  assert.equal(z.galki.svereny,false);
  assert.equal(z.rekvIst.length,1);
  assert.deepEqual(Object.keys(z.rekvIst[0]).sort(),['polya','svereny','t','telefon']);
  assert.equal(JSON.stringify(z.rekvIst).includes(r.acc),false);
});
test('слишком длинную вставку нельзя принять за копию первых 2 000 знаков', () => {
  const d = dossier();
  assert.equal(S.prinyatRekv(d, text(r) + ' '.repeat(2000) + text(other)),false);
  assert.deepEqual(d, dossier());
});
test('неполные реквизиты прежней версии не подтверждают готовность', () => {
  const d = dossier();
  d.rekvTekst = text({...r,bik:''});
  S.prinyatRekv(d,d.rekvTekst);
  assert.deepEqual(d.galki, {svereny:false, telefon:false, dogovor:true, docs:{card:true}});
  assert.deepEqual(d.rekvIst[0].polya,['bik']);
});
test('сумма в соседней колонке не скрывает второй счёт', () => {
  const d = dossier();
  S.prinyatRekv(d, text(r)+'\nр/с '+other.acc+' 12 000 ₽');
  assert.equal(S.rekvizity(d.rekvTekst).vvod.acc,null);
  assert.equal(d.galki.svereny || d.galki.telefon,false);
});
test('сохранение из старой формы не переносит отметки на новый счёт', () => {
  const store=new Map(), ls={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const form={inn:r.inn,rekv:r,galki:dossier().galki};
  S.sohranit(ls,form);
  for (let i=0; i<2; i++) S.sohranit(ls,{...form,rekv:{...r,acc:other.acc}});
  const z=S.najti(ls,r.inn);
  assert.equal(z.galki.svereny || z.galki.telefon,false);
  assert.equal(z.rekvIst.length,1);
});

test('старый модуль не записывает правки при сохранении и перед повторной проверкой', () => {
  const html = require('node:fs').readFileSync(require.resolve('../pasport/kontragent/index.html'), 'utf8');
  const bind = html.slice(html.indexOf('var SD_SVYAZANO='), html.indexOf('function pereschitat('));
  const listeners = {}, actions = [];
  const note = {focus(){actions.push('focus')}, scrollIntoView(){}, setAttribute(){}};
  const ctx = {
    SDK:{mskVremya:()=>"12:00"}, window:{addEventListener(){}},
    pk:{addEventListener(type, fn){listeners[type]=fn}},
    document:{querySelector(sel){return sel.includes('data-sd-msg') ? note : null}},
    sdSchetUstarel:()=>false, sdMsg:t=>{note.textContent=t},
    sdObnovit:()=>actions.push('render'), sdSohranit:()=>actions.push('save'),
    sdPovtor:()=>actions.push('repeat')
  };
  // Только локальные обработчики. Повторную проверку заменяет счётчик.
  require('node:vm').runInNewContext(bind+'\nsdSvyazat();', ctx);
  const press = action => listeners.click({target:{closest:s=>s==='[data-sd-act]' ? {getAttribute:()=>action} : null}});
  press('save');
  press('povtor');
  assert.deepEqual(actions, ['focus','focus']);
  assert.match(note.textContent, /не сохранены/);
  ctx.SDK.prinyatRekv=S.prinyatRekv;
  press('povtor');
  assert.deepEqual(actions, ['focus','focus','repeat']);
});
