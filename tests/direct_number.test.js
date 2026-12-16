const assert = require('node:assert/strict'),fs=require('node:fs');
const P = require(__dirname+'/../js/poisk.js');
const inn='0000000018', ip='000000000184';
function reg(head,mod){return head + Number(BigInt(head)%BigInt(mod)%10n)}
const ul=reg('120000000000',11), rid=reg('32000000000001',13);
(async()=>{
assert.equal(P.razobrat(inn).rows[0].inn,inn);
assert.equal(P.stroki([{inn:ip,name:'Тест'}]).length,0);
for (const n of [ul,rid,ip]){
  const R=P.razobrat(n);
  assert.equal(R.number,n);
  assert.equal(P.chtoSprosit(R,n),'');
  assert.equal(P.pervoe(R.rows),0);
  const a=await P.exactSearch('https://api.invalid',n,async (url,opt)=>{
    assert(!url.includes(n)); assert.equal(opt.method,'POST');
    assert.equal(JSON.parse(opt.body),n); assert.equal(opt.credentials,'omit');
    return {ok:true,json:async()=>({kind:n===ul?'LEGAL':'INDIVIDUAL',key:'reg-'+'a'.repeat(22),title:'<fixture>',status:'ACTIVE'})};
  });
  assert(a.reg);const html=P.html(R,P.sobrat(R,[a]),0);
  assert(!html.includes(n)&&!html.includes(a.reg)&&!html.includes('<fixture>'));
  for(const status of [404,409,429,503]){
    const b=await P.exactSearch('local',n,async()=>({ok:false,status}));
    assert.equal(P.pervoe([b]),-1);assert(b.t);
  }
}
for (const [q,n] of [['ИП '+ip,ip],['ИНН ИП: '+ip,ip],['ИП ИНН '+ip,ip],
                      ['ИП Тестовый ИНН '+ip,ip],['ОГРН ИП № '+rid,rid],['ИП '+rid,rid]]) {
  const r=P.razobrat(q);
  assert.equal(P.exactNumber(q),n); assert.equal(r.number,n);
  assert.equal(P.chtoSprosit(r,q),'');
  assert(!r.rows.some(row=>row.inn||row.q||row.href));
}
for(const q of ['ИП 000000000185','ИП 00000000018','ОГРН ИП '+ul]){
  const r=P.razobrat(q);
  assert.equal(P.chtoSprosit(r,q),''); assert(!r.rows.some(row=>row.inn||row.q||row.href));
}
for (const q of ['ИП '+ip+', тел. 01','ИП Тестовый ИНН '+ip+' ОГРНИП '+rid,
                 'ИНН '+ip+' ОГРНИП '+rid,ip+' '+rid,'Фирма 1 '+ip]){
  const r=P.razobrat(q);
  assert.equal(P.exactNumber(q),'error'); assert(r.err);
  assert.equal(P.chtoSprosit(r,q),''); assert(!r.rows.length);
}
const splitId = rid.slice(0,5)+'-'+rid.slice(5,10)+'-'+rid.slice(10);
for (const q of ['ИП 0000 0000 0184, тел. 01','ИП 0000-0000-0184, тел. 01',
                 'ИНН 0000–0000–0184, тел. 01','Фирма 1 ИНН 0000 0000 0184',
                 'ИНН 0000 0000 0184 ОГРНИП '+splitId, 'ИП '+splitId+' тел. 01']){
  const r=P.razobrat(q);
  assert.equal(P.exactNumber(q),'error'); assert(r.err);
  assert.equal(P.chtoSprosit(r,q),''); assert(!r.rows.length);
}
assert.equal(P.exactNumber('ОГРНИП '+splitId),rid);
assert.equal(P.exactNumber('ИП Тестовый ИНН 0000 0000 0184'),ip);
assert.equal(P.razobrat('ИНН ' + inn + ' КПП 770701001').vid,'inn_kpp');
assert.equal(P.razobrat(P.PRIMERY.find(p=>p[0]==='Кусок счёта')[1]).vid,'schet_bik');
assert.equal(P.exactNumber('ОГРНИП: '+rid),rid);
assert.equal(P.exactNumber('ОГРНИП: '+ul),'error');
assert.equal(P.exactNumber('0'.repeat(12)),'error');
const s=fs.readFileSync(__dirname+'/../index.html','utf8');
for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
assert(s.includes('runCheck(r.reg,{registration:true})'));
assert(fs.readFileSync(__dirname+'/../js/poisk-okno.js','utf8').includes('findId(r.number)'));
console.log('OK. Four formats, masked output, no lists or typeahead, errors and inline scripts.');
})().catch(err=>{console.error(err);process.exitCode=1;});
