/* ==========================================================================
   BARAKO — journey.js
   Scroll-driven trail: active stop, progress bar, reveal-on-scroll.
   Uses native scrolling + IntersectionObserver; no scroll hijacking.
   ========================================================================== */

(function (B) {
  'use strict';

  B.initJourney = function () {
    var journey = B.$('#journey');
    var stops = B.$$('[data-stop]');
    var nodes = B.$$('[data-node]');
    var fill = B.$('#trailFill');
    var idxEl = B.$('#trailIndex');
    var nameEl = B.$('#trailName');
    var pctEl = B.$('#trailPct');
    var order = stops.map(function (s) { return s.dataset.stop; });
    var names = {};
    B.stamps.forEach(function (s) { names[s.id] = s.name; });

    function setActive(id) {
      var at = order.indexOf(id);
      idxEl.textContent = stops[at].dataset.index;
      nameEl.textContent = names[id] || id;
      nodes.forEach(function (n, i) {
        n.classList.toggle('is-current', i === at);
        n.classList.toggle('is-past', i < at);
        if (i === at) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current');
      });
      B.passport.visit(id);
    }

    // The stop crossing the middle band of the viewport is "active".
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(e.target.dataset.stop); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    stops.forEach(function (s) { io.observe(s); });

    // Progress through the journey section
    var ticking = false;
    function progress() {
      ticking = false;
      var r = journey.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = Math.min(1, Math.max(0, (vh * 0.5 - r.top) / (r.height - vh * 0.5)));
      fill.style.setProperty('--p', p.toFixed(4));
      var pct = Math.round(p * 100);
      pctEl.textContent = pct + '% explored';
      B.passport.setJourneyProgress(pct);
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(progress); } }, { passive: true });
    window.addEventListener('resize', progress);
    progress();

    // Reveal editorial blocks as they arrive
    var targets = B.$$('.stop-intro, .collage-grid figure, .pullquote, .checkpoint, .tall-media, .deep-media, .interlude-copy, .howto li, .intro-lead');
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (t) { t.classList.add('reveal'); rio.observe(t); });
  };
})(window.Barako);
