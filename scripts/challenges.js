/* ==========================================================================
   BARAKO — challenges.js
   A Scratch to reveal · B Brew your barako · C Geographic parallax
   D Cultural trivia · plus the Anilao listening and Laiya map checkpoints.
   Each challenge calls B.passport.complete(id) on a real completion.
   ========================================================================== */

(function (B) {
  'use strict';

  /* =====================================================================
     A. Scratch to reveal
     ===================================================================== */
  function initScratch() {
    var wrap = B.$('#scratch');
    var canvas = B.$('#scratchCanvas');
    var meter = B.$('#scratchMeter');
    var reveal = B.$('#scratchReveal');
    var alt = B.$('#scratchAlt');
    var c = canvas.getContext('2d', { willReadFrequently: true });
    var ID = 'scratch-fortune';
    var drawing = false, last = null, moves = 0, done = false;

    function paint() {
      var r = wrap.getBoundingClientRect();
      if (!r.width) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = 'source-over';
      var g = c.createLinearGradient(0, 0, r.width, r.height);
      g.addColorStop(0, '#E9D9BE'); g.addColorStop(0.55, '#E7EEE9'); g.addColorStop(1, '#D8C3A0');
      c.fillStyle = g; c.fillRect(0, 0, r.width, r.height);
      // faint contour lines — "mist over the sea"
      c.strokeStyle = 'rgba(18,59,80,0.12)'; c.lineWidth = 1;
      for (var y = 18; y < r.height; y += 16) {
        c.beginPath();
        for (var x = 0; x <= r.width; x += 12) c.lineTo(x, y + Math.sin((x + y) / 40) * 4);
        c.stroke();
      }
      c.fillStyle = 'rgba(18,59,80,0.72)';
      c.font = '700 15px -apple-system, BlinkMacSystemFont, sans-serif';
      c.textAlign = 'center';
      c.fillText('Scratch here', r.width / 2, r.height / 2);
      meter.style.width = '0%';
    }

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function cleared() {
      var w = canvas.width, h = canvas.height;
      var data = c.getImageData(0, 0, w, h).data;
      var step = 24, total = 0, clear = 0;
      for (var y = 0; y < h; y += step) {
        for (var x = 0; x < w; x += step) {
          total++;
          if (data[(y * w + x) * 4 + 3] < 40) clear++;
        }
      }
      return clear / total;
    }

    function finish(award) {
      done = true;
      wrap.classList.add('is-done');
      reveal.hidden = false;
      alt.hidden = true;
      if (award) B.passport.complete(ID);
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (done) return;
      drawing = true; last = pos(e);
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var p = pos(e);
      c.globalCompositeOperation = 'destination-out';
      c.strokeStyle = '#000'; // opaque, so each stroke fully erases
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.lineWidth = Math.max(36, canvas.clientWidth / 9);
      c.beginPath(); c.moveTo(last.x, last.y); c.lineTo(p.x, p.y); c.stroke();
      last = p;
      if (++moves % 6 === 0) {
        var f = cleared();
        meter.style.width = Math.min(100, Math.round((f / 0.55) * 100)) + '%';
        if (f >= 0.55) finish(true);
      }
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { canvas.addEventListener(t, function () { drawing = false; }); });

    alt.addEventListener('click', function () { finish(true); });

    function reset() {
      done = false; moves = 0;
      wrap.classList.remove('is-done');
      reveal.hidden = true; alt.hidden = false;
      paint();
    }

    if (B.passport.hasChallenge(ID)) finish(false); else paint();
    var lastW = 0;
    window.addEventListener('resize', function () {
      if (!done && wrap.clientWidth !== lastW) { lastW = wrap.clientWidth; paint(); }
    });
    return reset;
  }

  /* =====================================================================
     B. Brew your barako
     ===================================================================== */
  function initBrew() {
    var list = B.$('#brewList');
    var status = B.$('#brewStatus');
    var ID = 'brew-barako';
    var GAP = 8;

    function shuffled() {
      var a = B.brewSteps.slice();
      do {
        for (var i = a.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = a[i]; a[i] = a[j]; a[j] = t;
        }
      } while (a.every(function (s, i) { return s.id === B.brewSteps[i].id; }));
      return a;
    }

    function order() { return B.$$('.brew-item', list).map(function (li) { return li.dataset.id; }); }

    function refreshButtons() {
      var items = B.$$('.brew-item', list);
      items.forEach(function (li, i) {
        li.querySelector('[data-up]').disabled = i === 0;
        li.querySelector('[data-down]').disabled = i === items.length - 1;
        li.classList.remove('is-right', 'is-off');
      });
    }

    function move(li, dir) {
      var sib = dir < 0 ? li.previousElementSibling : li.nextElementSibling;
      if (!sib) return;
      if (dir < 0) list.insertBefore(li, sib); else list.insertBefore(sib, li);
      refreshButtons();
      var label = li.querySelector('.brew-label').textContent;
      status.textContent = label + ' moved to step ' + (order().indexOf(li.dataset.id) + 1) + '.';
      li.querySelector(dir < 0 ? '[data-up]' : '[data-down]').focus();
    }

    function render(steps) {
      list.replaceChildren();
      steps.forEach(function (s) {
        var handle = B.el('button', { class: 'brew-handle', type: 'button', 'aria-label': 'Drag ' + s.label, tabindex: '-1' });
        var up = B.el('button', { type: 'button', 'data-up': '', 'aria-label': 'Move ' + s.label + ' earlier', text: '↑' });
        var down = B.el('button', { type: 'button', 'data-down': '', 'aria-label': 'Move ' + s.label + ' later', text: '↓' });
        var li = B.el('li', { class: 'brew-item', 'data-id': s.id }, [
          handle,
          B.el('span', { class: 'brew-label', text: s.label }),
          B.el('span', { class: 'brew-moves' }, [up, down])
        ]);
        up.addEventListener('click', function () { move(li, -1); });
        down.addEventListener('click', function () { move(li, 1); });
        wireDrag(li, handle);
        list.appendChild(li);
      });
      refreshButtons();
    }

    function wireDrag(li, handle) {
      var startY = 0, active = false;
      handle.addEventListener('pointerdown', function (e) {
        active = true; startY = e.clientY;
        li.classList.add('is-dragging');
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      handle.addEventListener('pointermove', function (e) {
        if (!active) return;
        var dy = e.clientY - startY;
        var next = li.nextElementSibling, prev = li.previousElementSibling;
        if (next && dy > next.offsetHeight / 2 + GAP) {
          list.insertBefore(next, li); startY += next.offsetHeight + GAP;
        } else if (prev && dy < -(prev.offsetHeight / 2 + GAP)) {
          list.insertBefore(li, prev); startY -= prev.offsetHeight + GAP;
        }
        li.style.transform = 'translateY(' + (e.clientY - startY) + 'px)';
      });
      function end() {
        if (!active) return;
        active = false;
        li.classList.remove('is-dragging');
        li.style.transform = '';
        refreshButtons();
      }
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }

    B.$('#brewCheck').addEventListener('click', function () {
      var o = order();
      var right = 0;
      B.$$('.brew-item', list).forEach(function (li, i) {
        var ok = li.dataset.id === B.brewSteps[i].id;
        if (ok) right++;
        li.classList.toggle('is-right', ok);
        li.classList.toggle('is-off', !ok);
      });
      if (right === o.length) {
        status.textContent = 'A strong, fragrant cup. Roast, grind, boil, simmer, strain — that’s one way Batangas homes still brew it.';
        B.passport.complete(ID);
      } else {
        status.textContent = right + ' of ' + o.length + ' steps are in place. Adjust the highlighted ones and pour again.';
        list.classList.remove('is-shaking'); void list.offsetWidth; list.classList.add('is-shaking');
      }
    });
    B.$('#brewShuffle').addEventListener('click', function () { render(shuffled()); status.textContent = 'Shuffled. Put the steps back in order.'; });

    function reset() { render(shuffled()); status.textContent = ''; }
    if (B.passport.hasChallenge(ID)) { render(B.brewSteps); status.textContent = 'You’ve brewed this one. Shuffle to try again.'; }
    else reset();
    return reset;
  }

  /* =====================================================================
     C. Geographic parallax
     ===================================================================== */
  function initParallax() {
    var scene = B.$('#scene');
    var layers = B.$$('[data-depth]', scene);
    var ID = 'parallax-taal';
    var found = new Set();
    var ticking = false, visible = false;

    function update() {
      ticking = false;
      if (B.reducedMotion.matches || !visible) return;
      var r = scene.getBoundingClientRect();
      var offset = (r.top + r.height / 2) - window.innerHeight / 2;
      layers.forEach(function (l) {
        l.style.transform = 'translate3d(0,' + (offset * parseFloat(l.dataset.depth) * 0.35).toFixed(1) + 'px,0)';
      });
    }
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible) update(); }).observe(scene);
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });

    function mark(layer) {
      found.add(layer);
      var hs = B.$('.hotspot[data-layer="' + layer + '"]', scene);
      hs.classList.add('is-found');
      hs.setAttribute('aria-pressed', 'true');
      var item = B.$('[data-layer-item="' + layer + '"]');
      item.classList.add('is-found');
      hs.querySelector('span').textContent = item.querySelector('strong').textContent;
    }

    B.$$('.hotspot', scene).forEach(function (hs) {
      hs.setAttribute('aria-pressed', 'false');
      hs.addEventListener('click', function () {
        mark(hs.dataset.layer);
        if (found.size === 3) B.passport.complete(ID);
      });
    });

    var labels = { ridge: 'Background', island: 'Middle ground', lake: 'Foreground' };
    function reset() {
      found.clear();
      B.$$('.hotspot', scene).forEach(function (hs) {
        hs.classList.remove('is-found'); hs.setAttribute('aria-pressed', 'false');
        hs.querySelector('span').textContent = labels[hs.dataset.layer];
      });
      B.$$('[data-layer-item]').forEach(function (li) { li.classList.remove('is-found'); });
    }
    if (B.passport.hasChallenge(ID)) ['ridge', 'island', 'lake'].forEach(mark);
    return reset;
  }

  /* =====================================================================
     D. Cultural trivia (shared engine)
     ===================================================================== */
  function initTrivia(root) {
    var ID = root.dataset.trivia;
    var qs = B.trivia[ID];
    var i = 0;

    function progress() {
      return B.el('div', { class: 'trivia-progress', 'aria-hidden': 'true' }, qs.map(function (_, k) {
        return B.el('span', { class: k < i ? 'is-done' : k === i ? 'is-now' : '' });
      }));
    }

    function renderQuestion() {
      var q = qs[i];
      var feedback = B.el('div', { class: 'trivia-feedback', role: 'status' });
      feedback.hidden = true;
      var actions = B.el('div', { class: 'trivia-actions' });
      var qId = ID + '-q' + i;
      var opts = q.options.map(function (text, k) {
        var b = B.el('button', { class: 'trivia-opt', type: 'button', text: text });
        b.addEventListener('click', function () { answer(k, b, opts, feedback, actions); });
        return b;
      });
      root.replaceChildren(
        progress(),
        B.el('p', { class: 'trivia-q', id: qId, text: 'Question ' + (i + 1) + ' of ' + qs.length + ': ' + q.q }),
        B.el('div', { class: 'trivia-options', role: 'group', 'aria-labelledby': qId }, opts),
        feedback,
        actions
      );
    }

    function answer(k, btn, opts, feedback, actions) {
      var q = qs[i];
      var correct = k === q.answer;
      btn.classList.add(correct ? 'is-correct' : 'is-wrong');
      btn.setAttribute('aria-disabled', 'true');
      feedback.hidden = false;
      actions.replaceChildren();
      if (correct) {
        opts.forEach(function (o) { o.setAttribute('aria-disabled', 'true'); });
        btn.appendChild(B.icon('check'));
        feedback.replaceChildren(B.el('strong', { text: 'Correct.' }), document.createTextNode(q.explain));
        var last = i === qs.length - 1;
        var next = B.el('button', { class: 'btn btn--primary btn--sm', type: 'button', text: last ? 'Finish' : 'Next question' });
        next.addEventListener('click', function () {
          if (last) { B.passport.complete(ID); renderDone(); }
          else { i++; renderQuestion(); root.querySelector('.trivia-opt').focus(); }
        });
        actions.appendChild(next);
        next.focus();
      } else {
        feedback.replaceChildren(B.el('strong', { text: 'Not quite.' }), document.createTextNode('Have another look and try again.'));
      }
    }

    function renderDone() {
      var again = B.el('button', { class: 'btn btn--quiet btn--sm', type: 'button', text: 'Play again' });
      again.addEventListener('click', function () { i = 0; renderQuestion(); });
      root.replaceChildren(
        B.el('div', { class: 'trivia-feedback', role: 'status' }, [
          B.el('strong', { text: 'All ' + qs.length + ' answered correctly.' }),
          document.createTextNode('Stamp collected — replay any time.')
        ]),
        B.el('div', { class: 'trivia-actions' }, [again])
      );
    }

    function reset() { i = 0; renderQuestion(); }
    if (B.passport.hasChallenge(ID)) renderDone(); else renderQuestion();
    return reset;
  }

  /* =====================================================================
     Anilao — listen for 10 seconds
     ===================================================================== */
  function initListen() {
    var ID = 'listen-anilao';
    var fill = B.$('#listenFill');
    function makePlayer() {
      return B.soundscapePlayer('underwater', {
        dark: true,
        onListen: function (s) {
          if (B.passport.hasChallenge(ID)) return;
          fill.style.width = Math.min(100, (s / 10) * 100) + '%';
          if (s >= 10) B.passport.complete(ID);
        }
      });
    }
    function sync() { fill.style.width = B.passport.hasChallenge(ID) ? '100%' : '0%'; }
    var player = makePlayer();
    B.$('#anilaoPlayer').appendChild(player);
    sync();
    return function reset() {
      // fresh player so the listened counter restarts
      player._player.stop();
      var fresh = makePlayer();
      player.replaceWith(fresh); player = fresh;
      sync();
    };
  }

  /* =====================================================================
     Laiya — find it on the map (completion handled in map.js on marker tap)
     ===================================================================== */
  function initLocate() {
    B.$('#locateLaiya').addEventListener('click', function () {
      B.map.open();
      if (!B.passport.hasChallenge('locate-laiya')) B.toast('Find Laiya’s pin and tap it. Look to the eastern coast.', { duration: 4200 });
    });
  }

  B.initChallenges = function () {
    var resets = [initScratch(), initBrew(), initParallax(), initListen()];
    B.$$('[data-trivia]').forEach(function (root) { resets.push(initTrivia(root)); });
    initLocate();
    B.on('progress', function (d) { if (d && d.reset) resets.forEach(function (r) { r(); }); });
  };
})(window.Barako);
