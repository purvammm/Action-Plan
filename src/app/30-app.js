/* Router, events, theme and start-up. */
(function (ui) {
  var ST = TAFB.store, main, live, lastRoute = '';
  ui.go = function (hash) { if (location.hash !== hash) location.hash = hash; ui.render(true); };
  ui.announce = function (msg) { if (!live) return; live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); };
  ui.applyTheme = function () { document.documentElement.setAttribute('data-theme', ST.get().prefs.theme || 'auto'); };

  function route() {
    var h = (location.hash || '#now').slice(1), parts = h.split('/');
    return { name: parts[0] || 'now', arg: decodeURIComponent(parts.slice(1).join('/') || '') };
  }
  function tabFor(name) { return { now: 'now', do: 'now', explore: 'explore', e: 'explore', s: 'explore', a: 'explore', kit: 'kit', research: 'research', note: 'research', help: 'help' }[name] || 'now'; }

  ui.render = function (focus, sel, initial) {
    var r = route(), html = null, scrollTo = null;
    stopTimer();
    if (r.name === 'now') html = ui.viewNow();
    else if (r.name === 'do') html = ui.viewDo();
    else if (r.name === 'explore') html = ui.viewExplore(r.arg);
    else if (r.name === 'e') html = ui.viewExperience(r.arg);
    else if (r.name === 's') html = ui.viewSituation(r.arg);
    else if (r.name === 'a') html = ui.viewActivity(r.arg);
    else if (r.name === 'kit') html = ui.viewKit();
    else if (r.name === 'help') html = ui.viewHelp();
    else if (r.name === 'research') { html = ui.viewResearch(); if (r.arg) scrollTo = '#r-' + r.arg; }
    else if (r.name === 'note') { html = ui.viewResearch(); scrollTo = '#note-' + r.arg; }
    if (html == null) { location.replace('#now'); return; }
    main.innerHTML = html;
    var tab = tabFor(r.name);
    document.querySelectorAll('[data-tab]').forEach(function (a) { if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-view', r.name);
    var target = scrollTo ? main.querySelector(scrollTo) : (sel ? main.querySelector(sel) : null);
    if (target) { for (var d = target; d && d !== main; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; }
    if (target && target.tagName === 'DETAILS') target = target.querySelector('summary') || target;
    if (initial) { if (scrollTo && target) target.scrollIntoView({ block: 'start' }); }
    else if (focus || r.name + r.arg !== lastRoute) {
      var el = target || main.querySelector('h1');
      if (el) { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
      if (target) target.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
    }
    lastRoute = r.name + r.arg;
  };

  /* Event delegation: every control carries data-act. */
  function onClick(ev) {
    var el = ev.target.closest('[data-act]');
    if (!el || el.tagName === 'FORM' || el.tagName === 'SELECT') return;
    var act = el.getAttribute('data-act');
    if (act === 'ctx') return setCtx(el);
    if (act === 'limit') { var k = el.getAttribute('data-k'); ui.ctx.limits[k] = !ui.ctx.limits[k]; if (!ui.ctx.limits[k]) delete ui.ctx.limits[k]; return afterCtx(); }
    if (act === 'ctx-clear') { ui.ctx = { dir: null, time: null, intensity: null, energy: null, company: null, place: null, limits: {}, night: false, nightAsked: ui.ctx.nightAsked }; return afterCtx(); }
    if (act === 'copy') return copy(el.getAttribute('data-text'));
    if (act === 'timer') return toggleTimer(el);
    if (ui.act[act]) { ev.preventDefault(); ui.act[act](el, ev); }
  }
  function setCtx(el) {
    var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
    if (k === 'place' && v === 'driving' && ui.ctx.place === 'driving' && location.hash === '#do') { ui.ctx.place = null; }
    else ui.ctx[k] = ui.ctx[k] === v ? null : v;
    afterCtx();
  }
  function afterCtx() {
    var open = Array.prototype.map.call(document.querySelectorAll('details[open]'), function (d) { return d.className; });
    if (location.hash === '#do' && ui.flow) ui.recompute();
    ui.render(false);
    open.forEach(function (c) { if (!c) return; var d = main.querySelector('details.' + c.split(' ').join('.')); if (d) d.open = true; });
    ui.announce('Updated. ' + (ui.activeRefinements().join(', ') || 'No settings'));
  }
  function onSubmit(ev) { var f = ev.target.closest('form[data-act]'); if (f && ui.act[f.getAttribute('data-act')]) { ev.preventDefault(); ui.act[f.getAttribute('data-act')](f, ev); } }
  function onChange(ev) { var s = ev.target.closest('select[data-act]'); if (s && ui.act[s.getAttribute('data-act')]) ui.act[s.getAttribute('data-act')](s, ev); }
  function copy(text) {
    function done() { ui.announce('Copied. Nothing has been sent.'); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { ui.announce('Copy is not available here. You can select the words instead.'); } t.remove(); }
  }
  var timer = null;
  function stopTimer() { if (timer) { clearInterval(timer.id); timer = null; } }
  function toggleTimer(btn) {
    var box = btn.closest('.timer'), out = box.querySelector('.timer-out');
    if (timer) { stopTimer(); btn.textContent = 'Start a quiet timer (optional)'; out.textContent = ''; return; }
    var left = +box.getAttribute('data-secs');
    function show() { var m = Math.floor(left / 60), s = left % 60; out.textContent = m + ':' + (s < 10 ? '0' : '') + s + ' left'; }
    show(); btn.textContent = 'Stop timer';
    timer = { id: setInterval(function () { left--; if (left <= 0) { stopTimer(); out.textContent = 'Time\u2019s up. No rush.'; btn.textContent = 'Start a quiet timer (optional)'; return; } show(); }, 1000) };
  }

  function init() {
    document.documentElement.classList.add('js');
    main = document.getElementById('main'); live = document.getElementById('live');
    ST.load(); ui.applyTheme();
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && location.hash === '#do') ui.act.stop(); });
    window.addEventListener('hashchange', function () { var r = route(); if (r.name + r.arg !== lastRoute) ui.render(false); });
    if (location.hash === '#do' && !ui.flow) location.replace('#now');
    ui.render(false, null, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(TAFB.ui);
