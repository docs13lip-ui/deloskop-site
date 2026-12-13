'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {forColleague}=require('../js/rekvizity-kartochki.js');
const company={
  inn:'7703800010',name:'АО «Урст»',path:'/company/7703800010-urst/',
  region:'Москва',status:'Действующая',checked:'13.12.2026',revenue:'одна сумма',
  debt:'другая сумма',year:'2025',debtDate:'01.01.2026',internal:'секрет'
};
const url='https://deloskop.ru'+company.path;
test('Ссылка коллеге содержит только публичный адрес, известный раздел, ИНН и имя',()=>{
  const data=forColleague(company,url,'fin');
  assert.deepEqual(data,{title:'АО «Урст» · ИНН 7703800010',
    text:'АО «Урст» · ИНН 7703800010\nФинансы в Делоскопе',url:url+'#fin'});
  assert.equal(forColleague(company,url,'top').url,url);
  for(const key of ['pered','rekv']) assert.equal(forColleague(company,url,key).url,url+'#'+key);
});
test('Не переносим данные визита, адрес другого сайта или произвольный якорь',()=>{
  for (const address of [url+'?name=test',url+'#private','http://deloskop.ru'+company.path,'https://example.org'+company.path,url+'a/',''])
    assert.equal(forColleague(company,address,'top'),null);
  for (const key of ['constructor','__proto__','secret','rekv?test','']) assert.equal(forColleague(company,url,key),null);
  for (const row of [null,{...company,inn:'1234567890'},{...company,name:'<x>'},{...company,path:'/admin/'}])
    assert.equal(forColleague(row,url,'top'),null);
});
test('Адрес и ИНН в разметке совпадают со всеми открытыми карточками',()=>{
  const root=path.join(__dirname,'..','company');
  let total=0;
  for (const slug of fs.readdirSync(root).filter(x=>/^\d{10}-/.test(x))){
    const page=fs.readFileSync(path.join(root,slug,'index.html'),'utf8');
    if (/name="robots" content="[^"]*noindex/.test(page))continue;
    const canonical=page.match(/<link rel="canonical" href="([^"]+)"/)[1];
    const org=JSON.parse(page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph'].find(x=>x['@type']==='Organization');
    const card={...company,inn:org.taxID,name:org.name,path:'/company/'+slug+'/'};
    assert.equal(forColleague(card,canonical,'top').url,canonical,slug);
    for(const key of ['pered','rekv','fin']){
      if(page.includes('id="'+key+'"')) assert.equal(forColleague(card,canonical,key).url,canonical+'#'+key);
    }
    total++;
  }
  assert.ok(total>0);
});
