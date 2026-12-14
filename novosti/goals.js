/* Измеряем только переход из редакционного разбора. Согласие проверяет dlkGoal. */
(function () {
  'use strict';
  const paths = new Set(['/sravnit/', '/skoraya-115-fz/', '/pasport/', '/nalogi/',
    '/proverit-schet/', '/kontragenty-iz-vypiski/']);
  document.addEventListener('click', event => {
    if (location.pathname !== '/novosti/' || typeof window.dlkGoal !== 'function') return;
    const link = event.target?.closest?.('a.tool[href]');
    if (!link || link.closest('header, nav, .podval')) return;
    const slug = link.closest('article.story[id]')?.getAttribute('id');
    if (!slug || !/^[a-z][a-z0-9-]{0,119}$/.test(slug) || /\d{10}/.test(slug)) return;
    let url;
    try { url = new URL(link.getAttribute('href'), location.href); } catch { return; }
    if (url.origin === location.origin && paths.has(url.pathname)) {
      window.dlkGoal('news_to_tool', { slug, kuda: url.pathname });
    }
  }, true);
})();
