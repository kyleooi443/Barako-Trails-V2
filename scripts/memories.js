/* ==========================================================================
   BARAKO — memories.js
   Pin a Memory: IndexedDB persistence (this browser only), the four-step
   submission sheet, media validation, memory viewer and community feed.
   ========================================================================== */

(function (B) {
  'use strict';

  var MAX_IMAGE = 10 * 1024 * 1024;
  var MAX_AUDIO = 10 * 1024 * 1024;
  var MAX_AUDIO_SECONDS = 180;
  var MAX_RECORD_SECONDS = 30;
  var IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  var AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'audio/webm'];

  var cache = [];       // hydrated local memories (+ pending)
  var dbPromise = null;
  var dbError = null;

  /* =====================================================================
     IndexedDB
     ===================================================================== */
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('This browser does not support local storage for memories.')); return; }
      var req = indexedDB.open('barako', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('memories', { keyPath: 'id' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Could not open local storage.')); };
      req.onblocked = function () { reject(new Error('Local storage is blocked by another open tab.')); };
    });
    return dbPromise;
  }

  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction('memories', mode);
        var store = t.objectStore('memories');
        var out = fn(store);
        t.oncomplete = function () { resolve(out && out.result); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('Saving was interrupted.')); };
      });
    });
  }

  function hydrate(rec) {
    var m = Object.assign({}, rec);
    m.image_url = rec.image_blob ? URL.createObjectURL(rec.image_blob) : null;
    if (rec.audio_blob) m.audio_url = URL.createObjectURL(rec.audio_blob);
    return m;
  }

  function release(m) {
    if (m.image_blob && m.image_url) URL.revokeObjectURL(m.image_url);
    if (m.audio_blob && m.audio_url) URL.revokeObjectURL(m.audio_url);
  }

  /* =====================================================================
     Public API
     ===================================================================== */
  B.memories = {
    all: function () { return cache.concat(B.sampleMemories); },
    find: function (id) { return B.memories.all().find(function (m) { return m.id === id; }); },
    view: view,
    openForm: openForm
  };

  function changed() {
    renderFeed();
    B.emit('memories', B.memories.all());
  }

  /* =====================================================================
     Small helpers
     ===================================================================== */
  // Strip control characters and trim; text is always rendered via textContent.
  function clean(s, max) {
    return String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
  }

  function readHead(file, n) {
    return file.slice(0, n).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function sniffImage(bytes) {
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
    var riff = String.fromCharCode.apply(null, bytes.slice(0, 4));
    var webp = String.fromCharCode.apply(null, bytes.slice(8, 12));
    if (riff === 'RIFF' && webp === 'WEBP') return 'image/webp';
    return null;
  }

  function decodeImage(file) {
    if (window.createImageBitmap) return createImageBitmap(file);
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { resolve(img); URL.revokeObjectURL(url); };
      img.onerror = function () { reject(new Error('decode')); URL.revokeObjectURL(url); };
      img.src = url;
    });
  }

  /** Validate, decode and re-encode (max 1600px). Re-encoding drops EXIF, including GPS. */
  function processImage(file) {
    if (IMAGE_TYPES.indexOf(file.type) === -1) return Promise.reject(new Error('Please choose a JPEG, PNG or WebP image.'));
    if (file.size > MAX_IMAGE) return Promise.reject(new Error('That image is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is 10 MB.'));
    return readHead(file, 12).then(function (head) {
      if (!sniffImage(head)) throw new Error('That file doesn’t look like a real JPEG, PNG or WebP image.');
      return decodeImage(file);
    }).catch(function (e) {
      throw e.message === 'decode' || e.name === 'InvalidStateError' || e.name === 'EncodingError'
        ? new Error('The image could not be read. It may be damaged.') : e;
    }).then(function (bmp) {
      var w = bmp.width, h = bmp.height, max = 1600;
      var scale = Math.min(1, max / Math.max(w, h));
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      if (bmp.close) bmp.close();
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('The image could not be processed.')); }, 'image/jpeg', 0.85);
      });
    });
  }

  function audioDuration(url) {
    return new Promise(function (resolve) {
      var a = new Audio();
      a.preload = 'metadata';
      a.onloadedmetadata = function () { resolve(a.duration); };
      a.onerror = function () { resolve(NaN); };
      a.src = url;
    });
  }

  /** Spotify / YouTube URL → official embed, or null. */
  function parseLink(raw) {
    var u;
    try { u = new URL(raw.trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    var host = u.hostname.replace(/^www\./, '');
    if (host === 'open.spotify.com') {
      var sm = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]{22})\/?$/);
      if (sm) return { provider: 'spotify', label: 'Spotify ' + sm[1], embed: 'https://open.spotify.com/embed/' + sm[1] + '/' + sm[2], url: u.href };
    }
    var yid = null;
    if (host === 'youtu.be') yid = u.pathname.slice(1).split('/')[0];
    else if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].indexOf(host) > -1) {
      if (u.pathname === '/watch') yid = u.searchParams.get('v');
      else { var ym = u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/); if (ym) yid = ym[1]; }
    }
    if (yid && /^[A-Za-z0-9_-]{11}$/.test(yid)) return { provider: 'youtube', label: 'YouTube video', embed: 'https://www.youtube-nocookie.com/embed/' + yid, url: 'https://www.youtube.com/watch?v=' + yid };
    return null;
  }
  B.parseSoundLink = parseLink;

  function nearestDestination(lat, lng) {
    var best = null, bestD = Infinity;
    B.destinations.forEach(function (d) {
      var dd = Math.hypot((d.latitude - lat) * 111, (d.longitude - lng) * 108);
      if (dd < bestD) { bestD = dd; best = d; }
    });
    return { d: best, km: bestD };
  }

  /* =====================================================================
     Sound rendering (viewer)
     ===================================================================== */
  function soundBlock(m) {
    if (m.audio_type === 'synth') return B.soundscapePlayer(m.audio_url);
    if (m.audio_type === 'file' || m.audio_type === 'record') {
      return B.createPlayer({
        title: m.audio_type === 'record' ? 'Ambient recording' : (m.audio_name || 'Attached audio'),
        source: 'Shared by ' + (m.contributor_name || 'Anonymous explorer'),
        kind: 'url', url: m.audio_url, duration: m.audio_duration
      });
    }
    if (m.audio_type === 'spotify' || m.audio_type === 'youtube') {
      var link = parseLink(m.audio_url);
      if (!link) return null;
      var load = B.el('button', { class: 'btn btn--quiet btn--sm', type: 'button', text: 'Load ' + (link.provider === 'spotify' ? 'Spotify' : 'YouTube') + ' player' });
      var gate = B.el('div', { class: 'embed-gate' }, [
        B.el('p', { text: 'This memory links to a ' + link.label + '. Loading the player connects to ' + (link.provider === 'spotify' ? 'Spotify' : 'YouTube') + '; nothing plays until you press play there.' }),
        B.el('div', { class: 'trivia-actions' }, [load, B.el('a', { class: 'link-btn', href: link.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open link' })])
      ]);
      load.addEventListener('click', function () {
        B.stopAudio();
        var frame = B.el('iframe', {
          class: 'embed-frame' + (link.provider === 'youtube' ? ' embed-frame--youtube' : ''),
          src: link.embed, title: link.label + ' player', loading: 'lazy',
          height: link.provider === 'spotify' ? '152' : null,
          allow: 'encrypted-media; picture-in-picture; clipboard-write',
          referrerpolicy: 'strict-origin-when-cross-origin',
          sandbox: 'allow-scripts allow-same-origin allow-popups allow-presentation'
        });
        gate.replaceWith(frame);
      });
      return gate;
    }
    return null;
  }

  /* =====================================================================
     Viewer
     ===================================================================== */
  function view(id) {
    var m = B.memories.find(id);
    if (!m) return;
    var dest = m.destination_id && B.destinationById(m.destination_id);
    var date = new Date(m.created_at);
    var where = dest ? dest.name : 'Custom pin · ' + m.coordinates[0].toFixed(4) + ', ' + m.coordinates[1].toFixed(4);
    var body = B.$('#memoryBody');
    B.$$('.player', body).forEach(function (p) { if (p._player) p._player.stop(); });

    var actions = [];
    var showOnMap = B.el('button', { class: 'btn btn--quiet btn--sm', type: 'button' }, [B.icon('map'), 'Show on map']);
    showOnMap.addEventListener('click', function () {
      B.sheet.close(B.$('#memorySheet'));
      if (dest) B.map.focus(dest.id); else B.map.open();
    });
    actions.push(showOnMap);
    if (!m.sample) {
      var del = B.el('button', { class: 'btn btn--quiet btn--sm', type: 'button' }, [B.icon('trash'), 'Delete']);
      del.addEventListener('click', function () { remove(m); });
      actions.push(del);
    }

    var sound = soundBlock(m);
    body.replaceChildren(
      m.image_url ? B.el('figure', { class: 'mem-photo', 'data-drag-handle': '' }, [B.el('img', { src: m.image_url, alt: m.caption })]) : null,
      B.el('header', { class: 'mem-head', 'data-drag-handle': '' }, [
        m.sample ? B.el('span', { class: 'mem-sample', text: 'Sample content' }) : null,
        B.el('h2', { id: 'memViewTitle', text: m.title || m.caption }),
        B.el('p', { class: 'mem-byline', text: (m.contributor_name || 'Anonymous explorer') + ' · ' + where + (m.sample ? '' : ' · ' + date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) })
      ]),
      m.title ? B.el('p', { class: 'mem-caption', text: m.caption }) : null,
      m.story ? B.el('section', { class: 'insp-section' }, [B.el('h3', { text: 'Story' }), B.el('p', { class: 'mem-story', text: m.story })]) : null,
      sound ? B.el('section', { class: 'insp-section' }, [B.el('h3', { text: 'Soundscape' }), sound]) : null,
      !m.sample ? B.el('p', { class: 'field-help', text: 'Saved in this browser only. Not visible to other visitors.' }) : null,
      B.el('div', { class: 'mem-actions' }, actions)
    );
    var img = body.querySelector('.mem-photo img');
    if (img) img.addEventListener('error', function () { img.closest('figure').hidden = true; });
    B.sheet.open(B.$('#memorySheet'));
  }

  function remove(m) {
    B.confirm('Delete this memory?', 'It will be removed from this browser. This can’t be undone.', 'Delete').then(function (ok) {
      if (!ok) return;
      tx('readwrite', function (s) { return s.delete(m.id); }).then(function () {
        cache = cache.filter(function (x) { return x.id !== m.id; });
        release(m);
        B.sheet.close(B.$('#memorySheet'));
        changed();
        B.toast('Memory deleted');
      }).catch(function (e) {
        B.toast('Could not delete: ' + (e && e.message ? e.message : 'storage error'), { type: 'error' });
      });
    });
  }

  /* =====================================================================
     Feed
     ===================================================================== */
  function renderFeed() {
    var grid = B.$('#memoryGrid');
    var list = B.memories.all().filter(function (m) { return !m.pending; });
    var own = list.filter(function (m) { return !m.sample; }).length;
    B.$('#memoriesCount').textContent = own === 1
      ? '1 memory pinned in this browser, plus ' + B.sampleMemories.length + ' samples.'
      : own + ' memories pinned in this browser, plus ' + B.sampleMemories.length + ' samples.';
    grid.replaceChildren();
    list.forEach(function (m) {
      var dest = m.destination_id && B.destinationById(m.destination_id);
      var flags = [];
      if (m.sample) flags.push(B.el('span', { class: 'mc-flag', text: 'Sample' }));
      if (m.audio_type && m.audio_type !== 'none') flags.push(B.el('span', { class: 'mc-flag mc-flag--sound' }, [B.icon('wave'), 'Sound']));
      var btn = B.el('button', { class: 'memory-card', type: 'button' }, [
        B.el('figure', null, [m.image_url ? B.el('img', { src: m.image_url, alt: '', loading: 'lazy' }) : B.el('span', { class: 'mc-noimg', text: m.caption })]),
        B.el('span', { class: 'mc-flags' }, flags),
        B.el('span', { class: 'mc-body' }, [
          B.el('strong', { text: m.title || m.caption }),
          B.el('small', { text: (m.contributor_name || 'Anonymous explorer') + ' · ' + (dest ? dest.name : 'Custom pin') })
        ])
      ]);
      btn.addEventListener('click', function () { view(m.id); });
      grid.appendChild(B.el('li', null, [btn]));
    });
  }

  /* =====================================================================
     Pin a Memory form
     ===================================================================== */
  var form = {};
  var step = 1;
  var recorder = null, recTimer = 0, recStream = null;

  function resetForm() {
    if (form.photo) URL.revokeObjectURL(form.photo.url);
    if (form.sound && form.sound.url) URL.revokeObjectURL(form.sound.url);
    stopRecording(true);
    form = { destination_id: null, coords: null, custom: false, photo: null, sound: { type: 'none' } };
    step = 1;
    B.$('#pinForm').reset();
    B.$$('.field-error', B.$('#pinSheet')).forEach(function (e) { e.textContent = ''; });
    B.$$('[aria-invalid]', B.$('#pinSheet')).forEach(function (e) { e.removeAttribute('aria-invalid'); });
    B.$('#submitState').hidden = true;
    setPhoto(null);
    setSoundTab('none');
    B.$('#linkParsed').textContent = '';
    renderPlaces('');
    renderLocation();
    goTo(1);
  }

  function openForm(destId) {
    if (dbError) { B.toast(dbError, { type: 'error', duration: 5000 }); return; }
    resetForm();
    if (destId) { form.destination_id = destId; var d = B.destinationById(destId); form.coords = [d.latitude, d.longitude]; renderPlaces(''); renderLocation(); }
    B.sheet.open(B.$('#pinSheet'));
  }

  function goTo(n) {
    step = n;
    B.$$('.pin-step').forEach(function (fs) { fs.hidden = Number(fs.dataset.step) !== n; });
    B.$('#pinStepLabel').textContent = n + ' of 4';
    B.$('#pinProgress').style.width = (n * 25) + '%';
    B.$('#pinBack').disabled = n === 1;
    B.$('#pinNext').textContent = n === 4 ? 'Pin memory' : 'Next';
    B.$('#err-submit').textContent = '';
    var scroller = B.$('#pinSheet .sheet-scroll');
    scroller.scrollTop = 0;
    var legend = B.$('.pin-step[data-step="' + n + '"] .pin-legend');
    legend.setAttribute('tabindex', '-1');
    if (B.$('#pinSheet').open) legend.focus({ preventScroll: true });
  }

  /* Step 1 — location */
  function renderPlaces(q) {
    var ul = B.$('#placeList');
    q = q.trim().toLowerCase();
    ul.replaceChildren();
    var shown = B.destinations.filter(function (d) { return !q || (d.name + ' ' + d.municipality).toLowerCase().indexOf(q) > -1; });
    if (!shown.length) ul.appendChild(B.el('li', { class: 'empty-note', text: 'No matching places. Try dropping a custom pin.' }));
    shown.forEach(function (d) {
      var on = !form.custom && form.destination_id === d.id;
      var b = B.el('button', { class: 'place-opt', type: 'button', role: 'radio', 'aria-checked': String(on) }, [
        B.el('img', { src: d.image, alt: '' }),
        B.el('span', null, [d.name, B.el('small', { text: d.municipality + ' · ' + B.categories[d.category].label })]),
        B.el('span', { class: 'tick' }, on ? [B.icon('check')] : [])
      ]);
      b.addEventListener('click', function () {
        form.destination_id = d.id; form.custom = false; form.coords = [d.latitude, d.longitude];
        B.$('#err-location').textContent = '';
        renderPlaces(B.$('#pinPlaceSearch').value);
        renderLocation();
      });
      ul.appendChild(B.el('li', null, [b]));
    });
  }

  function renderLocation() {
    var el = B.$('#selectedLoc');
    if (!form.coords) { el.textContent = ''; return; }
    var d = form.destination_id && B.destinationById(form.destination_id);
    el.textContent = form.custom
      ? 'Custom pin at ' + form.coords[0].toFixed(5) + ', ' + form.coords[1].toFixed(5) + (d ? ' (near ' + d.name + ')' : '')
      : 'Selected: ' + d.name + ' · ' + form.coords[0].toFixed(4) + ', ' + form.coords[1].toFixed(4);
  }

  function pickOnMap() {
    var sheet = B.$('#pinSheet');
    B.sheet.close(sheet);
    setTimeout(function () {
      B.map.pick(function (ll) {
        if (ll) {
          var near = nearestDestination(ll.lat, ll.lng);
          form.custom = true;
          form.coords = [ll.lat, ll.lng];
          form.destination_id = near.km <= 10 ? near.d.id : null;
          B.$('#err-location').textContent = '';
        }
        renderPlaces(B.$('#pinPlaceSearch').value);
        renderLocation();
        B.sheet.open(sheet, { keepScroll: true });
        goTo(1);
      });
    }, 320);
  }

  /* Step 2 — photo */
  function setPhoto(p) {
    if (form.photo && (!p || p.url !== form.photo.url)) URL.revokeObjectURL(form.photo.url);
    form.photo = p;
    B.$('#photoEmpty').hidden = !!p;
    B.$('#photoPreview').hidden = !p;
    if (p) B.$('#photoImg').src = p.url; else B.$('#photoImg').removeAttribute('src');
  }

  function handlePhoto(file) {
    var err = B.$('#err-photo');
    var label = B.$('#photoEmpty span');
    err.textContent = '';
    if (!file) return;
    label.textContent = 'Processing…';
    B.$('#photoEmpty').hidden = false; B.$('#photoPreview').hidden = true;
    processImage(file).then(function (blob) {
      setPhoto({ blob: blob, url: URL.createObjectURL(blob) });
    }).catch(function (e) {
      err.textContent = e.message;
      setPhoto(form.photo); // keep previous photo if there was one
    }).then(function () {
      label.textContent = 'Choose a photo';
      B.$('#photoInput').value = '';
    });
  }

  /* Step 4 — sound */
  function setSoundTab(type) {
    B.$$('#soundTabs [role="radio"]').forEach(function (b) {
      var on = b.dataset.sound === type;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    B.$$('.sound-pane').forEach(function (p) { p.hidden = p.dataset.pane !== type; });
    if (type !== 'record') stopRecording(true);
    if (form.sound && form.sound.url) URL.revokeObjectURL(form.sound.url);
    form.sound = { type: type };
    B.$('#soundPreview').replaceChildren();
    B.$('#err-audio').textContent = '';
    B.$('#err-link').textContent = '';
    if (type === 'link') onLinkInput();
  }

  function previewAudio(title, duration) {
    B.$('#soundPreview').replaceChildren(B.createPlayer({
      title: title, source: 'Preview', kind: 'url', url: form.sound.url, duration: duration
    }));
  }

  function handleAudio(file) {
    var err = B.$('#err-audio');
    err.textContent = '';
    B.$('#soundPreview').replaceChildren();
    if (form.sound.url) { URL.revokeObjectURL(form.sound.url); form.sound.url = null; form.sound.blob = null; }
    if (!file) return;
    var type = (file.type || '').split(';')[0];
    if (AUDIO_TYPES.indexOf(type) === -1) { err.textContent = 'Please choose an MP3, M4A, WAV, OGG or WebM audio file.'; B.$('#audioInput').value = ''; return; }
    if (file.size > MAX_AUDIO) { err.textContent = 'That file is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is 10 MB.'; B.$('#audioInput').value = ''; return; }
    var url = URL.createObjectURL(file);
    audioDuration(url).then(function (d) {
      if (isNaN(d)) { URL.revokeObjectURL(url); err.textContent = 'This audio file could not be read by your browser.'; B.$('#audioInput').value = ''; return; }
      if (isFinite(d) && d > MAX_AUDIO_SECONDS) { URL.revokeObjectURL(url); err.textContent = 'That clip is ' + B.formatTime(d) + ' long. Please keep it under 3 minutes.'; B.$('#audioInput').value = ''; return; }
      form.sound = { type: 'file', blob: file, url: url, duration: isFinite(d) ? d : 0, name: clean(file.name, 80) };
      previewAudio(form.sound.name, form.sound.duration);
    });
  }

  function startRecording() {
    var err = B.$('#err-audio');
    err.textContent = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      err.textContent = 'Recording isn’t supported in this browser. Try uploading a file instead.'; return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recStream = stream;
      var chunks = [];
      recorder = new MediaRecorder(stream);
      var started = Date.now();
      recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        var secs = Math.min(MAX_RECORD_SECONDS, (Date.now() - started) / 1000);
        stream.getTracks().forEach(function (t) { t.stop(); });
        recStream = null;
        if (recorder && recorder._discard) { recorder = null; return; }
        recorder = null;
        var blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' });
        if (!blob.size) { err.textContent = 'Nothing was recorded. Please try again.'; return; }
        if (form.sound.url) URL.revokeObjectURL(form.sound.url);
        form.sound = { type: 'record', blob: blob, url: URL.createObjectURL(blob), duration: secs };
        previewAudio('Ambient recording', secs);
      };
      recorder.start();
      var btn = B.$('#recBtn');
      btn.classList.add('is-recording'); btn.setAttribute('aria-label', 'Stop recording');
      recTimer = setInterval(function () {
        var s = (Date.now() - started) / 1000;
        B.$('#recTime').textContent = B.formatTime(s) + ' / ' + B.formatTime(MAX_RECORD_SECONDS);
        if (s >= MAX_RECORD_SECONDS) stopRecording();
      }, 250);
    }).catch(function (e) {
      err.textContent = e.name === 'NotAllowedError'
        ? 'Microphone access was denied. Allow it in your browser settings, or upload a file.'
        : 'Could not start recording: ' + e.message;
    });
  }

  function stopRecording(discard) {
    clearInterval(recTimer);
    var btn = B.$('#recBtn');
    btn.classList.remove('is-recording'); btn.setAttribute('aria-label', 'Start recording');
    B.$('#recTime').textContent = '0:00 / ' + B.formatTime(MAX_RECORD_SECONDS);
    if (recorder && recorder.state !== 'inactive') { recorder._discard = !!discard; recorder.stop(); }
    else if (recStream) { recStream.getTracks().forEach(function (t) { t.stop(); }); recStream = null; }
  }

  function onLinkInput() {
    var v = B.$('#fLink').value.trim();
    var out = B.$('#linkParsed');
    B.$('#err-link').textContent = '';
    B.$('#fLink').removeAttribute('aria-invalid');
    if (!v) { out.textContent = ''; form.sound = { type: 'link' }; return; }
    var p = parseLink(v);
    out.textContent = p ? 'Recognised: ' + p.label + '. It will load only when someone chooses to play it.' : '';
    form.sound = p ? { type: p.provider, link: p } : { type: 'link' };
  }

  /* Validation per step */
  function validate(n) {
    if (n === 1 && !form.coords) { B.$('#err-location').textContent = 'Choose a place or drop a custom pin.'; return false; }
    if (n === 3) {
      var cap = B.$('#fCaption');
      if (!clean(cap.value, 200)) {
        cap.setAttribute('aria-invalid', 'true');
        B.$('#err-caption').textContent = 'Add a short caption.';
        cap.focus();
        return false;
      }
      cap.removeAttribute('aria-invalid');
      B.$('#err-caption').textContent = '';
    }
    if (n === 4) {
      if (form.sound.type === 'link') {
        if (B.$('#fLink').value.trim()) {
          B.$('#fLink').setAttribute('aria-invalid', 'true');
          B.$('#err-link').textContent = 'Use a Spotify track, album, playlist, episode or show link, or a YouTube video link (https).';
          return false;
        }
        form.sound = { type: 'none' }; // empty link field = no sound
      }
      if (form.sound.type === 'record' && !form.sound.blob) {
        if (recorder) { B.$('#err-audio').textContent = 'Stop the recording first.'; return false; }
        form.sound = { type: 'none' };
      }
      if (form.sound.type === 'file' && !form.sound.blob) form.sound = { type: 'none' };
    }
    return true;
  }

  /* Submit with optimistic pin + rollback */
  function submit() {
    var next = B.$('#pinNext'), back = B.$('#pinBack');
    var state = B.$('#submitState'), bar = B.$('#submitBar'), text = B.$('#submitText');
    var errEl = B.$('#err-submit');
    errEl.textContent = '';

    var s = form.sound;
    var rec = {
      id: 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      destination_id: form.destination_id,
      coordinates: form.coords.slice(),
      title: clean(B.$('#fTitle').value, 80),
      caption: clean(B.$('#fCaption').value, 200),
      story: clean(B.$('#fStory').value, 1000),
      image_blob: form.photo ? form.photo.blob : null,
      audio_type: s.type === 'spotify' || s.type === 'youtube' ? s.type : (s.blob ? s.type : 'none'),
      audio_blob: s.blob || null,
      audio_url: s.link ? s.link.url : null,
      audio_name: s.name || null,
      audio_duration: s.duration || 0,
      contributor_name: clean(B.$('#fName').value, 40) || 'Anonymous explorer',
      created_at: new Date().toISOString(),
      moderation_status: 'local-unreviewed'
    };

    var optimistic = hydrate(rec);
    optimistic.pending = true;
    cache.unshift(optimistic);
    changed();

    next.disabled = true; back.disabled = true;
    state.hidden = false;
    bar.style.width = '35%';
    text.textContent = 'Saving to this browser…';

    tx('readwrite', function (store) { return store.put(rec); }).then(function () {
      bar.style.width = '100%';
      text.textContent = 'Saved.';
      optimistic.pending = false;
      changed();
      setTimeout(function () {
        B.sheet.close(B.$('#pinSheet'));
        B.toast('Memory pinned — saved in this browser');
        if (B.map.isOpen() && window.L) {
          if (rec.destination_id) B.map.focus(rec.destination_id);
        }
      }, 450);
    }).catch(function (e) {
      // rollback
      cache = cache.filter(function (m) { return m !== optimistic; });
      if (optimistic.image_url) URL.revokeObjectURL(optimistic.image_url);
      if (optimistic.audio_blob && optimistic.audio_url) URL.revokeObjectURL(optimistic.audio_url);
      changed();
      state.hidden = true;
      errEl.textContent = e && e.name === 'QuotaExceededError'
        ? 'Not enough storage space in this browser to save the memory. Try a smaller photo or audio clip.'
        : 'Your memory could not be saved' + (e && e.message ? ': ' + e.message : '.') + ' Nothing was pinned. You can try again.';
    }).then(function () {
      next.disabled = false; back.disabled = step === 1;
    });
  }

  function initForm() {
    B.$('#pinPlaceSearch').addEventListener('input', function (e) { renderPlaces(e.target.value); });
    B.$('#pickOnMap').addEventListener('click', pickOnMap);
    if (!window.L) B.$('#pickOnMap').hidden = true;

    B.$('#photoInput').addEventListener('change', function (e) { handlePhoto(e.target.files[0]); });
    B.$('#photoRemove').addEventListener('click', function () { setPhoto(null); B.$('#photoInput').focus(); });
    var drop = B.$('#photoDrop');
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); handlePhoto(e.dataTransfer.files[0]); });

    B.$$('#soundTabs [role="radio"]').forEach(function (b, i, all) {
      b.addEventListener('click', function () { setSoundTab(b.dataset.sound); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = all[(i + d + all.length) % all.length];
        setSoundTab(n.dataset.sound); n.focus();
      });
    });
    B.$('#recBtn').addEventListener('click', function () { recorder ? stopRecording() : startRecording(); });
    B.$('#audioInput').addEventListener('change', function (e) { handleAudio(e.target.files[0]); });
    B.$('#fLink').addEventListener('input', onLinkInput);

    B.$('#pinBack').addEventListener('click', function () { if (step > 1) goTo(step - 1); });
    B.$('#pinNext').addEventListener('click', function () {
      if (!validate(step)) return;
      if (step < 4) goTo(step + 1); else submit();
    });
    B.$('#pinForm').addEventListener('submit', function (e) { e.preventDefault(); });
    B.$('#pinSheet').addEventListener('close', function () { stopRecording(true); });

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pin-memory]');
      if (!t) return;
      var insp = t.closest('#inspector');
      if (insp) B.sheet.close(insp);
      openForm(t.getAttribute('data-dest'));
    });
  }

  B.initMemories = function () {
    initForm();
    renderFeed();
    db().then(function () {
      return tx('readonly', function (s) { return s.getAll(); });
    }).then(function (rows) {
      cache = (rows || []).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(hydrate);
      changed();
    }).catch(function (e) {
      dbError = 'Memories can’t be saved in this browser: ' + (e && e.message ? e.message : 'storage unavailable') + '.';
      B.$('#memoryStorageNote').textContent = dbError + ' Sample memories are still shown.';
    });
  };
})(window.Barako);
