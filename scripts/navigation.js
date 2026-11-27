/* ==========================================================================
   BARAKO — navigation.js
   Tab bar / top nav active states, map routing, top bar material.
   ========================================================================== */

(function (B) {
  'use strict';

  B.initNavigation = function () {
    var topbar = B.$('#topbar');
    var hero = B.$('#home');
    var current = 'home';

    function setActive(key) {
      current = key;
      B.$$('[data-nav]').forEach(function (n) {
        var on = n.dataset.nav === key;
        n.classList.toggle('is-active', on);
        if (n.tagName === 'A') { if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); }
      });
    }

    // Scroll spy (ignored while the map is open)
    var sections = [['home', '#home'], ['home', '#about'], ['journey', '#journey'], ['memories', '#memories']];
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting || B.map.isOpen()) return;
        var key = sections.find(function (s) { return B.$(s[1]) === e.target; })[0];
        // Memories has no tab on mobile; keep Journey lit there
        setActive(key === 'memories' && B.isMobile.matches ? 'journey' : key);
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(B.$(s[1])); });

    B.on('mapchange', function (open) {
      if (open) setActive('map');
      else spy.takeRecords();
      if (!open) {
        // re-evaluate which section is under the middle of the viewport
        var mid = window.innerHeight / 2;
        var hit = sections.filter(function (s) { var r = B.$(s[1]).getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; })[0];
        setActive(hit ? (hit[0] === 'memories' && B.isMobile.matches ? 'journey' : hit[0]) : 'home');
      }
    });

    // Top bar turns into a material once the hero is behind us
    new IntersectionObserver(function (entries) {
      topbar.classList.toggle('is-solid', !entries[0].isIntersecting);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe(hero);

    // In-page links: open the map for #map, otherwise close the map then scroll
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented) return;
      var hash = a.getAttribute('href');
      if (hash === '#map') { e.preventDefault(); B.map.open(); return; }
      if (!B.map.isOpen()) return;
      var target = B.$(hash);
      if (!target) return;
      e.preventDefault();
      B.map.close();
      setTimeout(function () { target.scrollIntoView({ behavior: B.reducedMotion.matches ? 'auto' : 'smooth' }); }, 80);
    });

    // Credits
    B.$('#openCredits').addEventListener('click', function () { B.sheet.open(B.$('#creditsSheet')); });

    setActive(B.map.isOpen() ? 'map' : current);
  };
})(window.Barako);
