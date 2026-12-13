'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {start, valid, date, health} = require('../js/admin-cbr-news.js');
const stamp = '2026-12-11T13:50:00Z';
const item = {source:'documents', published_at:stamp, review_status:'needs_review', title:'Документ',
  url:'https://www.cbr.ru/Crosscut/LawActs/File/234'};

test('закрытый блок ЦБ читает только внутренние данные через стандартную авторизацию', () => {
  const page = fs.readFileSync(require.resolve('../admin.html'), 'utf8');
  assert.match(page, /<details class="card" id="cbrNews" hidden>/);
  assert.match(page, /if\(isAdmin&&window\.DlkCbrNews\)blok\(function\(\)\{return DlkCbrNews\.start\(call,A\)/);
  assert.match(page, /<script src="\/js\/admin-cbr-news\.js"><\/script>/);
  const code = fs.readFileSync(require.resolve('../js/admin-cbr-news.js'), 'utf8');
  assert.doesNotMatch(code, /\bfetch\(|innerHTML|insertAdjacentHTML|localStorage|setInterval|\bPOST\b/);
  assert.match(code, /noopener noreferrer/);
  for (const role of [false,null,1,'tester']) start(assert.fail, () => role, {});
});

test('прямые ссылки только на публикации ЦБ соответствующего канала', () => {
  for (const [source,path] of [['events','press/event/?id=123'], ['press','press/PR/?file=12_A.htm'],
    ['documents','rbr/dir_decisions/rsd_2026-11-15_02/'],['documents','Queries/UniDbQuery/File/90134/12']]) {
    assert.equal(valid({...item,source,url:'https://www.cbr.ru/'+path}), true);
  }
  assert.equal(valid(item),true);
  for (const url of [item.url+'?redirect=x', item.url+'#fragment',item.url+'\n',item.url.replace('.ru/', '.ru@host.invalid/'),
    item.url.replace('.ru/', '.ru.invalid/'), 'javascript:alert(1)', '//www.cbr.ru/',item.url.replace('https','http')]) {
    assert.equal(valid({...item,url}), false);
  }
  for (const bad of [{source:'press'},{source:'constructor'},{title:'<img>'},{title:' '},{published_at:null},{review_status:'published'}])
    assert.equal(valid({...item,...bad}),false);
});

test('московское время, задержка, сбои и неизвестные значения', () => {
  const info = {checked_at:stamp,attempted_at:stamp,failures:0,due_at:'2026-12-11T14:00:00Z'};
  assert.match(date(stamp), /11\.12\.2026.*16:50/);
  assert.equal(date('2026-12-11T15:00:00'),null);
  assert.equal(health(null,'starting',null)[1],'Запуск');
  assert.equal(health(info,'disabled',stamp)[1],'Сбор выключен');
  assert.equal(health(info,'ok',stamp)[0],'low');
  assert.match(health({...info,failures:3},'degraded',stamp)[1],/3/);
  assert.match(health({...info,failures:null},'degraded',stamp)[1],/Нет данных/);
  assert.match(health(info,'degraded','2026-12-11T14:05:00Z')[1],/задержалась/);
});

function element() {
  const listeners = {};
  return {children:[], hidden:true, addEventListener(k,f){listeners[k]=f;}, fire(k){return listeners[k]();},
    append(...children){this.children.push(...children);},replaceChildren(...args){this.children=args;},scrollIntoView(){}};
}
function env(hash='') {
  const el=Object.fromEntries(['cbrNews','cbrRefresh','cbrState','cbrChannels'].map(id=>[id,element()]));
  const win=Object.assign(element(),{location:{hash},document:{getElementById:id=>el[id],createElement:element,createDocumentFragment:element}});
  return {win,...el};
}
test('открытие вручную, один запрос на каждый адрес и очистка при ошибке',async () => {
  const e=env(), calls=[];
  let failure=0;
  start(async (path,options) => {
    calls.push(path);
    assert.equal(options.cache,'no-store');
    assert.equal(options.method,undefined);
    if(failure) throw {status:failure,message:'sensitive'};
    return path.endsWith('queue') ? {candidates:[item]} : {state:'starting', sources:null};
  }, () => true, e.win);
  assert.deepEqual(calls,[]);
  e.cbrNews.open=true;
  const loading=e.cbrNews.fire('toggle');
  await e.cbrRefresh.fire('click');
  await loading;
  assert.deepEqual(calls,['/api/admin/novosti/queue','/api/novosti/status']);
  assert.match(e.cbrState.textContent,/На проверку · 1/);
  assert.ok(e.cbrChannels.children.length);
  for (failure of [503,403]) {
    await e.cbrRefresh.fire('click');
    assert.equal(e.cbrChannels.children.length,0);
    assert.doesNotMatch(e.cbrState.textContent,/sensitive/);
    assert.equal(e.cbrRefresh.disabled,failure===403);
  }
});
test('прямая ссылка открывает блок, уход отменяет запрос и игнорирует запоздалый ответ',async () => {
  const e=env('#cbrNews');
  let done,signal;
  start((path,opt)=>{
    signal=opt.signal;
    if(path.endsWith('queue'))return new Promise(r=>{done=r;});
    return Promise.resolve({state:'starting'});
  },()=>true,e.win);
  assert.equal(e.cbrNews.open,true);
  const loading=e.cbrNews.fire('toggle');
  e.win.fire('pagehide');
  assert.equal(signal.aborted,true);
  done({candidates:[item]});
  await loading;
  assert.equal(e.cbrChannels.children.length,0);
});
