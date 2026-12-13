'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {start, valid, date, health} = require('../js/admin-media-news.js');
const stamp = '2026-12-13T10:20:00Z';
const item = {title:'Расчёт НДС', url:'https://tass.ru/ekonomika/123', source:'tass',
  review_status:'needs_review', published_at:stamp, first_seen_at:stamp};
const channel = {checked_at:stamp, attempted_at:stamp, failures:0, due_at:'2026-12-13T10:30:00Z'};
const data = {state:'degraded', observed_at:stamp, sources:{tass:channel, rg:{failures:2}}, candidates:[item]};

test('список СМИ доступен только администратору после проверки роли', () => {
  const page = fs.readFileSync(require.resolve('../admin.html'), 'utf8');
  assert.match(page, /<details class="card" id="mediaNews" hidden>/);
  assert.match(page, /if\(isAdmin&&window\.DlkMediaNews\)blok\(function\(\)\{return DlkMediaNews\.start\(call,A\)/);
  assert.match(page, /<script src="\/js\/admin-media-news\.js"><\/script>/);
  const code = fs.readFileSync(require.resolve('../js/admin-media-news.js'), 'utf8');
  assert.doesNotMatch(code, /\bfetch\(|innerHTML|insertAdjacentHTML|localStorage|sessionStorage|setInterval|\bPOST\b/);
  for (const role of [false,null,1,'tester']) start(assert.fail, () => role, {});
});

test('канал, адрес и заголовок проходят проверку перед показом', () => {
  const urls = {
    fm:'www.finmarket.ru/main/article/1', fmr:'www.finmarket.ru/news/20', tass:'tass.ru/ekonomika/3',
    interfax:'www.interfax.ru/business/4', rbc:'www.rbc.ru/money/13/12/2026/0123456789abcdef01234567',
    rg:'rg.ru/2026/12/13/novost.html', fa:'www.consultant.ru/law/hotdocs/link/?id=404',
    ved:'www.vedomosti.ru/economics/articles/2026/12/13/14-banki', komm:'www.kommersant.ru/doc/42',
    klerk:'www.klerk.ru/buh/news/99/', pravo:'pravo.ru/news/12/', frank:'frankmedia.ru/123'
  };
  for (const [source,path] of Object.entries(urls)) {
    const url = 'https://' + path;
    assert.equal(valid({...item,source,url}),true);
    for (const bad of [url+'?x=3',url+'\n',url+'#id',url.replace('.ru/','.ru@bad.invalid/'),
      url.replace('.ru/','.ru.invalid/'),url.replace('https','http'),'javascript:alert()']) {
      assert.equal(valid({...item,source,url:bad}),false);
    }
  }
  const doc = {...item,source:'fa',url:'https://www.consultant.ru/law/hotdocs/123.html'};
  assert.equal(valid({...doc,title:'я'.repeat(1024)}),true);
  assert.equal(valid({...doc,title:'я'.repeat(1025)}),false);
  for (const bad of [{source:'fm'},{source:'constructor'},{title:'<img>'},{title:' '},{title:'\u202eНДС'},
    {title:'я'.repeat(321)},{published_at:null},{review_status:'published'}]) assert.equal(valid({...item,...bad}),false);
});

test('состояние и время последнего успешного сбора по каждому каналу', () => {
  assert.match(date(stamp), /13\.12\.2026.*13:20/);
  assert.equal(date('2026-12-13T10:20:00'),null);
  assert.equal(health(null,'starting',null)[1],'Запуск');
  assert.equal(health(channel,'disabled',stamp)[1],'Сбор выключен');
  assert.equal(health(channel,'ok',stamp)[0],'low');
  assert.equal(health({...channel,failures:2},'degraded',stamp)[0],'high');
  assert.equal(health({...channel,failures:null},'ok',stamp)[1],'Нет данных');
  assert.equal(health(channel,'ok','2026-12-13T10:32:01Z')[1],'Проверка задержалась');
});

function element() {
  const listeners = {};
  return {children:[], value:'', hidden:true, addEventListener(k,f){listeners[k]=f;}, fire(k){return listeners[k]();},
    append(...children){this.children.push(...children);},replaceChildren(...args){this.children=args;},
    get firstElementChild(){return this.children[0];},scrollIntoView(){},focus(){this.focused=true;}};
}
function env(hash='') {
  const e = {};
  const win = Object.assign(element(),{location:{hash},document:{
    getElementById:id=>e[id] ||= element(),createElement:element
  }});
  return {win,e};
}

test('один запрос при открытии, локальная сортировка, фильтры, показ ещё и сброс при ошибке',async () => {
  const {win,e} = env();
  let calls=0, failure=0;
  const candidates = Array.from({length:12},(_,i)=>({...item,url:item.url+i}));
  candidates.push({...item,source:'frank',url:'https://frankmedia.ru/123',title:'Банки',published_at:'2026-12-13T15:00:00+03:00'},
    {...item,title:'<i>не показывать</i>'});
  start(async (path,options) => {
    calls++;
    assert.equal(path,'/api/admin/novosti/media');
    assert.equal(options.cache,'no-store');
    assert.equal(options.method,undefined);
    if(failure) throw {status:failure,message:'sensitive'};
    return {...data,candidates};
  }, () => true, win);
  assert.equal(calls,0);
  e.mediaNews.open=true;
  const loading=e.mediaNews.fire('toggle');
  e.mediaRefresh.fire('click');
  await loading;
  assert.equal(calls,1);
  assert.match(e.mediaState.textContent,/пропуски.+Часть записей/);
  assert.equal(e.mediaList.children.length,12);
  assert.equal(e.mediaChannels.children.length,12);
  assert.match(e.mediaReport.textContent,/1 из 12/);
  const a=e.mediaList.firstElementChild.firstElementChild;
  assert.equal(a.rel,'noopener noreferrer');
  assert.equal(a.href,'https://frankmedia.ru/123');
  e.mediaMore.fire('click');
  assert.equal(e.mediaList.children.length,13);
  assert.equal(e.mediaList.children[12].firstElementChild.focused,true);
  assert.equal(e.mediaMore.hidden,true);
  e.mediaSource.value='frank';
  e.mediaSource.fire('change');
  assert.equal(e.mediaList.children.length,1);
  e.mediaQuery.value='ндс расчет';
  e.mediaQuery.fire('input');
  assert.equal(e.mediaList.children.length,0);
  e.mediaSource.value='';
  e.mediaSource.fire('change');
  assert.equal(e.mediaList.children.length,12);
  e.mediaReset.fire('click');
  assert.equal(e.mediaMore.hidden,false);
  assert.equal(calls,1);
  for (failure of [503,401]) {
    await e.mediaRefresh.fire('click');
    assert.equal(e.mediaBody.hidden,true);
    assert.equal(e.mediaList.children.length,0);
    assert.doesNotMatch(e.mediaState.textContent,/sensitive/);
    assert.equal(e.mediaRefresh.disabled,failure===401);
  }
});

test('прямая ссылка, отмена и игнорирование запоздалого ответа при выходе',async () => {
  const {win,e} = env('#mediaNews');
  let done,signal;
  start((path,opt)=>{
    signal=opt.signal;
    return new Promise(r=>{done=r;});
  },()=>true,win);
  assert.equal(e.mediaNews.open,true);
  const loading=e.mediaNews.fire('toggle');
  win.fire('pagehide');
  assert.equal(signal.aborted,true);
  done(data);
  await loading;
  assert.equal(e.mediaList.children.length,0);
  assert.equal(e.mediaBody.hidden,true);
});
