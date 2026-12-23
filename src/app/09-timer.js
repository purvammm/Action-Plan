/* Focus timer (App.timer): 25 or 50 minutes of focus, then a 5-minute break. Minutes go to the session
   and to today's log through App.log.addMinutes: when a focus block ends, and when the learner pauses or
   stops (whole minutes, never counted twice). The timer keeps running while the learner moves between
   pages (the top bar shows a chip with the time left) and uses wall-clock time, so a throttled background
   tab stays accurate. Leaving the page logs the minutes done so far. */
(function () {
  'use strict';
  var h = U.h;
  var BREAK_MIN = 5;
  var t = { phase: 'idle', paused: null, minutes: 25, session: null, endAt: 0, remaining: 0, logged: 0, label: '' };
  var ticker = null;

  function now() { return Date.now(); }
  function remainingMs() { return t.phase === 'paused' ? t.remaining : Math.max(0, t.endAt - now()); }
  function focusElapsedMs() {
    if (t.phase === 'focus') return t.minutes * 60000 - remainingMs();
    if (t.phase === 'paused' && t.paused === 'focus') return t.minutes * 60000 - t.remaining;
    return 0;
  }
  function logPending() {
    var mins = Math.floor(focusElapsedMs() / 60000) - t.logged;
    if (mins > 0 && App.state) { App.log.addMinutes(mins, { session: t.session || undefined }); t.logged += mins; }
    return mins > 0 ? mins : 0;
  }
  function fmt(ms) { var s = Math.ceil(ms / 1000); var m = Math.floor(s / 60); s %= 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }

  function state() {
    return { phase: t.phase, pausedPhase: t.paused, minutes: t.minutes, session: t.session, remainingMs: remainingMs(), text: fmt(remainingMs()),
      logged: t.logged, elapsedMin: Math.floor(focusElapsedMs() / 60000), label: t.label, active: t.phase !== 'idle' };
  }
  function emit() { App.emit('timer', state()); renderChip(); }
  function startTicker() { if (!ticker) ticker = setInterval(tick, 500); }
  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }

  function tick() {
    if (t.phase === 'focus' && now() >= t.endAt) {
      var rest = t.minutes - t.logged;
      if (rest > 0 && App.state) App.log.addMinutes(rest, { session: t.session || undefined });
      var total = t.minutes;
      t.logged = 0;
      t.phase = 'break';
      t.endAt = now() + BREAK_MIN * 60000;
      UI.toast('Focus block done: ' + total + ' minutes logged. Take a ' + BREAK_MIN + '-minute break.', { kind: 'ok', timeout: 12000 });
    } else if (t.phase === 'break' && now() >= t.endAt) {
      t.phase = 'idle';
      stopTicker();
      UI.toast('Break over. Start another focus block when you are ready.', { timeout: 10000 });
    }
    emit();
  }

  var api = {
    // opts: { minutes: 25 | 50 (default: Settings), session: 'sNN', label }
    start: function (opts) {
      opts = opts || {};
      if (t.phase !== 'idle') api.stop(true);
      t.minutes = Math.max(1, Math.round(+opts.minutes || App.settings().timer || 25));
      t.session = opts.session || null;
      t.label = opts.label || '';
      t.logged = 0;
      t.paused = null;
      t.phase = 'focus';
      t.endAt = now() + t.minutes * 60000;
      startTicker();
      emit();
      UI.announce('Focus timer started: ' + t.minutes + ' minutes.');
    },
    pause: function () {
      if (t.phase !== 'focus' && t.phase !== 'break') return;
      var logged = t.phase === 'focus' ? logPending() : 0;
      t.remaining = Math.max(0, t.endAt - now());
      t.paused = t.phase;
      t.phase = 'paused';
      stopTicker();
      emit();
      if (logged) UI.toast(U.plural(logged, 'minute') + ' logged so far.');
    },
    resume: function () {
      if (t.phase !== 'paused') return;
      t.phase = t.paused || 'focus';
      t.paused = null;
      t.endAt = now() + t.remaining;
      startTicker();
      emit();
    },
    // Ends the timer and logs the whole minutes of focus not logged yet. Returns the minutes logged now.
    stop: function (quiet) {
      if (t.phase === 'idle') return 0;
      var logged = logPending();
      t.phase = 'idle';
      t.paused = null;
      t.logged = 0;
      stopTicker();
      emit();
      if (!quiet && logged) UI.toast(U.plural(logged, 'minute') + ' logged.', { kind: 'ok' });
      return logged;
    },
    skipBreak: function () { if (t.phase === 'break' || (t.phase === 'paused' && t.paused === 'break')) { t.phase = 'idle'; t.paused = null; stopTicker(); emit(); } },
    flush: logPending,
    state: state,
    format: fmt,
    BREAK_MIN: BREAK_MIN
  };
  App.timer = api;

  // ---------------------------------------------------------------- top-bar chip
  function renderChip() {
    var slot = document.getElementById('timer-slot');
    if (!slot) return;
    var s = state();
    if (!s.active) { slot.innerHTML = ''; return; }
    var word = s.phase === 'break' || s.pausedPhase === 'break' ? 'Break' : 'Focus';
    var href = s.session ? App.href.session(s.session) : '#/today';
    var chip = slot.firstChild;
    if (!chip) { chip = h('a', { class: 'timer-chip', href: href }, UI.icon('timer'), h('span', { class: 'timer-chip-text' })); slot.appendChild(chip); }
    chip.setAttribute('href', href);
    chip.className = 'timer-chip' + (word === 'Break' ? ' is-break' : '') + (s.phase === 'paused' ? ' is-paused' : '');
    chip.querySelector('.timer-chip-text').textContent = word + ' ' + s.text + (s.phase === 'paused' ? ' (paused)' : '');
    chip.setAttribute('aria-label', word + ' timer, ' + s.text + ' left' + (s.phase === 'paused' ? ', paused' : '') + (s.session ? '. Open the session' : ''));
  }

  // ---------------------------------------------------------------- panel for the session view
  // App.timer.panel({ session, minutes }) -> { el, destroy }
  api.panel = function (o) {
    o = o || {};
    var display = h('p', { class: 'timer-display', role: 'timer', 'aria-live': 'off' });
    var phase = h('p', { class: 'timer-phase muted small', 'aria-live': 'polite' });
    var controls = h('div', { class: 'row' });
    var lengthSel = UI.segmented({ legend: 'Focus length', name: 'timer-len', value: String(App.settings().timer || 25),
      options: [{ value: '25', label: '25 min' }, { value: '50', label: '50 min' }],
      onChange: function (v) { App.setSetting('timer', +v); draw(); } });
    var mode = '';
    function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
    function draw() {
      var s = state();
      var mine = !s.session || !o.session || s.session === o.session;
      var len = App.settings().timer || 25;
      setText(display, s.active && mine ? s.text : fmt(len * 60000));
      var logged = o.session ? App.sessions.minutes(o.session) : App.log.minutes();
      var p;
      if (!s.active) p = 'Ready: ' + len + ' minutes of focus, then a ' + BREAK_MIN + '-minute break. Logged for this session so far: ' + U.fmtMinutes(logged) + '.';
      else if (!mine) p = 'A timer is running for another session (' + s.session + ').';
      else if (s.phase === 'focus') p = 'Focus: ' + s.minutes + ' minutes. Minutes are logged when the block ends or when you pause.';
      else if (s.phase === 'break') p = 'Break: stand up, drink some water, look away from the screen.';
      else p = 'Paused. Logged for this session so far: ' + U.fmtMinutes(logged) + '.';
      setText(phase, p);
      // Rebuild the buttons only when the set changes, so keyboard focus is not lost on every tick.
      var key = !s.active ? 'idle' : !mine ? 'other' : s.phase;
      if (key !== mode) {
        var hadFocus = controls.contains(document.activeElement);
        mode = key;
        controls.innerHTML = '';
        if (key === 'idle' || key === 'other') controls.appendChild(UI.button(key === 'other' ? 'Start here instead' : 'Start focus', { kind: 'primary', icon: 'play', onClick: function () { api.start({ session: o.session, minutes: App.settings().timer }); } }));
        else if (key === 'paused') {
          controls.appendChild(UI.button('Resume', { kind: 'primary', icon: 'play', onClick: api.resume }));
          controls.appendChild(UI.button('Stop and log', { icon: 'stop', onClick: function () { api.stop(); } }));
        } else if (key === 'focus') {
          controls.appendChild(UI.button('Pause', { icon: 'pause', onClick: api.pause }));
          controls.appendChild(UI.button('Stop and log', { icon: 'stop', onClick: function () { api.stop(); } }));
        } else {
          controls.appendChild(UI.button('Skip the break', { onClick: api.skipBreak }));
          controls.appendChild(UI.button('Pause', { icon: 'pause', onClick: api.pause }));
        }
        if (hadFocus && controls.firstChild) controls.firstChild.focus();
      }
      lengthSel.hidden = s.active && mine;
    }
    var off = App.on('timer', draw);
    var offLog = App.on('log', draw);
    draw();
    var el = h('div', { class: 'timer-panel stack-sm stack' }, display, phase, lengthSel, controls);
    return { el: el, destroy: function () { off(); offLog(); } };
  };

  window.addEventListener('pagehide', function () { if (t.phase === 'focus') { logPending(); if (App.save) App.save(); } });
})();
