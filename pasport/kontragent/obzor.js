/* Обзор строится только по открытым разделам выпущенного паспорта.
   Черновик запроса остаётся у читателя. Не меняем модель и отпечаток документа. */
(function (root) {
  'use strict';
  function model(p, d) {
    var issues = [], gaps = [], available = [], docs = [], locked = [], facts = [];
    var sections = p.razdely || [];
    sections.forEach(function (x) {
      if (x.vid === 'sluzhebnyj') return;
      if (x.status === 'locked') { locked.push(x); return; }
      if (x.id === 'zaprosit' && x.status === 'found') {
        // Отметки берём из уже рассчитанного списка досье. В образце доступна лишь рекомендация.
        if (d) {
          (d.v.docs || []).forEach(function (doc) {
            if (d.ned.some(function (n) { return n.k === 'doc_' + doc.id; })) {
              docs.push({ title:doc.title, ask:doc.ask || doc.title });
            }
          });
          if (d.ned.some(function (n) { return n.k === 'vyruchka'; }) &&
              !(d.v.docs || []).some(function (doc) { return doc.id === 'otchetnost'; })) {
            var title = 'Бухгалтерская отчётность за последний год с квитанцией о сдаче';
            docs.push({title:title, ask:title});
          }
        } else {
          (x.fakty || []).forEach(function (f) {
            if (/^\d+\. /.test(f.tekst)) {
              var title = f.tekst.replace(/^\d+\. /, '');
              docs.push({title:title, ask:title});
            }
          });
        }
        return;
      }
      if (x.id === 'predel') return;
      if (x.vid === 'istochnik' && (x.status === 'not_checked' || x.chastichno)) gaps.push(x);
      if (x.status !== 'found' && x.status !== 'not_found') return;
      if (x.vid === 'istochnik' && !x.chastichno) available.push(x);
      (x.fakty || []).forEach(function (f) {
        if (f.ton === 'bad' || f.ton === 'warn') issues.push({ x:x, f:f });
        if (x.id === 'finansy' && f.znachenie && /^(Выручка за|Среднесписочная численность|Чистая прибыль за)/.test(f.tekst)) facts.push({x:x, f:f});
      });
    });
    issues.sort(function (a,b) { return Number(b.f.ton === 'bad') - Number(a.f.ton === 'bad'); });
    return {issues:issues, gaps:gaps, available:available, docs:docs, locked:locked, facts:facts};
  }
  function letter(docs) {
    if (!docs.length) return '';
    return 'Добрый день! Для согласования договора просим направить следующие документы или ссылки на действующие записи в реестрах.\n\n' +
      docs.map(function (d,i) { return (i+1) + '. ' + d.ask; }).join('\n') +
      '\n\nЕсли какой-то пункт к вашей деятельности не относится, уточните, пожалуйста, какой именно и почему. Спасибо!';
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function(c) {
      return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c];
    });
  }
  function link(x,txt) { return '<a href="#r'+Number(x.n)+'">'+esc(txt)+'</a>'; }
  function group(items, label) {
    return items.length ? '<details class="pk-group"><summary>'+label+' <b>'+items.length+'</b></summary><div>'+
      items.map(function (x) { return link(x,x.title+(x.chastichno && x.status==='found'?' · частично':'')); }).join('')+'</div></details>' : '';
  }
  function markup(p,d,dateRu) {
    var m=model(p,d), txt=letter(m.docs), summary='';
    var docSection=p.razdely.find(function (x) { return x.id==='zaprosit'; });
    var docsOpen=docSection && docSection.status==='found';
    function item(row) {
      var f=row.f;
      return '<div class="pk-row '+esc(f.ton)+'">'+link(row.x,f.tekst+(f.znachenie?' — '+f.znachenie:''))+
        '<small>'+esc(row.x.title)+(f.data?' · '+esc(dateRu(f.data)):'')+'</small></div>';
    }
    if (d && d.pr.length) summary+='<a class="pk-risk" href="#sd-ned">'+esc(d.pr[0].t)+' →</a>';
    summary+=m.issues.slice(0,3).map(item).join('');
    if (m.issues.length>3) summary+='<details class="pk-group"><summary>Остальные отметки <b>'+(m.issues.length-3)+'</b></summary>'+m.issues.slice(3).map(item).join('')+'</details>';
    if (!summary) summary='<p>'+(m.available.length?'В доступных разделах нет предупреждений.':'Нет сведений для вывода по реестрам.')+'</p>';
    function docLink(doc) {return '<a href="'+(d?'#sd-dok':'#r'+Number(docSection.n))+'">'+esc(doc.title)+'</a>';}
    var main='<section class="pk-tile"><h2>Что требует внимания</h2>'+summary+
      group(m.gaps,'Нет полных данных')+group(m.locked,'Закрытые разделы')+group(m.available,'Проверено по реестрам')+'</section>';
    main+='<section class="pk-tile"><h2>'+(d?'Что ещё запросить':'Что запросить')+'</h2>'+
      (m.docs.length?'<p>'+(d?'Без отметки о получении':'Рекомендации к договору')+'</p>'+
        '<div class="pk-docs">'+m.docs.slice(0,3).map(docLink).join('')+
        (m.docs.length>3?'<details><summary>Показать остальные ('+(m.docs.length-3)+')</summary>'+m.docs.slice(3).map(docLink).join('')+'</details>':'')+'</div>'+
        '<details class="pk-ask"><summary>Подготовить запрос поставщику</summary>'+
        '<textarea rows="7" readonly aria-label="Текст запроса поставщику">'+esc(txt)+'</textarea>'+
        '<button type="button" class="btn" data-pk-copy>Скопировать текст</button><small role="status"></small></details>':
        '<p>'+(docsOpen?'Открытых пунктов в списке документов нет.':'Список документов недоступен. Проверьте раздел 15.')+'</p>')+
      (d?'<a class="pk-next" href="#sd-dok">Отметить документы →</a>':'<a class="pk-next" href="#r15">Основания запроса →</a>')+'</section>';
    var figures=m.facts.slice(0,3).map(function (row) {return '<a href="#r'+Number(row.x.n)+'"><small>'+esc(row.f.tekst)+'</small><b>'+esc(row.f.znachenie)+'</b></a>';}).join('');
    return (figures?'<div class="pk-figures">'+figures+'</div>':'')+'<div class="pk-grid">'+main+'</div>'+
      (d?'<a class="pk-return" href="#sd-hran"><strong>История досье</strong><span>'+esc(d.savedText||'Сохраните проверку в этом браузере для сравнения при следующем визите.')+'</span><b>Открыть →</b></a>':'');
  }
  function searchable(x) {
    var values=[x.title];
    if (x.status==='found'||x.status==='not_found') {
      (x.fakty||[]).forEach(function(f) { values.push(f.tekst,f.znachenie); });
    }
    return normalize(values.join(' '));
  }
  function normalize(s) {
    return s.toLowerCase().replace(/ё/g,'е').replace(/[\s\u00a0]+/g,' ').trim();
  }
  function setupSearch(pk,p) {
    var toc=pk.querySelector('.ogl');
    if (!toc||pk.querySelector('.pk-search')) return;
    var keys=p.razdely.map(searchable), rows=toc.children;
    toc.insertAdjacentHTML('beforebegin','<div class="pk-search noprint"><label>Найти в паспорте<input type="search" autocomplete="off" placeholder="Например, выручка или лицензия"></label><span role="status"></span></div>');
    var form=toc.previousElementSibling, input=form.querySelector('input'), status=form.querySelector('span');
    input.addEventListener('input',function() {
      var q=normalize(input.value), count=0;
      keys.forEach(function(text,i) {
        var match=text.indexOf(q)!==-1;
        if (match) count++;
        rows[i].classList.toggle('pk-no-match', !match);
      });
      status.textContent=q?(count?'Найдено разделов: '+count:'Совпадений нет. Измените запрос.'):'';
    });
  }
  function refresh(pk,p,d,dateRu) {
    var box=pk.querySelector('#pk-obzor');
    if (!box) return;
    var html=markup(p,d,dateRu);
    if (box._rendered!==html) { box.innerHTML=html; box._rendered=html; }
    pk.classList.add('pk-ready');
    setupSearch(pk,p);
    if (pk._pkCopy) return;
    pk._pkCopy=true;
    pk.addEventListener('click',function(e) {
      var button=e.target.closest && e.target.closest('[data-pk-copy]');
      if (!button) return;
      var input=button.previousElementSibling, state=button.nextElementSibling;
      function fallback() {input.focus(); input.select(); state.textContent='Выделенный текст можно скопировать вручную.';}
      try {navigator.clipboard.writeText(input.value).then(function(){state.textContent='Текст скопирован.';},fallback);}
      catch (_) {fallback();}
    });
  }
  var api={searchable:searchable,model:model,letter:letter,markup:markup,refresh:refresh};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.PasportObzor=api;
})(typeof window==='object'?window:null);
