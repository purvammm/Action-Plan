/* Meditation: library, readable scripts and the timer/voice player. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store, A = AOB.audio;
  const V = AOB.views;
  const st = () => S.state;

  function library() {
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Meditation', 'Original guided scripts with a timer, optional voice and a readable script. Choose any length; pauses adjust to fit.'));
    out.append(h('section', { class: 'card tint' }, h('h3', null, 'Simple timer'), h('p', { class: 'small muted' }, 'No guidance, just a soft bell at the start and end.'),
      h('div', { class: 'chips' }, [2, 3, 5, 10, 15, 20, 30].map((m) => h('button', { class: 'chip', onclick: () => V.openPlayer({ title: 'Silent meditation', minutes: m, day: P.today().exact ? P.today().day : null }) }, m + ' min')))));
    out.append(h('div', { class: 'list' }, D.meditations.map((m) => h('a', { class: 'list-item', href: '#/meditation/' + m.id }, UI.icon('meditation'), h('span', { class: 'grow' }, h('b', null, m.title), h('span', { class: 'small muted', style: { display: 'block' } }, m.bestFor)), UI.pill(m.minutes + ' min')))));
    const logs = st().meditations;
    const total = logs.reduce((s, x) => s + (x.minutes || 0), 0);
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'Your sessions'), h('p', { style: { margin: 0 } }, logs.length ? U.plural(logs.length, 'session') + ' logged with the timer, ' + Math.round(total) + ' minutes in total. Progress also counts meditations you tick in your routine.' : 'No timer sessions yet. Sessions you complete here are logged automatically.')));
    return out;
  }

  function scriptPage(id) {
    const m = D.meditations.find((x) => x.id === id);
    if (!m) return h('div', null, UI.pageHead('Meditation not found'), UI.linkBtn('Back', '#/meditation', ''));
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('All meditations', '#/meditation', 'small ghost', 'back')));
    out.append(UI.pageHead(m.title, m.bestFor, h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => V.openPlayer({ scriptId: m.id, minutes: m.minutes, day: P.today().exact ? P.today().day : null }) }, UI.icon('play'), 'Start (' + m.minutes + ' min)'), h('button', { class: 'btn', onclick: () => AOB.app.print() }, UI.icon('print'), 'Print script'))));
    const blk = (t, v) => h('div', { class: 'blk' }, h('h5', null, t), h('p', null, v));
    out.append(h('section', { class: 'card' }, h('div', { class: 'instr' }, blk('Recommended posture', m.posture), blk('Preparation', m.preparation), blk('Breathing', m.breathing), blk('What to focus on', m.focus))));
    out.append(h('section', { class: 'card' }, h('h2', null, 'Script'), h('p', { class: 'small muted' }, 'Suggested pauses are shown in brackets for the default ' + m.minutes + '-minute length.'),
      h('ol', { class: 'script-steps serif' }, m.steps.map(([t, p]) => h('li', null, P.t(t), ' ', h('span', { class: 'pause-note' }, '[pause about ' + p + ' s]'))))));
    out.append(h('section', { class: 'card soft' }, h('div', { class: 'instr' }, blk('When thoughts wander', m.wandering), blk('If you become sleepy', m.sleepy), blk('How to finish', m.finish), blk('Take care', m.caution))));
    return out;
  }

  /* ----- Player ----- */
  V.openPlayer = function (opts) {
    const script = opts.scriptId ? D.meditations.find((x) => x.id === opts.scriptId) : null;
    let minutes = opts.minutes || (script ? script.minutes : 5);
    let mode = script ? 'read' : 'timer';
    let session = null;
    let interval = 0;
    const title = opts.title || (script ? script.title : 'Timer');
    const timeEl = h('div', { class: 'time', 'aria-live': 'off' }, U.fmtClock(minutes * 60));
    const stepEl = h('p', { class: 'step-text', 'aria-live': 'polite' }, script ? 'Press Start when you are settled.' : 'Press Start when you are ready.');
    const orb = h('div', { class: 'orb', 'aria-hidden': 'true' }, UI.icon('meditation'));
    const statusEl = h('p', { class: 'small muted', style: { margin: 0 } }, '');
    const startBtn = h('button', { class: 'btn primary' }, UI.icon('play'), 'Start');
    const restartBtn = h('button', { class: 'btn' }, UI.icon('restart'), 'Restart');
    const finishBtn = h('button', { class: 'btn' }, UI.icon('check'), 'Finish & log');
    const durWrap = h('div');
    const modeWrap = h('div');
    const voiceWrap = h('div', { class: 'hidden' });
    const stepsList = script ? h('ol', { class: 'script-steps small' }, script.steps.map(([t]) => h('li', null, P.t(t)))) : null;

    const resetSession = () => {
      if (session) session.destroy();
      session = new A.Session({
        minutes, mode, intervalBell: interval,
        steps: script && mode !== 'timer' ? script.steps.map(([t, p]) => [P.t(t), p]) : [],
        onTick: (s) => {
          timeEl.textContent = U.fmtClock(s.remaining());
          U.replace(startBtn, UI.icon(s.running ? 'pause' : 'play'), s.running ? 'Pause' : (s.elapsed > 0 && !s.finished ? 'Resume' : 'Start'));
          orb.classList.toggle('breathing', s.running);
          statusEl.textContent = s.finished ? 'Session complete.' : s.running ? (mode === 'voice' ? 'Voice guide on' : mode === 'read' ? 'Read along' : 'Timer running') : s.elapsed > 0 ? 'Paused' : '';
        },
        onStep: (i) => {
          if (!script) return;
          if (i < 0) { stepEl.textContent = 'Press Start when you are settled.'; }
          else if (i >= script.steps.length) { stepEl.textContent = 'Rest here until the bell.'; }
          else stepEl.textContent = P.t(script.steps[i][0]);
          if (stepsList) U.$$('li', stepsList).forEach((li, j) => li.classList.toggle('current', j === i));
        },
        onDone: (natural, s) => { logSession(Math.round(s.elapsed / 6) / 10, natural); }
      });
      timeEl.textContent = U.fmtClock(minutes * 60);
    };
    const logSession = (mins, natural) => {
      if (mins < 0.5) return;
      const day = opts.day || (P.today().exact ? P.today().day : null);
      S.update((s) => { s.meditations.push({ id: U.uid(), date: U.todayKey(), day, script: script ? script.id : 'timer', minutes: mins, completed: !!natural, itemId: opts.itemId || null }); });
      if (opts.itemId && day && (natural || mins >= minutes * 0.8)) { V.setCheck(day, opts.itemId, true); if (V.refreshDay) V.refreshDay(day); }
      stepEl.textContent = natural ? 'Well done. ' + (script ? P.t(script.finish) : 'Take a moment before moving on.') : 'Logged ' + mins + ' minutes.';
      UI.toast(natural ? 'Session complete and logged.' : 'Session logged.');
      showAfter(day);
    };
    const after = h('div', { class: 'hidden card soft flat', style: { marginTop: '10px', textAlign: 'left' } });
    const showAfter = (day) => {
      if (!day) return;
      after.classList.remove('hidden');
      U.replace(after, h('label', { class: 'row' }, h('input', { type: 'checkbox', onchange: (e) => { S.update((s) => { const r = s.days[day] || (s.days[day] = { checks: {} }); r.pm = Object.assign({}, r.pm || {}, { sleepy: e.target.checked }); }); } }), h('span', null, 'I got sleepy during this session')), h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'This helps the weekly review suggest better timing.'));
    };

    const drawDur = () => {
      const opts2 = Array.from(new Set([].concat(script ? script.options : [1, 2, 3, 5, 10, 15, 20], [minutes]))).filter((x) => x > 0).sort((a, b) => a - b);
      U.replace(durWrap, h('div', { class: 'field-label' }, 'Duration'), UI.chips(opts2.map((m) => ({ value: m, label: m < 1 ? Math.round(m * 60) + ' s' : m + ' min' })), minutes, (v) => { minutes = v; resetSession(); }, 'Duration'));
    };
    const drawMode = () => {
      if (!script) { U.replace(modeWrap); return; }
      const modes = [{ value: 'read', label: 'Read along' }, { value: 'timer', label: 'Timer only' }];
      if (A.ttsSupported()) modes.splice(1, 0, { value: 'voice', label: 'Voice guide' });
      U.replace(modeWrap, h('div', { class: 'field-label' }, 'Guidance'), UI.chips(modes, mode, (v) => { mode = v; voiceWrap.classList.toggle('hidden', v !== 'voice'); resetSession(); }, 'Guidance mode'),
        A.ttsSupported() ? null : h('p', { class: 'small muted' }, 'Voice guidance isn\u2019t available in this browser. The script is shown instead.'));
    };
    const drawVoice = () => {
      const voices = A.voices();
      const sel = h('select', { 'aria-label': 'Voice' }, h('option', { value: '' }, 'Default voice'), voices.map((v) => h('option', { value: v.voiceURI, selected: v.voiceURI === st().settings.voice }, v.name + ' (' + v.lang + ')')));
      sel.addEventListener('change', () => S.update((s) => { s.settings.voice = sel.value; }));
      const rate = h('input', { type: 'range', min: 0.6, max: 1.2, step: 0.05, value: st().settings.rate || 0.9, 'aria-label': 'Speaking speed' });
      const rl = h('span', { class: 'pill' }, (st().settings.rate || 0.9) + '×');
      rate.addEventListener('input', () => { rl.textContent = rate.value + '×'; S.update((s) => { s.settings.rate = Number(rate.value); }); });
      U.replace(voiceWrap, UI.field('Voice', sel), h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Speaking speed'), h('div', { class: 'row nowrap' }, rate, rl)), h('button', { class: 'btn small', onclick: () => { A.stopSpeech(); A.speak('This is how the guide will sound.'); } }, UI.icon('voice'), 'Test voice'));
    };
    A.emitVoices = () => { if (!voiceWrap.classList.contains('hidden')) drawVoice(); };
    const bellBox = h('input', { type: 'checkbox', checked: st().settings.bell });
    bellBox.addEventListener('change', () => S.update((s) => { s.settings.bell = bellBox.checked; }));
    const intSel = h('select', { 'aria-label': 'Interval bell' }, [0, 1, 2, 5].map((x) => h('option', { value: x }, x ? 'Every ' + x + ' min' : 'No interval bell')));
    intSel.addEventListener('change', () => { interval = Number(intSel.value); resetSession(); });

    startBtn.addEventListener('click', () => { if (!session || session.finished) resetSession(); if (session.running) session.pause(); else session.start(); });
    restartBtn.addEventListener('click', () => { resetSession(); stepEl.textContent = 'Restarted. Press Start when ready.'; if (stepsList) U.$$('li', stepsList).forEach((li) => li.classList.remove('current')); U.replace(startBtn, UI.icon('play'), 'Start'); statusEl.textContent = ''; });
    finishBtn.addEventListener('click', () => { if (session && session.elapsed >= 30 && !session.finished) session.finish(false); else if (!session || session.elapsed < 30) UI.toast('Sessions under 30 seconds aren\u2019t logged.'); });

    drawDur(); drawMode(); drawVoice(); resetSession();
    const body = h('div', { class: 'player' },
      orb, timeEl, statusEl, script ? stepEl : h('p', { class: 'step-text' }, 'Breathe naturally. When your mind wanders, gently come back.'),
      h('div', { class: 'controls' }, startBtn, restartBtn, finishBtn), after,
      UI.disc('Settings', h('div', { style: { textAlign: 'left' } }, durWrap, modeWrap, voiceWrap, h('label', { class: 'row', style: { marginTop: '10px' } }, bellBox, h('span', null, 'Bell at start and end')), UI.field('Interval bell', intSel)), { id: 'player-settings', open: true }),
      stepsList ? UI.disc('Full script', stepsList, { id: 'player-script' }) : null);
    const m = UI.modal(title, body, { onClose: () => {
      if (session && !session.finished && session.elapsed >= 60) { const mins = Math.round(session.elapsed / 6) / 10; session.destroy(); logSession(mins, false); }
      else if (session) session.destroy();
      A.emitVoices = null;
    } });
    return m;
  };

  V.meditation = function (params) { return params[0] ? scriptPage(params[0]) : library(); };
})();
