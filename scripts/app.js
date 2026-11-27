/* ==========================================================================
   BARAKO — app.js
   Boot order and small page-level concerns.
   ========================================================================== */

(function (B) {
  'use strict';

  function renderCredits() {
    var ul = B.$('#creditsList');
    B.credits.forEach(function (c) {
      ul.appendChild(B.el('li', null, [
        B.el('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer', text: c.title }),
        B.el('br'),
        B.el('span', { text: c.author + ' · ' + c.license })
      ]));
    });
  }

  function checkDisplayFont() {
    if (!document.fonts || !document.fonts.load) return;
    var note = function () { console.info('[BARAKO] Barabara font file not found in assets/fonts/ — using the system display fallback. See README.'); };
    document.fonts.load('800 1em "Barabara"').then(function (faces) { if (!faces.length) note(); }, note);
  }

  function boot() {
    B.initUI();
    B.initAudio();
    B.initPassport();
    B.initChallenges();
    B.initJourney();
    B.initMap();
    B.initMemories();
    B.initNavigation();
    renderCredits();
    checkDisplayFont();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.Barako);
