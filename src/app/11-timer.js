/* SD.timer and SD.ui.focusTimer: 25 or 50 minutes of focus plus a 5-minute break (BRIEF B5).
   One timer for the whole app: it keeps running while the learner moves between screens (a pill in the top
   bar and sidebar links back). Focus minutes are reported to the onMinutes callback given at start (the
   Session screen logs them to the session) when a block ends, on pause and on reset. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html } = U;
  const BREAK_MIN = 5;
  const MIN = 60000;

  const T = { phase: 'idle', running: false, length: 25, endsAt: 0, remaining: 25 * MIN, sid: null, onMinutes: null, runFrom: 0, unreported: 0, logged: {} };
  const subs = new Set();
  let tick = null;

  const total = () => (T.phase === 'break' ? BREAK_MIN : T.length) * MIN;
  const left = () => (T.running ? Math.max(0, T.endsAt - Date.now()) : T.remaining);
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

  function emit() { subs.forEach((fn) => { try { fn(T); } catch (e) { console.error(e); } }); paintPill(); }
  function bank() {
    // Moves running focus time into the unreported pile.
    if (T.phase === 'focus' && T.running && T.runFrom) { T.unreported += Date.now() - T.runFrom; T.runFrom = Date.now(); }
  }
  function report(all) {
    const m = all ? Math.round(T.unreported / MIN) : Math.floor(T.unreported / MIN);
    if (m <= 0) { if (all) T.unreported = 0; return 0; }
    T.unreported = all ? 0 : T.unreported - m * MIN;
    if (T.sid) T.logged[T.sid] = (T.logged[T.sid] || 0) + m;
    if (typeof T.onMinutes === 'function') { try { T.onMinutes(m, T.sid); } catch (e) { console.error(e); } }
    return m;
  }
  function ensureTick() {
    if (T.running && !tick) tick = setInterval(onTick, 500);
    if (!T.running && tick) { clearInterval(tick); tick = null; }
  }
  function onTick() {
    if (!T.running) return ensureTick();
    if (left() > 0) { emit(); return; }
    if (T.phase === 'focus') {
      bank();
      const m = report(true);
      T.phase = 'break';
      T.endsAt = Date.now() + BREAK_MIN * MIN;
      T.remaining = BREAK_MIN * MIN;
      SD.ui.toast(`Focus block done${m ? `: ${U.plural(m, 'minute')} logged` : ''}. Take a ${BREAK_MIN}-minute break.`, 'ok');
      SD.ui.announce('Focus block finished. Break started.');
    } else {
      T.phase = 'idle';
      T.running = false;
      T.remaining = T.length * MIN;
      SD.ui.toast('Break over. Start another focus block when you are ready.', 'neutral');
      SD.ui.announce('Break over.');
    }
    ensureTick();
    emit();
  }

  const timer = {
    BREAK_MIN,
    state: () => ({ phase: T.phase, running: T.running, length: T.length, left: left(), total: total(), sid: T.sid }),
    /** start({ minutes: 25 | 50, sid, onMinutes(minutes, sid) }) */
    start(o) {
      o = o || {};
      if (T.phase === 'focus' && T.running) { bank(); report(false); }
      T.length = o.minutes === 50 ? 50 : 25;
      T.sid = o.sid || null;
      T.onMinutes = o.onMinutes || null;
      T.phase = 'focus';
      T.running = true;
      T.unreported = 0;
      T.runFrom = Date.now();
      T.endsAt = Date.now() + T.length * MIN;
      ensureTick();
      emit();
    },
    pause() {
      if (!T.running) return;
      bank();
      T.remaining = left();
      T.running = false;
      T.runFrom = 0;
      if (T.phase === 'focus') report(false);
      ensureTick();
      emit();
    },
    resume() {
      if (T.running || T.phase === 'idle') return;
      T.running = true;
      T.runFrom = Date.now();
      T.endsAt = Date.now() + T.remaining;
      ensureTick();
      emit();
    },
    /** Stops the timer; whole focus minutes so far are reported. */
    reset() {
      bank();
      if (T.phase === 'focus') report(true);
      T.phase = 'idle';
      T.running = false;
      T.runFrom = 0;
      T.remaining = T.length * MIN;
      ensureTick();
      emit();
    },
    skipBreak() {
      if (T.phase !== 'break') return;
      T.phase = 'idle';
      T.running = false;
      T.remaining = T.length * MIN;
      ensureTick();
      emit();
    },
    setLength(m) {
      if (T.phase !== 'idle') return;
      T.length = m === 50 ? 50 : 25;
      T.remaining = T.length * MIN;
      emit();
    },
    /** Minutes this timer reported for a session during this visit. */
    minutesFor: (sid) => T.logged[sid] || 0,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    paintPill,
  };

  function paintPill() {
    const slots = U.$$('.timer-pill-slot');
    const cur = SD.router && SD.router.current();
    const here = cur && T.sid && cur.hash === `#/session/${T.sid}`;
    const show = T.phase !== 'idle' && !here;
    const label = `${T.phase === 'break' ? 'Break' : 'Focus'} ${mmss(left())}${T.running ? '' : ' (paused)'}`;
    slots.forEach((s) => {
      if (!show) { if (s.innerHTML) s.innerHTML = ''; return; }
      const href = T.sid ? `#/session/${T.sid}` : '#/today';
      const a = s.querySelector('a');
      if (a) { a.querySelector('.timer-pill-text').textContent = label; a.setAttribute('href', href); a.classList.toggle('is-paused', !T.running); return; }
      s.innerHTML = String(html`<a class="timer-pill${T.running ? '' : ' is-paused'}" href="${href}" data-testid="timer-pill"><span class="timer-pill-dot" aria-hidden="true"></span><span class="timer-pill-text">${label}</span></a>`);
    });
  }
  if (SD.bus) SD.bus.on('route', paintPill);

  /** focusTimer({ el, sid, minutes, onMinutes }) — mounts the timer card into el. Returns { destroy }. */
  SD.ui.focusTimer = function (o) {
    const el = o.el;
    const r = 52;
    const c = 2 * Math.PI * r;
    if (T.phase === 'idle' && (o.minutes === 25 || o.minutes === 50)) { T.length = o.minutes; T.remaining = T.length * MIN; }
    el.classList.add('timer');
    el.innerHTML = String(html`<div class="timer-head"><h2 class="card-title" id="tm-title">${SD.ui.icon('timer', { size: 18 })}Focus timer</h2>
      ${SD.ui.segmented({ name: 'tm-len', label: 'Focus length', options: [{ value: '25', label: '25 min' }, { value: '50', label: '50 min' }], value: String(T.length), size: 'sm', testid: 'timer-length' })}</div>
      <div class="timer-face"><svg viewBox="0 0 120 120" width="148" height="148" aria-hidden="true" focusable="false"><circle class="timer-track" cx="60" cy="60" r="${r}"></circle>
        <circle class="timer-fill" cx="60" cy="60" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 60 60)"></circle></svg>
        <div class="timer-read"><span class="timer-time" role="timer" aria-label="Time left">00:00</span><span class="timer-phase">Ready</span></div></div>
      <div class="timer-other" hidden></div>
      <div class="timer-actions"></div>
      <p class="timer-note">${T.length} minutes of focus, then a ${BREAK_MIN}-minute break. Focus minutes are logged to this session.</p>`);
    const timeEl = el.querySelector('.timer-time');
    const phaseEl = el.querySelector('.timer-phase');
    const fill = el.querySelector('.timer-fill');
    const acts = el.querySelector('.timer-actions');
    const other = el.querySelector('.timer-other');
    const note = el.querySelector('.timer-note');
    let lastActs = '';
    function paint() {
      const mine = !T.sid || T.sid === o.sid || T.phase === 'idle';
      const ms = T.phase === 'idle' ? T.length * MIN : left();
      timeEl.textContent = mmss(ms);
      phaseEl.textContent = T.phase === 'idle' ? 'Ready' : T.phase === 'break' ? (T.running ? 'Break' : 'Break paused') : T.running ? 'Focus' : 'Paused';
      fill.style.strokeDashoffset = String((c * (1 - (T.phase === 'idle' ? 1 : ms / total()))).toFixed(2));
      el.classList.toggle('is-break', T.phase === 'break');
      el.classList.toggle('is-running', T.running);
      U.$$('input[name="tm-len"]', el).forEach((x) => { x.disabled = T.phase !== 'idle'; x.checked = Number(x.value) === T.length; });
      other.hidden = mine;
      if (!mine) other.innerHTML = String(html`<p>The timer is running for <a href="#/session/${T.sid}">another session</a>.</p>`);
      let a;
      if (!mine) a = html`${SD.ui.button({ label: 'Stop it and start here', icon: 'play', kind: 'secondary', act: 'tm-start' })}`;
      else if (T.phase === 'idle') a = SD.ui.button({ label: 'Start focus', icon: 'play', kind: 'primary', act: 'tm-start', testid: 'timer-start' });
      else a = html`${T.running ? SD.ui.button({ label: 'Pause', icon: 'pause', kind: 'secondary', act: 'tm-pause', testid: 'timer-pause' }) : SD.ui.button({ label: 'Resume', icon: 'play', kind: 'primary', act: 'tm-resume' })}
        ${T.phase === 'break' ? SD.ui.button({ label: 'Skip break', kind: 'ghost', act: 'tm-skip' }) : SD.ui.button({ label: 'Stop', icon: 'reset', kind: 'ghost', act: 'tm-reset', testid: 'timer-reset' })}`;
      const s = String(a);
      if (s !== lastActs) {
        const had = acts.contains(document.activeElement) ? document.activeElement.dataset.act : null;
        acts.innerHTML = s;
        lastActs = s;
        const again = had && (acts.querySelector(`[data-act="${had}"]`) || acts.querySelector('button'));
        if (again) again.focus();
      }
      const logged = o.sid ? timer.minutesFor(o.sid) : 0;
      note.textContent = `${T.length} minutes of focus, then a ${BREAK_MIN}-minute break.${o.sid ? ` Logged by the timer this visit: ${U.plural(logged, 'minute')}.` : ''}`;
    }
    const onClick = (e) => {
      const b = e.target.closest('[data-act^="tm-"]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'tm-start') {
        if (T.phase !== 'idle') timer.reset();
        timer.start({ minutes: T.length, sid: o.sid, onMinutes: o.onMinutes });
        SD.ui.announce(`Focus started: ${T.length} minutes`);
      } else if (act === 'tm-pause') timer.pause();
      else if (act === 'tm-resume') timer.resume();
      else if (act === 'tm-reset') timer.reset();
      else if (act === 'tm-skip') timer.skipBreak();
    };
    const onChange = (e) => {
      if (e.target.name !== 'tm-len') return;
      timer.setLength(Number(e.target.value));
      if (o.onLength) o.onLength(T.length);
    };
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    const off = timer.subscribe(paint);
    paint();
    paintPill();
    return { destroy() { off(); el.removeEventListener('click', onClick); el.removeEventListener('change', onChange); setTimeout(paintPill, 0); } };
  };
  SD.timer = timer;
})(typeof window !== 'undefined' ? window : globalThis);
