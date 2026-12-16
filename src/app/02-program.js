/* Programme logic: calendar mapping, routine assembly, completion, status, personalisation, analytics and insights. */
(function () {
  'use strict';
  const U = AOB.util, D = AOB.data;
  const P = (AOB.prog = {});
  const st = () => AOB.store.state;
  const N = D.meta.programDays;

  const dayIndex = {};
  D.days.forEach((d) => { dayIndex[d.day] = d; });
  P.day = (n) => dayIndex[n];
  P.phaseOf = (n) => D.phases.find((p) => n >= p.start && n <= p.end) || D.phases[D.phases.length - 1];
  P.isReviewDay = (n) => D.reviewDays.includes(n);

  /* ----- Calendar ----- */
  P.dateOf = function (n) {
    const p = st().profile;
    let offset = n - 1;
    for (const s of p.shifts) if (n >= s.from) offset += s.days;
    return U.addDays(p.startDate, offset);
  };
  /* Programme day for a calendar date: 0 = before start, N+1 = after the end. Dates inside a shift gap map to the previous day with paused = true. */
  P.dayForDate = function (key) {
    if (U.diffDays(P.dateOf(1), key) < 0) return { day: 0, exact: false };
    let found = 0;
    for (let n = 1; n <= N; n++) {
      const dk = P.dateOf(n);
      const diff = U.diffDays(dk, key);
      if (diff === 0) return { day: n, exact: true };
      if (diff > 0) found = n;
    }
    if (found === N && U.diffDays(P.dateOf(N), key) > 0) return { day: N + 1, exact: false };
    return { day: found, exact: false, paused: true };
  };
  P.today = () => P.dayForDate(U.todayKey());
  P.currentDay = function () { const t = P.today(); return U.clamp(t.day || 1, 1, N); };
  P.isFuture = (n) => U.diffDays(U.todayKey(), P.dateOf(n)) > 0;
  P.isPast = (n) => U.diffDays(P.dateOf(n), U.todayKey()) > 0;

  /* ----- Routine assembly ----- */
  P.dayRec = function (n, create) {
    const days = st().days;
    if (!days[n] && create) days[n] = { checks: {} };
    return days[n] || { checks: {} };
  };
  P.modeOf = (n) => (st().days[n] && st().days[n].mode) || st().profile.mode || 'std';

  function itemMinutes(item, n, mode) {
    const ov = st().settings.durations[item.id + ':' + mode];
    if (typeof ov === 'number' && ov >= 0) return ov;
    const d = P.day(n);
    if (item.id === 'm-meditate' && d && d.meditation) {
      if (mode === 'std' && d.meditation.std) return d.meditation.std;
      if (mode === 'deep' && d.meditation.deep) return d.meditation.deep;
    }
    if (item.id === 'm-feature' && d && d.feature && d.feature.minutes && typeof d.feature.minutes[mode] === 'number') return d.feature.minutes[mode];
    return item.minutes[mode];
  }

  P.items = function (n, mode) {
    mode = mode || P.modeOf(n);
    const d = P.day(n) || {};
    const out = [];
    for (const it of D.items) {
      if (!(mode in it.minutes)) continue;
      if (it.requires === 'revision' && !d.revision) continue;
      const optional = !!(it.optionalIn && it.optionalIn.includes(mode));
      out.push({
        id: it.id, slot: it.slot, practice: it.practice, dynamic: it.dynamic, realWorld: !!it.realWorld,
        minutes: itemMinutes(it, n, mode), optional, counted: !optional,
        title: P.itemTitle(it, d)
      });
    }
    return out;
  };
  P.itemTitle = function (it, d) {
    if (it.dynamic === 'feature') return (d.feature && d.feature.title) || 'Featured exercise';
    if (it.dynamic === 'meditation') { const m = P.meditationFor(d, 'std'); return 'Meditation: ' + (m ? m.title : 'breath'); }
    if (it.dynamic === 'micro') { const m = D.micro[d.micro]; return m ? m.name : 'One-minute reset'; }
    if (it.dynamic === 'bedtime') { const b = D.bedtime[d.bedtime]; return b ? b.name : 'Rest'; }
    const p = D.practices[it.practice];
    return p ? p.name : it.id;
  };
  P.meditationFor = function (d, mode) {
    if (!d || !d.meditation) return D.meditations[0];
    const id = mode === 'deep' && d.meditation.deepScript ? d.meditation.deepScript : d.meditation.script;
    return D.meditations.find((m) => m.id === id) || D.meditations[0];
  };
  P.totalMinutes = function (n, mode) {
    return P.items(n, mode).filter((i) => i.counted && !i.realWorld).reduce((s, i) => s + (i.minutes || 0), 0);
  };

  /* ----- Completion & status ----- */
  P.completion = function (n, mode) {
    const rec = st().days[n] || { checks: {} };
    mode = mode || P.modeOf(n);
    const items = P.items(n, mode).filter((i) => i.counted);
    const done = items.filter((i) => rec.checks && rec.checks[i.id]).length;
    const minItems = P.items(n, 'min').filter((i) => i.counted);
    const minDone = minItems.length > 0 && minItems.every((i) => rec.checks && rec.checks[i.id]);
    const anyChecks = rec.checks ? Object.keys(rec.checks).filter((k) => rec.checks[k]).length : 0;
    return { done, total: items.length, pct: items.length ? done / items.length : 0, minDone, any: anyChecks };
  };
  /* upcoming | today | progress | complete | minimum | partial | missed | rest */
  P.status = function (n) {
    const rec = st().days[n];
    if (rec && rec.rest) return 'rest';
    const c = P.completion(n);
    const future = P.isFuture(n);
    const isToday = U.todayKey() === P.dateOf(n);
    if (c.total && c.done >= c.total) return P.modeOf(n) === 'min' ? 'minimum' : 'complete';
    if (c.minDone) return 'minimum';
    if (future) return c.any ? 'progress' : 'upcoming';
    if (isToday) return c.any ? 'progress' : 'today';
    return c.any ? 'partial' : 'missed';
  };
  P.statusLabel = {
    upcoming: 'Upcoming', today: 'Today', progress: 'In progress', complete: 'Completed', minimum: 'Minimum routine completed',
    partial: 'Partially completed', missed: 'Missed', rest: 'Intentional rest day'
  };
  P.practised = (n) => ['complete', 'minimum', 'partial', 'progress'].includes(P.status(n)) && P.completion(n).any > 0;

  /* Days up to and including today (or the last programme day). */
  P.elapsedDays = function () {
    const t = P.today();
    if (t.day === 0) return 0;
    return U.clamp(t.day, 0, N);
  };

  /* Recent missed run ending yesterday (for the welcome-back banner). */
  P.missedRun = function () {
    const t = P.today();
    if (!t.day || t.day > N) return null;
    const today = t.exact ? t.day : t.day + 1;
    let first = null, count = 0;
    for (let n = Math.min(today - 1, N); n >= 1; n--) {
      const s = P.status(n);
      if (s === 'missed') { first = n; count++; } else break;
    }
    return count ? { from: first, count, to: first + count - 1 } : null;
  };
  /* Shift the remaining programme so that day `from` falls on today. */
  P.shiftFrom = function (from) {
    const delta = U.diffDays(P.dateOf(from), U.todayKey());
    if (delta <= 0) return 0;
    AOB.store.update((s) => { s.profile.shifts.push({ from, days: delta, at: new Date().toISOString() }); });
    return delta;
  };
  P.undoShift = function () { AOB.store.update((s) => { s.profile.shifts.pop(); }); };

  /* ----- Personalisation ----- */
  P.primary = () => st().desires.find((d) => d.id === st().focus.primary && d.status !== 'archived') || null;
  P.secondary = () => st().focus.secondary.map((id) => st().desires.find((d) => d.id === id && d.status !== 'archived')).filter(Boolean);
  P.tokens = function () {
    const f = D.fallbacks, p = P.primary(), pf = (p && p.fields) || {};
    const sec = P.secondary();
    const area = p && D.areas.find((a) => a.id === p.area);
    const val = (v, fb) => (v && String(v).trim() ? String(v).trim() : fb);
    return {
      name: val(st().profile.name, f.name),
      primary: val(p && (p.title || pf.what), f.primary),
      identity: val(pf.identity && pf.identity.replace(/^(someone|a person) who /i, 'someone who '), f.identity),
      feeling: val(pf.feeling, f.feeling),
      affirmation: val(pf.affirmation, f.affirmation),
      scene: val(pf.scene, f.scene),
      nextStep: val(pf.nextStep, f.nextStep),
      milestone: val(pf.milestone, f.milestone),
      obstacle: val(pf.obstacles, f.obstacle),
      response: val(pf.responses, f.response),
      need: val(pf.need, f.need),
      control: val(pf.control, f.control),
      area: val(area && area.name, f.area),
      secondary: sec.length ? sec.map((d) => d.title).join(' and ') : f.secondary
    };
  };
  P.t = function (text) {
    if (!text) return '';
    const tk = P.tokens();
    return String(text).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in tk ? tk[k] : m));
  };
  P.hasPersonal = () => !!P.primary();

  /* ----- Analytics ----- */
  P.medMinutesForDay = function (n) {
    const date = P.dateOf(n);
    const logs = st().meditations.filter((m) => m.day === n || (!m.day && m.date === date));
    let mins = logs.reduce((s, m) => s + (m.minutes || 0), 0);
    const rec = st().days[n];
    const linked = logs.some((m) => m.itemId === 'm-meditate');
    if (rec && rec.checks && rec.checks['m-meditate'] && !linked) {
      const it = P.items(n).find((i) => i.id === 'm-meditate');
      if (it) mins += it.minutes || 0;
    }
    return mins;
  };
  P.journalDays = function () {
    const set = new Set();
    for (const e of st().journal) if (e.day) set.add(e.day);
    for (const [n, rec] of Object.entries(st().days)) { if (rec && rec.review && (rec.review.did || rec.review.noticed || rec.review.next)) set.add(Number(n)); }
    return set;
  };
  P.weekRanges = () => { const r = []; for (let s = 1; s <= N; s += 7) r.push([s, Math.min(s + 6, N)]); return r; };
  P.rangeStats = function (from, to) {
    const upto = Math.min(to, P.elapsedDays());
    const days = []; for (let n = from; n <= upto; n++) days.push(n);
    const counted = days.filter((n) => P.status(n) !== 'rest');
    const pcts = counted.map((n) => P.completion(n).pct);
    const practised = days.filter((n) => P.practised(n)).length;
    const rest = days.filter((n) => P.status(n) === 'rest').length;
    const missed = days.filter((n) => P.status(n) === 'missed').length;
    const minimum = days.filter((n) => P.status(n) === 'minimum').length;
    const actions = days.filter((n) => (st().days[n] || {}).checks && st().days[n].checks['x-action']).length;
    const med = days.reduce((s, n) => s + P.medMinutesForDay(n), 0);
    const jd = P.journalDays(); const journal = days.filter((n) => jd.has(n)).length;
    const am = days.map((n) => (st().days[n] || {}).am).filter(Boolean);
    const pm = days.map((n) => (st().days[n] || {}).pm).filter(Boolean);
    return {
      from, to: upto, days: days.length, practised, rest, missed, minimum, actions, med, journal,
      completion: pcts.length ? U.avg(pcts) : 0,
      moodAM: U.avg(am.map((x) => x.mood)), energy: U.avg(am.map((x) => x.energy)),
      moodPM: U.avg(pm.map((x) => x.mood)), confidence: U.avg(pm.map((x) => x.confidence))
    };
  };
  P.slotRates = function (from, to) {
    const upto = Math.min(to, P.elapsedDays());
    const res = {}; for (const s of D.slots) res[s.id] = { done: 0, total: 0 };
    for (let n = from; n <= upto; n++) {
      if (P.status(n) === 'rest') continue;
      const rec = st().days[n] || { checks: {} };
      for (const it of P.items(n)) { if (!it.counted || it.realWorld) continue; res[it.slot].total++; if (rec.checks && rec.checks[it.id]) res[it.slot].done++; }
    }
    for (const k of Object.keys(res)) res[k].rate = res[k].total ? res[k].done / res[k].total : null;
    return res;
  };
  /* "Never miss twice" chain: rest days are neutral; the chain breaks only after two consecutive missed days. */
  P.streak = function () {
    const upto = P.elapsedDays();
    let chain = 0, missRun = 0;
    for (let n = 1; n <= upto; n++) {
      const s = P.status(n);
      const isToday = U.todayKey() === P.dateOf(n);
      if (s === 'rest') { missRun = 0; continue; }
      if (P.practised(n)) { chain++; missRun = 0; }
      else if (isToday) { /* today not finished yet: neutral */ }
      else { missRun++; if (missRun >= 2) chain = 0; }
    }
    return chain;
  };
  P.series = function (key, field) {
    const out = [];
    const upto = P.elapsedDays();
    for (let n = 1; n <= upto; n++) { const r = (st().days[n] || {})[key]; if (r && typeof r[field] === 'number') out.push({ x: n, y: r[field] }); }
    return out;
  };
  P.prevReview = function (n) { const prev = D.reviewDays.filter((r) => r < n); return prev.length ? prev[prev.length - 1] : 0; };

  /* ----- Rule-based insights (transparent: every insight states its data). ----- */
  P.insights = function (from, to) {
    const out = [];
    // Only judge days that are over: exclude today unless it is already complete or a rest day.
    const t = P.today();
    if (t.exact && to >= t.day && !['complete', 'minimum', 'rest'].includes(P.status(t.day))) to = t.day - 1;
    if (to < from) return out;
    const r = P.rangeStats(from, to);
    if (r.days < 3) return out;
    const sr = P.slotRates(from, to);
    const rate = (k) => (sr[k].rate === null ? null : sr[k].rate);
    const pct = (x) => Math.round(x * 100) + '%';
    const morningish = U.avg([rate('wake'), rate('morning')].filter((x) => x !== null));
    if (rate('evening') !== null && rate('evening') < 0.5 && morningish !== null && morningish >= 0.6)
      out.push({ title: 'Evening practice is often missed', because: 'Evening items were completed ' + pct(rate('evening')) + ' of the time, versus ' + pct(morningish) + ' in the morning.', suggest: 'Shorten the evening to one line of review, or move it to straight after dinner instead of bedtime.' });
    if (rate('bed') !== null && rate('bed') < 0.4)
      out.push({ title: 'Bedtime practice is rarely ticked', because: 'Bedtime items: ' + pct(rate('bed')) + ' completion.', suggest: 'Tick last night\u2019s bedtime practice the next morning (the Today page asks). If it\u2019s being skipped, use the 1-minute lullaby or Rest only. Sleep comes first.' });
    if (morningish !== null && morningish < 0.5)
      out.push({ title: 'Mornings are slipping', because: 'Wake and morning items: ' + pct(morningish) + ' completion.', suggest: 'Prepare the night before (water by the bed, phone across the room) and anchor the check-in to your first sip of water. Minimum mode on weekdays is fine.' });
    if (r.days >= 4 && r.minimum / r.days >= 0.5)
      out.push({ title: 'Minimum mode is carrying you', because: r.minimum + ' of ' + r.days + ' days were Minimum days.', suggest: 'That is working: you kept going. If you have energy, choose two days a week for Standard mode.' });
    if (r.missed >= 3)
      out.push({ title: 'Several missed days', because: r.missed + ' missed days in this period.', suggest: 'Use a restart rule: “If I miss two days, then I do Minimum the next morning.” You can also shift the remaining programme from My Journey.' });
    if (r.days - r.rest >= 3 && r.actions / Math.max(1, r.days - r.rest) < 0.5)
      out.push({ title: 'Real-world actions are slipping', because: 'Meaningful actions done on ' + r.actions + ' of ' + (r.days - r.rest) + ' days.', suggest: 'Make the action smaller (the 2-minute version) and give it a time with an if-then plan.' });
    if (r.days >= 5 && r.journal < 3)
      out.push({ title: 'Journaling is light', because: 'Journal or evening review written on ' + r.journal + ' of ' + r.days + ' days.', suggest: 'One line is enough. Try the three-line review straight after dinner.' });
    const am = P.series('am', 'mood').filter((p) => p.x >= from && p.x <= to);
    if (am.length >= 5) {
      const last3 = U.avg(am.slice(-3).map((p) => p.y)), prev = U.avg(am.slice(0, -3).map((p) => p.y));
      if (prev !== null && last3 !== null && prev - last3 >= 1.5) out.push({ title: 'Mood has dipped recently', because: 'Average morning mood fell from ' + U.round1(prev) + ' to ' + U.round1(last3) + ' (out of 10).', suggest: 'Be gentle: use Minimum mode, the self-compassion meditation and Help Me Now. Talk to someone you trust if it continues.' });
      const avgAll = U.avg(am.map((p) => p.y));
      if (avgAll !== null && avgAll <= 3) out.push({ title: 'Low mood for several days', because: 'Average morning mood is ' + U.round1(avgAll) + ' out of 10 across ' + am.length + ' check-ins.', suggest: 'This app is not a substitute for support. Please consider talking to a doctor or counsellor. Tele-MANAS (14416) is free and available 24×7.', level: 'care' });
    }
    const conf = P.series('pm', 'confidence').filter((p) => p.x >= from && p.x <= to);
    if (conf.length >= 4) {
      const half = Math.floor(conf.length / 2);
      const a = U.avg(conf.slice(0, half).map((p) => p.y)), b = U.avg(conf.slice(half).map((p) => p.y));
      if (a !== null && b !== null && b - a >= 1) out.push({ title: 'Confidence is rising', because: 'Evening confidence rose from ' + U.round1(a) + ' to ' + U.round1(b) + '.', suggest: 'Notice what you did differently on the higher days and keep it.' });
    }
    const pmRecs = []; for (let n = from; n <= Math.min(to, P.elapsedDays()); n++) { const pm = (st().days[n] || {}).pm; if (pm) pmRecs.push(pm); }
    const sleepy = pmRecs.filter((p) => p.sleepy).length;
    if (sleepy >= 2) out.push({ title: 'Sleepy during meditation', because: 'You reported sleepiness on ' + sleepy + ' days.', suggest: 'Meditate sitting upright, eyes half open, after washing your face, or try walking meditation. Check whether you need more sleep.' });
    const checking = pmRecs.filter((p) => p.checking === 2).length;
    if (checking >= 3) out.push({ title: 'A lot of checking', because: 'You reported checking a lot on ' + checking + ' days.', suggest: 'Set two checking windows a day and a weekly Reality Review (Day 24).' });
    const rev = st().reviews[to] || st().reviews[P.prevReview(to + 1)];
    if (rev && rev.practices) {
      for (const [pid, v] of Object.entries(rev.practices)) if (v === 'stressful') {
        const lab = (D.ratedPractices.find((x) => x.id === pid) || {}).label || pid;
        out.push({ title: lab + ' felt stressful', because: 'You rated it “stressful” in your review.', suggest: D.alternatives[pid] || 'Shorten it or replace it with a gentler practice.' });
      }
    }
    if (r.days >= 6 && r.practised >= r.days - r.rest - 1 && r.practised > 0)
      out.push({ title: 'Strong consistency', because: 'You practised on ' + r.practised + ' of ' + r.days + ' days.', suggest: 'Celebrate this. Consistency is the main thing this programme trains.' });
    if (to >= 21 && !st().outcomes.length)
      out.push({ title: 'No real-world outcomes logged yet', because: 'The Outcomes log is empty.', suggest: 'Once a week, log anything that moved: applications, conversations, savings, workouts. It keeps practice and results separate and honest.' });
    return out;
  };

  /* Life-area priority score: importance × gap in satisfaction, plus control and leverage. Max 35. */
  P.priorityScore = (v) => (v && v.importance ? v.importance * (6 - (v.satisfaction || 3)) + (v.control || 0) + (v.leverage || 0) : null);

  /* Assessment scoring */
  P.assessmentTop = function (a) {
    if (!a) return [];
    return Object.entries(a.answers || {}).filter(([, v]) => v >= 2).sort((x, y) => y[1] - x[1]).map(([id, v]) => ({ id, v, s: D.struggles.find((s) => s.id === id) })).filter((x) => x.s);
  };
})();
