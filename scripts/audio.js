/* ==========================================================================
   BARAKO — audio.js
   1) Soundscape synthesizer (Web Audio). Every destination sound is an
      original in-browser synthesis, so no third-party recordings ship.
   2) Player component for synth and file/blob audio. Never autoplays;
      only one player sounds at a time.
   ========================================================================== */

(function (B) {
  'use strict';

  var ctx = null;
  var noiseBuffers = {};

  function getCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio is not supported in this browser.');
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noise(type) {
    if (noiseBuffers[type]) return noiseBuffers[type];
    var len = ctx.sampleRate * 4;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    noiseBuffers[type] = buf;
    return buf;
  }

  function noiseSource(type) {
    var s = ctx.createBufferSource();
    s.buffer = noise(type);
    s.loop = true;
    s.start();
    return s;
  }

  function filter(type, freq, q) {
    var f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    return f;
  }

  function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }

  function lfo(rate, depth, target) {
    var o = ctx.createOscillator();
    var g = gain(depth);
    o.frequency.value = rate;
    o.connect(g); g.connect(target);
    o.start();
    return o;
  }

  function chain() {
    for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]);
    return arguments[arguments.length - 1];
  }

  /* Short tonal event: sine sweep with envelope */
  function blip(out, f0, f1, dur, vol) {
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = gain(0);
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function bell(out, base, vol) {
    var partials = [0.5, 1, 1.19, 1.5, 2, 2.5, 3];
    partials.forEach(function (p, i) {
      var t = ctx.currentTime;
      var o = ctx.createOscillator();
      var g = gain(0);
      o.frequency.value = base * p;
      g.gain.linearRampToValueAtTime(vol / (i + 1.4), t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5 - i * 0.5);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 5.2);
    });
  }

  /* Each recipe wires nodes into `out` and returns a list of timers to clear. */
  var recipes = {
    waves: function (out) {
      var body = gain(0.35);
      chain(noiseSource('brown'), filter('lowpass', 900), body, out);
      lfo(0.09, 0.3, body.gain);
      var foam = gain(0.05);
      chain(noiseSource('white'), filter('highpass', 2600), foam, out);
      lfo(0.09, 0.045, foam.gain);
      return [];
    },
    underwater: function (out) {
      chain(noiseSource('brown'), filter('lowpass', 260), gain(0.9), out);
      var t = setInterval(function () {
        if (Math.random() < 0.55) {
          var f = 380 + Math.random() * 520;
          blip(out, f, f * 2.2, 0.06 + Math.random() * 0.05, 0.05);
        }
      }, 260);
      return [t];
    },
    ridge: function (out) {
      var bp = filter('bandpass', 600, 0.6);
      chain(noiseSource('white'), bp, gain(0.12), out);
      lfo(0.05, 300, bp.frequency);
      var t = setInterval(function () {
        if (Math.random() < 0.35) {
          var n = 2 + Math.floor(Math.random() * 4);
          var f = 2600 + Math.random() * 1200;
          for (var i = 0; i < n; i++) setTimeout(function () { blip(out, f, f * 1.3, 0.09, 0.03); }, i * 140);
        }
      }, 1600);
      return [t];
    },
    lake: function (out) {
      var lap = gain(0.4);
      chain(noiseSource('brown'), filter('lowpass', 520), lap, out);
      lfo(0.32, 0.18, lap.gain);
      chain(noiseSource('white'), filter('bandpass', 450, 0.4), gain(0.025), out);
      return [];
    },
    bells: function (out) {
      chain(noiseSource('brown'), filter('lowpass', 1200), gain(0.25), out);
      bell(out, 196, 0.12);
      var t = setInterval(function () { bell(out, 196, 0.12); }, 9000);
      return [t];
    },
    kettle: function (out) {
      chain(noiseSource('brown'), filter('lowpass', 380), gain(0.5), out);
      var t = setInterval(function () {
        var f = 600 + Math.random() * 900;
        blip(out, f, f * 1.6, 0.035, 0.035);
      }, 110);
      return [t];
    }
  };

  function startSynth(name) {
    getCtx();
    var master = gain(0);
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 1.2);
    var timers = recipes[name](master);
    return {
      stop: function () {
        timers.forEach(clearInterval);
        var g = master.gain;
        g.cancelScheduledValues(ctx.currentTime);
        g.setValueAtTime(g.value, ctx.currentTime);
        g.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        setTimeout(function () { master.disconnect(); }, 500);
      }
    };
  }

  /* ---------------------------------------------------------------------
     Player component
     --------------------------------------------------------------------- */
  var current = null;
  var SYNTH_LENGTH = 60;

  /**
   * opts: { title, source, kind: 'synth'|'url', synth, url, duration, dark, onListen(seconds) }
   */
  B.createPlayer = function (opts) {
    var btn = B.el('button', { class: 'player-btn', type: 'button', 'aria-label': 'Play ' + opts.title }, [B.icon('play')]);
    var range = B.el('input', { class: 'player-range', type: 'range', min: '0', max: '1000', value: '0', step: '1', 'aria-label': 'Playback position for ' + opts.title });
    var time = B.el('span', { class: 'player-time', text: '0:00 / ' + (opts.kind === 'synth' ? B.formatTime(SYNTH_LENGTH) : '–:––') });
    var err = B.el('p', { class: 'player-error', role: 'alert' });
    err.hidden = true;
    var root = B.el('div', { class: 'player' + (opts.dark ? ' player--dark' : '') }, [
      btn,
      B.el('p', { class: 'player-title', text: opts.title }),
      B.el('div', { class: 'player-row' }, [range, time]),
      B.el('p', { class: 'player-source', text: opts.source }),
      err
    ]);

    var playing = false, raf = 0, listened = 0, lastTick = 0;
    var api = { el: root, stop: stop };

    // ---- synth state
    var synth = null, elapsed = 0, startedAt = 0;
    // ---- file state
    var audio = null, knownDuration = opts.duration || 0;

    function setIcon(name, label) {
      btn.replaceChildren(B.icon(name));
      btn.setAttribute('aria-label', label + ' ' + opts.title);
    }
    function showError(msg) { err.textContent = msg; err.hidden = false; root.classList.remove('is-loading'); }

    function position() {
      if (opts.kind === 'synth') return playing ? elapsed + (ctx.currentTime - startedAt) : elapsed;
      return audio ? audio.currentTime : 0;
    }
    function duration() {
      if (opts.kind === 'synth') return SYNTH_LENGTH;
      var d = audio && audio.duration;
      return isFinite(d) && d > 0 ? d : knownDuration;
    }
    function render() {
      var p = position(), d = duration();
      time.textContent = B.formatTime(p) + ' / ' + (d ? B.formatTime(d) : '–:––');
      if (d && document.activeElement !== range) range.value = String(Math.min(1000, Math.round((p / d) * 1000)));
    }
    function tick(now) {
      if (!playing) return;
      if (lastTick) {
        listened += (now - lastTick) / 1000;
        if (opts.onListen) opts.onListen(listened);
      }
      lastTick = now;
      if (opts.kind === 'synth' && position() >= SYNTH_LENGTH) { stop(); elapsed = 0; render(); return; }
      render();
      raf = requestAnimationFrame(tick);
    }

    function play() {
      if (current && current !== api) current.stop();
      err.hidden = true;
      try {
        if (opts.kind === 'synth') {
          synth = startSynth(opts.synth);
          startedAt = ctx.currentTime;
        } else {
          if (!audio) {
            audio = new Audio();
            audio.preload = 'metadata';
            audio.src = opts.url;
            audio.addEventListener('waiting', function () { root.classList.add('is-loading'); });
            audio.addEventListener('playing', function () { root.classList.remove('is-loading'); });
            audio.addEventListener('loadedmetadata', render);
            audio.addEventListener('ended', function () { stop(); audio.currentTime = 0; render(); });
            audio.addEventListener('error', function () { stop(); showError('This audio could not be played. The file may be missing or in an unsupported format.'); });
          }
          root.classList.add('is-loading');
          var pr = audio.play();
          if (pr && pr.catch) pr.catch(function (e) { if (e.name !== 'AbortError') { stop(); showError('Playback was blocked or failed: ' + e.message); } });
        }
      } catch (e) {
        showError(e.message);
        return;
      }
      playing = true; lastTick = 0; current = api;
      setIcon('pause', 'Pause');
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      if (!playing) return;
      playing = false;
      cancelAnimationFrame(raf);
      if (opts.kind === 'synth') { elapsed = position(); synth && synth.stop(); synth = null; }
      else if (audio) audio.pause();
      root.classList.remove('is-loading');
      if (current === api) current = null;
      setIcon('play', 'Play');
    }

    btn.addEventListener('click', function () { playing ? stop() : play(); });
    range.addEventListener('input', function () {
      var d = duration();
      if (!d) return;
      var target = (Number(range.value) / 1000) * d;
      if (opts.kind === 'synth') { if (playing) startedAt = ctx.currentTime; elapsed = target; }
      else if (audio) audio.currentTime = target;
      render();
    });

    root._player = api;
    return root;
  };

  B.stopAudio = function () { if (current) current.stop(); };

  B.initAudio = function () {
    // Closing a sheet silences any player inside it
    document.addEventListener('close', function (e) {
      if (current && e.target.contains && e.target.contains(current.el)) current.stop();
    }, true);
    document.addEventListener('visibilitychange', function () { if (document.hidden) B.stopAudio(); });
  };

  /** Build a player for a soundscape key from data.js */
  B.soundscapePlayer = function (key, opts) {
    var s = B.soundscapes[key];
    if (!s) return null;
    return B.createPlayer(Object.assign({
      title: s.title,
      source: 'Synthesized ambience · an in-browser sound sketch, not a field recording',
      kind: 'synth',
      synth: s.synth
    }, opts || {}));
  };
})(window.Barako);
