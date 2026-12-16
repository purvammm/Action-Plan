/* Sound and speech: a soft synthesised bell, optional text-to-speech and the meditation timer engine. */
(function () {
  'use strict';
  const U = AOB.util;
  const A = (AOB.audio = {});
  let ctx = null;

  A.unlock = function () {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { /* audio unavailable */ }
  };
  /* A gentle bell: two decaying sine partials. No audio files needed. */
  A.bell = function (strength) {
    const st = AOB.store.state.settings;
    if (!st.bell) return;
    try {
      A.unlock();
      if (!ctx) return;
      const vol = U.clamp(st.volume, 0, 1) * (strength || 1) * 0.35;
      const now = ctx.currentTime;
      [[523.25, 1], [1046.5, 0.35], [1568, 0.12]].forEach(([f, g]) => {
        const o = ctx.createOscillator(), gain = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * g), now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.5);
        o.connect(gain).connect(ctx.destination); o.start(now); o.stop(now + 4.6);
      });
    } catch (e) { /* ignore */ }
  };

  /* ----- Speech ----- */
  A.ttsSupported = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  A.voices = function () {
    if (!A.ttsSupported()) return [];
    const all = window.speechSynthesis.getVoices() || [];
    const en = all.filter((v) => /^en(-|_|$)/i.test(v.lang));
    return (en.length ? en : all).slice().sort((a, b) => (b.lang === 'en-IN') - (a.lang === 'en-IN') || a.name.localeCompare(b.name));
  };
  if (A.ttsSupported()) { try { window.speechSynthesis.onvoiceschanged = () => { A.emitVoices && A.emitVoices(); }; } catch (e) { /* ignore */ } }
  A.speak = function (text, onEnd) {
    if (!A.ttsSupported()) { onEnd && onEnd(); return null; }
    const st = AOB.store.state.settings;
    const u = new SpeechSynthesisUtterance(text);
    const v = A.voices().find((x) => x.voiceURI === st.voice);
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = U.clamp(st.rate || 0.9, 0.5, 1.4);
    u.pitch = U.clamp(st.pitch || 1, 0.6, 1.4);
    let ended = false;
    const finish = () => { if (ended) return; ended = true; onEnd && onEnd(); };
    u.onend = finish; u.onerror = finish;
    try { window.speechSynthesis.speak(u); } catch (e) { finish(); }
    return { cancel: () => { ended = true; try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }, finish };
  };
  A.stopSpeech = () => { if (A.ttsSupported()) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } } };
  A.estimateSpeech = (text) => { const words = String(text).split(/\s+/).filter(Boolean).length; const rate = (AOB.store.state.settings.rate || 0.9); return words / (2.4 * rate) + 0.6; };

  /* ----- Screen wake lock (keeps the screen on during a session where supported). ----- */
  let wake = null;
  A.keepAwake = async function (on) {
    try {
      if (on && 'wakeLock' in navigator) { wake = await navigator.wakeLock.request('screen'); }
      else if (!on && wake) { await wake.release(); wake = null; }
    } catch (e) { wake = null; }
  };

  /* ----- Session engine -----
     Countdown of `minutes`. Optional guidance: steps [[text, pause]] spoken (voice) or highlighted (read-along).
     Pauses are scaled so the guide fits the chosen duration. Robust to tab throttling (uses wall-clock deltas). */
  A.Session = function (opts) {
    const self = this;
    self.total = Math.max(30, Math.round(opts.minutes * 60));
    self.elapsed = 0; self.running = false; self.finished = false;
    self.mode = opts.mode || 'timer'; // timer | voice | read
    self.steps = (opts.steps || []).map(([t, p]) => ({ text: t, pause: p, est: A.estimateSpeech(t) }));
    const speechTotal = self.steps.reduce((s, x) => s + x.est, 0);
    const pauseTotal = self.steps.reduce((s, x) => s + x.pause, 0) || 1;
    self.scale = U.clamp((self.total - speechTotal - 4) / pauseTotal, 0.15, 4);
    self.stepIndex = -1; self.phase = 'idle'; self.phaseLeft = 0; self.speech = null;
    self.intervalBell = opts.intervalBell || 0;
    let last = 0, timer = null, lastBellAt = 0;
    const onTick = opts.onTick || function () {}, onStep = opts.onStep || function () {}, onDone = opts.onDone || function () {};

    function nextStep() {
      self.stepIndex++;
      if (self.stepIndex >= self.steps.length) { self.phase = 'silent'; onStep(self.stepIndex); return; }
      const step = self.steps[self.stepIndex];
      onStep(self.stepIndex);
      if (self.mode === 'voice') {
        self.phase = 'speaking';
        self.phaseLeft = step.est * 2.2 + 3; // safety net if onend never fires
        self.speech = A.speak(step.text, () => { if (self.phase === 'speaking' && self.steps[self.stepIndex] === step) { self.phase = 'pause'; self.phaseLeft = step.pause * self.scale; } });
      } else {
        self.phase = 'pause';
        self.phaseLeft = step.est + step.pause * self.scale;
      }
    }
    function tick() {
      const now = Date.now();
      const dt = Math.max(0, (now - last) / 1000); last = now;
      if (!self.running) return;
      self.elapsed += dt;
      if (self.mode !== 'timer' && self.steps.length) {
        self.phaseLeft -= dt;
        if (self.phase === 'speaking' && self.phaseLeft <= 0) { self.phase = 'pause'; self.phaseLeft = 0; }
        if (self.phase === 'pause' && self.phaseLeft <= 0) nextStep();
      }
      if (self.intervalBell && self.elapsed - lastBellAt >= self.intervalBell * 60 && self.elapsed < self.total - 5) { lastBellAt = self.elapsed; A.bell(0.5); }
      if (self.elapsed >= self.total) { self.finish(true); return; }
      onTick(self);
    }
    self.start = function () {
      A.unlock();
      if (self.finished) return;
      self.running = true; last = Date.now();
      if (self.stepIndex === -1) { A.bell(0.8); if (self.mode !== 'timer' && self.steps.length) nextStep(); }
      else if (self.mode === 'voice' && self.phase === 'speaking') { const step = self.steps[self.stepIndex]; self.speech = A.speak(step.text, () => { if (self.phase === 'speaking') { self.phase = 'pause'; self.phaseLeft = step.pause * self.scale; } }); self.phaseLeft = step.est * 2.2 + 3; }
      clearInterval(timer); timer = setInterval(tick, 250);
      A.keepAwake(true);
      onTick(self);
    };
    self.pause = function () { self.running = false; A.stopSpeech(); clearInterval(timer); A.keepAwake(false); onTick(self); };
    self.restart = function () { self.pause(); self.elapsed = 0; self.stepIndex = -1; self.phase = 'idle'; self.finished = false; lastBellAt = 0; onStep(-1); onTick(self); };
    self.finish = function (natural) {
      self.running = false; self.finished = true; clearInterval(timer); A.stopSpeech(); A.keepAwake(false);
      if (natural) A.bell(1);
      onTick(self); onDone(natural, self);
    };
    self.destroy = function () { self.running = false; clearInterval(timer); A.stopSpeech(); A.keepAwake(false); document.removeEventListener('visibilitychange', onVisibility); };
    self.remaining = () => Math.max(0, self.total - self.elapsed);
    // Time keeps counting while the screen is locked or the tab is hidden (scripts are suspended then), so a
    // session started before locking the phone still ends on time. Browsers drop the wake lock when hidden.
    function onVisibility() { if (document.visibilityState === 'visible' && self.running) { A.keepAwake(true); tick(); } }
    document.addEventListener('visibilitychange', onVisibility);
  };
})();
