/* ==========================================================================
   BARAKO — ui.js
   Shared helpers: DOM builder, events, sheets (bottom sheets / panels),
   toasts and confirm dialog.
   ========================================================================== */

(function (B) {
  'use strict';

  B.$ = function (sel, root) { return (root || document).querySelector(sel); };
  B.$$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  B.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  B.isMobile = window.matchMedia('(max-width: 899px)');

  /* Event bus on document */
  B.emit = function (name, detail) { document.dispatchEvent(new CustomEvent('barako:' + name, { detail: detail })); };
  B.on = function (name, fn) { document.addEventListener('barako:' + name, function (e) { fn(e.detail); }); };

  /**
   * Tiny element builder. Text is always set with textContent, so
   * user-generated strings can never become markup.
   */
  B.el = function (tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'text') node.textContent = v;
        else if (k === 'class') node.className = v;
        else if (k === 'style') node.style.cssText = v;
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : v);
      });
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  };

  B.icon = function (name, cls) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    return svg;
  };

  B.formatTime = function (s) {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  /* ---------------------------------------------------------------------
     Scroll lock: counts modal layers so nested sheets unlock correctly.
     --------------------------------------------------------------------- */
  var locks = new Set();
  B.lockScroll = function (key, on) {
    if (on) locks.add(key); else locks.delete(key);
    document.documentElement.classList.toggle('is-locked', locks.size > 0);
  };

  /* ---------------------------------------------------------------------
     Sheets: native <dialog> with spring presentation, swipe-to-dismiss,
     focus restore. modal:false keeps the page (map) interactive.
     --------------------------------------------------------------------- */
  var returnFocus = new WeakMap();

  B.sheet = {
    open: function (dlg, opts) {
      opts = opts || {};
      if (dlg.open) { dlg.classList.remove('is-closing'); return; }
      returnFocus.set(dlg, document.activeElement);
      dlg.classList.remove('is-closing');
      dlg.style.removeProperty('--drag');
      dlg.style.transform = '';
      if (opts.modal === false) dlg.show();
      else { dlg.showModal(); B.lockScroll(dlg.id, true); }
      var scroller = B.$('.sheet-scroll', dlg);
      if (scroller && !opts.keepScroll) scroller.scrollTop = 0;
      if (opts.modal === false) {
        var focusTarget = B.$('[data-autofocus]', dlg) || B.$('h2', dlg);
        if (focusTarget) { focusTarget.setAttribute('tabindex', '-1'); focusTarget.focus({ preventScroll: true }); }
      }
    },
    close: function (dlg) {
      if (!dlg.open || dlg.classList.contains('is-closing')) return;
      var done = function () {
        dlg.classList.remove('is-closing');
        dlg.style.transform = '';
        dlg.close();
        B.lockScroll(dlg.id, false);
        var prev = returnFocus.get(dlg);
        if (prev && document.contains(prev) && typeof prev.focus === 'function') prev.focus({ preventScroll: true });
        dlg.dispatchEvent(new CustomEvent('sheetclosed'));
      };
      if (B.reducedMotion.matches) { done(); return; }
      dlg.classList.add('is-closing');
      var timer = setTimeout(done, 400);
      dlg.addEventListener('animationend', function h(e) {
        if (e.target !== dlg) return;
        dlg.removeEventListener('animationend', h);
        clearTimeout(timer);
        done();
      });
    }
  };

  function wireSheet(dlg) {
    // Esc: animate instead of instant close
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); B.sheet.close(dlg); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !dlg.matches(':modal')) { e.preventDefault(); B.sheet.close(dlg); }
    });
    // Backdrop click closes modal sheets
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) {
        var r = dlg.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) B.sheet.close(dlg);
      }
      if (e.target.closest('[data-close]')) B.sheet.close(dlg);
    });

    // Swipe-to-dismiss from the grabber or any [data-drag-handle]
    var startY = 0, dy = 0, dragging = false, startT = 0;
    dlg.addEventListener('pointerdown', function (e) {
      if (!B.isMobile.matches) return;
      if (!e.target.closest('[data-grabber], [data-drag-handle]')) return;
      if (e.target.closest('button, a, input, textarea, iframe, audio')) return;
      dragging = true; startY = e.clientY; dy = 0; startT = performance.now();
      dlg.classList.add('is-dragging');
      dlg.setPointerCapture(e.pointerId);
    });
    dlg.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dy = Math.max(0, e.clientY - startY);
      dlg.style.transform = 'translateY(' + dy + 'px)';
    });
    function end() {
      if (!dragging) return;
      dragging = false;
      dlg.classList.remove('is-dragging');
      var velocity = dy / Math.max(1, performance.now() - startT);
      if (dy > dlg.offsetHeight * 0.28 || velocity > 0.6) {
        dlg.style.setProperty('--drag', dy + 'px');
        B.sheet.close(dlg);
      } else {
        dlg.style.transition = 'transform 0.35s cubic-bezier(0.32,0.72,0,1)';
        dlg.style.transform = '';
        setTimeout(function () { dlg.style.transition = ''; }, 360);
      }
    }
    dlg.addEventListener('pointerup', end);
    dlg.addEventListener('pointercancel', end);
  }

  /* ---------------------------------------------------------------------
     Toasts
     --------------------------------------------------------------------- */
  B.toast = function (message, opts) {
    opts = opts || {};
    var region = B.$('#toasts');
    var lead = opts.stamp
      ? B.stampSVG(opts.stamp, true)
      : B.el('span', { class: 'toast-icon' }, [B.icon(opts.type === 'error' ? 'close' : 'check')]);
    var t = B.el('div', { class: 'toast' + (opts.type === 'error' ? ' toast--error' : ''), role: opts.type === 'error' ? 'alert' : null }, [
      lead, B.el('span', { text: message })
    ]);
    region.appendChild(t);
    setTimeout(function () {
      t.classList.add('is-leaving');
      setTimeout(function () { t.remove(); }, 320);
    }, opts.duration || 3200);
  };

  /* ---------------------------------------------------------------------
     Confirm (iOS-style alert)
     --------------------------------------------------------------------- */
  B.confirm = function (title, text, okLabel) {
    var dlg = B.$('#confirmDialog');
    B.$('#confirmTitle').textContent = title;
    B.$('#confirmText').textContent = text;
    B.$('#confirmOk').textContent = okLabel || 'OK';
    return new Promise(function (resolve) {
      function finish(val) {
        dlg.close();
        B.$('#confirmOk').removeEventListener('click', ok);
        B.$('#confirmCancel').removeEventListener('click', cancel);
        dlg.removeEventListener('cancel', cancel);
        resolve(val);
      }
      function ok() { finish(true); }
      function cancel(e) { if (e) e.preventDefault(); finish(false); }
      B.$('#confirmOk').addEventListener('click', ok);
      B.$('#confirmCancel').addEventListener('click', cancel);
      dlg.addEventListener('cancel', cancel);
      dlg.showModal();
      B.$('#confirmCancel').focus();
    });
  };

  B.initUI = function () {
    B.$$('dialog.sheet').forEach(wireSheet);
  };
})(window.Barako);
