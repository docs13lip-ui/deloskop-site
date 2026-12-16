'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const factory = require('../js/admin-analytics');
const sample = {
  as_of: '2026-12-16T08:42:00Z', start:'2026-12-07', end:'2026-12-13',
  live: {state:'ok', day:'2026-12-16', checks_15m:18, checks_today:263, registrations_today:24,
    counted_views_today:1454, referrals:{yandex:241,google:114,bing:14,mail:6,rambler:0,duckduckgo:3}},
  providers: {
    metrika: {state:'ok', visits:3840, users:2920, views:9820, search_visits:2490,
      engines:{yandex:1470, google:830, bing:112, mail:46, other:32}},
    webmaster: {state:'ok', verified:true, searchable_pages_count:314, excluded_pages_count:23, external_links:79},
    gsc: {state:'ok', clicks:808, impressions:16160, ctr:0.05, position:9.4},
    ga4: {state:'ok', active_users_30m:38, users:2815, sessions:3500},
    bing: {state:'missing'}
  }
};
const render = factory({}).render;

test('доступ ограничен ролью администратора, модули грузятся до запуска', () => {
  const page = fs.readFileSync(require.resolve('../admin.html'), 'utf8');
  assert.match(page,/id="admAnalytics" hidden/);
  assert.match(page,/if\(isAdmin&&window\.DlkAnalytics\).*DlkAnalytics.start\(call,A\)/);
  assert.match(page,/src="\/js\/admin-analytics.js"/);
  assert.match(page,/if\(!isAdmin&&window\.DlkAnalytics\)DlkAnalytics.stop/);
});

test('периоды, разные единицы измерения, проценты и доступ к кабинетам', () => {
  const html = render(sample);
  for (const text of ['07.12.2026 — 13.12.2026','16.12.2026','за 30 минут','за 15 минут','5 %','9,4','Нужен доступ к отчёту','Снимок']) {
    assert.ok(html.includes(text), text);
  }
  assert.equal((html.match(/<a href=/g)||[]).length,5);
  assert.doesNotMatch(html,/https?:\/\/[^"]+\?/);
});

test('нет данных отличается от нуля, неподписанные поля и ошибочные значения не выводятся', () => {
  const html = render({
    start:'2026-02-31',end:sample.end,live:{state:'ok',day:'BAD_DATA',checks_today:null,checks_15m:0},
    providers:{metrika:{state:'denied',visits:88888},gsc:{state:'partial',ctr:120,position:0,clicks:0,impressions:'private'},
      ga4:{state:'__proto__',address:'private'},webmaster:{state:'error',message:'<script>private</script>'}}
  });
  assert.match(html,/Проверок сегодня<\/dt><dd>—/);
  assert.match(html,/за 15 минут<\/dt><dd>0/);
  assert.match(html,/CTR<\/dt><dd>—/);
  assert.match(html,/Период неизвестен/);
  assert.doesNotMatch(html,/private|script|BAD_DATA|88888|__proto__/);
  for (const state of ['ok','missing','partial','error','denied','invalid','empty','stale']) {
    const other=render({providers:{metrika:{state, visits:901}}});
    assert.equal(other.includes('901'), ['ok','partial','stale'].includes(state));
  }
});

class El extends EventTarget {
  constructor() {super(); this.open=true; this.hidden=true; this.innerHTML='';}
  querySelectorAll(){return [];}
  setAttribute(){}
  removeAttribute(){}
  emit(name){this.dispatchEvent(new Event(name));}
  set textContent(s){this.innerHTML=s;}
  get textContent(){return this.innerHTML;}
}
function setup() {
  const nodes=Object.fromEntries(['admAnalytics','anOutput','anRefresh','anStatus'].map(k=>[k,new El()]));
  const timers = new Map(), win = new El(), doc = win.document = new El();
  let idx=0, admin=false, focus=true, intersection;
  win.AbortController=AbortController;
  win.IntersectionObserver=class {
    constructor(f){intersection=active=>f([{isIntersecting:active}]);}
    observe(){}
    disconnect(){}
  };
  doc.visibilityState='visible';
  doc.hasFocus=()=>focus;
  doc.getElementById=k=>nodes[k];
  win.setTimeout=(f,delay)=>{timers.set(++idx,{f,delay}); return idx;};
  win.clearTimeout=i=>timers.delete(i);
  const api=factory(win);
  return {...nodes, win, doc, api, timers, start:(call,role=true)=>{admin=role;api.start(call,()=>admin);},
    focus:v=>{focus=v;win.emit(v?'focus':'blur');}, visible:v=>intersection(v)};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('один запрос при открытии, пауза за экраном, в фоне и в свёрнутой панели', async () => {
  const w=setup();
  let calls=0, finish;
  function call(path,opts) {
    calls++;
    assert.equal(path,'/api/admin/analytics');
    assert.equal(opts.cache,'no-store');
    return new Promise(r=>{finish=r;});
  }
  w.start(call,false);
  assert.equal(w.admAnalytics.hidden,true);
  w.start(call);
  w.start(call);
  assert.equal(calls,0);
  w.visible(true);
  w.anRefresh.emit('click');
  w.visible(true);
  assert.equal(calls,1);
  finish(sample); await settle();
  assert.match(w.anStatus.textContent,/11:42:00\sМСК/);
  assert.equal(w.timers.size,1);
  const timer=[...w.timers.values()][0];
  assert.ok(timer.delay<=60000 && timer.delay>59000);
  w.focus(false);
  assert.equal(w.timers.size,0);
  w.focus(true);
  w.visible(false);
  assert.equal(w.timers.size,0);
  w.visible(true);
  w.doc.visibilityState='hidden';w.doc.emit('visibilitychange');
  assert.equal(w.timers.size,0);
  w.doc.visibilityState='visible';w.doc.emit('visibilitychange');
  w.admAnalytics.open=false;w.admAnalytics.emit('toggle');
  assert.equal(w.timers.size,0);
  w.admAnalytics.open=true;w.admAnalytics.emit('toggle');
  assert.equal(calls,1);
  assert.equal(w.timers.size,1);
  const request = [...w.timers.values()][0].f();
  assert.equal(calls,2);
  w.api.stop();
  finish(sample); await request;
  assert.equal(w.anOutput.innerHTML,'');
  assert.equal(w.admAnalytics.hidden,true);
  assert.equal(w.timers.size,0);
});

test('ответ об отказе скрывает панель, ошибка не раскрывает данные сервера', async () => {
  const w=setup();
  let status=500;
  w.start(async()=>{throw Object.assign(new Error('private'), {status});});
  w.visible(true); await settle();
  assert.match(w.anStatus.textContent,/недоступна/);
  assert.doesNotMatch(w.anStatus.textContent,/private/);
  status=403; w.anRefresh.emit('click');await settle();
  assert.equal(w.admAnalytics.hidden,true);
  assert.equal(w.timers.size,0);
});

test('внутренние просмотры отдельно от внешних визитов, частичный ответ не создаёт нулей', () => {
  const html = render({live:{state:'partial',day:'2026-12-16',counted_views_today:123,referrals:{rambler:0,google:null,duckduckgo:3}}});
  assert.match(html,/Просмотры страниц сегодня<\/h4><strong>123/);
  assert.match(html,/Рамблер<\/dt><dd>0/);
  assert.match(html,/Google<\/dt><dd>—/);
  assert.match(html,/DuckDuckGo<\/dt><dd>3/);
  assert.match(html,/не число уникальных визитов или кликов/);
});
