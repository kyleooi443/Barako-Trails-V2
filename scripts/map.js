/* ==========================================================================
   BARAKO — map.js
   Leaflet + OpenStreetMap map of Batangas: markers, category filters,
   search, destination inspector, memory pins, custom-pin picking.
   ========================================================================== */

(function (B) {
  'use strict';

  var CENTER = [13.86, 121.02];
  // Rough province bounding box, used only to keep custom pins in Batangas.
  // shortcut: a bbox, not the official boundary polygon — swap in PSA/OSM boundary data if precision matters.
  var BOUNDS = [[13.45, 120.45], [14.27, 121.66]];

  var view, map = null, destLayer, memLayer, pickMarker = null;
  var markers = {};          // destination id -> L.Marker
  var active = new Set(Object.keys(B.categories).concat('memories'));
  var activeId = null;
  var isOpen = false, pushed = false, opener = null;
  var picking = null;        // callback while choosing a custom pin
  var pendingFocus = null;

  function km(a, b) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.latitude - a.latitude) * toR, dLon = (b.longitude - a.longitude) * toR;
    var h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * toR) * Math.cos(b.latitude * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* ---------------------------------------------------------------------
     Setup
     --------------------------------------------------------------------- */
  function build() {
    if (map) return true;
    if (!window.L) {
      showFallback();
      return false;
    }
    map = L.map('leafletMap', {
      center: CENTER, zoom: 9, minZoom: 8, maxZoom: 17,
      maxBounds: [[12.9, 119.9], [14.8, 122.2]],
      zoomControl: false, tap: true
    });
    L.control.zoom({ position: 'topright' }).addTo(map);
    var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    var tileErrors = 0;
    tiles.on('tileerror', function () {
      if (++tileErrors === 6) B.toast('Map tiles are not loading. Check your connection.', { type: 'error' });
    });

    destLayer = L.layerGroup().addTo(map);
    memLayer = L.layerGroup().addTo(map);

    B.destinations.forEach(function (d) {
      var cat = B.categories[d.category];
      var m = L.marker([d.latitude, d.longitude], {
        icon: L.divIcon({
          className: 'marker-wrap',
          html: '<div class="marker" style="--cat:' + cat.color + '"><span>' + d.name.charAt(0) + '</span></div>',
          iconSize: [40, 40], iconAnchor: [20, 44]
        }),
        title: d.name + ', ' + d.municipality,
        alt: d.name,
        keyboard: true,
        riseOnHover: true
      });
      m.on('click', function () {
        if (picking) return;
        if (d.id === 'laiya') B.passport.complete('locate-laiya');
        focus(d.id);
      });
      m.on('add', function () {
        var el = m.getElement();
        if (!el || el._wired) return;
        el._wired = true;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', d.name + ', ' + d.municipality + ' — ' + cat.label);
        el.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault(); // also suppresses Leaflet's own keypress handler
          m.fire('click');
        });
      });
      markers[d.id] = m;
    });

    // Frame all destinations, leaving room for the toolbar and tab bar
    map.fitBounds(L.latLngBounds(B.destinations.map(function (d) { return [d.latitude, d.longitude]; })), {
      paddingTopLeft: [24, 150], paddingBottomRight: [24, B.isMobile.matches ? 120 : 110]
    });
    map.on('click', onMapClick);
    applyFilters();
    renderMemories();
    return true;
  }

  function showFallback() {
    B.$('#mapFallback').hidden = false;
    var ul = B.$('#fallbackList');
    ul.replaceChildren();
    B.destinations.forEach(function (d) {
      var b = B.el('button', { type: 'button' }, [B.el('strong', { text: d.name }), ' — ' + d.municipality]);
      b.addEventListener('click', function () { inspect(d.id); });
      ul.appendChild(B.el('li', null, [b]));
    });
  }

  /* ---------------------------------------------------------------------
     Filters
     --------------------------------------------------------------------- */
  function buildChips() {
    var wrap = B.$('#mapChips');
    var defs = Object.keys(B.categories).map(function (k) { return { key: k, label: B.categories[k].label, color: B.categories[k].color }; });
    defs.push({ key: 'memories', label: 'Memories', color: '#D98250' });
    var all = B.el('button', { class: 'chip', type: 'button', 'aria-pressed': 'true', text: 'All', style: '--cat: var(--ocean)' });
    all.addEventListener('click', function () {
      defs.forEach(function (d) { active.add(d.key); });
      sync();
    });
    wrap.appendChild(all);
    defs.forEach(function (d) {
      var b = B.el('button', { class: 'chip', type: 'button', 'aria-pressed': 'true', 'data-cat': d.key, text: d.label, style: '--cat:' + d.color });
      b.addEventListener('click', function () {
        // First tap from "All" isolates the category, like iOS filter chips
        if (active.size === defs.length) { active.clear(); active.add(d.key); }
        else if (active.has(d.key)) { active.delete(d.key); if (!active.size) defs.forEach(function (x) { active.add(x.key); }); }
        else active.add(d.key);
        sync();
      });
      wrap.appendChild(b);
    });
    function sync() {
      var allOn = active.size === defs.length;
      all.setAttribute('aria-pressed', String(allOn));
      B.$$('[data-cat]', wrap).forEach(function (b) { b.setAttribute('aria-pressed', String(!allOn && active.has(b.dataset.cat))); });
      applyFilters();
    }
  }

  function applyFilters() {
    if (!map) return;
    B.destinations.forEach(function (d) {
      var m = markers[d.id];
      if (active.has(d.category)) destLayer.addLayer(m); else destLayer.removeLayer(m);
    });
    if (active.has('memories')) { if (!map.hasLayer(memLayer)) memLayer.addTo(map); }
    else map.removeLayer(memLayer);
  }

  /* ---------------------------------------------------------------------
     Memory pins
     --------------------------------------------------------------------- */
  function renderMemories() {
    if (!map) return;
    memLayer.clearLayers();
    B.memories.all().forEach(function (mem) {
      var node = B.el('div', { class: 'mem-marker' + (mem.pending ? ' is-pending' : '') });
      if (mem.image_url) node.appendChild(B.el('img', { src: mem.image_url, alt: '' }));
      else node.appendChild(B.icon('wave'));
      var m = L.marker(mem.coordinates, {
        icon: L.divIcon({ className: 'marker-wrap', html: node, iconSize: [34, 34], iconAnchor: [17, 17] }),
        title: (mem.sample ? 'Sample memory: ' : 'Memory: ') + (mem.title || mem.caption),
        keyboard: true, zIndexOffset: 200
      });
      m.on('click', function () { if (!picking && !mem.pending) B.memories.view(mem.id); });
      memLayer.addLayer(m);
    });
  }

  /* ---------------------------------------------------------------------
     Inspector
     --------------------------------------------------------------------- */
  function inspect(id) {
    var d = B.destinationById(id);
    if (!d) return;
    activeId = id;
    Object.keys(markers).forEach(function (k) {
      var el = markers[k].getElement();
      if (el) el.classList.toggle('is-active', k === id);
    });

    var cat = B.categories[d.category];
    var body = B.$('#inspectorBody');
    var memories = B.memories.all().filter(function (m) { return m.destination_id === id && !m.pending; });

    var thumbs = memories.length
      ? B.el('div', { class: 'insp-thumbs' }, memories.map(function (m) {
          var b = B.el('button', { class: 'insp-thumb', type: 'button', 'aria-label': 'Open memory: ' + (m.title || m.caption) }, [
            m.image_url ? B.el('img', { src: m.image_url, alt: '' }) : B.el('span', { class: 'mc-noimg', text: '♪' }),
            B.el('span', { text: m.sample ? 'Sample' : (m.contributor_name || 'You') })
          ]);
          b.addEventListener('click', function () { B.memories.view(m.id); });
          return b;
        }))
      : B.el('p', { class: 'empty-note', text: 'No memories pinned here yet. Be the first.' });

    var related = B.destinations
      .filter(function (o) { return o.id !== id; })
      .map(function (o) { return { d: o, km: km(d, o) }; })
      .sort(function (a, b) { return a.km - b.km; })
      .slice(0, 3);

    B.$$('.player', body).forEach(function (p) { if (p._player) p._player.stop(); });
    var pinBtn = B.el('button', { class: 'btn btn--primary btn--block', type: 'button', 'data-pin-memory': '', 'data-dest': id }, [B.icon('plus'), 'Pin a memory here']);
    var player = B.soundscapePlayer(d.soundscape);

    body.replaceChildren(
      B.el('figure', { class: 'insp-media', 'data-drag-handle': '' }, [
        B.el('img', { src: d.image, alt: d.imageAlt, width: '1280', height: '800' }),
        d.imageNote ? B.el('figcaption', { text: d.imageNote }) : null
      ]),
      B.el('header', { class: 'insp-head', 'data-drag-handle': '' }, [
        B.el('h2', { id: 'inspTitle', text: d.name }),
        B.el('p', { class: 'insp-meta' }, [d.municipality + ', Batangas', B.el('span', { class: 'cat-tag', style: '--cat:' + cat.color, text: cat.label })])
      ]),
      B.el('p', { class: 'insp-desc', text: d.description }),
      B.el('section', { class: 'insp-section' }, [
        B.el('h3', { text: 'Local highlights' }),
        B.el('ul', { class: 'insp-highlights' }, d.highlights.map(function (h) { return B.el('li', { text: h }); }))
      ]),
      B.el('section', { class: 'insp-section' }, [B.el('h3', { text: 'Soundscape' }), player]),
      B.el('section', { class: 'insp-section' }, [B.el('h3', { text: 'Community memories (' + memories.length + ')' }), thumbs, pinBtn]),
      B.el('section', { class: 'insp-section' }, [
        B.el('h3', { text: 'Nearby on the map' }),
        B.el('div', { class: 'insp-related' }, related.map(function (r) {
          var b = B.el('button', { type: 'button' }, [
            B.el('img', { src: r.d.image, alt: '' }),
            B.el('span', null, [B.el('strong', { text: r.d.name }), B.el('small', { text: r.d.municipality + ' · ' + Math.round(r.km) + ' km straight-line' })]),
            B.icon('arrow')
          ]);
          b.addEventListener('click', function () { focus(r.d.id); });
          return b;
        }))
      ])
    );
    var img = body.querySelector('.insp-media img');
    img.addEventListener('error', function () { img.closest('figure').hidden = true; });

    B.sheet.open(B.$('#inspector'), { modal: !isOpen ? true : false });
  }

  function focus(id) {
    var d = B.destinationById(id);
    if (!d) return;
    if (!isOpen) { pendingFocus = id; B.map.open(); return; }
    if (!map) { inspect(id); return; }
    // Make sure its category is visible
    if (!active.has(d.category)) { active.add(d.category); B.$$('#mapChips .chip').forEach(function (c) { if (c.dataset.cat === d.category) c.setAttribute('aria-pressed', 'true'); }); applyFilters(); }
    var z = Math.max(map.getZoom(), 12);
    var pt = map.project([d.latitude, d.longitude], z);
    // keep the marker clear of the sheet (mobile) or side panel (desktop)
    pt = B.isMobile.matches ? pt.add([0, window.innerHeight * 0.22]) : pt.add([210, 0]);
    map.flyTo(map.unproject(pt, z), z, { duration: B.reducedMotion.matches ? 0 : 0.9 });
    inspect(id);
  }

  /* ---------------------------------------------------------------------
     Search
     --------------------------------------------------------------------- */
  function initSearch() {
    var input = B.$('#mapSearch');
    var list = B.$('#searchResults');
    var results = [], sel = -1;

    function run() {
      var q = input.value.trim().toLowerCase();
      if (!q) { close(); return; }
      results = [];
      B.destinations.forEach(function (d) {
        var hay = (d.name + ' ' + d.municipality + ' ' + B.categories[d.category].label + ' ' + d.highlights.join(' ')).toLowerCase();
        if (hay.indexOf(q) > -1) results.push({ type: 'dest', id: d.id, label: d.name, sub: d.municipality + ' · ' + B.categories[d.category].label, color: B.categories[d.category].color });
      });
      B.memories.all().forEach(function (m) {
        if (m.pending) return;
        var hay = ((m.title || '') + ' ' + m.caption + ' ' + (m.contributor_name || '')).toLowerCase();
        if (hay.indexOf(q) > -1) results.push({ type: 'mem', id: m.id, label: m.title || m.caption, sub: m.sample ? 'Sample memory' : 'Memory by ' + (m.contributor_name || 'Anonymous explorer'), color: '#D98250' });
      });
      sel = results.length ? 0 : -1;
      paint();
    }
    function paint() {
      list.replaceChildren();
      if (!results.length) {
        list.appendChild(B.el('li', { class: 'empty', role: 'option', 'aria-disabled': 'true', text: 'No places or memories match “' + input.value.trim() + '”.' }));
      }
      results.forEach(function (r, i) {
        var li = B.el('li', { role: 'option', id: 'sr-' + i, 'aria-selected': String(i === sel) }, [
          B.el('span', { class: 'dot', style: '--cat:' + r.color }),
          B.el('span', null, [r.label, B.el('small', { text: r.sub })])
        ]);
        li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(i); });
        list.appendChild(li);
      });
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (sel > -1) input.setAttribute('aria-activedescendant', 'sr-' + sel); else input.removeAttribute('aria-activedescendant');
    }
    function close() {
      list.hidden = true; results = []; sel = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function choose(i) {
      var r = results[i];
      if (!r) return;
      close();
      input.blur();
      if (r.type === 'dest') focus(r.id);
      else {
        var m = B.memories.all().find(function (x) { return x.id === r.id; });
        if (m && map) map.flyTo(m.coordinates, Math.max(map.getZoom(), 13), { duration: B.reducedMotion.matches ? 0 : 0.8 });
        B.memories.view(r.id);
      }
    }
    input.addEventListener('input', run);
    input.addEventListener('focus', function () { if (input.value.trim()) run(); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); sel = (sel + 1) % results.length; paint(); }
      else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); sel = (sel - 1 + results.length) % results.length; paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
      else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); close(); }
    });
  }

  /* ---------------------------------------------------------------------
     Custom pin picking
     --------------------------------------------------------------------- */
  function onMapClick(e) {
    if (!picking) return;
    var ll = e.latlng;
    var inside = ll.lat >= BOUNDS[0][0] && ll.lat <= BOUNDS[1][0] && ll.lng >= BOUNDS[0][1] && ll.lng <= BOUNDS[1][1];
    if (!inside) { B.toast('That spot is outside Batangas. Pick a place within the province.', { type: 'error' }); return; }
    if (pickMarker) map.removeLayer(pickMarker);
    pickMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="pick-marker"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false }).addTo(map);
    var cb = picking;
    endPick();
    cb({ lat: +ll.lat.toFixed(5), lng: +ll.lng.toFixed(5) });
  }

  function endPick() {
    picking = null;
    view.classList.remove('is-picking');
    B.$('#leafletMap').classList.remove('is-picking');
    B.$('#pickBanner').hidden = true;
  }

  /* ---------------------------------------------------------------------
     Open / close (history-aware so the back gesture closes the map)
     --------------------------------------------------------------------- */
  function show() {
    if (isOpen) return;
    isOpen = true;
    opener = document.activeElement;
    view.hidden = false;
    document.documentElement.classList.add('map-open');
    B.lockScroll('map', true);
    B.emit('mapchange', true);
    var ok = build();
    if (ok) setTimeout(function () { map.invalidateSize(); }, 0);
    B.$('#mapClose').focus({ preventScroll: true });
    if (pendingFocus) { var id = pendingFocus; pendingFocus = null; setTimeout(function () { focus(id); }, 60); }
  }

  function hide() {
    if (!isOpen) return;
    isOpen = false;
    if (picking) { var cb = picking; endPick(); cb(null); }
    var insp = B.$('#inspector');
    if (insp.open) insp.close();
    B.stopAudio();
    view.hidden = true;
    document.documentElement.classList.remove('map-open');
    B.lockScroll('map', false);
    B.emit('mapchange', false);
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }

  B.map = {
    isOpen: function () { return isOpen; },
    open: function () {
      if (isOpen) { if (pendingFocus) { var id = pendingFocus; pendingFocus = null; focus(id); } return; }
      history.pushState({ barakoMap: true }, '', '#map');
      pushed = true;
      show();
    },
    close: function () {
      if (!isOpen) return;
      if (pushed && history.state && history.state.barakoMap) { history.back(); return; }
      history.replaceState(null, '', location.pathname + location.search);
      hide();
    },
    focus: focus,
    /** Ask the user to tap a location. cb({lat,lng}) or cb(null) on cancel. */
    pick: function (cb) {
      B.map.open();
      if (!map) { cb(null); return; }
      picking = cb;
      view.classList.add('is-picking');
      B.$('#leafletMap').classList.add('is-picking');
      B.$('#pickBanner').hidden = false;
      var insp = B.$('#inspector');
      if (insp.open) B.sheet.close(insp);
    },
    renderMemories: renderMemories
  };

  B.initMap = function () {
    view = B.$('#mapView');
    buildChips();
    initSearch();
    B.$('#mapClose').addEventListener('click', B.map.close);
    B.$('#pickCancel').addEventListener('click', function () { var cb = picking; endPick(); if (cb) cb(null); });
    B.$('#inspector').addEventListener('close', function () {
      activeId = null;
      Object.keys(markers).forEach(function (k) { var el = markers[k].getElement(); if (el) el.classList.remove('is-active'); });
    });

    window.addEventListener('popstate', function () {
      if (history.state && history.state.barakoMap) show(); else { pushed = false; hide(); }
    });
    view.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !B.$('#inspector').open && !e.defaultPrevented && document.activeElement !== B.$('#mapSearch')) B.map.close();
    });

    // Any [data-map-focus] button opens the map on that destination
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-map-focus]');
      if (!t) return;
      var dlg = t.closest('dialog');
      if (dlg && dlg.id !== 'inspector') B.sheet.close(dlg);
      focus(t.getAttribute('data-map-focus'));
    });

    B.on('memories', function () {
      renderMemories();
      if (activeId && B.$('#inspector').open) inspect(activeId);
    });

    if (location.hash === '#map') { history.replaceState({ barakoMap: true }, '', '#map'); show(); }
  };
})(window.Barako);
