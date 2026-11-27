/* ==========================================================================
   BARAKO — passport.js
   PassportProgress model, localStorage persistence, stamp artwork,
   passport drawer, floating indicator.
   ========================================================================== */

(function (B) {
  'use strict';

  var KEY = 'barako.passport.v1';
  var empty = function () {
    return { unlocked_stamps: [], completed_challenges: [], journey_progress: 0, last_visited_destination: null };
  };

  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && Array.isArray(raw.unlocked_stamps) && Array.isArray(raw.completed_challenges)) {
        // keep only ids we know, in case data.js changes
        var ids = B.stamps.map(function (s) { return s.id; });
        raw.unlocked_stamps = raw.unlocked_stamps.filter(function (id) { return ids.indexOf(id) > -1; });
        return Object.assign(empty(), raw);
      }
    } catch (e) { /* corrupted or blocked storage: start fresh */ }
    return empty();
  }

  var state = load();
  var storageOK = true;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; }
    catch (e) {
      if (storageOK) B.toast('Progress can’t be saved in this browser (storage is blocked or full).', { type: 'error' });
      storageOK = false;
    }
  }

  var STAMP_STYLE = {
    'nasugbu':       { color: '#D98250', glyph: 'M-15 2q7.5-9 15 0t15 0M-15 10q7.5-9 15 0t15 0' },
    'taal-heritage': { color: '#A9552E', glyph: 'M-11 13V-1L0-12l11 11v14ZM-4 13V5a4 4 0 0 1 8 0v8M0-12v-5M-2.5-15h5' },
    'barako':        { color: '#3A2318', glyph: 'M-12-3h19v7a9.5 9.5 0 0 1-19 0ZM7 0a4.5 4.5 0 0 1 0 9M-6-8q-2-3 0-6M0-8q-2-3 0-6' },
    'taal-volcano':  { color: '#1B5E5B', glyph: 'M-17 13-5-7h10l12 20ZM-2-11q-3-4 1-7t1-6M-17 13h34' },
    'maculot':       { color: '#267C78', glyph: 'M-17 13-4-10 3 0l5-7 13 20ZM-17 13h34' },
    'anilao':        { color: '#0C3354', glyph: 'M-13 0q11-11 21 0-10 11-21 0ZM8 0l8-6v12ZM-7-1h.1' },
    'laiya':         { color: '#C0714F', glyph: 'M-7 3a7 7 0 0 1 14 0M-17 3h34M-12 9h24M-6 14h12M0-12v-3M-10-8l-2-2M10-8l2-2' }
  };

  var uid = 0;
  /** Returns a <span class="stamp"> containing the stamp SVG. Pure markup — no user text. */
  B.stampSVG = function (stamp, unlocked) {
    var s = typeof stamp === 'string' ? B.stamps.find(function (x) { return x.id === stamp; }) : stamp;
    var st = STAMP_STYLE[s.id];
    var id = 'sp' + (++uid);
    var ink = unlocked ? st.color : 'rgba(32,35,34,0.28)';
    var rot = unlocked ? ((s.id.length * 7) % 14) - 7 : 0;
    var label = (s.name + ' · Batangas · ').toUpperCase();
    var wrap = document.createElement('span');
    wrap.className = 'stamp';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', s.name + ' stamp, ' + (unlocked ? 'collected' : 'locked'));
    wrap.innerHTML =
      '<svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(' + rot + ' 60 60)" fill="none" stroke="' + ink + '">' +
      '<circle cx="60" cy="60" r="56" stroke-width="2.5"' + (unlocked ? '' : ' stroke-dasharray="4 5"') + '/>' +
      '<circle cx="60" cy="60" r="33" stroke-width="1.5"/>' +
      '<path id="' + id + '" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" stroke="none"/>' +
      '<text fill="' + ink + '" stroke="none" font-family="-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif" font-size="9.2" font-weight="700" letter-spacing="1.6"><textPath href="#' + id + '" textLength="272">' + label + '</textPath></text>' +
      (unlocked
        ? '<g transform="translate(60 60)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + st.glyph + '"/></g>'
        : '<g transform="translate(48 48)" stroke-width="2"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></g>') +
      '</g></svg>';
    return wrap;
  };

  /* ---------------------------------------------------------------------
     Public API
     --------------------------------------------------------------------- */
  B.passport = {
    state: function () { return state; },
    hasStamp: function (id) { return state.unlocked_stamps.indexOf(id) > -1; },
    hasChallenge: function (id) { return state.completed_challenges.indexOf(id) > -1; },
    totalProgress: function () { return Math.round((state.unlocked_stamps.length / B.stamps.length) * 100); },

    /** Mark a challenge complete; unlocks its stamp. Returns true if new. */
    complete: function (challengeId) {
      if (B.passport.hasChallenge(challengeId)) return false;
      state.completed_challenges.push(challengeId);
      var stamp = B.stamps.find(function (s) { return s.challenge === challengeId; });
      if (stamp && !B.passport.hasStamp(stamp.id)) state.unlocked_stamps.push(stamp.id);
      save();
      render(stamp && stamp.id);
      if (stamp) B.toast(stamp.name + ' stamp collected', { stamp: stamp });
      B.emit('progress', { stamp: stamp && stamp.id, challenge: challengeId });
      return true;
    },

    visit: function (stopId) {
      if (state.last_visited_destination === stopId) return;
      state.last_visited_destination = stopId;
      save();
      renderStats();
    },

    setJourneyProgress: function (pct) {
      pct = Math.round(pct);
      if (pct <= state.journey_progress) return;
      state.journey_progress = pct;
      save();
      renderStats();
    },

    reset: function () {
      state = empty();
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      render();
      B.emit('progress', { reset: true });
    },

    open: function () { render(); B.sheet.open(B.$('#passportSheet')); }
  };

  /* ---------------------------------------------------------------------
     Rendering
     --------------------------------------------------------------------- */
  function renderStats() {
    var last = state.last_visited_destination;
    var stamp = last && B.stamps.find(function (s) { return s.id === last; });
    var lastEl = B.$('#pStatLast');
    if (lastEl) lastEl.textContent = stamp ? stamp.name : '—';
    var trailEl = B.$('#pStatTrail');
    if (trailEl) trailEl.textContent = state.journey_progress + '%';
  }

  function render(newStampId) {
    var count = state.unlocked_stamps.length;
    B.$$('[data-stamp-count]').forEach(function (n) {
      n.textContent = count;
      if (n.classList.contains('tab-badge')) n.toggleAttribute('data-zero', count === 0);
    });
    B.$$('[data-stamp-total]').forEach(function (n) { n.textContent = B.stamps.length; });
    var pill = B.$('#passportPill');
    pill.style.setProperty('--ring', String(100 - B.passport.totalProgress()));

    // Stamp chips in checkpoints
    B.$$('[data-stamp-chip]').forEach(function (chip) {
      var id = chip.getAttribute('data-stamp-chip');
      var earned = B.passport.hasStamp(id);
      chip.classList.toggle('is-earned', earned);
      chip.replaceChildren(B.icon(earned ? 'check' : 'lock'), document.createTextNode(earned ? 'Stamp collected' : 'Stamp locked'));
      var cp = chip.closest('.checkpoint');
      if (cp) cp.classList.toggle('is-complete', earned);
    });

    // Passport grid
    var grid = B.$('#stampGrid');
    grid.replaceChildren();
    B.stamps.forEach(function (s) {
      var earned = B.passport.hasStamp(s.id);
      var art = B.stampSVG(s, earned);
      if (s.id === newStampId) art.classList.add('is-new');
      var target = s.id === 'barako' ? '#stop-barako' : '#stop-' + s.id;
      var goto = B.el('a', { class: 'link-btn', href: target, text: earned ? 'Revisit stop' : 'Go to checkpoint' });
      goto.addEventListener('click', function () { B.sheet.close(B.$('#passportSheet')); });
      var mapBtn = B.el('button', { class: 'link-btn', type: 'button', text: 'On the map', 'data-map-focus': s.mapId });
      grid.appendChild(B.el('li', { class: 'stamp-card ' + (earned ? 'is-earned' : 'is-locked') }, [
        art,
        B.el('h3', { text: s.name }),
        B.el('span', { class: 'stamp-state' }, [B.icon(earned ? 'check' : 'lock'), earned ? 'Collected' : 'Locked']),
        B.el('p', { text: s.requirement }),
        B.el('div', { style: 'display:flex;gap:12px;flex-wrap:wrap' }, [goto, mapBtn])
      ]));
    });

    // Trail-end summary
    var end = B.$('#trailEndStamps');
    if (end) {
      end.replaceChildren();
      B.stamps.forEach(function (s) {
        var art = B.stampSVG(s, B.passport.hasStamp(s.id));
        if (s.id === newStampId) art.classList.add('is-new');
        end.appendChild(art);
      });
    }

    // Trail nodes show stamped stops
    B.$$('[data-node]').forEach(function (a) { a.classList.toggle('is-stamped', B.passport.hasStamp(a.getAttribute('data-node'))); });

    renderStats();
  }

  B.initPassport = function () {
    render();
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-open-passport]')) { e.preventDefault(); B.passport.open(); }
      if (e.target.closest('[data-reset-progress]')) {
        B.confirm('Reset passport?', 'All stamps, completed checkpoints and trail progress in this browser will be cleared. Your pinned memories stay.', 'Reset')
          .then(function (ok) {
            if (!ok) return;
            B.passport.reset();
            B.toast('Passport reset');
          });
      }
    });
    // Another tab changed progress
    window.addEventListener('storage', function (e) { if (e.key === KEY) { state = load(); render(); B.emit('progress', { sync: true }); } });
  };
})(window.Barako);
