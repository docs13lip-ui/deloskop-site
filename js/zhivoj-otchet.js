/* Делоскоп — «Живой отчёт» (zhivoj-v2, 20.10.2026; ТЗ — Дизайн 4.0 §1а «Загрузка и ожидание», «Переходы состояний»).
   Одна строка ожидания для всех способов поиска. Движение отмечает активный запрос.
   Количество ответов, полнота проверки и сведения о компании известны только после ответа. */
(function (W, d) {
  'use strict';
  function tiho() { return !W.matchMedia || !W.matchMedia('(prefers-reduced-motion: no-preference)').matches; }
  function zhdu(note) {
    var wave = d.createElement('span');
    wave.className = 'zh-ist__wave';
    wave.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 5; i++) {
      var bar = d.createElement('span');
      bar.className = 'zh-ist__i';
      bar.style.setProperty('--i', i);
      wave.appendChild(bar);
    }
    // Не меняем текст role=status. Диктору достаточно одного сообщения от runCheck.
    note.insertBefore(wave, note.firstChild);
  }
  // вывод «проявляется»: класс снимаем, когда всё сыграло, — перестановка узлов потом анимацию не повторит
  function pojav(report) {
    var vd = report && report.querySelector('.ot-vd');
    if (!vd || tiho()) return;
    var i = 0;
    [].forEach.call(vd.querySelectorAll('.ot-vt>*,.ot-act>*'), function (e) { e.style.setProperty('--zh-i', Math.min(i++, 6)); });
    vd.classList.add('ot-vd--pojav');
    setTimeout(function () { vd.classList.remove('ot-vd--pojav'); }, 1400);
  }
  W.DlkZhivoj = { zhdu: zhdu, pojav: pojav };
})(window, document);
