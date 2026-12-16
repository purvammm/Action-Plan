/* Today and Day views: the primary daily experience. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = (AOB.views = AOB.views || {});
  const st = () => S.state;

  const slotIcon = { wake: 'sunrise', morning: 'sun', day: 'briefcase', evening: 'sunset', bed: 'moon' };

  /* ----- Mutations ----- */
  function setCheck(n, id, on) {
    S.update((s) => {
      const rec = s.days[n] || (s.days[n] = { checks: {} });
      rec.checks = rec.checks || {};
      if (on) rec.checks[id] = new Date().toISOString(); else delete rec.checks[id];
      if (on && rec.rest) rec.rest = false;
    });
  }
  V.setCheck = setCheck;
  function rec(n) { return P.dayRec(n); } // read-only view; records are created on first write
  function saveRec(n, fn) { S.update((s) => { const r = s.days[n] || (s.days[n] = { checks: {} }); fn(r); }); }

  /* Update stats in place after a checkbox change (keeps open panels and scroll). */
  function refresh(n) {
    const c = P.completion(n);
    const ringWrap = U.$('[data-ring="' + n + '"]');
    if (ringWrap) { const r = UI.ring(c.pct, 'Today\u2019s practice'); U.replace(ringWrap, r); }
    const pctEl = U.$('[data-pct="' + n + '"]');
    if (pctEl) pctEl.textContent = c.done + ' of ' + c.total + ' practices · ' + P.statusLabel[P.status(n)];
    for (const slot of D.slots) {
      const el = U.$('[data-slot-meta="' + n + '-' + slot.id + '"]');
      if (!el) continue;
      const items = P.items(n).filter((i) => i.slot === slot.id && i.counted);
      const done = items.filter((i) => (st().days[n] || { checks: {} }).checks[i.id]).length;
      el.textContent = done + '/' + items.length + ' · ' + items.filter((i) => !i.realWorld).reduce((a, i) => a + (i.minutes || 0), 0) + ' min';
    }
    U.$$('[data-item="' + n + '"]').forEach((el) => {
      const on = !!(st().days[n] || { checks: {} }).checks[el.dataset.id];
      el.classList.toggle('done', on);
      const cb = U.$('input[type="checkbox"]', el); if (cb && cb.checked !== on) cb.checked = on;
    });
    const nu = U.$('[data-nextup="' + n + '"]');
    if (nu) nu.replaceWith(nextUpCard(n));
    AOB.app.updateHeader();
  }
  V.refreshDay = refresh;

  /* ----- Which slot are we in right now? ----- */
  function currentSlot() {
    const t = st().profile.times, m = U.nowMinutes(), M = U.minutesOfDay;
    if (m < M(t.morning)) return 'wake';
    if (m < M(t.midday) - 90) return 'morning';
    if (m < M(t.evening) - 30) return 'day';
    if (m < M(t.bed) - 20) return 'evening';
    return 'bed';
  }
  function nextUpCard(n) {
    const items = P.items(n).filter((i) => i.counted);
    const r = st().days[n] || { checks: {} };
    const order = D.slots.map((s) => s.id);
    const cur = order.indexOf(currentSlot());
    const pending = items.filter((i) => !r.checks[i.id]);
    let next = pending.find((i) => order.indexOf(i.slot) === cur) || pending.find((i) => order.indexOf(i.slot) > cur) || pending[0];
    const wrap = h('section', { class: 'card tint', 'data-nextup': String(n), 'aria-label': 'Next up' });
    if (!next) {
      wrap.append(h('div', { class: 'next-up' }, h('div', { class: 'icon-wrap' }, UI.icon('check')), h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'All done'), h('h3', { style: { margin: 0 } }, 'Today\u2019s practice is complete.'), h('p', { class: 'muted', style: { margin: '4px 0 0' } }, P.t(P.day(n).takeaway)))));
      return wrap;
    }
    const slot = D.slots.find((s) => s.id === next.slot);
    wrap.append(h('div', { class: 'next-up' },
      h('div', { class: 'icon-wrap' }, UI.icon(slotIcon[next.slot])),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Next up · ' + slot.short), h('h3', { style: { margin: 0 } }, next.title), h('div', { class: 'muted small' }, next.realWorld ? 'Real-world action (time not counted)' : 'About ' + next.minutes + ' min')),
      h('button', { class: 'btn primary small', onclick: () => openItem(n, next.id) }, 'Open')
    ));
    return wrap;
  }
  function openItem(n, id) {
    const el = U.$('[data-item="' + n + '"][data-id="' + id + '"]');
    if (!el) return;
    const det = U.$('details', el); if (det) det.open = true;
    el.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth', block: 'start' });
    const cb = U.$('input[type="checkbox"]', el); if (cb) setTimeout(() => cb.focus({ preventScroll: true }), 300);
  }

  /* ----- Inline widgets ----- */
  function checkinWidget(n, which) {
    const r = rec(n);
    const key = which === 'am' ? 'am' : 'pm';
    const val = r[key] || {};
    const set = (field, v) => {
      saveRec(n, (x) => { x[key] = Object.assign({}, x[key] || {}, { [field]: v }); });
      if (which === 'am' && (field === 'mood' || field === 'energy') && v !== null) {
        const rr = st().days[n];
        if (!rr.checks['w-arrive'] && rr.am && typeof rr.am.mood === 'number') { setCheck(n, 'w-arrive', true); refresh(n); UI.toast('Check-in saved and ticked.'); }
      }
    };
    if (which === 'am') {
      return h('div', { class: 'stack-sm' },
        h('div', { class: 'field-label' }, 'Mood right now'), UI.scale(1, 10, val.mood ?? null, (v) => set('mood', v), 'Morning mood', ['Very low', 'Very good']),
        h('div', { class: 'field-label' }, 'Energy'), UI.scale(1, 10, val.energy ?? null, (v) => set('energy', v), 'Morning energy', ['Exhausted', 'Energetic']),
        UI.field('One or two words for how you feel', UI.input(val.feel || '', (v) => set('feel', v), { placeholder: 'e.g. anxious and tired', maxlength: 80 }))
      );
    }
    return h('div', { class: 'stack-sm' },
      h('div', { class: 'field-label' }, 'Mood this evening'), UI.scale(1, 10, val.mood ?? null, (v) => set('mood', v), 'Evening mood', ['Very low', 'Very good']),
      h('div', { class: 'field-label' }, 'Confidence today'), UI.scale(1, 10, val.confidence ?? null, (v) => set('confidence', v), 'Confidence', ['Very low', 'Very high']),
      h('div', { class: 'field-label' }, 'How much did I check for results or signs today?'),
      UI.chips([{ value: 0, label: 'Not at all' }, { value: 1, label: 'A few times' }, { value: 2, label: 'A lot' }], val.checking, (v) => set('checking', v), 'Checking today'),
      h('label', { class: 'row', style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: !!val.sleepy, onchange: (e) => set('sleepy', e.target.checked) }), h('span', null, 'I got sleepy during meditation today'))
    );
  }
  function reviewWidget(n) {
    const r = rec(n), rv = r.review || {};
    const d = P.day(n);
    const set = (field, v) => {
      saveRec(n, (x) => { x.review = Object.assign({}, x.review || {}, { [field]: v }); });
      const rr = st().days[n].review || {};
      if ((rr.did || rr.noticed || rr.next) && !st().days[n].checks['e-review']) { setCheck(n, 'e-review', true); refresh(n); UI.toast('Evening review saved and ticked.'); }
    };
    return h('div', { class: 'stack-sm' },
      d.review && d.review.length ? h('ul', { class: 'muted small' }, d.review.map((q) => h('li', null, P.t(q)))) : null,
      UI.field('Did — what I did today (practice and action)', UI.textarea(rv.did, (v) => set('did', v), { rows: 2, placeholder: 'I did …' })),
      UI.field('Noticed — what went well or what I felt', UI.textarea(rv.noticed, (v) => set('noticed', v), { rows: 2, placeholder: 'I noticed …' })),
      UI.field('Next — one lesson, adjustment or kind word', UI.textarea(rv.next, (v) => set('next', v), { rows: 2, placeholder: 'Next time …' }))
    );
  }
  function planWidget(n) {
    const r = rec(n);
    return UI.field('My if-then plan for today', UI.textarea(r.plan || '', (v) => { saveRec(n, (x) => { x.plan = v; }); U.$$('[data-plan-mirror="' + n + '"]').forEach((el) => { if (el !== document.activeElement) el.value = v; }); }, { rows: 2, placeholder: 'If [obstacle], then I will [response].', 'data-plan-mirror': String(n) }), 'Name the most likely inner obstacle, then your response.');
  }
  function simpleField(n, key, label, placeholder, rows) {
    const r = rec(n);
    return UI.field(label, UI.textarea(r[key] || '', (v) => saveRec(n, (x) => { x[key] = v; }), { rows: rows || 2, placeholder }));
  }

  function contextTools(n, it) {
    const d = P.day(n);
    const mode = P.modeOf(n);
    const tools = [];
    const btn = (label, fn, icon) => h('button', { type: 'button', class: 'btn small', onclick: fn }, icon ? UI.icon(icon) : null, label);
    switch (it.practice) {
      case 'checkin': return checkinWidget(n, 'am');
      case 'gratitude-intention':
        tools.push(simpleField(n, 'gratAM', 'One gratitude and today\u2019s intention (optional)', 'I appreciate … Today I intend to be someone who …', 2)); break;
      case 'identity-line':
        tools.push(h('div', { class: 'card soft flat' }, h('div', { class: 'eyebrow' }, 'Your statement'), h('p', { class: 'serif', style: { fontSize: '1.08rem', margin: 0 } }, P.t('{{affirmation}}')), h('div', { class: 'eyebrow', style: { marginTop: '8px' } }, 'Your scene'), h('p', { style: { margin: 0 } }, P.t('{{scene}}')), P.hasPersonal() ? null : h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'Personalise these in My Desires.')));
        tools.push(btn('30-second timer', () => V.openPlayer({ title: 'Identity line + scene', minutes: 0.5, day: n })));
        tools.push(UI.linkBtn('Edit in My Desires', '#/desires', 'small')); break;
      case 'choose-action':
        tools.push(btn('Go to today\u2019s action', () => { const el = U.$('#action-' + n); if (el) el.scrollIntoView({ block: 'center' }); const i = U.$('#action-' + n + ' input'); if (i) i.focus({ preventScroll: true }); }, 'target')); break;
      case 'meditation': {
        const m = P.meditationFor(d, mode);
        tools.push(h('p', { class: 'small', style: { margin: 0 } }, h('b', null, m.title + '. '), P.t(d.meditation && d.meditation.focus || m.bestFor)));
        tools.push(btn('Start meditation', () => V.openPlayer({ scriptId: m.id, minutes: it.minutes || m.minutes, day: n, itemId: 'm-meditate' }), 'play'));
        tools.push(UI.linkBtn('Read the full script', '#/meditation/' + m.id, 'small'));
        break;
      }
      case 'if-then': tools.push(planWidget(n)); break;
      case 'identity-journal': tools.push(btn('Open Scripting journal', () => V.openComposer({ section: 'scripting', prompt: 'Three lines about today as {{identity}}.', day: n }), 'journal')); break;
      case 'micro': tools.push(btn('1-minute timer', () => V.openPlayer({ title: P.itemTitle({ dynamic: 'micro' }, d), minutes: 1, day: n })));
        if (d.micro === 'checking-delay') tools.push(btn('Log an urge', () => V.openComposer({ section: 'emotional', prompt: 'The urge to check: what I wanted to check and what I hoped to feel.', day: n })));
        if (d.micro === 'evidence') tools.push(btn('Note evidence', () => V.openComposer({ section: 'success', prompt: 'Evidence that I am becoming {{identity}}:', day: n })));
        break;
      case 'midday': tools.push(simpleField(n, 'midday', 'Midday note (optional)', 'Body, mood, has my action happened?', 1)); break;
      case 'opportunity': tools.push(btn('Note an opening', () => V.openComposer({ section: 'success', prompt: 'One opening I noticed today, and one piece of evidence that I am changing:', day: n }))); break;
      case 'do-action': tools.push(btn('2-minute start timer', () => V.openPlayer({ title: 'Two-minute start', minutes: 2, day: n }), 'timer')); tools.push(UI.linkBtn('Log an outcome', '#/progress/outcomes', 'small')); break;
      case 'evening-review':
        tools.push(btn('Write the three lines', () => { const el = U.$('#review-' + n); if (el) { el.scrollIntoView({ block: 'start' }); const ta = U.$('textarea', el); if (ta) ta.focus({ preventScroll: true }); } }, 'edit'));
        tools.push(h('span', { class: 'small muted' }, 'The review and evening check-in are in the End-of-day review card below.'));
        break;
      case 'emotional-processing': tools.push(btn('Emotional reset meditation', () => V.openPlayer({ scriptId: 'emotional-reset', minutes: it.minutes || 3, day: n }), 'play')); tools.push(btn('Write about it', () => V.openComposer({ section: 'emotional', prompt: 'What am I feeling, where in my body, and what does it need?', day: n }))); break;
      case 'revision': tools.push(btn('Write the revision and lesson', () => V.openComposer({ section: 'setbacks', prompt: 'What happened, how I revise it, and what I will do differently next time:', day: n }), 'journal')); break;
      case 'gratitude-evening': tools.push(simpleField(n, 'gratPM', 'One specific good thing, and why it happened', 'It happened because …', 2)); break;
      case 'tomorrow': tools.push(simpleField(n, 'tomorrow', 'Tomorrow\u2019s first step and up to three must-dos', '1. First meaningful action …', 3)); break;
      case 'release': tools.push(btn('2-minute timer', () => V.openPlayer({ title: 'Release the day', minutes: 2, day: n }), 'timer')); break;
      case 'bedtime':
        if (d.bedtime === 'sats-scene') tools.push(btn('Bedtime SATS guide', () => V.openPlayer({ scriptId: 'sats-bedtime', minutes: it.minutes || 5, day: n, itemId: null }), 'moon'));
        if (d.bedtime === 'body-scan') tools.push(btn('Body scan guide', () => V.openPlayer({ scriptId: 'body-scan-10', minutes: it.minutes || 5, day: n }), 'moon'));
        tools.push(UI.linkBtn('How to build a scene', '#/practices/scene', 'small')); break;
      default: break;
    }
    return tools.length ? h('div', { class: 'item-tools' }, tools) : null;
  }

  function instructionsFor(n, it) {
    const d = P.day(n);
    const mode = P.modeOf(n);
    if (it.dynamic === 'feature') {
      const f = d.feature;
      return h('div', null,
        UI.instructions(Object.assign({}, f, { mini: mode === 'min' ? f.mini : f.mini })),
        f.link ? h('div', { class: 'item-tools' }, UI.linkBtn(f.link.label, f.link.to, 'small primary', 'arrow')) : null,
        d.visual ? visualBlock(d.visual) : null
      );
    }
    if (it.dynamic === 'meditation') {
      const m = P.meditationFor(d, mode);
      const pr = D.practices.meditation;
      return h('div', null, UI.instructions(Object.assign({}, pr, { what: pr.what + ' Today: ' + m.title + '.', duration: it.minutes + ' minutes in your current mode (adjustable in the player).' })), h('div', { class: 'instr', style: { marginTop: '10px' } },
        h('div', { class: 'blk' }, h('h5', null, 'Posture'), h('p', null, m.posture)),
        h('div', { class: 'blk' }, h('h5', null, 'When the mind wanders'), h('p', null, m.wandering)),
        h('div', { class: 'blk' }, h('h5', null, 'If you get sleepy'), h('p', null, m.sleepy))));
    }
    if (it.dynamic === 'micro') return UI.instructions(D.micro[d.micro] || D.micro['reset-sigh']);
    if (it.dynamic === 'bedtime') {
      const b = D.bedtime[d.bedtime] || D.bedtime['rest-only'];
      return h('div', null, d.bedtimeNote ? h('p', { class: 'pill gold', style: { whiteSpace: 'normal', marginBottom: '8px' } }, P.t(d.bedtimeNote)) : null, UI.instructions(b), h('p', { class: 'small muted', style: { marginTop: '8px' } }, 'Sleep comes first. If this keeps you awake, switch to Rest only. You can tick this tomorrow morning.'));
    }
    return UI.instructions(D.practices[it.practice]);
  }
  function visualBlock(v) {
    return h('div', { class: 'card soft flat', style: { marginTop: '12px' } },
      h('div', { class: 'eyebrow' }, 'Visualisation exercise'), h('h4', null, v.title),
      v.steps ? h('ol', null, v.steps.map((s) => h('li', null, P.t(s)))) : null,
      v.alt ? h('p', { class: 'small', style: { margin: 0 } }, h('b', null, 'If you think in words, feelings or ideas: '), P.t(v.alt)) : null,
      v.guide ? h('div', { class: 'item-tools' }, UI.linkBtn('Open the full scene guide', '#/practices/scene', 'small')) : null
    );
  }

  function itemEl(n, it) {
    const r = st().days[n] || { checks: {} };
    const checked = !!(r.checks && r.checks[it.id]);
    const cid = 'cb-' + n + '-' + it.id;
    const cb = h('input', { type: 'checkbox', id: cid, checked });
    cb.addEventListener('change', () => { setCheck(n, it.id, cb.checked); refresh(n); if (cb.checked && P.completion(n).done === P.completion(n).total) UI.toast('Today\u2019s practice is complete. Well done.'); });
    const sub = [];
    sub.push(it.realWorld ? UI.pill('Real-world · time not counted', 'gold') : h('span', null, UI.icon('clock'), ' ', it.minutes + ' min'));
    if (it.optional) sub.push(UI.pill('Optional', ''));
    const det = UI.disc('How to do it', h('div', null, instructionsFor(n, it), contextTools(n, it)), { id: 'it-' + n + '-' + it.id, cls: 'plain-disc' });
    det.className = 'plain';
    return h('div', { class: 'item' + (checked ? ' done' : '') + (it.optional ? ' optional' : ''), 'data-item': String(n), 'data-id': it.id },
      h('div', { class: 'item-row' },
        h('label', { class: 'check', for: cid }, cb, h('span', { class: 'box', svg: UI.svgIcon('check') }), h('span', { class: 'sr-only' }, 'Mark ' + it.title + ' done')),
        h('div', { class: 'item-main' }, h('label', { class: 'item-title', for: cid }, it.title), h('div', { class: 'item-sub' }, sub), det)
      ));
  }

  function slotSection(n, slot) {
    const items = P.items(n).filter((i) => i.slot === slot.id);
    if (!items.length) return null;
    const counted = items.filter((i) => i.counted);
    const r = st().days[n] || { checks: {} };
    const done = counted.filter((i) => r.checks[i.id]).length;
    const mins = counted.filter((i) => !i.realWorld).reduce((a, i) => a + (i.minutes || 0), 0);
    const time = st().profile.times[slot.time];
    return h('section', { class: 'slot', 'aria-labelledby': 'slot-' + n + '-' + slot.id },
      h('div', { class: 'slot-head' }, UI.icon(slotIcon[slot.id]), h('h3', { id: 'slot-' + n + '-' + slot.id }, slot.name), h('span', { class: 'slot-meta', 'data-slot-meta': n + '-' + slot.id }, done + '/' + counted.length + ' · ' + mins + ' min')),
      h('p', { class: 'small muted', style: { margin: '-4px 2px 8px' } }, slot.hint + (time ? ' Usual time: ' + time + '.' : '')),
      h('div', { class: 'items' }, items.map((it) => itemEl(n, it)))
    );
  }

  function actionCard(n) {
    const d = P.day(n), r = rec(n);
    const checked = !!(r.checks && r.checks['x-action']);
    const cb = h('input', { type: 'checkbox', id: 'act-cb-' + n, checked });
    cb.addEventListener('change', () => { setCheck(n, 'x-action', cb.checked); refresh(n); if (cb.checked) UI.toast('Action logged. That\u2019s real evidence.'); });
    const text = r.actionText !== undefined ? r.actionText : P.t(d.action);
    return h('section', { class: 'card', id: 'action-' + n, 'aria-labelledby': 'act-h-' + n },
      h('div', { class: 'card-title' }, UI.icon('target'), h('h2', { id: 'act-h-' + n, style: { margin: 0, fontSize: '1.15rem' } }, 'Today\u2019s meaningful action')),
      h('p', { class: 'small muted' }, 'Real-world work toward ' + P.t('{{primary}}') + '. Tracked separately from practice time.'),
      UI.field('My action', UI.textarea(text, (v) => saveRec(n, (x) => { x.actionText = v; }), { rows: 2 })),
      h('p', { class: 'small' }, h('b', null, '2-minute version: '), P.t(d.actionMini || 'Do the first physical step for two minutes.')),
      planWidget(n),
      h('label', { class: 'row', for: 'act-cb-' + n }, h('span', { class: 'check' }, cb, h('span', { class: 'box', svg: UI.svgIcon('check') })), h('span', { style: { fontWeight: 650 } }, 'Done today'))
    );
  }

  function welcomeBack(n) {
    const miss = P.missedRun();
    if (!miss || st().settings.dismissed['wb-' + U.todayKey()]) return null;
    const card = h('section', { class: 'card gold banner', role: 'region', 'aria-label': 'Welcome back' });
    const dismiss = () => { S.update((s) => { s.settings.dismissed['wb-' + U.todayKey()] = 1; }); AOB.app.render(); };
    card.append(UI.icon('leaf'), h('div', { class: 'grow' },
      h('h3', null, miss.count === 1 ? 'Yesterday slipped by. That\u2019s okay.' : 'Welcome back. ' + U.plural(miss.count, 'day') + ' passed without practice.'),
      h('p', { class: 'small' }, miss.count === 1 ? 'Never miss twice: today\u2019s Minimum routine keeps the chain alive.' : 'Nothing is lost. Choose how to continue. Research on habits found that a missed day doesn\u2019t undo your progress; returning is what matters.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn small primary', onclick: dismiss }, 'Continue on schedule (Day ' + n + ')'),
        h('button', { class: 'btn small', onclick: () => { const delta = P.shiftFrom(miss.from); S.update((s) => { s.settings.dismissed['wb-' + U.todayKey()] = 1; }); UI.toast('Remaining days shifted by ' + U.plural(delta, 'day') + '. Today is Day ' + miss.from + '.'); AOB.app.render(); } }, 'Resume from Day ' + miss.from + ' (shift dates)'),
        h('button', { class: 'btn small', onclick: () => { S.update((s) => { for (let i = miss.from; i <= miss.to; i++) { const r = s.days[i] || (s.days[i] = { checks: {} }); r.rest = true; } s.settings.dismissed['wb-' + U.todayKey()] = 1; }); UI.toast('Marked as rest days.'); AOB.app.render(); } }, 'Mark them as rest days'),
        h('button', { class: 'btn small ghost', onclick: () => { saveRec(n, (x) => { x.mode = 'min'; }); dismiss(); } }, 'Use Minimum today')
      )));
    return card;
  }
  function lastNight(n) {
    if (n <= 1) return null;
    const y = n - 1;
    if (st().settings.dismissed['ln-' + y]) return null;
    const r = st().days[y];
    if (!r || r.rest) return null;
    const bedItems = P.items(y).filter((i) => i.slot === 'bed' && i.counted);
    if (!bedItems.length || bedItems.every((i) => r.checks && r.checks[i.id])) return null;
    if (!r.checks || !Object.keys(r.checks).length) return null;
    return h('section', { class: 'card soft banner' }, UI.icon('moon'), h('div', { class: 'grow' }, h('p', { style: { margin: 0, fontWeight: 600 } }, 'Did you do last night\u2019s bedtime practice?'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn small', onclick: () => { bedItems.forEach((i) => setCheck(y, i.id, true)); S.update((s) => { s.settings.dismissed['ln-' + y] = 1; }); UI.toast('Day ' + y + ' bedtime ticked.'); AOB.app.render(); } }, 'Yes, I did'),
        h('button', { class: 'btn small ghost', onclick: () => { S.update((s) => { s.settings.dismissed['ln-' + y] = 1; }); AOB.app.render(); } }, 'No, that\u2019s fine'))));
  }
  function backupReminder() {
    const last = st().settings.lastBackup;
    const daysUsed = Object.keys(st().days).length + st().journal.length;
    if (daysUsed < 3) return null;
    const age = last ? (Date.now() - new Date(last).getTime()) / 86400000 : 999;
    if (age < 7 || st().settings.dismissed['bk-' + U.todayKey()]) return null;
    return h('section', { class: 'card soft banner' }, UI.icon('download'), h('div', { class: 'grow' },
      h('p', { style: { margin: 0, fontWeight: 600 } }, last ? 'It\u2019s been a week since your last backup.' : 'Back up your progress.'),
      h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, 'Your data lives only in this browser. A backup file protects it if browser data is cleared.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn small primary', onclick: () => { AOB.app.exportBackup(); AOB.app.render(); } }, UI.icon('download'), 'Download backup'), h('button', { class: 'btn small ghost', onclick: () => { S.update((s) => { s.settings.dismissed['bk-' + U.todayKey()] = 1; }); AOB.app.render(); } }, 'Later'))));
  }
  function storageBanner() {
    if (!S.error) return null;
    return h('section', { class: 'card danger banner', role: 'alert' }, UI.icon('alert'), h('div', { class: 'grow' }, h('p', { style: { margin: 0, fontWeight: 600 } }, 'Saving problem'), h('p', { class: 'small', style: { margin: '2px 0 0' } }, S.error), h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => AOB.app.exportBackup() }, 'Export backup now'), UI.linkBtn('Read about storage', '#/settings/privacy', 'small ghost'))));
  }

  /* ----- The day page ----- */
  function renderDay(n, isToday) {
    const d = P.day(n);
    const phase = P.phaseOf(n);
    const mode = P.modeOf(n);
    const date = P.dateOf(n);
    const c = P.completion(n);
    const status = P.status(n);
    const out = h('div', { class: 'stack' });

    if (isToday) { [storageBanner(), welcomeBack(n), lastNight(n), backupReminder()].forEach((x) => x && out.append(x)); }
    else {
      out.append(h('nav', { class: 'row between no-print', 'aria-label': 'Day navigation' },
        n > 1 ? UI.linkBtn('Day ' + (n - 1), '#/day/' + (n - 1), 'small ghost', 'back') : h('span'),
        UI.linkBtn('Today', '#/today', 'small'),
        n < D.meta.programDays ? UI.linkBtn('Day ' + (n + 1), '#/day/' + (n + 1), 'small ghost', 'arrow') : h('span')));
    }

    // Hero
    const modeSeg = UI.seg(['min', 'std', 'deep'].map((m) => ({ value: m, label: D.modes[m].name, sub: P.totalMinutes(n, m) + ' min' })), mode, (m) => { saveRec(n, (x) => { x.mode = m; }); AOB.app.render(); }, 'Routine mode');
    out.append(h('section', { class: 'card hero', 'aria-labelledby': 'day-title' },
      h('div', { class: 'hero-top' },
        h('div', { class: 'grow' },
          h('div', { class: 'eyebrow' }, (isToday ? U.greeting() + ', ' + P.t('{{name}}') + ' · ' : '') + 'Day ' + n + ' of ' + D.meta.programDays),
          h('h1', { id: 'day-title' }, d.theme),
          h('div', { class: 'row small muted' }, h('span', null, U.fmtLong(date)), UI.pill('Phase ' + phase.id + ' · ' + phase.short, 'accent'), P.isReviewDay(n) ? UI.pill('Review day', 'gold') : null)),
        h('div', { 'data-ring': String(n) }, UI.ring(c.pct, 'Practice completion'))),
      h('p', { class: 'objective' }, h('b', null, 'Today\u2019s objective: '), P.t(d.objective)),
      h('p', { class: 'small muted', 'data-pct': String(n), style: { margin: '0 0 10px' } }, c.done + ' of ' + c.total + ' practices · ' + P.statusLabel[status]),
      modeSeg,
      h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, D.modes[mode].blurb)
    ));

    if (isToday) out.append(nextUpCard(n));
    if (P.isReviewDay(n)) out.append(h('section', { class: 'card gold banner' }, UI.icon('star'), h('div', { class: 'grow' }, h('p', { style: { margin: 0, fontWeight: 650 } }, n === 30 ? 'Today is your 30-day review.' : n === 60 ? 'Today is your Day 60 assessment.' : 'Today is a review day.'), h('p', { class: 'small', style: { margin: '2px 0 0' } }, 'The review shows your real data and gives transparent, rule-based suggestions.'), h('div', { class: 'btn-row' }, UI.linkBtn('Open the review', '#/progress/review/' + n, 'small primary', 'arrow')))));
    if (!P.hasPersonal() && n >= 4) out.append(h('section', { class: 'card soft banner' }, UI.icon('desires'), h('div', { class: 'grow' }, h('p', { style: { margin: 0, fontWeight: 600 } }, 'Your practices aren\u2019t personalised yet.'), h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, 'Add a primary desire so affirmations, scenes and actions refer to your goal.'), h('div', { class: 'btn-row' }, UI.linkBtn('Open My Desires', '#/desires', 'small primary')))));
    const prevTomorrow = n > 1 && st().days[n - 1] && st().days[n - 1].tomorrow;
    if (prevTomorrow) out.append(h('section', { class: 'card sage flat' }, h('div', { class: 'eyebrow' }, 'You wrote last night'), h('p', { style: { margin: 0, whiteSpace: 'pre-wrap' } }, prevTomorrow)));

    // Lesson
    out.append(UI.disc(h('span', null, 'Today\u2019s lesson'), h('div', null, h('p', { class: 'serif', style: { fontSize: '1.05rem' } }, P.t(d.lesson)), h('h4', null, 'In practice'), h('p', null, P.t(d.explanation))), { id: 'lesson-' + n, open: isToday && !c.any, icon: 'sparkle' }));

    // Feature
    const f = d.feature;
    out.append(h('section', { class: 'card', 'aria-labelledby': 'feat-' + n },
      h('div', { class: 'eyebrow' }, 'Featured exercise · in your morning practice'),
      h('h2', { id: 'feat-' + n }, f.title),
      h('p', null, P.t(f.what)),
      mode === 'min' ? h('p', { class: 'pill gold', style: { whiteSpace: 'normal' } }, 'Minimum version: ' + P.t(f.mini)) : null,
      UI.disc('Full instructions, example and help', h('div', null, UI.instructions(f), f.link ? h('div', { class: 'item-tools' }, UI.linkBtn(f.link.label, f.link.to, 'small primary', 'arrow')) : null), { id: 'feat-d-' + n }),
      d.visual ? visualBlock(d.visual) : null
    ));

    // Routine
    const routine = h('section', { 'aria-labelledby': 'routine-' + n },
      h('div', { class: 'row between' }, h('h2', { id: 'routine-' + n, style: { margin: '6px 0 0' } }, 'Your routine'), h('span', { class: 'small muted' }, 'About ' + P.totalMinutes(n, mode) + ' min of practice')),
      D.slots.map((s) => slotSection(n, s)));
    out.append(routine);

    out.append(actionCard(n));

    // Affirmations
    out.append(h('section', { class: 'card' },
      h('div', { class: 'card-title' }, UI.icon('heart'), h('h2', { style: { margin: 0, fontSize: '1.15rem' } }, 'Suggested affirmations')),
      h('ul', { class: 'serif', style: { fontSize: '1.05rem' } }, d.affirmations.map((a) => h('li', null, P.t(a)))),
      h('p', { class: 'small muted', style: { margin: 0 } }, 'Use the one that feels most believable. If none do, use a bridge: “I am learning to …”. ', h('a', { href: '#/self/affirmations' }, 'Build your own'))
    ));

    // Reflection + journal
    out.append(h('section', { class: 'card' },
      h('div', { class: 'card-title' }, UI.icon('journal'), h('h2', { style: { margin: 0, fontSize: '1.15rem' } }, 'Reflection and journaling')),
      h('ul', null, d.reflection.map((q) => h('li', null, P.t(q)))),
      h('div', { class: 'card soft flat' }, h('div', { class: 'eyebrow' }, 'Guided prompt · ' + (D.journalSections.find((s) => s.id === d.journal.section) || {}).name), h('p', { class: 'serif', style: { fontSize: '1.05rem', margin: 0 } }, P.t(d.journal.prompt))),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onclick: () => V.openComposer({ section: d.journal.section, prompt: d.journal.prompt, day: n }) }, UI.icon('edit'), 'Write a short answer'), h('span', { class: 'small muted' }, 'A sentence or two is enough.'))
    ));

    // Mistake, difficulty, takeaway
    out.append(h('div', { class: 'grid two' },
      h('section', { class: 'card soft flat' }, h('div', { class: 'eyebrow' }, 'Common mistake to avoid'), h('p', { style: { margin: 0 } }, P.t(d.mistake))),
      h('section', { class: 'card sage' }, h('div', { class: 'eyebrow' }, 'If today gets difficult'), h('p', { style: { margin: 0 } }, P.t(d.difficulty)), h('div', { class: 'btn-row' }, UI.linkBtn('I need help right now', '#/help', 'small')))));

    out.append(h('section', { class: 'card', id: 'review-' + n },
      h('div', { class: 'card-title' }, UI.icon('sunset'), h('h2', { style: { margin: 0, fontSize: '1.15rem' } }, 'End-of-day review')),
      reviewWidget(n), h('div', { class: 'divider' }), h('div', { class: 'eyebrow' }, 'Evening check-in'), checkinWidget(n, 'pm')));

    out.append(h('section', { class: 'card gold' }, h('div', { class: 'eyebrow' }, 'Daily takeaway'), h('p', { class: 'serif', style: { fontSize: '1.12rem', margin: 0 } }, P.t(d.takeaway))));

    const r = st().days[n];
    out.append(h('div', { class: 'btn-row no-print' },
      h('button', { class: 'btn small', onclick: async () => {
        const isRest = !!(r && r.rest);
        if (!isRest && !(await UI.confirm('Make this an intentional rest day?', 'Rest days are part of a sustainable practice. They don\u2019t break your consistency chain. You can undo this.', 'Mark as rest day'))) return;
        saveRec(n, (x) => { x.rest = !isRest; }); AOB.app.render(); UI.toast(isRest ? 'Rest day removed.' : 'Marked as an intentional rest day.');
      } }, UI.icon('leaf'), r && r.rest ? 'Remove rest day' : 'Make this a rest day'),
      h('button', { class: 'btn small', onclick: () => AOB.app.print() }, UI.icon('print'), 'Print this day'),
      isToday ? UI.linkBtn('See all 60 days', '#/journey', 'small ghost') : null
    ));
    return out;
  }
  V.renderDay = renderDay;

  /* ----- Maintenance (after Day 60) ----- */
  const MAINT = [
    { id: 'arrive', title: 'Arrive: check-in and 3–5 minutes of meditation', slot: 'Morning' },
    { id: 'assume', title: 'Assume: identity line or 30-second scene', slot: 'Morning' },
    { id: 'act', title: 'Act: one meaningful action with an if-then plan', slot: 'Day' },
    { id: 'release', title: 'Release: three-line review and a restful bedtime', slot: 'Evening' }
  ];
  function maintenance() {
    const key = U.todayKey();
    const log = st().maintenance.log[key] || { checks: {} };
    const out = h('div', { class: 'stack' });
    out.append(h('section', { class: 'card hero' }, h('div', { class: 'eyebrow' }, U.greeting() + ', ' + P.t('{{name}}') + ' · Maintenance'), h('h1', null, 'The art of becoming continues'), h('p', null, 'You completed the 60-day programme. Keep a light daily core, a weekly review and a monthly reset.')));
    if (st().profile.maintenance) out.append(h('section', { class: 'card soft' }, h('div', { class: 'eyebrow' }, 'My long-term routine'), h('p', { style: { whiteSpace: 'pre-wrap', margin: 0 } }, st().profile.maintenance), h('div', { class: 'btn-row' }, UI.linkBtn('Edit', '#/settings', 'small ghost'))));
    out.append(h('section', { class: 'card' }, h('h2', null, 'Today\u2019s core'), h('div', { class: 'items' }, MAINT.map((m) => {
      const cb = h('input', { type: 'checkbox', id: 'mt-' + m.id, checked: !!log.checks[m.id] });
      cb.addEventListener('change', () => { S.update((s) => { const l = s.maintenance.log[key] || (s.maintenance.log[key] = { checks: {} }); if (cb.checked) l.checks[m.id] = new Date().toISOString(); else delete l.checks[m.id]; }); cb.closest('.item').classList.toggle('done', cb.checked); });
      return h('div', { class: 'item' + (log.checks[m.id] ? ' done' : '') }, h('div', { class: 'item-row' }, h('label', { class: 'check', for: 'mt-' + m.id }, cb, h('span', { class: 'box', svg: UI.svgIcon('check') })), h('div', { class: 'item-main' }, h('label', { class: 'item-title', for: 'mt-' + m.id }, m.title), h('div', { class: 'item-sub' }, m.slot))));
    }))));
    const wd = U.now().getDay();
    if (wd === Number(st().profile.reviewWeekday || 0)) out.append(h('section', { class: 'card gold' }, h('h3', null, 'Weekly review day'), h('p', null, 'Fifteen minutes: consistency, mood, actions, outcomes (Reality Review) and one adjustment.'), UI.linkBtn('Log outcomes', '#/progress/outcomes', 'small primary')));
    if (U.now().getDate() <= 7 && wd === Number(st().profile.reviewWeekday || 0)) out.append(h('section', { class: 'card tint' }, h('h3', null, 'Monthly reset'), h('p', null, 'Retake the self-assessment, re-rate your life areas and update My Desires.'), h('div', { class: 'btn-row' }, UI.linkBtn('Self-assessment', '#/library/assessment', 'small'), UI.linkBtn('Life areas', '#/desires/prioritise', 'small'))));
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'Repeat a phase'), h('p', { class: 'small' }, 'Any day of the programme can be revisited. Open My Journey and choose a day, or restart the programme from Settings (your history stays in your backup).'), UI.linkBtn('My Journey', '#/journey', 'small')));
    return out;
  }

  /* ----- Before the start date ----- */
  function notStarted() {
    const start = P.dateOf(1);
    return h('div', { class: 'stack' },
      h('section', { class: 'card hero' }, h('div', { class: 'eyebrow' }, U.greeting() + ', ' + P.t('{{name}}')), h('h1', null, 'Your journey begins on ' + U.fmtLong(start)), h('p', null, 'You can preview Day 1, set up your desires and settings, or start today instead.'),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => { S.update((s) => { s.profile.startDate = U.todayKey(); s.profile.shifts = []; }); AOB.app.render(); UI.toast('Starting today. Welcome to Day 1.'); } }, 'Start today instead'), UI.linkBtn('Preview Day 1', '#/day/1', ''))),
      h('section', { class: 'card soft' }, h('h3', null, 'Before you begin'), h('ul', null, h('li', null, h('a', { href: '#/desires' }, 'Write your primary desire')), h('li', null, h('a', { href: '#/library/assessment' }, 'Take the self-assessment')), h('li', null, h('a', { href: '#/settings' }, 'Set your routine times and download calendar reminders')))));
  }

  V.today = function () {
    if (!st().onboarded) return V.onboarding();
    const t = P.today();
    if (t.day === 0) return notStarted();
    if (t.day > D.meta.programDays) return maintenance();
    return renderDay(t.day, true);
  };
  V.day = function (params) {
    const n = U.clamp(parseInt(params[0], 10) || 1, 1, D.meta.programDays);
    const isToday = P.today().exact && P.today().day === n;
    return renderDay(n, isToday);
  };
})();
