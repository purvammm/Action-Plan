/* Widget registry and shared simulator controls. Widget UIs (src/app/6x-w-*.js) call
   Widgets.define(); lesson renderers place <div data-widget="id" data-preset="p"> elements and
   Blocks.hydrate() calls Widgets.mount() on them. See docs/CONTENT-SCHEMA.md section 10. */
var Widgets = (function () {
  'use strict';
  var defs = {};

  function define(id, def) {
    if (!def || typeof def.mount !== 'function') throw new Error('Widget ' + id + ' needs a mount(el, opts) function');
    defs[id] = def;
  }

  function get(id) { return defs[id] || null; }
  function list() { return Object.keys(defs).map(function (id) { return { id: id, title: defs[id].title || id }; }); }

  function reducedMotion() {
    var root = document.documentElement;
    if (root.getAttribute('data-motion') === 'reduce') return true;
    if (root.getAttribute('data-motion') === 'full') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function mount(id, el, opts) {
    var def = defs[id];
    el.classList.add('widget-host');
    if (!def) {
      el.innerHTML = '<p class="widget-missing">This simulator (' + String(id).replace(/[<>&]/g, '') + ') is not available in this build.</p>';
      return { destroy: function () {} };
    }
    try {
      var inst = def.mount(el, opts || {}) || {};
      if (typeof inst.destroy !== 'function') inst.destroy = function () {};
      return inst;
    } catch (e) {
      el.innerHTML = '<p class="widget-missing">The simulator failed to start: ' + String(e && e.message || e).replace(/[<>&]/g, '') + '</p>';
      if (window.console) console.error(e);
      return { destroy: function () {} };
    }
  }

  /* Standard play / pause / step / reset / speed controls.
     opts: { onPlay, onPause, onStep, onReset, onSpeed(multiplier), speeds: [0.5, 1, 2, 4], label }
     Returns { el, setPlaying(bool), setStepEnabled(bool), destroy() }.
     Keyboard (when focus is inside the widget host): Space = play/pause, ArrowRight = step, r = reset. */
  function controls(opts) {
    opts = opts || {};
    var speeds = opts.speeds || [0.5, 1, 2, 4];
    var el = document.createElement('div');
    el.className = 'sim-controls';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', opts.label || 'Simulation controls');
    var playing = false;
    function btn(cls, text, title) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm ' + cls;
      b.textContent = text;
      b.title = title;
      b.setAttribute('aria-label', title);
      el.appendChild(b);
      return b;
    }
    var playBtn = btn('sim-play', 'Play', 'Play (Space)');
    var stepBtn = btn('sim-step', 'Step', 'Step forward (Right arrow)');
    var resetBtn = btn('sim-reset', 'Reset', 'Reset (R)');
    var speedWrap = document.createElement('label');
    speedWrap.className = 'sim-speed';
    speedWrap.appendChild(document.createTextNode('Speed '));
    var sel = document.createElement('select');
    speeds.forEach(function (s) {
      var o = document.createElement('option');
      o.value = String(s);
      o.textContent = s + '×';
      if (s === 1) o.selected = true;
      sel.appendChild(o);
    });
    speedWrap.appendChild(sel);
    el.appendChild(speedWrap);

    function setPlaying(p) {
      playing = !!p;
      playBtn.textContent = playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-label', playing ? 'Pause (Space)' : 'Play (Space)');
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }
    playBtn.addEventListener('click', function () {
      if (playing) { setPlaying(false); if (opts.onPause) opts.onPause(); }
      else { setPlaying(true); if (opts.onPlay) opts.onPlay(); }
    });
    stepBtn.addEventListener('click', function () { if (opts.onStep) opts.onStep(); });
    resetBtn.addEventListener('click', function () { setPlaying(false); if (opts.onReset) opts.onReset(); });
    sel.addEventListener('change', function () { if (opts.onSpeed) opts.onSpeed(parseFloat(sel.value)); });

    function onKey(e) {
      var host = el.closest('.widget-host') || el.parentNode;
      if (!host || !host.contains(document.activeElement)) return;
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); playBtn.click(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepBtn.click(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); resetBtn.click(); }
    }
    document.addEventListener('keydown', onKey);
    setPlaying(false);
    return {
      el: el,
      setPlaying: setPlaying,
      setStepEnabled: function (on) { stepBtn.disabled = !on; },
      destroy: function () { document.removeEventListener('keydown', onKey); }
    };
  }

  return { define: define, get: get, list: list, mount: mount, controls: controls, reducedMotion: reducedMotion };
})();
