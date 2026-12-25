/* SD.wkit: a small toolkit shared by the simulator and calculator widgets (src/app/60-… to 79-…).
   Styles: src/styles/59-w-kit.css (classes .wk-*). Classic script; nothing touches the DOM at load time.
   Written by widgets Part A; Part B may use it. The API below is stable (only additions from here on).

   const K = SD.wkit;
   K.fmt                    SDModels.core.fmt: num, compact, count, indian, inr, bytes, bytesPerSec, bitsPerSec, qps, pct, duration
   K.config(params, given, name, own = [])
                            → { config, warnings, own }: SDModels.core.config(params, given, name) after taking out `id` and the
                            widget's own keys (for example ['mode', 'ask']); `own` maps those keys to their raw values
   K.withPreset(presets, given, name)
                            → { config, preset, warnings }: preset=<id> picks one of presets ([{ id, set | config }]) and
                            its settings go under the embed keys (explicit keys win); an unknown id is a warning
   K.devNote(warnings)      → SafeHtml: an on-page note listing ignored or corrected embed keys, in --dev builds only ('' otherwise)
   K.framed(el)             → true when SD.widgets.mount drew the title bar and the label badge around the mount element
   K.honest(el, { label, model, assumptions: [text] })
                            → SafeHtml: the label badge (left out when framed) and a one-line "Model and assumptions" disclosure
   K.presets({ label, items: [{ id, label, hint }], value })
                            → SafeHtml: a group of scenario chips, each with data-preset="<id>" and aria-pressed
   K.stats([{ id, label, value, sub, tone: ok|warn|danger|blue, icon }])  → SafeHtml: small result tiles (.wk-stat[data-stat])
   K.numField({ id, label, value, unit, min, max, step, hint, attrs })   → SafeHtml: a labelled number input with a unit addon
   K.reduced(ctx)           → true under reduced motion (ctx.reducedMotion, or the app setting / system preference)
   K.observeWidth(el, fn)   → { width(), redraw(), stop() }: fn(width) once el has a width and again when it changes by ≥ 8 px
   K.predict(el, opts)      → controller of the "Predict first" card
   K.transport(el, opts)    → controller of play, pause, step, reset and speed, with the animation-frame loop
   K.log(el, opts)          → controller of the aria-live step log
   K.lineChart(opts), K.barChart(opts) → SVG markup strings (axes, units, labels, legend; inline styles use the --d-* variables)
   K.uid(prefix)            → a unique id for labels and SVG patterns

   predict(el, { ctx, title, question, fields, commitLabel, skipLabel, onCommit(values, { skipped }), onAgain() })
     title: the card's heading (default "Predict first").
     fields: [{ key, label, kind: 'number' | 'choice' | 'range', unit, min, max, step, value, placeholder, hint,
                options: [{ value, label }] (choice), fmt(v) (range read-out) }]
     → { el, state() ('open' | 'committed' | 'skipped' | 'revealed'), values(), ready() (committed or skipped), focus(),
         reveal({ ok: true | false | null, title, html })  shows the verdict and why; calls ctx.log(ok) once per commit,
         reset({ question, fields, title })                 asks again (new scenario); every option is optional }
     Number fields accept "2.5k", "1.5 lakh", "120 ms" (SD.util.parseNumber). skipLabel '' hides "Run without predicting".
   transport(el, { label, speeds: [0.25, 0.5, 1, 2, 4], speed: 1, gate() → bool, onGate(),
                   onTick(dtMs, speed) → more?, onSkip() → more?, onStep() → more?, onReset(), onChange(playing), extra })
     Play calls onTick(dt, speed) every animation frame (dt capped at 100 ms) until it returns false. Under reduced motion,
     Play calls onSkip() every frame instead: compute ahead without drawing and draw the end state when it returns false
     (without onSkip, onTick(250, speed) runs repeatedly within an 8 ms budget per frame). gate() false stops Play and Step
     and calls onGate() (for example to focus the prediction). extra: SafeHtml placed after the buttons.
     → { el, play(), pause(), toggle(), step(), reset(), playing(), done(flag?), speed(), status(text), progress(0–1), destroy() }
   log(el, { label, limit: 6, empty })
     → { push(text, kind), set(entries: [text | { text, kind }]), busy(flag), clear(), size() }
     A polite live region, newest sentence first. push() announces one sentence; busy(true) silences the region during Play
     (set() then redraws quietly) and busy(false) restores it. kind 'error' | 'warn' | 'ok' | 'info' adds an icon.
   lineChart({ width, height, title, desc, x: { label, min, max, fmt, ticks }, y: { label, min, max, fmt, ticks },
               series: [{ name, points: [[x, y | null]], tone, dash, marker, area }], marks: [{ x, label, tone }],
               hlines: [{ y, label, tone }], legend })
     tones accent | blue | ink | hot | ok | warn | muted; markers circle | square | triangle | diamond | none.
     Series differ by dash and marker as well as tone (never colour alone). null y values break the line.
   barChart({ width, height, title, desc, y: { label, max, fmt, ticks }, bars: [{ label, sub, value, text, tone, pattern }] })
     pattern 'hatch' (failed, dead) or 'dots' (hot, warm) adds a texture and the `text` says it in words. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html, raw, esc } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const core = () => (root.SDModels && root.SDModels.core) || null;
  let seq = 0;
  const uid = (p) => `${p || 'wk'}-${(++seq).toString(36)}`;

  // ------------------------------------------------------------------ small builders
  function config(params, given, name, own) {
    const g = Object.assign({}, given || {});
    const mine = {};
    delete g.id;
    for (const k of own || []) if (k in g) { mine[k] = g[k]; delete g[k]; }
    const c = core();
    const r = c ? c.config(params || [], g, name) : { config: g, warnings: [] };
    return { config: r.config, warnings: r.warnings, own: mine };
  }
  function withPreset(list, given, name) {
    const g = Object.assign({}, given || {});
    const pid = g.preset != null ? String(g.preset) : null;
    delete g.preset;
    const p = pid ? (list || []).find((x) => String(x.id) === pid) || null : null;
    const warnings = pid && !p ? [`${name}: preset "${pid}" is not one of ${(list || []).map((x) => x.id).join(', ')} (ignored)`] : [];
    return { config: Object.assign({}, p ? p.set || p.config || {} : {}, g), preset: p, warnings };
  }
  const isDev = () => !!(SD.C && SD.C.meta && SD.C.meta.dev);
  function devNote(warnings) {
    if (!isDev() || !warnings || !warnings.length) return raw('');
    return html`<div class="wk-devnote" role="note" data-testid="widget-devnote">${icon('info', { size: 16 })}<div><strong>Dev build: embed settings</strong><ul>${warnings.map((w) => html`<li>${w}</li>`)}</ul></div></div>`;
  }
  const framed = (el) => !!(el && el.classList && el.classList.contains('widget-body'));
  function honest(el, o) {
    o = o || {};
    const list = o.assumptions || [];
    return html`<div class="wk-honest">${framed(el) || !o.label ? '' : SD.ui.badge(o.label, 'blue', { icon: 'bolt', cls: 'wk-label' })}
      <details class="wk-assume"><summary>${icon('info', { size: 16 })}<span>Model and assumptions</span></summary>
        <div class="wk-assume-body">${o.model ? html`<p>${o.model}</p>` : ''}${list.length ? html`<ul>${list.map((a) => html`<li>${a}</li>`)}</ul>` : ''}</div></details></div>`;
  }
  function presets(o) {
    return html`<div class="wk-presets" role="group" aria-label="${o.label || 'Scenarios'}"><span class="wk-presets-label" aria-hidden="true">${o.label || 'Scenarios'}</span>${(o.items || []).map((p) => html`<button type="button" class="chip wk-chip" data-preset="${p.id}" aria-pressed="${String(p.id) === String(o.value) ? 'true' : 'false'}"${raw(p.hint ? ` title="${esc(p.hint)}"` : '')}>${p.label}</button>`)}</div>`;
  }
  function stats(items) {
    return html`<div class="wk-stats">${(items || []).map((s) => html`<div class="wk-stat${s.tone ? ' wk-stat-' + s.tone : ''}"${raw(s.id ? ` data-stat="${esc(s.id)}"` : '')}><span class="wk-stat-label">${s.icon ? icon(s.icon, { size: 15 }) : ''}${s.label}</span><span class="wk-stat-value">${s.value}</span>${s.sub ? html`<span class="wk-stat-sub">${s.sub}</span>` : ''}</div>`)}</div>`;
  }
  function numField(o) {
    const id = o.id || uid('wkn');
    const hint = o.hint ? `${id}-hint` : null;
    const a = Object.assign({ id, name: o.name || id, type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', value: o.value == null ? '' : o.value, 'aria-describedby': hint }, o.attrs || {});
    const control = html`<input class="input${o.unit ? '' : ' wk-input-solo'}"${SD.ui.attrs(a)}>`;
    return html`<div class="field wk-field${o.cls ? ' ' + o.cls : ''}"><label class="field-label" for="${id}">${o.label}</label>${o.unit ? html`<div class="input-group">${control}<span class="input-addon">${o.unit}</span></div>` : control}${o.hint ? html`<p class="field-hint" id="${hint}">${o.hint}</p>` : ''}</div>`;
  }
  const reduced = (ctx) => !!(ctx && ctx.reducedMotion) || !!(SD.ui.reducedMotion && SD.ui.reducedMotion());

  function observeWidth(el, fn) {
    let last = 0;
    let raf = 0;
    let stopped = false;
    const measure = (force) => {
      raf = 0;
      if (stopped) return;
      const w = Math.round(el.clientWidth || 0);
      if (!w) return;
      if (force || Math.abs(w - last) >= 8) { last = w; fn(w); }
    };
    measure();
    let ro = null;
    if ('ResizeObserver' in root) {
      ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => measure(false)); });
      ro.observe(el);
    }
    return {
      width: () => last || Math.round(el.clientWidth || 0) || 640,
      redraw() { if (!last) measure(true); else fn(last); },
      stop() { stopped = true; if (ro) ro.disconnect(); if (raf) cancelAnimationFrame(raf); },
    };
  }

  // ------------------------------------------------------------------ the "Predict first" card
  function fieldHtml(f, id) {
    const fid = `${id}-${f.key}`;
    if (f.kind === 'choice') {
      return html`<fieldset class="wk-choice" data-key="${f.key}"><legend class="field-label">${f.label}</legend><div class="wk-choice-row">${(f.options || []).map((op, i) => html`<label class="wk-choice-opt"><input type="radio" name="${fid}" value="${op.value}"${raw(String(op.value) === String(f.value) ? ' checked' : '')}${raw(i === 0 ? ` id="${fid}"` : '')}><span>${op.label}</span></label>`)}</div>${f.hint ? html`<p class="field-hint">${f.hint}</p>` : ''}</fieldset>`;
    }
    if (f.kind === 'range') {
      const v = f.value != null ? f.value : f.min;
      return html`<div class="field wk-range" data-key="${f.key}"><label class="field-label" for="${fid}">${f.label}</label><div class="wk-range-row"><input type="range" id="${fid}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${v}" aria-describedby="${fid}-out"><output id="${fid}-out" class="wk-range-out" for="${fid}">${f.fmt ? f.fmt(Number(v)) : v}${f.unit ? ` ${f.unit}` : ''}</output></div>${f.hint ? html`<p class="field-hint">${f.hint}</p>` : ''}</div>`;
    }
    return numField({ id: fid, label: f.label, unit: f.unit, value: f.value == null ? '' : f.value, hint: f.hint, cls: 'wk-pfield', attrs: { 'data-key': f.key, placeholder: f.placeholder || '', 'aria-required': 'true' } });
  }
  function predict(el, o) {
    o = Object.assign({ commitLabel: 'Commit prediction', skipLabel: 'Run without predicting' }, o || {});
    const id = uid('wkp');
    let state = 'open';
    let values = null;
    let logged = false;
    el.classList.add('wk-predict');
    function valueText(f, v) {
      if (v == null || v === '') return '–';
      if (f.kind === 'choice') { const op = (f.options || []).find((x) => String(x.value) === String(v)); return op ? U.textOf(String(op.label)) : String(v); }
      if (f.kind === 'range' && f.fmt) return `${f.fmt(Number(v))}${f.unit ? ` ${f.unit}` : ''}`;
      return `${core() ? core().fmtNum(Number(v)) : v}${f.unit ? ` ${f.unit}` : ''}`;
    }
    function draw() {
      el.dataset.state = state;
      const head = html`<div class="wk-predict-head"><span class="wk-predict-icon" aria-hidden="true">${icon('tip', { size: 18 })}</span><div class="wk-predict-text"><p class="wk-predict-title" id="${id}-t">${o.title || 'Predict first'}</p><p class="wk-predict-q" id="${id}-q">${o.question || ''}</p></div></div>`;
      if (state === 'open') {
        el.innerHTML = String(html`${head}<form class="wk-predict-form" novalidate aria-labelledby="${id}-t" aria-describedby="${id}-q"><div class="wk-predict-fields">${(o.fields || []).map((f) => fieldHtml(f, id))}</div>
          <p class="wk-predict-error" id="${id}-err" role="alert" hidden></p>
          <div class="wk-predict-actions">${SD.ui.button({ label: o.commitLabel, kind: 'primary', size: 'sm', icon: 'check', type: 'submit', attrs: { 'data-wk': 'commit' } })}${o.skipLabel ? SD.ui.button({ label: o.skipLabel, kind: 'ghost', size: 'sm', attrs: { 'data-wk': 'skip' } }) : ''}</div></form>`);
        return;
      }
      const mine = state === 'skipped'
        ? html`<p class="wk-predict-mine">${icon('arrow-right', { size: 16 })}<span>No prediction this time.</span></p>`
        : html`<p class="wk-predict-mine">${icon('check', { size: 16 })}<span>Your prediction: ${(o.fields || []).map((f, i) => html`${i ? '; ' : ''}<strong>${f.label}</strong> ${valueText(f, values[f.key])}`)}</span></p>`;
      el.innerHTML = String(html`${head}${mine}<div class="wk-predict-result" data-wk="result" aria-live="polite"></div>
        <div class="wk-predict-actions" data-wk="again-row" hidden>${SD.ui.button({ label: 'Predict again', kind: 'secondary', size: 'sm', icon: 'reset', attrs: { 'data-wk': 'again' } })}</div>`);
    }
    function read() {
      const out = {};
      for (const f of o.fields || []) {
        if (f.kind === 'choice') {
          const c = el.querySelector(`input[name="${id}-${f.key}"]:checked`);
          if (!c) return { error: `Choose an answer for “${U.textOf(String(f.label))}”.`, focus: el.querySelector(`input[name="${id}-${f.key}"]`) };
          out[f.key] = c.value;
        } else if (f.kind === 'range') {
          out[f.key] = Number(el.querySelector(`#${id}-${f.key}`).value);
        } else {
          const inp = el.querySelector(`#${id}-${f.key}`);
          const n = U.parseNumber(inp.value, f.unit);
          const bad = !Number.isFinite(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max);
          inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
          if (bad) {
            const lim = f.min != null && f.max != null ? ` between ${core().fmtNum(f.min)} and ${core().fmtNum(f.max)}` : f.min != null ? ` of at least ${core().fmtNum(f.min)}` : '';
            return { error: `Enter a number${lim} for “${U.textOf(String(f.label))}” (for example 250, 2.5k or 1.5 lakh).`, focus: inp };
          }
          out[f.key] = n;
        }
      }
      return { values: out };
    }
    function commit(skipped) {
      if (skipped) { state = 'skipped'; values = {}; }
      else {
        const r = read();
        const err = el.querySelector('.wk-predict-error');
        if (r.error) {
          err.hidden = false;
          err.textContent = r.error;
          if (r.focus) { r.focus.setAttribute('aria-errormessage', `${id}-err`); r.focus.focus(); }
          return;
        }
        state = 'committed';
        values = r.values;
      }
      logged = false;
      draw();
      const t = el.querySelector('.wk-predict-mine');
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      if (o.onCommit) o.onCommit(values, { skipped: !!skipped });
    }
    const offs = [
      U.on(el, 'submit', 'form', (e) => { e.preventDefault(); commit(false); }),
      U.on(el, 'click', '[data-wk="skip"]', () => commit(true)),
      U.on(el, 'click', '[data-wk="again"]', () => { api.reset(); if (o.onAgain) o.onAgain(); api.focus(); }),
      U.on(el, 'input', 'input[type="range"]', (e, inp) => {
        const f = (o.fields || []).find((x) => `${id}-${x.key}` === inp.id);
        const out = el.querySelector(`#${inp.id}-out`);
        if (f && out) out.textContent = `${f.fmt ? f.fmt(Number(inp.value)) : inp.value}${f.unit ? ` ${f.unit}` : ''}`;
      }),
    ];
    const api = {
      el,
      state: () => state,
      values: () => values,
      ready: () => state !== 'open',
      focus() {
        const t = el.querySelector('input:not([type="hidden"]), button');
        if (t) t.focus();
        el.classList.remove('wk-nudge');
        void el.offsetWidth;
        el.classList.add('wk-nudge');
      },
      /** Shows the verdict and why. ok: true (right), false (off) or null (no verdict). Logs once per commit. */
      reveal(r) {
        r = r || {};
        if (state === 'open') return;
        const box = el.querySelector('[data-wk="result"]');
        const tone = r.ok === true ? 'ok' : r.ok === false ? 'off' : 'info';
        const title = r.title || (r.ok === true ? 'Your prediction holds' : r.ok === false ? 'Not quite' : 'What happened');
        if (box) box.innerHTML = String(html`<div class="wk-verdict wk-verdict-${tone}">${icon(tone === 'ok' ? 'check-circle' : tone === 'off' ? 'alert' : 'info', { size: 18 })}<div><p class="wk-verdict-title">${title}</p>${r.html ? raw(r.html) : ''}</div></div>`);
        const again = el.querySelector('[data-wk="again-row"]');
        if (again) again.hidden = false;
        if (state === 'committed' && !logged && typeof r.ok === 'boolean' && o.ctx && typeof o.ctx.log === 'function') { logged = true; o.ctx.log(r.ok); }
        if (state === 'committed') state = 'revealed';
        el.dataset.state = state;
      },
      reset(n) {
        if (n && n.question != null) o.question = n.question;
        if (n && n.title != null) o.title = n.title;
        if (n && n.fields) o.fields = n.fields;
        state = 'open';
        values = null;
        logged = false;
        draw();
      },
      destroy() { offs.forEach((f) => f()); },
    };
    draw();
    return api;
  }

  // ------------------------------------------------------------------ transport: play, pause, step, reset, speed
  function transport(el, o) {
    o = Object.assign({ label: 'Simulation controls', speeds: [0.25, 0.5, 1, 2, 4], speed: 1 }, o || {});
    const id = uid('wkt');
    let speed = o.speeds.includes(o.speed) ? o.speed : o.speeds[Math.min(2, o.speeds.length - 1)];
    let playing = false;
    let done = false;
    let raf = 0;
    let last = 0;
    el.classList.add('wk-transport');
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', o.label);
    const spText = (s) => `${s}×`;
    el.innerHTML = String(html`<div class="wk-tr-buttons">
        ${SD.ui.button({ label: 'Play', kind: 'primary', size: 'sm', icon: 'play', cls: 'wk-tr-play', attrs: { 'data-wk': 'play' } })}
        ${SD.ui.button({ label: 'Step', kind: 'secondary', size: 'sm', icon: 'step', attrs: { 'data-wk': 'step' } })}
        ${SD.ui.button({ label: 'Reset', kind: 'secondary', size: 'sm', icon: 'reset', attrs: { 'data-wk': 'reset' } })}
        <span class="wk-tr-speed"><label for="${id}-speed">Speed</label><select class="select wk-select-sm" id="${id}-speed" data-wk="speed">${o.speeds.map((s) => html`<option value="${s}"${raw(s === speed ? ' selected' : '')}>${spText(s)}</option>`)}</select></span>
        ${o.extra || ''}
      </div>
      <div class="wk-tr-meta"><span class="wk-tr-status" data-wk="status"></span><span class="wk-tr-track" aria-hidden="true"><span class="wk-tr-fill" data-wk="fill"></span></span></div>`);
    const playBtn = el.querySelector('[data-wk="play"]');
    const stepBtn = el.querySelector('[data-wk="step"]');
    function paint() {
      const label = playing ? 'Pause' : done ? 'Replay' : 'Play';
      if (playBtn.dataset.label !== label) {
        playBtn.dataset.label = label;
        playBtn.innerHTML = String(html`${icon(playing ? 'pause' : done ? 'reset' : 'play', { size: 16 })}<span class="btn-label">${label}</span>`);
      }
      stepBtn.disabled = done || playing;
      el.dataset.playing = playing ? '1' : '0';
      el.dataset.done = done ? '1' : '0';
    }
    function loop(ts) {
      raf = 0;
      if (!playing) return;
      let more;
      if (reduced(o.ctx)) {
        if (o.onSkip) more = o.onSkip() !== false;
        else {
          const t0 = performance.now();
          more = true;
          while (more && performance.now() - t0 < 8) more = o.onTick(250, speed) !== false;
        }
      } else {
        const dt = last ? Math.min(100, Math.max(0, ts - last)) : 16;
        more = o.onTick ? o.onTick(dt, speed) !== false : false;
      }
      last = ts;
      if (!more) { playing = false; done = true; paint(); if (o.onChange) o.onChange(false); return; }
      raf = requestAnimationFrame(loop);
    }
    const gateOk = () => { if (!o.gate || o.gate()) return true; if (o.onGate) o.onGate(); return false; };
    const api = {
      el,
      play() {
        if (playing) return;
        if (done) { api.reset(); }
        if (!gateOk()) return;
        playing = true;
        last = 0;
        paint();
        if (o.onChange) o.onChange(true);
        raf = requestAnimationFrame(loop);
      },
      pause() {
        if (!playing) return;
        playing = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        paint();
        if (o.onChange) o.onChange(false);
      },
      toggle() { if (playing) api.pause(); else api.play(); },
      step() {
        if (playing || done) return;
        if (!gateOk()) return;
        const more = o.onStep ? o.onStep() !== false : false;
        if (!more) { done = true; paint(); }
      },
      reset() {
        if (playing) api.pause();
        done = false;
        paint();
        api.progress(0);
        if (o.onReset) o.onReset();
      },
      playing: () => playing,
      done(flag) { if (flag != null) { done = !!flag; if (done && playing) api.pause(); paint(); } return done; },
      speed: () => speed,
      status(text) { el.querySelector('[data-wk="status"]').textContent = text || ''; },
      progress(f) { el.querySelector('[data-wk="fill"]').style.width = `${Math.max(0, Math.min(1, f || 0)) * 100}%`; },
      destroy() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; offs.forEach((f) => f()); },
    };
    const offs = [
      U.on(el, 'click', '[data-wk="play"]', () => api.toggle()),
      U.on(el, 'click', '[data-wk="step"]', () => api.step()),
      U.on(el, 'click', '[data-wk="reset"]', () => { api.reset(); playBtn.focus(); }),
      U.on(el, 'change', '[data-wk="speed"]', (e, s) => { speed = Number(s.value); }),
    ];
    paint();
    return api;
  }

  // ------------------------------------------------------------------ the step log (aria-live)
  const LOG_ICON = { error: 'x', warn: 'alert', ok: 'check', info: 'info' };
  function log(el, o) {
    o = Object.assign({ label: 'What happened, step by step', limit: 6, empty: 'Press Play or Step: each step is explained here.' }, o || {});
    const id = uid('wkl');
    let entries = [];
    let busy = false;
    el.classList.add('wk-logbox');
    el.innerHTML = String(html`<p class="wk-log-title" id="${id}-t">${o.label}</p><ol class="wk-log" aria-live="polite" aria-relevant="additions" aria-labelledby="${id}-t" data-testid="widget-log"></ol><p class="wk-log-empty">${o.empty}</p>`);
    const list = el.querySelector('.wk-log');
    const empty = el.querySelector('.wk-log-empty');
    const norm = (e) => (typeof e === 'string' ? { text: e } : e);
    const li = (e, fresh) => {
      const n = document.createElement('li');
      n.className = `wk-log-item${e.kind ? ' is-' + e.kind : ''}${fresh ? ' is-new' : ''}`;
      n.innerHTML = String(html`${e.kind && LOG_ICON[e.kind] ? icon(LOG_ICON[e.kind], { size: 14 }) : ''}<span>${e.text}</span>`);
      return n;
    };
    function redraw() {
      list.textContent = '';
      entries.forEach((e, i) => list.appendChild(li(e, i === 0)));
      empty.hidden = entries.length > 0;
    }
    return {
      el,
      push(text, kind) {
        const e = norm(typeof text === 'object' ? text : { text, kind });
        entries.unshift(e);
        if (entries.length > o.limit) entries.length = o.limit;
        if (busy) { redraw(); return; }
        list.querySelectorAll('.is-new').forEach((n) => n.classList.remove('is-new'));
        list.insertBefore(li(e, true), list.firstChild);
        while (list.children.length > o.limit) list.removeChild(list.lastChild);
        empty.hidden = true;
      },
      set(arr) {
        entries = (arr || []).map(norm).slice(0, o.limit);
        if (!busy) list.setAttribute('aria-live', 'off');
        redraw();
        if (!busy) setTimeout(() => { if (!busy) list.setAttribute('aria-live', 'polite'); }, 0);
      },
      busy(flag) {
        busy = !!flag;
        list.setAttribute('aria-live', busy ? 'off' : 'polite');
        list.setAttribute('aria-busy', busy ? 'true' : 'false');
      },
      clear() { entries = []; list.setAttribute('aria-live', 'off'); redraw(); setTimeout(() => { if (!busy) list.setAttribute('aria-live', 'polite'); }, 0); },
      size: () => entries.length,
      destroy() {},
    };
  }

  // ------------------------------------------------------------------ SVG charts
  const TONES = { accent: '--d-accent', blue: '--d-accent', ink: '--d-ink', hot: '--d-hot', ok: '--d-ok', warn: '--d-warn', muted: '--d-muted' };
  const toneVar = (t) => `var(${TONES[t] || TONES.accent})`;
  const r2 = (n) => Math.round(n * 10) / 10;
  const CH = 6.4; // approximate width of one 11.5 px character
  const MARKERS = ['circle', 'square', 'triangle', 'diamond'];
  function niceStep(range, count) {
    const rough = range / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const f = rough / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  }
  function axis(min, max, count, fixedMax) {
    if (!(max > min)) max = min + 1;
    const step = niceStep(max - min, count);
    const lo = Math.floor(min / step + 1e-9) * step;
    const hi = fixedMax ? max : Math.ceil(max / step - 1e-9) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step * 1e-6; v += step) ticks.push(Number(v.toPrecision(12)));
    return { lo, hi: Math.max(hi, lo + step), ticks };
  }
  const defFmt = (v) => (core() ? core().fmtCompact(v) : String(v));
  function markerPath(kind, x, y, s) {
    s = s || 3.6;
    switch (kind) {
      case 'square': return `<rect x="${r2(x - s)}" y="${r2(y - s)}" width="${r2(2 * s)}" height="${r2(2 * s)}"/>`;
      case 'triangle': return `<path d="M${r2(x)} ${r2(y - s - 0.8)}L${r2(x + s + 0.6)} ${r2(y + s * 0.8)}H${r2(x - s - 0.6)}Z"/>`;
      case 'diamond': return `<path d="M${r2(x)} ${r2(y - s - 0.8)}L${r2(x + s + 0.8)} ${r2(y)}L${r2(x)} ${r2(y + s + 0.8)}L${r2(x - s - 0.8)} ${r2(y)}Z"/>`;
      case 'none': return '';
      default: return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(s)}"/>`;
    }
  }
  function patternDefs(pid) {
    return `<defs><pattern id="${pid}-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" style="fill:var(--d-fill)"/><rect width="3" height="7" style="fill:var(--d-hot)"/></pattern>` +
      `<pattern id="${pid}-dots" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" style="fill:var(--d-fill-2)"/><circle cx="3" cy="3" r="1.6" style="fill:var(--d-warn)"/></pattern></defs>`;
  }
  /** Legend rows laid out inside the SVG (wraps by an estimate of the text width). Returns { svg, height }. */
  function legend(items, width, x0) {
    let x = x0;
    let y = 12;
    const parts = [];
    for (const it of items) {
      const w = 34 + it.name.length * CH + 18;
      if (x + w > width - 4 && x > x0) { x = x0; y += 18; }
      parts.push(`<g class="wk-legend-item" transform="translate(${r2(x)} ${y})"><line x1="0" y1="0" x2="26" y2="0" style="stroke:${toneVar(it.tone)};stroke-width:2.4${it.dash ? `;stroke-dasharray:${it.dash}` : ''}"/>` +
        `<g style="fill:var(--d-fill);stroke:${toneVar(it.tone)};stroke-width:1.8">${markerPath(it.marker, 13, 0, it.marker === 'none' ? 0 : 3.4)}</g>` +
        `<text x="32" y="4" class="wk-ch-legend">${esc(it.name)}</text></g>`);
      x += w;
    }
    return { svg: parts.join(''), height: y + 10 };
  }
  function lineChart(o) {
    const W = Math.max(240, Math.round(o.width || 640));
    const series = (o.series || []).filter((s) => s && s.points);
    const xo = o.x || {};
    const yo = o.y || {};
    const fx = xo.fmt || defFmt;
    const fy = yo.fmt || defFmt;
    const allX = [];
    const allY = [];
    series.forEach((s) => s.points.forEach((p) => { if (p && p[1] != null && Number.isFinite(p[1])) { allX.push(p[0]); allY.push(p[1]); } }));
    (o.hlines || []).forEach((h) => allY.push(h.y));
    const xmin = xo.min != null ? xo.min : allX.length ? Math.min(...allX) : 0;
    const xmax = xo.max != null ? xo.max : allX.length ? Math.max(...allX) : 1;
    const ymin = yo.min != null ? yo.min : 0;
    const ymaxRaw = yo.max != null ? yo.max : allY.length ? Math.max(...allY) : 1;
    const narrow = W < 420;
    const ya = axis(ymin, ymaxRaw > ymin ? ymaxRaw : ymin + 1, yo.ticks || (narrow ? 3 : 4), yo.max != null);
    const yTickW = Math.max(...ya.ticks.map((t) => fy(t).length)) * CH;
    const showLegend = o.legend != null ? o.legend : series.length > 1;
    const ml = Math.round(yTickW + 12);
    const leg = showLegend ? legend(series.map((s, i) => ({ name: s.name || `Series ${i + 1}`, tone: s.tone, dash: s.dash, marker: s.marker || MARKERS[i % 4] })), W - ml, 0) : { svg: '', height: 0 };
    const m = { l: ml, r: 14, t: leg.height + (yo.label ? 22 : 10), b: xo.label ? 40 : 24 };
    const H = Math.round(o.height || (narrow ? 200 : 230)) + leg.height;
    const pw = Math.max(40, W - m.l - m.r);
    const ph = Math.max(40, H - m.t - m.b);
    const X = (v) => m.l + (xmax > xmin ? ((v - xmin) / (xmax - xmin)) * pw : pw / 2);
    const Y = (v) => m.t + ph - ((Math.min(Math.max(v, ya.lo), ya.hi) - ya.lo) / (ya.hi - ya.lo)) * ph;
    const tid = uid('wkc');
    const out = [];
    out.push(`<svg class="wk-chart" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-labelledby="${tid}-t ${tid}-d" focusable="false">`);
    out.push(`<title id="${tid}-t">${esc(o.title || 'Chart')}</title><desc id="${tid}-d">${esc(o.desc || '')}</desc>`);
    if (leg.svg) out.push(`<g class="wk-ch-legend-g" transform="translate(${m.l} 0)">${leg.svg}</g>`);
    if (yo.label) out.push(`<text class="wk-ch-axis-label" x="2" y="${m.t - 9}">${esc(yo.label)}</text>`);
    // grid and y ticks
    for (const t of ya.ticks) {
      const y = r2(Y(t));
      out.push(`<line class="wk-ch-grid" x1="${m.l}" x2="${m.l + pw}" y1="${y}" y2="${y}"/>`);
      out.push(`<text class="wk-ch-tick" x="${m.l - 6}" y="${r2(y + 4)}" text-anchor="end">${esc(fy(t))}</text>`);
    }
    // x ticks
    const xa = axis(xmin, xmax, xo.ticks || (narrow ? 3 : 6), true);
    const xt = xa.ticks.filter((t) => t >= xmin - 1e-9 && t <= xmax + 1e-9);
    for (const t of xt) {
      const x = r2(X(t));
      out.push(`<line class="wk-ch-tickmark" x1="${x}" x2="${x}" y1="${m.t + ph}" y2="${m.t + ph + 4}"/>`);
      out.push(`<text class="wk-ch-tick" x="${x}" y="${m.t + ph + 17}" text-anchor="${x < m.l + 12 ? 'start' : x > m.l + pw - 12 ? 'end' : 'middle'}">${esc(fx(t))}</text>`);
    }
    out.push(`<line class="wk-ch-axis" x1="${m.l}" x2="${m.l + pw}" y1="${m.t + ph}" y2="${m.t + ph}"/><line class="wk-ch-axis" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${m.t + ph}"/>`);
    if (xo.label) out.push(`<text class="wk-ch-axis-label" x="${r2(m.l + pw / 2)}" y="${H - 6}" text-anchor="middle">${esc(xo.label)}</text>`);
    // horizontal reference lines
    for (const h of o.hlines || []) {
      const y = r2(Y(h.y));
      out.push(`<line x1="${m.l}" x2="${m.l + pw}" y1="${y}" y2="${y}" style="stroke:${toneVar(h.tone || 'muted')};stroke-width:1.4;stroke-dasharray:6 4"/>`);
      if (h.label) out.push(`<text class="wk-ch-note" x="${m.l + pw - 4}" y="${r2(y - 5)}" text-anchor="end" style="fill:${toneVar(h.tone || 'muted')}">${esc(h.label)}</text>`);
    }
    // event marks (vertical); labels go into up to three lanes so that neighbours do not overprint each other
    const lanes = [-1e9, -1e9, -1e9];
    (o.marks || []).filter((mk) => mk.x >= xmin && mk.x <= xmax).sort((a, b) => a.x - b.x).forEach((mk) => {
      const x = r2(X(mk.x));
      out.push(`<line x1="${x}" x2="${x}" y1="${m.t}" y2="${m.t + ph}" style="stroke:${toneVar(mk.tone || 'ink')};stroke-width:1.4;stroke-dasharray:3 3"/>`);
      if (!mk.label) return;
      const w = String(mk.label).length * 6.1;
      const right = x + 5 + w > m.l + pw;
      const a = right ? x - 5 - w : x + 5;
      let lane = lanes.findIndex((end) => end + 6 < a);
      if (lane < 0) lane = lanes.indexOf(Math.min(...lanes));
      lanes[lane] = a + w;
      out.push(`<text class="wk-ch-note wk-ch-halo" x="${right ? x - 5 : x + 5}" y="${m.t + 12 + lane * 14}" text-anchor="${right ? 'end' : 'start'}" style="fill:${toneVar(mk.tone || 'ink')}">${esc(mk.label)}</text>`);
    });
    // series
    series.forEach((s, i) => {
      const marker = s.marker || MARKERS[i % 4];
      const stroke = toneVar(s.tone);
      const segs = [];
      let cur = [];
      for (const p of s.points) {
        if (!p || p[1] == null || !Number.isFinite(p[1])) { if (cur.length) segs.push(cur); cur = []; continue; }
        cur.push([X(p[0]), Y(p[1])]);
      }
      if (cur.length) segs.push(cur);
      for (const seg of segs) {
        const d = seg.map((p, k) => `${k ? 'L' : 'M'}${r2(p[0])} ${r2(p[1])}`).join('');
        if (s.area && seg.length > 1) out.push(`<path d="${d}L${r2(seg[seg.length - 1][0])} ${m.t + ph}L${r2(seg[0][0])} ${m.t + ph}Z" style="fill:${stroke};fill-opacity:0.1;stroke:none"/>`);
        out.push(`<path d="${d}" style="fill:none;stroke:${stroke};stroke-width:${s.width || 2.2};stroke-linejoin:round;stroke-linecap:round${s.dash ? `;stroke-dasharray:${s.dash}` : ''}"/>`);
      }
      if (marker !== 'none') {
        const pts = segs.flat();
        const every = Math.max(1, Math.ceil(pts.length / (narrow ? 6 : 10)));
        const mk = [];
        pts.forEach((p, k) => { if (k % every === 0 || k === pts.length - 1) mk.push(markerPath(marker, p[0], p[1], 3.3)); });
        out.push(`<g style="fill:var(--d-fill);stroke:${stroke};stroke-width:1.8">${mk.join('')}</g>`);
      }
    });
    if (!allX.length && o.empty) out.push(`<text class="wk-ch-empty" x="${r2(m.l + pw / 2)}" y="${r2(m.t + ph / 2)}" text-anchor="middle">${esc(o.empty)}</text>`);
    out.push('</svg>');
    return out.join('');
  }
  function barChart(o) {
    const W = Math.max(240, Math.round(o.width || 640));
    const bars = o.bars || [];
    const yo = o.y || {};
    const fy = yo.fmt || defFmt;
    const narrow = W < 420;
    const vmax = yo.max != null ? yo.max : Math.max(0, ...bars.map((b) => b.value || 0));
    const ya = axis(0, vmax > 0 ? vmax : 1, yo.ticks || (narrow ? 3 : 4), yo.max != null);
    const yTickW = Math.max(...ya.ticks.map((t) => fy(t).length)) * CH;
    const hasSub = bars.some((b) => b.sub);
    const m = { l: Math.round(yTickW + 12), r: 10, t: yo.label ? 26 : 12, b: hasSub ? 40 : 26 };
    const H = Math.round(o.height || (narrow ? 190 : 210));
    const pw = Math.max(40, W - m.l - m.r);
    const ph = Math.max(40, H - m.t - m.b);
    const Y = (v) => m.t + ph - (Math.min(v, ya.hi) / ya.hi) * ph;
    const band = pw / Math.max(1, bars.length);
    const bw = Math.min(64, band * 0.62);
    const tid = uid('wkb');
    const out = [];
    out.push(`<svg class="wk-chart" width="100%" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-labelledby="${tid}-t ${tid}-d" focusable="false">`);
    out.push(`<title id="${tid}-t">${esc(o.title || 'Chart')}</title><desc id="${tid}-d">${esc(o.desc || bars.map((b) => `${b.label}: ${b.text || fy(b.value)}`).join('; '))}</desc>`);
    out.push(patternDefs(tid));
    if (yo.label) out.push(`<text class="wk-ch-axis-label" x="2" y="${m.t - 10}">${esc(yo.label)}</text>`);
    for (const t of ya.ticks) {
      const y = r2(Y(t));
      out.push(`<line class="wk-ch-grid" x1="${m.l}" x2="${m.l + pw}" y1="${y}" y2="${y}"/>`);
      out.push(`<text class="wk-ch-tick" x="${m.l - 6}" y="${r2(y + 4)}" text-anchor="end">${esc(fy(t))}</text>`);
    }
    const labelEvery = Math.max(1, Math.ceil((bars.length * 30) / pw));
    bars.forEach((b, i) => {
      const cx = m.l + band * (i + 0.5);
      const v = Math.max(0, b.value || 0);
      const y = Y(v);
      const h = Math.max(v > 0 ? 1.5 : 0, m.t + ph - y);
      const fill = b.pattern === 'hatch' ? `url(#${tid}-hatch)` : b.pattern === 'dots' ? `url(#${tid}-dots)` : toneVar(b.tone);
      out.push(`<rect x="${r2(cx - bw / 2)}" y="${r2(m.t + ph - h)}" width="${r2(bw)}" height="${r2(h)}" rx="3" style="fill:${fill};stroke:${toneVar(b.pattern === 'hatch' ? 'hot' : b.pattern === 'dots' ? 'warn' : b.tone)};stroke-width:1.2${b.pattern ? '' : ';fill-opacity:0.85'}"/>`);
      const txt = b.text != null ? b.text : fy(v);
      if (txt && bw >= 14) out.push(`<text class="wk-ch-value" x="${r2(cx)}" y="${r2(m.t + ph - h - 5)}" text-anchor="middle">${esc(txt)}</text>`);
      if (i % labelEvery === 0) {
        out.push(`<text class="wk-ch-cat" x="${r2(cx)}" y="${m.t + ph + 16}" text-anchor="middle">${esc(b.label)}</text>`);
        if (b.sub) out.push(`<text class="wk-ch-tick" x="${r2(cx)}" y="${m.t + ph + 31}" text-anchor="middle">${esc(b.sub)}</text>`);
      }
    });
    out.push(`<line class="wk-ch-axis" x1="${m.l}" x2="${m.l + pw}" y1="${m.t + ph}" y2="${m.t + ph}"/>`);
    out.push('</svg>');
    return out.join('');
  }

  SD.wkit = {
    version: 1,
    get fmt() { return core() ? core().fmt : {}; },
    uid, config, withPreset, devNote, isDev, framed, honest, presets, stats, numField, reduced, observeWidth,
    predict, transport, log, lineChart, barChart, niceAxis: axis,
  };
})(typeof window !== 'undefined' ? window : globalThis);
