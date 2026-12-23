/* Welcome (first run, #/welcome): name, start date, pace (Light, Standard, Intensive or Custom with
   per-weekday counts), rest days, optional target date with a live projected finish, and the optional
   per-module placement check ("I already know this: test me", fulfilled by round 2's quiz engine through
   App.placement). Also App.v.paceEditor and App.v.projectFor, which Settings reuses. */
(function () {
  'use strict';
  var h = U.h;
  var WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var WEEK_LONG = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

  function paces() { var m = App.course.data().meta || {}; return m.paces || {}; }

  // Projected finish for a draft profile, using the progress already saved.
  function projectFor(profile) {
    var p = App.plan();
    var week = Schedule.weekPlan(profile, paces());
    var proj = Schedule.project({ sessions: p.sessions, records: p.records, week: week, today: App.today(), restLog: App.state.log, startDate: profile.startDate });
    return { finish: proj.finish, weekly: proj.weekly, remaining: proj.remaining, total: p.sessions.length,
      onTrack: Schedule.onTrack({ target: profile.targetDate, finish: proj.finish, remaining: proj.remaining, today: App.today(), weekly: proj.weekly }) };
  }
  function onTrackText(ot) {
    if (!ot) return '';
    switch (ot.status) {
      case 'done': return 'Every session is finished.';
      case 'unknown': return 'Plan at least one session a week to get a finish date.';
      case 'passed': return 'Your target date has passed. Pick a new one in Settings, or clear it.';
      case 'on-track': return ot.days === 0 ? 'On track: you finish on your target date.' : 'On track: you finish ' + U.plural(ot.days, 'day') + ' before your target date.';
      case 'behind': return 'Behind: at this pace you finish ' + U.plural(ot.days, 'day') + ' after your target date. You would need about ' + ot.neededPerWeek + ' sessions a week (now ' + ot.perWeek + ').';
      default: return '';
    }
  }
  function projectionText(pr, profile) {
    if (!pr.total) return 'The plan has no sessions yet because no modules are in this build.';
    if (!pr.weekly) return 'No study days are planned: choose at least one session a week.';
    var from = profile.startDate > App.today() ? profile.startDate : App.today();
    return U.plural(pr.remaining, 'session') + ' to go at ' + pr.weekly + ' a week from ' + App.v.day(from) + ': projected finish ' + (pr.finish ? U.fmtDate(pr.finish, { weekday: true }) : 'not known') + '.';
  }

  /* Pace and rest-day editor. draft: { pace, custom: { mon..sun }, restDays: [] } (changed in place);
     onChange() runs after every edit. Returns a <div>. */
  function paceEditor(draft, onChange) {
    var P = paces();
    var name = 'pace-' + Math.random().toString(36).slice(2, 7);
    var customBox = h('div', { class: 'custom-week' });
    function changed() { customBox.hidden = draft.pace !== 'custom'; if (onChange) onChange(); }
    var opts = ['light', 'standard', 'intensive'].filter(function (k) { return P[k]; }).map(function (k) {
      var p = P[k];
      var days = WEEK.map(function (d) { return d.charAt(0).toUpperCase() + d.slice(1, 3) + ' ' + (p.days[d] || 0); }).join(' · ');
      return { value: k, title: p.label + (k === ((App.course.data().meta || {}).defaultPace || 'standard') ? ' (recommended)' : ''), sub: p.perWeek + ' sessions a week, about ' + String(p.weeks || '').replace('≈', '') + ' weeks. ' + days };
    });
    opts.push({ value: 'custom', title: 'Custom', sub: 'Choose how many sessions you plan on each day of the week.' });
    var list = h('div', { class: 'choice-list' }, opts.map(function (o) {
      var inp = h('input', { type: 'radio', name: name, value: o.value, checked: draft.pace === o.value });
      inp.addEventListener('change', function () { if (inp.checked) { draft.pace = o.value; changed(); } });
      return h('label', { class: 'choice' }, inp, h('span', null, h('span', { class: 'choice-title' }, o.title), h('span', { class: 'choice-sub' }, o.sub)));
    }));
    WEEK.forEach(function (d) {
      var inp = h('input', { type: 'number', class: 'input input-sm', min: '0', max: '6', step: '1', value: String(draft.custom[d] != null ? draft.custom[d] : 1), inputmode: 'numeric' });
      inp.addEventListener('input', function () { var n = Math.max(0, Math.min(6, Math.round(+inp.value || 0))); draft.custom[d] = n; changed(); });
      customBox.appendChild(UI.field(WEEK_LONG[d], inp));
    });
    customBox.hidden = draft.pace !== 'custom';
    var rest = h('div', { class: 'row' }, WEEK.map(function (d) {
      var cb = h('input', { type: 'checkbox', checked: draft.restDays.indexOf(d) >= 0 });
      cb.addEventListener('change', function () {
        draft.restDays = draft.restDays.filter(function (x) { return x !== d; });
        if (cb.checked) draft.restDays.push(d);
        changed();
      });
      return h('label', { class: 'check' }, cb, WEEK_LONG[d]);
    }));
    return h('div', { class: 'stack' },
      h('fieldset', { class: 'field' }, h('legend', { class: 'visually-hidden' }, 'Pace'), list, customBox),
      h('fieldset', { class: 'field' }, h('legend', null, 'Rest days'), h('p', { class: 'hint' }, 'No sessions are planned on these days, whatever the pace. Resting never breaks your streak.'), rest));
  }

  // The placement list: one row per module with the last result and the "test me" button.
  function placementList() {
    var box = h('div', { class: 'stack-sm stack' });
    function draw() {
      box.innerHTML = '';
      var mods = App.course.modules();
      if (!mods.length) { box.appendChild(h('p', { class: 'muted' }, 'The modules appear here as they are added to the course.')); return; }
      box.appendChild(h('ul', { class: 'list placement-list' }, mods.map(function (m) {
        var r = App.placement.get(m.id);
        var res = r ? (r.passed ? UI.badge('Tested out: ' + U.pct(r.pct), 'ok', 'check') : UI.badge('Last check: ' + U.pct(r.pct), 'warn')) : null;
        return h('li', { class: 'row row-between' },
          h('span', { class: 'row grow' }, UI.moduleIcon(App.course.moduleNum(m)), h('span', null, h('span', { class: 'item-title' }, 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m)),
            h('span', { class: 'item-meta', style: 'display:block' }, U.plural((m.lessons || []).length, 'lesson') + (m.quiz && m.quiz.length ? ' · ' + U.plural(m.quiz.length, 'quiz question') : '')))),
          h('span', { class: 'row' }, res, UI.button('I already know this: test me', { size: 'sm', onClick: function () { App.placement.start(m.id); } })));
      })));
    }
    draw();
    var off = App.on('placement', draw);
    box.destroy = off;
    return box;
  }

  App.route('/welcome', function (ctx) {
    var s = App.state;
    var p = s.profile;
    var draft = { name: p.name, startDate: p.startDate, pace: p.pace, custom: Object.assign({}, p.custom), restDays: p.restDays.slice(), targetDate: p.targetDate || '' };
    var nameIn = h('input', { class: 'input', type: 'text', id: 'w-name', value: draft.name, autocomplete: 'given-name', maxlength: '60', required: true });
    var startIn = h('input', { class: 'input', type: 'date', id: 'w-start', value: draft.startDate, required: true });
    var targetIn = h('input', { class: 'input', type: 'date', id: 'w-target', value: draft.targetDate });
    var projection = h('p', { class: 'projection', 'aria-live': 'polite' });
    var track = h('p', { class: 'small muted' });
    var err = h('p', { class: 'error', role: 'alert' });
    err.hidden = true;
    function profileOf() { return { pace: draft.pace, custom: draft.custom, restDays: draft.restDays, startDate: /^\d{4}-\d{2}-\d{2}$/.test(startIn.value) ? startIn.value : App.today(), targetDate: /^\d{4}-\d{2}-\d{2}$/.test(targetIn.value) ? targetIn.value : null }; }
    function update() {
      var prof = profileOf();
      var pr = projectFor(prof);
      projection.textContent = projectionText(pr, prof);
      track.textContent = onTrackText(pr.onTrack);
    }
    [startIn, targetIn].forEach(function (i) { i.addEventListener('input', update); i.addEventListener('change', update); });
    var placement = placementList();
    var form = h('form', { class: 'stack-lg stack welcome-form', novalidate: true },
      h('div', { class: 'card stack' },
        h('h2', { class: 'card-title' }, UI.icon('today'), 'About you and your dates'),
        h('div', { class: 'grid-3' }, UI.field('Your name', nameIn), UI.field('Start date', startIn, 'The plan counts days from here.'), UI.field('Target date (optional)', targetIn, 'For example the week you want to book the exam.'))),
      h('div', { class: 'card stack' }, h('h2', { class: 'card-title' }, UI.icon('plan'), 'Pace'),
        h('p', { class: 'muted small' }, 'Each session is about 60 minutes: one lesson (or two short ones), a lab, a weekly review or a checkpoint. Missed days never break the plan; the dates move instead.'),
        paceEditor(draft, update), h('div', { class: 'projection-box' }, projection, track)),
      h('div', { class: 'card stack' }, h('h2', { class: 'card-title' }, UI.icon('quiz'), 'Placement check (optional)'),
        h('p', { class: 'muted small' }, 'Already know a topic from work? Take a short test built from the module quiz. With 80% or more, the module’s lessons are marked as tested out and their sessions leave your plan (the lab, review and checkpoint stay). Nothing is ever locked, so you can skip this.'),
        placement),
      err,
      h('div', { class: 'row' }, UI.button('Start the course', { type: 'submit', kind: 'primary', size: 'lg', icon: 'play', id: 'w-start-course' }),
        s.profile.setup ? UI.button('Cancel', { href: '#/today', kind: 'ghost' }) : null));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var prof = profileOf();
      var problems = [];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startIn.value)) problems.push('Enter a start date.');
      if (prof.targetDate && prof.targetDate <= prof.startDate) problems.push('The target date must be after the start date.');
      if (Schedule.perWeek(Schedule.weekPlan(prof, paces())) === 0) problems.push('Plan at least one session a week (check the pace and the rest days).');
      err.hidden = !problems.length;
      err.textContent = problems.join(' ');
      if (problems.length) { err.focus && err.setAttribute('tabindex', '-1'); err.focus(); return; }
      App.update(function (st) {
        st.profile.name = nameIn.value.trim().slice(0, 60) || 'Purvam';
        st.profile.startDate = prof.startDate;
        st.profile.pace = prof.pace;
        st.profile.custom = Object.assign({}, prof.custom);
        st.profile.restDays = prof.restDays.slice();
        st.profile.targetDate = prof.targetDate;
        st.profile.setup = true;
      }, 'profile');
      App.emit('profile', {});
      App.save();
      UI.toast('Your plan is ready. Session 1 is on ' + App.v.day((App.sessions.date('s01')) || prof.startDate) + '.', { kind: 'ok' });
      App.navigate('#/today');
    });
    ctx.el.appendChild(h('div', { class: 'welcome' },
      h('div', { class: 'welcome-hero' }, UI.motif(),
        UI.pageHead({ eyebrow: 'Welcome', title: s.profile.setup ? 'Change your plan' : 'Welcome to ' + ((App.course.data().meta || {}).title || 'the course'),
          lede: (App.course.data().meta || {}).subtitle || 'A 90-session course in 60-minute evening sessions.' })),
      h('p', { class: 'prose' }, 'This course runs entirely in this file. Your progress is saved in this browser on this device only; Settings has backup and restore. Set up your plan below. You can change everything later in Settings.'),
      form));
    update();
    return function () { if (placement.destroy) placement.destroy(); };
  }, { tab: 'today', title: 'Welcome' });

  App.v.paceEditor = paceEditor;
  App.v.projectFor = projectFor;
  App.v.onTrackText = onTrackText;
  App.v.projectionText = projectionText;
})();
